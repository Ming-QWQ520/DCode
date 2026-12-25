/**
 * ZCode-style settings header for the left column of the settings surface: a "返回工作区" back
 * button that closes the settings dialog and a "搜索设置" field that filters the section nav.
 * It replaces the shipped `settings.header` title occupant the same way the ZCode-style models
 * page replaces the shipped models section. Pure DOM helpers stay exported for tests.
 */

import { useEffect, useRef, useState, type ReactElement } from 'react'
import { zcTranslate } from './locale.ts'

/** The settings dialog panel the header drives. */
export const SETTINGS_PANEL_SELECTOR = '[data-shortcut-modal="settings"]'

/** Close the settings dialog through its own caption close button, ZCode's "back" semantics. */
export function closeSettingsDialog(root: ParentNode = document): boolean {
  const candidates = [...root.querySelectorAll<HTMLElement>(`${SETTINGS_PANEL_SELECTOR} button[class$="_close"]`)]
  // The caption close carries the localized hidden label (关闭/Close); a plain glyph fallback
  // covers deployments where the label slot stays unregistered.
  const labeled = candidates.find(button => /^(关闭|Close)$/.test((button.textContent ?? '').trim()))
  const target = labeled ?? candidates.find(button => (button.textContent ?? '').trim() === '')
  if (target === undefined) return false
  target.click()
  return true
}

/** Filter the settings nav to rows matching the query; returns how many rows stayed visible. */
export function filterSettingsNav(query: string, root: ParentNode = document): number {
  const needle = query.trim().toLowerCase()
  let visible = 0
  for (const row of root.querySelectorAll<HTMLElement>(`${SETTINGS_PANEL_SELECTOR} nav button`)) {
    const label = (row.textContent ?? '').trim().toLowerCase()
    const show = needle === '' || label.includes(needle)
    if (show) visible++
    if (show) row.style.removeProperty('display')
    else row.style.display = 'none'
  }
  return visible
}

interface SettingsHeaderProps {
  readonly language: string
}

/** The left-column top of the settings surface: back button above the search field. */
export function ZcSettingsHeader({ language }: SettingsHeaderProps): ReactElement {
  const zt = zcTranslate(language)
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => { filterSettingsNav(query) }, [query])
  // The replaced shipped title was what the panel's aria-labelledby pointed at, and the header
  // row now carries more text than a name should hold, so the labelled element gets a direct
  // localized aria-label: the accname algorithm resolves aria-labelledby before aria-label, so
  // the panel's own attribute alone would lose against the reference.
  useEffect(() => {
    const panel = hostRef.current?.closest<HTMLElement>('[data-shortcut-modal="settings"]')
    if (panel === null || panel === undefined) return
    const labelledBy = panel.getAttribute('aria-labelledby')
    const target = labelledBy !== null ? document.getElementById(labelledBy) : null
    ;(target ?? panel).setAttribute('aria-label', zt('zc.settings.title'))
  }, [])
  const hostRef = useRef<HTMLDivElement>(null)
  return <div ref={hostRef} className="zcSettingsHead" data-testid="desktop-settings-header">
    <button type="button" className="zcSettingsBack" data-testid="desktop-settings-back"
      onClick={() => { closeSettingsDialog() }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      <span>{zt('zc.settings.back')}</span>
    </button>
    <div className="zcSettingsSearch">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input ref={searchRef} className="zcSettingsSearchInput" type="text" role="searchbox" data-testid="desktop-settings-search"
        aria-label={zt('zc.settings.search')} placeholder={zt('zc.settings.search')}
        value={query}
        onChange={event => { setQuery(event.target.value) }}
        onKeyDown={event => { if (event.key === 'Escape') { setQuery('') } }} />
    </div>
  </div>
}
