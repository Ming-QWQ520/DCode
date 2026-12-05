/**
 * ZCode-style model management settings section. Replaces the shipped `models` section with a
 * navigation/detail layout: provider cards with status dots, per-provider API key management
 * over the Host credentials face, model rows with badges, and models.dev catalog import.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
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

/** ZCode-style model management page for the DCode settings shell. */
export function ZcModelManagement({ ctx, language }: ManagementProps) {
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
    <div className="zcHeader">
      <p className="zcIntro" style={{ margin: 0 }}>{zt('zc.models.intro')}</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="zcButton" disabled={state.status === 'loading'} onClick={() => { void reload() }}>{zt('zc.models.refresh')}</button>
        <button type="button" className="zcButton" data-variant="primary" disabled={devStatus === 'loading'} onClick={() => { void importFromModelsDev() }}>
          {devStatus === 'loading' ? zt('zc.models.importing') : zt('zc.models.import')}
        </button>
      </div>
    </div>
    {devStatus === 'error' && <p className="zcNotice" role="alert">{zt('zc.models.importFailed')}</p>}
    {devStatus === 'done' && devCatalog !== null && <p className="zcBadge" data-tone="success" style={{ marginBottom: 12 }}>{zt('zc.models.importDone', { count: devCatalog.length })}</p>}
    {state.status === 'error' && <p className="zcNotice" role="alert">{state.error}</p>}
    <div className="zcPanel">
      <nav className="zcPanelNav" aria-label={zt('zc.models.providers')}>
        <div className="zcNavGroup">{zt('zc.models.providers')}</div>
        {state.providers.map(provider => <ProviderNavItem
          key={provider.row.entry.provider} id={provider.row.entry.provider} selected={selected}
          onSelect={setSelected} state={provider.models.length > 0 ? 'ready' : provider.keyPresent ? 'warn' : 'off'} />)}
        {devCatalog !== null && <>
          <div className="zcNavGroup">{zt('zc.models.importedProviders')}</div>
          {devCatalog.slice(0, 24).map(provider => <ProviderNavItem
            key={`dev:${provider.id}`} id={provider.id} selected={selected}
            onSelect={setSelected} state="ready" />)}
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

function ProviderNavItem({ id, selected, onSelect, state }: {
  readonly id: string
  readonly selected: string | undefined
  readonly onSelect: (id: string) => void
  readonly state: 'ready' | 'warn' | 'off'
}) {
  return <button type="button" className="zcNavItem" data-selected={selected === id} onClick={() => { onSelect(id) }}>
    <span className="zcNavLogo" aria-hidden="true">{id.slice(0, 1)}</span>
    <span className="zcNavLabel">{id}</span>
    <span className="zcDot" data-state={state} aria-hidden="true" />
  </button>
}

function ProviderDetail({ ctx, zt, provider, onReload }: {
  readonly ctx: Context
  readonly zt: (key: string, params?: Record<string, string | number>) => string
  readonly provider: ProviderViewState
  readonly onReload: () => Promise<void>
}) {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const refs = providerKeyRefs(provider.row)
  const ref = refs[0] ?? ''

  const save = async (value: string | null): Promise<void> => {
    setBusy(true); setError(null)
    try {
      const response = value === null ? await zcRemote(ctx).credentials.unset(ref) : await zcRemote(ctx).credentials.set(ref, value)
      if (!response.ok) setError(response.error.message)
      else { setKey(''); await onReload() }
    } finally { setBusy(false) }
  }

  return <>
    <div className="zcHeader">
      <div className="zcHeaderTitle">
        <span className="zcNavLogo" aria-hidden="true" style={{ width: 20, height: 20, fontSize: 12 }}>{provider.row.entry.provider.slice(0, 1)}</span>
        <h3 className="zcName">{provider.row.entry.provider}</h3>
        <span className="zcBadge" data-tone={provider.models.length > 0 ? 'success' : undefined}>
          {provider.models.length > 0 ? zt('zc.models.enabled') : zt('zc.models.unavailable')}
        </span>
      </div>
    </div>
    {error !== null && <p className="zcNotice" role="alert">{error}</p>}
    <div className="zcGroup">
      <div className="zcGroupHead"><h4 className="zcGroupTitle">{zt('zc.models.keyStored') === 'API 密钥已保存' ? 'API' : 'API'}</h4>
        <span className="zcBadge" data-tone={provider.keyPresent ? 'success' : undefined}>{provider.keyPresent ? zt('zc.models.keyStored') : zt('zc.models.keyMissing')}</span></div>
      <div className="zcFieldRow">
        <span className="zcFieldLabel">API Key</span>
        <input className="zcInput" type="password" aria-label={zt('zc.models.keyPlaceholder')}
          placeholder={zt('zc.models.keyPlaceholder')} value={key} onChange={event => { setKey(event.target.value) }} />
        <button type="button" className="zcButton" disabled={busy || key.trim() === ''} onClick={() => { void save(key.trim()) }}>{zt('zc.models.keySet')}</button>
        {provider.keyPresent && <button type="button" className="zcButton" data-variant="danger" disabled={busy} onClick={() => { void save(null) }}>{zt('zc.models.keyRemove')}</button>}
      </div>
      {(provider.row.baseUrl ?? provider.row.entry.baseUrl ?? '') !== '' && <div className="zcFieldRow">
        <span className="zcFieldLabel">{zt('zc.models.baseUrl')}</span>
        <span className="zcFieldValue" title={provider.row.baseUrl ?? provider.row.entry.baseUrl}>{provider.row.baseUrl ?? provider.row.entry.baseUrl}</span>
      </div>}
    </div>
    <div className="zcGroup">
      <div className="zcGroupHead"><h4 className="zcGroupTitle">{zt('zc.models.models')}</h4>
        <span className="zcBadge">{String(provider.models.length)}</span></div>
      {provider.models.length === 0
        ? <div className="zcEmpty" style={{ margin: 12 }}>{zt('zc.models.noModels')}</div>
        : provider.models.map(model => <div key={model.id} className="zcModelRow">
          <span className="zcModelId" title={model.id}>{model.name}</span>
        </div>)}
    </div>
  </>
}

function DevProviderDetail({ zt, provider }: {
  readonly zt: (key: string, params?: Record<string, string | number>) => string
  readonly provider: ModelsDevProvider
}) {
  const contextLabel = useMemo(() => {
    const largest = provider.models.reduce((max, model) => Math.max(max, model.contextWindow ?? 0), 0)
    return formatContextWindowLabel(largest === 0 ? null : largest)
  }, [provider.models])
  return <>
    <div className="zcHeader">
      <div className="zcHeaderTitle">
        <span className="zcNavLogo" aria-hidden="true" style={{ width: 20, height: 20, fontSize: 12 }}>{provider.id.slice(0, 1)}</span>
        <h3 className="zcName">{provider.name}</h3>
        <span className="zcBadge">models.dev</span>
        {contextLabel !== null && <span className="zcBadge">{zt('zc.models.context', { label: contextLabel })}</span>}
      </div>
    </div>
    <div className="zcGroup">
      <div className="zcGroupHead"><h4 className="zcGroupTitle">{zt('zc.models.models')}</h4>
        <span className="zcBadge">{String(provider.models.length)}</span></div>
      {provider.models.slice(0, 64).map(model => <div key={model.id} className="zcModelRow">
        <span className="zcModelId" title={model.id}>{model.name}</span>
        {model.contextWindow !== null && formatContextWindowLabel(model.contextWindow) !== null
          && <span className="zcBadge">{formatContextWindowLabel(model.contextWindow)}</span>}
        {model.inputModalities.includes('image') && <span className="zcBadge">vision</span>}
      </div>)}
    </div>
  </>
}
