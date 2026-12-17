import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('clashScoutDesktop', {
  isDesktop: true,
});
