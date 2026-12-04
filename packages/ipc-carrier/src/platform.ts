/** Private channels of the embedded Platform page, named as upstream Desktop names them (apps/desktop/src/platform-ipc.ts). */
export const PLATFORM_IPC = {
  bootstrap: 'dcode-platform:bootstrap',
  localeChanged: 'dcode-platform:locale-changed',
  open: 'dcode-platform:open',
  bounds: 'dcode-platform:bounds',
  close: 'dcode-platform:close',
} as const

/** Platform document language; the shell resolves the application language before sending it. */
export type PlatformLocale = 'en_US' | 'zh_CN'
