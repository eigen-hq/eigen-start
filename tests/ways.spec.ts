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
    empty: "Noch ist keine App für dich offen.", nodev: hello, noai: "Eine Sache wartet auf dich", guest: "Bäckerei Krume hat dir 2 Apps geöffnet",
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

test("what waits in every app is answered in one list, and can be taken back", async ({ page }) => {
  const sent: string[] = [], row = (what: string) => page.getByRole("listitem").filter({ hasText: what }), cakes = row("80 Törtchen"), rule = row("Hygieneregel"), swap = row("tauschen");
  page.on("request", (r) => r.url().includes("/tools/") && sent.push(new URL(r.url()).pathname));
  await page.goto("/?scene=normal");
  // The app says how much waits in it, and so does the tab.
  await expect(page.locator('.home [data-app="vikunja"]')).toHaveAccessibleName(/^Aufgaben.*Eine Sache wartet auf dich/);
  await expect(page).toHaveTitle(/^\(3\) /);
  await page.getByRole("button", { name: "3 Dinge warten auf dich" }).click();
  await expect(page).toHaveURL("/waiting");
  // An answer goes out after a moment. Until then it can be taken back, and the keyboard is where it was.
  await cakes.getByRole("button", { name: /^Zusagen/ }).press("Enter");
  await expect(cakes.getByRole("group", { name: "Mach ich: Zusagen" })).toBeFocused();
  await cakes.getByRole("button", { name: /^Doch nicht/ }).press("Enter");
  await expect(cakes.getByRole("button", { name: /^Zusagen/ })).toBeFocused();
  // It goes out at once when the page is left. What the app refuses says why, and where it goes on.
  await rule.getByRole("button", { name: /^Gelesen/ }).click();
  await cakes.getByRole("button", { name: /^Zusagen/ }).click();
  expect(sent).toEqual([]);
  await page.evaluate(() => (Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }), document.dispatchEvent(new Event("visibilitychange"))));
  await expect(cakes).toContainText("Erledigt");
  await expect(rule.getByRole("alert")).toContainText("Dafür fehlt noch deine Unterschrift.");
  await expect(rule.getByRole("link", { name: /^In Wiki ansehen/ })).toHaveAttribute("href", /mock-app\/bookstack/);
  expect(sent.sort()).toEqual(["/v0/apps/bookstack/tools/accept", "/v0/apps/vikunja/tools/accept"]);
  // Put off until tomorrow, and brought back.
  await swap.getByRole("button", { name: /^Morgen wieder zeigen/ }).click();
  await expect(swap).toContainText("Kommt morgen um 8 Uhr wieder.");
  await expect(page).toHaveTitle(/^\(1\) /);
  const again = swap.getByRole("button", { name: /^Jetzt zeigen/ });
  await expect(again).toBeVisible({ timeout: 10_000 });
  await again.click();
  await expect(swap.getByRole("button", { name: /^Tauschen/ })).toBeVisible();
});

test("what cannot wait is said, and what is decided elsewhere leads there", async ({ page }) => {
  await page.goto("/?scene=many");
  await page.getByRole("button", { name: /^Das eilt: Familie Brandt/ }).click();
  await expect(page).toHaveURL("/waiting");
  await expect(page.locator(".wt").first()).toContainText("Eilt");
  await expect(page.getByText("Termine antwortet gerade nicht.")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Ansehen ?: Odoo auf Version 19/ })).toHaveAttribute("href", /\/changes\/update-odoo$/);
  await page.getByRole("button", { name: /^Frag mich dazu: Die Rechnung/ }).click();
  await expect(line(page)).toHaveValue(/^Zu „Die Rechnung an das Café Anton/);
  // A guest answers the same way, and then nothing is left.
  await page.goto("/?scene=guest");
  await page.getByRole("button", { name: "Eine Sache wartet auf dich" }).click();
  await page.getByRole("button", { name: /^Ja, vollständig/ }).click();
  await expect(page.getByRole("heading", { name: "Alles erledigt." })).toBeVisible({ timeout: 15_000 });
});

test("a sign-in that ended leads to the login and back to what was typed", async ({ page }) => {
  await page.goto("/?scene=normal");
  await page.locator(".lt.done").waitFor();
  await page.route(/\/v0\/(?!login)/, (r) => r.fulfill({ status: 401, json: { error: "Your sign-in ran out", code: "signed-out" } }));
  await line(page).fill("Wie viele Torten sind für Samstag bestellt?");
  await line(page).press("Enter");
  await expect(page).toHaveURL(/\/mock-login\?/);
  await page.unrouteAll();
  await page.getByRole("link", { name: "Anmelden" }).click();
  await expect(line(page)).toHaveValue("Wie viele Torten sind für Samstag bestellt?");
  expect(errors.filter((e) => !/401/.test(e))).toEqual([]);
  errors.length = 0;
});

test("a sign-in that is away for a moment says so, and the way in goes on by itself", async ({ page }) => {
  await page.route("**/v0/**", (r) => r.fulfill(/login/.test(r.request().url()) ? { status: 503, json: { error: "The sign-in is away for a moment", code: "sign-in-away" } } : { status: 401, json: { error: "Your sign-in ran out", code: "signed-out" } }));
  await page.goto("/?scene=normal");
  const said = page.getByRole("alert").filter({ hasText: "Die Anmeldung ist gerade kurz weg." });
  await expect(said).toContainText("Dann geht es hier von selbst weiter");
  // Tried again meanwhile, and it does not flicker.
  await said.evaluate((e) => (e.dataset.same = "yes"));
  await page.waitForRequest("**/v0/login");
  await page.waitForTimeout(300);
  await expect(said).toHaveAttribute("data-same", "yes");
  await page.unrouteAll();
  await page.locator(".lt.done").waitFor({ timeout: 12_000 });
  expect(errors.filter((e) => !/401|503/.test(e))).toEqual([]);
  errors.length = 0;
});

test("asks, gets an answer, says yes to a proposal", async ({ page }) => {
  await page.goto("/?scene=normal");
  await line(page).fill("Lösche alte Aufgaben");
  await line(page).press("Enter");
  await expect(page).toHaveURL(/\/ask\/ask-/);
  await page.getByRole("button", { name: "Ja, mach das" }).click({ timeout: 15_000 });
  await expect(page.getByText("Erledigt. Die 14 alten Aufgaben sind weg").first()).toBeVisible();
  // A page loaded again is where it was.
  await page.reload();
  await expect(page.getByText("Erledigt. Die 14 alten Aufgaben sind weg").first()).toBeVisible();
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
  expect([...new Set(calls)].sort()).toEqual(["/v0/inbox", "/v0/me/apps", "/v0/whoami"]);
});

test("goes without a pull, without sight and with the keyboard alone", async ({ page }) => {
  await page.goto("/?scene=normal");
  const said = page.locator("[role=status].vh");
  // Whoever listens is greeted too.
  await expect(said).toHaveText(/, Lena\. /);
  // Every page has a name, said when it turns.
  await page.getByRole("button", { name: /umdrehen/i }).press("Enter");
  await expect(page).toHaveTitle(/^\(3\) Lenas Laptop \|/);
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

test("a closed account ends the page and says who opens it again, instead of a sign-in that refuses them", async ({ page }) => {
  const close = async (as = "") => {
    await page.evaluate((q) => fetch(`/mock-close${q}`), as);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  };
  for (const [scene, as, title, why] of [
    ["normal", "", "Dein Konto hier ist geschlossen.", "Ist das ein Irrtum? Anna Weber oder Jonas Lindner kann dein Konto wieder öffnen."],
    ["normal", "?as=locked", "Dein Konto ist gerade gesperrt.", "Anna Weber oder Jonas Lindner kann die Sperre aufheben."],
    ["guest", "", "Deine Zeit als Gast ist vorbei.", "Anna Weber hat dich eingeladen und kann dich wieder hereinlassen."],
  ] as const) {
    await page.goto(`/?scene=${scene}`);
    await page.locator(".lt.done").waitFor();
    await close(as);
    await expect(page.getByRole("alert")).toContainText(title);
    await expect(page.getByRole("alert")).toContainText(why);
    // Nothing of theirs is left on the screen, and a page loaded again says the same.
    await expect(page.locator("[data-app]")).toHaveCount(0);
    await page.goto("/"); // without the scene, which would start the day anew
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  }
  // The refused calls are what this is about; nothing else went wrong.
  expect(errors.filter((e) => !/401/.test(e))).toEqual([]);
  errors.length = 0;
});
