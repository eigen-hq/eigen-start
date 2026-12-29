"""What the figures are made with: bodies as distance fields, a face, a skeleton and what it does.

  python3 -m venv v && v/bin/pip install numpy scikit-image && v/bin/python tools/figures/fluff.py

Y is up, a figure looks along +Z, the floor is at 0 and it stands about two units tall.
"""
import sys, pathlib
import numpy as np
from skimage.measure import marching_cubes
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from glb import Glb

V = lambda *a: np.array(a, float)
S, C = np.sin, np.cos
mix = lambda a, b, t: a + (b - a) * t
def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

# ---- bodies ----
def ell(p, c, r):
    q = (p - c) / r
    k = np.linalg.norm(q, axis=-1)
    return k * (k - 1) / np.maximum(np.linalg.norm(q / r, axis=-1), 1e-6)
def ball_(p, c, r):
    return np.linalg.norm(p - c, axis=-1) - r
def limb(p, a, b, ra, rb):
    t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - mix(ra, rb, t)
def box(p, c, half, r):
    q = np.abs(p - c) - (half - r)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def join(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return mix(b, a, h) - k * h * (1 - h)
def carve(a, b, k):
    return -join(-a, b, k)
def twin(p):
    """The right half stands for both."""
    q = np.array(p, float)
    q[..., 0] = np.abs(q[..., 0])
    return q
def slope(f, p, e=0.004):
    g = np.stack([f(p + e * a) - f(p - e * a) for a in np.eye(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
def mesh(f, lo, hi, s):
    ax = [np.arange(a, b + s, s) for a, b in zip(lo, hi)]
    v, t, _, _ = marching_cubes(f(np.stack(np.meshgrid(*ax, indexing="ij"), -1)), 0, spacing=(s, s, s))
    v = v + V(*lo)
    v -= f(v)[:, None] * slope(f, v) * 0.9
    n = slope(f, v)
    a, b, c = (v[t[:, i]] for i in range(3))
    if (np.einsum("ij,ij->i", np.cross(b - a, c - a), n[t[:, 0]]) < 0).mean() > 0.5:
        t = t[:, ::-1]
    return v, n, t.copy()
def shade(f, v, n, far=(0.05, 0.12, 0.22, 0.34), much=0.22):
    """How much light what is beside it takes."""
    ao = np.ones(len(v))
    for d in far:
        ao -= np.clip(d - f(v + n * d), 0, None) / d * much
    return np.clip(ao, 0.25, 1)
def ball(r, a=40, b=28, cut=np.pi):
    th, ph = np.meshgrid(np.linspace(0, cut, b), np.linspace(0, 2 * np.pi, a + 1), indexing="ij")
    p = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], -1).reshape(-1, 3)
    i = np.arange((b - 1) * (a + 1)).reshape(b - 1, a + 1)[:, :-1].ravel()
    return p * r, p, np.concatenate([np.stack([i, i + 1, i + a + 1], 1), np.stack([i + 1, i + a + 2, i + a + 1], 1)])
def ground(f, x, y, z=1.4):
    """Where a body's front is, at x and y."""
    x = np.asarray(x, float)
    p = np.stack([x, np.broadcast_to(y, x.shape), np.full_like(x, z)], -1)
    for _ in range(70):
        p[..., 2] -= f(p) * 0.8
    return p[..., 2]
def sheet(nu, nv):
    i = (np.arange(nu - 1)[:, None] * nv + np.arange(nv - 1)).ravel()
    return np.concatenate([np.stack([i, i + 1, i + nv], 1), np.stack([i + 1, i + nv + 1, i + nv], 1)])
def quat(x=0, y=0, z=0):
    x, y, z = np.broadcast_arrays(*(np.radians(np.asarray(a, float)) / 2 for a in (x, y, z)))
    cx, sx, cy, sy, cz, sz = C(x), S(x), C(y), S(y), C(z), S(z)
    return np.stack([sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz], -1)


class Figure:
    """A skeleton by names the stage knows; every bone but the first few is optional."""
    def __init__(self, bones):
        self.g, self.b, self.at = Glb("Eigen, AGPL-3.0"), {}, {}
        for name, (parent, c) in bones.items():
            for s, k in ((("L", 1), ("R", -1)) if name.endswith("*") else (("", 1),)):
                n, p = name.replace("*", s), parent and parent.replace("*", s)
                self.b[n] = (p, c * V(k, 1, 1))
                self.at[n] = self.g.node(n, None if p is None else self.at[p], translation=(self.b[n][1] - (self.b[p][1] if p else 0)).tolist())
        self.lift, self.shut, self.hang, self.mouth = 1, (-70, 30), 0, None

    def skin(self, name, v, n, t, material, color, weights, **extra):
        """A body that bends: weights are shares per bone."""
        g, names = self.g, list(weights)
        m = np.stack([np.broadcast_to(weights[k], len(v)) for k in names] + [np.zeros(len(v))] * max(0, 4 - len(names)), 1)
        top = np.argsort(-m, 1)[:, :4]
        w = np.take_along_axis(m, top, 1)
        w = np.round(w / w.sum(1, keepdims=True) * 255)
        w[:, 0] += 255 - w.sum(1)
        top[w == 0] = 0
        inv = np.stack([np.block([[np.eye(3), -self.b[k][1][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]).T for k in names])
        g.g.setdefault("skins", []).append(dict(joints=[self.at[k] for k in names], inverseBindMatrices=g.put(inv, "f4")))
        g.node(name, None, mesh=g.mesh(name, v, n, t, material, color, top, w / 255, extra=extra), skin=len(g.g["skins"]) - 1)

    def part(self, name, bone, v, n, t, material, color=None, **more):
        """A stiff part, given where it stands in the world."""
        return self.g.node(name, self.at[bone], mesh=self.g.mesh(name, v - self.b[bone][1], n, t, material, color, **more))

    def eyes(self, r, lid, coat, iris=0.96, pupil=0.74):
        """Dark, shiny buttons, with lids in the coat around them (tone, cream, pink)."""
        g = self.g
        m = g.material("eye", (1, 1, 1), 0.06, dict(eye=dict(iris=iris, pupil=pupil)), clearcoat=dict(clearcoatFactor=1, clearcoatRoughnessFactor=0.03))
        ev, en, et = ball(r)
        turn = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)   # its pole looks along +Z
        em = g.mesh("eye", ev @ turn.T, en @ turn.T, et, m)
        lv, ln, lt = ball(r * 1.035, 32, 14, np.pi / 2)
        one, rim = np.ones(len(lv)), step(0.22, 0.08, lv[:, 1] / r)
        color = np.stack([one * coat[0] * (1 - rim), one * coat[1] * (1 - rim), one * coat[2] * (1 - rim), 1 - 0.93 * rim], -1)
        long = dict(_LONG=one * 0.008) if "fur" in g.g["materials"][lid].get("extras", {}) else {}
        up, low = g.mesh("lid", lv, ln, lt, lid, color, extra=long), g.mesh("low", lv * V(1, -1, 1), ln * V(1, 0.2, 1) + V(0, 0.4, 0.3), lt[:, ::-1], lid, color, extra=long)
        for s in "LR":
            g.node("ball" + s, self.at["eye" + s], mesh=em)
            g.node("upper" + s, self.at["lid" + s], mesh=up)
            g.node("lower" + s, self.at["low" + s], mesh=low)

    def lips(self, f, y, bone="head", wide=0.07, out=0.012, big=1.0, material=None):
        """A small mouth on the body f: smiles, sulks, opens."""
        def at(w, up, thick, bend, y=y):
            u, k = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(0, 1, 11), indexing="ij")
            edge = np.sqrt(np.clip(1 - u ** 2, 0, 1))
            x, yy = u * w, y + bend * u ** 2 + up * edge - k * thick * edge ** 0.8 - k * 0.013
            return np.stack([x, yy, ground(f, x, yy) + out], -1).reshape(-1, 3), u.ravel(), k.ravel()
        soft, u, k = at(wide, 0, 0.010, 0.026)
        shapes = dict(smile=at(wide * 1.5, 0, 0.014, 0.050)[0], sad=at(wide * 0.95, 0, 0.012, -0.036, y + 0.006)[0], open=at(wide * 1.12, 0.008, 0.105 * big, 0.022)[0])
        tongue = step(1.0, 0.7, np.hypot(u / 0.74, (k - 1.0) / 0.56))
        c = np.stack([mix(0.20, 0.93, tongue), mix(0.05, 0.38, tongue), mix(0.07, 0.40, tongue), np.ones_like(u)], -1)
        m = self.g.material("mouth", (1, 1, 1), 0.4) if material is None else material
        b = self.b[bone][1]
        self.mouth = self.g.node("mouth", self.at[bone], mesh=self.g.mesh("mouth", soft - b, slope(f, soft), sheet(33, 11), m, c, morphs={n: s - soft for n, s in shapes.items()}))

    def clip(self, name, secs, f):
        k = np.linspace(0, 1, int(secs * 20) + 1)
        e = np.ones_like(k)
        o = dict(y=0, x=0, tall=0, lean=0, nod=0, tilt=0, yaw=0, al=(0, 0, 0), ar=(0, 0, 0), hl=0, hr=0, ears=0, twitch=0, lid=0, low=0, brow=0, smile=0.3, sad=0, open=0, fl=0, fr=0, ey=0, ex=0) | f(2 * np.pi * k)
        tall, L = o["tall"] * e, self.lift
        q = lambda *a: quat(*(x * e for x in a))
        move = lambda n, *d: np.stack([(self.b[n][1] - (self.b[self.b[n][0]][1] if self.b[n][0] else 0))[i] + d[i] * e for i in range(3)], -1)
        arm = lambda a, s: q(-np.asarray(a[0]), a[2] * s, (np.asarray(a[1], float) * L - self.hang * step(25, 0, np.abs(np.asarray(a[1], float)))) * s)
        lo, hi = self.shut
        tracks = {
            "root": ("translation", lambda s: move("root", o["x"], o["y"], 0)),
            "head": ("rotation", lambda s: q(o["nod"], o["yaw"], o["tilt"])),
            # Arms: the first swings forward, the second lifts sideways.
            "arm": ("rotation", lambda s: arm(o["al"] if s > 0 else o["ar"], s)),
            "hand": ("rotation", lambda s: q(-np.asarray(o["hl" if s > 0 else "hr"]) * 0.5, 0, np.asarray(o["hl" if s > 0 else "hr"]) * s)),
            "ear": ("rotation", lambda s: q(0, 0, (np.asarray(o["ears"]) + (o["twitch"] if s > 0 else 0)) * s)),
            "foot": ("rotation", lambda s: q(-np.asarray(o["fl" if s > 0 else "fr"]), 0, 0)),
            "eye": ("rotation", lambda s: q(o["ex"], o["ey"], 0)),
            # 0 is wide open, 1 shut.
            "lid": ("rotation", lambda s: q(mix(lo, hi, np.clip(np.asarray(o["lid"]) + 0.05, 0, 1)), 0, s * np.asarray(o["brow"]))),
            "low": ("rotation", lambda s: q(mix(-lo, -26, np.clip(np.asarray(o["low"]), 0, 1)), 0, 0)),
        }
        out = [(self.at["body"], "rotation", q(0, 0, o["lean"])), (self.at["body"], "scale", np.stack([1 - tall * 0.55, 1 + tall, 1 - tall * 0.55], -1))]
        for n, (path, make) in tracks.items():
            for s, w in (("", 1), ("L", 1), ("R", -1)):
                if n + s in self.at:
                    out.append((self.at[n + s], path, make(w)))
        if self.mouth is not None:
            out.append((self.mouth, "weights", np.stack([o[x] * e for x in ("smile", "sad", "open")], -1)))
        self.g.clip(name, k * secs, out + self.more(name, k * secs, o, e))
    more = staticmethod(lambda name, t, o, e: [])

    def acts(self):
        hump = lambda a, p=1: np.clip(S(a), 0, None) ** p
        clip = self.clip
        clip("idle", 6, lambda a: dict(tall=0.014 * S(2 * a), lean=1.8 * S(a), nod=1.5 * S(2 * a + 1), tilt=2.6 * S(a + 0.6), al=(4 * S(2 * a), 3 * S(2 * a), 0), ar=(4 * S(2 * a + 0.5), 3 * S(2 * a), 0), twitch=12 * hump(a * 3 - 1) * (a > 4.2) * (a < 5.24), smile=0.45))
        clip("hello", 1.6, lambda a: dict(tall=0.03 * S(2 * a), lean=3 * S(a), tilt=-8 + 2 * S(a), ar=(20, 112 + 14 * S(2 * a), 0), hr=20 + 26 * S(2 * a - 0.7), al=(8, 14, 0), smile=0.8, open=0.75, ears=14 + 5 * S(2 * a)))
        clip("ask", 2.4, lambda a: dict(y=0.05 * hump(2 * a), tall=0.03 * S(2 * a - 0.6), ar=(26, 118 + 5 * S(2 * a), 0), hr=8 + 8 * S(2 * a), al=(8, 6, 0), tilt=7 + 2 * S(a), nod=-3, smile=0.5, open=0.18, ears=10 + 6 * S(2 * a)))
        clip("think", 2.4, lambda a: dict(tall=0.012 * S(4 * a), nod=7 + 2 * S(a), yaw=4 * S(a), al=(58 + 11 * S(6 * a), 2, -26), ar=(58 + 11 * S(6 * a + 2.6), 2, -26), hl=18 + 8 * S(6 * a), hr=18 + 8 * S(6 * a + 2.6), ex=8, ey=7 * S(a), smile=0.1, ears=4 * S(2 * a), lid=0.06))
        clip("happy", 0.8, lambda a: dict(y=0.22 * hump(a, 0.8), tall=0.10 * S(a - 0.5) - 0.02, al=(15, 112 + 16 * S(a - 0.8), 0), ar=(15, 112 + 16 * S(a - 0.8), 0), hl=15, hr=15, fl=18 * hump(a), fr=18 * hump(a), smile=1, open=0.85, low=0.92, lid=0.5, nod=-5, ears=22 * S(a - 1.4) + 14))
        clip("sorry", 4, lambda a: dict(tall=-0.05 + 0.008 * S(2 * a), nod=11, tilt=6 + S(a), al=(40, -2, -34), ar=(40, -2, -34), hl=26, hr=26, sad=1, smile=0, lid=0.30, brow=-20, ears=-7, ex=-2, ey=4 * S(a)))
        clip("sleep", 5, lambda a: dict(tall=-0.09 + 0.034 * S(a), nod=11 + 2 * S(a), tilt=6, al=(6, -3, 0), ar=(6, -3, 0), lid=0.95, low=0.45, ears=-6, smile=0.3, open=0.06 * hump(a)))
        clip("wow", 2, lambda a: dict(tall=0.07 + 0.01 * S(4 * a), al=(44, 46, -10), ar=(44, 46, -10), hl=36, hr=36, open=0.9, smile=0, lid=-0.05, nod=-5, ears=34 + 4 * S(4 * a)))
        clip("listen", 3, lambda a: dict(tilt=-13 + 1.5 * S(a), lean=-4, tall=0.02 + 0.008 * S(2 * a), nod=2 + 3 * hump(2 * a), ears=22, twitch=9 * S(2 * a), smile=0.4))

    def save(self, name, hat):
        """hat: how high on the head something put on sits, and half the width there."""
        self.g.node("hat", self.at["head"], translation=(V(0, hat[0], 0) - self.b["head"][1] * V(1, 1, 0)).tolist(), extras=dict(wide=hat[1]))
        out = pathlib.Path(__file__).parents[2] / f"src/mate/figures/models/{name}.glb"
        self.g.save(out)
        print(name, sum(self.g.g["accessors"][p["indices"]]["count"] for m in self.g.g["meshes"] for p in m["primitives"]) // 3, "faces", out.stat().st_size // 1024, "KB")
