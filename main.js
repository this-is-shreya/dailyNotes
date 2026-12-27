const {
  app,
  BrowserWindow,
  ipcMain,
  globalShortcut,
  shell,
  screen,
  dialog
} = require("electron");
const { autoUpdater } = require('electron-updater');
const fs = require("fs"),
  path = require("path");
let win,
  quick,
  cache = null;
const file = () => path.join(app.getPath("userData"), "dailyNotes.json");
ipcMain.handle("load", () => {
  if (!fs.existsSync(file())) return null;
  try {
    return (cache = JSON.parse(fs.readFileSync(file(), "utf8")));
  } catch {
    fs.copyFileSync(file(), file() + ".corrupt-" + Date.now());
    return null;
  }
});
function setupAutoUpdater() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    console.log('Checking for updates...');
  });

  autoUpdater.on('update-available', (info) => {
    console.log('Update available:', info.version);
  });

  autoUpdater.on('update-not-available', () => {
    console.log('App is up to date.');
  });

  autoUpdater.on('download-progress', (progress) => {
    console.log(`Download progress: ${Math.round(progress.percent)}%`);
  });

  autoUpdater.on('update-downloaded', async (info) => {
    console.log('Update downloaded:', info.version);

    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      title: 'Update available',
      message: `dailyNote ${info.version} has been downloaded.`,
      detail: 'Restart the application to install the update.',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1
    });

    if (response === 0) {
      autoUpdater.quitAndInstall();
    }
  });

  autoUpdater.on('error', (error) => {
    console.error('Auto-update error:', error);
  });

  autoUpdater.checkForUpdates().catch(console.error);
}

ipcMain.on("save", (_, db) => {
  cache = db;
  fs.writeFileSync(file() + ".tmp", JSON.stringify(db));
  fs.renameSync(file() + ".tmp", file());
});
ipcMain.handle("shortcut", (_, key) => {
  globalShortcut.unregisterAll();
  try {
    return globalShortcut.register(key, () => {
      const { workArea: a } = screen.getDisplayNearestPoint(
        screen.getCursorScreenPoint(),
      );
      quick.setPosition(
        Math.round(a.x + (a.width - 640) / 2),
        Math.round(a.y + a.height * 0.18),
      );
      quick.webContents.send("show", cache);
      quick.show();
      quick.focus();
    });
  } catch {
    return false;
  }
});
ipcMain.on("quick-action", (_, a) => {
  quick.hide();
  if (!a) return;
  win.webContents.send("action", a);
  if (a.type === "open") {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
});
ipcMain.handle("path", () => file());
ipcMain.on("reveal", () => shell.showItemInFolder(file()));
const external = (url) =>
  /^(https?|mailto):/.test(url) && shell.openExternal(url);
app.whenReady().then(() => {
  app.dock?.setIcon(path.join(__dirname, "icon.png"));
  win = new BrowserWindow({
    icon: path.join(__dirname, "icon.png"),
    width: 1200,
    height: 800,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), devTools: false },
  });

  win.removeMenu();

  win.webContents.on('devtools-opened', () => {
    win.webContents.closeDevTools();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    external(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    e.preventDefault();
    external(url);
  });
  win.loadFile("dist/index.html");
   // Check for updates
  setupAutoUpdater();
  
  win.on("closed", () => app.quit());
  quick = new BrowserWindow({
    width: 640,
    height: 540,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    type: process.platform === "darwin" ? "panel" : undefined,
    webPreferences: { preload: path.join(__dirname, "preload.js") },
  });
  quick.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  quick.loadFile("dist/index.html", { hash: "quick" });
  quick.on("blur", () => quick.hide());
});
app.on("will-quit", () => globalShortcut.unregisterAll());
app.on("window-all-closed", () => app.quit());
