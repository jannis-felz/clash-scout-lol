import {
  app,
  autoUpdater as nativeAutoUpdater,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  shell,
  Tray,
} from 'electron';
import { autoUpdater } from 'electron-updater';
import path from 'path';

const APP_USER_MODEL_ID = 'com.clashscout.desktop';
if (process.platform === 'win32') {
  app.setAppUserModelId(APP_USER_MODEL_ID);
}

app.commandLine.appendSwitch(
  'disable-features',
  'MediaRouter,DialMediaRouteProvider,HardwareMediaKeyHandling'
);
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');

interface BackendServerHandle {
  port: number;
  close: () => Promise<void>;
}

interface LcuStatusLike {
  connected: boolean;
  currentSummoner?: string;
  inClash: boolean;
}

type UpdateState = 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'error';

const startedHidden = process.argv.includes('--autostart');

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let serverHandle: BackendServerHandle | null = null;
let isQuitting = false;
let latestLcu: LcuStatusLike = { connected: false, inClash: false };
let lastTraySignature = '';
let updateState: UpdateState = 'idle';
let updateVersion = '';
let manualUpdateCheck = false;
let updateCheckTimer: NodeJS.Timeout | null = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });
}

function getIconPath(): string {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'icon.png';
  return path.join(__dirname, '..', 'assets', iconFile);
}

function getTrayIconPath(): string {
  return path.join(__dirname, '..', 'assets', 'icon.png');
}

function isAutoStartEnabled(): boolean {
  if (!app.isPackaged) return false;
  return app.getLoginItemSettings({
    path: app.getPath('exe'),
    args: ['--autostart'],
  }).openAtLogin;
}

function setAutoStart(enabled: boolean): void {
  if (!app.isPackaged) return;
  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: app.getPath('exe'),
    args: ['--autostart'],
  });
}

function installDownloadedUpdate(): void {
  isQuitting = true;
  autoUpdater.quitAndInstall(false, true);
}

function setupAutoUpdater(): void {
  nativeAutoUpdater.on('before-quit-for-update', () => {
    isQuitting = true;
  });

  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    updateState = 'checking';
    updateTrayMenu();
  });

  autoUpdater.on('update-available', (info) => {
    updateState = 'available';
    updateVersion = info.version;
    updateTrayMenu();
  });

  autoUpdater.on('download-progress', () => {
    if (updateState !== 'downloading') {
      updateState = 'downloading';
      updateTrayMenu();
    }
  });

  autoUpdater.on('update-not-available', () => {
    updateState = 'idle';
    updateTrayMenu();
    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      void dialog.showMessageBox({
        type: 'info',
        title: 'ClashScout Updates',
        message: `You are running the latest version (v${app.getVersion()}).`,
      });
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    updateState = 'downloaded';
    updateVersion = info.version;
    updateTrayMenu();

    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      void dialog
        .showMessageBox({
          type: 'info',
          title: 'ClashScout Update Ready',
          message: `Version ${info.version} has been downloaded. Restart ClashScout to install it now?`,
          buttons: ['Restart & Install', 'Later'],
          defaultId: 0,
          cancelId: 1,
        })
        .then((result) => {
          if (result.response === 0) {
            installDownloadedUpdate();
          }
        });
      return;
    }

    if (Notification.isSupported()) {
      new Notification({
        title: 'ClashScout Update Ready',
        body: `Version ${info.version} downloaded. Restart from the tray menu or close ClashScout to install.`,
        icon: getIconPath(),
      }).show();
    }
  });

  autoUpdater.on('error', (err) => {
    updateState = 'error';
    updateTrayMenu();
    console.error('Auto-updater error:', err);
    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      void dialog.showMessageBox({
        type: 'error',
        title: 'Update Check Failed',
        message: `Could not check for updates: ${err.message}`,
      });
    }
  });

  setTimeout(() => {
    void autoUpdater.checkForUpdates().catch(() => {});
  }, 5000);

  updateCheckTimer = setInterval(() => {
    void autoUpdater.checkForUpdates().catch(() => {});
  }, 4 * 60 * 60 * 1000);
}

function showMainWindow(): void {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function buildUpdateMenuItem(): Electron.MenuItemConstructorOptions {
  if (updateState === 'downloaded') {
    return {
      label: `Restart & Install Update (v${updateVersion})`,
      click: () => installDownloadedUpdate(),
    };
  }
  if (updateState === 'checking') {
    return { label: 'Checking for Updates...', enabled: false };
  }
  if (updateState === 'available' || updateState === 'downloading') {
    const suffix = updateVersion ? ` (v${updateVersion})` : '';
    return { label: `Downloading Update${suffix}...`, enabled: false };
  }
  return {
    label: 'Check for Updates',
    enabled: app.isPackaged,
    click: () => {
      if (!app.isPackaged) return;
      manualUpdateCheck = true;
      void autoUpdater.checkForUpdates().catch(() => {});
    },
  };
}

function updateTrayMenu(force = false): void {
  if (!tray) return;
  const statusText = latestLcu.connected
    ? latestLcu.inClash
      ? `LCU: In Clash (${latestLcu.currentSummoner || 'Connected'})`
      : `LCU: Connected (${latestLcu.currentSummoner || 'Online'})`
    : 'LCU: Waiting for League Client';

  const autoStartEnabled = isAutoStartEnabled();
  const signature = `${statusText}|${updateState}|${updateVersion}|${autoStartEnabled}`;
  if (!force && signature === lastTraySignature) return;
  lastTraySignature = signature;

  const contextMenu = Menu.buildFromTemplate([
    { label: `ClashScout v${app.getVersion()}`, enabled: false },
    { label: statusText, enabled: false },
    { type: 'separator' },
    {
      label: 'Open ClashScout',
      click: () => showMainWindow(),
    },
    buildUpdateMenuItem(),
    {
      label: 'Start with Windows',
      type: 'checkbox',
      checked: autoStartEnabled,
      enabled: app.isPackaged,
      click: (item) => {
        setAutoStart(item.checked);
        updateTrayMenu(true);
      },
    },
    { type: 'separator' },
    {
      label: 'Quit ClashScout',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setToolTip(`ClashScout — ${statusText}`);
  tray.setContextMenu(contextMenu);
}

function createTray(): void {
  const icon = nativeImage.createFromPath(getTrayIconPath()).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.on('double-click', () => showMainWindow());
  updateTrayMenu(true);
}

function createMainWindow(port: number): void {
  const iconPath = getIconPath();

  mainWindow = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    title: 'ClashScout',
    icon: iconPath,
    backgroundColor: '#091428',
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#091428',
      symbolColor: '#C8AA6E',
      height: 52,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true,
      spellcheck: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  // Open external links (op.gg, u.gg, etc.) in user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://127.0.0.1:') || url.startsWith('http://localhost:')) {
      return { action: 'allow' };
    }
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const localPrefix = `http://127.0.0.1:${port}`;
    if (!url.startsWith(localPrefix)) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (!startedHidden) {
      mainWindow?.show();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('hide', () => {
    mainWindow?.webContents.setBackgroundThrottling(true);
  });

  void mainWindow.loadURL(`http://127.0.0.1:${port}`);
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  // Load embedded backend compiled into desktop/app-backend/index.js
  const backendEntry = path.join(__dirname, '..', 'app-backend', 'index.js');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { startClashScoutServer } = require(backendEntry) as {
    startClashScoutServer: (opts: {
      port: number;
      host: string;
      dataDir: string;
      publicDir: string;
      isDesktop: boolean;
      appVersion?: string;
      enableLcuWatcher: boolean;
      onLcuStatusChange: (s: LcuStatusLike) => void;
    }) => Promise<BackendServerHandle>;
  };

  serverHandle = await startClashScoutServer({
    port: 0,
    host: '127.0.0.1',
    dataDir: path.join(app.getPath('userData'), 'data'),
    publicDir: path.join(__dirname, '..', 'app-public'),
    isDesktop: true,
    appVersion: app.getVersion(),
    enableLcuWatcher: true,
    onLcuStatusChange: (status) => {
      latestLcu = status;
      updateTrayMenu();
    },
  });

  ipcMain.handle('clashscout:check-updates', async () => {
    if (!app.isPackaged) {
      return { ok: false, reason: 'dev' };
    }
    manualUpdateCheck = true;
    void autoUpdater.checkForUpdates().catch(() => {});
    return { ok: true };
  });

  ipcMain.handle('clashscout:quit-app', () => {
    isQuitting = true;
    app.quit();
  });

  createTray();
  createMainWindow(serverHandle.port);
  setupAutoUpdater();
});

app.on('before-quit', async () => {
  isQuitting = true;
  if (updateCheckTimer) {
    clearInterval(updateCheckTimer);
    updateCheckTimer = null;
  }
  if (serverHandle) {
    await serverHandle.close().catch(() => {});
    serverHandle = null;
  }
});

app.on('window-all-closed', () => {
  // Keep running in Windows System Tray until user selects Quit
});
