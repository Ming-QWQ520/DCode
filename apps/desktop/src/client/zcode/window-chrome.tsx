/**
 * Window chrome for the frameless shell. Windows and Linux draw ZCode's self-made caption —
 * the right-sidebar toggle, a help popover, and the minimize/maximize/close cluster in one row
 * at the page's top-right, with a destructive close hover and a maximize glyph that follows the
 * window state — over a full-height top drag strip; macOS keeps its native traffic lights and
 * renders nothing here. The sidebar toggle mirrors the official rightbar button, which the
 * stylesheet hides on the frameless platforms so exactly one control stays visible.
 */

import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { zcTranslate } from './locale.ts'

interface ChromeProps {
  readonly ctx: Context
  readonly language: string
  readonly command: (value: { type: 'window'; action: 'minimize' | 'maximize' | 'close' } | { type: 'open-logs' } | { type: 'devtools' }) => Promise<boolean | void>
}

/** Selector the cluster's collapsed state read; exported for tests. */
export const COLLAPSED_SELECTOR = 'html:has([data-sidebar-collapsed="true"])'

/** Right-sidebar aria labels the official header uses, every locale it ships, keyed by state. */
const RIGHT_SIDEBAR_LABELS: Readonly<Record<'open' | 'collapse', ReadonlySet<string>>> = {
  open: new Set(['打开右侧边栏', 'Open right sidebar']),
  collapse: new Set(['收起右侧边栏', 'Collapse right sidebar']),
}

/** Find the official right-sidebar toggle: the labeled button outside DCode's own chrome. */
export function findOfficialRightSidebarToggle(root: ParentNode): HTMLElement | undefined {
  for (const element of root.querySelectorAll<HTMLElement>('button[aria-label], [role="button"][aria-label]')) {
    const label = element.getAttribute('aria-label') ?? ''
    if (!(RIGHT_SIDEBAR_LABELS.open.has(label) || RIGHT_SIDEBAR_LABELS.collapse.has(label))) continue
    if (element.closest('[data-dcode-chrome]') !== null) continue
    return element
  }
  return undefined
}

/** ZCode's maximize glyph: a rounded square. */
function MaximizeGlyph(): ReactElement {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17.444 5H6.556C5.696 5 5 5.696 5 6.556V17.444C5 18.304 5.696 19 6.556 19H17.444C18.304 19 19 18.304 19 17.444V6.556C19 5.696 18.304 5 17.444 5Z" />
  </svg>
}

/** ZCode's restore glyph: a back square behind a shrinking front square. */
function RestoreGlyph(): ReactElement {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5H13C16.314 5 19 7.686 19 11V15" />
    <rect x="5" y="9" width="10" height="10" rx="2" />
  </svg>
}

/**
 * The right-sidebar seat of the caption: mirrors the official rightbar toggle, which the
 * stylesheet hides on the frameless platforms. Renders nothing until the official button
 * exists, so pages without a right pane keep the caption clean.
 */
function ZcRightSidebarToggle({ zt }: { zt: (key: string) => string }): ReactElement {
  const [open, setOpen] = useState(false)
  const [present, setPresent] = useState(false)
  useEffect(() => {
    let queued = false
    const refresh = (): void => {
      const official = findOfficialRightSidebarToggle(document)
      setPresent(official !== undefined)
      if (official === undefined) return
      setOpen(RIGHT_SIDEBAR_LABELS.collapse.has(official.getAttribute('aria-label') ?? ''))
    }
    const schedule = (): void => {
      if (queued) return
      queued = true
      queueMicrotask(() => { queued = false; refresh() })
    }
    refresh()
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label', 'style', 'class'] })
    return () => { observer.disconnect() }
  }, [])
  if (!present) return <></>
  const label = open ? zt('zc.chrome.collapseRight') : zt('zc.chrome.openRight')
  const toggle = (): void => {
    const official = findOfficialRightSidebarToggle(document)
    official?.click()
  }
  return <button type="button" className="zcChromeButton zcChromeRightbar" data-testid="desktop-rightbar-toggle"
    data-open={open} aria-label={label} title={label} onClick={toggle}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M15 3v18" />
    </svg>
  </button>
}

/** The help popover content: app identity, version, and the diagnostics entries. */
function HelpMenu({ zt, version, command, onClose }: {
  zt: (key: string, params?: Record<string, string | number>) => string
  version: string | undefined
  command: ChromeProps['command']
  onClose: () => void
}): ReactElement {
  const run = (value: Parameters<ChromeProps['command']>[0]): void => { onClose(); void command(value).catch(() => {}) }
  return <>
    <div className="zcHelpHead">
      <span className="zcHelpName">{zt('zc.help.title')}</span>
      {version !== undefined && <span className="zcHelpVersion">{zt('zc.help.version', { version })}</span>}
    </div>
    <button type="button" className="zcPopoverItem" onClick={() => run({ type: 'open-logs' })}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></svg>
      <span>{zt('zc.help.logs')}</span>
    </button>
    <button type="button" className="zcPopoverItem" onClick={() => run({ type: 'devtools' })}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m18 16 4-4-4-4M6 8l-4 4 4 4M14.5 4l-5 16" /></svg>
      <span>{zt('zc.help.devtools')}</span>
    </button>
  </>
}

/**
 * The fixed top-right caption cluster. Reads the host platform from the desktop state once the
 * bridge exists; an ordinary browser tab renders no window chrome at all.
 */
export function ZcWindowChrome({ ctx, language, command }: ChromeProps) {
  void ctx // The cluster is command-driven; the context stays for future services.
  const zt = zcTranslate(language)
  // Only the Desktop shell has the bridge; an ordinary browser tab renders no window chrome.
  // The desktop state is authoritative once it loads.
  const [hostPlatform, setHostPlatform] = useState<'darwin' | 'win32' | 'linux' | null>(null)
  const [version, setVersion] = useState<string | undefined>(undefined)
  // The maximize/restore glyph follows the window: it starts from the restored window state
  // the desktop reports, and every successful toggle flips it. Windows' own shortcuts
  // (Win+Up) are not observable here, so the glyph only tracks DCode's toggles.
  const [maximized, setMaximized] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const helpRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (window.dcode === undefined) return
    let disposed = false
    void Promise.resolve(window.dcode.state()).then(state => {
      if (disposed || state === null || typeof state !== 'object') return
      const platform = (state as { platform?: unknown }).platform
      if (platform === 'darwin' || platform === 'win32' || platform === 'linux') setHostPlatform(platform)
      if ((state as { maximized?: unknown }).maximized === true) setMaximized(true)
      const reported = (state as { version?: unknown }).version
      if (typeof reported === 'string' && reported !== '') setVersion(reported)
    }).catch(() => {})
    return () => { disposed = true }
  }, [])
  // Windows and Linux share the self-made caption; macOS keeps its native traffic lights.
  const frameless = hostPlatform === 'linux' || hostPlatform === 'win32'

  const run = (action: 'minimize' | 'maximize' | 'close'): void => {
    void command({ type: 'window', action }).then(() => { if (action === 'maximize') setMaximized(value => !value) }).catch(() => {})
  }
  // The help popover closes on outside clicks and Escape, like every portalled layer.
  useEffect(() => {
    if (!helpOpen) return
    const onPointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Element && !event.target.closest('.zcHelpPopover') && !event.target.closest('.zcChromeHelp')) setHelpOpen(false)
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') setHelpOpen(false) }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [helpOpen])

  if (hostPlatform === null || !frameless) return null
  return <>
    <div className="zcDragStrip" aria-hidden="true" />
    <div className="zcChrome" data-dcode-chrome="" data-testid="desktop-window-controls">
      <ZcRightSidebarToggle zt={key => zt(key)} />
      <button ref={helpRef} type="button" className="zcChromeButton zcChromeHelp" data-testid="desktop-help-button"
        aria-haspopup="dialog" aria-expanded={helpOpen} aria-label={zt('zc.chrome.help')} title={zt('zc.chrome.help')}
        onClick={() => { setHelpOpen(value => !value) }}>?</button>
      <button type="button" className="zcChromeButton" data-window-control="minimize"
        aria-label={zt('zc.chrome.minimize')} title={zt('zc.chrome.minimize')} onClick={() => { run('minimize') }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
      </button>
      <button type="button" className="zcChromeButton" data-window-control="maximize" data-maximized={maximized}
        aria-label={zt('zc.chrome.maximize')} title={zt('zc.chrome.maximize')} onClick={() => { run('maximize') }}>
        {maximized ? <RestoreGlyph /> : <MaximizeGlyph />}
      </button>
      <button type="button" className="zcChromeButton zcChromeClose" data-window-control="close"
        aria-label={zt('zc.chrome.close')} title={zt('zc.chrome.close')} onClick={() => { run('close') }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
      </button>
    </div>
    {helpOpen && <div className="zcPopover zcHelpPopover" role="dialog" aria-label={zt('zc.chrome.help')}
      ref={popover => {
        if (popover === null || helpRef.current === null) return
        const rect = helpRef.current.getBoundingClientRect()
        popover.style.position = 'fixed'
        popover.style.width = '220px'
        popover.style.top = `${rect.bottom + 6}px`
        popover.style.left = `${Math.max(8, Math.min(rect.left - 90, window.innerWidth - 232))}px`
      }}>
      <HelpMenu zt={key => zt(key)} version={version} command={command} onClose={() => { setHelpOpen(false); helpRef.current?.focus() }} />
    </div>}
  </>
}
