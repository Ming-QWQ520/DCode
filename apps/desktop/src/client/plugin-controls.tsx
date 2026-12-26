/** Desktop choices on the official Plugins overview, using its manager and existing controls. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import {
  Button, IconWarningOutlineRegular, Modal, PluginArtworkDefault, PluginArtworkSubagent, StateDot, Switch, Tag,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { en as desktopEn, zh as desktopZh, type DesktopSettingsLocaleKey } from '@dcode/shared/client/desktop-settings-locales.ts'
import { ComputerUseSettings } from './computer-use.tsx'
import { ComputerUsePluginArtwork } from './computer-use-command-ui.tsx'
import { OFFICIAL_OAR_SUBAGENTS, OFFICIAL_PLUGIN_INDEX } from '../upstream-family-labels.ts'
import type { LaunchPresetBundle } from '../launch-presets.ts'
import { registerLaunchPresets } from './launch-presets.tsx'

const REMOTE = '@agents-anywhere/dsh-bridge-next'
const COMPUTER_ITEM = 'dcode-computer-use'

type Translate = (cn: string, en: string) => string

/** An official optional bundle shown with a card of its own, in the words of the bundle's locale files. */
export interface OfficialBundleCard {
  readonly bundle: string
  readonly title: { readonly zh: string; readonly en: string }
  readonly description: { readonly zh: string; readonly en: string }
  /** The package belongs to the official experimental group; the card carries the official Experimental tag. */
  readonly experimental?: boolean
}

/** OAR subagents, when the followed release ships the provider. */
const OAR_SUBAGENTS: OfficialBundleCard | undefined = OFFICIAL_OAR_SUBAGENTS
/** Launch choices of the OAR provider rows, on their configuration pages. */
const OAR_LAUNCH_PRESETS: LaunchPresetBundle | undefined = OFFICIAL_OAR_SUBAGENTS

interface BundlesCacheEntry {
  loaded: boolean
  bundles: BundleInfo[]
}

const bundlesCache = new WeakMap<Context, BundlesCacheEntry>()

function getBundlesCache(context: Context): BundlesCacheEntry {
  let entry = bundlesCache.get(context)
  if (!entry) {
    const official = readOfficialBundles(context)
    entry = { loaded: official !== undefined, bundles: official ?? [] }
    bundlesCache.set(context, entry)
  } else if (!entry.loaded) {
    const official = readOfficialBundles(context)
    if (official !== undefined) {
      entry.loaded = true
      entry.bundles = official
    }
  }
  return entry
}

// The cache fills on the first mount, never at registration. listBundles reads
// every bundle manifest synchronously on the Host and listPlugins walks the
// whole inventory; calling them at startup stalls the account, credential, and
// onboarding RPCs the first window waits on (the official manager loads lazily).
export function registerPluginControls(ctx: Context): void {
  ctx.inject(['remote', 'remote.pluginManager', 'remote.pluginMarket'], inner => {
    inner.slots.inject('plugins.overview', () => {
      const dispose = inner.slots.register({ name: 'plugins.overview', id: 'dcode', order: 0,
        locale: 'dcode', inject: () => ({ context: inner }),
      }, PluginControls)
      // The dshmarket card stays hidden: its Plugins-page tab is the entry, not the bundle list.
      const hidden = ['dshmarket', REMOTE, ...OAR_SUBAGENTS === undefined ? [] : [OAR_SUBAGENTS.bundle]]
        .map(key => inner.slots.register({ name: 'plugins.bundle.hidden', key }, () => null))
      const item = inner.slots.register({ name: 'plugins.item', id: COMPUTER_ITEM,
        label: () => inner.locale.bind('dcode')('language') === 'zh' ? 'Computer Use（DCode）' : 'Computer Use (DCode)',
        locale: 'dcode', inject: () => ({ context: inner }),
      }, ComputerUseItem)
      const hiddenItem = inner.slots.register({ name: 'plugins.item.hidden', key: COMPUTER_ITEM }, () => null)
      const actions = inner.slots.register({ name: 'plugins.detail.actions', id: COMPUTER_ITEM,
        locale: 'dcode', inject: () => ({ context: inner }),
      }, ComputerUseActions)
      return () => { actions(); hiddenItem(); item(); for (const off of hidden) off(); dispose() }
    })
    if (OAR_LAUNCH_PRESETS !== undefined) registerLaunchPresets(inner, OAR_LAUNCH_PRESETS)
  })
}

function PluginControls({ context, t: translate, onOpenBundle, onOpenItem }: PropsLocale<'dcode'> & PropsRuntime<'plugins.overview'> & { context: Context }) {
  const zh = translate('language') === 'zh'
  const t = (cn: string, en: string): string => zh ? cn : en
  const desktopCopy = zh ? desktopZh : desktopEn
  const desktopText = (key: string): string => Object.hasOwn(desktopCopy, key) ? desktopCopy[key as DesktopSettingsLocaleKey] : key
  const cache = getBundlesCache(context)
  const [bundles, setBundles] = useState<BundleInfo[]>(() => cache.bundles)
  const [revision, refresh] = useState(0)
  const [loading, setLoading] = useState(() => !cache.loaded)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const reload = (): void => { refresh(value => value + 1) }
    const off = context.remote.$on('plugin-manager/changed', reload)
    const reset = context.on('connection/reset', reload)
    window.addEventListener('focus', reload)
    return () => { off(); reset(); window.removeEventListener('focus', reload) }
  }, [context])
  useEffect(() => {
    let disposed = false
    if (!cache.loaded) setLoading(true)
    void context.remote.pluginManager.listBundles().then(result => {
      if (disposed) return
      if (!result.ok) throw new Error(result.error.message)
      cache.bundles = result.value
      cache.loaded = true
      setBundles(result.value)
    }).catch(failure => {
      if (!disposed) {
        if (!cache.loaded) setBundles([])
        setError(String(failure))
      }
    }).finally(() => { if (!disposed) setLoading(false) })
    return () => { disposed = true }
  }, [cache, context, revision])
  const remoteRow = bundles.find(row => row.name === REMOTE)
  return <div className="dcodePluginControls" data-dcode-plugin-controls>
    <div className="dcodePluginSections">
      <PluginCard title={t('远程控制', 'Remote Control')} description={remoteDescription(t)}
        icon={<PluginArtworkDefault size={36} />} onOpen={() => { onOpenBundle(REMOTE) }}>
        <RemoteControlSettings context={context} t={t} row={remoteRow} loading={loading}
          onChanged={() => { refresh(value => value + 1) }} />
      </PluginCard>
      <PluginCard title={t('Computer Use（DCode）', 'Computer Use (DCode)')} description={computerDescription(t)}
        icon={<ComputerUsePluginArtwork size={36} />} onOpen={() => { onOpenItem(COMPUTER_ITEM) }}>
        <ComputerUseSettings context={context} zh={zh} />
      </PluginCard>
      {OAR_SUBAGENTS !== undefined && <PluginCard title={t(OAR_SUBAGENTS.title.zh, OAR_SUBAGENTS.title.en)}
        description={t(OAR_SUBAGENTS.description.zh, OAR_SUBAGENTS.description.en)}
        tags={OAR_SUBAGENTS.experimental === true
          ? <Tag className="dcodePluginStatusTag" tone="info">{t('实验性', 'Experimental')}</Tag> : undefined}
        icon={<PluginArtworkSubagent size={36} />} onOpen={() => { onOpenBundle(OAR_SUBAGENTS.bundle) }}>
        <BundleSwitch context={context} t={t} name={OAR_SUBAGENTS.bundle}
          label={t(`启用 ${OAR_SUBAGENTS.title.zh}`, `Enable ${OAR_SUBAGENTS.title.en}`)}
          row={bundles.find(row => row.name === OAR_SUBAGENTS.bundle)} loading={loading}
          onChanged={() => { refresh(value => value + 1) }} />
      </PluginCard>}
    </div>
    {notice && <p role="status" className="dcodeDesktopSettingsHint">{notice}</p>}
    {error && <div role="alert" className="dcodeDesktopSettingsError">{error} <Button variant="outline" size="sm" disabled={loading || busy} onClick={() => { setError(''); refresh(value => value + 1) }}>{t('重试', 'Retry')}</Button></div>}
  </div>
}

const remoteDescription = (t: Translate): string => t(
  '通过 Agents Anywhere 从手机或其他设备连接。启用后，在侧边栏的“远程控制”中完成配对。',
  'Connect from your phone or another device with Agents Anywhere. After enabling, pair it from Remote Control in the sidebar.',
)

const computerDescription = (t: Translate): string => t(
  '让 AI 查看屏幕、操作鼠标和键盘，支持 macOS、Windows 和 Linux。截图理解需要支持图片输入的模型。',
  'Let AI view the screen and control the mouse and keyboard on macOS, Windows and Linux. Understanding screenshots requires a model with image input.',
)

function ComputerUseItem({ context, t, view }: PropsLocale<'dcode'> & PropsRuntime<'plugins.item'> & { context: Context }) {
  const zh = t('language') === 'zh'
  if (view === 'summary') return computerDescription((cn, en) => zh ? cn : en)
  return <ComputerUseSettings context={context} zh={zh} mode="page" />
}

function ComputerUseActions({ context, t, subject }: PropsLocale<'dcode'> & PropsRuntime<'plugins.detail.actions'> & { context: Context }) {
  if (subject.kind !== 'item' || subject.id !== COMPUTER_ITEM) return null
  return <ComputerUseSettings context={context} zh={t('language') === 'zh'} mode="actions" />
}

function PluginCard({ title, description, icon, tags, onOpen, children }: {
  title: string; description: string; icon: ReactNode; tags?: ReactNode; onOpen(): void; children: ReactNode
}) {
  return <div className="dcodePluginCard" data-dcode-plugin-card>
    <span className="dcodePluginIcon" aria-hidden="true">{icon}</span>
    <div className="dcodePluginCardMain">
      <div className="dcodePluginCardTitle">
        <button type="button" className="dcodePluginCardOpen" aria-label={`${title} — ${description}`} onClick={onOpen}>{title}</button>
        {tags}
      </div>
      <span className="dcodePluginCardDescription">{description}</span>
    </div>
    <div className="dcodePluginCardActions">{children}</div>
  </div>
}

function RemoteControlSettings({ context, t, row, loading, onChanged }: {
  context: Context
  t: Translate
  row: BundleInfo | undefined
  loading: boolean
  onChanged(): void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const change = async (enabled: boolean): Promise<void> => {
    if (busy || loading || !row) return
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await context.remote.pluginManager.setBundleEnabled(REMOTE, enabled)
      if (!result.ok) throw new Error(result.error.message)
      const change = result.value
      if (change.application === 'failed' || change.application === 'cancelled') throw new Error(change.error?.diagnostic ?? t('无法更改插件状态。', 'Could not change the plugin state.'))
      if (change.application === 'restart-required') setNotice(t('已保存，请重启后台服务以应用。', 'Saved. Restart the background service to apply.'))
      if (change.application === 'overridden') setNotice(t('已保存，但当前配置覆盖了此选择。', 'Saved, but another configuration overrides this choice.'))
    } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)) }
    finally { setBusy(false); onChanged() }
  }
  const openPanel = (): void => {
    const trigger = document.querySelector<HTMLButtonElement>('[data-slot="sidebar.footer.action"] button[aria-haspopup="dialog"][aria-label="远程控制"], [data-slot="sidebar.footer.action"] button[aria-haspopup="dialog"][aria-label="Remote Control"], [data-slot="sidebar.footer.action"] button[aria-haspopup="dialog"][aria-label="Mobile connection"], [data-slot="sidebar.footer.action"] button[aria-haspopup="dialog"][aria-label="手机连接"], [data-slot="sidebar.footer.action"] button[aria-haspopup="dialog"][aria-label="Agents Anywhere"]')
    if (trigger) { setError(''); trigger.click() }
    else setError(t('远程控制界面尚未就绪，请稍后重试。', 'Remote control is not ready yet. Try again shortly.'))
  }
  return <div className="dcodePluginDetail" data-dcode-remote-control>
    <div className="dcodePluginActions">
      <Button variant="outline" size="sm" disabled={!row?.enabled || loading || busy} onClick={openPanel}>{t('打开面板', 'Open panel')}</Button>
      <Switch label={t('启用远程控制', 'Enable remote control')} checked={row?.enabled ?? false}
        disabled={loading || busy || !row || row.readOnlyReason !== undefined || row.error !== undefined}
        onChange={enabled => { void change(enabled) }} />
    </div>
    {notice && <span role="status" className="dcodeDesktopSettingsHint">{notice}</span>}
    {error && <span role="alert" className="dcodeDesktopSettingsError">{error}</span>}
  </div>
}

/** A card's switch: selects the installation-shipped bundle in the Profile through the official manager. */
function BundleSwitch({ context, t, name, label, row, loading, onChanged }: {
  context: Context
  t: Translate
  name: string
  label: string
  row: BundleInfo | undefined
  loading: boolean
  onChanged(): void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const change = async (enabled: boolean): Promise<void> => {
    if (busy || loading || !row) return
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await context.remote.pluginManager.setBundleEnabled(name, enabled)
      if (!result.ok) throw new Error(result.error.message)
      const change = result.value
      if (change.application === 'failed' || change.application === 'cancelled') throw new Error(change.error?.diagnostic ?? t('无法更改插件状态。', 'Could not change the plugin state.'))
      if (change.application === 'restart-required') setNotice(t('已保存，请重启后台服务以应用。', 'Saved. Restart the background service to apply.'))
      if (change.application === 'overridden') setNotice(t('已保存，但当前配置覆盖了此选择。', 'Saved, but another configuration overrides this choice.'))
    } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)) }
    finally { setBusy(false); onChanged() }
  }
  return <div className="dcodePluginDetail" data-dcode-bundle-switch={name}>
    <div className="dcodePluginActions">
      <Switch label={label} checked={row?.enabled ?? false}
        disabled={loading || busy || !row || row.readOnlyReason !== undefined || row.error !== undefined}
        onChange={enabled => { void change(enabled) }} />
    </div>
    {notice && <span role="status" className="dcodeDesktopSettingsHint">{notice}</span>}
    {error && <span role="alert" className="dcodeDesktopSettingsError">{error}</span>}
  </div>
}

function readOfficialBundles(context: Context): BundleInfo[] | undefined {
  try {
    const get = (context as { get?: (key: string) => unknown }).get
    if (typeof get !== 'function') return undefined
    const slots = get.call(context, 'slots') as {
      readonly _core?: {
        readonly entries?: (key: string) => readonly {
          readonly options?: { readonly id?: string; readonly key?: string }
          readonly inject?: () => {
            readonly hooks?: {
              readonly pluginManager?: {
                readonly getSnapshot?: () => {
                  readonly status?: string
                  readonly packages?: readonly BundleInfo[]
                }
              }
            }
          }
        }[]
      }
    } | undefined
    const mainEntries = slots?._core?.entries?.('main')
    const overlayEntries = slots?._core?.entries?.('shell.overlay')
    const entry = mainEntries?.find(item => item.options?.key === 'plugins')
      ?? overlayEntries?.find(item => item.options?.id === 'plugin-manager.refresh-toast')
    const snapshot = entry?.inject?.()?.hooks?.pluginManager?.getSnapshot?.()
    if ((snapshot?.status === 'ready' || snapshot?.status === 'error') && Array.isArray(snapshot.packages)) {
      return [...snapshot.packages]
    }
  } catch {
    // Fallback to direct RPC when the official plugin manager store is unavailable.
  }
  return undefined
}

function reloadDiscoverIndexesIfMounted(context: Context): void {
  try {
    const slots = context.get('slots') as {
      readonly _core?: {
        readonly entries?: (key: string) => readonly {
          readonly options?: { readonly id?: string }
          readonly inject?: () => {
            readonly reload?: () => void
            readonly hooks?: { readonly discover?: { readonly getSnapshot?: () => { readonly status?: string } } }
          }
        }[]
      }
    } | undefined
    const entries = slots?._core?.entries?.('plugins.tab')
    const entry = entries?.find(item => item.options?.id === 'discover')
    const face = entry?.inject?.()
    if (face?.hooks?.discover?.getSnapshot?.().status !== 'idle') {
      face?.reload?.()
    }
  } catch {
    // Non-fatal UI refresh hint.
  }
}
