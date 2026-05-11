const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { createServer } = require('./src/backend/server');

const PORT = 3456;
let mainWindow;

function startServer() {
  return new Promise((resolve) => {
    const server = createServer();
    server.listen(PORT, () => {
      console.log(`Backend server running on http://localhost:${PORT}`);
      resolve();
    });
  });
}

async function createWindow() {
  await startServer();

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(`http://localhost:${PORT}`);
}

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'テストケースフォルダを選択',
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths[0];
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
