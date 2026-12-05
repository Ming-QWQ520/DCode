/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest'
import { hidePreviewBadges, hideSidebarToggles, installDomPolish, removeFeedbackItems } from '../src/client/zcode/dom-polish.ts'
import { zcTranslate } from '../src/client/zcode/locale.ts'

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
  })

  it('falls back to the English table and then the key', () => {
    const zh = zcTranslate('zh')
    expect(zh('not.a.key')).toBe('not.a.key')
  })
})
