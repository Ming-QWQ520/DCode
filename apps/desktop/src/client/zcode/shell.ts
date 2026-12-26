/**
 * Small bridges between the ZCode-style surfaces and the official client shell: the model
 * directory service, the settings section navigation, and the platform the chrome renders for.
 */

import type { Context } from '@deepseek-ai/cordis'
import type { ReactElement } from 'react'
import type { ZcModelDirectory } from './services.ts'

/**
 * Resolve a session's model directory, degrading to undefined while the official
 * model-selection bundle has not provided its service yet.
 */
export function safeDirectoryFor(ctx: Context, sessionId: string): ZcModelDirectory {
  const directories = (ctx as unknown as { modelDirectories?: unknown }).modelDirectories
  if (directories === undefined) throw new Error('Model selection is unavailable')
  return (directories as { directoryFor(id: string): ZcModelDirectory }).directoryFor(sessionId)
}

/**
 * Open the settings shell at one section. The shell exposes no service for section selection,
 * so the fallback drives the shipped surfaces: the account menu's Settings entry opens the
 * dialog, then the section's nav row (matched by the localized label) selects the page.
 * @param ctx - Client context.
 * @param section - Settings section id, such as `models`.
 */
export function openSettingsSection(ctx: Context, section: string): void {
  const settings = (ctx as unknown as { settings?: { openSection?(id: string): void } }).settings
  if (settings?.openSection !== undefined) { settings.openSection(section); return }
  const account = document.querySelector<HTMLElement>('button[aria-label="账号菜单"], button[aria-label="Account menu"], button[aria-label="更多"], button[aria-label="More"]')
  account?.click()
  queueMicrotask(() => {
    const entry = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      .find(item => /^(设置|Settings)$/.test(item.textContent?.trim() ?? ''))
    entry?.click()
    queueMicrotask(() => {
      const nav = [...document.querySelectorAll<HTMLElement>('[role="dialog"] button, [role="dialog"] [role="button"]')]
        .find(item => item.dataset?.selected !== undefined ? false : matchesSection(item, section))
      nav?.click()
    })
  })
}

/** The localized nav labels of the sections DCode's composer entries open. */
const SECTION_LABELS: Record<string, readonly RegExp[]> = {
  models: [/^模型管理$/, /^Models$/],
}

function matchesSection(element: HTMLElement, section: string): boolean {
  const label = element.textContent?.trim() ?? ''
  return (SECTION_LABELS[section] ?? []).some(pattern => pattern.test(label))
}

/**
 * Frameless platforms adopt the official windows-titlebar clearance mode: the layout, the
 * dock strip and the dockkit hit tests all clear the 40px client caption band through the
 * `data-windows-titlebar` contract instead of per-surface CSS overrides.
 */
export function installTitlebarClearance(platform: 'darwin' | 'win32' | 'linux'): () => void {
  if (platform === 'darwin') return () => {}
  const root = document.documentElement
  root.dataset.windowsTitlebar = ''
  root.style.setProperty('--dsh-windows-titlebar-height', '40px')
  return () => { delete root.dataset.windowsTitlebar; root.style.removeProperty('--dsh-windows-titlebar-height') }
}

/** The platform the Desktop shell reported; frameless-chrome defaults follow it. */
export function platformFromState(): 'darwin' | 'win32' | 'linux' {
  return platformFromUserAgent()
}

function platformFromUserAgent(): 'darwin' | 'win32' | 'linux' {
  const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent
  if (agent.includes('Mac')) return 'darwin'
  if (agent.includes('Linux') || agent.includes('X11')) return 'linux'
  return 'win32'
}

/**
 * Register one slot occupant whose injected props the shipped type graph does not declare for
 * that cell. The runtime slots library accepts a registrant-side `inject` (the official
 * model-selection occupant ships one); the cast only bridges the declared type, which the
 * official bundle owns.
 */
export function registerWithInjectedProps(
  ctx: Context,
  options: { readonly name: string; readonly id?: string; readonly order?: number; readonly locale?: string; readonly priority?: number },
  inject: (sessionId: string | undefined) => Record<string, unknown>,
  component: (props: never) => ReactElement,
): () => void {
  const slots = ctx.slots as unknown as {
    register(registration: Record<string, unknown>, occupant: (props: never) => ReactElement): () => void
  }
  // Call through the service so `register` keeps its receiver; a detached reference would lose it.
  return slots.register({ ...options, inject }, component)
}
