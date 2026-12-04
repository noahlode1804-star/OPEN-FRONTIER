const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("openFrontierAuth", {
    openAuthUrl(url) {
        if (typeof url !== "string") {
            return Promise.reject(
                new Error("Ongeldige login-URL.")
            );
        }

        return ipcRenderer.invoke("open-auth-url", url);
    },

    onCallback(callback) {
        if (typeof callback !== "function") {
            return () => {};
        }

        const listener = (_event, url) => {
            callback(url);
        };

        ipcRenderer.on("auth-callback", listener);

        return () => {
            ipcRenderer.removeListener("auth-callback", listener);
        };
    }
});