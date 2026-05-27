const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');

require('electron-reload')(__dirname);

let win;

function createWindow() {
    win = new BrowserWindow({
        width: 800,
        height: 600,
        icon: path.join(__dirname, 'assets/icon.ico'),
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    win.loadFile('index.html');
}

ipcMain.handle("open-jsp-dialog", async () => {
    const result = await dialog.showOpenDialog({
        title: "Select JSP File",
        filters: [
            { name: "JSP Files", extensions: ["jsp", "html", "htm"] }
        ],
        properties: ["openFile"]
    });

    if (result.canceled) return null;
    return result.filePaths[0];
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
