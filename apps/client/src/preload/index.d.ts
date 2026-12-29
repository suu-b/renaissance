import { ElectronAPI } from '@electron-toolkit/preload';

interface InstallationManifest {
  gitVersion?: string;
  gitPath?: string;
  sqliteVersion?: string;
  sqlitePath?: string;
  installedAt: string;
  platform: string;
}

export interface StartupResult {
  user: { id: string; name: string };
  workspace: { id: string; name: string; path: string };
  serverPort: number;
}

declare global {
  interface Window {
    electron: ElectronAPI;
    api: {
      getServerPort: () => number | null;
      maximizeWindow: () => void;
      minimizeWindow: () => void;
      closeWindow: () => void;
      toggleMaximizeWindow: () => void;
      openExternal: (url: string) => Promise<void>;
      saveUserProfile: (profile: object) => Promise<{ success: boolean; error?: string }>;
      loadUserProfile: () => Promise<{ success: boolean; profile?: object; error?: string }>;
      startUp: () => Promise<StartupResult>;
      onSelectUser: (callback: (users: Array<any>) => void) => () => void;
      onSelectWorkspace: (callback: (workspaces: Array<any>) => void) => () => void;
      submitUserChoice: (userId: string) => void;
      submitWorkspaceChoice: (workspace: { id: string; name: string }) => void;
      notifyRendererReady: () => void;
    };
  }
}
