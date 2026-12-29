// The page a person's own assistant has for itself, at an address of its own:
// what it is asked, seen doing and left to do there, and that everybody can use it.
import { readFileSync } from "node:fs";
import { audit } from "@cell/ui/a11y";
import { devices, expect, test, type Page } from "./walk.ts";

const ON = "http://assistant.localhost:5220";
test.use({ baseURL: ON });
const line = (page: Page, name = "Schreib Mika") => page.getByRole("textbox", { name });
const boxes = async (page: Page) => {
  await line(page).fill("Such mir günstige Tortenkartons, 200 Stück");
  await page.getByRole("button", { name: "Los" }).click();
  await page.locator(".does").getByText(/^Ich (suche|lese|arbeite)/).waitFor({ timeout: 15_000 });
};

test("one watches it work, reads what it brings, and finds it again", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/?scene=mate");
  await boxes(page);
  await expect(page).toHaveURL(/\/talk\/talk-/);
  const computer = page.getByRole("complementary", { name: "Computer von Mika" });
  await expect(computer.locator("canvas")).toBeVisible({ timeout: 15_000 }); // its screen, live
  await expect(computer.getByText("kartonhaus.example")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("cell", { name: "Backbedarf" })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("button", { name: "Bestell sie bei Backbedarf" })).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("cell", { name: "Backbedarf" })).toBeVisible();
  // Found by the keys, from anywhere.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("umsatz");
  await page.getByRole("button", { name: /Umsatz bis April/ }).click();
  await expect(page.getByRole("img", { name: /Umsatz|April/ }).first()).toBeVisible();
});

test("a link straight to its screen comes out in the conversation", async ({ page }) => {
  await page.goto("/?scene=mate");
  await line(page).fill("Such uns für Freitag einen Tisch für vier");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Bildschirm übernehmen" })).toHaveCSS("display", "inline", { timeout: 15_000 }); // a word of its sentence
  await page.goto("/screen?scene=mate");
  const screen = page.getByRole("dialog", { name: "Bildschirm von Mika" });
  await screen.getByRole("button", { name: "Übernehmen" }).click({ timeout: 15_000 });
  await screen.getByRole("button", { name: "Fertig" }).click();
  await expect(page).toHaveURL(/\/talk\//);
  await expect(page.getByRole("main").getByText("Ich bin fertig, mach weiter.").first()).toBeVisible();
});
test("one says yes, no or something else to what it wants to do, and picks its figure", async ({ page }) => {
  await page.goto("/?scene=mate");
  await page.getByRole("button", { name: "Aussehen" }).click();
  await page.getByRole("radio", { name: "Flausch" }).check({ force: true });
  await page.getByRole("button", { name: "Fertig", exact: true }).click();
  await expect(page.locator(".hey .model :is(img, canvas)").first()).toBeVisible(); // its picture, or itself where it can be drawn
  const card = (title: string) => page.locator(".card").filter({ hasText: title }), mail = card("Café Anton"), runs = page.locator(".runs");
  await mail.getByRole("button", { name: /^Ändern/ }).click();
  await page.keyboard.type("Kürzer");
  await page.keyboard.press("Enter");
  await expect(runs.getByText("Café Anton")).toBeVisible();
  await expect(mail).not.toContainText("Falls sie schon", { timeout: 15_000 }); // it comes back changed
  await mail.getByRole("button", { name: /^Senden/ }).click();
  await expect(page.locator(".dns").getByText("Café Anton")).toBeVisible({ timeout: 15_000 });
  await card("Herr Weber").getByRole("button", { name: /^Ablehnen/ }).click();
  await expect(page.locator(".card")).toHaveCount(0);
  await page.goto("/settings");
  await expect(page.getByRole("radio", { name: "Flausch" })).toBeChecked();
});

test("an app asks before it sends: a yes goes on, and the question is gone", async ({ page }) => {
  await page.goto("/talk/talk-brandt0000000001?scene=mate");
  await page.getByRole("button", { name: "Schick sie ab" }).click();
  const asks = page.locator(".card").filter({ hasText: "E-Mail an brandt@example.com senden?" });
  await asks.getByRole("button", { name: "Ja, mach das" }).click({ timeout: 15_000 });
  await expect(page.locator(".q").getByText("Ja, mach das.")).toBeVisible();
  await expect(asks).toHaveCount(0);
});

test("a picture becomes its figure and learns something new", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/?scene=mate");
  await page.getByRole("button", { name: "Aussehen" }).click();
  await page.getByRole("button", { name: "Eigene" }).click();
  await page.getByLabel("Bild auswählen").setInputFiles({ name: "Minka.png", mimeType: "image/png", buffer: readFileSync("mock/figure/base.png") });
  await page.getByRole("button", { name: "Zum Leben erwecken" }).click();
  await expect(page.getByRole("heading", { name: "Minka ist da" })).toBeVisible({ timeout: 25_000 });
  await expect(page.getByRole("radio", { name: "Minka" })).toBeChecked();
  await page.getByRole("textbox", { name: "Was soll sie noch tun?" }).fill("Jongliert");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Jongliert", exact: true })).toBeVisible({ timeout: 15_000 });
  await page.goto("/"); // with the scene named, the day would begin again
  await expect(page.locator(".stage .clips canvas")).toBeVisible();
});

test("what it does by itself, keeps and remembers is theirs to change", async ({ page }) => {
  await page.goto("/routines?scene=mate");
  const brief = page.getByRole("listitem").filter({ hasText: "Montag bis Freitag um 7 Uhr" });
  await brief.getByRole("switch").click();
  await expect(brief.getByText("Pausiert")).toBeVisible();
  await page.goto("/memory");
  await page.getByRole("textbox", { name: "Merk dir" }).fill("Rechnungen gehen an Jonas.");
  await page.keyboard.press("Enter");
  const note = page.getByRole("listitem").filter({ hasText: "Rechnungen gehen an Jonas." });
  await note.hover();
  await note.getByRole("button", { name: /^(Vergessen|Entfernen)/ }).click();
  await expect(note).toBeVisible(); // it asks first
  await note.getByRole("button", { name: /vergessen|entfernen/i }).click();
  await expect(note).toBeHidden();
  await page.goto("/files");
  await expect(page.getByText("Lieferanten Mehl")).toBeVisible();
});

test("a tool that wants a key gets one, and one that signs in comes back here", async ({ page }) => {
  await page.goto("/tools?scene=mate");
  await page.getByRole("button", { name: /^Linear/ }).click();
  await page.locator("input[type=password]").fill("lin_api_1");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Verbunden" })).toBeVisible();
  await expect(page.locator(".rows").getByText("Linear")).toBeVisible();
});

test("without an assistant it says how one gets one", async ({ page }) => {
  await page.goto("/?scene=normal");
  await expect(page.getByRole("link", { name: "Einschalten" }).or(page.getByRole("button", { name: "Einschalten" }))).toBeVisible();
  await page.goto("/?scene=asleep");
  await expect(page.getByRole("heading", { name: "Mika ist abgemeldet" })).toBeVisible();
});

test("the laptop opens it large, in the same conversation", async ({ page }) => {
  await page.goto("http://localhost:5220/ask?scene=mate");
  await expect(page.getByRole("link", { name: "Groß öffnen" })).toHaveAttribute("href", `${ON}/`);
});

test("a feast stands beside the figure, and which ones is theirs to say", async ({ page }) => {
  await page.goto("/?scene=mate");
  const beside = page.locator(".stage .fest");
  await expect(beside).toHaveCount(1);
  await page.getByRole("button", { name: "Aussehen" }).click();
  const feasts = page.getByRole("region", { name: "Feste" });
  await expect(feasts.getByRole("button", { name: "Diwali" })).toHaveCount(0);
  await feasts.getByRole("button", { name: "Weitere" }).click();
  await feasts.getByRole("button", { name: "Diwali" }).click();
  await expect(feasts.getByRole("button", { name: "Diwali" })).toHaveAttribute("aria-pressed", "true");
  await expect(beside.locator("img")).toHaveAttribute("src", /diwali/);
  await feasts.getByRole("switch", { name: "Feste" }).click();
  await expect(feasts.getByRole("button")).toHaveCount(0);
  await expect(beside).toHaveCount(0, { timeout: 9000 });
});

const stops: { path: string; scene?: string; what?: string; open?: (page: Page) => Promise<unknown>; phone?: boolean }[] = [
  ...["/", "/routines", "/files", "/memory", "/tools", "/settings"].map((path) => ({ path })),
  { path: "/", scene: "normal" },
  { path: "/", scene: "asleep" },
  { path: "/", what: "at work", open: boxes },
  { path: "/", what: "the menu", phone: true, open: (p) => p.getByRole("button", { name: "Menü" }).click() },
  { path: "/", what: "its look", open: async (p) => { await p.getByRole("button", { name: "Aussehen" }).click(); await p.getByRole("button", { name: "Weitere" }).click(); } },
  { path: "/routines", what: "one opened", open: (p) => p.locator("summary").first().click() },
];
for (const phone of [false, true])
  test.describe(phone ? "everybody, on a phone" : "everybody, at a desk", () => {
    if (phone) {
      const { defaultBrowserType: _, ...pixel } = devices["Pixel 7"];
      test.use({ ...pixel, viewport: { width: 390, height: 844 } });
    } else test.use({ viewport: { width: 1280, height: 800 } });
    for (const { path, scene = "mate", what = "", open, phone: only } of stops) {
      if (only && !phone) continue;
      const name = [scene, path, what].filter(Boolean).join(" ");
      test(name, async ({ page }) => {
        await page.goto(`/?scene=${scene}`);
        await page.locator(".mate").waitFor();
        expect(await audit(page, { name, path, ready: ".mate" }, { phone, lang: "de", ...(open && { open, scope: ".mate" }) })).toEqual([]);
      });
    }
  });
