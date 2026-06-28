// Copies the web app's static export into apps/desktop/web-out, which is
// what gets bundled into the .exe (electron-builder's "files" list points
// here, not at apps/web/out directly — keeps the desktop package self-contained).
import { cpSync, rmSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = join(__dirname, "../web/out");
const dest = join(__dirname, "web-out");

if (!existsSync(src)) {
  console.error(`No build output at ${src} — run \`npm run build:web\` first.`);
  process.exit(1);
}
rmSync(dest, { recursive: true, force: true });
cpSync(src, dest, { recursive: true });
console.log(`Copied ${src} -> ${dest}`);
