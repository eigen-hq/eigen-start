// Plays the picture and film models for the mock: a cat before green, as a
// model would send her. minka.cjs takes the pictures. Nothing of it is in the page.
import * as THREE from "three";
import { colours, eye, fur } from "../../src/mate/figures/fur.ts";

const S = 448, gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
gl.setSize(S, S, false);
gl.setClearColor("#00B140");
gl.toneMapping = THREE.NeutralToneMapping;
gl.toneMappingExposure = 1.35;
document.body.append(gl.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 50), look = colours();
look.tint.value.set("#e58a35");
look.deep.value.set("#8a3f12");
{
  const s = new THREE.Scene(), box = (w: number, h: number, at: [number, number, number], c: string, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.background = new THREE.Color("#5b6070").multiplyScalar(0.55);
  box(4, 4, [-3.6, 4.6, 5], "#fff", 8);
  box(1.2, 5, [6.5, 1.8, 2], "#dfe8ff", 6);
  box(8, 3, [0, 4, -7], "#eef2ff", 4);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(s, 0.015).texture;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight("#fff3e4", 2.3), back = new THREE.DirectionalLight("#dbe6ff", 1.6);
  key.position.set(-2.2, 3.4, 3.2);
  back.position.set(2.4, 2.2, -2.6);
  scene.add(key, back);
}
type P = THREE.Vector3;
/** Fur over any shape: how long, how light, how much of the pale coat. */
function coat(g: THREE.BufferGeometry, long: number | ((p: P) => number), pale: (p: P) => number = () => 0, pink: (p: P) => number = () => 0) {
  g.computeVertexNormals();
  const n = g.attributes.position!.count, L = new Float32Array(n), C = new Float32Array(n * 4), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(g.attributes.position as THREE.BufferAttribute, i);
    L[i] = typeof long === "number" ? long : long(p);
    const stripe = Math.sin(p.y * 26 + Math.abs(p.x) * 9 + Math.sin(p.x * 7) * 1.2);
    C.set([0.72 - 0.62 * THREE.MathUtils.smoothstep(stripe, 0.35, 0.9), pale(p), pink(p), 1], i * 4);
  }
  g.setAttribute("_long", new THREE.BufferAttribute(L, 1));
  g.setAttribute("color", new THREE.BufferAttribute(C, 4));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial());
  m.material.userData.fur = { cell: 0.017 };
  fur(m, look, 17);
  return m;
}
const ball = (x: number, y: number, z: number, d = 48) => new THREE.SphereGeometry(1, d, d).scale(x, y, z);
const up = THREE.MathUtils.smoothstep, group = (...o: THREE.Object3D[]) => new THREE.Group().add(...o), at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => (o.position.set(x, y, z), o);

const trunk = at(coat(ball(0.4, 0.5, 0.36), 0.1, (p) => up(p.z, 0.16, 0.3) * up(0.3 - Math.abs(p.x), 0, 0.14)), 0, 0.5, 0);
const skull = coat(ball(0.44, 0.36, 0.36, 64), (p) => 0.05 + 0.1 * up(Math.abs(p.x), 0.26, 0.44), (p) => up(p.z, 0.16, 0.3) * up(-p.y, -0.02, 0.1));
const muzzle = at(coat(ball(0.17, 0.115, 0.1), 0.025, () => 1), 0, -0.1, 0.33);
const nose = at(new THREE.Mesh(ball(0.036, 0.024, 0.022, 20), new THREE.MeshPhysicalMaterial({ color: "#d9707a", roughness: 0.35, clearcoat: 0.6 })), 0, -0.045, 0.435);
const ear = (s: number) => {
  const o = coat(new THREE.ConeGeometry(0.15, 0.26, 32, 12).scale(1, 1, 0.5), 0.03, () => 0, (p) => up(p.z, 0.0, 0.03) * up(0.075 - Math.abs(p.x), 0, 0.05)), g = at(group(at(o, 0, 0.11, 0)), s * 0.27, 0.25, -0.01);
  g.rotation.set(0.1, s * 0.25, -s * 0.36);
  return g;
};
const pupil = (s: number) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.094, 40, 40), new THREE.MeshStandardMaterial());
  m.material.userData.eye = { iris: 0.93, pupil: 0.5 };
  eye(m, look);
  return at(group(m), s * 0.165, 0.045, 0.285);
};
const lid = (s: number) => {
  const o = coat(new THREE.SphereGeometry(0.103, 32, 20, 0, 7, 0, 1.5), 0.012), g = at(group(o), s * 0.165, 0.045, 0.285);
  g.rotation.x = -1.2;
  return g;
};
const whisk = (s: number) => group(...[-0.12, 0.03, 0.18].map((a) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0006, 0.34, 5), new THREE.MeshBasicMaterial({ color: "#fff8ee" }));
  m.rotation.z = s * (Math.PI / 2 + a);
  return at(m, s * 0.29, -0.1 - a * 0.14, 0.36);
}));
const ears = [ear(-1), ear(1)], eyes = [pupil(-1), pupil(1)], lids = [lid(-1), lid(1)];
const head = at(group(skull, muzzle, nose, ...ears, ...eyes, ...lids, whisk(-1), whisk(1)), 0, 1.13, 0.1);
const leg = (s: number) => {
  const o = coat(new THREE.CapsuleGeometry(0.085, 0.34, 12, 28), 0.04, (p) => up(-p.y, 0.1, 0.2));
  return at(group(at(o, 0, -0.2, 0)), s * 0.17, 0.47, 0.29);
};
const legs = [leg(-1), leg(1)], thighs = [-1, 1].map((s) => at(coat(ball(0.18, 0.23, 0.27), 0.07), s * 0.31, 0.24, 0.06)), feet = [-1, 1].map((s) => at(coat(ball(0.1, 0.075, 0.17), 0.03, (p) => up(p.z, 0, 0.1)), s * 0.34, 0.08, 0.3));
const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.22, -0.03, 0.02], [0.44, 0.06, 0.06], [0.52, 0.27, 0.08], [0.47, 0.46, 0.09], [0.53, 0.6, 0.1]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
const tail = at(coat(new THREE.TubeGeometry(curve, 60, 0.062, 24), 0.075, (p) => up(p.y, 0.44, 0.58)), 0.14, 0.14, -0.2);
const tip = at(coat(ball(0.062, 0.062, 0.062, 24), 0.075, () => 1), 0.53, 0.6, 0.1);
tail.add(tip);
const cat = group(trunk, head, ...legs, ...thighs, ...feet, tail), all = group(cat);
scene.add(all);
const metal = new THREE.MeshPhysicalMaterial({ color: "#b9bcc4", metalness: 0.9, roughness: 0.32 }), laptop = at(group(new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.028, 0.44), metal)), 0, 0.06, 0.78);
const back = at(new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.46, 0.02), metal), 0, 0.2, 0.25);
back.rotation.x = 0.28;
laptop.add(back);
scene.add(laptop);
const bauble = group(new THREE.Mesh(ball(0.17, 0.17, 0.17), new THREE.MeshPhysicalMaterial({ color: "#d0101c", metalness: 0.55, roughness: 0.08, clearcoat: 1, envMapIntensity: 1.4 })), at(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 20), new THREE.MeshStandardMaterial({ color: "#e8bd52", metalness: 1, roughness: 0.25 })), 0, 0.185, 0));
scene.add(bauble);

const { sin, cos, PI } = Math, T = PI * 2, bump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : sin(((t - a) / (b - a)) * PI) ** 2), ease = (t: number, a: number, b: number) => up(t, a, b);
/** Each begins and ends as the same picture. */
const CLIPS: Record<string, (t: number) => void> = {
  idle: (t) => {
    const l = ease(t, 0.18, 0.3) - ease(t, 0.62, 0.76);
    head.rotation.set(-0.04 * l, 0.5 * l, 0.13 * l);
    for (const e of eyes) e.rotation.y = 0.35 * (ease(t, 0.14, 0.2) - ease(t, 0.58, 0.64));
    ears[1]!.rotation.z = -0.36 - 0.3 * bump(t, 0.4, 0.47);
    shut(Math.max(bump(t, 0.12, 0.17), bump(t, 0.56, 0.61)));
  },
  work: (t) => {
    legs.forEach((l, i) => (l.rotation.x = -0.92 + 0.12 * Math.max(0, sin(t * T * 10 + i * PI))));
    head.rotation.set(0.3 + 0.03 * sin(t * T * 2), 0.1 * sin(t * T), 0);
    for (const e of eyes) e.rotation.set(0.25, 0.22 * sin(t * T * 2), 0);
    shut(0.18 + 0.82 * bump(t, 0.7, 0.75));
  },
  happy: (t) => {
    const crouch = bump(t, 0.06, 0.28) + 0.8 * bump(t, 0.56, 0.74), y = t > 0.2 && t < 0.6 ? 4 * 0.2 * ((t - 0.2) / 0.4) * (1 - (t - 0.2) / 0.4) : 0;
    all.position.y = y;
    all.scale.set(1 + crouch * 0.07, 1 - crouch * 0.15 + y * 0.12, 1 + crouch * 0.07);
    head.rotation.x = -0.24 * bump(t, 0.18, 0.95);
    legs.forEach((l, i) => ((l.rotation.x = -1.5 * bump(t, 0.2, 0.62)), (l.rotation.z = (i ? 1 : -1) * 0.5 * bump(t, 0.2, 0.62))));
    shut(0.95 * bump(t, 0.24, 0.9));
  },
  ask: (t) => {
    const on = ease(t, 0.05, 0.2) - ease(t, 0.78, 0.95);
    head.rotation.set(0.03 * on, 0, -0.3 * on);
    cat.rotation.x = 0.07 * on;
    legs[1]!.rotation.set(-2.5 * on, 0, (0.35 + 0.35 * sin(t * T * 5)) * on);
    shut(bump(t, 0.5, 0.55));
  },
  bauble: (t) => {
    const x = t < 0.3 ? -1.75 + 1.42 * ease(t, 0, 0.3) : t < 0.7 ? -0.33 + 0.66 * (ease(t, 0.34, 0.44) - ease(t, 0.48, 0.57) + ease(t, 0.6, 0.7)) : 0.33 + 1.42 * ease(t, 0.72, 1);
    bauble.visible = true;
    bauble.position.set(x, 0.17, 0.72);
    bauble.rotation.z = -x / 0.17;
    head.rotation.set(0.34 * bump(t, 0.02, 0.98), THREE.MathUtils.clamp(x * 0.75, -0.6, 0.6) * bump(t, 0.02, 0.98) ** 0.5, 0);
    for (const e of eyes) e.rotation.set(0.3 * bump(t, 0.02, 0.98), x * 0.3 * bump(t, 0, 1), 0);
    legs[0]!.rotation.set(-1.05 * (bump(t, 0.28, 0.42) + bump(t, 0.56, 0.7)), 0, 0.3 * (bump(t, 0.32, 0.44) + bump(t, 0.58, 0.72)));
    legs[1]!.rotation.set(-1.05 * bump(t, 0.42, 0.58), 0, -0.3 * bump(t, 0.46, 0.6));
  },
  sleep: (t) => {
    const b = sin(t * T);
    trunk.position.y = 0.3;
    trunk.scale.set(1.22, 0.6 + 0.022 * b, 1.1);
    head.position.set(-0.27, 0.32 + 0.008 * b, 0.36);
    head.rotation.set(0.32, -0.2, 0.34);
    legs.forEach((l, i) => ((l.rotation.x = -1.5), l.position.set(i ? 0.2 : -0.05, 0.1, 0.26)));
    ears[0]!.rotation.z = 0.36 + 0.25 * bump(t, 0.55, 0.61);
    tail.rotation.set(-1.45, 0, -0.1);
    tail.position.set(0.16, 0.12, 0.2);
    shut(1);
  },
};
function shut(k: number) {
  for (const l of lids) l.rotation.x = -1.2 + 2.25 * k;
}
function frame(clip: string, t: number) {
  for (const o of [head, cat, all, trunk, tail, ...legs, ...eyes]) o.rotation.set(0, 0, 0);
  all.position.set(0, 0, 0);
  all.scale.set(1, 1, 1);
  trunk.position.y = 0.5;
  head.position.set(0, 1.13 + 0.008 * sin(t * T * 2), 0.1);
  trunk.scale.set(1 + 0.012 * sin(t * T * 2), 1, 1 + 0.02 * sin(t * T * 2));
  legs.forEach((l, i) => l.position.set(i ? 0.17 : -0.17, 0.47, 0.29));
  tail.position.set(0.14, 0.14, -0.2);
  tail.rotation.set(0, 0.16 * sin(t * T), 0.08 * (cos(t * T) - 1));
  ears.forEach((e, i) => (e.rotation.z = i ? -0.36 : 0.36));
  shut(0);
  laptop.visible = clip === "work";
  bauble.visible = false;
  CLIPS[clip]!(t);
  // Wind goes round once in a film, or it would not end as it began.
  look.time.value = 0;
  cam.position.set(0, 0.97, 6.1);
  cam.lookAt(0, 0.86, 0);
  gl.render(scene, cam);
  return gl.domElement.toDataURL("image/png");
}
Object.assign(window, { frame });
