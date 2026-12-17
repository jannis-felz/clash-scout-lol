import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('clashScoutDesktop', {
  isDesktop: true,
  checkForUpdates: (): Promise<{ ok: boolean; reason?: string }> =>
    ipcRenderer.invoke('clashscout:check-updates'),
  quitApp: (): Promise<void> => ipcRenderer.invoke('clashscout:quit-app'),
});
