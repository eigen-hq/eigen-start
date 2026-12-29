"""Klecks, a drop of jelly with a curl on top. See sculpt.py."""
from sculpt import *

SHOULDER, HAND = V(0.58, 0.50, 0.24), V(0.86, 0.36, 0.34)
CURL, ER = V(0.0, 1.18, 0), 0.112
def plump(p):
    d = ell(p, V(0, 0.60, 0), V(0.76, 0.62, 0.68))
    d = join(d, limb(p, V(0, 1.02, 0), V(0.03, 1.36, 0), 0.34, 0.13), 0.22)
    d = join(d, limb(p, V(0.03, 1.36, 0), V(0.17, 1.52, 0.02), 0.115, 0.055), 0.09)
    d = join(d, ell(p, V(0, 0.12, 0), V(0.80, 0.15, 0.71)), 0.24)
    d = join(d, ell(twin(p), V(0.36, 0.52, 0.40), V(0.22, 0.17, 0.20)), 0.16)
    return -join(-d, p[..., 1], 0.05)   # it stands flat
def arm(q):
    return limb(q, SHOULDER, HAND, 0.13, 0.115)
EYE = V(0.265, 0.70, 0)
EYE[2] = ground(plump, EYE[:1], EYE[1])[0] - ER * 0.40
field = lambda p: join(plump(p), arm(twin(p)), 0.09)
v, n, t = mesh(field, (-1.15, -0.04, -0.85), (1.15, 1.66, 0.88), 0.037)
m = twin(v)
near = lambda c, r: np.linalg.norm((m - c) / r, axis=-1)
blush = step(1.15, 0.1, near(V(0.43, 0.555, 0.55), V(0.125, 0.08, 0.3)))
one = np.ones(len(v))
f = Figure({"root": (None, V(0, 0, 0)), "body": ("root", V(0, 0.0, 0)), "head": ("body", V(0, 0.40, 0)), "earL": ("head", CURL), "arm*": ("body", SHOULDER), "eye*": ("head", EYE), "lid*": ("head", EYE), "low*": ("head", EYE)})
L = v[:, 0] >= 0
wa = step(0.10, 0.0, arm(m)) * step(0.60, 0.80, m[:, 0]) * (v[:, 1] < 0.7)
up, head = step(1.10, 1.45, v[:, 1]), step(0.12, 0.55, v[:, 1])
W = {"body": (1 - wa) * (1 - head), "head": (1 - wa) * head * (1 - up), "earL": up, "armL": wa * L, "armR": wa * ~L}
f.skin("blob", v, n, t, f.g.material("jelly", (1, 1, 1), 0.1, dict(jelly={})), np.stack([one, one * 0, blush, one], -1), W)
f.eyes(ER, f.g.material("lid", (1, 1, 1), 0.3, dict(skin=dict(rough=0.25, gloss=1))), (0.66, 0.0, 0.0))
f.lips(plump, 0.575, wide=0.068, out=0.026, big=1.15)
f.lift, f.hang = 0.72, 0
f.acts()
f.save("blob", hat=(1.22, 0.34))
