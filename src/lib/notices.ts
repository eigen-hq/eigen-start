// How this browser hears what waits for the person while no page is open: a
// Push API subscription that the platform sends to (E-1140 of eigen-platform),
// shown by public/sw.js, or by Safari itself. Only the person's own press
// starts it, and what this browser remembers is whose it is.
import { keep } from "./keep.ts";

/**
 * What the browser lets the page do: ask the person; on an iPhone only once
 * the page is on the home screen; nothing, because they said no before; or
 * nothing at all.
 */
export type Can = "ask" | "install" | "denied" | "no";
type Here = { who: string; id: string; endpoint: string };
const here = keep<Here | null>("notices", null);

/** An iPhone or an iPad, which also calls itself a Mac. */
export const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** Opened from the home screen, as an app of its own. */
export const installed = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

type Offer = Event & { prompt(): Promise<unknown> };
let offer: Offer | undefined;
addEventListener("beforeinstallprompt", (e) => (e.preventDefault(), (offer = e as Offer)));
/** Puts the page on the home screen, where the browser does that for a page; on an iPhone only the person can. */
export const putOnScreen = {
  get can() {
    return !!offer && !installed();
  },
  run() {
    const o = offer;
    offer = undefined;
    return o?.prompt();
  },
};

export function can(): Can {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return apple() && !installed() ? "install" : "no";
  return Notification.permission === "denied" ? "denied" : "ask";
}

/** What they know this device by: the maker's word for it, the same in every language. */
export async function device(): Promise<string> {
  const ua = navigator.userAgent, data = (navigator as { userAgentData?: { mobile: boolean; getHighEntropyValues(hints: string[]): Promise<{ model?: string }> } }).userAgentData;
  if (apple()) return /iPhone/.test(ua) ? "iPhone" : "iPad";
  const model = data?.mobile ? (await data.getHighEntropyValues(["model"]).catch(() => undefined))?.model : /Android [^;)]+; ([^;)]+?)(?: Build|\))/.exec(ua)?.[1];
  if (/Android/.test(ua)) return model && model !== "K" ? model : "Android";
  const on = /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : "Linux";
  const by = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return [on, by].filter(Boolean).join(", ");
}

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const same = (a: ArrayBuffer | null | undefined, key: string) => !!a && new Uint8Array(a).toString() === bytes(key).toString();

/**
 * Asks the person where the browser wants that, and makes the address the
 * platform's messages go to. Null when they, or the browser, said no. The
 * question has to follow a press at once, so nothing is read before it.
 */
export async function subscribe(key: string): Promise<PushSubscription | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready, old = await pushManager.getSubscription();
  // Made for another key, such as before the cell was set up anew: it takes nothing of this one.
  if (old && !same(old.options.applicationServerKey, key)) await old.unsubscribe();
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
}

const subscription = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription() ?? null;

/** What was told and is looked at now need not stand in the phone's list any longer. */
export const seen = async () => void (await (await navigator.serviceWorker?.getRegistration())?.getNotifications())?.forEach((n) => n.close());

export const remember = (who: string, id: string, s: PushSubscription) => here.set({ who, id, endpoint: s.endpoint });
/** The number this browser has on the platform, where it is this person's. */
export const mine = (who: string) => (here.get()?.who === who ? here.get()!.id : "");
/** Whether anybody was connected here: then somebody has to look after it. */
export const known = () => !!here.get();

/** Ends it in this browser alone. */
export async function drop(): Promise<void> {
  here.set(null);
  await (await subscription().catch(() => null))?.unsubscribe().catch(() => false);
}

/**
 * What to do about what this browser remembers, once the platform said what
 * it knows. "again": the browser changed the address, or the cell its key,
 * and nobody took this device away, so it is connected again without a word.
 * "drop": it was taken away on another device, or somebody else is signed in
 * here now, who is not to read what waits for the one before.
 */
export async function moved(who: string, on: { key: string; browsers: { id: string }[] }): Promise<"" | "again" | "drop"> {
  const h = here.get();
  if (!h) return "";
  if (h.who !== who) return "drop";
  const s = await subscription();
  if (s?.endpoint === h.endpoint && same(s.options.applicationServerKey, on.key)) return on.browsers.some((b) => b.id === h.id) ? "" : "drop";
  return can() === "ask" && Notification.permission === "granted" ? "again" : "drop";
}
