// The ways people take through the page, against the made-up bakery of mock/.
import { expect, test, type Page } from "@playwright/test";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const line = (page: Page) => page.getByRole("combobox").or(page.locator(".say input")).first();

test("every day of the bakery shows its first page", async ({ page }) => {
  const hello = /^(Hallo|Guten Morgen|Guten Abend), Lena\.$/; // whatever the hour
  const says: Record<string, string | RegExp> = {
    normal: hello, first: "Willkommen bei Bäckerei Krume.", many: "Alle 24", two: "Bitte neu starten", broken: "Dateien ist gerade gestört.",
    empty: "Noch ist keine App für dich offen.", nodev: hello, noai: "Formbricks ist angefragt.", guest: "Bäckerei Krume hat dir 2 Apps geöffnet",
  };
  for (const [scene, text] of Object.entries(says)) {
    await page.goto(`/?scene=${scene}`);
    await expect(page.getByText(text).first()).toBeVisible();
  }
});

test("finds what is written in an app", async ({ page }) => {
  await page.goto("/?scene=normal");
  await line(page).fill("Ofen 2");
  await page.getByRole("option", { name: /Ofen 2 heizt nicht/ }).click();
  await expect(page).toHaveURL(/mock-app\/bookstack/);
});

test("asks, gets an answer, says yes to a proposal", async ({ page }) => {
  await page.goto("/?scene=normal");
  await line(page).fill("Lösche alte Aufgaben");
  await line(page).press("Enter");
  await expect(page).toHaveURL(/\/ask\/ask-/);
  await page.getByRole("button", { name: "Ja, mach das" }).click({ timeout: 15_000 });
  await expect(page.getByText("Erledigt. Die 14 alten Aufgaben sind weg")).toBeVisible();
  // A page loaded again is where it was.
  await page.reload();
  await expect(page.getByText("Erledigt. Die 14 alten Aufgaben sind weg")).toBeVisible();
});

test("locks a lost computer with the keyboard, moments after the sign-in", async ({ page }) => {
  await page.goto("/?scene=normal");
  await page.evaluate(() => sessionStorage.setItem("start.tokens", JSON.stringify({ ...JSON.parse(sessionStorage.getItem("start.tokens")!), obtained: Date.now() })));
  await page.getByRole("button", { name: /umdrehen/i }).click();
  const latch = page.getByRole("button", { name: "Lenas Laptop sperren" });
  await latch.press("Enter");
  await page.getByRole("button", { name: /Noch einmal/ }).press("Enter");
  await expect(page.getByText("Dein Computer ist zu.")).toBeVisible();
  await expect(page.getByText("Du bist jetzt überall abgemeldet")).toBeVisible();
  // The way back in leads through the sign-in, though the token is new and the API would still take it.
  await page.getByRole("button", { name: "Neu anmelden" }).click();
  await expect(page).toHaveURL(/\/mock-login\?/);
  await page.getByRole("link", { name: "Anmelden" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("Gesperrt").first()).toBeVisible();
});

test("a guest sees their apps and nothing else", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (r) => r.url().includes("/v0/") && calls.push(new URL(r.url()).pathname));
  await page.goto("/?scene=guest");
  await expect(page.getByText("Aufgaben")).toBeVisible();
  await expect(line(page)).toHaveCount(0);
  expect([...new Set(calls)].sort()).toEqual(["/v0/me/apps", "/v0/whoami"]);
});

test("goes without a pull, without sight and with the keyboard alone", async ({ page }) => {
  await page.goto("/?scene=normal");
  const said = page.locator("[role=status].vh");
  // Every page has a name, said when it turns.
  await page.getByRole("button", { name: /umdrehen/i }).press("Enter");
  await expect(page).toHaveTitle(/^Lenas Laptop \|/);
  await expect(said).toHaveText("Lenas Laptop");
  // Two taps do what sliding does; a double tap is one.
  const latch = page.locator(".latch button");
  await latch.dblclick();
  await expect(said).toHaveText("Noch einmal, dann ist er gesperrt");
  await page.waitForTimeout(700);
  await latch.click();
  await expect(page.getByText("Du bist jetzt überall abgemeldet")).toBeVisible();
  // One of several is one stop for Tab, and the arrows choose.
  await page.goto("/?scene=normal");
  await page.getByRole("button", { name: "Du und deine Einstellungen" }).press("Enter");
  await page.getByRole("radio", { name: "Normal" }).press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Ausführlich" })).toBeFocused();
  await expect(page.getByRole("radio", { name: "Ausführlich" })).toBeChecked();
  // The menu gives the keyboard back to the app it was about.
  await page.keyboard.press("Escape");
  const app = page.getByRole("button", { name: /^Penpot/ });
  await app.press("Enter");
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(app).toBeFocused();
});
