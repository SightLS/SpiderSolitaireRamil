// Keep preload minimal; expose only safe APIs if needed later
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('env', {
  electron: true
});

