// The ways people take through the page, against the made-up bakery of mock/.
import { byKeys } from "@cell/ui/a11y";
import { devices, expect, test, type Page } from "./walk.ts";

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
    empty: "Noch ist keine App für dich offen.", nodev: hello, noai: "2 Dinge warten auf dich", guest: "Bäckerei Krume hat dir 2 Apps geöffnet",
  };
  for (const [scene, text] of Object.entries(says)) {
    await page.goto(`/?scene=${scene}`);
    await expect(page.getByText(text).first()).toBeVisible();
  }
  // What the company named is called so, and still found by what it is for.
  await page.goto("/?scene=many");
  await line(page).fill("Rezepte");
  await expect(page.getByRole("option", { name: /^Omas Kochbuch\s*Rezepte/ })).toBeVisible();
});

test("finds what is written in an app", async ({ page }) => {
  await page.goto("/?scene=normal");
  await line(page).fill("Ofen 2");
  await page.getByRole("option", { name: /Ofen 2 heizt nicht/ }).click();
  await expect(page).toHaveURL(/mock-app\/bookstack/);
});

test("the line asks every app at once, and says which one did not answer", async ({ page }) => {
  // The apps take a moment, as they do; what is written down shows before them and keeps its place.
  let asked = 0;
  await page.route("**/v0/me/search?**", async (r) => (asked++, await new Promise((done) => setTimeout(done, 400)), await r.continue()));
  await page.goto("/?scene=normal");
  const found = page.getByRole("option"), taken = page.getByRole("option", { selected: true });
  await line(page).pressSequentially("Hartmann", { delay: 30 });
  await expect(found).toHaveText([/^\s*Hartmann/, /^\s*Rahmenvertrag/, /^\s*Hartmann will/, /^\s*Neuen Preis/, /^\s*Rechnung/]);
  await line(page).press("ArrowDown");
  await line(page).press("ArrowDown");
  await expect(taken).toContainText("Hartmann will ab Januar");
  // One of them is written down too and stands there once.
  await expect(found).toHaveText([/^\s*Hartmann/, /^\s*Rahmenvertrag/, /^\s*Hartmann will/, /^\s*Neuen Preis/, /^\s*Mehl bei Mühle Hartmann nachbestellen.*Jeden zweiten Dienstag/, /^\s*Rechnung/]);
  await expect(taken).toContainText("Hartmann will ab Januar");
  expect(asked).toBe(1);
  // Only what lies in one app, and from there right to it.
  await page.getByRole("button", { name: /^Aufgaben ?2$/ }).click();
  await expect(found).toHaveText([/^\s*Neuen Preis/, /^\s*Mehl bei/]);
  await page.getByRole("option", { name: /Mehl bei/ }).click();
  await expect(page).toHaveURL(/mock-app\/vikunja\/mehl-bei/);
  // One that is silent is named: nobody takes that for "nothing there".
  await page.goto("/?scene=many");
  await line(page).fill("Hartmann");
  await expect(page.getByText("Termine antwortet gerade nicht. Was dort liegt, fehlt hier.")).toBeVisible();
  // Without an agent, asking for an app is the last resort: only once every app was asked.
  await page.goto("/?scene=noai");
  await line(page).fill("Hoff");
  await expect(taken).toHaveText(/^\s*Greta HoffSchichtplan/);
  await line(page).fill("Zeppelin");
  await expect(page.getByText("Ich schaue in euren Apps nach")).toBeVisible();
  await expect(found).toHaveCount(0);
  // A question to the AI waits until there is one (E-1870).
  await expect(found).toHaveText([/^Nach einer App für „Zeppelin“ fragen/, /^ZeppelinBeantworte ich, sobald eine KI verbunden ist/]);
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
  await expect(found).toHaveText([/^Nach einer App für „Torten“ fragen/, /^TortenBeantworte ich/, /^Was Bäckerei Krume macht/]);
  await expect(taken).toHaveCount(0);
  await line(page).press("Enter");
  await expect(taken).toHaveText(/^Nach einer App für/);
});

test("asked before there is an AI: it waits, says so, and is answered once one is connected", async ({ page }) => {
  await page.goto("/?scene=noai");
  await line(page).fill("Was steht heute an?");
  // Found or not, a question takes one Enter.
  await expect(page.getByRole("option", { name: /Roggenmischbrot/ })).toBeVisible();
  await line(page).press("Enter");
  await expect(page.getByText("Deine Admins wissen, dass jemand wartet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "KI verbinden" })).toHaveCount(0);
  await page.evaluate(() => fetch("/mock-ai"));
  await expect(page.getByText("Deine Admins wissen, dass jemand wartet.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Kopieren" })).toBeVisible({ timeout: 20_000 });
  // Who runs the cell connects it.
  await page.goto("/?scene=connect");
  await line(page).fill("Was steht heute an?");
  await line(page).press("Enter");
  await expect(page.getByRole("link", { name: "KI verbinden" })).toHaveAttribute("href", /\/ai$/);
  await page.getByRole("button", { name: "Frage zurückziehen" }).click();
  await expect(page.getByText("Angehalten.")).toBeVisible();
});

test("asks for an app and reads who decides and what comes then", async ({ page }) => {
  await page.goto("/?scene=normal");
  await line(page).fill("Kassenbuch");
  await page.getByRole("option", { name: /^Kassenbuch.*noch nicht für dich offen/ }).click();
  await expect(page.getByText("Ist angefragt. Anna Weber oder Jonas Lindner entscheidet darüber.", { exact: true })).toBeVisible();
  await expect(line(page)).toHaveValue("");
  await expect(page.getByText("Nach der Genehmigung steht die App gleich bei deinen Apps")).toBeVisible();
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
  // Two at once are one word: what else is new comes right after it.
  await page.getByRole("button", { name: "2 Dinge eilen" }).click();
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
  // In the last hours of a month it says the hour instead.
  await expect(main.getByRole("button", { name: /^Wie viele Urlaubstage.* Geht (am 1\. \S+|um .+ Uhr) weiter$/ })).toBeVisible();
  await expect(main.getByRole("img", { name: "Ich denke nach" })).toHaveCount(0);
  await page.evaluate(() => fetch("/mock-on"));
  await expect(main).toContainText("Du hast noch zwölf Tage.");
  await expect(main).not.toContainText("aufgebraucht");
  // Who looks after the IT gets the way to solve it, not word that somebody was told.
  await ask("many");
  await expect(main).toContainText("Sobald du es erhöhst, antworte ich dir", { timeout: 15_000 });
  await expect(main.getByRole("link", { name: "In der Console ansehen" })).toHaveAttribute("href", /\/ai$/);
});

test("a provider's model hears what they dictate once, when they are done", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = new AudioContext(), o = c.createOscillator(), to = c.createMediaStreamDestination();
      o.connect(to), o.start(), await c.resume();
      return to.stream;
    };
  });
  const sent: string[] = [];
  await page.route("**/v0/transcriptions*", (r) => {
    const part = new URL(r.request().url()).searchParams.has("part");
    sent.push(part ? "part" : "whole");
    return r.fulfill({ json: part ? { text: "", segments: [], whole: true } : { text: "Was steht heute an?", segments: [] } });
  });
  await page.goto("/?scene=mate");
  await page.getByRole("button", { name: "Sprechen" }).click();
  await expect.poll(() => sent.length, { timeout: 10_000 }).toBe(1);
  await page.waitForTimeout(2500); // two more passes would fit in here
  await page.locator(".mic.on").click();
  await expect(line(page)).toHaveValue("Was steht heute an?");
  expect(sent).toEqual(["part", "whole"]);
});

test("reads an answer aloud with a voice of the device alone, until they ask on", async ({ page }) => {
  await page.addInitScript(() => {
    const said: string[] = [], voice = (name: string, lang: string, localService: boolean) => ({ name, lang, localService, default: false, voiceURI: name });
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => [voice("far", "de-DE", false), voice("english", "en-US", true), voice("near", "de_DE", true)],
      speak: (u: { text: string; voice: { name: string } }) => said.push(`${u.voice.name}: ${u.text}`),
      cancel: () => said.push("quiet"),
    });
    Object.defineProperty(window, "speechSynthesis", { value: synth });
    Object.assign(window, { said, SpeechSynthesisUtterance: class { constructor(public text: string) {} } });
  });
  const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said);
  await page.goto("/?scene=mate");
  await line(page).fill("Was muss ich heute wissen?");
  await line(page).press("Enter");
  await page.getByRole("button", { name: "Vorlesen", exact: true }).click({ timeout: 15_000 });
  expect((await said())[0]).toMatch(/^near: /);
  expect((await said()).join(" ")).not.toMatch(/https?:|\*\*|quiet/);
  await page.getByRole("button", { name: "Vorlesen beenden" }).click();
  expect((await said()).at(-1)).toBe("quiet");
  await page.getByRole("button", { name: "Vorlesen", exact: true }).click();
  await page.getByRole("button", { name: "Entwirf die Antwort an Hartmann" }).click();
  await expect.poll(async () => (await said()).filter((x) => x === "quiet").length).toBe(2);
});

test("talks with their own assistant: a press goes on, stop ends it, and the list has it", async ({ page }) => {
  await page.goto("/?scene=mate");
  const main = page.getByRole("main");
  await line(page).fill("Was muss ich heute wissen?");
  await line(page).press("Enter");
  await expect(page).toHaveURL(/\/ask\/talk-/);
  await expect(main.locator(".tk-q")).toHaveText(/Was muss ich heute wissen\?/); // one bubble, from the first moment
  await expect(main).toContainText("Um 14 Uhr triffst du Familie Brandt.", { timeout: 15_000 });
  await expect(main.locator(".tk-q")).toContainText("Was muss ich heute wissen?");
  await page.getByRole("button", { name: "Entwirf die Antwort an Hartmann" }).click();
  await expect(main).toContainText("Zwei Antworten liegen in deinen Entwürfen", { timeout: 15_000 });
  await page.getByRole("button", { name: "Mach sie kürzer" }).click();
  // Stopped before it read them, their words are in the line again.
  await page.getByRole("button", { name: "Anhalten" }).click();
  await expect(line(page)).toHaveValue("Mach sie kürzer");
  await line(page).press("Enter");
  await expect(main).toContainText("Ich arbeite in Gmail");
  await page.getByRole("button", { name: "Anhalten" }).click();
  await expect(main).toContainText("Angehalten. Schreib einfach weiter");
  // A page loaded again is where it was.
  await page.reload();
  await expect(main).toContainText("Zwei Antworten liegen in deinen Entwürfen");
  await expect(page.getByRole("button", { name: /^Antwort an Familie Brandt/ })).toBeVisible();
});

test("a chart shows where it is spoken of, and with a press it is theirs", async ({ page }) => {
  await page.goto("/?scene=mate");
  await line(page).fill("Wie lief der Umsatz?");
  await line(page).press("Enter");
  const chart = page.getByRole("img", { name: "Umsatz bis April" });
  await expect(chart).toBeVisible({ timeout: 15_000 });
  expect(await chart.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(400);
  // It pushes what comes after it down, and the page goes along.
  await expect(page.getByRole("button", { name: "Als PDF für die Steuerberaterin" })).toBeInViewport();
  const [file] = await Promise.all([page.waitForEvent("download"), chart.click()]);
  expect(file.suggestedFilename()).toBe("Umsatz bis April.png");
});

test("an idea that ends open waits for the rest of it", async ({ page }) => {
  await page.goto("/ask?scene=mate");
  await page.getByRole("option", { name: /^Vergleiche drei Anbieter für/ }).click();
  await expect(line(page)).toHaveValue("Vergleiche drei Anbieter für ");
  await expect(line(page)).toBeFocused();
  await page.keyboard.type("Telefone");
  await line(page).press("Enter");
  await expect(page.getByRole("main").locator(".tk-q")).toHaveText(/Vergleiche drei Anbieter für Telefone/);
});

test("says on the first page what their assistant wrote by itself, and takes the answer there", async ({ page }) => {
  await page.goto("/?scene=mate");
  const main = page.getByRole("main");
  await page.getByRole("button", { name: "Mika: Weber kommt erst um 16 Uhr" }).click();
  await expect(page).toHaveURL(/\/ask\/talk-0self/);
  await expect(main).toContainText("Die Zusage liegt in deinen Entwürfen");
  await expect(main.locator(".tk-q")).toHaveCount(0); // nobody asked
  await line(page).fill("Schick sie ab");
  await line(page).press("Enter");
  await expect(main.locator(".tk-q")).toHaveText(/Schick sie ab/);
  await expect(main).toContainText("Die Zusage liegt in deinen Entwürfen");
});

test("gives files along and gets some back, with sources to look at", async ({ page }) => {
  await page.goto("/?scene=mate");
  const main = page.getByRole("main"), file = (name: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from("a,b") });
  await page.locator("input[type=file]").setInputFiles([file("Preise.csv"), file("Gäste.csv"), { ...file("Film.mp4"), buffer: Buffer.alloc(10 << 20) }]);
  await expect(page.locator(".att li")).toHaveCount(2); // the third is too large, and they read so
  await expect(page.locator(".toast")).toBeVisible();
  await page.getByRole("button", { name: "Gäste.csv weglassen" }).click();
  await line(page).fill("Mach daraus ein Angebot");
  await line(page).press("Enter");
  await expect(page).toHaveURL(/\/ask\/talk-/);
  await expect(page.locator(".att")).toHaveCount(0);
  await expect(main.locator(".tk-q")).toContainText("Preise.csv");
  await expect(main.getByRole("link", { name: "Preise für Kuchen und Torten" })).toHaveAttribute("rel", "noopener noreferrer", { timeout: 15_000 });
  await expect(main.getByRole("link", { name: "torten.example" })).toBeVisible();
  const seen = page.waitForEvent("popup");
  await main.getByRole("button", { name: "Angebot Brandt.pdf", exact: true }).click();
  await (await seen).close();
  const got = page.waitForEvent("download");
  await main.getByRole("button", { name: "Angebot Brandt.pdf herunterladen" }).click();
  expect((await got).suggestedFilename()).toBe("Angebot Brandt.pdf");
  // A file alone is a message too; the agent of the company takes none.
  await page.locator("input[type=file]").setInputFiles(file("Nur.csv"));
  await page.getByRole("button", { name: "Los" }).click();
  await expect(main.locator(".tk-q").last()).toContainText("Nur.csv");
  await page.goto("/?scene=normal");
  await expect(page.getByRole("button", { name: "Datei anhängen" })).toHaveCount(0);
});

test("offers to turn on their own assistant, and says what keeps it", async ({ page }) => {
  // On the first page once, whatever they do with it.
  await page.goto("/?scene=normal");
  const offer = page.getByRole("button", { name: "Dein Assistent ist bereit. Schalte ihn ein." }), hush = page.getByRole("button", { name: "Ausblenden" });
  await expect(async () => {
    if (!(await offer.isVisible())) await hush.click({ timeout: 500 });
    await expect(offer).toBeVisible({ timeout: 1000 });
  }).toPass();
  await hush.click();
  await expect(offer).toBeHidden();
  await page.reload();
  await expect(page.locator("[data-app]").first()).toBeVisible();
  await expect(offer).toBeHidden();
  await page.goto("/ask?scene=normal");
  await expect(page.getByRole("link", { name: /^Schalte deinen Assistenten ein/ })).toBeVisible();
  await page.goto("/ask?scene=mate");
  await expect(line(page)).toHaveAttribute("placeholder", "Frag Mika");
  await expect(page.getByRole("link", { name: /^Verbinde deine Tools/ })).toHaveAttribute("href", "http://assistant.localhost:5220/tools");
  // The console sends somebody here with the first words, and they press send.
  await page.goto("/ask?scene=mate&say=" + encodeURIComponent("Kannst du mit Lexware arbeiten?"));
  await expect(page.locator(".s-lap input[type=text]").first()).toHaveValue("Kannst du mit Lexware arbeiten?");
  await page.goto("/ask?scene=asleep");
  await expect(page.getByRole("link", { name: /^Mika ist abgemeldet/ })).toBeVisible();
  // What they write meanwhile goes to the agent.
  await line(page).fill("Wann arbeite ich nächste Woche?");
  await line(page).press("Enter");
  await expect(page).toHaveURL(/\/ask\/ask-/);
});

test("locks a lost computer with the keyboard", async ({ page }) => {
  await page.goto("/?scene=normal");
  await page.getByRole("button", { name: /umdrehen/i }).click();
  // The platform signs them out before it has answered: what else the page asks then is refused, and they still read what happened.
  await page.route("**/v0/me/devices/*/lost", async (lock) => {
    await page.route("**/v0/me/apps", (r) => r.fulfill({ status: 401, json: { error: "Sign in first", code: "unauthorized" } }));
    const refused = page.waitForResponse("**/v0/me/apps");
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await refused;
    await page.unroute("**/v0/me/apps");
    await page.waitForTimeout(500); // time enough to be on the way to the sign-in
    await lock.continue();
  });
  const latch = page.getByRole("button", { name: "Lenas Laptop sperren" });
  await latch.press("Enter");
  await page.getByRole("button", { name: /Noch einmal/ }).press("Enter");
  await expect(page.getByText("Dein Computer ist zu.")).toBeVisible();
  expect(errors.splice(0).filter((e) => !/401/.test(e))).toEqual([]);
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
  await expect(said).toHaveText(/^Penpot\. Die Anfrage ist genehmigt\./);
  await expect(page.locator(".say input")).toBeFocused();
  // Another language loads the page again.
  await page.goto("/me");
  await page.getByRole("radio", { name: "Deutsch" }).press("ArrowRight");
  await expect(page.getByRole("heading", { name: "Language" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "English" })).toBeFocused();
});

test("adds another company by its address, goes there and takes it off", async ({ page }) => {
  await page.goto("/me?scene=guest");
  const mine = page.locator(".cols section", { has: page.getByRole("heading", { name: "Deine Firmen" }) });
  await mine.getByRole("button", { name: "Firma hinzufügen" }).click();
  const field = mine.getByLabel(/^Die Adresse/);
  await expect(field).toBeFocused();
  await field.fill("Bäckerei");
  await page.keyboard.press("Enter");
  await expect(mine.getByRole("alert")).toContainText("Das sieht nicht nach einer Adresse aus.");
  expect(errors.filter((e) => !/400/.test(e))).toEqual([]);
  errors.length = 0;
  await field.fill("https://start.roesterei-nord.example/me");
  await page.keyboard.press("Enter");
  // The name is that company's own word, so its address stands with it.
  await expect(mine.locator(".rw", { hasText: "Rösterei Nord" })).toContainText("roesterei-nord.example");
  await expect(mine.getByRole("link", { name: /^Wechseln ?: Rösterei Nord/ })).toHaveAttribute("href", "https://start.roesterei-nord.example/");
  await mine.getByRole("button", { name: "Aus der Liste nehmen: Rösterei Nord" }).click();
  await expect(mine.getByRole("link")).toHaveCount(0);
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(mine.getByRole("link")).toHaveCount(1);
});

test("takes along what is kept about them, a guest too", async ({ page }) => {
  for (const [scene, who, about] of [["normal", "lena.kraemer", /unsere Gespräche/], ["guest", "carla.neumann", /was du hier getan hast/]] as const) {
    await page.goto(`/?scene=${scene}`);
    await page.goto("/me");
    const row = page.locator("section.wide", { has: page.getByRole("heading", { name: "Was über dich gespeichert ist" }) });
    await expect(row).toContainText(about);
    const [file] = await Promise.all([page.waitForEvent("download"), row.getByRole("button", { name: "Herunterladen" }).click()]);
    expect(file.suggestedFilename()).toBe(`${who}-data.zip`);
    await expect(row).toContainText(`${who}-data.zip liegt in deinen Downloads.`);
  }
});

test("what does lasting harm asks whether it is still them, and goes on by itself", async ({ page, context }) => {
  await page.goto("/me?scene=normal");
  const row = page.locator("section.wide", { has: page.getByRole("heading", { name: "Was über dich gespeichert ist" }) }), take = row.getByRole("button", { name: "Herunterladen" });
  await take.waitFor();
  await page.evaluate(() => fetch("/mock-old"));
  // Left alone, nothing happens, and the keyboard is where it was.
  const asks = page.getByRole("dialog", { name: "Bitte bestätige kurz, dass du es bist." });
  await take.click();
  await asks.getByRole("button", { name: "Jetzt nicht" }).click();
  await expect(asks).toBeHidden();
  await expect(page.locator(".toast")).toContainText("Es hat sich nichts geändert.");
  await expect(take).toBeFocused();
  // The password is the business of the sign-in, in a window of its own. Closed too early, it can be opened again.
  await take.click();
  const opens = (name: string) => Promise.all([context.waitForEvent("page"), asks.getByRole("button", { name }).click()]).then(([small]) => small);
  await (await opens("Erneut anmelden")).close();
  const small = await opens("Erneut anmelden"), file = page.waitForEvent("download");
  await expect(asks).toContainText("Melde dich im kleinen Fenster an.");
  await small.getByRole("link", { name: "Anmelden" }).click();
  expect((await file).suggestedFilename()).toBe("lena.kraemer-data.zip");
  await expect(asks).toBeHidden();
  await expect.poll(() => small.isClosed()).toBe(true);
  errors.length = 0; // a refused call is one for the browser
});

test("an app sends them here to confirm that it is them", async ({ page }) => {
  await page.goto("/again?scene=normal");
  await page.getByRole("link", { name: "Anmelden" }).click();
  await page.getByRole("heading", { name: "Danke, du bist es." }).waitFor();
  await expect(page).toHaveURL(/\/again/);
  await page.getByRole("link", { name: "Zu meinen Apps" }).click();
  await page.locator(".lt.done").waitFor();
});

test("a closed account ends the page and says who opens it again, instead of a sign-in that refuses them", async ({ page }) => {
  const close = async (as = "") => {
    await page.evaluate((q) => fetch(`/mock-close${q}`), as);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  };
  for (const [scene, as, title, why] of [
    ["normal", "", "Dein Konto hier ist geschlossen.", "Ist das ein Irrtum? Anna Weber oder Jonas Lindner kann dein Konto wieder öffnen."],
    ["normal", "?as=locked", "Dein Konto ist gerade gesperrt.", "Anna Weber oder Jonas Lindner kann die Sperre aufheben."],
    ["guest", "", "Deine Zeit als Gast ist vorbei.", "Anna Weber hat dich eingeladen und kann dir wieder Zugriff geben."],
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

// A phone as far as the page can tell. What the browser's maker carries is not there in a test, so its
// address is made up; the worker that shows the messages is the real one.
const { defaultBrowserType: _, ...pixel } = devices["Pixel 7"];
const address = (at = "https://push.example/1") => {
  type Sub = { endpoint: string; options: object; toJSON(): object; unsubscribe(): Promise<boolean> };
  const kept = () => JSON.parse(localStorage.getItem("test.push") ?? "null") as { endpoint: string; key: number[] } | null;
  const sub = (): Sub | null => {
    const k = kept();
    return k && { endpoint: k.endpoint, options: { applicationServerKey: new Uint8Array(k.key).buffer }, toJSON: () => ({ endpoint: k.endpoint, keys: { p256dh: "p", auth: "a" } }), unsubscribe: async () => (localStorage.removeItem("test.push"), true) };
  };
  Object.assign(PushManager.prototype, {
    getSubscription: async () => sub(),
    subscribe: async (o: { applicationServerKey: Uint8Array }) => (localStorage.setItem("test.push", JSON.stringify({ endpoint: at, key: [...o.applicationServerKey] })), sub()),
  });
};
test.describe("on a phone", () => {
  test.use({ ...pixel, viewport: { width: 390, height: 844 }, permissions: ["notifications"] });
  test.beforeEach(({ context }) => context.addInitScript(address));
  const sent = (page: Page) => {
    const l: string[] = [];
    page.on("request", (r) => r.method() !== "GET" && /me\/(notices|preferences)/.test(r.url()) && l.push(`${r.method()} ${new URL(r.url()).pathname.slice(4)}`.replace(/\d{5,}/, "*")));
    return l;
  };

  test("one press connects it, a message comes at once, and a tap on one leads to what waits", async ({ page, context }) => {
    const calls = sent(page);
    // It offers itself where nothing else is new, and the address is the one the code at the computer leads to.
    await page.goto("/?scene=normal");
    await page.getByRole("button", { name: "Soll ich mich melden, wenn etwas wartet?" }).click();
    await expect(page).toHaveURL("/phone");
    await expect(page.getByText("An Arbeitstagen sage ich dir um 7 Uhr, was auf dich wartet.")).toBeVisible();
    await page.getByRole("button", { name: "Ja, auf diesem Handy" }).click();
    await expect(page.getByRole("heading", { name: "Abgemacht." })).toBeVisible();
    expect(calls).toEqual(["POST me/notices", "POST me/notices/*/try"]);
    // What the platform sends is shown, with the count on the icon.
    const cdp = await context.newCDPSession(page), id = new Promise<string>((r) => cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => e.registrations[0] && r(e.registrations[0].registrationId)));
    await cdp.send("ServiceWorker.enable");
    const notification = { title: "3 Dinge warten auf dich", body: "Familie Brandt will heute wissen, ob 80 Törtchen klappen", lang: "de", tag: "waiting", navigate: "http://localhost:5220/waiting", app_badge: "3" };
    // A browser that is asked what it shows while a message comes up forgets that message, so the worker says when it stands.
    const worker = context.serviceWorkers()[0]!;
    await worker.evaluate(() => {
      const w = globalThis as unknown as { registration: ServiceWorkerRegistration; stands: Promise<void> }, show = w.registration.showNotification.bind(w.registration);
      w.stands = new Promise((r) => (w.registration.showNotification = (...what) => show(...what).then(r)));
    });
    await cdp.send("ServiceWorker.deliverPushMessage", { origin: "http://localhost:5220", registrationId: await id, data: JSON.stringify({ web_push: 8030, notification }) });
    await worker.evaluate(() => (globalThis as unknown as { stands: Promise<void> }).stands);
    const shows = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => `${n.title}: ${n.body}`));
    await expect.poll(shows).toEqual([`${notification.title}: ${notification.body}`]);
    // A tap goes on in the page that is open, and what was read there no longer stands in the phone's list.
    await worker.evaluate(async () => {
      const w = globalThis as unknown as { registration: ServiceWorkerRegistration; dispatchEvent(e: Event): void; NotificationEvent: new (t: string, o: object) => Event };
      w.dispatchEvent(new w.NotificationEvent("notificationclick", { notification: (await w.registration.getNotifications())[0] }));
    });
    await expect(page).toHaveURL("/waiting");
    await expect(page.getByRole("heading", { name: "Das wartet auf dich" })).toBeVisible();
    await expect.poll(shows).toEqual([]);
    await expect(page.getByText("Soll ich dir Bescheid geben")).toHaveCount(0);
    // On their own page it can be tried and taken away; with the last one gone, the word comes by mail.
    await page.goto("/me");
    await expect(page.getByText("um 7 Uhr, auf Android.")).toBeVisible();
    await page.getByRole("button", { name: "Entfernen: Android" }).click();
    await expect(page.getByText("um 7 Uhr, als Mail an lena@krume.example.")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("test.push"))).toBeNull();
  });

  test("a device goes quiet when it was taken away elsewhere, when somebody else signs in and before one signs out", async ({ page }) => {
    const push = () => page.evaluate(() => localStorage.getItem("test.push")), connect = async () => {
      await page.goto("/phone");
      await page.getByRole("button", { name: "Ja, auf diesem Handy" }).click();
      await expect(page.getByRole("heading", { name: "Abgemacht." })).toBeVisible();
    };
    await page.goto("/?scene=normal");
    await connect();
    // Taken away on another device.
    await page.evaluate(async () => { const l = (await (await fetch("/v0/me/notices")).json()) as { browsers: { id: string }[] }; await fetch(`/v0/me/notices/${l.browsers[0]!.id}`, { method: "DELETE" }); });
    await page.goto("/");
    await expect.poll(push).toBeNull();
    // Somebody else is at it now.
    await connect();
    await page.evaluate(() => localStorage.setItem("start.notices", JSON.stringify({ ...JSON.parse(localStorage.getItem("start.notices")!), who: "somebody.else" })));
    await page.goto("/");
    await expect.poll(push).toBeNull();
    // Signed out: nobody reads here any more what waits for them.
    const calls = sent(page);
    await connect();
    await page.goto("/me");
    await page.getByRole("button", { name: "Abmelden", exact: true }).click();
    await expect(page.getByText("Hier meldest du dich an.")).toBeVisible();
    expect(await push()).toBeNull();
    expect(calls.at(-1)).toBe("DELETE me/notices/*");
  });

  test("the browser gave it another address: it is connected again without a word", async ({ page }) => {
    await page.goto("/phone?scene=normal");
    await page.getByRole("button", { name: "Ja, auf diesem Handy" }).click();
    await expect(page.getByRole("heading", { name: "Abgemacht." })).toBeVisible();
    await page.evaluate(() => localStorage.removeItem("test.push"));
    const calls = sent(page);
    await page.goto("/");
    await expect.poll(() => calls).toEqual(["POST me/notices"]);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("test.push"))).not.toBeNull();
  });

  test("a no is a no, and says how it becomes a yes", async ({ page, context }) => {
    await context.clearPermissions();
    await page.goto("/phone?scene=normal");
    await page.getByRole("button", { name: "Ja, auf diesem Handy" }).click();
    await expect(page.getByRole("heading", { name: "Dein Gerät hält mich noch zurück." })).toBeVisible();
    await expect(page.getByText("Bis dahin schreibe ich dir morgens eine Mail.")).toBeVisible();
    await context.grantPermissions(["notifications"]);
    await page.getByRole("button", { name: "Ist erlaubt" }).click();
    await expect(page.getByRole("heading", { name: "Abgemacht." })).toBeVisible();
  });

  test.describe("an iPhone", () => {
    test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1" });
    test("puts the page on the home screen first, and asks when it is opened there", async ({ page, context }) => {
      // Safari lets a page tell anything only from there.
      await page.addInitScript(() => delete (window as { PushManager?: unknown }).PushManager);
      await page.goto("/phone?scene=normal");
      await expect(page.getByRole("listitem")).toContainText(["Tippe auf „Teilen“", "Wähle „Zum Home-Bildschirm“", "Öffne die Seite von dort"]);
      const app = await context.newPage();
      await app.addInitScript(() => Object.assign(navigator, { standalone: true })); // as Safari says it there
      await app.goto("/");
      await expect(app.getByRole("button", { name: "Ja, auf diesem Handy" })).toBeVisible();
      await app.getByRole("button", { name: "Jetzt nicht" }).click();
      await app.goto("/");
      await expect(app.locator(".lt.done")).toBeVisible();
      await expect(app).toHaveURL("/");
    });
  });
});

test("at a computer the code leads the phone there, and this browser can tell too", async ({ page, context }) => {
  await context.grantPermissions(["notifications"]);
  await context.addInitScript(address);
  await page.goto("/me?scene=many");
  await expect(page.getByText("auf Pixel 9. Was nicht warten kann, sofort.")).toBeVisible();
  await page.getByRole("button", { name: /^Einschalten/ }).click();
  await expect(page.getByText(/auf Pixel 9 und .*Chrome\./)).toBeVisible();
  // None in the morning: what cannot wait still comes.
  await page.getByRole("radio", { name: "Ich sehe selbst nach" }).click();
  await expect(page.getByText("Morgens schreibe ich dir nichts. Was nicht warten kann, kommt trotzdem sofort.")).toBeVisible();
  await page.getByRole("button", { name: "Code zeigen" }).click();
  await expect(page).toHaveURL("/phone");
  await expect(page.getByRole("img", { name: "QR-Code zu dieser Seite" })).toBeVisible();
});

for (const phone of [false, true])
  test.describe(phone ? "with a phone in the hand" : "at the desk", () => {
    if (phone) test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    test("they take over the assistant's screen where it needs them, and it goes on after them", async ({ page }) => {
      await page.goto("/?scene=mate");
      const line = page.locator(".say input").first();
      await line.fill("Such uns für Freitag einen Tisch für vier");
      await line.press("Enter");
      await page.getByRole("link", { name: "Bildschirm übernehmen" }).click({ timeout: 15_000 });
      const screen = page.getByRole("dialog", { name: "Bildschirm von Mika" }), picture = screen.locator("canvas");
      await expect(picture).toBeVisible();
      await expect(page).toHaveURL("/screen");
      await screen.getByRole("button", { name: "Übernehmen" }).click();
      await expect(screen.getByText("Mika wartet und sieht nicht, was du eingibst.")).toBeVisible();
      // It takes the shape of their own screen, so nothing is read in small.
      const wide = () => picture.evaluate((c: HTMLCanvasElement) => c.width);
      if (phone) await expect.poll(wide).toBe(500);
      else await expect.poll(wide).not.toBe(1440);
      const place = (await screen.locator(".stage").boundingBox())!;
      await expect.poll(async () => Math.round(place.width - (await picture.boundingBox())!.width)).toBeLessThan(4);
      // What they type arrives over there.
      const seen = () => picture.evaluate((c: HTMLCanvasElement) => c.toDataURL()), before = await seen();
      await page.keyboard.type("geheim");
      await expect.poll(seen).not.toBe(before);
      await screen.getByRole("button", { name: "Fertig" }).click();
      await expect(page).toHaveURL(/\/ask\//);
      await expect(page.getByRole("main").getByText("Ich bin fertig, mach weiter.").first()).toBeVisible();
      await expect(page.getByRole("main").getByText("Der Tisch ist reserviert").first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("main").getByText("Ich bin fertig, mach weiter.")).toHaveCount(1);
      // From the link in a mail it is the first page they see, and it goes on all the same.
      await page.goto("/screen?scene=mate");
      await screen.getByRole("button", { name: "Übernehmen" }).click({ timeout: 15_000 });
      await screen.getByRole("button", { name: "Fertig" }).click();
      await expect(page).toHaveURL(/\/ask\//);
      await expect(page.getByRole("main").getByText("Ich bin fertig, mach weiter.").first()).toBeVisible();
    });
    test("closing the screen they took over lets it go on too", async ({ page }) => {
      await page.goto("/?scene=mate");
      const line = page.locator(".say input").first();
      await line.fill("Such uns für Freitag einen Tisch für vier");
      await line.press("Enter");
      await page.getByRole("link", { name: "Bildschirm übernehmen" }).click({ timeout: 15_000 });
      const screen = page.getByRole("dialog", { name: "Bildschirm von Mika" });
      await screen.getByRole("button", { name: "Übernehmen" }).click({ timeout: 15_000 });
      await expect(screen.getByRole("button", { name: "Fertig" })).toBeVisible();
      await screen.getByRole("button", { name: "Schließen" }).click();
      await expect(page).toHaveURL(/\/ask\//);
      await expect(page.getByRole("main").getByText("Ich bin fertig, mach weiter.")).toHaveCount(1);
      await expect(page.getByRole("main").getByText("Der Tisch ist reserviert").first()).toBeVisible({ timeout: 15_000 });
    });
  });
