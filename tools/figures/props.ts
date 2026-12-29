// What stands beside a figure around a feast, modelled here and kept as
// pictures (props.cjs): one look for every kind of figure, and nothing to
// draw on the page. props.html?f=<feast> shows one.
import * as THREE from "three";

const V = (x: number, y: number) => new THREE.Vector2(x, y);
const mat = (color: THREE.ColorRepresentation, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, ...o });
const gold = (o = {}) => mat("#ffc654", { metalness: 0.72, roughness: 0.27, clearcoat: 0.6, ...o });
const at = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => (o.position.set(x, y, z), o.rotation.set(rx, ry, rz), o);
const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => new THREE.Mesh(g, m);
const all = (...o: THREE.Object3D[]) => new THREE.Group().add(...o);
const ball = (r: number, m: THREE.Material) => mesh(new THREE.SphereGeometry(r, 64, 48), m);
const lathe = (p: [number, number][], m: THREE.Material, soft = true) => mesh(new THREE.LatheGeometry(soft ? new THREE.SplineCurve(p.map(([x, y]) => V(x, y))).getPoints(80) : p.map(([x, y]) => V(x, y)), 96), m);
const tube = (p: [number, number, number][], r: number, m: THREE.Material) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), 48, r, 12), m);
const rnd = ((a) => () => ((a = (a * 16807) % 2147483647) / 2147483647))(77);
function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
const burns = (c: string) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const glows = (c: string, k: number) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k });
const lit = (c: string, power: number, x: number, y: number, z: number) => at(new THREE.PointLight(c, power, 0, 1.6), x, y, z);
const egg = (m: THREE.Material, k = 1) => {
  const p: [number, number][] = [];
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI, y = -Math.cos(a); p.push([Math.sin(a) * (0.74 - 0.13 * y), y]); }
  const e = lathe(p, m, false);
  e.scale.setScalar(k);
  return e;
};
function flame(k = 1) {
  const f = lathe([[0, 0], [0.13, 0.1], [0.17, 0.24], [0.09, 0.46], [0, 0.72]], burns("#ff9d1c")), i = lathe([[0, 0], [0.07, 0.08], [0.09, 0.17], [0.04, 0.3], [0, 0.42]], burns("#ffe985"));
  i.position.set(0, 0.04, 0.1);
  const g = all(f, i);
  g.scale.setScalar(k);
  return g;
}
function flower(r: number, petals: number, c: string, heart: string, rows = 1) {
  const g = new THREE.Group();
  for (let k = 0; k < rows; k++) for (let i = 0; i < petals; i++) {
    const p = ball(1, mat(c, { roughness: 0.65, sheen: 0.6, side: THREE.DoubleSide })), a = ((i + k / 2) / petals) * Math.PI * 2, q = 1 - k / (rows + 0.6);
    p.scale.set(r * 0.42 * q, r * 0.13, r * 0.24 * q + r * 0.05);
    g.add(at(p, Math.cos(a) * r * 0.56 * q, k * r * 0.15, Math.sin(a) * r * 0.56 * q, 0, -a, 0.25 + k * 0.22));
  }
  const h = ball(r * (rows > 1 ? 0.2 : 0.26), mat(heart, { roughness: 0.8 }));
  g.add(at(h, 0, rows * r * 0.13, 0));
  return g;
}
const leaf = (l: number, w: number, c: string) => { const m = ball(1, mat(c, { roughness: 0.55 })); m.scale.set(l, 0.02, w); return m; };
const tassel = (c: string, l: number) => { const g = all(ball(0.075, gold())); for (let i = 0; i < 26; i++) { const a = rnd() * 7, r = 0.055 * Math.sqrt(rnd()); g.add(tube([[r * Math.cos(a), 0, r * Math.sin(a)], [r * 1.5 * Math.cos(a), -l * 0.5, r * 1.5 * Math.sin(a)], [r * 1.7 * Math.cos(a), -l, r * 1.7 * Math.sin(a)]], 0.012, mat(c, { roughness: 0.6 }))); } return g; };
function bow(m: THREE.Material, k: number) {
  const g = all(ball(0.13, m));
  for (const s of [-1, 1]) {
    const l = mesh(new THREE.TorusGeometry(0.26, 0.085, 20, 48), m);
    l.scale.set(1.25, 0.72, 1.5);
    g.add(at(l, s * 0.33, 0.12, 0, 0, 0, s * 0.35), tube([[0, 0, 0], [s * 0.2, -0.1, 0.14], [s * 0.42, -0.34, 0.2]], 0.055, m));
  }
  g.scale.setScalar(k);
  return g;
}
const bowl = (m: THREE.Material, r = 0.8, h = 0.5) => lathe([[0, 0], [r * 0.45, 0], [r * 0.5, 0.03], [r * 0.82, h * 0.45], [r, h], [r * 0.95, h + 0.015], [r * 0.78, h * 0.5], [0, 0.12]], m);
function pumpkin(m: THREE.Material) {
  const g = new THREE.SphereGeometry(1, 220, 140), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), rib = 1 - 0.1 * Math.pow(Math.abs(Math.cos(a * 5)), 5), dip = 1 - 0.35 * Math.exp(-((x * x + z * z) / 0.09)) * Math.sign(y) * Math.sign(y);
    p.setXYZ(i, x * rib, y * 0.78 * dip, z * rib);
  }
  g.computeVertexNormals();
  const o = all(mesh(g, m), tube([[0, 0.45, 0], [0.02, 0.72, 0], [0.14, 0.95, 0.05]], 0.09, mat("#6c7a34", { roughness: 0.8 })));
  return o;
}

const MAKE: Record<string, () => THREE.Object3D> = {
  "new-year": () => {
    const t = paint(512, 512, (c) => { c.fillStyle = "#27398f"; c.fillRect(0, 0, 512, 512); c.fillStyle = "#ffcf4a"; for (let i = 0; i < 40; i++) { const x = (i * 97) % 512, y = (i * 173) % 512, r = 7 + (i % 3) * 5; c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, q = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.fill(); } });
    const r = (h: number) => all(at(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.95, 64), mat("#fff", { map: t, clearcoat: 1, roughness: 0.35 })), 0, h), at(mesh(new THREE.ConeGeometry(0.33, 0.46, 64), mat("#e23b4e", { clearcoat: 1, roughness: 0.3 })), 0, h + 0.7), at(ball(0.06, gold()), 0, h + 0.95), at(mesh(new THREE.CylinderGeometry(0.248, 0.248, 0.09, 64), gold()), 0, h - 0.4), at(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 16), mat("#d9ab70", { roughness: 0.8 })), 0.2, h - 0.75, -0.2));
    const u = r(0.7), v = r(0.7); v.scale.setScalar(0.74);
    const cup = lathe([[0.36, -1.1], [0.42, -1.08], [0.5, -0.25], [0.52, -0.22], [0.47, -0.22], [0.36, -1.02], [0, -1.02]], mat("#e23b4e", { clearcoat: 1, roughness: 0.3 }), false);
    return all(at(u, 0.12, 0, 0, 0, 0, -0.14), at(v, -0.2, -0.05, 0.1, 0, 0.6, 0.24), cup);
  },
  "christmas-orthodox": () => {
    const s = new THREE.Shape();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, q = k % 2 ? 0.4 : k % 4 ? 0.72 : 1.05; s[k ? "lineTo" : "moveTo"](Math.sin(a) * q, Math.cos(a) * q); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelOffset: -0.2, bevelSegments: 1 });
    return all(at(mesh(g, gold({ flatShading: true, roughness: 0.3 })), 0, 0.1, 0), at(ball(0.13, mat("#c9203a", { clearcoat: 1, roughness: 0.15 })), 0, 0.1, 0.23));
  },
  "lunar-new-year": () => {
    const g = new THREE.SphereGeometry(1, 240, 90), p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - 0.035 * Math.abs(Math.sin(a * 12)); p.setXYZ(i, p.getX(i) * k * 0.98, p.getY(i) * 0.72, p.getZ(i) * k * 0.98); }
    g.computeVertexNormals();
    const cap = (y: number) => at(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.15, 64), gold()), 0, y);
    const o = all(mesh(g, mat("#d5141f", { roughness: 0.42, sheen: 0.5, emissive: "#ff3a10", emissiveIntensity: 0.32 })), cap(0.7), cap(-0.7), at(mesh(new THREE.TorusGeometry(0.17, 0.026, 16, 48), gold()), 0, 0.92), at(tassel("#e8b13c", 0.62), 0, -0.84));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI, w = mesh(new THREE.TorusGeometry(0.985, 0.011, 8, 120), gold()); w.scale.y = 0.725; w.rotation.y = a; o.add(w); }
    return at(o, 0, 0.35);
  },
  carnival: () => {
    const t = paint(512, 512, (c) => { ["#ff5d73", "#ffd24a", "#38b6e8", "#fff6e8"].forEach((f, i) => { c.fillStyle = f; for (let k = 0; k < 2; k++) { const y = (i + k * 4) * 64; c.beginPath(); c.moveTo(0, y); c.lineTo(512, y + 128); c.lineTo(512, y + 192); c.lineTo(0, y + 64); c.fill(); c.beginPath(); c.moveTo(0, y - 512); c.lineTo(512, y - 384); c.lineTo(512, y - 320); c.lineTo(0, y - 448); c.fill(); } }); });
    const o = all(mesh(new THREE.ConeGeometry(0.72, 1.6, 96), mat("#fff", { map: t, clearcoat: 0.6, roughness: 0.4 }))), fluff = (x: number, y: number, z: number, r: number, c: string) => { for (let i = 0; i < 240; i++) { const a = i * 2.39996, h = 1 - (2 * i + 1) / 240, q = Math.sqrt(1 - h * h); o.add(at(mesh(new THREE.ConeGeometry(0.035, r, 5), mat(c, { roughness: 0.9 })), x + Math.cos(a) * q * r * 0.5, y + h * r * 0.5, z + Math.sin(a) * q * r * 0.5)); o.children.at(-1)!.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * q, h, Math.sin(a) * q)); } };
    fluff(0, 0.86, 0, 0.24, "#ffd24a");
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, b = ball(0.12, mat("#fff6e8", { roughness: 0.9 })); o.add(at(b, Math.cos(a) * 0.7, -0.79, Math.sin(a) * 0.7)); }
    return at(o, 0, 0, 0, 0.05, 0.5, -0.12);
  },
  holi: () => {
    const heap = (c: string, x: number, z: number, k: number) => {
      const g = new THREE.ConeGeometry(0.72, 0.62, 160, 60), p = g.attributes.position!;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)), n = (rnd() - 0.5) * 0.022; p.setXYZ(i, p.getX(i) * (1 + n), y - Math.exp(-r * 9) * 0.13 + n, p.getZ(i) * (1 + n)); }
      g.computeVertexNormals();
      const o = all(bowl(mat("#b4603a", { roughness: 0.75 })), at(mesh(g, mat(c, { roughness: 1, sheen: 1, sheenColor: new THREE.Color(c) })), 0, 0.74));
      o.scale.setScalar(k);
      return at(o, x, -0.7, z);
    };
    return all(heap("#ff2f86", 0, 0.45, 0.78), heap("#ffc21a", -0.62, -0.35, 0.72), heap("#2f7df0", 0.62, -0.35, 0.72));
  },
  nowruz: () => {
    const o = all(at(bowl(mat("#f4efe4", { clearcoat: 1, roughness: 0.2 }), 0.86, 0.5), 0, -0.9)), greens = ["#5fae35", "#79c244", "#4a9a2c"].map((c) => mat(c, { roughness: 0.6 }));
    for (let i = 0; i < 420; i++) { const a = rnd() * 6.283, r = 0.72 * Math.sqrt(rnd()), h = 0.85 + rnd() * 0.35, b = 0.12 + r * 0.22, x = Math.cos(a) * r, z = Math.sin(a) * r; o.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, -0.55, z), new THREE.Vector3(x * 1.05, -0.5 + h * 0.6, z * 1.05), new THREE.Vector3(x + Math.cos(a) * b, -0.5 + h, z + Math.sin(a) * b)), 8, 0.02, 5), greens[i % 3]!)); }
    const red = mat("#d3263c", { roughness: 0.35, sheen: 0.8 }), band = mesh(new THREE.TorusGeometry(0.79, 0.055, 16, 96), red);
    band.scale.z = 2; band.rotation.x = Math.PI / 2;
    return o.add(at(band, 0, -0.16, 0, Math.PI / 2), at(bow(red, 0.72), 0, -0.14, 0.86)), o;
  },
  easter: () => {
    const t = (a: string, b: string, d: string) => paint(1024, 512, (c) => { c.fillStyle = a; c.fillRect(0, 0, 1024, 512); c.fillStyle = b; c.fillRect(0, 190, 1024, 130); c.fillStyle = d; c.fillRect(0, 176, 1024, 12); c.fillRect(0, 322, 1024, 12); for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(i * 64 + 32, 255, 21, 0, 7); c.fill(); } c.lineWidth = 12; c.strokeStyle = b; for (const y of [125, 390]) { c.beginPath(); for (let i = 0; i <= 64; i++) c.lineTo(i * 16, y + (i % 4 < 2 ? (i % 4) * 22 : (4 - (i % 4)) * 22)); c.stroke(); } });
    const m = (x: THREE.Texture) => mat("#fff", { map: x, clearcoat: 1, clearcoatRoughness: 0.12, roughness: 0.4 });
    return all(at(egg(m(t("#7cc7ee", "#fff4d6", "#ff7f9e")), 0.92), 0.28, 0.08, 0, 0.1, 0.4, -0.16), at(egg(m(t("#ffd763", "#ff8fab", "#ffffff")), 0.66), -0.62, -0.2, 0.42, 0.1, 0.2, 0.3));
  },
  "easter-orthodox": () => {
    const m = () => mat("#b80d1c", { clearcoat: 1, clearcoatRoughness: 0.04, roughness: 0.28 }), cup = at(lathe([[0, -0.2], [0.42, -0.2], [0.44, -0.15], [0.2, -0.05], [0.18, 0.1], [0.46, 0.32], [0.56, 0.62], [0.53, 0.63], [0.4, 0.34], [0, 0.2]], gold()), 0.26, -0.85);
    return all(cup, at(egg(m(), 0.8), 0.26, 0.24, 0), at(egg(m(), 0.66), -0.7, -0.62, 0.35, 0.3, 0, 1.35));
  },
  songkran: () => {
    const silver = mat("#eef1f5", { metalness: 1, roughness: 0.2 }), o = all(at(bowl(silver, 1, 0.66), 0, -0.62), at(mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.16, 64), silver), 0, -0.66), at(mesh(new THREE.CircleGeometry(0.93, 96), mat("#5cc4ea", { roughness: 0.03, clearcoat: 1, metalness: 0.1 })), 0, -0.04, 0, -Math.PI / 2));
    for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; o.add(at(ball(0.05, silver), Math.cos(a) * 0.99, 0.045, Math.sin(a) * 0.99)); }
    o.add(at(flower(0.36, 5, "#fff7ea", "#ffc53a"), -0.28, 0.03, 0.34), at(flower(0.33, 5, "#ff8fb4", "#ffd24a"), 0.4, 0.03, 0.06), at(flower(0.25, 5, "#fff7ea", "#ffc53a"), -0.1, 0.02, -0.4));
    return o;
  },
  midsummer: () => {
    const o = new THREE.Group(), c = [["#ffffff", "#ffc928"], ["#5b7ff0", "#26348f"], ["#ff86ad", "#ffd95c"], ["#ffd23f", "#d98a12"]] as const;
    for (let i = 0; i < 150; i++) { const a = rnd() * 6.283, l = leaf(0.2, 0.065, ["#4e9a3a", "#6db54c", "#3c7f35"][i % 3]!); o.add(at(l, Math.cos(a) * (0.8 + rnd() * 0.16), Math.sin(a) * (0.8 + rnd() * 0.16), (rnd() - 0.5) * 0.16, rnd() * 3, rnd() * 3, a + 1.57 + (rnd() - 0.5))); }
    o.add(mesh(new THREE.TorusGeometry(0.85, 0.07, 12, 90), mat("#4d7a34", { roughness: 0.9 })));
    for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.283, [p, h] = c[i % 4]!, f = flower(i % 2 ? 0.25 : 0.31, i % 2 ? 9 : 12, p, h); o.add(at(f, Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.14, Math.PI / 2 - 0.1, a, 0)); }
    return at(o, 0, 0, 0, -0.22, 0.12, 0);
  },
  "eid-al-fitr": () => {
    const o = new THREE.Group(), brass = () => gold({ roughness: 0.3 }), n = 6, cs = ["#e8344e", "#1f9ed8", "#f3a712", "#2fae6b", "#8d4fd0", "#e8344e"];
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * 6.283, p = all(mesh(new THREE.BoxGeometry(0.46, 0.78, 0.02), new THREE.MeshPhysicalMaterial({ color: cs[i], emissive: cs[i], emissiveIntensity: 0.65, roughness: 0.1, clearcoat: 1 })));
      for (const s of [-0.12, 0.12]) p.add(at(mesh(new THREE.BoxGeometry(0.022, 0.78, 0.045), brass()), s, 0, 0.01));
      p.add(at(mesh(new THREE.TorusGeometry(0.13, 0.017, 8, 40), brass()), 0, 0, 0.025), at(ball(0.05, glows("#ffe9a8", 1.6)), 0, 0, 0.02));
      o.add(at(p, Math.sin(a) * 0.45, -0.1, Math.cos(a) * 0.45, 0, a, 0));
      const b = (i / n) * 6.283; o.add(at(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.86, 16), brass()), Math.sin(b) * 0.51, -0.1, Math.cos(b) * 0.51));
    }
    const six = (a: number, b: number, h: number, y: number) => at(mesh(new THREE.CylinderGeometry(a, b, h, 6, 1), gold({ flatShading: true, roughness: 0.3 })), 0, y);
    o.add(six(0.6, 0.6, 0.09, 0.34), six(0.6, 0.6, 0.09, -0.54), six(0.52, 0.72, 0.16, -0.66), at(lathe([[0.54, 0], [0.5, 0.14], [0.36, 0.34], [0.13, 0.46], [0.1, 0.56], [0.13, 0.6], [0, 0.66]], brass()), 0, 0.38), at(mesh(new THREE.TorusGeometry(0.15, 0.028, 12, 48), brass()), 0, 1.18), lit("#ffcf70", 2, 0, 0, 1.1));
    return at(o, 0, -0.15, 0, 0, 0.18, 0);
  },
  "eid-al-adha": () => {
    const o = new THREE.Group(), box = lathe([[0, -0.75], [0.82, -0.75], [0.86, -0.71], [0.88, -0.2], [0.83, -0.2], [0.81, -0.62], [0, -0.62]], mat("#0e7a6b", { clearcoat: 0.7, roughness: 0.35 }), false), rim = at(mesh(new THREE.TorusGeometry(0.875, 0.03, 16, 96), gold()), 0, -0.22, 0, Math.PI / 2);
    const lid = all(at(lathe([[0, 0.08], [0.88, 0.06], [0.92, 0.02], [0.92, -0.14], [0.88, -0.14]], mat("#0e7a6b", { clearcoat: 0.7, roughness: 0.35, side: THREE.DoubleSide }), false), 0, 0), at(mesh(new THREE.TorusGeometry(0.915, 0.024, 16, 96), gold()), 0, -0.13, 0, Math.PI / 2));
    for (let i = 0; i < 8; i++) lid.add(at(ball(0.055, gold()), Math.cos((i / 8) * 6.283) * 0.6, 0.07, Math.sin((i / 8) * 6.283) * 0.6));
    const star = new THREE.Shape(); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, q = k % 2 ? 0.27 : 0.38; star[k ? "lineTo" : "moveTo"](Math.sin(a) * q, Math.cos(a) * q); }
    lid.add(at(mesh(new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelSize: 0.015, bevelThickness: 0.015 }), gold()), 0, 0.075, 0, -Math.PI / 2));
    const sweet = (x: number, z: number, y: number, r: number) => { const s = all(ball(0.24, mat("#d8923a", { roughness: 0.55, clearcoat: 0.5 }))); s.children[0]!.scale.y = 0.72; for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, h = rnd() * 0.14; s.add(at(mesh(new THREE.DodecahedronGeometry(0.03), mat("#8fbf4a", { roughness: 0.8 })), Math.cos(a) * h, 0.17 - h * 0.25, Math.sin(a) * h)); } return at(s, x, y, z, 0, r); };
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; o.add(sweet(Math.cos(a) * 0.53, Math.sin(a) * 0.53, -0.18, a)); }
    return o.add(box, rim, sweet(0, 0, -0.1, 0), sweet(0.28, 0.2, 0.1, 1), at(lid, -0.5, 0.18, -0.78, 1.18, 0, 0.12)), o;
  },
  "rosh-hashanah": () => {
    const skin = paint(1024, 512, (c) => { const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#e8b53a"); g.addColorStop(0.2, "#d9341f"); g.addColorStop(0.75, "#b81220"); g.addColorStop(1, "#d98a2a"); c.fillStyle = g; c.fillRect(0, 0, 1024, 512); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(255,${190 + rnd() * 50},120,${0.06 + rnd() * 0.12})`; c.fillRect(rnd() * 1024, rnd() * 512, 2.5, 26 + rnd() * 70); } });
    const apple = all(lathe([[0, -0.58], [0.16, -0.64], [0.42, -0.5], [0.66, -0.05], [0.66, 0.3], [0.42, 0.56], [0.15, 0.5], [0, 0.36]], mat("#fff", { map: skin, clearcoat: 1, clearcoatRoughness: 0.1, roughness: 0.35 })), tube([[0, 0.38, 0], [0.02, 0.6, 0], [0.1, 0.78, 0]], 0.035, mat("#5e4024", { roughness: 0.9 })), at(leaf(0.24, 0.1, "#5da43a"), 0.27, 0.68, 0.02, 0.3, 0.2, 0.35));
    const jar = all(lathe([[0, -0.6], [0.44, -0.6], [0.53, -0.5], [0.54, 0.12], [0.42, 0.3], [0, 0.3]], mat("#f09a12", { roughness: 0.05, clearcoat: 1, emissive: "#c96a00", emissiveIntensity: 0.35 })), at(mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 64), mat("#fdf3df", { clearcoat: 1, roughness: 0.3 })), 0, 0.33), at(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 16), mat("#c98d4f", { roughness: 0.7 })), 0.1, 0.72, 0, 0, 0, -0.24));
    for (let i = 0; i < 5; i++) jar.add(at(mesh(new THREE.TorusGeometry(0.1 + 0.05 * Math.sin((i / 4) * 3.14), 0.035, 12, 40), mat("#c98d4f", { roughness: 0.7 })), 0.24 + i * 0.018, 1.2 + i * 0.075, 0, Math.PI / 2, 0.24, 0));
    return all(at(jar, 0.46, -0.1, -0.2), at(apple, -0.52, -0.1, 0.3, 0, 0, 0.08));
  },
  "mid-autumn": () => {
    const cake = (k: number) => {
      const s = new THREE.Shape(); for (let i = 0; i <= 160; i++) { const a = (i / 160) * 6.283, q = 0.78 + 0.055 * Math.abs(Math.cos(a * 6)); s[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); }
      const crust = (c = "#c9782c") => mat(c, { roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.35 }), o = all(at(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 8 }), crust()), 0, 0, 0, -Math.PI / 2));
      const ring = (r: number, w: number) => o.add(at(mesh(new THREE.TorusGeometry(r, w, 12, 90), crust("#a85c1c")), 0, 0.4, 0, Math.PI / 2));
      ring(0.66, 0.032); ring(0.2, 0.03);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, p = mesh(new THREE.TorusGeometry(0.13, 0.027, 10, 40), crust("#a85c1c")); p.scale.set(1.25, 0.8, 1); o.add(at(p, Math.cos(a) * 0.42, 0.405, Math.sin(a) * 0.42, Math.PI / 2, 0, a)); }
      o.scale.setScalar(k); return o;
    };
    const moon = all(at(mesh(new THREE.SphereGeometry(0.5, 64, 48), new THREE.MeshStandardMaterial({ color: "#ffeeb0", emissive: "#ffd980", emissiveIntensity: 0.75, roughness: 0.8 })), 0, 0));
    for (let i = 0; i < 9; i++) { const y = -0.4 + i * 0.1; moon.add(at(mesh(new THREE.TorusGeometry(Math.sqrt(0.25 - y * y) + 0.004, 0.008, 8, 80), mat("#e0a94a")), 0, y, 0, Math.PI / 2)); }
    moon.add(at(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 48), mat("#b3202c", { roughness: 0.4 })), 0, 0.5), at(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 48), mat("#b3202c", { roughness: 0.4 })), 0, -0.5));
    return all(at(cake(1), -0.2, -0.85, 0.3), at(cake(0.78), -0.32, -0.4, 0.24, 0, 0.3, 0), at(moon, 0.62, 0.42, -0.5));
  },
  diwali: () => {
    const clay = mat("#b8552b", { roughness: 0.7 }), g = new THREE.LatheGeometry(new THREE.SplineCurve([V(0, -0.42), V(0.4, -0.42), V(0.72, -0.2), V(0.92, 0.12), V(0.84, 0.12), V(0.62, -0.1), V(0, -0.22)]).getPoints(80), 120), p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + 0.42 * Math.exp(-(a * a) / 0.1) * Math.max(0, Math.hypot(x, z) - 0.2); p.setX(i, x * (1 + (k - 1) * 0.1)); p.setZ(i, z * k); p.setY(i, p.getY(i) + (k - 1) * 0.16); }
    g.computeVertexNormals();
    const o = all(mesh(g, clay), at(mesh(new THREE.CircleGeometry(0.74, 80), mat("#e8a020", { roughness: 0.05, clearcoat: 1, emissive: "#d07000", emissiveIntensity: 0.4 })), 0, 0.03, 0, -Math.PI / 2), tube([[0, 0.02, 0.4], [0, 0.08, 0.8], [0, 0.24, 1.12]], 0.05, mat("#fff3df", { roughness: 1 })), at(flame(1.35), 0, 0.2, 1.12), lit("#ffb347", 5, 0, 0.7, 1.25));
    for (let i = 0; i < 30; i++) { const a = 0.45 + (i / 29) * (6.283 - 0.9); o.add(at(ball(0.035, mat(i % 2 ? "#ffd75e" : "#fff6e0", { roughness: 0.5 })), Math.sin(a) * 0.83, -0.06, Math.cos(a) * 0.83)); }
    for (let i = 0; i < 11; i++) { const a = -1.2 + (i / 10) * 2.4 + 0.02; o.add(at(ball(0.06, mat(["#e8317a", "#2aa7a0", "#ffd75e"][i % 3]!, { roughness: 0.5 })), Math.sin(a) * 0.72, -0.2, Math.cos(a) * 0.72)); }
    return at(o, 0, -0.2, -0.1, 0, -0.55, 0);
  },
  halloween: () => {
    // The face lies on the skin: its cut edge first, then the light behind it, moved down by the thickness.
    const face = (ground: string, edge: string, light: (c: CanvasRenderingContext2D) => string | CanvasGradient) => paint(2048, 1024, (c) => {
      c.fillStyle = ground; c.fillRect(0, 0, 2048, 1024);
      const cut = () => { c.beginPath(); for (const x of [-105, 105]) { c.moveTo(512 + x + 48, 445); c.ellipse(512 + x, 445, 48, 66, 0, 0, 7); } c.moveTo(488, 548); c.lineTo(512, 508); c.lineTo(536, 548); c.closePath(); c.moveTo(340, 566); c.quadraticCurveTo(512, 640, 684, 566); c.quadraticCurveTo(650, 690, 560, 712); c.lineTo(560, 668); c.lineTo(500, 672); c.lineTo(500, 720); c.quadraticCurveTo(380, 690, 340, 566); c.closePath(); };
      cut(); c.fillStyle = edge; c.fill(); c.save(); c.clip(); c.translate(0, 13); cut(); c.fillStyle = light(c); c.fill(); c.restore();
    });
    const glow = (c: CanvasRenderingContext2D) => { const g = c.createRadialGradient(512, 600, 20, 512, 560, 300); g.addColorStop(0, "#ffe27a"); g.addColorStop(0.5, "#ffc02e"); g.addColorStop(1, "#ff9416"); return g; };
    return at(pumpkin(mat("#fff", { roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.35, map: face("#f07a16", "#8f3c08", () => "#241000"), emissive: "#fff", emissiveIntensity: 0.95, emissiveMap: face("#000", "#200a00", glow) })), 0, -0.12, 0, 0, -0.2, 0);
  },
  "day-of-the-dead": () => {
    const bone = () => mat("#fffaf0", { roughness: 0.4, clearcoat: 0.6 }), o = new THREE.Group(), head = ball(0.72, bone()), jaw = ball(0.42, bone());
    head.scale.set(1, 0.95, 0.96); jaw.scale.set(1.02, 0.78, 0.86);
    o.add(at(head, 0, 0.22, 0), at(jaw, 0, -0.36, 0.2));
    for (const s of [-1, 1]) {
      const e = ball(0.2, mat("#2c2036", { roughness: 0.7 })); e.scale.z = 0.35; o.add(at(e, s * 0.28, 0.12, 0.62, 0.05, s * 0.36, 0));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; o.add(at(ball(0.052, mat(s > 0 ? "#ff4f93" : "#17a9b8", { roughness: 0.4 })), s * 0.28 + Math.cos(a) * 0.235, 0.12 + Math.sin(a) * 0.235, 0.635 - Math.abs(Math.cos(a)) * 0.05 * (Math.cos(a) * s > 0 ? 2.4 : 0) - Math.max(0, Math.sin(a)) * 0.05)); }
      o.add(at(ball(0.05, mat("#8a4fd6")), s * 0.42, -0.22, 0.5));
    }
    const n = mesh(new THREE.ConeGeometry(0.075, 0.15, 24), mat("#2c2036")); n.scale.z = 0.4; o.add(at(n, 0, -0.09, 0.71));
    for (let i = -3; i <= 3; i++) o.add(at(mesh(new THREE.CapsuleGeometry(0.012, 0.1, 4, 8), mat("#2c2036")), i * 0.075, -0.37, 0.565 - i * i * 0.006));
    const f = flower(0.17, 7, "#ff4f93", "#ffd24a"); o.add(at(f, 0, 0.58, 0.6, 1.05));
    const mari = (x: number, y: number, z: number, r: number, c = "#ff9416") => o.add(at(flower(r, 15, c, "#e8730a", 5), x, y, z, 0.75, 0, -x * 0.35));
    mari(-0.56, 0.72, 0.1, 0.34); mari(0.02, 0.93, 0.02, 0.38, "#ffae1c"); mari(0.58, 0.72, 0.1, 0.34);
    return at(o, 0, -0.14, 0, 0, -0.2, 0);
  },
  thanksgiving: () => {
    const crust = () => mat("#d99a4e", { roughness: 0.65, clearcoat: 0.2 }), o = all(at(lathe([[0, -0.32], [0.7, -0.32], [0.98, 0.04], [0.92, 0.06], [0, 0.02]], crust(), false)), at(lathe([[0, 0.12], [0.5, 0.115], [0.8, 0.085], [0.9, 0.03]], mat("#c2611a", { roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 }))), at(lathe([[0, -0.4], [0.9, -0.4], [1.16, -0.27], [1.13, -0.25], [0.86, -0.35], [0, -0.35]], mat("#f5efe3", { clearcoat: 1, roughness: 0.2 }), false)));
    for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283, b = ball(0.115, crust()); b.scale.set(1, 0.85, 1.25); o.add(at(b, Math.cos(a) * 0.94, 0.07, Math.sin(a) * 0.94, 0, -a + 0.5)); }
    const cream = new THREE.Group(); for (let i = 0; i < 60; i++) { const h = i / 60, r = 0.27 * (1 - h) ** 0.8, a = h * 22; for (let k = 0; k < 5; k++) cream.add(at(ball(0.085 * (1 - h * 0.72), mat("#fffaf0", { roughness: 0.5 })), Math.cos(a + k * 1.257) * r, h * 0.42, Math.sin(a + k * 1.257) * r)); }
    o.add(at(cream, 0, 0.16, 0));
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5, l = leaf(0.2, 0.1, "#dba05a"); o.add(at(l, Math.cos(a) * 0.56, 0.145, Math.sin(a) * 0.56, 0, -a, 0)); }
    return at(o, 0, -0.1, 0, 0.12, 0, 0);
  },
  hanukkah: () => {
    const face = (t: string) => mat("#fff", { roughness: 0.42, clearcoat: 0.5, map: paint(512, 512, (c) => { c.fillStyle = "#2f6fe0"; c.fillRect(0, 0, 512, 512); c.strokeStyle = "#ffd873"; c.lineWidth = 16; c.strokeRect(34, 34, 444, 444); c.fillStyle = "#fff8e6"; c.font = "bold 330px 'DejaVu Sans', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, 256, 270); }) }), blue = mat("#2f6fe0", { roughness: 0.42, clearcoat: 0.5 });
    const o = all(mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), [face("ג"), face("ש"), blue, blue, face("נ"), face("ה")]), at(mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.62, 32), gold()), 0, 0.72), at(ball(0.1, gold()), 0, 1.04), at(mesh(new THREE.ConeGeometry(0.65, 0.62, 4, 1), mat("#2459bd", { roughness: 0.42, clearcoat: 0.5, flatShading: true })), 0, -0.77, 0, Math.PI, Math.PI / 4, 0));
    return at(o, 0, 0.02, 0, 0.1, -0.62, -0.2);
  },
  christmas: () => {
    const cap = all(mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.17, 48), gold()), at(mesh(new THREE.TorusGeometry(0.11, 0.021, 12, 48), gold()), 0, 0.17)), o = all(at(ball(0.8, mat("#c30f22", { metalness: 0.35, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 })), 0, -0.1), at(cap, 0.14, 0.75, 0, 0, 0, -0.17)), green = ["#1f6b3a", "#2f8a4c", "#195a31"].map((c) => mat(c, { roughness: 0.7 }));
    for (const [ax, ay, dx, dy, z] of [[-0.95, -0.72, 1, 0.12, -0.55], [0.1, -0.8, 1.05, 0.2, -0.5], [-0.9, -0.55, 0.6, 0.62, -0.75]] as const) {
      o.add(tube([[ax, ay, z], [ax + dx / 2, ay + dy / 2, z], [ax + dx, ay + dy, z]], 0.03, mat("#6b4a2b", { roughness: 0.9 })));
      for (let i = 0; i < 190; i++) { const h = i / 190, a = rnd() * 6.283, l = 0.27 * (1.05 - h * 0.45), n = mesh(new THREE.CylinderGeometry(0.004, 0.014, l, 5), green[i % 3]!), v = new THREE.Vector3(dx, dy, 0).normalize().multiplyScalar(0.75).add(new THREE.Vector3(-dy, dx, 0).normalize().multiplyScalar(Math.cos(a))).add(new THREE.Vector3(0, 0, Math.sin(a))).normalize(); n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); o.add(at(n, ax + dx * h + v.x * l * 0.5, ay + dy * h + v.y * l * 0.5, z + v.z * l * 0.5, n.rotation.x, n.rotation.y, n.rotation.z)); }
    }
    for (const [x, y] of [[-0.78, -0.62], [-0.62, -0.74], [0.82, -0.62]] as const) o.add(at(ball(0.085, mat("#d81e34", { clearcoat: 1, roughness: 0.2 })), x, y, -0.18));
    return o;
  },
};
export const NAMES = Object.keys(MAKE);

const SIZE = 640, name = new URLSearchParams(location.search).get("f") ?? "christmas";
const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
gl.setSize(SIZE, SIZE);
gl.setClearColor(0, 0);
gl.toneMapping = THREE.NeutralToneMapping;
gl.toneMappingExposure = 1.15;
document.body.append(gl.domElement);
// The studio the figures stand in: a large soft window, a strip from the side, a warm floor.
const studio = new THREE.Scene(), pane = (w: number, h: number, p: [number, number, number], c: string, power: number) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); studio.add(m); };
studio.background = new THREE.Color("#5b6070").multiplyScalar(1.1);
pane(4.2, 4.2, [-3.6, 4.6, 5], "#ffffff", 8); pane(1.2, 5, [6.5, 1.8, 2], "#dfe8ff", 6); pane(8, 3, [0, 4, -7], "#eef2ff", 4); pane(12, 12, [0, -5, 0], "#d8cdc4", 1.1);
const scene = new THREE.Scene(), key = at(new THREE.DirectionalLight("#fff6ea", 1.5), -2.4, 3.6, 4), it = MAKE[name]!();
scene.environment = new THREE.PMREMGenerator(gl).fromScene(studio, 0.015).texture;
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.normalBias = 0.03;
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
gl.shadowMap.enabled = true;
gl.shadowMap.type = THREE.PCFSoftShadowMap;
it.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
scene.add(key, it);
// It fills its picture and stands on its lower edge, seen a little from above.
const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 50), b = new THREE.Box3();
cam.position.set(0, 1.9, 6.4); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
const v = new THREE.Vector3(), seen = new THREE.Box2();
b.setFromObject(it);
it.traverse((o) => { if (o instanceof THREE.Mesh) { const p = (o.geometry as THREE.BufferGeometry).attributes.position!; for (let i = 0; i < p.count; i += Math.ceil(p.count / 400)) { v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(o.matrixWorld).project(cam); seen.expandByPoint(V(v.x, v.y)); } } });
const w = Math.max(seen.max.x - seen.min.x, seen.max.y - seen.min.y) * 1.06;
cam.setViewOffset(SIZE, SIZE, ((seen.max.x + seen.min.x) / 2 - w / 2 + 1) * SIZE / 2, (1 - (seen.min.y - w * 0.03 + w)) * SIZE / 2, (w / 2) * SIZE, (w / 2) * SIZE);
gl.render(scene, cam);
(window as unknown as { done: boolean }).done = true;
