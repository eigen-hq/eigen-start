// npm run dev, then: node tools/figures/minka.cjs [clip ...]
// Writes mock/figure: a still and a film of each clip, as the models would.
const { chromium } = require("playwright"), { execFileSync } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const LONG = { idle: 3, work: 2, happy: 1.5, ask: 2.5, sleep: 3, bauble: 3.5 }, FPS = 20, to = path.join(__dirname, "../../mock/figure");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  fs.mkdirSync(to, { recursive: true });
  await Promise.all((process.argv.length > 2 ? process.argv.slice(2) : Object.keys(LONG)).map(async (clip) => {
    const p = await b.newPage(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "minka-"));
    p.on("pageerror", (e) => console.error(e));
    await p.goto((process.env.ON || "http://localhost:5220") + "/tools/figures/minka.html");
    await p.waitForFunction(() => window.frame);
    const n = LONG[clip] * FPS, one = process.env.ONE;
    for (let i = one ? +one * n | 0 : 0; i < n; i++) {
      const u = await p.evaluate(([c, t]) => window.frame(c, t), [clip, i / n]);
      fs.writeFileSync(path.join(dir, `${String(i).padStart(3, "0")}.png`), Buffer.from(u.split(",")[1], "base64"));
      if (one) return fs.copyFileSync(path.join(dir, `${String(i).padStart(3, "0")}.png`), `/tmp/${clip}.png`);
    }
    if (["idle", "work", "sleep"].includes(clip)) fs.copyFileSync(path.join(dir, "000.png"), path.join(to, `${{ idle: "base", work: "still-work", sleep: "still-sleep" }[clip]}.png`));
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", FPS, "-i", path.join(dir, "%03d.png"), "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-pix_fmt", "yuv420p", path.join(to, `${clip}.webm`)]);
    console.log(clip);
  }));
  await b.close();
})();
