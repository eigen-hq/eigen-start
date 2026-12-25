// The ways people take through the page, against the made-up bakery of mock/.
import { byKeys } from "@cell/ui/a11y";
import { expect, test, type Page } from "@playwright/test";

// KEYS=1 goes the same ways without a mouse, and fails where one who only listens would be stuck.
test.beforeAll(async ({ browser }) => void (process.env.KEYS && (await byKeys(browser))));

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
    normal: hello, first: "Willkommen bei Bäckerei Krume.", many: "Alle 24", two: "Bitte neu starten", broken: "Dateien ist gerade gestört.", update: "Passwörter wird gerade aktualisiert. Alles andere läuft.",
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

test("what helps comes first, and Enter never takes a guess", async ({ page }) => {
  const found = page.getByRole("option"), taken = page.getByRole("option", { selected: true });
  // An app is found by the platform's word for it in the person's language, and by its name.
  await page.goto("/?scene=normal");
  for (const q of ["passw", "vaultw"]) {
    await line(page).fill(q);
    await expect(taken).toContainText("PasswörterVaultwarden");
  }
  // Then what I can do about it, then what is written about it, a guess at the end, and who wrote it by name.
  await line(page).fill("Krume Flyer");
  await expect(taken).toHaveText(/^Krume Flyer/);
  await expect(found.last()).toContainText(/Was Bäckerei Krume machtVon Anna Weber/);
  // Without an agent: what is called like that, then asking for an app, then what only mentions it.
  await page.goto("/?scene=noai");
  await line(page).fill("Urlaub");
  await expect(taken).toContainText("Urlaub beantragen");
  await line(page).fill("Torten");
  await expect(found).toHaveText([/^Nach einer App für „Torten“ fragen/, /^Was Bäckerei Krume macht/]);
  await expect(taken).toHaveCount(0);
  await line(page).press("Enter");
  await expect(taken).toHaveText(/^Nach einer App für/);
});

test("asks for an app and reads who decides and what comes then", async ({ page }) => {
  await page.goto("/?scene=normal");
  await line(page).fill("Kassenbuch");
  await page.getByRole("option", { name: /^Kassenbuch.*noch nicht für dich offen/ }).click();
  await expect(page.getByText("Ist angefragt. Anna Weber oder Jonas Lindner entscheidet darüber.")).toBeVisible();
  await expect(line(page)).toHaveValue("");
  await expect(page.getByText("Bei einem Ja steht die App gleich bei deinen Apps")).toBeVisible();
  // The yes arrives by itself.
  await page.evaluate(() => fetch("/mock-open"));
  await expect(page.getByText("Kassenbuch ist da").first()).toBeVisible();
  await expect(page.getByText("entscheidet darüber")).toHaveCount(0);
  // Once they have been in it, that it is there is no news.
  await page.getByRole("button", { name: /Zur ersten Seite$/ }).click();
  await page.locator('[data-app="actual"]').first().click();
  await expect(page).toHaveURL(/mock-app\/actual/);
  await page.goto("/");
  await expect(page.locator('[data-app="actual"]').first()).toBeVisible();
  await expect(page.getByText("Kassenbuch ist da")).toHaveCount(0);
});

test("an app opened to them arrives by itself, though not while nobody looks", async ({ page }) => {
  const look = (state: "visible" | "hidden") => page.evaluate((v) => (Object.defineProperty(document, "visibilityState", { value: v, configurable: true }), document.dispatchEvent(new Event("visibilitychange"))), state);
  await page.goto("/?scene=normal");
  await expect(page.getByText("Hallo, Lena.").or(page.getByText(/^Guten (Morgen|Abend), Lena\.$/)).first()).toBeVisible();
  await look("hidden");
  let reads = 0;
  page.on("request", (r) => r.url().includes("/v0/me/") && reads++);
  await page.evaluate(() => fetch("/mock-open"));
  await page.waitForTimeout(2500);
  expect(reads).toBe(0);
  await look("visible");
  const hint = page.getByRole("button", { name: "Neu für dich: Kassenbuch." });
  await expect(hint).toBeVisible();
  await expect(page.locator('[data-app="actual"]').first()).toBeVisible();
  await hint.click();
  await expect(page).toHaveURL(/mock-app\/actual/);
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

test("says what an answer waits for, and goes on by itself", async ({ page }) => {
  const ask = async (scene: string) => {
    await page.goto(`/?scene=${scene}`);
    await line(page).fill("Wie viele Urlaubstage habe ich noch?");
    await line(page).press("Enter");
  };
  const main = page.getByRole("main");
  await ask("normal");
  await expect(main).toContainText("Das KI-Budget für diesen Monat ist aufgebraucht. Ich habe Anna Weber und Jonas Lindner Bescheid gesagt.", { timeout: 15_000 });
  await expect(main.getByRole("button", { name: /^Wie viele Urlaubstage.* Geht am 1\. \S+ weiter$/ })).toBeVisible();
  await expect(main.getByRole("img", { name: "Ich denke nach" })).toHaveCount(0);
  await page.evaluate(() => fetch("/mock-on"));
  await expect(main).toContainText("Du hast noch zwölf Tage.");
  await expect(main).not.toContainText("aufgebraucht");
  // Who looks after the IT gets the way to solve it, not word that somebody was told.
  await ask("many");
  await expect(main).toContainText("Sobald du es erhöhst, antworte ich dir", { timeout: 15_000 });
  await expect(main.getByRole("link", { name: "In der Console ansehen" })).toHaveAttribute("href", /\/ai$/);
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
  // Whoever listens is greeted too.
  await expect(said).toHaveText(/, Lena\. /);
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
  // What it offers goes on in the line.
  await page.locator('[data-app="vikunja"]').first().press("Shift+F10");
  await page.getByRole("menuitem", { name: "Hier stimmt etwas nicht" }).press("Enter");
  await expect(page.locator(".say input")).toBeFocused();
  await expect(page.locator(".say input")).toHaveValue(/Aufgaben/);
});

test("says what became of it, and the keyboard stays there", async ({ page }) => {
  await page.goto("/?scene=normal");
  await page.goto("/ask");
  const said = page.locator("body > [role=status]");
  // A routine ends and comes back, in the same line.
  await page.getByRole("button", { name: /^Jeden Sonntag.* beenden$/ }).press("Enter");
  const there = page.locator(":focus");
  await expect(there).toHaveAccessibleName(/^Jeden Sonntag.* Beendet/);
  await page.getByRole("button", { name: "Rückgängig" }).press("Enter");
  await expect(there).toHaveAccessibleName(/^Jeden Sonntag.* Uhr/);
  // A request that opens says what it is about and where it stands.
  await page.getByRole("button", { name: /^Penpot anfragen/ }).press("Enter");
  await expect(said).toHaveText(/^Penpot\. Es gibt ein Ja\./);
  await expect(page.locator(".say input")).toBeFocused();
  // Another language loads the page again.
  await page.goto("/me");
  await page.getByRole("radio", { name: "Deutsch" }).press("ArrowRight");
  await expect(page.getByRole("heading", { name: "Language" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "English" })).toBeFocused();
});
