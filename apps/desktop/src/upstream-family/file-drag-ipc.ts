/** IPC channels of the native file drag, shared by the main process and the sandboxed preload bundle. */
export const FILE_DRAG_IPC = {
  prepare: 'dcode:file-drag-prepare',
  cancel: 'dcode:file-drag-cancel',
  start: 'dcode:file-drag-start',
  release: 'dcode:file-drag-release',
} as const
