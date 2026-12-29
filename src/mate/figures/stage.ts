// One stage for every 3D figure on the page: a browser gives only a few of
// them, and one program compiled is enough. Each figure has a scene of its
// own, is drawn at twice its size and handed to the canvas it lives in.
// Loaded only once somebody has such a figure.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { colours, eye, fur, glow, jelly, knit, skin, type Look } from "./fur.ts";
import type { Guest } from "./guest.ts";
import { nearest, type State } from "./states.ts";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
let gl: THREE.WebGLRenderer | null | undefined, room: THREE.Texture;
/** Null where the computer draws without a graphics chip: every frame would cost it dearly. */
function renderer() {
  if (gl !== undefined) return gl;
  try {
    gl = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power", preserveDrawingBuffer: false });
  } catch {
    return (gl = null);
  }
  gl.setClearColor(0, 0);
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.toneMappingExposure = 1.12;
  // A photo studio: a large soft window, a strip from the side, a warm floor.
  const s = new THREE.Scene(), box = (w: number, h: number, at: [number, number, number], c: string, power: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.background = new THREE.Color("#5b6070").multiplyScalar(0.55);
  box(4.2, 4.2, [-3.6, 4.6, 5], "#ffffff", 8);
  box(1.2, 5, [6.5, 1.8, 2], "#dfe8ff", 6);
  box(8, 3, [0, 4, -7], "#eef2ff", 4);
  box(12, 12, [0, -5, 0], "#c9a98c", 0.5);
  const p = new THREE.PMREMGenerator(gl);
  room = p.fromScene(s, 0.015).texture;
  p.dispose();
  return gl;
}
export const software = () => {
  const g = renderer()?.getContext();
  if (!g) return true;
  const x = g.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|software|basic render/i.test(String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)));
};

const files = new Map<string, Promise<Awaited<ReturnType<GLTFLoader["loadAsync"]>>>>();
const load = (url: string) => {
  let f = files.get(url);
  if (!f) files.set(url, (f = new GLTFLoader().loadAsync(url).catch((e: unknown) => (files.delete(url), Promise.reject(e as Error)))));
  return f;
};

type Spring = { x: number; v: number };
/** In small steps: at few pictures a second one large step throws a stiff spring out of its place. */
function pull(s: Spring, to: number, k: number, c: number, dt: number) {
  for (let n = Math.ceil(dt / 0.012), h = dt / n; n > 0; n--) (s.v += ((to - s.x) * k - s.v * c) * h), (s.x += s.v * h);
  return s.x;
}
const still0 = (): Spring => ({ x: 0, v: 0 });

const pointer = { x: 0, y: 0, at: -1e9 };
addEventListener("pointermove", (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY, at: performance.now() }), { passive: true });
addEventListener("input", (e) => {
  const x = e.target;
  if (!(x instanceof HTMLTextAreaElement || x instanceof HTMLInputElement)) return;
  const r = x.getBoundingClientRect();
  Object.assign(pointer, { x: r.left + ((x.value.length * 8) % Math.max(40, r.width - 40)) + 20, y: r.top + 20, at: performance.now() });
}, { passive: true });

export type Figure = { state(s: State): void; tint(hue: number): void; look(on: boolean): void; jump(high?: number): void; pet(by: number): void; hold(at: { x: number; y: number } | null): void; drop(): void };
/** Oklch, as the page's own colours are given, for the light's arithmetic. */
function colour(l: number, c: number, h: number, into: THREE.Color) {
  const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180), L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3, M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3, k = (v: number) => Math.max(0, v);
  into.setRGB(k(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S), k(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S), k(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S), THREE.LinearSRGBColorSpace);
}

// A slow computer gets fewer hairs and pixels, not fewer pictures a second.
const EASE = [{ over: 2, hairs: 1 }, { over: 1.5, hairs: 0.75 }, { over: 1.15, hairs: 0.5 }, { over: 0.85, hairs: 0.36 }];
let ease = 0, count = 0, spent = 0;
function pace(ms: number) {
  if (ms > 200) return;
  spent += ms;
  if (++count < 45) return;
  if (spent / count > 23 && ease < EASE.length - 1) ease++;
  count = spent = 0;
}
let before = 0;
/** How much larger its canvas is than its place: room for raised arms and a jump. */
export const ROOM = 1.36;

const live = new Set<{ el: HTMLCanvasElement; seen: boolean; last: number; every: number; draw(dt: number, t: number): void }>();
let frame = 0;
const wake = () => void (frame ||= requestAnimationFrame(step));
function step(now: number) {
  frame = 0;
  if (now - before > 0) pace(now - before);
  before = now;
  let on = false;
  for (const o of live) {
    if (!o.seen) continue;
    on = true;
    if (now - o.last < o.every) continue;
    const dt = Math.min(0.05, (now - o.last) / 1000);
    o.last = now;
    o.draw(dt, now / 1000);
  }
  if (on && !calm.matches) wake();
  else before = 0;
}
const sight = new IntersectionObserver((all) => {
  for (const e of all) for (const o of live) if (o.el === e.target) (o.seen = e.isIntersecting), (o.last = performance.now() - 40);
  wake();
});

/** Puts a figure on a canvas. */
export async function perform(el: HTMLCanvasElement, url: string, size: number, hue: number, theirs?: { vrm: boolean }): Promise<Figure> {
  const r = renderer();
  if (!r) throw new Error("no 3D here");
  // One somebody brought keeps its own bones to itself: it is moved as a whole.
  const guest: Guest | null = theirs ? await (await import("./guest.ts")).guest(url, theirs.vrm) : null;
  const file = guest ?? await load(url), { clone } = await import("three/examples/jsm/utils/SkeletonUtils.js");
  const body = guest?.scene ?? clone(file.scene), look: Look = colours(), big = size > 90, wides: { value: number }[] = [], furs: ReturnType<typeof fur>[] = [], scene = new THREE.Scene(), own: { dispose(): void }[] = [];
  body.traverse((o) => {
    if (guest || !(o instanceof THREE.Mesh)) return;
    const x = (o.material as THREE.Material).userData as Partial<Record<"fur" | "eye" | "skin" | "glow" | "jelly" | "knit", object>>;
    if (x.fur) furs.push(fur(o, look, big ? 34 : size > 60 ? 18 : 10));
    else if (x.eye) wides.push(eye(o, look));
    else if (x.skin) skin(o, look);
    else if (x.glow) glow(o, look);
    else if (x.jelly) jelly(o, look);
    else if (x.knit) knit(o, look);
    else return;
    own.push(o.material as THREE.Material);
  });
  scene.add(body);
  scene.environment = room;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight("#fff3e4", 2.3), back = new THREE.DirectionalLight("#dbe6ff", 1.7);
  key.position.set(-2.2, 3.4, 3.2);
  back.position.set(2.4, 2.2, -2.6);
  scene.add(key, back, new THREE.HemisphereLight("#ffffff", "#ffe3d6", 0.9));
  // Any figure fits: as large as it stands there.
  const box = guest ? new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(0, guest.tall, 0)) : new THREE.Box3().setFromObject(file.scene), tall = box.max.y - box.min.y || 1, mid = (box.max.y + box.min.y) / 2;
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 100), away = (tall * 0.6 * ROOM) / Math.tan((10 * Math.PI) / 180);
  // A person that small is only a stroke: from the chest up one knows them.
  const bust = !!guest?.live && !big;
  if (bust) el.parentElement?.style.setProperty("--up", "1.25"), (el.style.clipPath = "inset(0 13.2% 13.2%)");
  cam.position.set(0, bust ? tall * 0.84 : mid + tall * 0.12, bust ? away * 0.36 : away);
  cam.lookAt(0, bust ? tall * 0.84 : mid + tall * 0.05, 0);
  const tint = (hue: number) => {
    // Soft colours, as plush and candy have them; in shadow yellow turns to amber, not to mud.
    const warm = hue > 55 && hue < 125;
    colour(warm ? 0.9 : 0.8, 0.105, hue, look.tint.value);
    colour(warm ? 0.74 : 0.62, 0.115, warm ? hue - 22 : hue + 2, look.deep.value);
  };
  tint(hue);
  const node = (n: string) => (guest ? undefined : body.getObjectByName(n)), root = node("root") ?? body, trunk = node("body"), head = node("head"), eyes = [node("eyeL"), node("eyeR")], lids = [node("lidL"), node("lidR")], ears = [node("earL"), node("earR")], arms = [node("armL"), node("armR")], face = node("face");
  const mix = new THREE.AnimationMixer(body), clips = new Map(file.animations.map((a) => [a.name, mix.clipAction(a)]));
  let now: THREE.AnimationAction | undefined, state: State = "idle", follow = true, held: { x: number; y: number } | null = null, petted = 0;
  const play = (s: State, soft = 0.38) => {
    const next = clips.get(nearest(s, (k) => clips.has(k)));
    if (!next || next === now) return;
    next.reset().play();
    if (now) next.crossFadeFrom(now, soft, false);
    now = next;
  };
  play("idle", 0);
  // The clips leave alone what does not change in them: what is added on top
  // is taken off again before they go on, or it would add up.
  const added = [trunk, head, face, ...eyes, ...lids, ...ears, ...arms].filter((n) => !!n).map((n) => ({ n, q: n.quaternion.clone(), s: n.scale.clone(), p: n.position.clone() }));
  const sp = { x: still0(), y: still0(), tall: still0(), lean: still0(), yaw: still0(), nod: still0(), ex: still0(), ey: still0(), hang: still0(), flop: still0() };
  let blinkAt = performance.now() / 1000 + 1 + Math.random() * 3, dart = { x: 0, y: 0, at: 0 }, was = { x: 0, y: 0 };
  const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), pixels = () => Math.round(size * ROOM * Math.min(2, Math.max(1, devicePixelRatio)));

  function draw(dt: number, t: number) {
    const quiet = calm.matches;
    const glad = petted > t && state !== "sleep";
    play(held ? "wow" : glad ? "happy" : state, held ? 0.15 : 0.38);
    for (const a of added) a.n.quaternion.copy(a.q), a.n.scale.copy(a.s), a.n.position.copy(a.p);
    mix.update(quiet ? 0.6 : dt);
    if (quiet) guest?.live?.(0, 0, { state, x: 0, y: 0, glad: false, held: false, still: true });
    for (const a of added) a.q.copy(a.n.quaternion), a.s.copy(a.n.scale), a.p.copy(a.n.position);
    if (!quiet) {
      // Its eyes go first, the head comes after.
      const seen = follow && state !== "sleep" && performance.now() - pointer.at < 3500;
      let gx = 0, gy = 0;
      if (seen) {
        const b = el.getBoundingClientRect(), dx = pointer.x - b.left - b.width / 2, dy = pointer.y - b.top - b.height * 0.42, far = Math.hypot(dx, dy) || 1, k = Math.min(1, far / 220);
        gx = (dx / far) * k;
        gy = (dy / far) * k;
      } else if (state === "idle" || state === "ask") {
        if (t > dart.at) dart = { x: (Math.random() - 0.5) * 0.5, y: (Math.random() - 0.5) * 0.3, at: t + 0.8 + Math.random() * 2.6 };
        gx = dart.x;
        gy = dart.y;
      }
      const yaw = pull(sp.yaw, gx * (seen ? 26 : 10), 60, 13, dt), nod = pull(sp.nod, gy * (seen ? (state === "think" ? 5 : 13) : 6), 60, 13, dt), ex = pull(sp.ex, gx * 24, 420, 34, dt), ey = pull(sp.ey, gy * 19, 420, 34, dt), rad = Math.PI / 180;
      const x = pull(sp.x, held?.x ?? 0, 150, 11, dt), y = pull(sp.y, held?.y ?? 0, 190, 13, dt);
      if (y < 0 && !held) (sp.y.x = 0), (sp.tall.v -= Math.min(5, Math.abs(sp.y.v) * 0.9)), (sp.y.v = Math.abs(sp.y.v) * 0.16);
      const stretch = pull(sp.tall, Math.max(-0.12, Math.min(0.16, sp.y.v * 0.045)), 260, 11, dt), lean = pull(sp.lean, -sp.x.v * 7, 110, 9, dt);
      const px = root.position.x + x, py = root.position.y + Math.max(0, y);
      // How it moves in all, clip and springs, is what its fur and ears lag behind.
      const vx = (px - was.x) / dt, vy = (py - was.y) / dt;
      was = { x: px, y: py };
      // Its place on the page moves, so that no edge cuts it off.
      const unit = size / (tall * 1.2);
      el.style.transform = `translate(${(x * unit).toFixed(1)}px, ${(-Math.max(0, y) * unit).toFixed(1)}px)`;
      if (!bust) el.parentElement?.style.setProperty("--up", Math.min(1, py / tall).toFixed(3));
      el.parentElement?.style.setProperty("--off", `${(px * unit).toFixed(1)}px`);
      const drag = pull(sp.hang, vy, 70, 7, dt), flop = pull(sp.flop, vx + lean * 0.05, 70, 7, dt);
      look.wind.value.set(-flop * 0.5, -Math.max(-0.7, Math.min(0.7, drag * 0.42)), 0);
      if (trunk) {
        trunk.scale.x *= 1 - stretch * 0.55;
        trunk.scale.z *= 1 - stretch * 0.55;
        trunk.scale.y *= 1 + stretch;
        trunk.rotateOnAxis(Z, lean * rad);
      }
      if (guest) {
        const breath = guest.live || clips.size ? 0 : Math.sin(t * 2) * 0.012;
        body.scale.set(1 - stretch * 0.55 - breath * 0.5, 1 + stretch + breath, 1 - stretch * 0.55 - breath * 0.5);
        body.rotation.set(0, yaw * rad * (guest.live ? 0.3 : 1), lean * rad);
        guest.live?.(dt, t, { state, x: gx, y: gy, glad, held: !!held, still: false });
      }
      head?.rotateOnAxis(Y, yaw * rad).rotateOnAxis(X, nod * rad);
      // On a screen the eyes are pictures: they move over it, and close by getting flat.
      if (face) {
        const turn = eyes[0]?.rotation, over = ex / 24 + (turn?.y ?? 0) / rad / 24, down = ey / 19 + (turn?.x ?? 0) / rad / 19;
        face.position.x += Math.max(-1, Math.min(1, over)) * 0.11, face.position.y -= Math.max(-1, Math.min(1, down)) * 0.07;
        for (const e of eyes) e?.rotation.set(0, 0, 0);
      } else for (const e of eyes) e?.rotateOnAxis(Y, ex * rad).rotateOnAxis(X, ey * rad);
      ears.forEach((e, i) => e?.rotateOnAxis(Z, (i ? -1 : 1) * Math.max(-9, Math.min(48, drag * -16)) * rad));
      arms.forEach((e, i) => e?.rotateOnAxis(Z, (i ? 1 : -1) * Math.max(-34, Math.min(34, drag * 12)) * rad));
      if (t > blinkAt + 0.17) blinkAt = t + 1.6 + Math.random() * 4.2;
      const shut = t < blinkAt || state === "sleep" ? 0 : Math.sin(Math.min(1, (t - blinkAt) / 0.17) * Math.PI);
      if (face) for (const e of eyes) if (e) e.scale.y *= 1 - 0.93 * shut;
      for (const l of lids) if (l) l.rotation.x += (78 * rad - l.rotation.x) * shut;
      for (const w of wides) w.value += ((glad || held ? 1.28 : state === "think" ? 0.9 : 1.05) - w.value) * Math.min(1, dt * 5);
      look.time.value = t;
    }
    // Drawn larger than shown: hair is finer than a pixel.
    const { over, hairs } = EASE[quiet ? 0 : ease]!, px = pixels(), full = Math.round(px * (px > 500 ? Math.min(over, 1.5) : over));
    for (const f of furs) f.set(Math.max(4, Math.round(f.all * hairs)));
    if (el.height !== px) el.width = el.height = px;
    r!.setSize(full, full, false);
    r!.render(scene, cam);
    const c = el.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.clearRect(0, 0, px, px);
    c.drawImage(r!.domElement, 0, 0, full, full, 0, 0, px, px);
  }
  const one = { el, seen: true, last: performance.now() - 40, every: big ? 10 : size > 60 ? 30 : 60, draw };
  await r.compileAsync(scene, cam);
  draw(0.016, performance.now() / 1000);
  live.add(one);
  sight.observe(el);
  wake();
  return {
    state: (s) => ((state = s), wake()),
    tint: (hue) => (tint(hue), wake()),
    look: (on) => (follow = on),
    jump: (high = 1) => calm.matches || ((sp.y.v += 5.2 * high), (sp.y.x = Math.max(sp.y.x, 0.001)), (sp.tall.v -= 1.2), (petted = performance.now() / 1000 + 1.1)),
    pet: (by) => ((petted = performance.now() / 1000 + 0.9), (sp.lean.v += Math.max(-60, Math.min(60, by * 5)))),
    hold: (at) => (held = at && { x: at.x * tall * 1.2, y: at.y * tall * 1.2 }),
    drop: () => {
      live.delete(one);
      sight.unobserve(el);
      mix.stopAllAction();
      for (const o of own) o.dispose();
      guest?.drop();
    },
  };
}
