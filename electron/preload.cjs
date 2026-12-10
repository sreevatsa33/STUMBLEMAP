
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("stumblemap", {
  getAppStatus: () => ipcRenderer.invoke("app:get-status")
});
