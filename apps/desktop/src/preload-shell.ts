import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@dcode/ipc-carrier/ipc'
import { permissionBridge } from './preload-permissions.ts'

if (location.protocol === 'dcode:' && location.hostname === 'shell') {
  contextBridge.exposeInMainWorld('dcode', {
    permissions: permissionBridge(),
    state: () => ipcRenderer.invoke(IPC.state),
    browserLinks: () => ipcRenderer.invoke(IPC.browserLinks),
    command: (command: unknown) => ipcRenderer.invoke(IPC.command, command),
  })
}
