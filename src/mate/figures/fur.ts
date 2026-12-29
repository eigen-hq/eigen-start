// Fur and eyes for a figure's materials. Fur is drawn in shells: the body
// again and again, each time a little further out, with only the hairs left
// of it. Both are extras in the GLB: without them it is an ordinary model.
import * as THREE from "three";

/** Hairs in a block that repeats on all sides: how far to the nearest, and which. */
let hairs: THREE.Data3DTexture | undefined;
function block() {
  if (hairs) return hairs;
  const N = 96, C = 24, S = N / C, seed = new Float32Array(C * C * C * 4);
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < seed.length; i++) seed[i] = rnd();
  const out = new Uint8Array(N * N * N * 4), w = (x: number) => (x + C) % C;
  for (let z = 0, o = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++, o += 4) {
        const px = x / S, py = y / S, pz = z / S, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
        let best = 9, id = 0;
        for (let k = -1; k < 2; k++)
          for (let j = -1; j < 2; j++)
            for (let i = -1; i < 2; i++) {
              const s = (w(cx + i) + C * (w(cy + j) + C * w(cz + k))) * 4;
              const dx = cx + i + 0.15 + seed[s]! * 0.7 - px, dy = cy + j + 0.15 + seed[s + 1]! * 0.7 - py, dz = cz + k + 0.15 + seed[s + 2]! * 0.7 - pz, d = dx * dx + dy * dy + dz * dz;
              if (d < best) (best = d), (id = s);
            }
        out[o] = Math.min(255, Math.sqrt(best) * 230);
        out[o + 1] = seed[id + 3]! * 255;
        out[o + 2] = seed[id]! * 255;
        out[o + 3] = 255;
      }
  hairs = new THREE.Data3DTexture(out, N, N, N);
  hairs.wrapS = hairs.wrapT = hairs.wrapR = THREE.RepeatWrapping;
  hairs.minFilter = hairs.magFilter = THREE.LinearFilter;
  hairs.needsUpdate = true;
  return hairs;
}

export type Look = { tint: { value: THREE.Color }; deep: { value: THREE.Color }; cream: { value: THREE.Color }; wind: { value: THREE.Vector3 }; time: { value: number } };
export const colours = (): Look => ({ tint: { value: new THREE.Color() }, deep: { value: new THREE.Color() }, cream: { value: new THREE.Color("#fff6ea") }, wind: { value: new THREE.Vector3() }, time: { value: 0 } });

/** Turns a body into fur: the same mesh, in as many shells as asked. */
export function fur(mesh: THREE.Mesh, look: Look, most: number) {
  const x = (mesh.material as THREE.Material).userData.fur as { cell: number }, from = mesh.geometry;
  // Short hair needs few of them.
  const longest = Math.max(...((from.attributes._long?.array as Float32Array | undefined) ?? [0.1])), shells = Math.max(5, Math.round(most * Math.min(1, longest / 0.12)));
  const g = new THREE.InstancedBufferGeometry();
  g.index = from.index;
  for (const [k, a] of Object.entries(from.attributes)) g.setAttribute(k === "_long" ? "hair" : k === "color" ? "coat" : k, a);
  // Which of the shells it is, from the outside in: what a hair hides needs no drawing.
  g.setAttribute("shell", new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => i), 1));
  const last = { value: shells - 1 };
  g.instanceCount = shells;
  mesh.geometry = g;
  mesh.frustumCulled = false;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, look, { last, hairs: { value: block() }, cell: { value: 1 / (x.cell * 24) } });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
attribute float shell; attribute float hair; attribute vec4 coat;
uniform vec3 wind; uniform float time, last;
varying vec3 vRest; varying float vShell; varying vec4 vCoat; varying float vLong; varying vec3 vOut;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
float out_ = 1.0 - shell / last;
vRest = position; vShell = out_; vCoat = coat; vLong = hair;`)
      // Combed after the skeleton has moved it, so that hair always hangs down.
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>
vec3 up = normalize(objectNormal);
float clump = sin(position.x * 17.0 + sin(position.y * 13.0) * 2.0) * sin(position.y * 15.0 + position.z * 11.0);
vec3 fall = vec3(0.0, -0.95, 0.12) + wind + vec3(sin(time * 1.3 + position.y * 4.0) * 0.05, 0.0, clump * 0.22);
fall += vec3(position.x * 0.5 + clump * 0.22, 0.0, 0.0);
fall -= up * dot(fall, up);
// The tuft on top is too stiff to lie down.
fall *= 1.0 - 0.62 * smoothstep(0.17, 0.30, hair);
float h = out_ * hair;
transformed += up * h * (1.0 - 0.22 * out_ * length(fall)) + fall * h * out_ * 0.62;
vOut = normalize(normalMatrix * normalize(up + fall * out_ * 0.55));`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
precision highp sampler3D;
uniform sampler3D hairs; uniform float cell; uniform vec3 tint, deep, cream;
varying vec3 vRest; varying float vShell; varying vec4 vCoat; varying float vLong; varying vec3 vOut;`)
      .replace("#include <color_fragment>", `
vec4 lock = texture(hairs, vRest * cell);
float own = 0.62 + 0.38 * lock.g, up = vShell / own;
// Thick at the root, a point at the tip.
if (vShell > 0.001 && (up > 1.0 || lock.r > 0.66 * (1.0 - up * up * 0.86))) discard;
vec3 coat = mix(deep, tint, clamp(vCoat.r * 1.25 - 0.2 + (lock.b - 0.5) * 0.24 * smoothstep(0.0, 0.1, vLong), 0.0, 1.0));
coat = mix(coat, cream * (1.02 + 0.10 * lock.b), vCoat.g);
coat = mix(coat, vec3(0.95, 0.47, 0.46), vCoat.b * 0.8);
// Little light gets down between the hairs; the tips are bleached by it.
float dim = mix(0.52, 1.0, smoothstep(0.0, 0.75, vShell + (1.0 - smoothstep(0.02, 0.09, vLong)) * 0.7));
coat *= pow(vec3(dim * vCoat.a), mix(vec3(0.85, 0.95, 0.9), vec3(0.55, 0.72, 0.88), vCoat.g));
coat = mix(coat, coat * 1.35 + 0.02, smoothstep(0.55, 1.0, vShell));
diffuseColor.rgb = coat;`)
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vOut); vec3 nonPerturbedNormal = normal;")
      .replace("#include <opaque_fragment>", `
// Light from behind shines through the outer hairs.
float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
outgoingLight += (coat * 1.1 + 0.06) * rim * vShell * 0.75 * vCoat.a;
#include <opaque_fragment>`);
  };
  mesh.material = m;
  return { all: shells, set: (n: number) => ((g.instanceCount = n), (last.value = n - 1)) };
}

/** Light and shade of the person's colour, cream and pink, as the figure's file has them per point. */
const COAT = `
vec3 coat = mix(deep, tint, clamp(vCoat.r * 1.25 - 0.2, 0.0, 1.0));
coat = mix(coat, cream, vCoat.g);
coat = mix(coat, vec3(0.95, 0.47, 0.46), vCoat.b * 0.8);
coat *= pow(vec3(vCoat.a), vec3(0.85, 0.95, 0.9));
diffuseColor.rgb = coat;`;
type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
function coated(s: Shader, look: Look, vertex = "", fragment = "", heads = "") {
  Object.assign(s.uniforms, look);
  s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec4 color; varying vec4 vCoat; uniform float time; uniform vec3 wind;\n${heads.replace(/attribute[^;]*;/g, "$&")}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvCoat = color;\n${vertex}`);
  s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform vec3 tint, deep, cream; uniform float time; varying vec4 vCoat;\n${heads.replace(/attribute[^;]*;/g, "")}`).replace("#include <color_fragment>", `${COAT}\n${fragment}`);
}

/** Smooth to the touch: rubber, lacquer, plastic. */
export function skin(mesh: THREE.Mesh, look: Look) {
  const { rough = 0.5, gloss = 0 } = (mesh.material as THREE.Material).userData.skin as { rough?: number; gloss?: number };
  const m = new THREE.MeshPhysicalMaterial({ roughness: rough, clearcoat: gloss, clearcoatRoughness: 0.12, sheen: 0.3, sheenRoughness: 0.6 });
  m.onBeforeCompile = (s) => coated(s, look);
  mesh.material = m;
}

/** What a screen shows: it is its own light. */
export function glow(mesh: THREE.Mesh, look: Look) {
  const m = new THREE.MeshBasicMaterial({ toneMapped: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, look);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 tint;").replace("#include <color_fragment>", "diffuseColor.rgb = mix(tint, vec3(1.0), 0.55);");
  };
  mesh.material = m;
}

/** Jelly: light goes in at the top, gathers below on the far side, and bubbles hang in it. It never stands quite still. */
export function jelly(mesh: THREE.Mesh, look: Look) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9, transparent: true });
  m.onBeforeCompile = (s) => {
    coated(s, look, `vRest = position;
float loose = smoothstep(0.0, 0.5, position.y) * (0.010 + 0.05 * min(1.0, length(wind)));
transformed += objectNormal * loose * (sin(position.y * 7.0 - time * 5.0) + 0.6 * sin(position.x * 8.0 + time * 4.1));
vEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;`, `
vec3 n = normalize(vNormal), v = normalize(vViewPosition);
float face = clamp(dot(n, v), 0.0, 1.0);
vec3 lamp = normalize(vec3(-0.5, 0.75, 0.45));
// The rim is thin and lets light through; so does the side away from the lamp.
float far = pow(clamp(dot(-n, lamp) * 0.5 + 0.5, 0.0, 1.0), 2.0);
vec3 inside = mix(deep * 0.95, tint * 1.12, smoothstep(0.1, 1.0, far) * 0.85 + 0.35 * pow(1.0 - face, 1.5) + 0.25 * smoothstep(0.7, 1.5, vRest.y));
inside = mix(inside, vec3(1.0, 0.45, 0.45), vCoat.b * 0.5);
vec3 ray = normalize(vRest - vEye);
for (int i = 0; i < 6; i++) {
  float k = float(i), up = fract(time * 0.035 * (1.0 + 0.3 * k) + k * 0.37);
  vec3 at = vec3(sin(k * 2.4) * 0.42 * (1.0 - 0.5 * up), 0.12 + up * 0.95, 0.30 * cos(k * 1.7) + 0.1);
  float size = 0.026 + 0.018 * fract(k * 0.61), d = length(cross(at - vEye, ray)) / size;
  float there = smoothstep(0.0, 0.12, up) * smoothstep(1.0, 0.82, up);
  inside += there * (0.22 * smoothstep(0.55, 0.95, d) * smoothstep(1.08, 0.98, d) + 0.05 * step(d, 1.0));
}
diffuseColor.rgb = inside * 0.55;
glows = inside * 0.50;
diffuseColor.a = mix(0.86, 0.97, pow(1.0 - face, 2.0));`, "varying vec3 vRest, vEye;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "vec3 glows;\nvoid main() {").replace("#include <opaque_fragment>", "outgoingLight += glows;\n#include <opaque_fragment>");
  };
  mesh.material = m;
}

/** Knitted: rows of stitches along one thread. _yarn is where on it a point lies: around (cos, sin), along, and how thick it is there. */
export function knit(mesh: THREE.Mesh, look: Look) {
  const g = mesh.geometry, m = new THREE.MeshPhysicalMaterial({ roughness: 0.95, sheen: 0.6, sheenRoughness: 0.5 });
  g.setAttribute("yarn", g.attributes._yarn!);
  m.onBeforeCompile = (s) => {
    coated(s, look, "vYarn = yarn;", `
float row = vYarn.z / 0.060, turns = max(8.0, floor(6.2832 * vYarn.w / 0.082));
float col = atan(vYarn.y, vYarn.x) / 6.2832 * turns, side = abs(fract(col) - 0.5);
// Two strands lean together to a V in each stitch.
float s1 = fract(row + side * 1.5) - 0.5, s2 = (side - 0.25) / 0.25;
knob = max(0.0, 1.0 - s1 * s1 * 3.6 - s2 * s2 * 0.75);
float ply = 0.5 + 0.5 * sin((s1 * 1.2 + side * 5.0) * 15.0);
diffuseColor.rgb *= mix(0.42, 1.08, smoothstep(0.0, 0.62, knob)) * (0.92 + 0.10 * ply);
knob = sqrt(knob) * 0.026 + ply * 0.0016;`, "attribute vec4 yarn; varying vec4 vYarn;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "float knob;\nvoid main() {").replace("#include <normal_fragment_maps>", `
vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
float det = dot(px, r1);
normal = normalize(abs(det) * normal - sign(det) * (clamp(dFdx(knob), -0.02, 0.02) * r1 + clamp(dFdy(knob), -0.02, 0.02) * r2));`);
  };
  mesh.material = m;
}

/** An eye that looks along +Z: iris and pupil lie deep under a wet, clear front. */
export function eye(mesh: THREE.Mesh, look: Look) {
  const { iris, pupil } = (mesh.material as THREE.Material).userData.eye as { iris: number; pupil: number };
  const m = new THREE.MeshPhysicalMaterial({ envMapIntensity: 0.35, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 });
  mesh.geometry.computeBoundingSphere();
  const radius = mesh.geometry.boundingSphere!.radius;
  const wide = { value: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, look, { wide, iris: { value: iris }, pupil: { value: pupil }, radius: { value: radius } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vIn, vEye; uniform float radius;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvIn = position / radius; vEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz / radius;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vIn, vEye; uniform float iris, pupil, wide; uniform vec3 tint, deep;").replace("#include <color_fragment>", `
vec3 at = normalize(vIn), ray = refract(normalize(vIn - vEye), at, 0.75);
// Where the bent view meets the flat iris behind the front.
float depth = sqrt(1.0 - iris * iris) * 0.92, k = (at.z - depth) / max(0.05, -ray.z);
vec2 q = at.z > 0.0 ? at.xy + ray.xy * max(k, 0.0) * 0.8 : vec2(9.0);
float r = length(q) / iris, a = atan(q.y, q.x);
vec3 white = mix(vec3(0.96, 0.95, 0.93), vec3(0.70, 0.60, 0.58), smoothstep(0.5, 0.0, at.z));
float rays = 0.5 + 0.5 * sin(a * 41.0 + sin(a * 9.0) * 3.0);
// Nearly black, with a warm glow below, where the light goes through.
vec3 ring = mix(vec3(0.055, 0.022, 0.012), vec3(0.36, 0.15, 0.05), smoothstep(-0.1, 1.0, -q.y / iris) * (0.75 + 0.25 * rays));
ring *= mix(1.0, 0.2, smoothstep(0.86, 1.0, r));
float p = pupil / iris * wide;
ring = mix(vec3(0.004), ring, smoothstep(p - 0.16, p + 0.10, length(q / iris - vec2(0.0, 0.10))));
diffuseColor.rgb = mix(ring, white, smoothstep(0.96, 1.05, r));`).replace("#include <opaque_fragment>", `
// A window and its glow on the other side, always where one looks from: it is what makes an eye alive.
vec3 seen = normalize(vNormal);
outgoingLight += vec3(1.0, 0.99, 0.97) * (smoothstep(0.30, 0.24, length(seen.xy - vec2(-0.33, 0.40))) + 0.6 * smoothstep(0.135, 0.09, length(seen.xy - vec2(0.36, -0.30)))) * 1.1;
#include <opaque_fragment>`);
  };
  mesh.material = m;
  return wide;
}
