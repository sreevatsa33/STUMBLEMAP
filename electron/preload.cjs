const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("stumblemap", {
  getAppStatus: () => ipcRenderer.invoke("app:get-status")
});

const ATTACH_CHANNEL = "smartspectra:attach";

let port = null;
let messageListener = null;

const onPortMessage = event => {
  if (messageListener) messageListener(event.data);
};

contextBridge.exposeInMainWorld("__smartspectraBridge", {
  diagnostics: false,
  attach() {
    if (port) return;
    const channel = new MessageChannel();
    port = channel.port1;
    port.onmessage = onPortMessage;
    ipcRenderer.postMessage(ATTACH_CHANNEL, null, [channel.port2]);
    port.start();
  },
  postMessage(message) {
    if (!port) throw new Error("SmartSpectra bridge is not attached");
    port.postMessage(message);
  },
  onMessage(callback) {
    messageListener = typeof callback === "function" ? callback : null;
  },
  close() {
    if (port) {
      try {
        port.close();
      } catch {}
      port = null;
    }
    messageListener = null;
  }
});
