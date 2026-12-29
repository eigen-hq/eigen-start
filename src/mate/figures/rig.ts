// What moves every figure: a few springs that pull toward its mood, its eyes
// after the pointer or the words being written, and one loop for all of them.
// A figure out of sight costs nothing, one at rest little, and where somebody
// wants less motion each stands still in the pose of its mood.
import type { Mood } from "@cell/ui/mascot";

export type Kind = "face" | "blob" | "fluff" | "flip" | "line";
export type Sway = {
  /** Where it is off its place, how tall it stretches, how far it leans. */
  x: number; y: number; tall: number; lean: number;
  /** Where it looks, -1 to 1; how far its eyes are open; its mouth from sad to glad, and how far open. */
  lx: number; ly: number; eye: number; smile: number; open: number;
  blush: number;
  /** Its hands: 0 hang, 1 are up. */
  left: number; right: number;
  /** How much it waves, works, sleeps. */
  wave: number; work: number; doze: number;
};
type Key = keyof Sway;
const REST: Sway = { x: 0, y: 0, tall: 0, lean: 0, lx: 0, ly: 0, eye: 1, smile: 0.6, open: 0, blush: 0, left: 0, right: 0, wave: 0, work: 0, doze: 0 };
const POSES: Partial<Record<Mood, Partial<Sway>>> = {
  hello: { smile: 1, open: 0.5, right: 1, wave: 1, lean: 5, blush: 0.5 },
  listen: { eye: 1.15, lean: -7, tall: 0.05, smile: 0.4 },
  think: { work: 1, lx: 0.35, ly: 0.55, smile: 0.25, tall: 0.02 },
  ask: { right: 1, lean: 6, eye: 1.12, smile: 0.5, tall: 0.06 },
  happy: { smile: 1, open: 0.8, eye: 0.3, blush: 1, left: 1, right: 1, tall: 0.07 },
  wink: { smile: 1, blush: 0.6, lean: 6 },
  wow: { eye: 1.35, open: 1, smile: 0.2, tall: 0.12, left: 0.8, right: 0.8 },
  sorry: { smile: -0.7, eye: 0.8, ly: 0.8, lean: -6, tall: -0.08 },
  worry: { smile: -0.5, eye: 0.95, lean: -4 },
  urgent: { eye: 1.25, smile: 0, tall: 0.08 },
  sleep: { doze: 1, eye: 0.06, smile: 0.3, tall: -0.12 },
};
/** How stiff each spring is, and how soon it comes to rest. */
const SPRING: Partial<Record<Key, [number, number]>> = { x: [150, 11], y: [190, 12], tall: [210, 9], lean: [90, 8], left: [120, 10], right: [120, 10], eye: [260, 22], lx: [120, 16], ly: [120, 16] };
const KEYS = Object.keys(REST) as Key[];

export type Draw = (set: Set, s: Sway & { /** Its speed, sideways and up. */ vx: number; vy: number; seed: number; blink: number }, t: number, still: boolean) => void;
export type Set = (part: string, name: string, value: string) => void;
type One = { draw: Draw; mood: () => Mood; big: boolean; s: Sway; v: Sway; seed: number; blinkAt: number; seen: boolean; set: Set; held: { x: number; y: number } | null; pet: number; last: number };

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const live = new Map<Element, One>();
const eyes = { x: 0, y: 0, at: -1e9 };
const toward = (x: number, y: number) => (Object.assign(eyes, { x, y, at: performance.now() }), wake());
addEventListener("pointermove", (e) => live.size && toward(e.clientX, e.clientY), { passive: true });
// It reads along while somebody writes.
addEventListener("input", (e) => {
  const x = e.target;
  if (!live.size || !(x instanceof HTMLTextAreaElement || x instanceof HTMLInputElement)) return;
  const r = x.getBoundingClientRect();
  toward(r.left + ((x.value.length * 8) % Math.max(40, r.width - 40)) + 20, r.top + r.height / 2);
}, { passive: true });
calm.addEventListener("change", () => wake());

function writes(el: Element): Set {
  const parts = new Map([...el.querySelectorAll("[data-p]")].map((p) => [p.getAttribute("data-p")!, p])), was = new Map<string, string>();
  return (part, name, value) => {
    const key = `${part} ${name}`;
    if (was.get(key) === value) return;
    was.set(key, value);
    parts.get(part)?.setAttribute(name, value);
  };
}

let frame = 0, before = 0, slow = 0;
function wake() {
  frame ||= requestAnimationFrame(step);
}
function step(now: number) {
  frame = 0;
  const gap = now - before;
  // A computer that cannot keep up draws half as often.
  if (gap < 200) slow = slow * 0.95 + (gap > 28 ? 1 : 0) * 0.05;
  before = now;
  const t = now / 1000, still = calm.matches;
  let on = false;
  for (const [el, o] of live) {
    if (!o.seen) continue;
    on = true;
    const every = slow > 0.5 ? 50 : o.big ? 0 : 30;
    if (!still && now - o.last < every) continue;
    const dt = Math.min(0.034, (now - o.last) / 1000);
    o.last = now;
    one(el, o, dt, t, still);
  }
  if (on && !still) wake();
}
function one(el: Element, o: One, dt: number, t: number, still: boolean) {
  const { s, v } = o, to: Sway = { ...REST, ...POSES[o.pet > t ? "happy" : o.mood()] };
  if (!still && !to.doze && performance.now() - eyes.at < 3500) {
    const r = el.getBoundingClientRect(), dx = eyes.x - r.left - r.width / 2, dy = eyes.y - r.top - r.height / 2, far = Math.hypot(dx, dy) || 1, k = Math.min(1, far / 180);
    to.lx = (dx / far) * k;
    to.ly = (dy / far) * k;
    to.lean += to.lx * 4;
  }
  if (o.held) (to.x = o.held.x), (to.y = o.held.y), (to.eye = 1.3), (to.open = 0.7), (to.left = to.right = 1), (to.tall = 0.14);
  if (still) Object.assign(s, to);
  else
    for (const k of KEYS) {
      const [stiff, damp] = SPRING[k] ?? [70, 14];
      v[k] += ((to[k] - s[k]) * stiff - v[k] * damp) * dt;
      s[k] += v[k] * dt;
    }
  if (t > o.blinkAt + 0.15) o.blinkAt = t + 2 + Math.random() * 4;
  const blink = still || t < o.blinkAt ? 1 : Math.min(1, Math.abs(t - o.blinkAt - 0.075) / 0.075);
  o.draw(o.set, { ...s, tall: s.tall + v.y * -0.0006, lean: s.lean + v.x * 0.03, vx: v.x, vy: v.y, seed: o.seed, blink }, still ? 0 : t, still);
}

const sight = new IntersectionObserver((all) => {
  for (const e of all) {
    const o = live.get(e.target);
    if (o) (o.seen = e.isIntersecting), (o.last = performance.now());
  }
  wake();
});
/** Svelte action: brings a figure's drawing to life. */
export function alive(el: SVGSVGElement, now: { draw: Draw; mood: Mood; big: boolean }) {
  let is = now;
  const o: One = { draw: (...a) => is.draw(...a), mood: () => is.mood, big: is.big, s: { ...REST }, v: Object.fromEntries(KEYS.map((k) => [k, 0])) as Sway, seed: Math.random() * 9, blinkAt: performance.now() / 1000 + 1 + Math.random() * 4, seen: true, set: writes(el), held: null, pet: 0, last: performance.now() };
  live.set(el, o);
  sight.observe(el);
  one(el, o, 0.016, performance.now() / 1000, calm.matches);
  wake();
  return {
    update: (next: typeof now) => ((is = next), (o.big = next.big), wake()),
    destroy: () => (live.delete(el), sight.unobserve(el)),
  };
}
const kick = (el: Element | undefined, f: (o: One) => void) => {
  const o = el && live.get(el);
  if (o && !calm.matches) f(o), wake();
};
/** A jump for joy, or for a tap. */
export const jump = (el?: Element, high = 1) => kick(el, (o) => ((o.v.y -= 620 * high), (o.v.tall += 2.4 * high), (o.pet = performance.now() / 1000 + 1.1)));
/** A hand over it. */
export const pet = (el: Element | undefined, by: number) => kick(el, (o) => ((o.pet = performance.now() / 1000 + 0.9), (o.v.lean += Math.max(-14, Math.min(14, by * 1.6)))));
/** Picked up and carried; null lets it go. */
export const hold = (el: Element | undefined, at: { x: number; y: number } | null) => kick(el, (o) => (o.held = at));
export const stills = () => calm.matches;
