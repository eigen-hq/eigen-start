"""Klapp, a small laptop, soft at its corners: the face is on its screen, the keys are at its feet. See sculpt.py."""
from sculpt import *

TILT = np.radians(-24)
R = np.array([[1, 0, 0], [0, C(TILT), S(TILT)], [0, -S(TILT), C(TILT)]])   # the keys lean towards who looks
DECK, HEAD = V(0, 0.33, 0.20), V(0, 1.10, -0.20)
SHOULDER, ELBOW, HAND = V(0.86, 0.60, -0.10), V(1.02, 0.46, 0.06), V(1.06, 0.30, 0.22)
FOOT = V(0.40, 0.105, 0.60)
deck = lambda p: box((p - DECK) @ R, V(0, 0, 0), V(0.86, 0.085, 0.47), 0.080)
def corners(p, c, half, r, thick):   # a slab whose outline is rounder than its edge
    q = np.abs(p - c)
    d = np.linalg.norm(np.maximum(q[..., :2] - (V(*half) - r), 0), axis=-1) + np.minimum((q[..., :2] - (V(*half) - r)).max(-1), 0) - r
    w = np.stack([d, q[..., 2] - thick], -1)
    return d, w
def slab(p, c, half, r, thick, soft):
    d, w = corners(p, c, half, r - 0, thick)
    w = w + soft
    return np.linalg.norm(np.maximum(w, 0), axis=-1) + np.minimum(w.max(-1), 0) - soft
case = lambda p: slab(p, HEAD, (0.88, 0.66), 0.24, 0.115, 0.075)
def base(p):
    q = (p - DECK) @ R
    return slab(q[..., [0, 2, 1]], V(0, 0, 0), (0.88, 0.48), 0.20, 0.085, 0.055)
f = Figure({"root": (None, V(0, 0, 0)), "body": ("root", V(0, 0.16, 0)), "head": ("body", V(0, 0.44, -0.20)), "face": ("head", HEAD), "arm*": ("body", SHOULDER), "hand*": ("arm*", ELBOW), "foot*": ("root", V(0.40, 0.12, 0.45)), "eye*": ("face", V(0.27, 1.16, -0.05))})
g = f.g
plastic = g.material("case", (1, 1, 1), 0.4, dict(skin=dict(rough=0.42, gloss=0.25)))
def coat(v, n, shape, tone=0.86, cream=0.0, pink=0.0):
    one = np.ones(len(v))
    return np.stack([one * tone, one * cream, one * pink, shade(shape, v, n, much=0.15)], -1)
both = lambda p: np.minimum(case(p), base(p))
v, n, t = mesh(case, HEAD - V(0.95, 0.72, 0.2), HEAD + V(0.95, 0.72, 0.2), 0.042)
f.part("case", "head", v, n, t, plastic, coat(v, n, both, 0.92))
v, n, t = mesh(base, DECK - V(0.95, 0.30, 0.60), DECK + V(0.95, 0.30, 0.60), 0.042)
f.part("deck", "body", v, n, t, plastic, coat(v, n, base, 0.78))
v, n, t = mesh(lambda p: limb(p, V(-0.42, 0.42, -0.21), V(0.42, 0.42, -0.21), 0.075, 0.075), (-0.6, 0.3, -0.33), (0.6, 0.54, -0.09), 0.035)
f.part("hinge", "body", v, n, t, plastic, coat(v, n, both, 0.45))
GLASS = HEAD + V(0, 0.01, 0.067)
glass = lambda p: slab(p, GLASS, (0.775, 0.55), 0.17, 0.060, 0.034)
v, n, t = mesh(glass, GLASS - V(0.85, 0.62, 0.11), GLASS + V(0.85, 0.62, 0.11), 0.026)
f.part("glass", "head", v, n, t, g.material("glass", (0.018, 0.018, 0.030), 0.16, clearcoat=dict(clearcoatFactor=1, clearcoatRoughnessFactor=0.05)))
front = lambda p: p[..., 2] - (GLASS[2] + 0.060)

# ---- its face: light on the glass ----
light = g.material("glow", (1, 1, 1), 1, dict(glow={}))
u, k = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(0, 1, 9), indexing="ij")
z = np.full_like(u, front(V(0, 0, 0)) * -1 + 0.006)
put = lambda x, y: np.stack([x, y, z - f.b["eyeL"][1][2]], -1).reshape(-1, 3)
end = lambda p: np.clip(1 - np.abs(u) ** p, 0, 1) ** (1 / p)
eye = put(0.098 * u, (2 * k - 1) * 0.155 * end(2.4))
arch = lambda up, w=0.115: put(w * u, up * (1 - u ** 2) - up * 0.5 + (2 * k - 1) * 0.032 * end(4))
nz = np.tile(V(0, 0, 1), (u.size, 1))
em = g.mesh("eye", eye, nz, sheet(25, 9)[:, ::-1], light, morphs=dict(glad=arch(0.105) - eye, shut=arch(-0.075) - eye, sad=put(0.082 * u, (2 * k - 1) * 0.095 * end(2.4) - 0.02) - eye))
looks = {s: g.node("light" + s, f.at["eye" + s], mesh=em) for s in "LR"}
f.lips(front, 0.945, bone="face", wide=0.075, out=0.006, big=0.9, material=light)
pink = g.material("cheek", (0.95, 0.42, 0.46), 0.9)
for s, kx in (("L", 1), ("R", -1)):
    c = V(0.47 * kx, 0.985, 0)
    x, y = 0.075 * u, (2 * k - 1) * 0.040 * end(2)
    f.part("cheek" + s, "face", np.stack([c[0] + x, c[1] + y, z], -1).reshape(-1, 3), nz, sheet(25, 9)[:, ::-1], pink)
def more(name, t, o, e):
    glad, shut = np.clip(np.asarray(o["low"]) * 1.1, 0, 1) * (name != "sleep") * e, np.clip(np.asarray(o["lid"]) * 1.06, 0, 1) * (np.asarray(o["low"]) < 0.5) * (name == "sleep") * e
    big = (1.22 if name == "wow" else 1.0) * e
    tilt = np.asarray(o["brow"]) * 0.9
    return [x for s, kx in (("L", 1), ("R", -1)) for x in ((looks[s], "weights", np.stack([glad, shut, (name == "sorry") * e], -1)), (f.at["eye" + s], "scale", np.stack([big, big, e], -1)), (looks[s], "rotation", quat(0 * e, 0 * e, kx * tilt * e)))]
f.more = more

# ---- its keys ----
kv, kn, kt = ball(1, 12, 8)
kv = np.sign(kv) * np.abs(kv) ** 0.42
caps = [[], [], [], []]
for r in range(4):
    cols = 11 if r < 3 else 7
    for c in range(cols):
        wide = 0.060 if r < 3 or c != 3 else 0.27
        x = (c - 5) * 0.142 if r < 3 else (c - 3) * 0.142 + np.sign(c - 3) * 0.213
        o = V(x, 0.088, -0.27 + r * 0.145)
        q = kv * V(wide, 0.026, 0.060) + o
        caps[2].append(kt + sum(len(a) for a in caps[0]))
        caps[0].append(q @ R.T + DECK)
        caps[1].append(kn @ R.T)
        accent = (r, c) in ((0, 0), (2, 10), (3, 6))
        caps[3].append(np.tile(V(0.5 if accent else 1.0, 0.0 if accent else 0.85, 0.75 if accent else 0.0, 1), (len(kv), 1)))
f.part("keys", "body", np.concatenate(caps[0]), np.concatenate(caps[1]), np.concatenate(caps[2]), plastic, np.concatenate(caps[3]))

# ---- arms and feet ----
rubber = g.material("limbs", (1, 1, 1), 0.6, dict(skin=dict(rough=0.6)))
for s, kx in (("L", 1), ("R", -1)):
    K = V(kx, 1, 1)
    limbs = lambda p: join(np.minimum(limb(p, SHOULDER * K, ELBOW * K, 0.062, 0.062), limb(p, ELBOW * K, HAND * K, 0.062, 0.062)), join(ball_(p, HAND * K, 0.118), ball_(p, HAND * K + V(-0.085 * kx, 0.055, 0.045), 0.050), 0.04), 0.03)
    c = ELBOW * K
    v, n, t = mesh(limbs, c - V(0.42, 0.40, 0.36), c + V(0.42, 0.40, 0.42), 0.032)
    glove = step(0.15, 0.13, np.linalg.norm(v - HAND * K, axis=-1) - 0.02)
    along = step(-0.03, 0.05, (v - c) @ ((HAND - SHOULDER) * K))
    one = np.ones(len(v))
    f.skin("limb" + s, v, n, t, rubber, np.stack([one * 0.55, glove, one * 0, shade(limbs, v, n, much=0.1)], -1), {"arm" + s: 1 - along, "hand" + s: along})
    shoe = lambda p: ell(p, FOOT * K, V(0.155, 0.105, 0.20))
    v, n, t = mesh(shoe, FOOT * K - 0.25, FOOT * K + 0.25, 0.036)
    f.part("shoe" + s, "foot" + s, v, n, t, rubber, coat(v, n, shoe, 0.55, 1.0))
f.lift, f.hang = 1.0, 0
f.acts()
f.save("flip", hat=(1.74, 0.5))
