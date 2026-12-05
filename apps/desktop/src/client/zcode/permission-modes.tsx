/**
 * ZCode-style permission mode selector for the composer tool row. Replaces the official
 * `conversation.input.permission` occupant with a compact popover offering the four modes —
 * 计划模式 / 变更前确认 / 自主模式 / 完全访问 — mapped onto the Host's `permission` settings
 * namespace, with a risk-confirmation dialog before Full access.
 */

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Context } from '@deepseek-ai/cordis'
import { zcTranslate } from './locale.ts'
import { zcConfigForms, type ZcDescribeFace } from './services.ts'

/** The settings namespace the Host's permission presets live under. */
export const PERMISSION_SETTINGS_NS = 'permission'

/** ZCode's four modes mapped onto the DSH preset vocabulary. */
export const MODE_PRESETS = [
  { preset: 'read-only', label: 'zc.permission.plan', body: 'zc.permission.planBody', risky: false },
  { preset: 'workspace-write', label: 'zc.permission.confirm', body: 'zc.permission.confirmBody', risky: false },
  { preset: 'auto', label: 'zc.permission.autonomous', body: 'zc.permission.autonomousBody', risky: false },
  { preset: 'full-access', label: 'zc.permission.fullAccess', body: 'zc.permission.fullAccessBody', risky: true },
] as const

/** Match one catalog preset id against the mode vocabulary; unknown presets answer undefined. */
export function modeOfPreset(preset: string): typeof MODE_PRESETS[number] | undefined {
  const normalized = preset.toLowerCase()
  if (normalized.includes('read')) return MODE_PRESETS[0]
  if (normalized.includes('auto')) return MODE_PRESETS[2]
  if (normalized.includes('full')) return MODE_PRESETS[3]
  if (normalized.includes('workspace') || normalized.includes('write')) return MODE_PRESETS[1]
  return undefined
}

interface PermissionModesProps {
  readonly ctx: Context
  readonly language: string
  readonly locked: boolean
}

interface PermissionState {
  readonly status: 'loading' | 'ready' | 'unavailable' | 'saving'
  readonly current: string | undefined
  readonly revision: number | null
  readonly writable: boolean
  readonly error: string | null
}

/** ZCode-style permission mode selector with a risk confirmation for Full access. */
export function ZcPermissionModes({ ctx, language, locked }: PermissionModesProps) {
  const zt = zcTranslate(language)
  const [state, setState] = useState<PermissionState>({ status: 'loading', current: undefined, revision: null, writable: false, error: null })
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const faceRef = useRef(zcConfigForms(ctx).describe())

  useEffect(() => {
    let disposed = false
    const face = faceRef.current
    if (face === undefined) {
      setState(current => ({ ...current, status: 'unavailable', error: null }))
      return
    }
    const derive = (): void => {
      const mirrored = face.getSnapshot()
      if (mirrored.view === undefined) {
        if (!disposed && mirrored.error !== null) setState(current => ({ ...current, status: 'unavailable', error: mirrored.error }))
        return
      }
      const namespace = mirrored.view.namespaces.find(entry => entry.ns === PERMISSION_SETTINGS_NS)
      if (namespace === undefined) {
        if (!disposed) setState(current => ({ ...current, status: 'unavailable', error: null }))
        return
      }
      const value = namespace.value?.defaultPreset
      if (!disposed) setState({
        status: 'ready',
        current: typeof value === 'string' ? value : undefined,
        revision: namespace.revision,
        writable: true,
        error: null,
      })
    }
    void face.ensure().then(derive, () => { if (!disposed) setState(current => ({ ...current, status: 'unavailable', error: null })) })
    const dispose = face.subscribe(derive)
    return () => { disposed = true; dispose() }
  }, [])

  const apply = async (preset: string): Promise<void> => {
    if (state.status !== 'ready' || !state.writable || state.revision === null) return
    setState(current => ({ ...current, status: 'saving' }))
    const response = await ctx.remote.settings.mutate(
      PERMISSION_SETTINGS_NS,
      [{ op: 'set', path: ['defaultPreset'], value: preset }],
      state.revision,
    )
    if (!response.ok) setState(current => ({ ...current, status: 'ready', error: response.error.message }))
    else setState(current => ({ ...current, status: 'ready', current: preset, error: null }))
  }

  // The docked composer contains its content, so both portalled layers attach to the body.
  useEffect(() => {
    if (!open && !confirming) return
    const onPointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Element && !event.target.closest('.zcPopover') && !event.target.closest('.zcPill')
        && !event.target.closest('.zcConfirm')) setOpen(false)
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') { setConfirming(false); setOpen(false) } }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, confirming])

  const pick = (mode: typeof MODE_PRESETS[number]): void => {
    if (mode.risky && mode.preset !== state.current) { setConfirming(true); setAcknowledged(false); return }
    void apply(mode.preset)
  }

  const currentMode = state.current === undefined ? undefined : modeOfPreset(state.current)

  return <>
    <button ref={triggerRef} type="button" className="zcPill" disabled={locked || state.status === 'unavailable'}
      aria-haspopup="menu" aria-expanded={open} aria-label={zt('zc.permission.title')}
      onClick={() => { setOpen(value => !value) }}>
      <span className="zcPillLabel">{currentMode === undefined ? zt('zc.permission.title') : zt(currentMode.label)}</span>
      <svg className="zcPillChevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {open && createPortal(<div className="zcPopover" role="menu" aria-label={zt('zc.permission.title')} style={{ zIndex: 90 }}
      ref={popover => {
        if (popover === null || triggerRef.current === null) return
        const rect = triggerRef.current.getBoundingClientRect()
        popover.style.position = 'fixed'
        popover.style.top = '36px'
        popover.style.width = '300px'
        popover.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 312))}px`
      }}>
      <div className="zcPopoverList" role="group">
        {state.status === 'loading' && <div className="zcEmpty" style={{ margin: 8 }}>{zt('zc.permission.loading')}</div>}
        {state.status === 'unavailable' && <div className="zcEmpty" style={{ margin: 8 }}>{zt('zc.permission.unavailable')}</div>}
        {state.error !== null && <p className="zcNotice" style={{ margin: 8 }} role="alert">{state.error}</p>}
        {state.status !== 'loading' && state.status !== 'unavailable' && MODE_PRESETS.map(mode => <button
          key={mode.preset} type="button" className="zcModeRow" role="menuitemradio"
          aria-checked={mode.preset === state.current} disabled={state.status === 'saving'}
          onClick={() => { pick(mode); if (!mode.risky || mode.preset === state.current) setOpen(false) }}>
          <span className="zcModeRadio" aria-hidden="true" />
          <span>
            <span className="zcModeName">{zt(mode.label)}</span>
            <span className="zcModeBody" style={{ display: 'block' }}>{zt(mode.body)}</span>
          </span>
        </button>)}
      </div>
    </div>, document.body)}
    {confirming && createPortal(<div className="zcConfirmMask" role="presentation">
      <div className="zcConfirm" role="dialog" aria-modal="true" aria-label={zt('zc.permission.confirmTitle')}>
        <h3>{zt('zc.permission.confirmTitle')}</h3>
        <p>{zt('zc.permission.confirmRisk')}</p>
        <label><input type="checkbox" checked={acknowledged} onChange={event => { setAcknowledged(event.target.checked) }} />{zt('zc.permission.confirmAck')}</label>
        <div className="zcConfirmActions">
          <button type="button" className="zcButton" onClick={() => { setConfirming(false) }}>{zt('zc.permission.cancel')}</button>
          <button type="button" className="zcButton" data-variant="primary" disabled={!acknowledged}
            onClick={() => { setConfirming(false); void apply('full-access') }}>{zt('zc.permission.confirmEnable')}</button>
        </div>
      </div>
    </div>, document.body)}
  </>
}
