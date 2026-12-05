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
 * Open the settings shell at one section, the way the official composer entries do.
 * @param ctx - Client context.
 * @param section - Settings section id, such as `models`.
 */
export function openSettingsSection(ctx: Context, section: string): void {
  const settings = (ctx as unknown as { settings?: { openSection?(id: string): void } }).settings
  if (settings?.openSection !== undefined) { settings.openSection(section); return }
  const launcherSlot = document.querySelector('[data-dcode-settings-launcher]')
  if (launcherSlot !== null) launcherSlot.dispatchEvent(new CustomEvent('dcode-open-settings', { detail: section }))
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
  options: { readonly name: string; readonly locale?: string; readonly priority?: number },
  inject: (sessionId: string | undefined) => Record<string, unknown>,
  component: (props: never) => ReactElement,
): () => void {
  const slots = ctx.slots as unknown as {
    register(registration: Record<string, unknown>, occupant: (props: never) => ReactElement): () => void
  }
  // Call through the service so `register` keeps its receiver; a detached reference would lose it.
  return slots.register({ ...options, inject }, component)
}
