const { app, BrowserWindow, session } = require("electron");
const path = require("node:path");
const http = require("node:http");
const fs = require("node:fs");

const WEB_OUT_DIR = path.join(__dirname, "web-out");

const MIME_TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

/** Minimal static file server — serves the bundled Next.js export. Loading
 * via http://localhost (rather than file://) avoids CORS/fetch quirks some
 * Chromium versions apply to the file:// origin. */
function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let urlPath = decodeURIComponent(req.url.split("?")[0]);
      if (urlPath === "/") urlPath = "/index.html";
      let filePath = path.join(WEB_OUT_DIR, urlPath);

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        // Next.js static export: client-side routes map to <route>.html
        const htmlAttempt = path.join(WEB_OUT_DIR, `${urlPath}.html`);
        filePath = fs.existsSync(htmlAttempt) ? htmlAttempt : path.join(WEB_OUT_DIR, "index.html");
      }

      const ext = path.extname(filePath);
      res.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

async function createWindow() {
  // Auto-grant mic access — there's no OS-level permission prompt to chain
  // off on Windows the way macOS/Android have, so the app-level prompt
  // (getUserMedia's browser-side permission UI) is the real gate.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === "media");
  });

  const port = await startStaticServer();

  const win = new BrowserWindow({
    width: 1100,
    height: 800,
    title: "NEXORA",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadURL(`http://127.0.0.1:${port}/`);
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
