"""Strich, one knitted line: it lies in a coil, its end is the hand it waves with, its beginning the head. See sculpt.py."""
from sculpt import *

TUBE, HEADC, HEADR, ER = 0.165, V(0, 1.24, 0.12), V(0.47, 0.42, 0.43), 0.100
# The line, from the tip of its tail to the top of its head.
a = np.linspace(-0.35, 4 * np.pi + 0.6, 130)
turn = np.clip(a / (4 * np.pi), 0, 1)
rad = mix(0.62, 0.40, turn)
coil = np.stack([-C(a) * rad, 0.165 + turn * 0.50, S(a) * rad * 0.92], -1)
tail = np.array([[-0.96, 0.96, 0.26], [-1.01, 0.80, 0.26], [-1.02, 0.62, 0.24], [-0.99, 0.46, 0.20], [-0.94, 0.32, 0.12], [-0.83, 0.21, -0.02]])
def smooth(p, rounds=3):
    for _ in range(rounds):
        p = np.concatenate([p[:1], np.stack([p[:-1] * 0.75 + p[1:] * 0.25, p[:-1] * 0.25 + p[1:] * 0.75], 1).reshape(-1, 3), p[-1:]])
    return p
end = coil[-1]
neck = np.array([mix(end, V(0, 0.86, 0.06), k) for k in (0.35, 0.7, 1)])
path = smooth(np.concatenate([tail, coil[4:], neck, [HEADC, HEADC + V(0, 0.42, 0)]]), 1)
gap = np.linalg.norm(np.diff(path, axis=0), axis=1)
path = np.stack([np.interp(np.arange(0, gap.sum(), 0.045), np.concatenate([[0], np.cumsum(gap)]), path[:, i]) for i in range(3)], -1)
along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
thick = TUBE * np.clip(0.62 + along * 0.8, 0, 1) * mix(1, 1.0, along / along[-1])
last = along[-1] - 0.42 - 0.30
def rope(p):
    """How far to the line, and where on it."""
    s = p.shape[:-1]
    p = p.reshape(-1, 3)
    best, where = np.full(len(p), 9.0), np.zeros(len(p))
    for i in range(int(np.searchsorted(along, along[-1] - 0.42))):
        d = path[i + 1] - path[i]
        k = np.clip((p - path[i]) @ d / (d @ d), 0, 1)
        e = np.linalg.norm(p - path[i] - k[:, None] * d, axis=1) - mix(thick[i], thick[i + 1], k)
        on = e < best
        best[on], where[on] = e[on], along[i] + k[on] * (along[i + 1] - along[i])
    return best.reshape(s), where.reshape(s)
bare = lambda p: join(ell(p, HEADC, HEADR), join(ell(twin(p), HEADC + V(0.24, -0.13, 0.20), V(0.20, 0.17, 0.20)), ell(p, HEADC, HEADR), 0.1), 0.02)
EYE = V(0.195, 1.225, 0)
EYE[2] = ground(bare, EYE[:1], EYE[1])[0] - ER * 0.40
def field(p):
    return join(rope(p)[0], bare(p), 0.07)
v, n, t = mesh(field, (-1.35, -0.05, -0.85), (0.90, 1.75, 0.90), 0.042)
m = twin(v)
where = rope(v)[1]
isHead = step(0.06, 0.0, bare(v))
# Around the line: an angle in a frame carried along it.
tan = np.gradient(path, axis=0)
tan /= np.linalg.norm(tan, axis=1, keepdims=True)
side = np.zeros_like(path)
side[0] = np.cross(tan[0], V(0, 0, 1)); side[0] /= np.linalg.norm(side[0])
for i in range(1, len(path)):
    q = side[i - 1] - tan[i] * (side[i - 1] @ tan[i])
    side[i] = q / np.linalg.norm(q)
i = np.clip(np.searchsorted(along, where), 0, len(path) - 1)
q = v - path[i]
x, y = np.einsum("ij,ij->i", q, side[i]), np.einsum("ij,ij->i", q, np.cross(tan[i], side[i]))
# On the head it goes round the upright axis, row on row to the top.
inHead = isHead > 0.5
x, y = np.where(inHead, v[:, 0] - HEADC[0], x), np.where(inHead, v[:, 2] - HEADC[2], y)
r = np.maximum(np.hypot(x, y), 1e-6)
rows = np.where(inHead, last + 0.30 + np.arccos(np.clip((HEADC[1] - v[:, 1]) / HEADR[1], -1, 1)) * HEADR[1], where)
yarn = np.stack([x / r, y / r, rows, np.where(inHead, np.maximum(r, 0.14), TUBE)], -1)
near = lambda c, s: np.linalg.norm((m - c) / s, axis=-1)
blush = step(1.15, 0.1, near(V(0.31, 1.115, 0.50), V(0.10, 0.065, 0.3)))
bands = step(0.44, 0.50, np.abs((where / 0.62) % 1 - 0.5) * 2) * (1 - isHead) * 0.92
one = np.ones(len(v))
f = Figure({"root": (None, V(0, 0, 0)), "body": ("root", V(0, 0.05, 0)), "head": ("body", V(0, 0.80, 0.06)), "armR": ("body", V(-0.80, 0.22, -0.02)), "handR": ("armR", V(-1.01, 0.55, 0.22)), "eye*": ("head", EYE), "lid*": ("head", EYE), "low*": ("head", EYE)})
up = np.maximum(step(0.70, 0.98, v[:, 1]) * (where > last - 0.6), isHead)
tip = step(0.98, 0.55, where) * (1 - up)
hand = step(0.56, 0.26, where)
W = {"body": (1 - up) * (1 - tip), "head": up, "armR": tip * (1 - hand), "handR": tip * hand}
f.skin("line", v, n, t, f.g.material("knit", (1, 1, 1), 0.95, dict(knit={})), np.stack([one * 0.92, bands, blush * 0.7, shade(field, v, n, far=(0.05, 0.12, 0.22), much=0.2)], -1), W, _YARN=yarn)
f.eyes(ER, f.g.material("lid", (1, 1, 1), 0.9, dict(skin=dict(rough=0.9))), (0.92, 0.0, 0.0))
f.lips(bare, 1.085, wide=0.060, out=0.020)
f.lift, f.hang = 0.10, 0
f.acts()
f.save("line", hat=(1.6, 0.32))
