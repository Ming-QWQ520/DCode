/** IPC channels of the file actions, shared by the main process and the sandboxed preload bundle. */
export const FILE_ACTIONS_IPC = {
  save: 'dcode:file-save',
  clipboardImageRead: 'dcode:clipboard-image-read',
} as const
