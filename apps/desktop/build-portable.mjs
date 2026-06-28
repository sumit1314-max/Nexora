// Builds a portable NEXORA.exe by copying Electron's prebuilt Windows
// distribution + our app code, instead of going through electron-builder.
//
// Why this exists: electron-builder downloads/unpacks Electron and 7-Zip's
// own bundled win/x64/7za.exe — and on machines where antivirus quarantines
// unsigned executables inside node_modules (Windows Defender does this by
// default on some configs), that binary gets deleted mid-build with an
// ENOENT error. The official fix is a Defender exclusion for node_modules
// (your call to make, not something this script should do for you). Until
// then, this script sidesteps electron-builder's packaging step entirely —
// it just copies the already-working Electron runtime electron-builder
// would have used anyway.
import { existsSync, cpSync, rmSync, mkdirSync, writeFileSync, renameSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { homedir } from "node:os";

const __dirname = dirname(fileURLToPath(import.meta.url));
const releaseDir = join(__dirname, "release", "NEXORA-win-x64");
const webOutDir = join(__dirname, "web-out");

function findElectronDist() {
  const local = join(__dirname, "..", "..", "node_modules", "electron", "dist");
  if (existsSync(join(local, "electron.exe"))) return local;

  // Fallback: npx's cache sometimes retains a copy when the local install's
  // copy got removed (see comment above). No subprocess calls here — npm
  // config commands can behave unexpectedly when invoked from inside a
  // workspace member directory, so just check the OS-standard cache path
  // (override with NPM_CACHE_DIR if yours differs).
  const npxCacheRoot =
    process.env.NPM_CACHE_DIR ||
    (process.platform === "win32"
      ? join(homedir(), "AppData", "Local", "npm-cache")
      : join(homedir(), ".npm"));
  const base = join(npxCacheRoot, "_npx");
  if (existsSync(base)) {
    for (const dir of readdirSync(base)) {
      const candidate = join(base, dir, "node_modules", "electron", "dist");
      if (existsSync(join(candidate, "electron.exe"))) return candidate;
    }
  }
  return null;
}

if (!existsSync(webOutDir)) {
  console.error(`No web build at ${webOutDir} — run \`npm run build:web && node copy-web-out.mjs\` first.`);
  process.exit(1);
}

const electronDist = findElectronDist();
if (!electronDist) {
  console.error(
    "Could not find a working Electron distribution.\n" +
      "If `node_modules/electron/dist/electron.exe` is missing right after `npm install`,\n" +
      "your antivirus is likely quarantining it. Add a Defender exclusion for this repo's\n" +
      "node_modules folder, then run `npm install` again:\n" +
      "  Add-MpPreference -ExclusionPath 'D:\\sumit\\Nexora\\node_modules'"
  );
  process.exit(1);
}

rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(releaseDir, { recursive: true });
cpSync(electronDist, releaseDir, { recursive: true });
renameSync(join(releaseDir, "electron.exe"), join(releaseDir, "NEXORA.exe"));

const appDir = join(releaseDir, "resources", "app");
mkdirSync(appDir, { recursive: true });
cpSync(join(__dirname, "main.js"), join(appDir, "main.js"));
cpSync(webOutDir, join(appDir, "web-out"), { recursive: true });
writeFileSync(
  join(appDir, "package.json"),
  JSON.stringify({ name: "nexora-desktop", version: "0.1.0", main: "main.js" }, null, 2)
);

console.log(`Built ${join(releaseDir, "NEXORA.exe")}`);
console.log("To distribute: zip the whole NEXORA-win-x64/ folder (NEXORA.exe needs its sibling DLLs/resources).");
