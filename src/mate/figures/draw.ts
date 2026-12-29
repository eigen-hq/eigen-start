// How each figure is drawn, on a sheet of 200 by 200 whose floor is at 186.
import type { Draw, Kind, Set } from "./rig.ts";
type S = Parameters<Draw>[1] & { /** The middle of its face. */ mid?: number };
const n = (x: number) => x.toFixed(1), FLOOR = 186, sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;

/** The shadow gets small and faint while it is in the air. */
function shade(set: Set, s: S, wide: number) {
  const up = Math.max(0, -s.y) / 60;
  set("shade", "transform", `translate(${n(100 + s.x)} ${FLOOR}) scale(${Math.max(0.3, 1 - up * 0.5).toFixed(3)} 1)`);
  set("shade", "rx", n(wide * (1 - s.tall * 0.6)));
  set("shade", "opacity", Math.max(0.1, 0.9 - up * 0.6).toFixed(2));
}
/** The whole figure: stretched from the floor, leaning, off its place. */
const stand = (set: Set, s: S, breath: number, hinge = FLOOR) => {
  const h = 1 + s.tall + breath, w = 1 - (s.tall + breath) * 0.7;
  set("all", "transform", `translate(${n(100 + s.x)} ${n(hinge + Math.min(8, s.y))}) rotate(${n(s.lean)}) scale(${w.toFixed(3)} ${h.toFixed(3)}) translate(-100 ${-hinge})`);
};
const breathe = (s: S, t: number, still: boolean) => (still ? 0 : sin(t * (s.doze > 0.5 ? 1.3 : 2.1) + s.seed) * (0.012 + s.doze * 0.018) + s.work * sin(t * 7) * 0.012);
function mouth(set: Set, s: S, x: number, y: number, wide: number, t: number) {
  const w = wide * (0.75 + 0.25 * Math.abs(s.smile)), c = s.smile * wide * 0.62, o = Math.max(0, s.open) * wide * 0.7 + (s.work > 0.5 ? Math.max(0, sin(t * 3)) * 0.6 : 0);
  set("mouth", "d", `M${n(x - w)} ${n(y)}Q${n(x)} ${n(y + c + o * 1.7)} ${n(x + w)} ${n(y)}Q${n(x)} ${n(y + c - o * 0.1)} ${n(x - w)} ${n(y)}Z`);
}
/** Eyes: open, or a glad or sleepy arch once they are shut. */
function eyes(set: Set, s: S, y: number, apart: number, wide: number, big = 1) {
  const shut = s.eye < 0.5, h = Math.max(0.09, Math.min(1.35, s.eye) * s.blink), up = s.doze > 0.5 ? 0.7 : -0.9;
  let d = "";
  for (const [p, k] of [["el", -1], ["er", 1]] as const) {
    const x = (s.mid ?? 100) + k * apart;
    set(p, "transform", `translate(${n(x)} ${y}) scale(${big.toFixed(2)} ${h.toFixed(3)})`);
    set(p, "opacity", shut ? "0" : "1");
    d += `M${n(x - wide)} ${n(y - up * wide * 0.5)}Q${n(x)} ${n(y + up * wide * 1.5)} ${n(x + wide)} ${n(y - up * wide * 0.5)}`;
  }
  set("lids", "d", shut ? d : "");
}
const cheeks = (set: Set, s: S) => set("cheeks", "opacity", Math.max(0, Math.min(0.75, s.blush * 0.75)).toFixed(2));
/** Zs that rise while it sleeps. */
function snore(set: Set, s: S, t: number, still: boolean) {
  for (const i of [0, 1]) {
    const p = still ? 0.45 + i * 0.3 : (t * 0.32 + i * 0.5) % 1;
    set(`z${i}`, "transform", `translate(${n(146 + p * 22 + sin(p * 6) * 4)} ${n(84 - p * 50)}) scale(${(0.5 + p * 0.7).toFixed(2)})`);
    set(`z${i}`, "opacity", (s.doze > 0.4 ? sin(p * Math.PI) : 0).toFixed(2));
  }
}

/** A drop of jelly: its skin runs after it, and drops circle it while it works. */
const blob: Draw = (set, s, t, still) => {
  shade(set, s, 56);
  stand(set, s, breathe(s, t, still));
  const N = 12, y0 = 120 + Math.min(0, s.y), pts: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU - Math.PI / 2, wob = still ? 0 : sin(t * 2.2 + i * 1.047 + s.seed) * (2 + s.work * 2.4) + sin(t * 3.1 - i * 1.571) * (0.9 + s.work);
    const drag = cos(a) * s.vx * -0.012 + sin(a) * Math.min(0, s.vy) * -0.012, r = 63 + wob + drag + (i === 0 ? 5 : 0);
    const y = y0 + sin(a) * r * 0.99;
    pts.push([100 + cos(a) * r * (y > 150 ? 1.08 : 1), Math.min(FLOOR - 1 + Math.min(0, s.y), y + (y > 150 ? 5 : 0))]);
  }
  const at = (i: number) => pts[(i + N) % N]!;
  let d = `M${n(at(0)[0])} ${n(at(0)[1])}`;
  for (let i = 0; i < N; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  set("skin", "d", `${d}Z`);
  set("skin2", "d", `${d}Z`);
  set("face", "transform", `translate(${n(s.lx * 11)} ${n(s.ly * 8 + Math.min(0, s.y))})`);
  set("shine", "transform", `translate(${n(-s.lx * 4)} ${n(-s.ly * 3 + Math.min(0, s.y))})`);
  eyes(set, s, 116, 20, 8);
  mouth(set, s, 100, 133, 9, t);
  cheeks(set, s);
  for (const i of [0, 1, 2]) {
    const a = t * 2.6 + (i * TAU) / 3, k = Math.max(0, Math.min(1, s.work));
    set(`d${i}`, "transform", `translate(${n(100 + cos(a) * 82 * k)} ${n(112 + sin(a) * 26 * k - k * 12)}) scale(${(k * (0.75 + 0.35 * sin(a))).toFixed(2)})`);
    set(`d${i}`, "opacity", k > 0.05 ? "1" : "0");
  }
  snore(set, s, t, still);
};

/** A ball of fur: every hair swings after what it does. */
const hairs = (count: number, r: number, long: number) => Array.from({ length: count }, (_, i) => {
  const k = (sin(i * 127.1) * 43758.5) % 1, a = ((i + k * 0.5) / count) * TAU;
  return { a, r: r + k * 3, l: long * (0.8 + Math.abs(k) * 0.45), p: k * 6 };
});
const outer = hairs(64, 50, 23), inner = hairs(40, 34, 18);
function fur(list: typeof outer, s: S, t: number, still: boolean, up: number) {
  let d = "";
  for (const { a, r, l, p } of list) {
    const c = cos(a), q = sin(a), wind = still ? 0 : sin(t * 2.4 + p + a * 2) * 3 + s.work * sin(t * 16 + p * 3) * 1.6, w = 5.4;
    const x = 100 + c * r, y = 122 + q * r + up, tx = 100 + c * (r + l) - s.vx * 0.035 + wind * -q - s.lean * 0.25, ty = 122 + q * (r + l) + up - Math.min(300, Math.max(-300, s.vy)) * 0.03 + wind * c + 5;
    d += `M${n(x - q * w)} ${n(y + c * w)}Q${n((x + tx) / 2 - q * 4 + c * 3)} ${n((y + ty) / 2 + c * 4 + q * 3)} ${n(tx)} ${n(ty)}Q${n((x + tx) / 2 + q * 2 + c * 3)} ${n((y + ty) / 2 - c * 2 + q * 3)} ${n(x + q * w)} ${n(y - c * w)}Z`;
  }
  return d;
}
const fluff: Draw = (set, s, t, still) => {
  shade(set, s, 50);
  stand(set, s, breathe(s, t, still));
  const up = Math.min(0, s.y);
  set("fur", "d", fur(outer, s, t, still, up));
  set("fur2", "d", fur(inner, s, t, still, up));
  set("ball", "transform", `translate(0 ${n(up)})`);
  const tap = still ? 0 : s.work * Math.max(0, sin(t * 9)) * 6;
  set("fl", "transform", `translate(${n(82 - s.vx * 0.01)} ${n(181 + up * 0.86)}) rotate(${n(-tap)})`);
  set("fr", "transform", `translate(${n(118 - s.vx * 0.01)} ${n(181 + up * 0.86)}) rotate(${n(tap)})`);
  set("face", "transform", `translate(${n(s.lx * 6)} ${n(s.ly * 5 + up)})`);
  eyes(set, s, 112, 19, 12, s.eye > 1 ? 1 + (s.eye - 1) * 0.4 : 1);
  for (const p of ["el", "er"])    set(`${p}p`, "transform", `translate(${n(s.lx * 5.5)} ${n(s.ly * 5.5)})`);
  mouth(set, s, 100, 137, 7.5, t);
  cheeks(set, s);
  for (const [p, x, k, a] of [["al", 52, -1, s.left], ["ar", 148, 1, s.right]] as const) {
    const w = still ? 0 : s.wave * sin(t * 9) * 20 * (k > 0 ? 1 : 0) + s.work * sin(t * 13 + k) * 14;
    set(p, "transform", `translate(${x} ${n(132 + up)}) rotate(${n(k * (-130 * a + 18) + w)})`);
  }
  snore(set, s, t, still);
};

/** A little laptop on two legs: its lid is its head, half shut while it sleeps. */
const flip: Draw = (set, s, t, still) => {
  shade(set, s, 44);
  const up = Math.min(0, s.y), b = breathe(s, t, still), sit = s.doze * 22, hip = 158 + up + sit - (s.tall + b) * 26;
  set("body", "transform", `translate(${n(100 + s.x)} ${n(hip)}) rotate(${n(s.lean * 0.7)})`);
  const lid = (1 - s.doze * 0.5) * (1 + s.tall * 0.5 + b);
  set("lid", "transform", `skewX(${n(-s.lean * 0.5 - s.vx * 0.012)}) scale(${(1 - s.tall * 0.25).toFixed(3)} ${lid.toFixed(3)})`);
  set("face", "transform", `translate(${n(s.lx * 10)} ${n(s.ly * 7)})`);
  eyes(set, { ...s, mid: 0 }, -52, 20, 8);
  mouth(set, s, 0, -34, 9, t);
  cheeks(set, s);
  const cx = 100 + s.x;
  for (const [i, k] of [[0, -1], [1, 1]] as const) {
    const a = k < 0 ? s.left : s.right, w = still ? 0 : (k > 0 ? s.wave * sin(t * 9) * 10 : 0);
    const type = still ? 0 : s.work * Math.max(0, sin(t * 15 + (k > 0 ? 0 : 2.4))) * 7;
    // Hanging at its side, up in the air, or on its own keys.
    const hx = cx + k * (68 * (1 - s.work) + 24 * s.work) * (1 + a * 0.12) + w - s.vx * 0.03, hy = hip + (22 - a * 88) * (1 - s.work) + (3 - type) * s.work - s.doze * 6;
    const sx = cx + k * 50, sy = hip + 4;
    set(`arm${i}`, "d", `M${n(sx)} ${n(sy)}Q${n((sx + hx) / 2 + k * 16)} ${n((sy + hy) / 2 + 9 * (1 - a))} ${n(hx)} ${n(hy)}`);
    set(`hand${i}`, "transform", `translate(${n(hx)} ${n(hy)})`);
    const dance = still ? 0 : s.work * Math.max(0, sin(t * 6 + (k > 0 ? 0 : Math.PI))) * 4, fx = 100 + s.x * 0.8 + k * (18 + s.doze * 16), fy = 181 + up * 0.72 - dance;
    set(`leg${i}`, "d", `M${n(cx + k * 18)} ${n(hip + 8)}Q${n((cx + k * 18 + fx) / 2 + k * (3 + s.doze * 12))} ${n((hip + fy) / 2 + 3)} ${n(fx)} ${n(fy)}`);
    set(`foot${i}`, "transform", `translate(${n(fx + k * 3)} ${n(fy)})`);
  }
  snore(set, s, t, still);
};

/** One line that never breaks: it rises from the floor to a little fellow and turns into what it means. */
type P = [number, number];
const COUNT = 110;
/** A path's corners, rounded and dealt out evenly. */
function spread(corners: P[]): P[] {
  const fine: P[] = [];
  for (let i = 0; i < corners.length - 1; i++) {
    const [a, b, c, e] = [corners[Math.max(0, i - 1)]!, corners[i]!, corners[i + 1]!, corners[Math.min(corners.length - 1, i + 2)]!];
    for (let u = 0; u < 1; u += 0.05) {
      const f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * u ** 3);
      fine.push([f(0), f(1)]);
    }
  }
  fine.push(corners.at(-1)!);
  const far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]));
  const out: P[] = [];
  for (let i = 0, j = 0; i < COUNT; i++) {
    const at = (far.at(-1)! * i) / (COUNT - 1);
    while (j < far.length - 2 && far[j + 1]! < at) j++;
    const u = (at - far[j]!) / (far[j + 1]! - far[j]! || 1), a = fine[j]!, b = fine[j + 1]!;
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return out;
}
const L: P = [6, 184], R: P = [194, 184];
const SHAPES = {
  self: spread([L, [40, 184], [62, 180], [62, 150], [58, 110], [72, 72], [100, 60], [128, 72], [142, 110], [138, 150], [138, 180], [160, 184], R]),
  wave: spread([L, [40, 184], [62, 180], [62, 150], [58, 110], [72, 72], [100, 60], [126, 70], [139, 100], [152, 92], [160, 58], [168, 44], [173, 58], [166, 92], [148, 122], [138, 150], [138, 180], [160, 184], R]),
  work: spread([L, [34, 184], [58, 172], [60, 120], [92, 92], [124, 116], [112, 158], [78, 150], [76, 104], [112, 76], [146, 104], [142, 156], [108, 172], [96, 140], [122, 118], [150, 150], [160, 182], R]),
  heart: spread([L, [60, 184], [94, 180], [70, 142], [44, 112], [46, 80], [72, 66], [94, 80], [100, 96], [106, 80], [128, 66], [154, 80], [156, 112], [130, 142], [106, 180], [140, 184], R]),
  doze: spread([L, [36, 184], [56, 178], [70, 156], [100, 146], [130, 156], [144, 178], [164, 184], R]),
};
const lines = new WeakMap<Set, P[]>();
const line: Draw = (set, s, t, still) => {
  const to = s.doze > 0.5 ? SHAPES.doze : s.work > 0.5 ? SHAPES.work : s.blush > 0.8 && s.y > -8 && s.left > 0.5 ? SHAPES.heart : s.right > 0.5 ? SHAPES.wave : SHAPES.self;
  let now = lines.get(set);
  if (!now) lines.set(set, (now = to.map(([x, y]) => [x, y] as P)));
  const up = Math.min(0, s.y), out: P[] = [];
  for (let i = 0; i < COUNT; i++) {
    const p = now[i]!, q = to[i]!, k = still ? 1 : 0.1 + 0.08 * sin((i / COUNT) * Math.PI);
    p[0] += (q[0] - p[0]) * k;
    p[1] += (q[1] - p[1]) * k;
    const tall = Math.max(0, FLOOR - p[1]) / 126, w = still ? 0 : sin(t * 2.4 + i * 0.16) * (0.7 + s.work * 2) + (s.wave > 0.4 && p[0] > 138 ? sin(t * 9) * 5 * tall : 0);
    out.push([p[0] + w * tall + (s.x + s.lean * 1.1 - s.vx * 0.02) * tall, p[1] + (s.tall * -60 + up) * tall + (still ? 0 : sin(t * 2 + i * 0.05) * 1.4 * tall)]);
  }
  set("line", "d", `M${out.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`);
  const hides = Math.max(0, 1 - s.work * 1.3), low = s.doze * 60;
  set("face", "transform", `translate(${n(s.lx * 13 + s.x + s.lean * 0.8)} ${n(s.ly * 9 + low + up - s.tall * 40)})`);
  set("face", "opacity", hides.toFixed(2));
  eyes(set, s, 104, 13, 6);
  mouth(set, s, 100, 121, 8, t);
  snore(set, s, t, still);
};
export const DRAWS: Record<Exclude<Kind, "face">, Draw> = { blob, fluff, flip, line };
