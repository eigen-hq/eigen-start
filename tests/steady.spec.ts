// The page stands still while answers arrive (E-1360 in eigen-platform): what
// comes later has its place already, or comes together. Each answer takes its own time here.
import { expect, test } from "@playwright/test";

/** What a line of text more or less may move, in px. */
const LEAST = 8;

for (const [name, viewport] of [["desk", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]] as const)
  for (const path of ["/", "/inbox", "/me"])
    test(`${path} stands still on a ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      let n = 0, open = 0;
      await page.route(/\/v0\/(?!events)/, async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        open++;
        await new Promise((r) => setTimeout(r, 100 + ((n++ * 270) % 900)));
        await route.continue().catch(() => undefined);
        open--;
      });
      await page.addInitScript((least) => {
        const moved: string[] = ((window as unknown as { moved: string[] }).moved = []);
        type Shift = PerformanceEntry & { sources: { node: Node | null; previousRect: DOMRect; currentRect: DOMRect }[] };
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as Shift[])
            for (const { node, previousRect: a, currentRect: b } of e.sources)
              if (a.height && b.height && Math.abs(b.top - a.top) > least) moved.push(`"${(node?.textContent ?? "").trim().slice(0, 40)}" from ${Math.round(a.top)} to ${Math.round(b.top)}`);
        }).observe({ type: "layout-shift", buffered: true });
      }, LEAST);
      await page.goto(path);
      await page.locator("h1:visible").first().waitFor();
      await expect.poll(() => open, { timeout: 15_000 }).toBe(0);
      await page.waitForTimeout(1200); // the last answer is drawn
      expect(await page.evaluate(() => (window as unknown as { moved: string[] }).moved)).toEqual([]);
    });
