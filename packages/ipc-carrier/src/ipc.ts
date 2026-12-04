export const IPC = {
  shortcutsInput: 'dcode:shortcuts-input', shortcutsCloseWindow: 'dcode:shortcuts-close-window',
  shortcutsGet: 'dcode:shortcuts-get', shortcutsEdit: 'dcode:shortcuts-edit',
  shortcutsChanged: 'dcode:shortcuts-changed', shortcutsRecording: 'dcode:shortcuts-recording',
  boot: 'dcode:boot', failed: 'dcode:failed', directory: 'dcode:directory',
  rendererStatus: 'dcode:renderer-status', rendererDiagnostic: 'dcode:renderer-diagnostic',
  state: 'dcode:state', command: 'dcode:command',
  settingsOpen: 'dcode:settings-open', settingsTake: 'dcode:settings-take',
  browserLinks: 'dcode:browser-links',
  browserAcquire: 'dcode:browser-acquire', browserRelease: 'dcode:browser-release',
  browserOpenRequested: 'dcode:browser-open-requested',
  permissionQuery: 'dcode:permission-query', permissionRequest: 'dcode:permission-request', permissionSettings: 'dcode:permission-settings',
  material: 'dcode:material',
  locale: 'dcode:locale', localeRead: 'dcode:locale-read',
  nativeThemeSet: 'dcode:native-theme-set', windowsAppearance: 'dcode:windows-appearance', windowsMenu: 'dcode:windows-menu',
} as const
export const APP_URL = 'dcode://app/'
export const SHELL_URL = 'dcode://shell/index.html'
