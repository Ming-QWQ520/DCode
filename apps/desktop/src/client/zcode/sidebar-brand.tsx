/**
 * Sidebar branding. Expanded, the whale logo doubles as the sidebar toggle — the logo shows
 * normally and swaps to a panel glyph on hover; the brand row carries no wordmark, matching
 * ZCode's icon-only sidebar top. In the collapsed rail the official toggle already swaps the
 * whale for its own panel glyph, so the mark renders as the plain logo and lets the surrounding
 * button own the click.
 */

import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { FishLogo } from '@deepseek-ai/dsh-client-ui-primitives'

interface BrandMarkProps {
  /** Client context, injected by the DCode registrant. */
  readonly ctx: Context
  /** Requested square edge in pixels, from the sidebar's owner props. */
  readonly size: number
  readonly className?: string
}

/** Whether the mark renders inside the official collapsed-rail toggle button. */
function insideRailToggle(element: HTMLElement | null): boolean {
  return element !== null && element.closest('button[data-sidebar-toggle]') !== null
}

/** The sidebar brand mark: whale logo at rest, toggle affordance on hover; plain in the rail. */
export function ZcBrandMark({ ctx, size, className }: BrandMarkProps): ReactElement {
  const host = useRef<HTMLSpanElement | null>(null)
  // The expanded brand row renders the mark beside the toggle button; the collapsed rail
  // renders it inside the toggle itself (its railMark span). The occupant remounts whenever
  // the wide content unmounts, so one settled check covers both seats.
  const [rail, setRail] = useState(false)
  useEffect(() => { setRail(insideRailToggle(host.current)) }, [])
  if (rail) return <span ref={host} className={className ?? ''}><FishLogo size={size} /></span>
  const toggle = (): void => {
    try { ctx.layout.toggleSidebar() } catch { /* The shell is not mounted yet. */ }
  }
  return <span
    ref={host}
    className={`zcBrandToggle ${className ?? ''}`}
    role="button" tabIndex={0} aria-label="Toggle sidebar" title="Toggle sidebar"
    onClick={event => { event.stopPropagation(); toggle() }}
    onKeyDown={event => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault(); event.stopPropagation(); toggle()
    }}>
    <span className="zcBrandLogo"><FishLogo size={size} /></span>
    <span className="zcBrandChevron" aria-hidden="true">
      <svg width={Math.max(14, Math.round(size * 0.7))} height={Math.max(14, Math.round(size * 0.7))} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="18" height="18" x="3" y="3" rx="2" />
        <path d="M9 3v18" />
      </svg>
    </span>
  </span>
}

/**
 * The brand name cell: intentionally empty. ZCode's sidebar top is icon-only, and an
 * unoccupied seat would let the official wordmark fall through — the occupant keeps the seat.
 */
export function ZcBrandName(): ReactElement {
  return <span className="zcBrandName" aria-hidden="true" />
}
