/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest'
import { hidePreviewBadges, hideSidebarToggles, installDomPolish, removeFeedbackItems } from '../src/client/zcode/dom-polish.ts'
import { zcTranslate } from '../src/client/zcode/locale.ts'
import { contextOccupancy } from '../src/client/zcode/context-ring.tsx'
import { findOfficialRightSidebarToggle } from '../src/client/zcode/window-chrome.tsx'
import { closeSettingsDialog, filterSettingsNav, SETTINGS_PANEL_SELECTOR } from '../src/client/zcode/settings-header.tsx'
import { MODE_PRESETS, modeOfPreset, planActive } from '../src/client/zcode/permission-modes.tsx'

function mount(html: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host
}

const hosts: HTMLElement[] = []
function fixture(html: string): HTMLElement {
  const host = mount(html)
  hosts.push(host)
  return host
}

afterEach(() => { for (const host of hosts.splice(0)) host.remove() })

describe('dom polish', () => {
  it('hides the hero preview badge by its generated class', () => {
    const host = fixture('<div><span class="vcssFG_previewBadge">预览版</span></div>')
    expect(hidePreviewBadges(host)).toBe(1)
    expect(host.querySelector<HTMLElement>('.vcssFG_previewBadge')?.style.display).toBe('none')
    expect(hidePreviewBadges(host)).toBe(0)
  })

  it('removes the account feedback menu item and leaves other items', () => {
    const host = fixture(`
      <div role="menu">
        <div role="menuitem" data-id="settings">设置</div>
        <div role="menuitem" data-id="contact"><button>意见反馈</button></div>
        <div role="menuitem" data-id="signout"><button>退出登录</button></div>
      </div>`)
    expect(removeFeedbackItems(host)).toBe(1)
    expect(host.querySelector('[data-id="contact"]')).toBeNull()
    expect(host.querySelectorAll('[role="menuitem"]')).toHaveLength(2)
  })

  it('hides the shipped sidebar toggle while expanded but keeps the leading-seat opener', () => {
    const host = fixture(`
      <button aria-label="收起侧边栏">toggle</button>
      <button aria-label="新建会话">new</button>
      <div data-sidebar-opener=""><button aria-label="打开侧边栏">open</button></div>`)
    expect(hideSidebarToggles(host)).toBe(1)
    expect(host.querySelector<HTMLElement>('[aria-label="收起侧边栏"]')?.style.display).toBe('none')
    expect(host.querySelector<HTMLElement>('[aria-label="新建会话"]')?.style.display).toBe('')
    expect(host.querySelector<HTMLElement>('[data-sidebar-opener] button')?.style.display).toBe('')
  })

  it('keeps the rail toggle visible when the sidebar is collapsed and restores a hidden one', () => {
    const host = fixture(`
      <div data-sidebar-collapsed="true">
        <button aria-label="收起侧边栏" data-dcode-hidden="true" style="display: none">rail</button>
      </div>
      <button aria-label="打开侧边栏">outside</button>`)
    expect(hideSidebarToggles(host)).toBe(2)
    const rail = host.querySelector<HTMLElement>('[aria-label="收起侧边栏"]')
    expect(rail?.style.display).toBe('')
    expect(rail?.dataset.dcodeHidden).toBeUndefined()
    expect(host.querySelector<HTMLElement>('[aria-label="打开侧边栏"]')?.style.display).toBe('none')
  })

  it('keeps the desktop settings page inside its own surface', () => {
    const host = fixture(`
      <div data-dcode-desktop-settings="">
        <div role="menuitem"><button>意见反馈</button></div>
      </div>`)
    expect(removeFeedbackItems(host)).toBe(0)
  })

  it('observes late-rendered popups until disposed', async () => {
    const dispose = installDomPolish(document)
    try {
      const host = fixture('<span class="OgAdAW_previewBadge">预览版</span>')
      await new Promise(resolve => { setTimeout(resolve, 0) })
      expect(host.querySelector<HTMLElement>('.OgAdAW_previewBadge')?.style.display).toBe('none')
    } finally {
      dispose()
    }
  })
})

describe('zcode locale', () => {
  it('resolves both languages and interpolates parameters', () => {
    const zh = zcTranslate('zh-CN')
    const en = zcTranslate('en')
    expect(zh('zc.permission.plan')).toBe('计划模式')
    expect(en('zc.permission.plan')).toBe('Plan mode')
    expect(zh('zc.models.importDone', { count: 3 })).toBe('已导入 3 个提供商模板')
    expect(en('zc.models.importDone', { count: 3 })).toBe('Imported 3 provider templates')
    expect(zh('zc.settings.back')).toBe('返回工作区')
    expect(zh('zc.chrome.help')).toBe('帮助')
    expect(zh('zc.ring.aria', { percent: 42 })).toBe('上下文已使用 42%')
  })

  it('falls back to the English table and then the key', () => {
    const zh = zcTranslate('zh')
    expect(zh('not.a.key')).toBe('not.a.key')
  })
})

describe('context ring occupancy', () => {
  it('derives percent, used and window from projected tokens', () => {
    expect(contextOccupancy({ contextWindow: 200_000, projectedTokens: 50_000 }))
      .toEqual({ percent: 25, used: 50_000, window: 200_000 })
  })

  it('falls back to the provider-reported pressure tokens', () => {
    expect(contextOccupancy({ contextWindow: 1000, pressureTokens: 250 })?.percent).toBe(25)
  })

  it('clamps to 100% and hides before the window is known', () => {
    expect(contextOccupancy({ contextWindow: 10, projectedTokens: 999 })?.percent).toBe(100)
    expect(contextOccupancy({ projectedTokens: 999 })).toBeUndefined()
    expect(contextOccupancy({ contextWindow: 10 })).toBeUndefined()
    expect(contextOccupancy(undefined)).toBeUndefined()
  })
})

describe('permission mode vocabulary', () => {
  it('maps the plan entry and the three official presets onto ZCode modes', () => {
    expect(MODE_PRESETS.map(mode => mode.preset)).toEqual(['plan', 'read-only', 'workspace-write', 'full-access'])
    expect(modeOfPreset('plan')).toBe(MODE_PRESETS[0])
    expect(modeOfPreset('read-only')).toBe(MODE_PRESETS[1])
    expect(modeOfPreset('workspace-write')).toBe(MODE_PRESETS[2])
    expect(modeOfPreset('full-access')).toBe(MODE_PRESETS[3])
    // A stored 自主模式 default degrades to the closest surviving preset.
    expect(modeOfPreset('auto')).toBe(MODE_PRESETS[2])
    expect(modeOfPreset(undefined)).toBeUndefined()
    expect(modeOfPreset('custom')).toBeUndefined()
  })

  it('reads plan mode as active only after the projection confirms it', () => {
    expect(planActive(undefined)).toBe(false)
    expect(planActive({ active: true })).toBe(true)
    expect(planActive({ pending: true, active: true })).toBe(false)
    expect(planActive({ pending: false, active: true })).toBe(true)
    expect(planActive({ pending: false, active: false })).toBe(false)
  })
})

describe('window chrome right-sidebar mirror', () => {
  it('finds the official toggle and skips the caption-own button', () => {
    const host = fixture(`
      <div data-dcode-chrome=""><button class="zcChromeButton" aria-label="打开右侧边栏">own</button></div>
      <header><button aria-label="打开右侧边栏">official</button></header>`)
    const official = findOfficialRightSidebarToggle(host)
    expect(official?.textContent).toBe('official')
    official?.remove()
    expect(findOfficialRightSidebarToggle(host)).toBeUndefined()
  })

  it('recognizes the collapse state labels of every shipped locale', () => {
    const host = fixture('<button aria-label="Collapse right sidebar">x</button>')
    expect(findOfficialRightSidebarToggle(host)?.getAttribute('aria-label')).toBe('Collapse right sidebar')
  })
})

describe('settings surface header', () => {
  it('filters the section nav by the search query', () => {
    const host = fixture(`
      <div data-shortcut-modal="settings">
        <nav>
          <button>常规</button>
          <button>外观</button>
          <button>模型设置</button>
        </nav>
      </div>`)
    expect(filterSettingsNav('模型', host)).toBe(1)
    expect(host.querySelector<HTMLElement>('nav button:nth-child(1)')?.style.display).toBe('none')
    expect(host.querySelector<HTMLElement>('nav button:nth-child(3)')?.style.display).toBe('')
    expect(filterSettingsNav('', host)).toBe(3)
    expect(host.querySelector<HTMLElement>('nav button:nth-child(1)')?.style.display).toBe('')
  })

  it('closes the dialog through its caption close button', () => {
    const host = fixture(`
      <div data-shortcut-modal="settings" role="dialog">
        <div><button class="utoszW_close"><svg /></button></div>
      </div>`)
    let clicked = 0
    host.querySelector('button')?.addEventListener('click', () => { clicked++ })
    expect(closeSettingsDialog(host)).toBe(true)
    expect(clicked).toBe(1)
  })

  it('prefers the labeled caption close over other glyph buttons', () => {
    const host = fixture(`
      <div data-shortcut-modal="settings">
        <div><button class="other_close"><svg /></button></div>
        <div><button class="utoszW_close"><svg /><span>关闭</span></button></div>
      </div>`)
    const clicked: string[] = []
    for (const button of host.querySelectorAll('button')) {
      button.addEventListener('click', () => { clicked.push(button.className) })
    }
    expect(closeSettingsDialog(host)).toBe(true)
    expect(clicked).toEqual(['utoszW_close'])
  })

  it('reports when no caption close exists', () => {
    const host = fixture('<div data-shortcut-modal="settings"><button>常规</button></div>')
    expect(closeSettingsDialog(host)).toBe(false)
  })

  it('keeps the panel selector stable', () => {
    expect(SETTINGS_PANEL_SELECTOR).toBe('[data-shortcut-modal="settings"]')
  })
})
