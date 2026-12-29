import { app, shell, BrowserWindow, ipcMain } from 'electron';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import icon from '../../resources/icon.png?asset';
import fs from 'node:fs';
import path from 'node:path';
import { join } from 'path';

import {
  RENAISSANCE_INSTALL_PATH,
  RENAISSANCE_RUNTIME_PATH,
  RENAISSANCE_LOGS_PATH,
  USER_RENAISSANCE_PROFILE_PATH,
  USER_RENAISSANCE_DIR_PATH,
  GIT_VERSION,
  SQLITE_VERSION
} from './config';
import { Startup } from './startup';
import { initProductionLogging, type ProductionLogger } from './logger';

const prodLogger: ProductionLogger | null = app.isPackaged
  ? initProductionLogging(RENAISSANCE_LOGS_PATH)
  : null;

export function saveUserProfile(profile: object): { success: boolean; error?: string } {
  try {
    const profileDir = path.dirname(USER_RENAISSANCE_PROFILE_PATH);
    if (!fs.existsSync(profileDir)) {
      fs.mkdirSync(profileDir, { recursive: true });
    }
    fs.writeFileSync(USER_RENAISSANCE_PROFILE_PATH, JSON.stringify(profile, null, 2), 'utf-8');
    console.log('User profile saved to:', USER_RENAISSANCE_PROFILE_PATH);
    return { success: true };
  } catch (error) {
    console.error('Failed to save user profile:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

export function loadUserProfile(): {
  success: boolean;
  profile?: object;
  error?: string;
} {
  try {
    if (!fs.existsSync(USER_RENAISSANCE_PROFILE_PATH)) {
      return { success: false, error: 'No profile found' };
    }
    const raw = fs.readFileSync(USER_RENAISSANCE_PROFILE_PATH, 'utf-8');
    const profile = JSON.parse(raw);
    return { success: true, profile };
  } catch (error) {
    console.error('Failed to load user profile:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

ipcMain.on('ping', () => console.log('pong'));
ipcMain.on('minimize-window', () => mainWindow?.minimize());
ipcMain.on('maximize-window', () => mainWindow?.maximize());
ipcMain.on('toggle-maximize-window', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});
ipcMain.on('close-window', () => mainWindow?.close());
ipcMain.handle('open-external', (_event, url: string) => shell.openExternal(url));

ipcMain.handle('get-port', () => serverPort);
ipcMain.handle('save-user-profile', (_, profile: object) => saveUserProfile(profile));
ipcMain.handle('load-user-profile', () => loadUserProfile());

if (!fs.existsSync(RENAISSANCE_RUNTIME_PATH)) {
  fs.mkdirSync(RENAISSANCE_RUNTIME_PATH, { recursive: true });
}

let mainWindow: BrowserWindow | null = null;
let serverPort: number | null = null;

ipcMain.handle('start-up', async () => {
  if (!mainWindow) {
    throw new Error('Main window not initialized');
  }

  const startup_cl = new Startup(
    RENAISSANCE_INSTALL_PATH,
    RENAISSANCE_RUNTIME_PATH,
    USER_RENAISSANCE_DIR_PATH,
    USER_RENAISSANCE_PROFILE_PATH,
    GIT_VERSION,
    SQLITE_VERSION,
    app.isPackaged,
    mainWindow
  );

  const result = await startup_cl.main();
  serverPort = result.serverPort;
  return result;
});

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    title: 'Renaissance',
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    frame: false,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: 'deny' };
  });

  if (is.dev) {
    mainWindow.webContents.openDevTools();
  }

  if (prodLogger) {
    mainWindow.webContents.on('console-message', (details) => {
      if (details.level === 'warning' || details.level === 'error') {
        prodLogger.writeRendererLog(
          details.level,
          details.message,
          details.sourceId,
          details.lineNumber
        );
      }
    });

    mainWindow.webContents.on('render-process-gone', (_event, details) => {
      prodLogger.writeRendererLog(
        'FATAL',
        `Renderer process gone: reason=${details.reason}, exitCode=${details.exitCode}`
      );
    });
  }

  // HMR for renderer based on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

app.setName('Renaissance');

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron');

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window);
  });

  createWindow();

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Quit when all windows are closed, except on macOS.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  prodLogger?.close();
});
