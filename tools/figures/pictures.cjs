// Pictures of a figure in every colour, for before it is loaded and where it cannot be:
//   npm run dev, then: node tools/figures/pictures.cjs fluff
const { chromium } = require("playwright"), { execFileSync } = require("child_process");
const HUES = { blue: 258, violet: 298, pink: 350, coral: 32, yellow: 85, green: 158 };
(async () => {
  const name = process.argv[2] ?? "fluff", b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  await Promise.all(Object.entries(HUES).map(async ([h, hue]) => {
    const p = await (await b.newContext({ viewport: { width: 408, height: 408 } })).newPage();
    await p.goto(`http://localhost:5220/tools/figures/stage.html?clear&size=300&f=${name}&hue=${hue}`);
    await p.waitForFunction(() => window.all?.length === 1, null, { polling: 100 });
    await p.evaluate(() => tick(50));
    await p.locator("canvas").evaluate((c) => (c.style.margin = "0"));
    await p.screenshot({ path: `/tmp/${name}-${h}.png`, omitBackground: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `/tmp/${name}-${h}.png`, "-c:v", "libwebp", "-quality", "82", `src/mate/figures/models/${name}-${h}.webp`]);
  }));
  await b.close();
})();
