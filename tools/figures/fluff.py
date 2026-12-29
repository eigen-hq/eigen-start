"""Flausch, a small furry fellow, sculpted from distance fields.

  python3 -m venv v && v/bin/pip install numpy scikit-image && v/bin/python tools/figures/fluff.py

Y is up, it looks along +Z, the floor is at 0 and it stands about two units tall.
Colours are shades of grey where the person's own colour comes in (COLOR_0.a = how much).
"""
import sys, pathlib
import numpy as np
from skimage.measure import marching_cubes
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from glb import Glb

V = lambda *a: np.array(a, float)
mix = lambda a, b, t: a + (b - a) * t
def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

# ---- the body as a field ----
def ell(p, c, r):
    q = (p - c) / r
    k = np.linalg.norm(q, axis=-1)
    return k * (k - 1) / np.maximum(np.linalg.norm(q / r, axis=-1), 1e-6)
def limb(p, a, b, ra, rb):
    t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - mix(ra, rb, t)
def join(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return mix(b, a, h) - k * h * (1 - h)
def carve(a, b, k):
    return -join(-a, b, k)

EYE, ER = V(0.25, 1.11, 0.515), 0.222
SHOULDER, ELBOW, HAND = V(0.62, 0.84, 0.08), V(0.83, 0.62, 0.16), V(0.90, 0.43, 0.26)
EAR, EARTIP = V(0.47, 1.53, -0.04), V(0.66, 1.73, -0.02)
FOOT = V(0.33, 0.12, 0.24)
TOES = [V(0.20, 0.095, 0.50), V(0.33, 0.10, 0.545), V(0.46, 0.095, 0.50)]
FINGERS = [V(0.835, 0.315, 0.33), V(0.91, 0.285, 0.31), V(0.985, 0.325, 0.27)]
BROW = V(0.262, 1.425, 0.50)
def field(p):
    q = p * V(1, 1, 1)
    q[..., 0] = np.abs(q[..., 0])
    d = ell(q, V(0, 0.98, -0.02), V(0.70, 0.72, 0.62))
    d = join(d, ell(q, V(0, 0.58, 0.02), V(0.76, 0.50, 0.68)), 0.22)
    d = join(d, ell(q, V(0.24, 0.86, 0.40), V(0.26, 0.20, 0.24)), 0.16)   # cheeks
    d = join(d, ell(q, V(0, 0.88, 0.53), V(0.20, 0.15, 0.17)), 0.12)      # muzzle
    d = join(d, limb(q, SHOULDER, ELBOW, 0.140, 0.118), 0.10)
    d = join(d, limb(q, ELBOW, HAND, 0.118, 0.138), 0.04)
    for c in FINGERS:
        d = join(d, np.linalg.norm(q - c, axis=-1) - 0.062, 0.035)
    d = join(d, limb(q, EAR, EARTIP, 0.15, 0.125), 0.08)
    d = carve(d, np.linalg.norm((q - V(0.60, 1.68, 0.13)) / V(1, 1.1, 0.75), axis=-1) - 0.095, 0.05)
    d = carve(d, np.linalg.norm(q - EYE, axis=-1) - (ER + 0.004), 0.035)
    d = join(d, ell(q, FOOT, V(0.23, 0.14, 0.31)), 0.05)
    for c in TOES:
        d = join(d, np.linalg.norm(q - c, axis=-1) - 0.082, 0.035)
    return d
def slope(f, p, e=0.004):
    g = np.stack([f(p + e * a) - f(p - e * a) for a in np.eye(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
def mesh(f, lo, hi, s):
    ax = [np.arange(a, b + s, s) for a, b in zip(lo, hi)]
    vol = f(np.stack(np.meshgrid(*ax, indexing="ij"), -1))
    v, t, _, _ = marching_cubes(vol, 0, spacing=(s, s, s))
    v += V(*lo)
    v -= f(v)[:, None] * slope(f, v) * 0.9
    n = slope(f, v)
    a, b, c = (v[t[:, i]] for i in range(3))
    if (np.einsum("ij,ij->i", np.cross(b - a, c - a), n[t[:, 0]]) < 0).mean() > 0.5:
        t = t[:, ::-1]
    return v, n, t
v, n, t = mesh(field, (-1.25, -0.08, -0.85), (1.25, 2.0, 0.9), 0.041)
side = np.where(v[:, 0] >= 0, 1, -1)
m = np.abs(v[:, 0:1]) * V(1, 0, 0) + v * V(0, 1, 1)
near = lambda c, r: np.linalg.norm((m - c) / r, axis=-1)

# ---- how long its fur is, and its colours ----
dEye, arm = np.linalg.norm(m - EYE, axis=-1), np.minimum(limb(m, SHOULDER, ELBOW, 0.140, 0.118), limb(m, ELBOW, HAND, 0.118, 0.138))
for c in FINGERS:
    arm = np.minimum(arm, np.linalg.norm(m - c, axis=-1) - 0.062)
isArm = step(0.10, 0.03, arm) * step(0.62, 0.74, m[:, 0])
isFoot = step(0.10, 0.03, ell(m, FOOT, V(0.23, 0.14, 0.33))) * step(0.28, 0.2, m[:, 1])
isEar = step(0.05, 0.0, limb(m, EAR, EARTIP, 0.15, 0.125)) * step(1.5, 1.6, m[:, 1])
tips = np.maximum(*(step(1.25, 0.8, np.min([near(c, r) for c in cs], 0)) for cs, r in ((TOES, 0.085), (FINGERS, 0.075))))
blush = step(1.2, 0.2, near(V(0.45, 0.89, 0.50), V(0.15, 0.10, 0.25)))
inEar = step(1.25, 0.85, near(V(0.60, 1.68, 0.09), V(0.10, 0.11, 0.10)))
front = step(0.05, 0.3, v[:, 2])
face = step(1.25, 0.8, np.minimum(near(V(0.24, 1.08, 0.5), V(0.30, 0.31, 0.5)), near(V(0, 0.90, 0.6), V(0.36, 0.22, 0.4)))) * front
belly = step(1.15, 0.7, near(V(0, 0.47, 0.6), V(0.46, 0.36, 0.5))) * front
muzzle = step(1.3, 0.9, near(V(0, 0.88, 0.62), V(0.20, 0.15, 0.2)))
crown = step(1.35, 1.75, m[:, 1]) * step(0.42, 0.1, m[:, 0])
long = 0.15 + 0.035 * step(0.9, 0.4, m[:, 1])
for w, l in ((belly, 0.115), (isArm, 0.095), (isEar, 0.085), (face, 0.052), (muzzle, 0.030), (isFoot, 0.055), (inEar, 0.03), (tips, 0.022), (crown, 0.34)):
    long = mix(long, l, w)
# Nothing hangs into its mouth.
long = mix(long, 0.005, step(1.25, 0.85, near(V(0, 0.805, 0.70), V(0.18, 0.075, 0.3))))
long *= step(ER + 0.004, ER + 0.075, dEye) * 0.93 + 0.07
long *= mix(1, 0.25, step(0.05, 0.0, m[:, 1]))
long = np.where(dEye < ER + 0.012, 0, long)
# r: light or dark, g: warm cream instead of the colour, b: pink skin, a: shade from what is beside it
cream = np.clip(np.maximum.reduce([face * 0.95, belly * 0.9, muzzle, tips * 0.75]), 0, 1)
tone = 0.62 + 0.22 * step(0.2, 1.7, m[:, 1]) - 0.12 * step(0.1, -0.6, v[:, 2]) - 0.10 * isArm * step(0.55, 0.35, m[:, 1]) - 0.12 * isFoot
ao = np.ones(len(v))
for d in (0.05, 0.12, 0.22, 0.34):
    ao -= np.clip(d - field(v + n * d), 0, None) / d * 0.27
ao = np.clip(ao, 0.12, 1) * (0.62 + 0.38 * step(0, 0.45, v[:, 1]))
color = np.stack([tone, cream, np.maximum(np.maximum(inEar * 0.9, blush * 0.5), step(ER + 0.05, ER, dEye) * 0.5), ao], -1)

# ---- bones ----
B = dict(root=(None, V(0, 0, 0)), body=("root", V(0, 0.22, 0)), head=("body", V(0, 0.84, 0)))
for s, k in (("L", 1), ("R", -1)):
    f = V(k, 1, 1)
    B |= {"arm" + s: ("body", SHOULDER * f), "hand" + s: ("arm" + s, ELBOW * f), "ear" + s: ("head", EAR * f), "foot" + s: ("root", V(0.33, 0.1, 0.05) * f), "eye" + s: ("head", EYE * f), "lid" + s: ("head", EYE * f), "low" + s: ("head", EYE * f), "brow" + s: ("head", BROW * f)}
names, SKIN = list(B), ["body", "head", "armL", "armR", "handL", "handR", "earL", "earR", "footL", "footR"]
W = {k: np.zeros(len(v)) for k in SKIN}
L = side > 0
wa = step(0.10, -0.02, arm) * step(0.52, 0.72, m[:, 0] - 0.35 * (m[:, 1] - 0.86)) * (m[:, 1] < 1.12)
along = np.clip(((m - SHOULDER) @ (HAND - SHOULDER)) / ((HAND - SHOULDER) @ (HAND - SHOULDER)), 0, 1)
wh = step(0.38, 0.68, along)
we, wf = step(1.50, 1.68, m[:, 1]) * step(0.36, 0.5, m[:, 0]), isFoot
# All of what is around the mouth goes with the head, or a nod would push the mouth into it.
head = np.maximum(step(0.50, 1.05, m[:, 1]), step(1.9, 1.0, near(V(0, 0.88, 0.66), V(0.27, 0.15, 0.4))))
rest = (1 - wa) * (1 - wf) * (1 - we)
for s, on in (("L", L), ("R", ~L)):
    W["arm" + s], W["hand" + s], W["ear" + s], W["foot" + s] = wa * (1 - wh) * on, wa * wh * on, we * on, wf * on
W["head"], W["body"] = rest * head, rest * (1 - head)
M = np.stack([W[k] for k in SKIN], 1)
top = np.argsort(-M, 1)[:, :4]
wt = np.take_along_axis(M, top, 1)
wt = np.round(wt / wt.sum(1, keepdims=True) * 255)
wt[:, 0] += 255 - wt.sum(1)
wt /= 255

# ---- the rest of it ----
def ball(r, a=40, b=28, cut=np.pi):
    th, ph = np.meshgrid(np.linspace(0, cut, b), np.linspace(0, 2 * np.pi, a + 1), indexing="ij")
    p = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], -1).reshape(-1, 3)
    i = np.arange((b - 1) * (a + 1)).reshape(b - 1, a + 1)[:, :-1].ravel()
    return p * r, p, np.concatenate([np.stack([i, i + 1, i + a + 1], 1), np.stack([i + 1, i + a + 2, i + a + 1], 1)])
def ground(x, y, z=1.2):
    """Where the body's front is, at x and y."""
    p = np.stack([x, y, np.full_like(x, z)], -1)
    for _ in range(60):
        p[..., 2] -= field(p) * 0.8
    return p[..., 2]
def lips(wide, up, thick, bend, at=0.835):
    """Its mouth: a sheet between an upper and a lower lip."""
    u, w = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(0, 1, 11), indexing="ij")
    edge = np.sqrt(np.clip(1 - u ** 2, 0, 1))
    x, y = u * wide, at + bend * (u ** 2) + up * edge - w * thick * edge ** 0.8 - w * 0.012
    return np.stack([x, y, ground(x, y) + 0.040 - 0.02 * edge * np.sin(w * np.pi) * min(1, thick * 8)], -1).reshape(-1, 3), u.ravel(), w.ravel()
soft, u, w = lips(0.130, 0, 0.017, 0.040)
glad, sad, open_ = lips(0.185, 0, 0.016, 0.075)[0], lips(0.115, 0.0, 0.018, -0.070, 0.850)[0], lips(0.150, 0.012, 0.165, 0.045)[0]
i = (np.arange(32)[:, None] * 11 + np.arange(10)).ravel()
mt = np.concatenate([np.stack([i, i + 1, i + 11], 1), np.stack([i + 1, i + 12, i + 11], 1)])
tongue = step(1.0, 0.75, np.hypot(u / 0.72, (w - 1.0) / 0.52))
mc = np.stack([mix(0.13, 0.86, tongue) * mix(0.45, 1, w), mix(0.03, 0.27, tongue) * mix(0.45, 1, w), mix(0.05, 0.30, tongue) * mix(0.45, 1, w), np.ones_like(u)], -1)

NOSE = V(0, 0.972, 0.70)
def nose(p):
    q = p - NOSE
    q[..., 0] = np.abs(q[..., 0])
    d = join(ell(q, V(0.036, 0.012, 0), V(0.052, 0.040, 0.05)), ell(q, V(0, -0.014, 0), V(0.036, 0.038, 0.045)), 0.03)
    return carve(d, np.linalg.norm((q - V(0.045, -0.006, 0.052)) / V(1.1, 0.7, 1), axis=-1) - 0.012, 0.012)
nv, nn, nt = mesh(nose, NOSE - 0.13, NOSE + 0.13, 0.0105)

g = Glb("Eigen, AGPL-3.0")
at = {}
for k in names:
    p, c = B[k]
    at[k] = g.node(k, None if p is None else at[p], translation=(c - (B[p][1] if p else 0)).tolist())
fur = g.material("fur", (1, 1, 1), 0.85, dict(fur=dict(cell=0.0128, shells=30)))
eyes = g.material("eye", (1, 1, 1), 0.06, dict(eye=dict(iris=0.80, pupil=0.46)), clearcoat=dict(clearcoatFactor=1, clearcoatRoughnessFactor=0.03))
mouth = g.material("mouth", (1, 1, 1), 0.32)
wet = g.material("nose", (0.16, 0.055, 0.065), 0.24, clearcoat=dict(clearcoatFactor=0.7, clearcoatRoughnessFactor=0.2))
skin = dict(joints=[at[k] for k in SKIN], inverseBindMatrices=g.put(np.stack([np.block([[np.eye(3), -B[k][1][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]).T for k in SKIN]), "f4"))
g.g["skins"] = [skin]
rnd = np.zeros((len(v), 1))
g.node("fluff", None, mesh=g.mesh("fluff", v, n, t.copy(), fur, color, top, wt, extra=dict(_LONG=long)), skin=0)
ev, en, et = ball(ER)
# The eye looks along +Z: its pole goes there.
turn = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
em = g.mesh("eye", ev @ turn.T, en @ turn.T, et[:, ::-1] if False else et, eyes)
lv, ln, lt = ball(ER + 0.006, 36, 16, np.pi / 2)
rim = 1 - 0.8 * step(0.13, 0.02, lv[:, 1] / ER)   # lashes, a hint of them
one = np.ones(len(lv))
down = lambda dark: dict(color=np.stack([one * 0.9, one * 0.72, one * 0.05, 1 - (1 - rim) * dark], -1), extra=dict(_LONG=one * 0.011))
lm = g.mesh("lid", lv, ln, lt, fur, **down(1))
bm = g.mesh("low", lv * V(1, -1, 1), ln * V(1, 0.2, 1) + V(0, 0.4, 0.3), lt[:, ::-1], fur, **down(0.4))
for s in "LR":
    g.node("ball" + s, at["eye" + s], mesh=em)
    g.node("upper" + s, at["lid" + s], mesh=lm)
    g.node("lower" + s, at["low" + s], mesh=bm)
# Its brows are fur of their own, so that they can move.
for s, k in (("L", 1), ("R", -1)):
    arc = lambda p: limb(p, V(-0.085 * k, -0.012, 0.012), V(0.01 * k, 0.012, 0.010), 0.024, 0.034)
    bend = lambda p: join(arc(p), limb(p, V(0.01 * k, 0.012, 0.010), V(0.095 * k, -0.022, -0.035), 0.034, 0.018), 0.02)
    wv, wn, wt_ = mesh(bend, (-0.16, -0.08, -0.09), (0.16, 0.08, 0.08), 0.016)
    one = np.ones(len(wv))
    g.node("tuft" + s, at["brow" + s], mesh=g.mesh("tuft" + s, wv, wn, wt_, fur, np.stack([one * 0.22, one * 0, one * 0, one], -1), extra=dict(_LONG=one * 0.05)))
hc = B["head"][1]
mo = g.node("mouth", at["head"], mesh=g.mesh("mouth", soft - hc, slope(field, soft), mt, mouth, mc, morphs=dict(smile=glad - soft, sad=sad - soft, open=open_ - soft)))
g.node("nose", at["head"], mesh=g.mesh("nose", nv - hc, nn, nt, wet))

# One tooth, a little off the middle.
tv, tn, tt = ball(1, 16, 12)
tc = V(0.043, 0.833, 0)
tc[2] = ground(tc[:1], tc[1:2])[0] + 0.040
g.node("tooth", at["head"], translation=(tc - hc).tolist(), mesh=g.mesh("tooth", tv * V(0.017, 0.017, 0.008), tn, tt, g.material("tooth", (0.95, 0.92, 0.84), 0.2)))

# ---- what it does ----
def quat(x=0, y=0, z=0):
    x, y, z = np.broadcast_arrays(*(np.radians(np.asarray(a, float)) / 2 for a in (x, y, z)))
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.stack([sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz], -1)
def clip(name, secs, f):
    k = np.linspace(0, 1, int(secs * 20) + 1)
    o = dict(y=0, x=0, tall=0, lean=0, nod=0, tilt=0, yaw=0, al=(0, 0, 0), ar=(0, 0, 0), hl=0, hr=0, ears=0, twitch=0, lid=0, low=0, brow=0, up=0, smile=0.35, sad=0, open=0, fl=0, fr=0, ey=0, ex=0) | f(2 * np.pi * k)
    e = np.ones_like(k)
    tr = lambda n, *d: np.stack([(B[n][1] - (B[B[n][0]][1] if B[n][0] else 0))[i] + d[i] * e for i in range(3)], -1)
    tall = o["tall"] * e
    q = lambda *a: quat(*(x * e for x in a))
    al, ar = o["al"], o["ar"]
    lo = lambda a: a - 13 * step(25, 0, np.abs(np.asarray(a, float)))   # arms hang, they were sculpted held out
    g.clip(name, k * secs, [
        (at["root"], "translation", tr("root", o["x"], o["y"], 0)),
        (at["body"], "rotation", q(0, 0, o["lean"])), (at["body"], "scale", np.stack([1 - tall * 0.55, 1 + tall, 1 - tall * 0.55], -1)),
        (at["head"], "rotation", q(o["nod"], o["yaw"], o["tilt"])),
        # Arms: x swings forward, z lifts sideways.
        (at["armL"], "rotation", q(-al[0], al[2], lo(al[1]))), (at["armR"], "rotation", q(-ar[0], -ar[2], -lo(ar[1]))),
        (at["handL"], "rotation", q(-np.asarray(o["hl"]) * 0.5, 0, o["hl"])), (at["handR"], "rotation", q(-np.asarray(o["hr"]) * 0.5, 0, -np.asarray(o["hr"]))),
        (at["earL"], "rotation", q(0, 0, -o["ears"] + o["twitch"])), (at["earR"], "rotation", q(0, 0, np.asarray(o["ears"]) * 1.0)),
        (at["footL"], "rotation", q(-np.asarray(o["fl"]), 0, 0)), (at["footR"], "rotation", q(-np.asarray(o["fr"]), 0, 0)),
        *[(at["eye" + s], "rotation", q(o["ex"], o["ey"], 0)) for s in "LR"],
        # 0 is wide open, 1 shut.
        *[(at["lid" + s], "rotation", q(mix(-68, 80, np.clip(np.asarray(o["lid"]) + 0.16, 0, 1)), 0, k * np.asarray(o["brow"]))) for s, k in (("L", 1), ("R", -1))],
        *[(at["low" + s], "rotation", q(mix(58, -20, np.clip(np.asarray(o["low"]) + 0.08, 0, 1)), 0, 0)) for s in "LR"],
        *[(at["brow" + s], "translation", tr("brow" + s, 0, o["up"], 0)) for s in "LR"],
        *[(at["brow" + s], "rotation", q(0, 0, k * np.asarray(o["brow"]))) for s, k in (("L", 1), ("R", -1))],
        (mo, "weights", np.stack([o[x] * e for x in ("smile", "sad", "open")], -1)),
    ])
S, C = np.sin, np.cos
hump = lambda a, p=1: np.clip(S(a), 0, None) ** p
clip("idle", 6, lambda a: dict(tall=0.012 * S(2 * a), lean=1.6 * S(a), nod=1.5 * S(2 * a + 1), tilt=2 * S(a + 0.6), al=(4 * S(2 * a), 3 * S(2 * a), 0), ar=(4 * S(2 * a + 0.5), 3 * S(2 * a), 0), twitch=9 * hump(a * 3 - 1) * (a > 4.2) * (a < 5.24), smile=0.55, up=0.006 * S(2 * a)))
clip("hello", 1.6, lambda a: dict(tall=0.025 * S(2 * a), lean=3 * S(a), tilt=-7 + 2 * S(a), ar=(20, 112 + 12 * S(2 * a), 0), hr=28 + 30 * S(2 * a - 0.7), al=(6, 8, 0), smile=1, open=0.75, low=0.35, up=0.035, brow=4, ears=-6))
clip("ask", 2.4, lambda a: dict(y=0.05 * hump(2 * a), tall=0.03 * S(2 * a - 0.6), ar=(26, 122 + 5 * S(2 * a), 0), hr=8 + 8 * S(2 * a), al=(8, 4, 0), tilt=5 + 2 * S(a), nod=-5, smile=0.7, open=0.12, lid=-0.1, up=0.04, brow=-6, ears=-8))
clip("think", 2.4, lambda a: dict(tall=0.012 * S(4 * a), nod=11 + 2 * S(a), yaw=4 * S(a), al=(62 + 9 * S(6 * a), 2, -26), ar=(62 + 9 * S(6 * a + 2.6), 2, -26), hl=22 + 8 * S(6 * a), hr=22 + 8 * S(6 * a + 2.6), ex=8, ey=7 * S(a), smile=0.15, ears=4 * S(2 * a), lid=0.06, up=-0.022, brow=9))
clip("happy", 0.8, lambda a: dict(y=0.22 * hump(a, 0.8), tall=0.10 * S(a - 0.5) - 0.02, al=(15, 116 + 16 * S(a - 0.8), 0), ar=(15, 116 + 16 * S(a - 0.8), 0), hl=15, hr=15, fl=18 * hump(a), fr=18 * hump(a), smile=1, open=1, low=0.8, lid=0.10, up=0.03, brow=3, nod=-6, ears=14 * S(a - 1.4)))
clip("sorry", 4, lambda a: dict(tall=-0.045 + 0.008 * S(2 * a), nod=15, tilt=6 + S(a), al=(40, -4, -34), ar=(40, -4, -34), hl=30, hr=30, sad=1, smile=0, lid=0.10, brow=-27, up=0.02, ears=32, ex=-3, ey=4 * S(a)))
clip("sleep", 5, lambda a: dict(tall=-0.09 + 0.032 * S(a), nod=16 + 2 * S(a), tilt=5, al=(6, -3, 0), ar=(6, -3, 0), lid=0.84, low=0.1, up=-0.02, brow=-5, ears=24, smile=0.35, open=0.05 * hump(a)))
clip("wow", 2, lambda a: dict(tall=0.07 + 0.01 * S(4 * a), al=(48, 46, -10), ar=(48, 46, -10), hl=40, hr=40, open=1, smile=0, lid=-0.16, low=-0.08, up=0.06, nod=-6, ears=-16))
clip("listen", 3, lambda a: dict(tilt=-12 + 1.5 * S(a), lean=-4, tall=0.02 + 0.008 * S(2 * a), nod=3 + 3 * hump(2 * a), ears=-14, twitch=6 * S(2 * a), smile=0.45, up=0.02 + 0.01 * S(2 * a), brow=-5, lid=-0.04))
out = pathlib.Path(__file__).parents[2] / "src/mate/figures/models/fluff.glb"
g.save(out)
print(len(v), "points", len(t), "faces", out.stat().st_size // 1024, "KB")
