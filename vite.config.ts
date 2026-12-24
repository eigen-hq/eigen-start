import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync } from "node:zlib";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin } from "vite";
import { mock } from "./mock/server.ts";

// Each built file is also there in brotli, as small as it gets: the platform
// hands it out as it is instead of compressing it anew for each browser.
const packed: Plugin = {
  name: "packed",
  apply: "build",
  writeBundle({ dir }) {
    for (const f of readdirSync(`${dir}/assets`)) if (/\.(js|css|svg)$/.test(f)) writeFileSync(`${dir}/assets/${f}.br`, brotliCompressSync(readFileSync(`${dir}/assets/${f}`)));
  },
};

// The platform serves the built page on its own host (start.<domain>), and
// its sign-in only returns there. `npm run dev` shows it without a cell, on
// made-up people and apps.
export default defineConfig(({ mode }) => ({
  plugins: [svelte(), packed, ...(mode === "mock" ? [mock()] : [])],
  // No data: URLs: the page may load fonts and pictures only from itself.
  build: { assetsInlineLimit: 0 },
}));
