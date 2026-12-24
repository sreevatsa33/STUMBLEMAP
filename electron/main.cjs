const { app, BrowserWindow, ipcMain, session } = require("electron");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const sdkRoot = path.dirname(require.resolve("@smartspectra/node-sdk/package.json"));
const sdkCore = require(path.join(sdkRoot, "js/smartspectra.js"));
const OriginalSmartSpectraSDK = sdkCore.SmartSpectraSDK;

sdkCore.SmartSpectraSDK = class SecureSmartSpectraSDK extends OriginalSmartSpectraSDK {
  constructor(options = {}) {
    super({
      ...options,
      apiKey: process.env.SMARTSPECTRA_API_KEY || "",
      requestedMetrics: [0, 1, 2, 15, 16, 17],
      enableAccumulatedOutput: false,
      enableTelemetry: false
    });
  }
};

const { bindSmartSpectraIpc } = require("@smartspectra/node-sdk/main");

let mainWindow;

ipcMain.handle("app:get-status", () => ({
  appVersion: app.getVersion(),
  platform: process.platform,
  apiKeyConfigured: Boolean(process.env.SMARTSPECTRA_API_KEY)
}));

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#080b12",
    title: "STATE//PLAY — WINTERLIGHT",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  bindSmartSpectraIpc(mainWindow);

  mainWindow.once("ready-to-show", () => mainWindow.show());

  mainWindow.webContents.setWindowOpenHandler(() => ({
    action: "deny"
  }));

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  } else {
    mainWindow.loadURL("http://127.0.0.1:5173");
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function configureMediaPermissions() {
  session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
    if (permission !== "media" || !webContents) return false;

    if (app.isPackaged) {
      return webContents.getURL().startsWith("file://");
    }

    return requestingOrigin === "http://127.0.0.1:5173" &&
      webContents.getURL().startsWith("http://127.0.0.1:5173");
  });

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const videoRequested = Array.isArray(details?.mediaTypes) &&
      details.mediaTypes.includes("video");

    const allowedOrigin = app.isPackaged
      ? webContents?.getURL().startsWith("file://")
      : webContents?.getURL().startsWith("http://127.0.0.1:5173");

    callback(Boolean(permission === "media" && videoRequested && allowedOrigin));
  });
}

app.whenReady().then(() => {
  configureMediaPermissions();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
