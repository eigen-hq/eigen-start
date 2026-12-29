"""Writes a GLB (glTF 2.0) from numpy arrays: meshes, a skeleton, morph targets, clips."""
import json, struct
import numpy as np

TYPES = {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4", 16: "MAT4"}
COMP = {"f4": 5126, "i1": 5120, "u1": 5121, "u2": 5123, "u4": 5125}


class Glb:
    def __init__(self, title):
        self.bin = bytearray()
        self.g = dict(asset=dict(version="2.0", generator="figures", copyright=title), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], animations=[])

    def put(self, a, kind, target=None, norm=False, bounds=False, three=False):
        a = np.ascontiguousarray(a, dtype="<" + kind)
        while len(self.bin) % 4:
            self.bin.append(0)
        view = dict(buffer=0, byteOffset=len(self.bin), byteLength=a.nbytes)
        if target:
            view["target"] = target
        if three:   # whole words: a fourth byte beside each three
            view["byteStride"] = 4
        self.bin += a.tobytes()
        self.g["bufferViews"].append(view)
        n = 1 if a.ndim == 1 else int(np.prod(a.shape[1:]))
        acc = dict(bufferView=len(self.g["bufferViews"]) - 1, componentType=COMP[kind], count=len(a), type="VEC3" if three else TYPES[n])
        if norm:
            acc["normalized"] = True
        if bounds:
            f = a.reshape(len(a), -1)
            acc["min"], acc["max"] = f.min(0).tolist(), f.max(0).tolist()
        self.g["accessors"].append(acc)
        return len(self.g["accessors"]) - 1

    def node(self, name, parent=None, **more):
        self.g["nodes"].append(dict(name=name, **more))
        i = len(self.g["nodes"]) - 1
        if parent is None:
            self.g["scenes"][0]["nodes"].append(i)
        else:
            self.g["nodes"][parent].setdefault("children", []).append(i)
        return i

    def material(self, name, color, rough, extras=None, **ext):
        m = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[*color, 1], metallicFactor=0, roughnessFactor=rough))
        if extras:
            m["extras"] = extras
        if ext:
            m["extensions"] = {"KHR_materials_" + k: v for k, v in ext.items()}
            self.g["extensionsUsed"] = sorted({*self.g.get("extensionsUsed", []), *m["extensions"]})
        self.g["materials"].append(m)
        return len(self.g["materials"]) - 1

    def mesh(self, name, pos, nor, idx, material, color=None, joints=None, weights=None, morphs=None, extra=None):
        at = dict(POSITION=self.put(pos, "f4", 34962, bounds=True), NORMAL=self.put(np.pad(np.round(nor / np.linalg.norm(nor, axis=1, keepdims=True) * 127), ((0, 0), (0, 1))), "i1", 34962, True, three=True))
        if color is not None:
            at["COLOR_0"] = self.put(np.clip(color * 255 + 0.5, 0, 255), "u1", 34962, True)
        if joints is not None:
            at["JOINTS_0"], at["WEIGHTS_0"] = self.put(joints, "u1", 34962), self.put(np.round(weights * 255), "u1", 34962, True)
        for k, v in (extra or {}).items():
            at[k] = self.put(v, "f4", 34962)
        p = dict(attributes=at, indices=self.put(idx.reshape(-1), "u2" if len(pos) < 65536 else "u4", 34963), material=material)
        m = dict(name=name, primitives=[p])
        if morphs:
            p["targets"] = [dict(POSITION=self.put(d, "f4", 34962, bounds=True)) for d in morphs.values()]
            m["extras"], m["weights"] = dict(targetNames=list(morphs)), [0.0] * len(morphs)
        self.g["meshes"].append(m)
        return len(self.g["meshes"]) - 1

    def clip(self, name, times, tracks):
        """tracks: (node, path, values)"""
        if not hasattr(self, "still"):
            self.still = self.put(np.zeros(1), "f4", bounds=True)
        t, a = self.put(np.asarray(times), "f4", bounds=True), dict(name=name, samplers=[], channels=[])
        for node, path, v in tracks:
            v = np.asarray(v)
            still = np.ptp(v.reshape(len(v), -1), axis=0).max() < 1e-5   # one key says it all
            v = v[:1] if still else v
            a["samplers"].append(dict(input=self.still if still else t, output=self.put(v.reshape(-1) if path == "weights" else v, "f4"), interpolation="LINEAR"))
            a["channels"].append(dict(sampler=len(a["samplers"]) - 1, target=dict(node=node, path=path)))
        self.g["animations"].append(a)
        self.g["extensionsUsed"] = sorted({*self.g.get("extensionsUsed", []), "KHR_mesh_quantization"})
        self.g["extensionsRequired"] = ["KHR_mesh_quantization"]

    def save(self, path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.g["buffers"] = [dict(byteLength=len(self.bin))]
        j = json.dumps(self.g, separators=(",", ":")).encode()
        j += b" " * (-len(j) % 4)
        with open(path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(self.bin)))
            f.write(struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(self.bin), 0x004E4942) + self.bin)
