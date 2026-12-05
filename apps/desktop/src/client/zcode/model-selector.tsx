/**
 * ZCode-style model selector for the composer tool row. Replaces the official
 * `conversation.input.model` occupant with a search-filtered, provider-grouped popover and a
 * "Manage models" entry that opens the model management settings section.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import type { Context } from '@deepseek-ai/cordis'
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

function flattenGroups(groups: readonly ZcModelGroup[]): { group: ZcModelGroup; model: ZcModelEntry }[] {
  return groups.flatMap(group => group.models.map(model => ({ group, model })))
}

/** ZCode-style model selector: trigger with current model, grouped searchable popover, manage entry. */
export function ZcModelSelector(props: ModelSelectorProps) {
  const { language, directory, available = true, select, load, openManageModels } = props
  const zt = zcTranslate(language)
  const snapshot = useStoreSnapshot(directory?.store)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => { if (available) load?.() }, [available, load])

  const current = snapshot?.current ?? undefined
  const groups = snapshot?.groups ?? []
  const busy = snapshot?.status === 'loading' || snapshot?.status === 'selecting'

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

  const currentLabel = current === undefined
    ? zt('zc.modelSelector.label')
    : `${current.provider}/${current.model}`

  const choose = (group: ZcModelGroup, model: ZcModelEntry): void => {
    if (current?.provider === group.id && current?.model === model.id) { setOpen(false); return }
    const effort = model.reasoning?.defaultEffort
    void select?.({ provider: group.id, model: model.id, ...(effort === undefined ? {} : { reasoningEffort: effort }) })
      .finally(() => { setOpen(false); triggerRef.current?.focus() })
  }

  return <>
    <button ref={triggerRef} type="button" className="zcTrigger" disabled={!available || busy && current === undefined}
      aria-haspopup="listbox" aria-expanded={open} aria-label={zt('zc.modelSelector.label')}
      onClick={() => { setOpen(value => !value) }}>
      <span className="zcTriggerLabel" title={currentLabel}>{current === undefined ? zt('zc.modelSelector.label') : currentLabel}</span>
    </button>
    {open && <ZcModelPopover
      query={query} onQuery={setQuery} groups={filtered} current={current} failures={snapshot?.failures ?? []}
      busy={busy} onPick={choose} onClose={() => { setOpen(false); triggerRef.current?.focus() }}
      onManage={() => { setOpen(false); openManageModels() }} zt={zt} anchor={triggerRef.current} />}
  </>
}

interface PopoverProps {
  readonly query: string
  readonly onQuery: (value: string) => void
  readonly groups: readonly { group: ZcModelGroup; models: readonly ZcModelEntry[] }[]
  readonly current: { provider: string; model: string } | undefined
  readonly failures: readonly { id: string; name: string; message: string }[]
  readonly busy: boolean
  readonly onPick: (group: ZcModelGroup, model: ZcModelEntry) => void
  readonly onClose: () => void
  readonly onManage: () => void
  readonly zt: (key: string, params?: Record<string, string | number>) => string
  readonly anchor: HTMLElement | null
}

function ZcModelPopover({ query, onQuery, groups, current, failures, busy, onPick, onClose, onManage, zt, anchor }: PopoverProps) {
  const [position, setPosition] = useState<{ left: number; bottom: number } | undefined>(undefined)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const place = (): void => {
      if (anchor === null) return
      const rect = anchor.getBoundingClientRect()
      setPosition({ left: rect.left, bottom: window.innerHeight - rect.top + 6 })
    }
    place()
    const onPointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Element && !event.target.closest('.zcPopover') && !event.target.closest('.zcTrigger')) onClose()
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

  if (position === undefined) return null
  return <div className="zcPopover" role="dialog" aria-label={zt('zc.modelSelector.label')}
    style={{ left: `${Math.max(8, Math.min(position.left, window.innerWidth - 296))}px`, bottom: `${position.bottom}px` }}>
    <div className="zcPopoverSearch">
      <input ref={searchRef} className="zcInput" style={{ height: 28 }} type="text" role="searchbox"
        aria-label={zt('zc.modelSelector.search')} placeholder={zt('zc.modelSelector.search')}
        value={query} onChange={event => { onQuery(event.target.value) }} />
    </div>
    <div className="zcPopoverList" role="listbox" aria-label={zt('zc.modelSelector.label')}>
      {groups.map(({ group, models }) => <div key={group.id}>
        <div className="zcPopoverGroup">{group.name}</div>
        {models.map(model => {
          const selected = current?.provider === group.id && current?.model === model.id
          return <button key={model.id} type="button" className="zcPopoverItem" role="option" aria-selected={selected}
            disabled={busy} onClick={() => { onPick(group, model) }}>
            <span className="zcPopoverItemLabel" title={model.id}>{model.name}</span>
            {selected && <span className="zcBadge" data-tone="primary">✓</span>}
          </button>
        })}
      </div>)}
      {failures.map(failure => <div key={failure.id} className="zcPopoverGroup" title={failure.message}>{failure.name}</div>)}
      {groups.length === 0 && failures.length === 0 && <div className="zcEmpty" style={{ margin: 8 }}>{zt('zc.modelSelector.empty')}</div>}
    </div>
    <div className="zcPopoverFooter">
      <button type="button" className="zcPopoverItem" onClick={onManage}>{zt('zc.modelSelector.manage')}</button>
    </div>
  </div>
}
