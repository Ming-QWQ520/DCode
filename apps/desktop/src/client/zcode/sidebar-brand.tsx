/**
 * Sidebar branding: the whale logo doubles as the sidebar toggle — the logo shows normally and
 * swaps to a collapse/expand chevron on hover — and the shipped brand name text is cleared so
 * only the whale mark remains.
 */

import type { Context } from '@deepseek-ai/cordis'
import { FishLogo } from '@deepseek-ai/dsh-client-ui-primitives'

interface BrandMarkProps {
  /** Client context, injected by the DCode registrant. */
  readonly ctx: Context
  /** Requested square edge in pixels, from the sidebar's owner props. */
  readonly size: number
  readonly className?: string
}

/** The sidebar brand mark: whale logo at rest, toggle affordance on hover. */
export function ZcBrandMark({ ctx, size, className }: BrandMarkProps) {
  const toggle = (): void => {
    try { ctx.layout.toggleSidebar() } catch { /* The shell is not mounted yet. */ }
  }
  return <span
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

/** The brand name cell: DCode renders no text beside the whale. */
export function ZcBrandName(): null {
  return null
}
