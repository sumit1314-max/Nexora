/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Static export — this app is 100% client components hitting an external
  // REST API (no server actions, no Image optimization, no API routes), so
  // it can ship as plain static files. That's what lets the desktop app
  // (apps/desktop) bundle it standalone instead of needing `next start`
  // running somewhere. Doesn't affect `next dev` (still used for browser
  // testing) — only changes what `next build` produces.
  output: "export",
};

module.exports = nextConfig;
