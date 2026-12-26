/**
 * ZCode-style permission mode selector for the composer tool row. Replaces the official
 * `conversation.input.permission` occupant with a compact popover offering the four modes —
 * 计划模式 / 仅可查看 / 工作区内修改 / 完全权限 — with a risk-confirmation dialog before Full
 * access. With a live session the selection rides the official surfaces: `/permission <preset>`
 * switches the current session and 计划模式 additionally turns on ZCode's plan mode (`/plan`),
 * whose review badge occupies the composer's plan seat; the plan projection mirrors the state.
 * Without a session the selector writes the Host's `permission.defaultPreset` for future ones.
 */

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Context } from '@deepseek-ai/cordis'
import { zcTranslate } from './locale.ts'
import { sessionFaces, useStoreSnapshot, zcConfigForms, zcRemote, type ZcDescribeFace, type ZcSnapshotStore } from './services.ts'

/** The settings namespace the Host's permission presets live under. */
export const PERMISSION_SETTINGS_NS = 'permission'

/** The selector vocabulary: ZCode's plan mode plus the official permission preset ids, as the `/permission` command and catalog spell them. */
export const MODE_PRESETS = [
  { preset: 'plan', command: 'read-only', label: 'zc.permission.plan', body: 'zc.permission.planBody', risky: false },
  { preset: 'read-only', command: 'read-only', label: 'zc.permission.readOnly', body: 'zc.permission.readOnlyBody', risky: false },
  { preset: 'workspace-write', command: 'workspace-write', label: 'zc.permission.workspaceWrite', body: 'zc.permission.workspaceWriteBody', risky: false },
  { preset: 'full-access', command: 'full-access', label: 'zc.permission.fullAccess', body: 'zc.permission.fullAccessBody', risky: true },
] as const

/** Match one preset id (session selection, catalog value or default) against the mode vocabulary. */
export function modeOfPreset(preset: string | undefined): typeof MODE_PRESETS[number] | undefined {
  if (preset === undefined) return undefined
  const normalized = preset.toLowerCase()
  if (normalized.includes('plan')) return MODE_PRESETS[0]
  if (normalized.includes('read')) return MODE_PRESETS[1]
  // A stored 自主模式 default from the retired selector degrades to the closest surviving
  // preset instead of an unlabeled pill.
  if (normalized.includes('auto')) return MODE_PRESETS[2]
  if (normalized.includes('workspace') || normalized.includes('write')) return MODE_PRESETS[2]
  if (normalized.includes('full')) return MODE_PRESETS[3]
  return undefined
}

/** The session permission selection the official presets projection serves. */
interface PermissionSelection {
  readonly currentValue?: string
}

/** The session plan projection state. */
interface PlanProjection {
  readonly active?: boolean
  readonly pending?: boolean
}

/** ZCode's badge rule: a pending plan is not yet an active one. */
export function planActive(plan: PlanProjection | undefined | null): boolean {
  return plan === undefined || plan === null ? false : plan.pending ? plan.active !== true : plan.active === true
}

interface PermissionModesProps {
  readonly ctx: Context
  readonly language: string
  readonly locked: boolean
  readonly sessionId?: string
}

interface PermissionState {
  readonly status: 'loading' | 'ready' | 'unavailable' | 'saving'
  readonly current: string | undefined
  readonly revision: number | null
  readonly writable: boolean
  readonly error: string | null
}

/** Resolve a session projection face into an observable store, or undefined when unavailable. */
function sessionStore<T>(ctx: Context, sessionId: string | undefined, key: string): ZcSnapshotStore<T | undefined> | undefined {
  const faces = sessionFaces(ctx, sessionId)
  if (faces === undefined) return undefined
  try {
    const face = faces.faceOf(key)
    return typeof face.getSnapshot === 'function' && typeof face.subscribe === 'function'
      ? face as unknown as ZcSnapshotStore<T | undefined>
      : undefined
  } catch {
    return undefined
  }
}

/** ZCode-style permission mode selector with a risk confirmation for Full access. */
export function ZcPermissionModes({ ctx, language, locked, sessionId }: PermissionModesProps) {
  const zt = zcTranslate(language)
  const [state, setState] = useState<PermissionState>({ status: 'loading', current: undefined, revision: null, writable: false, error: null })
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const faceRef = useRef<ZcDescribeFace | undefined>(undefined)
  if (faceRef.current === undefined) {
    try { faceRef.current = zcConfigForms(ctx).describe() } catch { faceRef.current = undefined }
  }
  // The live session's own selection and plan state, mirrored from the projections the official
  // composer control reads. Both faces answer undefined snapshots until the session serves them.
  const selection = useStoreSnapshot(sessionStore<PermissionSelection>(ctx, sessionId, 'permissions'))
  const plan = useStoreSnapshot(sessionStore<PlanProjection>(ctx, sessionId, 'plan'))
  const sessionCurrent = typeof selection?.currentValue === 'string' ? selection.currentValue : undefined
  const planOn = planActive(plan)

  useEffect(() => {
    let disposed = false
    const face = faceRef.current
    if (face === undefined) {
      setState(current => ({ ...current, status: sessionId === undefined ? 'unavailable' : 'ready', error: null }))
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
        if (!disposed) setState(current => ({ ...current, status: sessionId === undefined ? 'unavailable' : 'ready', error: null }))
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
    void face.ensure().then(derive, () => { if (!disposed) setState(current => ({ ...current, status: sessionId === undefined ? 'unavailable' : 'ready', error: null })) })
    const dispose = face.subscribe(derive)
    return () => { disposed = true; dispose() }
  }, [sessionId])

  /** Run one slash command on the live session; failures surface in the popover. */
  const runCommand = async (command: string): Promise<boolean> => {
    if (sessionId === undefined) return false
    try {
      const result = await zcRemote(ctx).commands.execute(sessionId, command, [])
      if (!result.ok) { setState(current => ({ ...current, error: result.error.message })); return false }
      // An ok envelope without a value is the command runner's "unknown command" answer.
      return result.value !== undefined
    } catch {
      return false
    }
  }

  const applyDefault = async (preset: string): Promise<void> => {
    if (state.revision === null) return
    setState(current => ({ ...current, status: 'saving' }))
    const response = await ctx.remote.settings.mutate(
      PERMISSION_SETTINGS_NS,
      [{ op: 'set', path: ['defaultPreset'], value: preset }],
      state.revision,
    )
    if (!response.ok) setState(current => ({ ...current, status: 'ready', error: response.error.message }))
    else setState(current => ({ ...current, status: 'ready', current: preset, error: null }))
  }

  /** ZCode's mode change: with a session, the command path; 计划模式 rides `/plan` beside the preset. */
  const apply = async (mode: typeof MODE_PRESETS[number]): Promise<void> => {
    if (sessionId !== undefined) {
      if (mode.preset === 'plan') {
        // ZCode's plan mode: turn on the official plan review flow; keep the read-only preset
        // as the fallback when the host does not compose plan mode.
        const ok = await runCommand('/plan')
        if (!ok) await runCommand(`/permission ${mode.command}`)
      } else {
        if (planOn) await runCommand('/plan off')
        await runCommand(`/permission ${mode.command}`)
      }
      setState(current => ({ ...current, status: 'ready', error: null }))
      return
    }
    if (state.status !== 'ready' || !state.writable) return
    // 计划模式 has no Host preset, so the default for future sessions falls back to its read-only command.
    await applyDefault(mode.command)
  }

  // The docked composer contains its content, so both portalled layers attach to the body.
  useEffect(() => {
    if (!open && !confirming) return
    const onPointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Element && !event.target.closest('.zcPopover') && !event.target.closest('.zcPill')
        && !event.target.closest('.zcConfirm')) setOpen(false)
    }
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') { if (confirming) setConfirming(false); else setOpen(false) } }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, confirming])

  const pick = (mode: typeof MODE_PRESETS[number]): void => {
    if (mode.risky && modeOfPreset(sessionCurrent ?? state.current)?.preset !== mode.preset) {
      setConfirming(true); setAcknowledged(false); return
    }
    void apply(mode)
  }

  const currentMode = modeOfPreset(sessionCurrent ?? state.current)
  const labelMode = planOn ? MODE_PRESETS[0] : currentMode
  const checkedMode = planOn ? MODE_PRESETS[0] : currentMode

  return <>
    <button ref={triggerRef} type="button" className="zcPill" disabled={locked || (sessionId === undefined && state.status === 'unavailable')}
      aria-haspopup="menu" aria-expanded={open} aria-label={zt('zc.permission.title')}
      onClick={() => { setOpen(value => !value) }}>
      <span className="zcPillLabel">{labelMode === undefined ? zt('zc.permission.title') : zt(labelMode.label)}</span>
      <svg className="zcPillChevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {open && createPortal(<div className="zcPopover" role="menu" aria-label={zt('zc.permission.title')}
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
        {state.status === 'unavailable' && sessionId === undefined && <div className="zcEmpty" style={{ margin: 8 }}>{zt('zc.permission.unavailable')}</div>}
        {state.error !== null && <p className="zcNotice" style={{ margin: 8 }} role="alert">{state.error}</p>}
        {(sessionId !== undefined || state.status !== 'unavailable') && MODE_PRESETS.map(mode => <button
          key={mode.preset} type="button" className="zcModeRow" role="menuitemradio"
          aria-checked={mode === checkedMode}
          disabled={state.status === 'saving'}
          onClick={() => { pick(mode); if (!mode.risky || sessionCurrent === mode.preset) setOpen(false) }}>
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
            onClick={() => { setConfirming(false); void apply(MODE_PRESETS[3]) }}>{zt('zc.permission.confirmEnable')}</button>
        </div>
      </div>
    </div>, document.body)}
  </>
}
