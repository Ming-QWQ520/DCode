/**
 * ZCode-style model management settings section. Replaces the shipped `models` section with
 * ZCode's navigation/detail layout: a provider nav with status dots and an "Add provider"
 * catalog flow over models.dev, and a detail pane carrying the connection rows (API key,
 * base URL) and the model list with per-model badges.
 */

import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { fetchModelsDevCatalog, formatContextWindowLabel, type ModelsDevProvider } from '@dcode/shared/models-dev.ts'
import { zcTranslate } from './locale.ts'
import { providerKeyPresent, providerKeyRefs, zcRemote, type ZcProviderRow } from './services.ts'

interface ManagementProps {
  readonly ctx: Context
  readonly language: string
  readonly openSettings: (section: string) => void
}

interface ProviderViewState {
  readonly row: ZcProviderRow
  readonly keyPresent: boolean
  readonly models: readonly { id: string; name: string }[]
}

interface ManagementState {
  readonly status: 'loading' | 'ready' | 'error'
  readonly providers: readonly ProviderViewState[]
  readonly error: string | null
}

/** One provider's display state derived from rows, credentials and the session catalog. */
export function deriveProviderViews(
  rows: readonly ZcProviderRow[],
  described: Record<string, unknown>,
  catalogGroups: readonly { id: string; models: readonly { id: string; name: string }[] }[],
): ProviderViewState[] {
  const modelsByProvider = new Map(catalogGroups.map(group => [group.id, group.models]))
  return rows
    .filter(row => row.entry.provider !== 'deepseek-account')
    .map(row => ({
      row,
      keyPresent: providerKeyPresent(row, described),
      models: modelsByProvider.get(row.entry.provider) ?? [],
    }))
    .sort((left, right) => left.row.entry.provider.localeCompare(right.row.entry.provider, 'en'))
}

/** One provider's brand color for its avatar dot, keyed by the provider id. */
function providerTone(id: string): string {
  let hash = 0
  for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) % 360
  return `hsl(${hash} 55% 45%)`
}

/** ZCode-style model management page for the DCode settings shell. */
export function ZcModelManagement({ ctx, language }: ManagementProps): ReactElement {
  const zt = zcTranslate(language)
  const [state, setState] = useState<ManagementState>({ status: 'loading', providers: [], error: null })
  const [selected, setSelected] = useState<string | undefined>(undefined)
  const [devCatalog, setDevCatalog] = useState<readonly ModelsDevProvider[] | null>(null)
  const [devStatus, setDevStatus] = useState<'idle' | 'loading' | 'error' | 'done'>('idle')

  const reload = useCallback(async () => {
    setState(current => ({ ...current, status: 'loading', error: null }))
    try {
      const remote = zcRemote(ctx)
      const [providers, catalog] = await Promise.all([
        remote.llm.listConfigurableProviders(),
        remote.session.modelCatalog(),
      ])
      if (!providers.ok) throw new Error(providers.error.message)
      if (!catalog.ok) throw new Error(catalog.error.message)
      const rows = providers.value
      const refs = [...new Set(rows.flatMap(row => providerKeyRefs(row)))]
      const described = await remote.credentials.describe(refs)
      if (!described.ok) throw new Error(described.error.message)
      setState({
        status: 'ready',
        providers: deriveProviderViews(rows, described.value, catalog.value.groups),
        error: null,
      })
    } catch (error) {
      setState({ status: 'error', providers: [], error: error instanceof Error ? error.message : String(error) })
    }
  }, [ctx])

  useEffect(() => { void reload() }, [reload])
  useEffect(() => {
    const remote = zcRemote(ctx)
    const dispose = remote.$on('llm/models-updated', () => { void reload() })
    const disposeCredentials = remote.$on('credentials/record-updated', () => { void reload() })
    return () => { dispose(); disposeCredentials() }
  }, [ctx, reload])

  // ZCode's add-provider flow opens the provider catalog; DCode sources it from models.dev.
  const importFromModelsDev = async (): Promise<void> => {
    setDevStatus('loading')
    try {
      const catalog = await fetchModelsDevCatalog()
      setDevCatalog(catalog.providers)
      setDevStatus('done')
    } catch {
      setDevStatus('error')
    }
  }

  const current = state.providers.find(provider => provider.row.entry.provider === selected)
  const currentDev = devCatalog?.find(provider => provider.id === selected)

  return <div className="zcRoot">
    <div className="zcPageHead">
      <div className="zcPageHeadText">
        <h2 className="zcPageTitle">{zt('zc.models.title')}</h2>
        <p className="zcIntro">{zt('zc.models.intro')}</p>
      </div>
      <div className="zcPageHeadActions">
        <button type="button" className="zcButton" disabled={state.status === 'loading'} onClick={() => { void reload() }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" /></svg>
          {zt('zc.models.refresh')}
        </button>
        <button type="button" className="zcButton" disabled={devStatus === 'loading'} onClick={() => { void importFromModelsDev() }}>
          {devStatus === 'loading' ? zt('zc.models.importing') : zt('zc.models.add')}
        </button>
      </div>
    </div>
    {devStatus === 'error' && <p className="zcNotice" role="alert">{zt('zc.models.importFailed')}</p>}
    {state.status === 'error' && <p className="zcNotice" role="alert">{state.error}</p>}
    <div className="zcPanel">
      <nav className="zcPanelNav" aria-label={zt('zc.models.providers')}>
        <div className="zcNavGroup">{zt('zc.models.providers')}</div>
        {state.providers.map(provider => <ProviderNavItem
          key={provider.row.entry.provider} id={provider.row.entry.provider} name={provider.row.entry.provider}
          selected={selected} onSelect={setSelected}
          state={provider.models.length > 0 ? 'ready' : provider.keyPresent ? 'warn' : 'off'} />)}
        {state.providers.length === 0 && state.status === 'ready' && <div className="zcNavEmpty">{zt('zc.models.empty')}</div>}
        {devCatalog !== null && <>
          <div className="zcNavGroup">{zt('zc.models.catalogGroup')}</div>
          {devCatalog.map(provider => <ProviderNavItem
            key={`dev:${provider.id}`} id={provider.id} name={provider.name}
            selected={selected} onSelect={setSelected} state="ready" />)}
        </>}
      </nav>
      <div className="zcPanelDetail">
        {current !== undefined
          ? <ProviderDetail ctx={ctx} zt={zt} provider={current} onReload={reload} />
          : currentDev !== undefined
            ? <DevProviderDetail zt={zt} provider={currentDev} />
            : <div className="zcEmpty">{zt('zc.models.noProvider')}</div>}
      </div>
    </div>
  </div>
}

function ProviderNavItem({ id, name, selected, onSelect, state }: {
  readonly id: string
  readonly name: string
  readonly selected: string | undefined
  readonly onSelect: (id: string) => void
  readonly state: 'ready' | 'warn' | 'off'
}): ReactElement {
  return <button type="button" className="zcNavItem" data-selected={selected === id} onClick={() => { onSelect(id) }}>
    <span className="zcProviderDot" style={{ background: providerTone(id) }} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
    <span className="zcNavLabel">{name}</span>
    <span className="zcDot" data-state={state} aria-hidden="true" />
  </button>
}

function ProviderDetail({ ctx, zt, provider, onReload }: {
  readonly ctx: Context
  readonly zt: (key: string, params?: Record<string, string | number>) => string
  readonly provider: ProviderViewState
  readonly onReload: () => Promise<void>
}): ReactElement {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const refs = providerKeyRefs(provider.row)
  const ref = refs[0] ?? ''
  const baseUrl = provider.row.baseUrl ?? provider.row.entry.baseUrl ?? ''

  const save = async (value: string | null): Promise<void> => {
    setBusy(true); setError(null)
    try {
      const response = value === null ? await zcRemote(ctx).credentials.unset(ref) : await zcRemote(ctx).credentials.set(ref, value)
      if (!response.ok) setError(response.error.message)
      else { setKey(''); await onReload() }
    } finally { setBusy(false) }
  }

  return <>
    <div className="zcDetailHead">
      <span className="zcProviderDot zcProviderDotLg" style={{ background: providerTone(provider.row.entry.provider) }} aria-hidden="true">
        {provider.row.entry.provider.slice(0, 1).toUpperCase()}
      </span>
      <h3 className="zcName">{provider.row.entry.provider}</h3>
      <span className="zcBadge" data-tone={provider.models.length > 0 ? 'success' : undefined}>
        {provider.models.length > 0 ? zt('zc.models.enabled') : zt('zc.models.unavailable')}
      </span>
    </div>
    {error !== null && <p className="zcNotice" role="alert">{error}</p>}
    <div className="zcGroup">
      <div className="zcGroupHead"><h4 className="zcGroupTitle">API Key</h4>
        <span className="zcBadge" data-tone={provider.keyPresent ? 'success' : undefined}>
          {provider.keyPresent ? zt('zc.models.keyStored') : zt('zc.models.keyMissing')}
        </span></div>
      {!provider.keyPresent && <p className="zcGroupHint">{zt('zc.models.keyHint')}</p>}
      <div className="zcFieldRow">
        <input className="zcInput" type="password" aria-label={zt('zc.models.keyPlaceholder')}
          placeholder={zt('zc.models.keyPlaceholder')} value={key} onChange={event => { setKey(event.target.value) }} />
        <button type="button" className="zcButton" disabled={busy || key.trim() === ''} onClick={() => { void save(key.trim()) }}>{zt('zc.models.keySet')}</button>
        {provider.keyPresent && <button type="button" className="zcButton" data-variant="danger" disabled={busy} onClick={() => { void save(null) }}>{zt('zc.models.keyRemove')}</button>}
      </div>
      {baseUrl !== '' && <div className="zcFieldRow">
        <span className="zcFieldLabel">{zt('zc.models.baseUrl')}</span>
        <span className="zcFieldValue" title={baseUrl}>{baseUrl}</span>
      </div>}
    </div>
    <div className="zcGroup">
      <div className="zcGroupHead"><h4 className="zcGroupTitle">{zt('zc.models.models')}</h4>
        <span className="zcBadge">{zt('zc.models.modelsCount', { count: provider.models.length })}</span></div>
      {provider.models.length === 0
        ? <div className="zcEmpty" style={{ margin: 12 }}>{zt('zc.models.noModels')}</div>
        : provider.models.map(model => <div key={model.id} className="zcModelRow">
          <span className="zcModelName">{model.name}</span>
          <span className="zcModelId" title={model.id}>{model.id}</span>
        </div>)}
    </div>
  </>
}

function DevProviderDetail({ zt, provider }: {
  readonly zt: (key: string, params?: Record<string, string | number>) => string
  readonly provider: ModelsDevProvider
}): ReactElement {
  const contextLabel = useMemo(() => {
    const largest = provider.models.reduce((max, model) => Math.max(max, model.contextWindow ?? 0), 0)
    return formatContextWindowLabel(largest === 0 ? null : largest)
  }, [provider.models])
  return <>
    <div className="zcDetailHead">
      <span className="zcProviderDot zcProviderDotLg" style={{ background: providerTone(provider.id) }} aria-hidden="true">
        {provider.name.slice(0, 1).toUpperCase()}
      </span>
      <h3 className="zcName">{provider.name}</h3>
      <span className="zcBadge">models.dev</span>
      {contextLabel !== null && <span className="zcBadge">{zt('zc.models.context', { label: contextLabel })}</span>}
    </div>
    <p className="zcGroupHint" style={{ margin: '0 0 12px' }}>{zt('zc.models.catalogHint')}</p>
    <div className="zcGroup">
      <div className="zcGroupHead"><h4 className="zcGroupTitle">{zt('zc.models.models')}</h4>
        <span className="zcBadge">{zt('zc.models.modelsCount', { count: provider.models.length })}</span></div>
      {provider.models.map(model => <div key={model.id} className="zcModelRow">
        <span className="zcModelName">{model.name}</span>
        <span className="zcModelId" title={model.id}>{model.id}</span>
        {model.contextWindow !== null && formatContextWindowLabel(model.contextWindow) !== null
          && <span className="zcBadge">{formatContextWindowLabel(model.contextWindow)}</span>}
        {model.inputModalities.includes('image') && <span className="zcBadge">vision</span>}
      </div>)}
    </div>
  </>
}
