// Tauri replacement for the Electron preload bridge of the DCode shell window
// (settings, recovery and onboarding).
(function () {
  'use strict'

  function invoke(command, args) {
    var core = (window.__TAURI__ && window.__TAURI__.core) || window.__TAURI_INTERNALS__
    if (!core || typeof core.invoke !== 'function') {
      return Promise.reject(new Error('DCode Tauri bridge is unavailable'))
    }
    return core.invoke(command, args || {})
  }

  var permissions = {
    query: function (permission) { return invoke('desk_permission_query', { permission: String(permission) }) },
    request: function (permission) { return invoke('desk_permission_request', { permission: String(permission) }) },
    openSettings: function (permission) { return invoke('desk_permission_settings', { permission: String(permission) }) },
  }

  window.dcode = {
    permissions: permissions,
    onOpenSettings: function (_listener) { return function () {} },
    state: function () { return invoke('desk_state', {}) },
    browserLinks: function () { return invoke('desk_browser_links', {}) },
    command: function (command) { return invoke('desk_command', { command: command }) },
  }
})()
