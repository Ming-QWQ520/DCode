/** Compose DCode capabilities into the official frontend. */
import { createElement, useEffect, useState, type ReactElement } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { installDesktopSettingsStyles } from './desktop-settings-styles.ts'
import { installSidebarFooterStyles, setSidebarFooterBalanced, setSidebarFooterCompat } from './sidebar-footer-styles.ts'
import { DcodeSettingsAdapter } from './settings-adapter.ts'
import { DcodeDesktopSettings, DcodeDesktopActions } from './settings.tsx'
import { installWindowStyles } from './styles.ts'
import { registerDesktopOnboarding } from './onboarding.tsx'
import './onboarding.css'
import { registerPluginControls } from './plugin-controls.tsx'
import { installPluginControlsStyles } from './plugin-controls-styles.ts'
import { registerComputerUseCommandUi } from './computer-use-command-ui.tsx'
import { installOfficialComputerUseStyles, registerDesktopSettingsIcon } from './upstream-family.ts'
import { desktopDirectoryPicker, registerDesktopDirectoryPicker } from './directory-picker.ts'
import { SettingsRequests } from './settings-requests.tsx'
import type { DesktopSettingsLocaleKey } from '@dcode/shared/client/desktop-settings-locales.ts'
import type { DesktopBridge } from '../desktop-contract.ts'
import { installRendererRecovery } from './renderer-recovery.ts'
import { installClientDiagnostics } from './client-diagnostics.ts'
import { installDomPolish } from './zcode/dom-polish.ts'
import { installZcStyles } from './zcode/styles.ts'
import { ZC_LOCALE_NAMESPACE, zcLocaleTables } from './zcode/locale.ts'
import { ZcBrandMark, ZcBrandName } from './zcode/sidebar-brand.tsx'
import { ZcModelSelector } from './zcode/model-selector.tsx'
import { ZcModelManagement } from './zcode/model-management.tsx'
import { ZcPermissionModes } from './zcode/permission-modes.tsx'
import { ZcContextRing, pressureStoreFor } from './zcode/context-ring.tsx'
import { ZcWindowChrome } from './zcode/window-chrome.tsx'
import { ZcSettingsHeader } from './zcode/settings-header.tsx'
import { registerWorkspaceTree } from './zcode/workspace-tree.tsx'
import { safeDirectoryFor, openSettingsSection, registerWithInjectedProps, installTitlebarClearance } from './zcode/shell.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'desktop.settings': DesktopSettingsLocaleKey | 'sidebarFooterCompat' | 'sidebarFooterCompatBody' | 'sidebarFooterBalanced' | 'sidebarFooterBalancedBody'
      | 'tabs' | 'tabGeneral' | 'tabProfiles' | 'tabAccess' | 'tabDiagnostics'
    'dcode': 'settings' | 'language' | 'safeMode' | 'safeModeDetail' | 'recovery' | 'dismiss'
    'zcode': string
  }
}

// The service faces the client reads at runtime: slots/layout/locale for the surfaces, the
// remote command runner for the decision modes, the session bindings for the context ring, and
// the model directories the model selector resolves per session. Every property the client
// reads off the context must be declared here — cordis refuses undeclared access.
export const inject = ['slots', 'layout', 'locale', 'remote', 'remote.commands', 'remote.session', 'remote.workspaceFiles', 'sessions', 'modelDirectories', 'uiWorkspace', 'sidebarRight']

export function apply(ctx: Context): void {
  ctx.effect(installUiDiagnostics, 'AA and Plugins client lifecycle diagnostics')
  // Only the Desktop main window has the channel; an ordinary browser keeps its console.
  const diagnostic = window.dcode?.renderer?.diagnostic
  if (diagnostic) ctx.effect(() => installClientDiagnostics(ctx, diagnostic), 'Client failure reports')
  ctx.effect(() => ctx.locale.register('dcode', {
    zh: { settings: '桌面设置', language: 'zh', safeMode: '安全模式', safeModeDetail: '当前使用临时环境。退出安全模式并重启后返回原 Profile，临时数据不会保留。', dismiss: '关闭提示', recovery: '打开恢复助手' },
    en: { settings: 'Desktop settings', language: 'en', safeMode: 'Safe mode', safeModeDetail: 'You are using a temporary environment. Exiting Safe Mode and restarting returns to the original Profile and removes the temporary data.', dismiss: 'Dismiss notice', recovery: 'Open recovery assistant' },
  }), 'DCode settings and recovery labels')
  ctx.effect(() => {
    installZcStyles()
    return installDomPolish(document)
  }, 'ZCode-style surfaces and shell polish')
  ctx.effect(() => {
    const tables = zcLocaleTables()
    return ctx.locale.register(ZC_LOCALE_NAMESPACE, {
      zh: { ...tables.zh, language: 'zh' },
      en: { ...tables.en, language: 'en' },
    })
  }, 'ZCode-style surface labels')
  // The whale logo doubles as the sidebar toggle; the brand row keeps no wordmark, matching
  // ZCode's icon-only sidebar top. The name seat stays occupied by an empty mark so the
  // official wordmark cannot fall through.
  ctx.slots.inject('sidebar.brand.mark', () => ctx.slots.register({
    name: 'sidebar.brand.mark', locale: 'zcode', priority: -1,
    inject: () => ({ ctx }),
  }, ZcBrandMark))
  ctx.slots.inject('sidebar.brand.name', () => ctx.slots.register({
    name: 'sidebar.brand.name', locale: 'zcode', priority: -1, inject: () => ({}),
  }, ZcBrandName))
  // ZCode-style composer controls: the model selector and the permission mode selector.
  // The selector waits for the official model-selection service exactly like its shipped
  // occupant: registering before the service exists would resolve the session directory
  // against nothing, crash the inject face, and the slot machinery retires the entry —
  // permanently abdicating the seat to the official selector for the whole session.
  ctx.inject(['slots', 'modelDirectories'], scope => {
    scope.slots.inject('conversation.input.model', () => {
      const language = () => ctx.locale.bind('zcode')('language')
      const dispose = registerWithInjectedProps(scope, { name: 'conversation.input.model', locale: 'zcode', priority: -1 },
        sessionId => {
          // The face must stay total: any throw here is an occupant crash, and single-slot
          // crashes abdicate the entry. An unresolvable directory degrades to unavailable.
          let directory: ReturnType<typeof safeDirectoryFor> | undefined
          try { directory = sessionId === undefined ? undefined : safeDirectoryFor(ctx, sessionId) } catch { directory = undefined }
          return {
            language: language(),
            directory,
            available: sessionId !== undefined && directory !== undefined,
            load: () => { if (directory !== undefined) void directory.load().catch(() => {}) },
            select: (selection: { provider: string; model: string; reasoningEffort?: string }) =>
              directory === undefined ? Promise.resolve() : directory.select(selection),
            openManageModels: () => { openSettingsSection(ctx, 'models') },
          }
        },
        ZcModelSelector as unknown as (props: never) => React.ReactElement)
      return dispose
    })
  })
  ctx.slots.inject('conversation.input.permission', () => registerWithInjectedProps(ctx,
    { name: 'conversation.input.permission', locale: 'zcode', priority: -1 },
    sessionId => ({ ctx, language: ctx.locale.bind('zcode')('language'), sessionId }),
    ZcPermissionModes as unknown as (props: never) => React.ReactElement))
  // The ZCode-style context ring occupies the seat immediately left of the model selector: the
  // official input bar renders `conversation.input.right` before `conversation.input.model`.
  // The session's projections resolve lazily inside the inject face, exactly like the official
  // session-scoped occupants, so an unmounted sessions service degrades to an empty ring seat.
  ctx.slots.inject('conversation.input.right', () => registerWithInjectedProps(ctx,
    { name: 'conversation.input.right', id: 'dcode-context-ring', locale: 'zcode', priority: -1 },
    sessionId => ({
      ctx, language: ctx.locale.bind('zcode')('language'), sessionId,
      pressure: pressureStoreFor(ctx, sessionId),
    }),
    ZcContextRing as unknown as (props: never) => React.ReactElement))
  // The frameless shell: right-sidebar seat, help popover and window controls at the page top-right.
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay', id: 'dcode-window-chrome', order: 5, locale: 'zcode',
    inject: () => ({
      ctx, language: ctx.locale.bind('zcode')('language'),
      command: (value: { type: 'window'; action: 'minimize' | 'maximize' | 'close' } | { type: 'open-logs' } | { type: 'devtools' }) =>
        window.dcode?.command(value) ?? Promise.resolve(),
    }),
  }, ZcWindowChrome))
  // ZCode-style settings header: the left column top carries the back button and the search
  // field, replacing the shipped plain title occupant.
  ctx.slots.inject('settings.header', () => registerWithInjectedProps(ctx,
    { name: 'settings.header', id: 'dcode-zcode-header', locale: 'zcode', priority: -1 },
    () => ({ language: ctx.locale.bind('zcode')('language') }),
    ZcSettingsHeader as unknown as (props: never) => React.ReactElement))
  ctx.effect(() => installDesktopSettingsStyles('dcode-desktop'), 'Shared Desktop settings styles')
  ctx.effect(installPluginControlsStyles, 'Plugin controls and permission dialog styles')
  if (installOfficialComputerUseStyles) ctx.effect(installOfficialComputerUseStyles, 'Official Computer Use row styles')
  registerPluginControls(ctx)
  registerComputerUseCommandUi(ctx)
  // The Desktop window adds workspaces through the system folder dialog like upstream
  // Desktop, whatever directory flow the Host mounted; ordinary browsers have no bridge.
  const directoryPicker = desktopDirectoryPicker()
  if (directoryPicker) registerDesktopDirectoryPicker(ctx, directoryPicker)
  registerDesktopOnboarding(ctx, () => null)
  if (window.dcode?.state) {
    ctx.effect(() => {
      let dispose = () => {}
      let disposed = false
      const bridge = window.dcode as DesktopBridge
      void bridge.state().then(state => {
        if (disposed || state === null || typeof state !== 'object') return
        const platform = (state as { platform?: unknown }).platform
        if (platform === 'win32' || platform === 'linux') dispose = installTitlebarClearance(platform)
      }).catch(() => {})
      return () => { disposed = true; dispose() }
    }, 'Frameless titlebar clearance')
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay', id: 'dcode-renderer-health', order: 0,
      inject: () => ({ ctx }),
    }, RendererHealth))
    const permissions = window.dcode.permissions
    if (permissions) ctx.effect(() => {
      const dispose = ctx.reflect.provide('desktopPermissions', permissions)
      return () => { void dispose() }
    }, 'Native Desktop permissions')
    ctx.effect(installSidebarFooterStyles, 'Shared Desktop sidebar footer layout')
    const adapter = new DcodeSettingsAdapter(window.dcode)
    ctx.effect(() => {
      const syncSidebarFooterCompat = (): void => {
        const value = adapter.desktopSettings.getSnapshot().value
        setSidebarFooterCompat(value?.sidebarFooterCompat !== false)
        setSidebarFooterBalanced(value?.sidebarFooterBalanced !== false)
      }
      syncSidebarFooterCompat()
      return adapter.desktopSettings.subscribe(syncSidebarFooterCompat)
    }, 'Sync Desktop sidebar footer compatibility setting')
    const t = ctx.locale.bind('dcode')
    // The settings shell shows our display icon for this section ID: through its icon slot where the release
    // offers one, otherwise through the shell's Yarn patch, which maps the ID itself.
    ctx.slots.inject('settings.section', () => ctx.slots.register({
      name: 'settings.section', id: 'desktop', order: 100, locale: 'dcode', label: () => t('settings'),
      inject: () => ({ adapter, openPlugins: () => ctx.layout.selectPanel('plugins' as MainPanelId) }),
    }, DesktopSettings))
    registerDesktopSettingsIcon?.(ctx, 'desktop')
    ctx.slots.inject('settings.action', () => ctx.slots.register({
      name: 'settings.action', id: 'desktop-native-actions', order: 1, locale: 'dcode', inject: () => ({ adapter }),
    }, SettingsActions))
    // The model management page replaces the shipped `models` section with the ZCode-style
    // navigation/detail layout (provider cards, API keys, models.dev import).
    ctx.slots.inject('settings.section', () => ctx.slots.register({
      name: 'settings.section', id: 'models', order: 10, locale: 'zcode', priority: -1,
      label: () => ctx.locale.bind('zcode')('zc.models.nav'),
      inject: () => ({ ctx, language: ctx.locale.bind('zcode')('language'), openSettings: () => undefined }),
    }, ZcModelManagement))
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay', id: 'dcode-settings-requests', order: 90, locale: 'dcode',
    }, SettingsRequests))
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay', id: 'dcode-safe-mode', order: 100, locale: 'dcode',
    }, SafeModeNotice))
    // The permanent left-column workspace file tree: ZCode-style always-visible explorer.
    registerWorkspaceTree(ctx, () => ctx.locale.bind('zcode')('language'))
  }
  ctx.effect(installWindowStyles, 'DCode native materials and recovery notice')
}

/** The effect runs only after React mounts the assembled shell. */
function RendererHealth({ ctx }: { ctx: Context }) {
  useEffect(() => {
    const bridge = window.dcode?.renderer
    if (bridge) return installRendererRecovery(ctx, bridge)
  }, [ctx])
  return null
}

/** Temporary, metadata-only trace for the AA dialog and its sibling Plugins UI. */
function installUiDiagnostics(): () => void {
  const aaButton = '[data-slot="sidebar.footer.action"] button[aria-label="远程控制"], [data-slot="sidebar.footer.action"] button[aria-label="Remote Control"], [data-slot="sidebar.footer.action"] button[aria-label="Mobile connection"], [data-slot="sidebar.footer.action"] button[aria-label="手机连接"]'
  const read = () => {
    const button = document.querySelector(aaButton)
    return {
      button: button !== null,
      expanded: button?.getAttribute('aria-expanded') === 'true',
      dialog: [...document.querySelectorAll('[role="dialog"]')].some(element =>
        ['远程控制', 'Remote Control', '手机连接', 'Mobile connection', 'Agents Anywhere'].includes(element.getAttribute('aria-label') ?? '')),
      plugins: document.querySelector('[data-dcode-plugin-controls]') !== null,
    }
  }
  let previous = read()
  let lastInput = 'none'
  const trace = (message: string): void => { console.warn(`[next-ui-diagnostic] ${message}`) }
  trace(`ready aa=${previous.button} dialog=${previous.dialog} plugins=${previous.plugins}`)
  const onPointerDown = (event: PointerEvent): void => {
    const target = event.target
    if (target instanceof Element && (target.closest(aaButton) || previous.dialog)) {
      lastInput = target.closest(aaButton) ? 'aa-button' : target.closest('[role="dialog"]') ? 'dialog' : 'outside-dialog'
    }
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (previous.dialog && event.key === 'Escape') lastInput = 'Escape'
  }
  let queued = false
  const observer = new MutationObserver(() => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      const next = read()
      if (Object.keys(next).some(key => next[key as keyof typeof next] !== previous[key as keyof typeof next])) {
        trace(`state aa=${next.button} expanded=${next.expanded} dialog=${next.dialog} plugins=${next.plugins} lastInput=${lastInput}`)
        previous = next
        lastInput = 'none'
      }
    })
  })
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded'] })
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('keydown', onKeyDown, true)
  return () => {
    observer.disconnect()
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('keydown', onKeyDown, true)
    trace('client plugin disposed')
  }
}

function SafeModeNotice({ t }: PropsLocale<'dcode'>) {
  const [safe, setSafe] = useState(false)
  useEffect(() => {
    let disposed = false
    void window.dcode?.state().then(state => { if (!disposed) setSafe(state.safeMode) }).catch(() => {})
    return () => { disposed = true }
  }, [])
  return safe ? createElement('aside', { className: 'dcodeSafeModeNotice', 'aria-label': t('safeMode') },
    createElement('button', { type: 'button', className: 'dcodeSafeModeDismiss', 'aria-label': t('dismiss'), onClick: () => setSafe(false) }, '×'),
    createElement('strong', null, t('safeMode')), createElement('p', null, t('safeModeDetail')),
    createElement('button', { type: 'button', onClick: () => { void window.dcode?.command({ type: 'controls', page: 'recovery' }).catch(() => {}) } }, t('recovery')),
  ) : null
}

function DesktopSettings({ t, adapter, close, openPlugins }: PropsLocale<'dcode'> & PropsRuntime<'settings.section'> & { adapter: DcodeSettingsAdapter; openPlugins(): void }) {
  return createElement(DcodeDesktopSettings, { adapter, language: t('language'), onOpenPlugins: () => { openPlugins(); close() } })
}

function SettingsActions({ t, adapter }: PropsLocale<'dcode'> & { adapter: DcodeSettingsAdapter }) {
  return createElement(DcodeDesktopActions, { adapter, language: t('language') })
}
