import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync } from "node:zlib";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin } from "vite";
import { mock } from "./mock/server.ts";
import { BRAND } from "./src/brand.ts";

// Each built file is also there in brotli, as small as it gets: the platform
// hands it out as it is instead of compressing it anew for each browser.
const packed: Plugin = {
  name: "packed",
  apply: "build",
  writeBundle({ dir }) {
    for (const f of readdirSync(`${dir}/assets`)) if (/\.(js|css|svg)$/.test(f)) writeFileSync(`${dir}/assets/${f}.br`, brotliCompressSync(readFileSync(`${dir}/assets/${f}`)));
  },
};

// What a phone reads before it puts the page on its home screen, under the
// name that src/brand.ts alone knows. Opened from there it is an app of its own.
const icon = (src: string, size: number, purpose = "any") => ({ src, sizes: `${size}x${size}`, type: "image/png", purpose });
const app = JSON.stringify({
  id: "/", name: BRAND.page, short_name: BRAND.page, start_url: "/", scope: "/", display: "standalone", background_color: "#0e0f12", theme_color: "#0e0f12",
  icons: [icon("/icon-192.png", 192), icon("/icon-512.png", 512), icon("/icon-full.png", 512, "maskable")],
});
const installs: Plugin = {
  name: "installs",
  configureServer: ({ middlewares }) => void middlewares.use("/manifest.webmanifest", (_, res) => void res.setHeader("Content-Type", "application/manifest+json").end(app)),
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "manifest.webmanifest", source: app });
  },
  transformIndexHtml: () => [{ tag: "meta", attrs: { name: "apple-mobile-web-app-title", content: BRAND.page }, injectTo: "head" }],
};

// The platform serves the built page on its own host (start.<domain>), and
// its sign-in only returns there. `npm run dev` shows it without a cell, on
// made-up people and apps.
export default defineConfig(({ mode }) => ({
  plugins: [svelte(), packed, installs, ...(mode === "mock" ? [mock()] : [])],
  // No data: URLs: the page may load fonts and pictures only from itself.
  build: { assetsInlineLimit: 0 },
  // Loaded when somebody opens the screen: found only then, the page would load anew under them.
  optimizeDeps: { include: ["@novnc/novnc"] },
}));
