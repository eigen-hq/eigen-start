// A 3D figure somebody brought: any GLB, with whatever names its movements
// have, or an avatar in VRM, which has none and moves by its bones and face.
import type { VRM } from "@pixiv/three-vrm";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { State } from "./states.ts";

export type Now = { state: State; x: number; y: number; glad: boolean; held: boolean; still: boolean };
export type Guest = { scene: THREE.Group; tall: number; animations: THREE.AnimationClip[]; live?: (dt: number, t: number, now: Now) => void; drop(): void };

/** What makers of models call what a figure does. */
const NAMES: [State, RegExp][] = [
  ["sleep", /sleep|lying|laydown/i], ["hello", /wave|hello|greet|salut/i], ["happy", /happy|danc|jump|cheer|victor|celebrat|excited|yes/i], ["sorry", /sad|sorry|defeat|death|\bno\b|cry/i],
  ["wow", /surpris|wow|hit|react/i], ["think", /think|look|search|survey|sniff/i], ["work", /work|typ|run|gallop|dig/i], ["listen", /listen|sit/i], ["ask", /ask|talk|point|beg/i], ["idle", /idle|stand|rest|breath|loop/i],
];

export async function guest(url: string, vrm: boolean): Promise<Guest> {
  const loader = new GLTFLoader(), kit = vrm ? await import("@pixiv/three-vrm") : null;
  if (kit) loader.register((p) => new kit.VRMLoaderPlugin(p));
  const file = await loader.loadAsync(url), body = file.scene, avatar = file.userData.vrm as VRM | undefined;
  if (avatar && kit) {
    kit.VRMUtils.rotateVRM0(avatar);
    body.traverse((o) => (o.frustumCulled = false));
  }
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body, true), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  // In the middle, its feet on the ground, and one size, whatever its maker's
  // units are: a fox may be 80 high. An avatar is as tall as a person.
  const place = new THREE.Group(), scene = new THREE.Group(), high = Math.max(size.y, size.x * (avatar ? 0.35 : 0.9), 1e-6), k = avatar ? 1 : 2 / high;
  place.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
  place.scale.setScalar(k);
  place.add(body);
  // Four legs from the front are only a chest: it stands at an angle.
  const turn = new THREE.Group();
  if (size.z > size.x * 1.7) turn.rotation.y = -0.7;
  turn.add(place);
  scene.add(turn);
  const animations: THREE.AnimationClip[] = [];
  for (const [state, name] of NAMES) {
    const a = file.animations.find((x) => x.name.toLowerCase() === state) ?? file.animations.find((x) => name.test(x.name));
    if (a) animations.push(Object.assign(a.clone(), { name: state }));
  }
  if (!animations.some((a) => a.name === "idle") && file.animations[0]) animations.push(Object.assign(file.animations[0].clone(), { name: "idle" }));
  return {
    scene, animations, tall: high * k, live: avatar ? lively(avatar) : undefined,
    drop() {
      if (avatar && kit) return kit.VRMUtils.deepDispose(body);
      body.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        (o.geometry as THREE.BufferGeometry).dispose();
        for (const m of [o.material].flat() as THREE.Material[]) {
          for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
          m.dispose();
        }
      });
    },
  };
}

type Pose = Partial<Record<"armL" | "armR" | "armRx" | "foreL" | "foreR" | "nod" | "tilt" | "spine", number>>;
const REST = { armL: 1.28, armR: 1.28, armRx: 0, foreL: 0.12, foreR: 0.12, nod: 0, tilt: 0, spine: 0 };
const POSES: Partial<Record<State, Pose>> = {
  hello: { armR: -0.75, foreR: 0.9, tilt: 0.1 }, ask: { armR: -0.55, foreR: 1, tilt: -0.12, spine: 0.05 }, happy: { armL: -0.7, armR: -0.7, foreL: 0.5, foreR: 0.5, nod: -0.08 }, wow: { armL: 0.5, armR: 0.5, foreL: 1.3, foreR: 1.3, spine: -0.06 },
  think: { armRx: 0.5, foreR: 2, nod: 0.12, tilt: 0.14 }, work: { armRx: 0.55, foreL: 0.7, foreR: 0.9, nod: 0.24, spine: 0.08 }, sorry: { nod: 0.34, spine: 0.1, tilt: 0.06 }, listen: { tilt: 0.2, spine: 0.04 }, sleep: { nod: 0.5, spine: 0.12, tilt: 0.12 },
};
const FACES: Partial<Record<State, string>> = { hello: "happy", happy: "happy", ask: "relaxed", sorry: "sad", wow: "surprised", sleep: "relaxed" };

function lively(v: VRM) {
  // The two editions of the format look opposite ways.
  const s = v.meta.metaVersion === "0" ? -1 : 1, bone = (n: Parameters<VRM["humanoid"]["getNormalizedBoneNode"]>[0]) => v.humanoid.getNormalizedBoneNode(n);
  const b = { armL: bone("leftUpperArm"), armR: bone("rightUpperArm"), foreL: bone("leftLowerArm"), foreR: bone("rightLowerArm"), head: bone("head"), neck: bone("neck"), spine: bone("spine"), chest: bone("chest") };
  const p = { ...REST }, face: Record<string, number> = {}, gaze = { x: 0, y: 0 }, aim = new THREE.Object3D();
  v.scene.parent?.add(aim);
  let blink = 2;
  return (dt: number, t: number, now: Now) => {
    const k = now.still ? 1 : 1 - Math.exp(-dt * 7), state: State = now.held ? "wow" : now.glad ? "happy" : now.state, to = { ...REST, ...POSES[state] };
    for (const n of Object.keys(p) as (keyof typeof p)[]) p[n] += (to[n] - p[n]) * k;
    gaze.x += (now.x - gaze.x) * k;
    gaze.y += (now.y - gaze.y) * k;
    const breath = now.still ? 0 : Math.sin(t * (state === "sleep" ? 1.1 : 1.9)), wave = now.still ? 0 : state === "hello" || state === "ask" ? Math.sin(t * 9) * 0.3 : state === "happy" ? Math.sin(t * 11) * 0.16 : 0, type = state === "work" && !now.still ? Math.sin(t * 17) * 0.06 : 0;
    b.armL?.rotation.set(0, 0, s * -(p.armL + breath * 0.02 + wave * (state === "happy" ? 1 : 0)));
    b.armR?.rotation.set(s * -p.armRx, 0, s * (p.armR + breath * 0.02 + (state === "happy" ? wave : 0)));
    b.foreL?.rotation.set(0, s * -p.foreL + type, 0);
    b.foreR?.rotation.set(0, s * p.foreR + type, state === "happy" ? 0 : s * -wave);
    b.spine?.rotation.set(s * (p.spine + breath * 0.012), 0, 0);
    b.chest?.rotation.set(s * breath * 0.014, 0, 0);
    b.neck?.rotation.set(s * p.nod * 0.4, gaze.x * 0.25, 0);
    b.head?.rotation.set(s * (p.nod * 0.6 + gaze.y * 0.25), gaze.x * 0.4, p.tilt);
    if (t > blink + 0.16) blink = t + 1.5 + Math.random() * 4;
    const e = v.expressionManager, shut = state === "sleep" ? 1 : t < blink || now.still ? 0 : Math.sin(((t - blink) / 0.16) * Math.PI);
    for (const n of ["happy", "sad", "surprised", "relaxed"]) e?.setValue(n, (face[n] = (face[n] ?? 0) + ((FACES[state] === n ? 0.85 : 0) - (face[n] ?? 0)) * k));
    e?.setValue("blink", FACES[state] === "happy" ? 0 : shut);
    v.update(now.still ? 0 : dt);
  };
}
