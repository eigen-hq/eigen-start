"""Flausch, a plush pup: a head larger than its body, ears that hang, button eyes. See sculpt.py."""
from sculpt import *

SHOULDER, ELBOW, HAND = V(0.45, 0.63, 0.16), V(0.58, 0.53, 0.24), V(0.65, 0.43, 0.30)
EAR, BEND, TIP = V(0.40, 1.50, -0.02), V(0.66, 1.38, 0.02), V(0.80, 1.02, 0.09)
SOLE, ER = V(0.29, 0.165, 0.47), 0.112
def bare(p):
    q = twin(p)
    d = ell(q, V(0, 1.08, 0), V(0.68, 0.55, 0.57))
    d = join(d, ell(q, V(0, 0.46, 0), V(0.53, 0.46, 0.48)), 0.13)
    d = join(d, ell(q, V(0.36, 0.90, 0.26), V(0.27, 0.20, 0.26)), 0.16)    # cheeks
    return join(d, ell(q, V(0, 0.905, 0.52), V(0.17, 0.115, 0.115)), 0.09)  # muzzle
EYE = V(0.285, 1.035, 0)
EYE[2] = ground(bare, EYE[:1], EYE[1])[0] - ER * 0.42
def flat(q):   # ears are thin
    return q * V(1, 1, 1.35)
def ear(q):
    return np.minimum(limb(flat(q), flat(EAR), flat(BEND), 0.085, 0.125), limb(flat(q), flat(BEND), flat(TIP), 0.125, 0.165)) / 1.2
def arm(q):
    return np.minimum(limb(q, SHOULDER, ELBOW, 0.125, 0.115), limb(q, ELBOW, HAND, 0.115, 0.118))
def field(p):
    q = twin(p)
    d = join(bare(p), arm(q), 0.05)
    d = join(d, ear(q), 0.05)
    d = join(d, ell(q, SOLE, V(0.175, 0.17, 0.15)), 0.05)
    return carve(d, ball_(q, EYE, ER + 0.002), 0.02)
v, n, t = mesh(field, (-1.15, -0.06, -0.75), (1.15, 1.85, 0.80), 0.040)
m = twin(v)
near = lambda c, r: np.linalg.norm((m - c) / r, axis=-1)

# ---- its coat ----
dEye = np.linalg.norm(m - EYE, axis=-1)
isArm, isEar = step(0.05, 0.01, arm(m)) * step(0.46, 0.56, m[:, 0]), step(0.05, 0.01, ear(m)) * step(0.44, 0.56, m[:, 0])
isFoot = step(1.35, 1.05, near(SOLE, V(0.175, 0.17, 0.15)))
muzzle = step(1.5, 0.75, near(V(0, 0.90, 0.60), V(0.25, 0.165, 0.3)))
belly = step(1.2, 0.6, near(V(0, 0.42, 0.50), V(0.34, 0.30, 0.4)))
blush = step(1.15, 0.1, near(V(0.445, 0.905, 0.42), V(0.125, 0.085, 0.3)))
crown = step(1.56, 1.66, m[:, 1]) * step(0.20, 0.05, m[:, 0])
long = np.full(len(v), 0.105)
for w, l in ((belly, 0.09), (isArm, 0.075), (isEar, 0.10), (step(0.72, 0.5, m[:, 0]) * step(0.30, 0.42, v[:, 2]) * step(0.68, 0.78, v[:, 1]) * step(1.38, 1.2, v[:, 1]), 0.055), (muzzle, 0.038), (isFoot, 0.045), (crown, 0.20)):
    long = mix(long, l, w)
long = mix(long, 0.006, step(1.25, 0.85, near(V(0, 0.845, 0.62), V(0.105, 0.055, 0.3))))   # nothing hangs into its mouth
long *= step(ER * 0.95, ER * 1.75, dEye) * 0.92 + 0.08
long *= mix(1, 0.3, step(0.05, 0.0, v[:, 1]))
cream = np.clip(np.maximum(muzzle, belly * 0.9 * (1 - isFoot) * (1 - isArm)), 0, 1)
tone = 0.70 + 0.22 * step(0.2, 1.6, v[:, 1]) - 0.22 * isEar
ao = shade(field, v, n) * (0.78 + 0.22 * step(0, 0.35, v[:, 1]))
ao = mix(ao, 1, np.maximum(0.8 * muzzle, 0.6 * isArm))
color = np.stack([tone, cream, blush * 0.62, ao], -1)

f = Figure({"root": (None, V(0, 0, 0)), "body": ("root", V(0, 0.12, 0)), "head": ("body", V(0, 0.76, 0)), "arm*": ("body", SHOULDER), "hand*": ("arm*", ELBOW), "ear*": ("head", EAR), "foot*": ("root", V(0.29, 0.10, 0.25)), "eye*": ("head", EYE), "lid*": ("head", EYE), "low*": ("head", EYE)})
fur = f.g.material("fur", (1, 1, 1), 0.85, dict(fur=dict(cell=0.0115)))
L = v[:, 0] >= 0
wa = step(0.06, -0.01, arm(m)) * step(0.42, 0.56, m[:, 0]) * (1 - isEar)
wh = step(0.45, 0.8, ((m - SHOULDER) @ (HAND - SHOULDER)) / ((HAND - SHOULDER) @ (HAND - SHOULDER)))
we, wf = step(0.05, 0.0, ear(m)) * step(0.42, 0.58, m[:, 0]), isFoot * step(0.10, 0.25, v[:, 2])
head = step(0.60, 0.86, v[:, 1])
rest = (1 - wa) * (1 - we) * (1 - wf)
W = {"body": rest * (1 - head), "head": rest * head}
for s, on in (("L", L), ("R", ~L)):
    W |= {"arm" + s: wa * (1 - wh) * on, "hand" + s: wa * wh * on, "ear" + s: we * on, "foot" + s: wf * on}
f.skin("fluff", v, n, t, fur, color, W, _LONG=long)
f.eyes(ER, fur, (0.86, 0.25, 0.0))
f.lips(bare, 0.862, wide=0.058, out=0.022)

NOSE = V(0, 0.948, 0)
NOSE[2] = ground(bare, NOSE[:1], NOSE[1])[0] + 0.022
nose = lambda p: join(ell(twin(p), NOSE + V(0.018, 0.006, 0), V(0.034, 0.026, 0.030)), ell(p, NOSE - V(0, 0.010, 0), V(0.024, 0.022, 0.026)), 0.02)
nv, nn, nt = mesh(nose, NOSE - 0.08, NOSE + 0.08, 0.0085)
f.part("nose", "head", nv, nn, nt, f.g.material("nose", (0.30, 0.13, 0.13), 0.3, clearcoat=dict(clearcoatFactor=0.6, clearcoatRoughnessFactor=0.25)))
# Soft pads on its soles.
pad = f.g.material("pad", (0.93, 0.50, 0.50), 0.75)
for s, k in (("L", 1), ("R", -1)):
    o = SOLE * V(k, 1, 1)
    sole = lambda p, o=o: np.min([ell(p, o + V(0, -0.030, 0.168), V(0.074, 0.056, 0.036)), *(ball_(p, o + V(x, y, 0.156), 0.030) for x, y in ((-0.076, 0.052), (0, 0.078), (0.076, 0.052)))], 0)
    pv, pn, pt = mesh(sole, o + V(-0.14, -0.12, 0.08), o + V(0.14, 0.13, 0.24), 0.0125)
    f.part("pad" + s, "foot" + s, pv, pn, pt, pad)
f.hang, f.lift = 4, 0.66
f.acts()
f.save("fluff", hat=(1.55, 0.42))
