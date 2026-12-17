import { app, BrowserWindow, Menu, nativeImage, shell, Tray } from 'electron';
import path from 'path';

interface BackendServerHandle {
  port: number;
  close: () => Promise<void>;
}

interface LcuStatusLike {
  connected: boolean;
  currentSummoner?: string;
  inClash: boolean;
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let serverHandle: BackendServerHandle | null = null;
let isQuitting = false;
let latestLcu: LcuStatusLike = { connected: false, inClash: false };
let lastTrayStatus = '';

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });
}

function getIconPath(): string {
  return path.join(__dirname, '..', 'assets', 'icon.png');
}

function showMainWindow(): void {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function updateTrayMenu(): void {
  if (!tray) return;
  const statusText = latestLcu.connected
    ? latestLcu.inClash
      ? `LCU: In Clash (${latestLcu.currentSummoner || 'Connected'})`
      : `LCU: Connected (${latestLcu.currentSummoner || 'Online'})`
    : 'LCU: Waiting for League Client';

  if (statusText === lastTrayStatus) return;
  lastTrayStatus = statusText;

  const contextMenu = Menu.buildFromTemplate([
    { label: 'ClashScout', enabled: false },
    { label: statusText, enabled: false },
    { type: 'separator' },
    {
      label: 'Open ClashScout',
      click: () => showMainWindow(),
    },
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
  const icon = nativeImage.createFromPath(getIconPath()).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.on('double-click', () => showMainWindow());
  updateTrayMenu();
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
    mainWindow?.show();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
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
    enableLcuWatcher: true,
    onLcuStatusChange: (status) => {
      latestLcu = status;
      updateTrayMenu();
    },
  });

  createTray();
  createMainWindow(serverHandle.port);
});

app.on('before-quit', async () => {
  isQuitting = true;
  if (serverHandle) {
    await serverHandle.close().catch(() => {});
    serverHandle = null;
  }
});

app.on('window-all-closed', () => {
  // Keep running in Windows System Tray until user selects Quit
});
