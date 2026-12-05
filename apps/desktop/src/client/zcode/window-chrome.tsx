/**
 * Window chrome for the frameless shell. Windows and Linux draw ZCode's self-made caption —
 * a minimize/maximize/close cluster at the page's top-right with a destructive close hover and
 * a maximize glyph that follows the window state — over a thin top drag strip; macOS keeps its
 * native traffic lights and renders nothing here. The collapsed sidebar rail carries the
 * new-session and sidebar-toggle controls, so this cluster renders window controls only.
 */

import { useEffect, useState, type ReactElement } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { zcTranslate } from './locale.ts'

interface ChromeProps {
  readonly ctx: Context
  readonly language: string
  readonly command: (value: { type: 'window'; action: 'minimize' | 'maximize' | 'close' }) => Promise<boolean | void>
}

/** Selector the cluster's collapsed state read; exported for tests. */
export const COLLAPSED_SELECTOR = 'html:has([data-sidebar-collapsed="true"])'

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
 * The fixed top-right caption cluster. Reads the host platform from the desktop state once the
 * bridge exists; an ordinary browser tab renders no window chrome at all.
 */
export function ZcWindowChrome({ ctx, language, command }: ChromeProps) {
  void ctx // The cluster is command-driven; the context stays for future services.
  const zt = zcTranslate(language)
  // Only the Desktop shell has the bridge; an ordinary browser tab renders no window chrome.
  // The desktop state is authoritative once it loads.
  const [hostPlatform, setHostPlatform] = useState<'darwin' | 'win32' | 'linux' | null>(null)
  // The maximize/restore glyph follows the window: it starts from the restored window state
  // the desktop reports, and every successful toggle flips it. Windows' own shortcuts
  // (Win+Up) are not observable here, so the glyph only tracks DCode's toggles.
  const [maximized, setMaximized] = useState(false)
  useEffect(() => {
    if (window.dcode === undefined) return
    let disposed = false
    void Promise.resolve(window.dcode.state()).then(state => {
      if (disposed || state === null || typeof state !== 'object') return
      const platform = (state as { platform?: unknown }).platform
      if (platform === 'darwin' || platform === 'win32' || platform === 'linux') setHostPlatform(platform)
      if ((state as { maximized?: unknown }).maximized === true) setMaximized(true)
    }).catch(() => {})
    return () => { disposed = true }
  }, [])
  // Windows and Linux share the self-made caption; macOS keeps its native traffic lights.
  const frameless = hostPlatform === 'linux' || hostPlatform === 'win32'

  const run = (action: 'minimize' | 'maximize' | 'close'): void => {
    void command({ type: 'window', action }).then(() => { if (action === 'maximize') setMaximized(value => !value) }).catch(() => {})
  }

  if (hostPlatform === null || !frameless) return null
  return <>
    <div className="zcDragStrip" aria-hidden="true" />
    <div className="zcChrome" data-dcode-chrome="" data-testid="desktop-window-controls">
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
  </>
}
