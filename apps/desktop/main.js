const { app, BrowserWindow, Menu, session, shell } = require("electron");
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
  ".txt": "text/plain",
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

function buildMenu(win) {
  // A testing-focused menu so the whole app can be exercised by hand:
  // reload (after restarting the backend), DevTools (to watch network/console),
  // zoom, and the standard edit shortcuts (copy/paste in inputs).
  const template = [
    {
      label: "App",
      submenu: [
        { role: "quit" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload", accelerator: "CmdOrCtrl+R" },
        { role: "forceReload" },
        { role: "toggleDevTools", accelerator: "F12" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "NEXORA on GitHub",
          click: () => shell.openExternal("https://github.com/sumit1314-max/Nexora"),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const ERROR_HTML = (detail) => `data:text/html,
  <body style="font-family:system-ui;background:#0b0d12;color:#e8eaf0;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
    <div style="max-width:520px;text-align:center">
      <h2>NEXORA couldn't load its UI</h2>
      <p style="color:#9aa1b2">${encodeURIComponent(detail)}</p>
      <p style="color:#9aa1b2">Press <b>Ctrl+R</b> to retry. If this persists, rebuild with
      <code>npm run build:desktop</code>.</p>
    </div>
  </body>`;

async function createWindow() {
  // Auto-grant mic access — there's no OS-level permission prompt to chain
  // off on Windows the way macOS/Android have, so the app-level prompt
  // (getUserMedia's browser-side permission UI) is the real gate.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === "media");
  });

  const port = await startStaticServer();

  const win = new BrowserWindow({
    width: 1200,
    height: 860,
    title: "NEXORA",
    backgroundColor: "#0b0d12",
    show: false, // avoid a white flash; show once the renderer is ready
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  buildMenu(win);

  win.once("ready-to-show", () => win.show());
  win.webContents.on("did-fail-load", (_e, _code, desc, validatedURL) => {
    // Ignore aborted client-side navigations (Next.js prefetch races)
    if (desc === "ERR_ABORTED") return;
    win.loadURL(ERROR_HTML(`${desc} while loading ${validatedURL}`));
    win.show();
  });

  win.loadURL(`http://127.0.0.1:${port}/`);
}

app.whenReady().then(createWindow);

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
