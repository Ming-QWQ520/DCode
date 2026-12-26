/**
 * Locally typed faces of the official client services the ZCode-style pages consume. The
 * official packages own the real types (`ClientRemote`, `ConfigForms`); these structural faces
 * exist only at the cast boundary so DCode's client compiles without importing the official
 * model-selection bundle as a dependency.
 */

import { useEffect, useState } from 'react'
import type { Context } from '@deepseek-ai/cordis'

/** One selectable model inside a catalog group, as the session model catalog reports it. */
export interface ZcModelEntry {
  readonly id: string
  readonly name: string
  readonly reasoning?: { readonly defaultEffort?: string; readonly efforts?: readonly { readonly id: string; readonly name?: string }[] }
}

/** One provider group in the model catalog. */
export interface ZcModelGroup {
  readonly id: string
  readonly name: string
  readonly models: readonly ZcModelEntry[]
}

/** The session-independent model catalog the official resolver serves. */
export interface ZcModelCatalog {
  readonly groups: readonly ZcModelGroup[]
  readonly default?: { readonly provider: string; readonly model: string } | null
}

/** Snapshot of one session's model directory store. */
export interface ZcDirectorySnapshot {
  readonly current: { readonly provider: string; readonly model: string; readonly reasoningEffort?: string } | null
  readonly groups: readonly ZcModelGroup[]
  readonly failures: readonly { readonly id: string; readonly name: string; readonly message: string }[]
  readonly status: 'idle' | 'loading' | 'selecting' | 'ready' | 'error'
  readonly error: string | null
}

/** A store the official client packages expose through their slots and services. */
export interface ZcSnapshotStore<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

/** One session's model selection directory. */
export interface ZcModelDirectory {
  readonly store: ZcSnapshotStore<ZcDirectorySnapshot>
  load(): Promise<ZcDirectorySnapshot>
  select(selection: { provider: string; model: string; reasoningEffort?: string }): Promise<{ ok: true } | { ok: false; error: { code: string; message: string } }>
}

/** The service `@deepseek-ai/dsh-client-ui-model-selection` provides inside the client. */
export interface ZcModelDirectories {
  directoryFor(sessionId: string): ZcModelDirectory
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Provided by the official ui-model-selection bundle inside the running client. */
    readonly modelDirectories: ZcModelDirectories
  }
}

/** Row shape `remote.llm.listConfigurableProviders()` answers, as the official settings page reads it. */
export interface ZcProviderRow {
  readonly entry: { readonly provider: string; readonly apiKeyEnv?: string; readonly baseUrl?: string; readonly nativeAuth?: { readonly env?: readonly string[] } | null }
  readonly apiKeyEnv?: string
  readonly baseUrl?: string
}

/** One settings namespace revision, as the config-forms describe face reports it. */
export interface ZcSettingsNamespace {
  readonly ns: string
  readonly revision: number
  readonly value?: Record<string, unknown>
}

/** The config-forms describe face: the settings document, mirrored into the client. */
export interface ZcDescribeFace {
  ensure(): Promise<void>
  getSnapshot(): { readonly view?: { readonly namespaces: readonly ZcSettingsNamespace[]; readonly writable?: boolean }; readonly error: string | null }
  subscribe(listener: () => void): () => void
}

/** Result envelope every remote call answers with. */
export type ZcRemoteResult<T> = { ok: true; value: T } | { ok: false; error: { code: string; message: string } }

/** The remote faces the ZCode-style pages call, as a cast of the real `ClientRemote`. */
export interface ZcRemote {
  readonly session: { modelCatalog(): Promise<ZcRemoteResult<ZcModelCatalog>> }
  readonly commands: { execute(sessionId: string, command: string, args: readonly string[]): Promise<ZcRemoteResult<unknown>> }
  readonly workspaceFiles: {
    list(sessionId: string, path: string, signal?: AbortSignal): Promise<ZcRemoteResult<{ path: string; entries: readonly { name: string; type: 'file' | 'directory' | 'other'; size?: number }[]; truncated?: boolean }>>
  }
  readonly llm: { listConfigurableProviders(): Promise<ZcRemoteResult<readonly ZcProviderRow[]>> }
  readonly credentials: {
    describe(refs: readonly string[]): Promise<ZcRemoteResult<Record<string, unknown>>>
    set(ref: string, value: string): Promise<ZcRemoteResult<unknown>>
    unset(ref: string): Promise<ZcRemoteResult<unknown>>
  }
  readonly settings: { mutate(ns: string, ops: readonly { op: string; path: readonly string[]; value?: unknown }[], revision: number): Promise<ZcRemoteResult<unknown>> }
  $on(event: string, listener: () => void): () => void
}

/** The real remote face, structurally cast for the ZCode-style pages. */
export function zcRemote(ctx: Context): ZcRemote {
  return (ctx as unknown as { remote: ZcRemote }).remote
}

/**
 * One session's projection faces, read off the official session binding. Faces are observable
 * snapshot stores ({ getSnapshot, subscribe }); an unknown key answers a face whose snapshots
 * stay undefined, so callers degrade gracefully when a projection bundle is not composed.
 */
export interface ZcSessionFaces {
  readonly faceOf: (key: string) => ZcSnapshotStore<unknown>
}

/** Resolve a session's projection faces, or undefined without a bound session. */
export function sessionFaces(ctx: Context, sessionId: string | undefined): ZcSessionFaces | undefined {
  if (sessionId === undefined) return undefined
  try {
    const sessions = (ctx as unknown as { sessions?: { binding?(id: string): { session?: { projections?: ZcSessionFaces } } | undefined } }).sessions
    const session = sessions?.binding?.(sessionId)?.session
    const projections = session?.projections
    return projections !== undefined && typeof projections.faceOf === 'function' ? projections : undefined
  } catch {
    return undefined
  }
}

/** The real config-forms describe face, structurally cast. */
export function zcConfigForms(ctx: Context): { describe(): ZcDescribeFace } {
  return (ctx as unknown as { configForms: { describe(): ZcDescribeFace } }).configForms
}

/** The describe face, or undefined while the settings runner has not provided the service. */
export function safeDescribe(ctx: Context): ZcDescribeFace | undefined {
  try {
    const face = zcConfigForms(ctx).describe()
    return typeof face.ensure === 'function' ? face : undefined
  } catch {
    return undefined
  }
}

/** Subscribe to a snapshot store from React with proper cleanup. */
export function useStoreSnapshot<T>(store: ZcSnapshotStore<T> | undefined): T | undefined {
  const [snapshot, setSnapshot] = useState<T | undefined>(() => store?.getSnapshot())
  useEffect(() => {
    if (store === undefined) return
    setSnapshot(store.getSnapshot())
    return store.subscribe(() => { setSnapshot(store.getSnapshot()) })
  }, [store])
  return snapshot
}

/**
 * The credential references a provider's API key is stored under, mirroring the official settings
 * page: the declared environment variable when the route names one, else the derived
 * `PROVIDER_API_KEY` reference.
 */
export function providerKeyRef(provider: string, apiKeyEnv?: string): string[] {
  if (apiKeyEnv !== undefined && apiKeyEnv !== '') return [apiKeyEnv]
  return [`${provider.toUpperCase().replace(/[^A-Z0-9]+/gu, '_')}_API_KEY`]
}

/** All credential references one provider row may store its key under. */
export function providerKeyRefs(row: ZcProviderRow): string[] {
  return [...new Set([...providerKeyRef(row.entry.provider, row.apiKeyEnv), ...row.entry.nativeAuth?.env ?? []])]
}

/** Whether a provider row has its API key stored, from a describe() result. */
export function providerKeyPresent(row: ZcProviderRow, described: Record<string, unknown>): boolean {
  return providerKeyRefs(row).some(ref => {
    const record = described[ref]
    if (typeof record !== 'object' || record === null) return false
    const value = (record as { value?: unknown }).value
    return typeof value === 'string' && value !== ''
  })
}
