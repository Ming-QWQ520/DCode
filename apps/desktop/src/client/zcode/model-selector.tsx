/**
 * ZCode-style model selector for the composer tool row. Replaces the official
 * `conversation.input.model` occupant with a pill trigger (model name + chevron) and a
 * body-portalled popover — the docked composer contains its content, so fixed positioning
 * only works from the document root — carrying ZCode's pieces: a search field, provider-
 * grouped rows with a provider dot and a checkmark, a reasoning-effort chip row for the
 * current model, and a "Manage models" entry that opens the model management section.
 */

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KeyboardEventReact, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { zcTranslate } from './locale.ts'
import { useStoreSnapshot, type ZcModelDirectory, type ZcModelEntry, type ZcModelGroup } from './services.ts'

interface ModelSelectorProps {
  readonly language: string
  readonly directory?: ZcModelDirectory
  readonly available?: boolean
  readonly select?: (selection: { provider: string; model: string; reasoningEffort?: string }) => Promise<unknown>
  readonly load?: () => void
  readonly openManageModels: () => void
}

/** One provider's brand color for its dot, keyed by the group id prefix. */
function providerTone(id: string): string {
  let hash = 0
  for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) % 360
  return `hsl(${hash} 55% 45%)`
}

/** The current model's display entry, resolved from the catalog groups. */
function findEntry(groups: readonly ZcModelGroup[], provider: string | undefined, model: string | undefined): ZcModelEntry | undefined {
  if (provider === undefined || model === undefined) return undefined
  return groups.find(group => group.id === provider)?.models.find(entry => entry.id === model)
}

/** The effort label ZCode-style: the effort's name, else its capitalized id. */
function effortLabel(effort: { readonly id: string; readonly name?: string }): string {
  return effort.name ?? effort.id.replace(/^./u, char => char.toUpperCase())
}

/** ZCode-style model selector: pill trigger, grouped searchable popover, effort chips, manage entry. */
export function ZcModelSelector(props: ModelSelectorProps): ReactElement {
  const { language, directory, available = true, select, load, openManageModels } = props
  const zt = zcTranslate(language)
  const snapshot = useStoreSnapshot(directory?.store)
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => { if (available) load?.() }, [available, load])

  const current = snapshot?.current ?? undefined
  const groups = snapshot?.groups ?? []
  const busy = snapshot?.status === 'loading' || snapshot?.status === 'selecting'
  const currentEntry = findEntry(groups, current?.provider, current?.model)
  const currentName = currentEntry?.name ?? current?.model
  const currentEfforts = currentEntry?.reasoning?.efforts ?? []
  const activeEffort = current?.reasoningEffort ?? currentEntry?.reasoning?.defaultEffort

  const label = current === undefined
    ? zt('zc.modelSelector.label')
    : activeEffort === undefined
      ? currentName
      : `${currentName} ${effortLabel({ id: activeEffort, name: currentEfforts.find(effort => effort.id === activeEffort)?.name })}`

  const choose = (group: ZcModelGroup, model: ZcModelEntry): void => {
    if (current?.provider === group.id && current?.model === model.id) { setOpen(false); return }
    const effort = model.reasoning?.defaultEffort
    void select?.({ provider: group.id, model: model.id, ...(effort === undefined ? {} : { reasoningEffort: effort }) })
      .finally(() => { setOpen(false); triggerRef.current?.focus() })
  }
  const chooseEffort = (effort: string): void => {
    if (current === undefined) return
    if (activeEffort === effort) { setOpen(false); return }
    void select?.({ provider: current.provider, model: current.model, reasoningEffort: effort })
      .finally(() => { setOpen(false); triggerRef.current?.focus() })
  }

  return <>
    <button ref={triggerRef} type="button" className="zcPill" disabled={!available || busy && current === undefined}
      aria-haspopup="listbox" aria-expanded={open} aria-label={zt('zc.modelSelector.label')}
      title={current === undefined ? zt('zc.modelSelector.label') : label}
      onClick={() => { setOpen(value => !value) }}>
      <span className="zcPillLabel">{label}</span>
      <svg className="zcPillChevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {open && createPortal(<ZcModelPopover
      groups={groups} current={current} efforts={currentEfforts} activeEffort={activeEffort}
      failures={snapshot?.failures ?? []} busy={busy} zt={zt} anchor={triggerRef.current}
      onPick={choose} onPickEffort={chooseEffort} onClose={() => { setOpen(false); triggerRef.current?.focus() }}
      onManage={() => { setOpen(false); openManageModels() }} />, document.body)}
  </>
}

interface PopoverProps {
  readonly groups: readonly ZcModelGroup[]
  readonly current: { provider: string; model: string; reasoningEffort?: string } | undefined
  readonly efforts: readonly { readonly id: string; readonly name?: string }[]
  readonly activeEffort: string | undefined
  readonly failures: readonly { id: string; name: string; message: string }[]
  readonly busy: boolean
  readonly zt: (key: string, params?: Record<string, string | number>) => string
  readonly anchor: HTMLElement | null
  readonly onPick: (group: ZcModelGroup, model: ZcModelEntry) => void
  readonly onPickEffort: (effort: string) => void
  readonly onClose: () => void
  readonly onManage: () => void
}

function ZcModelPopover({ groups, current, efforts, activeEffort, failures, busy, zt, anchor, onPick, onPickEffort, onClose, onManage }: PopoverProps): ReactElement {
  const [query, setQuery] = useState('')
  const [position, setPosition] = useState<{ left: number; bottom: number } | undefined>(undefined)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return groups
      .map(group => ({
        group,
        models: needle === '' ? group.models : group.models.filter(model =>
          model.name.toLowerCase().includes(needle) || model.id.toLowerCase().includes(needle)),
      }))
      .filter(group => group.models.length > 0)
  }, [groups, query])

  useEffect(() => {
    const place = (): void => {
      if (anchor === null) return
      const rect = anchor.getBoundingClientRect()
      setPosition({ left: rect.left, bottom: window.innerHeight - rect.top + 6 })
    }
    place()
    const onPointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Element && !event.target.closest('.zcPopover') && !event.target.closest('.zcPill')) onClose()
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') onClose() }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [anchor, onClose])

  useEffect(() => { searchRef.current?.focus() }, [])

  // ZCode's palette walks the rows with the arrow keys; focus movement is enough because every
  // row is a real button.
  const onKeyDown = (event: KeyboardEventReact): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const rows = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('button[role="option"]') ?? [])]
    if (rows.length === 0) return
    const index = rows.indexOf(document.activeElement as HTMLButtonElement)
    const next = event.key === 'ArrowDown'
      ? rows[(index + 1 + rows.length) % rows.length]
      : rows[(index - 1 + rows.length) % rows.length]
    next?.focus()
  }

  if (position === undefined) return <></>
  return <div className="zcPopover" role="dialog" aria-label={zt('zc.modelSelector.label')} onKeyDown={onKeyDown}
    style={{ left: `${Math.max(8, Math.min(position.left, window.innerWidth - 312))}px`, bottom: `${position.bottom}px` }}>
    <div className="zcPopoverSearch">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input ref={searchRef} className="zcPopoverInput" type="text" role="searchbox"
        aria-label={zt('zc.modelSelector.search')} placeholder={zt('zc.modelSelector.search')}
        value={query} onChange={event => { setQuery(event.target.value) }} />
    </div>
    <div className="zcPopoverList" ref={listRef} role="listbox" aria-label={zt('zc.modelSelector.label')}>
      {filtered.map(({ group, models }) => <div key={group.id}>
        <div className="zcPopoverGroup">{group.name}</div>
        {models.map(model => {
          const selected = current?.provider === group.id && current?.model === model.id
          return <button key={model.id} type="button" className="zcPopoverItem" role="option" aria-selected={selected}
            disabled={busy} onClick={() => { onPick(group, model) }}>
            <span className="zcProviderDot" style={{ background: providerTone(group.id) }} aria-hidden="true">
              {group.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="zcPopoverItemLabel" title={model.id}>{model.name}</span>
            {selected
              ? <svg className="zcCheck" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
              : <span className="zcCheckPlaceholder" aria-hidden="true" />}
          </button>
        })}
      </div>)}
      {failures.map(failure => <div key={failure.id} className="zcPopoverGroup" title={failure.message}>{failure.name}</div>)}
      {filtered.length === 0 && failures.length === 0 && <div className="zcEmpty" style={{ margin: 8 }}>{zt('zc.modelSelector.empty')}</div>}
    </div>
    {efforts.length > 0 && <div className="zcPopoverEfforts">
      <span className="zcPopoverEffortsLabel">{zt('zc.modelSelector.effort')}</span>
      <div className="zcPopoverEffortsRow">
        {efforts.map(effort => <button key={effort.id} type="button" className="zcChip"
          aria-pressed={activeEffort === effort.id} disabled={busy} onClick={() => { onPickEffort(effort.id) }}>
          {effortLabel(effort)}
        </button>)}
      </div>
    </div>}
    <div className="zcPopoverFooter">
      <button type="button" className="zcPopoverItem" onClick={onManage}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></svg>
        <span>{zt('zc.modelSelector.manage')}</span>
      </button>
    </div>
  </div>
}
