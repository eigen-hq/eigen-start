// The pictures of what stands beside a figure around a feast (props.ts):
//   npm run dev, then: node tools/figures/props.cjs [feast ...]
const { chromium } = require("playwright"), { execFileSync } = require("child_process"), { mkdtempSync, readFileSync } = require("fs"), { join } = require("path"), { tmpdir } = require("os");
(async () => {
  const all = [...readFileSync(join(__dirname, "props.ts"), "utf8").matchAll(/^ {2}"?([a-z-]+)"?: \(\) =>/gm)].map((x) => x[1]), names = process.argv.length > 2 ? process.argv.slice(2) : all, dir = mkdtempSync(join(tmpdir(), "props-"));
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (let i = 0; i < names.length; i += 4) await Promise.all(names.slice(i, i + 4).map(async (n) => {
    const p = await (await b.newContext({ viewport: { width: 640, height: 640 } })).newPage();
    p.on("pageerror", (e) => console.error(n, e.message));
    await p.goto(`http://localhost:5220/tools/figures/props.html?f=${n}`);
    await p.waitForFunction(() => window.done, null, { polling: 100, timeout: 60000 });
    const png = join(dir, `${n}.png`);
    await p.locator("canvas").screenshot({ path: png, omitBackground: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-vf", "scale=320:320:flags=lanczos", "-c:v", "libwebp", "-quality", "84", join(__dirname, `../../src/mate/feasts/${n}.webp`)]);
    await p.close();
  }));
  await b.close();
})();
