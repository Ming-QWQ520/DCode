// Tauri replacement for the Electron preload bridge of the DCode application window.
//
// Exposes the same globals the official frontend and the DCode client plugin expect, routed
// through Tauri commands instead of Electron IPC. Everything is lazy so it works regardless of
// when Tauri injects its global API object.
(function () {
  'use strict'

  function invoke(command, args) {
    var core = (window.__TAURI__ && window.__TAURI__.core) || window.__TAURI_INTERNALS__
    if (!core || typeof core.invoke !== 'function') {
      return Promise.reject(new Error('DCode Tauri bridge is unavailable'))
    }
    return core.invoke(command, args || {})
  }

  var documentId = ''
  var profile = ''

  var permissions = {
    query: function (permission) { return invoke('desk_permission_query', { permission: String(permission) }) },
    request: function (permission) { return invoke('desk_permission_request', { permission: String(permission) }) },
    openSettings: function (permission) { return invoke('desk_permission_settings', { permission: String(permission) }) },
  }

  window.dcode = {
    renderer: {
      profile: function () { return profile },
      report: function (status) { return invoke('desk_renderer_status', { document: documentId, status: status }) },
      diagnostic: function (report) {
        invoke('desk_renderer_diagnostic', { document: documentId, report: report }).catch(function () {})
      },
    },
    permissions: permissions,
    onOpenSettings: function (_listener) { return function () {} },
    state: function () { return invoke('desk_state', {}) },
    browserLinks: function () { return invoke('desk_browser_links', {}) },
    command: function (command) { return invoke('desk_command', { command: command }) },
  }

  window.dshOnboarding = {
    setActive: function (active) {
      invoke('desk_onboarding', { request: { action: 'active', active: !!active } }).catch(function () {})
    },
  }

  window.dshDesktopSetup = {
    read: function () { return invoke('desk_onboarding', { request: { action: 'read' } }) },
    dismissAccount: function (name) {
      return invoke('desk_onboarding', { request: { action: 'dismiss-account', profile: name } })
    },
    finish: function (name, selection) {
      return invoke('desk_onboarding', { request: { action: 'finish', profile: name, selection: selection } })
    },
  }

  window.dshDesktopBoot = {
    ready: function () {
      return invoke('desk_boot', {}).then(function (boot) {
        if (boot && boot.documentId) documentId = boot.documentId
        if (boot && boot.profile) profile = boot.profile
        return boot
      })
    },
    failed: function (message) {
      return invoke('desk_failed', { message: String(message), document: documentId })
    },
  }

  window.__DSH_DIRECTORY_PICKER__ = {
    pick: function () { return invoke('desk_directory', {}) },
  }

  window.dshPlatform = {
    open: function (_page, _bounds) { return Promise.resolve() },
    setBounds: function (_bounds) { return Promise.resolve() },
    close: function () { return Promise.resolve() },
  }

  // WebView2/WebKit do not expose a file system path for dropped `File` objects to pages.
  // Returning an empty string makes the composer upload the bytes instead of citing a path.
  window.__DSH_HOST_PATHS__ = {
    pathFor: function (_file) { return '' },
  }

  window.__DSH_LOCALE__ = {
    read: function () { return invoke('desk_locale_read', {}) },
    onChange: function (language) { invoke('desk_locale_set', { language: String(language) }).catch(function () {}) },
  }

  // Mirror the Web UI's theme source and window material to the Rust shell.
  function syncTheme() {
    var sent
    function send() {
      var value = document.documentElement.getAttribute('data-ds-theme-source')
      if (value === null || value === sent) return
      sent = value
      invoke('desk_theme_set', { source: value }).catch(function () {})
    }
    function observe() {
      new MutationObserver(send).observe(document.documentElement, { attributeFilter: ['data-ds-theme-source'] })
      send()
    }
    if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', observe, { once: true })
    else observe()
  }

  function syncMaterial() {
    function apply(value) {
      if (value === 'off' || value === 'transparent') document.documentElement.dataset.nextMaterial = value
    }
    function ready() {
      invoke('desk_material', {}).then(apply).catch(function () {})
    }
    if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', ready, { once: true })
    else ready()
  }

  syncTheme()
  syncMaterial()
})()
