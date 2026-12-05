/**
 * Window chrome for the frameless shell: with the native title bar gone, Windows keeps its
 * overlay caption buttons at the top-right and this cluster sits just left of them; Linux
 * renders its own minimize/maximize/close controls here; when the sidebar is collapsed the
 * new-session and sidebar-toggle buttons join the cluster at the top-right of the page.
 */

import { useEffect, useState } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { zcTranslate } from './locale.ts'

interface ChromeProps {
  readonly ctx: Context
  readonly language: string
  readonly command: (value: { type: 'window'; action: 'minimize' | 'maximize' | 'close' }) => Promise<boolean | void>
}

const SIDEBAR_COLLAPSED = 'html:has([data-sidebar-collapsed="true"])'

/**
 * The floating top-right cluster. Reads the sidebar state from the layout frame's
 * `data-sidebar-collapsed` attribute, so it follows the official shell without extra services.
 */
export function ZcWindowChrome({ ctx, language, command }: ChromeProps) {
  const zt = zcTranslate(language)
  const [collapsed, setCollapsed] = useState(false)
  // Only the Desktop shell has the bridge; an ordinary browser tab renders no window chrome.
  // The desktop state is authoritative once it loads.
  const [hostPlatform, setHostPlatform] = useState<'darwin' | 'win32' | 'linux' | null>(null)
  useEffect(() => {
    if (window.dcode === undefined) return
    let disposed = false
    void Promise.resolve(window.dcode.state()).then(state => {
      if (disposed || state === null || typeof state !== 'object') return
      const platform = (state as { platform?: unknown }).platform
      if (platform === 'darwin' || platform === 'win32' || platform === 'linux') setHostPlatform(platform)
    }).catch(() => {})
    return () => { disposed = true }
  }, [])
  const frameless = hostPlatform === 'linux'
  const linux = frameless

  useEffect(() => {
    const read = (): void => { setCollapsed(document.querySelector('[data-sidebar-collapsed="true"]') !== null) }
    read()
    // The collapsed flag lives on the layout frame deep inside the document; a filtered
    // subtree observer follows every toggle without watching unrelated mutations.
    const observer = new MutationObserver(read)
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-sidebar-collapsed'] })
    return () => { observer.disconnect() }
  }, [])

  const toggleSidebar = (): void => {
    try { ctx.layout.toggleSidebar() } catch { /* The shell is not mounted yet. */ }
  }
  const startSession = (): void => {
    const navigation = (ctx as unknown as { navigation?: { startSession(): void } }).navigation
    if (navigation !== undefined) { navigation.startSession(); return }
    // The official new-session shortcut stays the fallback when the navigation service is absent.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', code: 'KeyN', ctrlKey: true, metaKey: true, bubbles: true }))
  }

  if (hostPlatform === null) return null
  return <>
    {frameless && <div className="zcDragStrip" aria-hidden="true" />}
    <div className="zcChrome" data-dcode-chrome="">
      {collapsed && <>
        <button type="button" className="zcChromeButton" aria-label={zt('zc.chrome.newSession')} title={zt('zc.chrome.newSession')} onClick={startSession}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14" /><path d="M5 12h14" /></svg>
        </button>
        <button type="button" className="zcChromeButton" aria-label={zt('zc.brand.toggle')} title={zt('zc.brand.toggle')} onClick={toggleSidebar}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M9 3v18" /></svg>
        </button>
      </>}
      {linux && <>
        <button type="button" className="zcChromeButton" aria-label={zt('zc.chrome.minimize')} title={zt('zc.chrome.minimize')} onClick={() => { void command({ type: 'window', action: 'minimize' }) }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14" /></svg>
        </button>
        <button type="button" className="zcChromeButton" aria-label={zt('zc.chrome.maximize')} title={zt('zc.chrome.maximize')} onClick={() => { void command({ type: 'window', action: 'maximize' }) }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect width="12" height="12" x="6" y="6" rx="1" /></svg>
        </button>
        <button type="button" className="zcChromeButton" aria-label={zt('zc.chrome.close')} title={zt('zc.chrome.close')} onClick={() => { void command({ type: 'window', action: 'close' }) }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
        </button>
      </>}
      {hostPlatform === 'win32' && <span className="zcChromeSpacer" aria-hidden="true" />}
    </div>
  </>
}

/** Selector the cluster's collapsed state reads; exported for tests. */
export const COLLAPSED_SELECTOR = SIDEBAR_COLLAPSED
