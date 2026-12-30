// Everybody can use the page: every place, in the situations of the bakery
// that show something of their own there, is held against WCAG 2.2 AA by the
// audit all our interfaces share, at a desk and on a phone.
import { expect, test, devices, type Page } from "./walk.ts";
import { audit } from "@cell/ui/a11y";

type Stop = { scene: string; path: string; what?: string; open?: (page: Page) => Promise<unknown>; scope?: string; phone?: boolean; /** Seen first, where that is not the laptop. */ ready?: string };
const line = (page: Page) => page.locator(".say input");
const ask = (text: string, till: (page: Page) => Promise<unknown>) => async (page: Page) => {
  await line(page).fill(text);
  await line(page).press("Enter");
  await till(page);
};
const wants = (decides: string) => async (page: Page) => {
  await line(page).fill("Kassenbuch");
  await page.getByRole("option", { name: /noch nicht für dich offen/ }).click();
  await page.getByText(decides).waitFor();
};
const closes = (says: string) => async (page: Page) => {
  await page.evaluate(() => fetch("/mock-close"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); // looked at again: it reads at once
  await page.getByRole("heading", { name: says }).waitFor();
};
const answers = async (page: Page) => {
  const row = (what: string) => page.locator(".wt").filter({ hasText: what });
  await row("Hygieneregel").getByRole("button", { name: /^Gelesen/ }).click();
  await row("Hygieneregel").getByRole("alert").waitFor({ timeout: 10_000 });
  await row("80 Törtchen").getByRole("button", { name: /^Zusagen/ }).click();
  await row("tauschen").getByRole("button", { name: /^Morgen/ }).click();
  await row("tauschen").getByText("Kommt morgen").waitFor();
};
const stops: Stop[] = [
  ...["/", "/apps", "/waiting", "/ask", "/me", "/computer", "/computer/new"].map((path) => ({ scene: "normal", path })),
  { scene: "normal", path: "/phone" },
  { scene: "many", path: "/phone", what: "a phone that was turned down", scope: ".s-lap", phone: true, open: async (p) => (await p.getByRole("button", { name: "Ja, auf diesem Handy" }).click(), p.getByRole("button", { name: "Ist erlaubt" }).waitFor()) },
  { scene: "first", path: "/" },
  { scene: "many", path: "/" },
  { scene: "many", path: "/apps" },
  { scene: "many", path: "/me" },
  { scene: "many", path: "/waiting" },
  { scene: "first", path: "/waiting" },
  { scene: "guest", path: "/waiting" },
  { scene: "normal", path: "/waiting", what: "answered, refused and put off", scope: ".s-lap", open: answers },
  { scene: "two", path: "/computer" },
  { scene: "broken", path: "/" },
  { scene: "update", path: "/" },
  { scene: "empty", path: "/" },
  { scene: "noai", path: "/ask" },
  { scene: "connect", path: "/ask" },
  { scene: "connect", path: "/", what: "a question that waits for an AI", scope: ".s-lap", open: async (p) => (await line(p).fill("Was steht heute an?"), await line(p).press("Enter"), p.getByRole("link", { name: "KI verbinden" }).waitFor()) },
  { scene: "guest", path: "/" },
  { scene: "normal", path: "/", what: "a menu", scope: "[role=menu]", open: (p) => p.locator("[data-app]").first().click({ button: "right" }) },
  { scene: "many", path: "/", what: "what the line finds", scope: ".s-lap", open: async (p) => (await line(p).fill("Hartmann"), p.getByText("antwortet gerade nicht").waitFor()) },
  { scene: "noai", path: "/", what: "a guess", scope: ".s-lap", open: async (p) => (await line(p).fill("Torten"), p.getByRole("option", { name: /Krume macht/ }).waitFor()) },
  { scene: "normal", path: "/me", what: "whether it is still them", scope: "[role=dialog]", open: async (p) => (await p.evaluate(() => fetch("/mock-old")), p.locator("section.wide", { hasText: "Was über dich gespeichert ist" }).getByRole("button", { name: "Herunterladen" }).click(), p.getByRole("dialog").waitFor()) },
  { scene: "normal", path: "/me", what: "signed out elsewhere", scope: ".s-lap", open: async (p) => (await p.getByRole("button", { name: "Überall sonst abmelden" }).click(), p.getByText("Du bist nur noch hier angemeldet.").first().waitFor()) },
  { scene: "many", path: "/me", what: "another company", scope: ".s-lap", open: async (p) => (await p.getByRole("button", { name: "Firma hinzufügen" }).click(), await p.getByLabel(/^Die Adresse/).fill("shop.example"), await p.keyboard.press("Enter"), p.getByText("Dort ist keine Anmeldung wie hier.").waitFor()) },
  { scene: "normal", path: "/again", what: "it is them", scope: ".s-lap", ready: "a", open: async (p) => (await p.getByRole("link", { name: "Anmelden" }).click(), p.getByRole("heading", { name: "Danke, du bist es." }).waitFor()) },
  { scene: "normal", path: "/", what: "an app that is new", scope: ".s-lap", open: async (p) => (await p.evaluate(() => fetch("/mock-open")), p.getByRole("button", { name: "Neu für dich: Kassenbuch." }).waitFor()) },
  { scene: "normal", path: "/", what: "an account that was closed", scope: ".s-lap", open: closes("Dein Konto hier ist geschlossen.") },
  { scene: "guest", path: "/", what: "a guest whose day has come", scope: ".s-lap", open: closes("Deine Zeit als Gast ist vorbei.") },
  { scene: "normal", path: "/", what: "who decides about a request", scope: ".s-lap", open: wants("Anna Weber oder Jonas Lindner entscheidet darüber.") },
  { scene: "many", path: "/", what: "a request an admin decides about", scope: ".s-lap", open: wants("Du bist Admin") },
  { scene: "normal", path: "/", what: "a proposal", scope: ".s-lap", open: ask("Lösche alte Aufgaben", (p) => p.getByRole("button", { name: "Ja, mach das" }).waitFor({ timeout: 15_000 })) },
  { scene: "normal", path: "/", what: "an answer that waits", scope: ".s-lap", open: ask("Wie viele Urlaubstage habe ich noch?", (p) => p.getByRole("main").getByText("Wird es erhöht").waitFor({ timeout: 15_000 })) },
  { scene: "asleep", path: "/ask" },
  { scene: "mate", path: "/ask" },
  { scene: "mate", path: "/me" },
  { scene: "mate", path: "/", what: "an answer of their own assistant", scope: ".s-lap", open: ask("Was muss ich heute wissen?", (p) => p.getByRole("button", { name: "Bereite mich auf 14 Uhr vor" }).waitFor({ timeout: 15_000 })) },
  { scene: "mate", path: "/screen", what: "the screen of their own assistant", scope: ".mirror", open: (p) => p.locator(".mirror canvas").waitFor() },
  { scene: "many", path: "/", what: "an answer that waits for an admin", scope: ".s-lap", open: ask("Wie viele Urlaubstage habe ich noch?", (p) => p.getByRole("link", { name: "In der Console ansehen" }).waitFor({ timeout: 15_000 })) },
  { scene: "normal", path: "/", what: "an answer", scope: ".s-lap", open: ask("Wann arbeite ich nächste Woche?", (p) => p.locator(".acts").waitFor({ timeout: 15_000 })) },
];

for (const phone of [false, true])
  test.describe(phone ? "on a phone" : "at a desk", () => {
    if (phone) {
      const { defaultBrowserType: _, ...pixel } = devices["Pixel 7"];
      test.use({ ...pixel, viewport: { width: 390, height: 844 } });
    } else test.use({ viewport: { width: 1280, height: 800 } }); // a small laptop: the least room there is at a desk
    for (const { scene, path, what = "", open, scope, phone: only, ready = ".lt.done" } of stops) {
      if (!phone && only) continue;
      const name = [scene, path, what].filter(Boolean).join(" ");
      test(name, async ({ page }) => {
        await page.goto(`/?scene=${scene}`);
        await page.locator(".lt.done").waitFor();
        expect(await audit(page, { name, path, ready }, { phone, lang: "de", ...(open && { open, scope }) })).toEqual([]);
      });
    }
  });
