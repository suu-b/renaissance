import { contextBridge, ipcRenderer } from 'electron';
import { electronAPI } from '@electron-toolkit/preload';

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI);
    contextBridge.exposeInMainWorld('api', {
      maximizeWindow: () => ipcRenderer.send('maximize-window'),
      minimizeWindow: () => ipcRenderer.send('minimize-window'),
      closeWindow: () => ipcRenderer.send('close-window'),
      toggleMaximizeWindow: () => ipcRenderer.send('toggle-maximize-window'),
      openExternal: (url: string): Promise<void> => ipcRenderer.invoke('open-external', url),
      saveUserProfile: (profile: object): Promise<{ success: boolean; error?: string }> =>
        ipcRenderer.invoke('save-user-profile', profile),
      loadUserProfile: (): Promise<{ success: boolean; profile?: object; error?: string }> =>
        ipcRenderer.invoke('load-user-profile'),
      getServerPort: (): Promise<number> => ipcRenderer.invoke('get-port'),
      startUp: (): Promise<void> => ipcRenderer.invoke('start-up'),
      onSelectUser: (callback: (users: Array<any>) => void) => {
        const handler = (_event: any, users: any) => callback(users);
        ipcRenderer.on('onboarding:select-user', handler);
        return () => ipcRenderer.removeListener('onboarding:select-user', handler);
      },
      onSelectWorkspace: (callback: (workspaces: Array<any>) => void) => {
        const handler = (_event: any, workspaces: any) => callback(workspaces);
        ipcRenderer.on('onboarding:select-workspace', handler);
        return () => ipcRenderer.removeListener('onboarding:select-workspace', handler);
      },
      submitUserChoice: (userId: string) => {
        ipcRenderer.send('onboarding:user-selected', userId);
      },
      submitWorkspaceChoice: (workspace: { id: string; name: string; path: string }) => {
        ipcRenderer.send('onboarding:workspace-selected', workspace);
      },
      notifyRendererReady: () => {
        ipcRenderer.send('renderer:ready');
      }
    });
  } catch (error) {
    console.error(error);
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI;
  // @ts-ignore (define in dts)
  window.api = {
    maximizeWindow: () => ipcRenderer.send('maximize-window'),
    minimizeWindow: () => ipcRenderer.send('minimize-window'),
    closeWindow: () => ipcRenderer.send('close-window'),
    toggleMaximizeWindow: () => ipcRenderer.send('toggle-maximize-window'),
    openExternal: (url: string): Promise<void> => ipcRenderer.invoke('open-external', url),
    saveUserProfile: (profile: object): Promise<{ success: boolean; error?: string }> =>
      ipcRenderer.invoke('save-user-profile', profile),
    loadUserProfile: (): Promise<{ success: boolean; profile?: object; error?: string }> =>
      ipcRenderer.invoke('load-user-profile'),
    getServerPort: (): Promise<number> => ipcRenderer.invoke('get-port'),
    startUp: (): Promise<void> => ipcRenderer.invoke('start-up'),

    onSelectUser: (callback: (users: Array<any>) => void) => {
      const handler = (_event: any, users: any) => callback(users);
      ipcRenderer.on('onboarding:select-user', handler);
      return () => ipcRenderer.removeListener('onboarding:select-user', handler);
    },
    onSelectWorkspace: (callback: (workspaces: Array<any>) => void) => {
      const handler = (_event: any, workspaces: any) => callback(workspaces);
      ipcRenderer.on('onboarding:select-workspace', handler);
      return () => ipcRenderer.removeListener('onboarding:select-workspace', handler);
    },
    submitUserChoice: (userId: string) => {
      ipcRenderer.send('onboarding:user-selected', userId);
    },
    submitWorkspaceChoice: (workspace: { id: string; name: string; path: string }) => {
      ipcRenderer.send('onboarding:workspace-selected', workspace);
    },
    notifyRendererReady: () => {
      ipcRenderer.send('renderer:ready');
    }
  };
}
