# @nexora/desktop

Windows desktop client — an Electron wrapper around `apps/web`'s static
export. Same login/capture/recall/commitments/privacy/admin screens as the
browser app, packaged as a standalone `NEXORA.exe` you can double-click.

Registers itself as a `model: "desktop-app"` device on first capture (see
`/v1/devices` — same registry the pendant blueprint defines, reused for any
capture-capable client).

## Easiest way to run + test everything
Double-click **`Start NEXORA.bat`** in the repo root — it starts the API +
orchestrator + this app together. Full walkthrough:
[docs/desktop-testing-guide.md](../../docs/desktop-testing-guide.md).

## Build
```bash
cd /path/to/Nexora
npm run build:desktop
```
This: builds `apps/web` as a static export → copies it into `apps/desktop/web-out`
→ assembles `apps/desktop/release/NEXORA-win-x64/NEXORA.exe`.

To run without building a release: `npm --workspace apps/desktop run start`
(runs `electron .` directly against `web-out`).

## Distributing
Zip the **whole** `release/NEXORA-win-x64/` folder, not just `NEXORA.exe` —
it needs its sibling DLLs/resources to run.

## Why `build:win:portable` instead of `electron-builder`?
`electron-builder` (`npm run build:win` in this package) is the standard,
better path — single-file installer, code signing support, auto-update,
etc. But it downloads/unpacks Electron and 7-Zip's bundled `7za.exe`, and on
machines where Windows Defender (or similar AV) quarantines unsigned `.exe`s
inside `node_modules` by default, that file gets deleted mid-build with an
ENOENT error.

`build-portable.mjs` sidesteps this: it copies the Electron runtime
electron-builder would have used anyway (found at
`node_modules/electron/dist`, falling back to a surviving copy in npm's
`_npx` cache if Defender got the primary one too) plus our app code, and
renames `electron.exe` → `NEXORA.exe`. No compression step, so nothing to
quarantine.

**If you want the real installer path:** add a Defender exclusion for this
repo's `node_modules`, then `npm install` again and use `build:win`:
```powershell
Add-MpPreference -ExclusionPath 'D:\sumit\Nexora\node_modules'
```
(Your call to make — this script won't do it for you.)

## Known gaps vs. a "real" packaged app
- No code signing (Windows will show an "unknown publisher" warning).
- No auto-update.
- No custom icon (uses Electron's default).
- Microphone permission is auto-granted at the Electron layer (no OS-level
  prompt chain like macOS/mobile have) — the only real gate is the
  browser-side `getUserMedia` permission UI.
