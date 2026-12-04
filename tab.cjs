
const {
    app,
    BrowserWindow,
    dialog,
    ipcMain,
    shell
} = require("electron");

const path = require("path");
const fs = require("fs");
const { autoUpdater } = require("electron-updater");

// Laat de Google-login uitsluitend via de officiële Supabase-authpagina openen.
ipcMain.handle("open-auth-url", async (_event, url) => {
    try {
        if (typeof url !== "string") {
            throw new Error("Ongeldige login-URL.");
        }

        const parsed = new URL(url);

        if (
            parsed.protocol !== "https:" ||
            parsed.hostname !== "qiboindeyxzrdceltsau.supabase.co"
        ) {
            throw new Error("Deze login-URL is niet toegestaan.");
        }

        await shell.openExternal(parsed.toString());
        return true;
    } catch (error) {
        console.error("Google-login kon niet worden geopend:", error);
        throw error;
    }
});

let mainWindow;
let progressWindow;

let updateDialogOpen = false;
let checkingForUpdates = false;
let downloadInProgress = false;
let errorDialogOpen = false;

let pendingAuthUrl = null;

// ========================================
// SINGLE INSTANCE + GOOGLE LOGIN PROTOCOL
// ========================================

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
    app.quit();
} else {
    app.setAsDefaultProtocolClient("open-frontier");

    function handleAuthDeepLink(url) {
        try {
            const parsed = new URL(url);

            if (
                parsed.protocol !== "open-frontier:" ||
                parsed.hostname !== "auth" ||
                parsed.pathname !== "/callback"
            ) {
                return;
            }

            if (
                !parsed.searchParams.has("code") &&
                !parsed.searchParams.has("error")
            ) {
                return;
            }

            pendingAuthUrl = url;

            if (mainWindow && !mainWindow.isDestroyed()) {
                if (mainWindow.webContents.isLoading()) {
                    return;
                }

                mainWindow.webContents.send(
                    "auth-callback",
                    pendingAuthUrl
                );

                pendingAuthUrl = null;
            }
        } catch (error) {
            console.error("Ongeldige login callback:", error);
        }
    }

    app.on("second-instance", (event, commandLine) => {
        const authUrl = commandLine.find(argument =>
            argument.startsWith("open-frontier://")
        );

        if (authUrl) {
            handleAuthDeepLink(authUrl);
        }

        if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) {
                mainWindow.restore();
            }

            mainWindow.show();
            mainWindow.focus();
        }
    });

    app.on("open-url", (event, url) => {
        event.preventDefault();
        handleAuthDeepLink(url);
    });

    // Controleer ook de argumenten bij het starten.
    const startupAuthUrl = process.argv.find(argument =>
        argument.startsWith("open-frontier://")
    );

    if (startupAuthUrl) {
        pendingAuthUrl = startupAuthUrl;
    }
}

// ========================================
// EIGEN CACHEMAP
// ========================================

const cachePath = path.join(
    app.getPath("userData"),
    "Cache"
);

try {
    fs.mkdirSync(cachePath, { recursive: true });

    app.commandLine.appendSwitch(
        "disk-cache-dir",
        cachePath
    );

    app.commandLine.appendSwitch(
        "gpu-cache-dir",
        path.join(cachePath, "GPUCache")
    );
} catch (error) {
    console.error(
        "Cachemap kon niet worden aangemaakt:",
        error
    );
}

// ========================================
// UPDATER INSTELLINGEN
// ========================================

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.logger = console;

// ========================================
// HOOFDVENSTER
// ========================================

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 900,
        minHeight: 600,
        title: "OPEN FRONTIER",
        backgroundColor: "#050a13",
        autoHideMenuBar: true,

        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
        }
    });

    mainWindow.webContents.on(
        "before-input-event",
        (event, input) => {
            if (
                input.type === "keyDown" &&
                input.key === "Escape"
            ) {
                event.preventDefault();

                mainWindow.webContents.executeJavaScript(`
                    document.dispatchEvent(
                        new KeyboardEvent("keydown", {
                            key: "Escape",
                            code: "Escape",
                            bubbles: true,
                            cancelable: true
                        })
                    );
                `).catch(() => {});
            }
        }
    );

    mainWindow.webContents.on("did-finish-load", () => {
        if (pendingAuthUrl) {
            mainWindow.webContents.send(
                "auth-callback",
                pendingAuthUrl
            );

            pendingAuthUrl = null;
        }
    });

    mainWindow.loadFile(
        path.join(__dirname, "index.html")
    );
}

// ========================================
// UPDATE DOWNLOAD VENSTER
// ========================================

function createProgressWindow() {
    if (
        progressWindow &&
        !progressWindow.isDestroyed()
    ) {
        return;
    }

    progressWindow = new BrowserWindow({
        width: 440,
        height: 260,
        resizable: false,
        minimizable: false,
        maximizable: false,
        closable: false,
        center: true,
        title: "OPEN FRONTIER UPDATE",
        backgroundColor: "#050a13",
        autoHideMenuBar: true,

        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
        }
    });

    const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">

        <style>
            * {
                box-sizing: border-box;
            }

            body {
                margin: 0;
                padding: 35px;
                background: #050a13;
                color: white;
                font-family: Arial, sans-serif;
                text-align: center;
            }

            h2 {
                margin: 0 0 12px;
                font-size: 23px;
                letter-spacing: 2px;
            }

            p {
                color: #9aa8bd;
                font-size: 13px;
                margin-bottom: 27px;
            }

            .track {
                width: 100%;
                height: 12px;
                background: #172337;
                border-radius: 20px;
                overflow: hidden;
            }

            .bar {
                width: 0%;
                height: 100%;
                background: linear-gradient(90deg, #168cff, #35d9ff);
                border-radius: 20px;
                transition: width 0.2s ease;
            }

            .percent {
                margin-top: 15px;
                color: #35d9ff;
                font-size: 22px;
                font-weight: bold;
            }

            .status {
                margin-top: 10px;
                font-size: 12px;
                color: #8293aa;
            }
        </style>
    </head>

    <body>
        <h2>OPEN FRONTIER</h2>
        <p>Downloading the latest update...</p>

        <div class="track">
            <div class="bar" id="bar"></div>
        </div>

        <div class="percent" id="percent">0%</div>
        <div class="status" id="status">Preparing download...</div>

        <script>
            window.setProgress = function(percent) {
                const value = Math.max(0, Math.min(100, percent));

                document.getElementById("bar").style.width = value + "%";
                document.getElementById("percent").textContent =
                    Math.round(value) + "%";

                document.getElementById("status").textContent =
                    value >= 100 ? "Download complete!" : "Downloading update...";
            };
        </script>
    </body>
    </html>
    `;

    progressWindow.loadURL(
        "data:text/html;charset=utf-8," +
        encodeURIComponent(html)
    );

    progressWindow.once("ready-to-show", () => {
        if (
            progressWindow &&
            !progressWindow.isDestroyed()
        ) {
            progressWindow.show();
        }
    });

    progressWindow.on("closed", () => {
        progressWindow = null;
    });
}

function updateProgress(percent) {
    if (
        progressWindow &&
        !progressWindow.isDestroyed()
    ) {
        progressWindow.webContents.executeJavaScript(`
            window.setProgress(${Number(percent) || 0});
        `).catch(() => {});
    }

    if (
        mainWindow &&
        !mainWindow.isDestroyed()
    ) {
        mainWindow.setProgressBar(
            Math.max(0, Math.min(100, percent)) / 100
        );
    }
}

function closeProgressWindow() {
    if (
        progressWindow &&
        !progressWindow.isDestroyed()
    ) {
        progressWindow.close();
    }

    progressWindow = null;

    if (
        mainWindow &&
        !mainWindow.isDestroyed()
    ) {
        mainWindow.setProgressBar(-1);
    }
}

// ========================================
// FOUTMELDING
// ========================================

async function showUpdateError(error) {
    console.error(
        "OPEN FRONTIER UPDATER ERROR:",
        error
    );

    if (errorDialogOpen) return;

    errorDialogOpen = true;
    downloadInProgress = false;

    closeProgressWindow();

    try {
        if (
            mainWindow &&
            !mainWindow.isDestroyed()
        ) {
            await dialog.showMessageBox(mainWindow, {
                type: "error",
                title: "UPDATE FAILED",
                message: "OPEN FRONTIER could not download the update.",
                detail: error?.message || String(error),
                buttons: ["OK"],
                noLink: true
            });
        }
    } catch (dialogError) {
        console.error(
            "Foutmelding kon niet worden getoond:",
            dialogError
        );
    } finally {
        errorDialogOpen = false;
    }
}

// ========================================
// UPDATES CONTROLEREN
// ========================================

async function checkForUpdates() {
    if (!app.isPackaged) {
        console.log(
            "Updater overgeslagen: game draait niet als geïnstalleerde app."
        );
        return;
    }

    if (checkingForUpdates || downloadInProgress) return;

    checkingForUpdates = true;

    console.log("--------------------------------");
    console.log("OPEN FRONTIER UPDATE CHECK");
    console.log(
        "Geïnstalleerde versie:",
        app.getVersion()
    );
    console.log("Controleren op nieuwe versie...");
    console.log("--------------------------------");

    try {
        await autoUpdater.checkForUpdates();
    } catch (error) {
        console.error(
            "OPEN FRONTIER update check failed:",
            error
        );
    } finally {
        checkingForUpdates = false;
    }
}

// ========================================
// UPDATE BESCHIKBAAR
// ========================================

autoUpdater.on(
    "checking-for-update",
    () => {
        console.log(
            "OPEN FRONTIER controleert op updates..."
        );
    }
);

autoUpdater.on(
    "update-available",
    async (info) => {
        console.log(
            "NIEUWE UPDATE GEVONDEN:",
            info.version
        );

        if (updateDialogOpen || downloadInProgress) return;

        updateDialogOpen = true;

        try {
            const result = await dialog.showMessageBox(
                mainWindow,
                {
                    type: "info",
                    title: "NEED UPDATE",
                    message: "A new version of OPEN FRONTIER is available!",
                    detail:
                        `Installed version: ${app.getVersion()}\n` +
                        `New version: ${info.version}\n\n` +
                        "Would you like to update OPEN FRONTIER now?",
                    buttons: ["UPDATE NOW", "LATER"],
                    defaultId: 0,
                    cancelId: 1,
                    noLink: true
                }
            );

            if (result.response === 0) {
                console.log(
                    "OPEN FRONTIER update downloaden..."
                );

                downloadInProgress = true;
                errorDialogOpen = false;

                createProgressWindow();

                await autoUpdater.downloadUpdate();
            } else {
                console.log(
                    "Gebruiker heeft update uitgesteld."
                );
            }
        } catch (error) {
            await showUpdateError(error);
        } finally {
            updateDialogOpen = false;
        }
    }
);

// ========================================
// GEEN UPDATE
// ========================================

autoUpdater.on(
    "update-not-available",
    (info) => {
        console.log(
            "GEEN NIEUWE UPDATE BESCHIKBAAR."
        );

        console.log(
            "Huidige versie:",
            app.getVersion()
        );

        console.log(
            "GitHub-versie:",
            info.version
        );
    }
);

// ========================================
// DOWNLOAD VOORTGANG
// ========================================

autoUpdater.on(
    "download-progress",
    (progress) => {
        const percent = Math.round(progress.percent);

        console.log(
            `Update downloaden: ${percent}%`
        );

        updateProgress(percent);
    }
);

// ========================================
// UPDATE GEDOWNLOAD
// ========================================

autoUpdater.on(
    "update-downloaded",
    async (info) => {
        console.log(
            "UPDATE VOLTOOID:",
            info.version
        );

        downloadInProgress = false;

        updateProgress(100);

        await new Promise(resolve =>
            setTimeout(resolve, 500)
        );

        closeProgressWindow();

        try {
            const result = await dialog.showMessageBox(
                mainWindow,
                {
                    type: "info",
                    title: "UPDATE READY",
                    message: "OPEN FRONTIER has been updated!",
                    detail: "Restart OPEN FRONTIER to finish installing the update.",
                    buttons: ["RESTART NOW", "LATER"],
                    defaultId: 0,
                    cancelId: 1,
                    noLink: true
                }
            );

            if (result.response === 0) {
                autoUpdater.quitAndInstall(false, true);
            }
        } catch (error) {
            console.error(
                "Restartmelding mislukt:",
                error
            );
        }
    }
);

// ========================================
// UPDATER FOUTEN
// ========================================

autoUpdater.on("error", (error) => {
    showUpdateError(error).catch(console.error);
});

// ========================================
// APP START
// ========================================

app.whenReady().then(() => {
    if (!gotSingleInstanceLock) return;

    createWindow();

    console.log("OPEN FRONTIER gestart.");
    console.log("Versie:", app.getVersion());
    console.log("Is packaged:", app.isPackaged);
    console.log("Cachemap:", cachePath);

    setTimeout(checkForUpdates, 8000);

    setInterval(
        checkForUpdates,
        4 * 60 * 60 * 1000
    );
});

// ========================================
// APP SLUITEN
// ========================================

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});

app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
