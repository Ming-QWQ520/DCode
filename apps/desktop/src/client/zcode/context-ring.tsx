/**
 * ZCode-style context ring for the composer tool row. Occupies the `conversation.input.right`
 * seat, which the official input bar renders immediately LEFT of the model selector: a small
 * circular gauge of the session's context pressure with a percent label that opens a ZCode
 * popover carrying the used/window figures. Data comes from the session's `contextPressure`
 * projection — the same face the official context meter reads — so the ring degrades to an
 * empty 0% seat while no request has been measured yet.
 */

import { useRef, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { zcTranslate } from './locale.ts'
import { sessionFaces, useStoreSnapshot, type ZcSnapshotStore } from './services.ts'

/** The contextPressure projection state the token meter serves. */
interface ContextPressure {
  readonly contextWindow?: number
  readonly pressureTokens?: number
  readonly projectedTokens?: number
}

interface ContextRingProps {
  readonly ctx: Parameters<typeof sessionFaces>[0]
  readonly language: string
  readonly sessionId: string | undefined
  readonly pressure?: ZcSnapshotStore<ContextPressure | undefined>
}

/** The occupancy figure the official context meter derives: projected tokens over the window. */
export function contextOccupancy(pressure: ContextPressure | undefined): { percent: number; used: number; window: number } | undefined {
  const used = pressure?.projectedTokens ?? pressure?.pressureTokens
  const window = pressure?.contextWindow
  if (used === undefined || window === undefined || window <= 0) return undefined
  return { percent: Math.min(100, Math.round(used / window * 100)), used, window }
}

/** Compact thousands/millions token figure for the popover. */
function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(Math.round(value / 10_000) / 100).toFixed(2)}M`
  if (value >= 1_000) return `${(Math.round(value / 10) / 100).toFixed(1)}K`
  return String(value)
}

/** ZCode-style context ring: gauge trigger plus a figures popover, seated left of the model pill. */
export function ZcContextRing({ ctx, language, sessionId, pressure }: ContextRingProps): ReactElement {
  const zt = zcTranslate(language)
  const snapshot = useStoreSnapshot(pressure)
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const occupancy = contextOccupancy(snapshot)

  // The seat renders whenever the session exists, even before the first measured request: the
  // empty ring communicates "context is fresh" rather than hiding the affordance entirely.
  const percent = occupancy?.percent ?? 0
  const radius = 5.5
  const circumference = 2 * Math.PI * radius

  return <>
    <button ref={triggerRef} type="button" className="zcRing" data-testid="desktop-context-ring"
      data-percent={percent} aria-haspopup="dialog" aria-expanded={open}
      aria-label={zt('zc.ring.aria', { percent })} title={zt('zc.ring.title')}
      onClick={() => { setOpen(value => !value) }}>
      <svg className="zcRingGauge" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <circle className="zcRingTrack" cx="8" cy="8" r={radius} fill="none" strokeWidth="2" />
        <circle className="zcRingFill" cx="8" cy="8" r={radius} fill="none" strokeWidth="2"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)}
          transform="rotate(-90 8 8)" strokeLinecap="round" />
      </svg>
      <span className="zcRingLabel">{percent}%</span>
    </button>
    {open && createPortal(<div className="zcPopover zcRingPopover" role="dialog" aria-label={zt('zc.ring.title')}
      ref={popover => {
        if (popover === null || triggerRef.current === null) return
        const rect = triggerRef.current.getBoundingClientRect()
        popover.style.position = 'fixed'
        popover.style.width = '240px'
        popover.style.bottom = `${window.innerHeight - rect.top + 6}px`
        popover.style.left = `${Math.max(8, Math.min(rect.left - 100, window.innerWidth - 252))}px`
      }}
      onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
      <div className="zcRingPopoverHead">
        <span>{zt('zc.ring.used')}</span>
        <span className="zcRingPopoverPercent">{percent}%</span>
      </div>
      {occupancy === undefined
        ? <p className="zcRingPopoverFigures">{zt('zc.ring.fresh')}</p>
        : <p className="zcRingPopoverFigures">~{formatTokens(occupancy.used)} / {formatTokens(occupancy.window)}</p>}
    </div>, document.body)}
  </>
}

/** Build the ring's pressure store for one session, or undefined when projections are unavailable. */
export function pressureStoreFor(ctx: Parameters<typeof sessionFaces>[0], sessionId: string | undefined): ZcSnapshotStore<ContextPressure | undefined> | undefined {
  const faces = sessionFaces(ctx, sessionId)
  if (faces === undefined) return undefined
  try {
    const face = faces.faceOf('contextPressure')
    return typeof face.getSnapshot === 'function' && typeof face.subscribe === 'function'
      ? face as unknown as ZcSnapshotStore<ContextPressure | undefined>
      : undefined
  } catch {
    return undefined
  }
}
