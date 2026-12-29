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
    for (const f of readdirSync(`${dir}/assets`)) if (/\.(js|css|svg|glb)$/.test(f)) writeFileSync(`${dir}/assets/${f}.br`, brotliCompressSync(readFileSync(`${dir}/assets/${f}`)));
  },
};

// What a phone reads before it puts the page on its home screen, under the
// name that src/brand.ts alone knows. Opened from there it is an app of its own.
const icon = (src: string, size: number, purpose = "any") => ({ src, sizes: `${size}x${size}`, type: "image/png", purpose });
const app = (name: string) => JSON.stringify({
  id: "/", name, short_name: name, start_url: "/", scope: "/", display: "standalone", background_color: "#0e0f12", theme_color: "#0e0f12",
  icons: [icon("/icon-192.png", 192), icon("/icon-512.png", 512), icon("/icon-full.png", 512, "maskable")],
});
// Two pages, each on a host of its own and each an app on the home screen.
const apps = [["manifest.webmanifest", BRAND.page], ["assistant.webmanifest", BRAND.mate]] as const;
const installs: Plugin = {
  name: "installs",
  configureServer: ({ middlewares }) => apps.forEach(([file, name]) => middlewares.use(`/${file}`, (_, res) => void res.setHeader("Content-Type", "application/manifest+json").end(app(name)))),
  generateBundle() {
    for (const [fileName, name] of apps) this.emitFile({ type: "asset", fileName, source: app(name) });
  },
  transformIndexHtml: (_, { path }) => [{ tag: "meta", attrs: { name: "apple-mobile-web-app-title", content: path === "/assistant.html" ? BRAND.mate : BRAND.page }, injectTo: "head" }],
};

// The platform serves index.html on start.<domain> and assistant.html on
// assistant.<domain>; each sign-in only returns to its own. `npm run dev` shows it without a cell, on
// made-up people and apps.
export default defineConfig(({ mode }) => ({
  plugins: [svelte(), packed, installs, ...(mode === "mock" ? [mock()] : [])],
  // No data: URLs: the page may load fonts and pictures only from itself.
  build: { assetsInlineLimit: 0, rollupOptions: { input: ["index.html", "assistant.html"] } },
  // Loaded when somebody opens the screen: found only then, the page would load anew under them.
  optimizeDeps: { include: ["@novnc/novnc"] },
}));
