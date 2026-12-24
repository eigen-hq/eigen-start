// Logos of the apps a company runs and of people's own assistants: a file in
// logos/ first, then the project's mark from simple-icons (CC0) in its brand
// color. Found by the name the platform files the app under; without one the
// caller shows the first letter. The marks stay their projects' trademarks
// and only name their software here (logos/README.md).
import {
  siActualbudget, siAffine, siAppsmith, siAudiobookshelf, siBaserow, siBigbluebutton, siBitwarden, siCaldotcom, siChatwoot, siClaude, siCollaboraonline, siDirectus,
  siDiscourse, siDrupal, siElement, siEnte, siErpnext, siExcalidraw, siFormbricks, siFreshrss, siGhost, siGitea, siGitlab, siGooglegemini, siGrafana, siHomeassistant,
  siImmich, siInvoiceninja, siJellyfin, siJitsi, siJoomla, siJoplin, siLimesurvey, siListmonk, siMatomo, siMatrix, siMattermost, siMautic, siMealie, siMetabase,
  siMistralai, siMoodle, siN8n, siOdoo, siOnlyoffice, siOpenproject, siOutline, siPaperlessngx, siPeertube, siPenpot, siPerplexity, siPlausibleanalytics, siPrestashop,
  siRedmine, siRocketdotchat, siRoundcube, siSeafile, siShopware, siTrilium, siUmami, siVaultwarden, siWikidotjs, siWoocommerce, siWordpress, siZulip,
} from "simple-icons";

/** own: the product's own mark. */
export type Logo = { url: string } | { path: string; hex: string } | { own: true; hex: string };

const files = import.meta.glob("./logos/*.svg", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const urls = new Map(Object.entries(files).map(([path, url]) => [path.slice("./logos/".length, -".svg".length), url]));

const brands = new Map<string, Logo>(
  [
    siActualbudget, siAffine, siAppsmith, siAudiobookshelf, siBaserow, siBigbluebutton, siBitwarden, siCaldotcom, siChatwoot, siClaude, siCollaboraonline, siDirectus,
    siDiscourse, siDrupal, siElement, siEnte, siErpnext, siExcalidraw, siFormbricks, siFreshrss, siGhost, siGitea, siGitlab, siGooglegemini, siGrafana, siHomeassistant,
    siImmich, siInvoiceninja, siJellyfin, siJitsi, siJoomla, siJoplin, siLimesurvey, siListmonk, siMatomo, siMatrix, siMattermost, siMautic, siMealie, siMetabase,
    siMistralai, siMoodle, siN8n, siOdoo, siOnlyoffice, siOpenproject, siOutline, siPaperlessngx, siPeertube, siPenpot, siPerplexity, siPlausibleanalytics, siPrestashop,
    siRedmine, siRocketdotchat, siRoundcube, siSeafile, siShopware, siTrilium, siUmami, siVaultwarden, siWikidotjs, siWoocommerce, siWordpress, siZulip,
  ].map((i) => [i.slug, { path: i.path, hex: i.hex }]),
);
// Our office suite is an app like any other; it carries our mark.
brands.set("office", { own: true, hex: "111111" });

/** Names apps go by where the mark is filed otherwise. */
const alias: Record<string, string> = {
  paperless: "paperlessngx", cal: "caldotcom", calcom: "caldotcom", plausible: "plausibleanalytics", rocketchat: "rocketdotchat", wikijs: "wikidotjs",
  mistral: "mistralai", chatgpt: "openai", codex: "openai", gemini: "googlegemini", collabora: "collaboraonline", actual: "actualbudget", synapse: "matrix", eigenoffice: "office",
};
const norm = (k: string) => {
  const n = k.toLowerCase().replace(/[^a-z0-9]/g, "");
  return alias[n] ?? n;
};

/** The first logo filed under one of the names, if there is one. */
export function logo(...names: (string | undefined)[]): Logo | undefined {
  for (const n of names) {
    if (!n) continue;
    const k = norm(n), url = urls.get(k);
    if (url) return { url };
    const brand = brands.get(k);
    if (brand) return brand;
  }
  return undefined;
}
