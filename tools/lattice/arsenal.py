"""The Lattice's weapons and shields, in Daedric's place: grown plate, as its armour is. Each is made in
its kind's own frame at the size of the forge's own, so it sits in the same hands, and in the suit's materials, so it
is graded as the suit is. Run from tools/forge/ with Blender's module:

    python -I ../lattice/arsenal.py --out <folder> [--looks sword_lattice]   # drawn large (weaponart.py)
    python -I ../lattice/arsenal.py --held --body male --anims idle --layers sword_lattice --out <folder>"""
import argparse
import math
import os
import sys

sys.dont_write_bytecode = True   # nothing written beside the forge's code
HERE = os.path.dirname(os.path.abspath(__file__))
FORGE = os.path.abspath(os.path.join(HERE, '..', 'forge'))
sys.path[:0] = [HERE, os.path.join(FORGE, 'tools', 'sprite-forge')]

import armoury  # noqa: E402  (first: it drops the forge's own homes for its keys and index)
import bpy  # noqa: E402,F401  (Blender before the forge's modules: they need its mathutils)
import numpy as np  # noqa: E402

import armour as A  # noqa: E402
from armourkit import TAU, Mesh, solid, tube  # noqa: E402

METAL = armoury.SET
EDGE = 0.0042   # a lit edge's roll on a weapon: thinner than the suit's, a weapon being drawn large on its own
SPLIT = 0.08   # every facet its own face: a weapon's facets are shallower than the suit's plates
PLATE, STRAP, GLOW, LEATHER, DARK = A.S_PLATE, A.S_STRAP, A.S_GLOW, A.S_LEATHER, A.S_DARK
FRONT = np.array((0.0, -1.0, 0.0))   # a weapon's flat faces the eye along -Y, as the forge lays it (weaponart.py)


def unit(v):
    v = np.asarray(v, float)
    return v / max(np.linalg.norm(v), 1e-12)


def crystal(m, root, axis, length, radius, sides=5, widest=0.35, spin=0.0, lit=True, face=FRONT, flat=1.0):
    """A faceted crystal: narrow at its root, widest `widest` along, drawn to a point; every other ridge lit."""
    a = unit(axis)
    w = unit(np.asarray(face, float) - a * (np.asarray(face, float) @ a))
    u = np.cross(w, a)
    root = np.asarray(root, float)
    rings = [[root + a * length * share + r * (math.cos(spin + TAU * k / sides) * u +
                                               flat * math.sin(spin + TAU * k / sides) * w) for k in range(sides)]
             for share, r in ((0.0, radius * 0.45), (widest, radius))]
    n = sides
    faces = [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    faces += [(n + k, n + (k + 1) % n, 2 * n) for k in range(n)] + [((k + 1) % n, k, 2 * n + 1) for k in range(n)]
    m.add(np.array(rings[0] + rings[1] + [root + a * length, root]), faces, PLATE)
    if lit:
        for k in range(0, n, 2):
            tube(m, [rings[1][k], root + a * length], EDGE * 0.6, GLOW, n=4)


def plate(m, outline, thick, keel, centre=None, face=FRONT, lit=True, slot=PLATE):
    """A faceted plate of the closed `outline` (n, 3): each face rising from its rim to a keel `keel` proud at its
    `centre`, so its facets take the light apart, the same on its back; its rim rolled in the crystal's light."""
    o = np.asarray(outline, float)
    c = o.mean(axis=0) if centre is None else np.asarray(centre, float)
    f = unit(face)
    for side in (1.0, -1.0):
        g = np.stack([o, c + (o - c) * 0.55 + f * side * keel * 0.65, np.repeat((c + f * side * keel)[None], len(o), 0)])
        solid(m, g, thick, slot, closed=True, inward=lambda gg, s=side: gg - f * s * thick * 4)
    if lit:
        tube(m, np.concatenate([o, o[:1]]), EDGE, GLOW, n=5)


def blade(m, zs, half, keel, thick, x0=0.0, face=FRONT, lit=True, seam=None):
    """A blade along +Z: at each of `zs` its edges `half` either side of `x0` (one half-width or a (left, right) pair),
    a ridge down its middle `keel` proud on both faces; its edges lit; `seam` (from, to) a dark line inlaid down its
    ridge, as the helm's V is."""
    zs = np.asarray(zs, float)
    left, right = (half, half) if np.ndim(half) == 1 else half
    f = unit(face)
    lo = np.stack([x0 - np.asarray(left), 0 * zs, zs], 1)
    hi = np.stack([x0 + np.asarray(right), 0 * zs, zs], 1)
    mid = np.stack([np.full_like(zs, x0), 0 * zs, zs], 1)
    taper = np.clip(np.minimum(np.asarray(left), np.asarray(right)) / max(np.max(left), 1e-9), 0.25, 1.0)
    for side in (1.0, -1.0):
        g = np.stack([lo, mid + f * side * keel * taper[:, None], hi], axis=1)
        solid(m, g, thick, PLATE, closed=False, inward=lambda gg, s=side: gg - f * s * thick * 4)
    if lit:
        tube(m, np.concatenate([lo, hi[::-1]]), EDGE, GLOW, n=5)
    if seam:
        on = (zs >= seam[0]) & (zs <= seam[1])
        for side in (1.0, -1.0):
            tube(m, mid[on] + f * side * (keel * taper[on, None] + 0.0015), 0.0028, DARK, n=4)


def broken(zs, half, points, depth, z0, z1, side=0):
    """The half-widths with crystal points broken out of the edge: `points` of them from `z0` to `z1`, each rising
    `depth` toward the tip and falling sharp, on alternate edges (`side` 0) or one (1 the right, -1 the left)."""
    zs = np.asarray(zs, float)
    left, right = np.array(half, float), np.array(half, float)
    span = (z1 - z0) / points
    for k in range(points):
        a = z0 + span * k
        rise = np.clip((zs - a) / (span * 0.8), 0.0, 1.0) * (zs < a + span * 0.8)
        edge = right if (side == 1 or (side == 0 and k % 2 == 0)) else left
        edge += depth * rise ** 1.5
    return left, right


def grip(m, z0, z1, r, turns=5):
    """A dark core wound in leather from `z0` to `z1`, a strap round each end."""
    tube(m, [(0, 0, z0), (0, 0, z1)], r, DARK, n=8)
    t = np.linspace(0.0, 1.0, 12 * turns)
    tube(m, np.stack([r * np.cos(TAU * turns * t), r * np.sin(TAU * turns * t), z0 + (z1 - z0) * t], 1), r * 0.32,
         LEATHER, n=4)
    for z in (z0, z1):
        tube(m, [(0, 0, z - 0.008), (0, 0, z + 0.008)], r * 1.25, STRAP, n=8)


def haft(m, z0, z1, r, wraps=(), bands=()):
    """A dark haft from `z0` to `z1`, wound in leather over each of `wraps` (from, to), a strap at each of `bands`."""
    tube(m, [(0, 0, z0), (0, 0, z1)], r, DARK, n=8)
    for a, b in wraps:
        grip(m, a, b, r * 1.08, turns=max(2, int((b - a) / 0.035)))
    for z in bands:
        tube(m, [(0, 0, z - 0.012), (0, 0, z + 0.012)], r * 1.22, STRAP, n=8)


def collar(m, z, r, count=5, length=0.07, up=1.0, spin=0.0):
    """Plates of crystal round a haft at `z`, each a narrow faceted plate laid along it, its point toward `up`: the
    langets that hold a head, grown."""
    for k in range(count):
        t = spin + TAU * k / count
        out = np.array((math.cos(t), math.sin(t), 0.0))
        root = out * r + (0, 0, z)
        o = [root - np.cross(out, (0, 0, 1)) * 0.012, root + np.cross(out, (0, 0, 1)) * 0.012,
             root + (0, 0, up * length) + out * 0.004]
        plate(m, np.array([o[0], o[1], o[2]]), 0.003, 0.003, face=out)


def fan(m, root, ways, lengths, width, face=FRONT, curve=0.0):
    """Blades of crystal fanned from `root`, each along its way, `width` across, bowed toward +Z by `curve`: a guard's
    or a crown's, as the helm's crest is."""
    for way, length in zip(ways, lengths):
        d = unit(way)
        across = unit(np.cross(d, face))
        zs = np.linspace(0.0, 1.0, 7)
        spine = np.asarray(root, float) + np.outer(zs * length, d) + np.outer(np.sin(zs * math.pi / 2) ** 2,
                                                                               (0, 0, curve))
        half = width / 2 * np.clip(np.minimum(zs / 0.3, (1 - zs) / 0.7), 0.0, 1.0) ** 0.8 + 0.0012
        o = np.concatenate([spine - across * half[:, None], (spine + across * half[:, None])[::-1]])
        plate(m, o, 0.003, 0.004, centre=spine[len(zs) // 2], face=face)


# ---- the blades ------------------------------------------------------------------------------------------------------


def sword(short=False):
    """A long blade keeled down its middle, a dark seam inlaid down the ridge's lower half, its edges broken into
    points raked toward the tip on alternate sides, its last third clean to a long point; a guard of three blades
    swept up either side and one turned down; a leather grip long enough for both fists; a pommel of crystal."""
    m = Mesh()
    top = 1.04 if not short else 0.68
    zs = np.linspace(0.05, top, 60)
    s = (zs - 0.05) / (top - 0.05)
    half = 0.034 + 0.005 * np.sin(np.clip(s / 0.7, 0, 1) * math.pi) - 0.0
    half = np.where(s > 0.74, half * ((1 - s) / 0.26) ** 0.85, half) + 0.0008
    left, right = broken(zs, half, 4 if not short else 3, 0.018, 0.12, 0.12 + (top - 0.05) * 0.55)
    blade(m, zs, (left, right), 0.009, 0.004, seam=(0.07, 0.05 + (top - 0.05) * 0.5))
    plate(m, [(-0.045, 0, 0.035), (0.045, 0, 0.035), (0.03, 0, 0.075), (0.0, 0, 0.11), (-0.03, 0, 0.075)], 0.006,
          0.012, centre=(0, 0, 0.06))   # the guard's heart, over the blade's root
    for x in (1.0, -1.0):
        fan(m, (x * 0.03, 0, 0.045), [(x, 0, 0.45), (x * 0.8, 0, 1.0)], (0.13, 0.08), 0.036, curve=0.02)
        fan(m, (x * 0.025, 0, 0.035), [(x * 0.5, 0, -1.0)], (0.05,), 0.016)
    grip(m, -0.215, 0.03, 0.0155, turns=7)
    crystal(m, (0, 0, -0.215), (0, 0, -1), 0.07, 0.024, sides=6, widest=0.4)
    for x in (1.0, -1.0):
        crystal(m, (0, 0, -0.22), (x, 0, -0.8), 0.045, 0.014, sides=4, spin=0.4)
    return m


DAGGER = (0.025, 0.36, 0.03)   # the dagger's blade: from its root to its tip, and its widest half-width
DAGGER_GRIP = (-0.11, 0.015)   # the dagger's grip, from its pommel to its guard
GUARD_UNDER = 0.035   # the sword's guard's underside, the fist's top under it


def dagger(drawn=True):
    """A leaf of crystal keeled down its middle, one point broken out of each edge; a guard of two blades swept up; a
    leather grip and a crystal pommel. Not `drawn`, its hilt alone, as it shows over its sheath."""
    m = Mesh()
    root, tip, _ = DAGGER
    zs = np.linspace(root, tip, 36)
    s = (zs - root) / (tip - root)
    half = 0.022 + 0.008 * np.sin(np.clip(s / 0.75, 0, 1) * math.pi * 0.8)
    half = np.where(s > 0.66, half * ((1 - s) / 0.34) ** 0.9, half) + 0.0006
    left, right = broken(zs, half, 2, 0.01, 0.08, 0.24)
    if drawn:
        blade(m, zs, (left, right), 0.007, 0.0035, seam=(0.04, 0.2))
    plate(m, [(-0.03, 0, 0.012), (0.03, 0, 0.012), (0.018, 0, 0.04), (0.0, 0, 0.06), (-0.018, 0, 0.04)], 0.005, 0.009,
          centre=(0, 0, 0.03))
    for x in (1.0, -1.0):
        fan(m, (x * 0.02, 0, 0.02), [(x, 0, 0.5), (x * 0.7, 0, 1.0)], (0.075, 0.05), 0.018, curve=0.012)
    grip(m, *DAGGER_GRIP, 0.013, turns=4)
    crystal(m, (0, 0, -0.11), (0, 0, -1), 0.035, 0.019, sides=5)
    return m


# ---- the hafted ------------------------------------------------------------------------------------------------------


def axe_head(m, x, z, reach, up, down, neck, thick, keel):
    """A bearded bit out along `x` (1 or -1) from the haft: its neck, a short top horn broken to a point, its edge
    arced down to a long beard swept back toward the butt, its throat curved back in; keeled, lit."""
    def bez(a, c, b, n):
        t = np.linspace(0.0, 1.0, n)[:, None]
        return (1 - t) ** 2 * np.asarray(a) + 2 * (1 - t) * t * np.asarray(c) + t ** 2 * np.asarray(b)

    def p(px, pz):
        return np.array((x * px, 0.0, pz))
    top, beard, belly = p(reach, z + up), p(reach * 0.8, z - down), p(reach * 1.2, z - down * 0.3)
    upper = bez(p(0.015, z + neck), p(reach * 0.5, z + neck * 1.1), top, 7)
    edge = bez(top, 2 * belly - (top + beard) / 2, beard, 13)[1:]
    throat = bez(beard, p(reach * 0.12, z - down * 0.2), p(0.015, z - neck), 9)[1:-1]
    o = np.concatenate([upper, edge, throat])
    plate(m, o, thick, keel, centre=p(reach * 0.45, z - down * 0.1))
    crystal(m, top - p(0.012, 0.0), (x * 0.6, 0, 1.0), 0.045, 0.012, sides=4)   # the horn broken on
    crystal(m, beard + p(0.0, 0.01), (x * 0.25, 0, -1.0), 0.05, 0.012, sides=4)


def axe():
    """The great axe: a broad bearded bit and a lesser one behind, back to back on a dark haft, their necks held in a
    collar of crystal plates; a crystal point crowning the haft and one at its butt."""
    m = Mesh()
    haft(m, -0.17, 0.86, 0.019, wraps=[(-0.15, 0.12)], bands=(0.36, 0.56))
    axe_head(m, 1.0, 0.74, 0.245, 0.07, 0.22, 0.04, 0.006, 0.014)
    axe_head(m, -1.0, 0.75, 0.17, 0.05, 0.12, 0.032, 0.005, 0.01)
    collar(m, 0.66, 0.019, length=0.05, up=-1.0)
    collar(m, 0.82, 0.019, length=0.045, up=1.0, spin=0.3)
    crystal(m, (0, 0, 0.86), (0, 0, 1), 0.1, 0.022, sides=5)
    crystal(m, (0, 0, -0.17), (0, 0, -1), 0.05, 0.022, sides=5)
    return m


def mace():
    """Six flanges of crystal plate round its head, each broken into two points, a point crowning it; a collar of
    crystal under it; a dark haft, its grip wound in leather, a point at its butt."""
    m = Mesh()
    haft(m, -0.18, 0.5, 0.0155, wraps=[(-0.14, 0.1)], bands=(0.3,))
    for k in range(6):
        t = TAU * k / 6
        out = np.array((math.cos(t), math.sin(t), 0.0))
        o = [(0, 0, 0.465)] + [tuple(out * r + (0, 0, z)) for r, z in
                               ((0.03, 0.47), (0.088, 0.515), (0.05, 0.55), (0.092, 0.6), (0.035, 0.645))] + [(0, 0, 0.66)]
        plate(m, np.array(o, float), 0.004, 0.006, centre=out * 0.04 + (0, 0, 0.56), face=np.cross(out, (0, 0, 1)))
    crystal(m, (0, 0, 0.64), (0, 0, 1), 0.07, 0.022, sides=5)
    collar(m, 0.47, 0.0155, count=6, length=0.045, up=-1.0, spin=TAU / 12)
    crystal(m, (0, 0, -0.18), (0, 0, -1), 0.04, 0.019, sides=5)
    return m


def warhammer(low=0.12):
    """A long dark haft; at its head a wedge of crystal, its face on +X (where the axe's broad bit leads its blows)
    cut in a crown of points, and a long pick raked down on -X; a point crowning it, its neck in a collar of
    crystal."""
    m = Mesh()
    haft(m, low - 0.39, 0.82, 0.019, wraps=[(low - 0.37, 0.12)], bands=(0.45, 0.62))   # wound where the hands hold it
    z = 0.76
    for dy in (-1.0, 1.0):   # the head's two halves, each a wedge widening to its face
        o = [(0.0, dy * 0.012, z - 0.045), (0.07, dy * 0.034, z - 0.06), (0.105, dy * 0.034, z - 0.06),
             (0.105, dy * 0.034, z + 0.06), (0.07, dy * 0.034, z + 0.06), (0.0, dy * 0.012, z + 0.045)]
        plate(m, np.array(o, float), 0.006, 0.01, centre=(0.06, dy * 0.034, z), face=(0, dy, 0))
    # the halves' core, so the head is solid between them: its underside, top and face closed (wound outward)
    side = [(0.0, 0.012, -0.045), (0.07, 0.034, -0.06), (0.105, 0.034, -0.06), (0.105, 0.034, 0.06),
            (0.07, 0.034, 0.06), (0.0, 0.012, 0.045)]
    n = len(side)
    core = [(x, s * w, z + dz) for s in (1.0, -1.0) for x, w, dz in side]
    m.add(np.array(core, float), [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] +
          [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], PLATE)
    for dz in (-0.04, 0.0, 0.04):   # the face's points, as a maul's is cut
        for dy in (-0.02, 0.02):
            crystal(m, (0.1, dy, z + dz), (1, 0, 0), 0.04, 0.017, sides=4, face=(0, 0, 1), spin=math.pi / 4)
    zs = np.linspace(0.0, 1.0, 9)   # the pick: from the head's back, raked down to a point
    spine = np.stack([-0.01 - 0.15 * zs, 0 * zs, z + 0.02 - 0.09 * zs ** 1.6], 1)
    width = 0.05 * (1 - zs) ** 0.9 + 0.002
    o = np.concatenate([spine + np.outer(width / 2, (0.25, 0, 1)), (spine - np.outer(width / 2, (0.25, 0, 1)))[::-1]])
    plate(m, o, 0.005, 0.01, centre=spine[3])
    crystal(m, (0, 0, z + 0.05), (0, 0, 1), 0.1, 0.022, sides=5)
    collar(m, z - 0.05, 0.019, length=0.05, up=-1.0)
    crystal(m, (0, 0, low - 0.39), (0, 0, -1), 0.04, 0.022, sides=5)
    return m


def flail(swing=40.0, curl=40.0, sway=0.0, eye=None):
    """A dark handle wound in leather under a collar of crystal, up to an eye at `eye` (by default the forge's own
    flail's, flails.py `chain_curve`, so it is the length every metal's is); links of crystal from it, out and curling
    as the forge's chain lies at `swing`, `curl` and `sway`; at its end a head of crystal, a ball of facets studded
    with points."""
    if eye is None:
        import flails
        eye = float(flails.chain_curve(flails.shape(dict(flails.FLAIL), 'Daedric'))[0][0][2])
    m = Mesh()
    haft(m, -0.08, eye - 0.01, 0.017, wraps=[(-0.06, 0.12)], bands=(eye - 0.11,))
    collar(m, eye - 0.05, 0.017, count=5, length=0.05, up=1.0)
    crystal(m, (0, 0, -0.08), (0, 0, -1), 0.03, 0.02, sides=5)
    # the chain: from the eye up +Z, turned `swing` toward +X, curling `curl` more along its length and leaning
    # `sway` out of that plane toward +Y, as the forge's
    sw, cu, sy = (math.radians(a) for a in (swing, curl, sway))
    at, links, length = np.array((0.0, 0.0, eye)), 6, 0.04

    def way(u):
        th, ph = sw + cu * u, sy * u
        return np.array((math.sin(th) * math.cos(ph), math.sin(ph), math.cos(th) * math.cos(ph)))
    for k in range(links):
        d = way((k + 0.5) / links)
        crystal(m, at, d, length, 0.012, sides=4, widest=0.5, spin=(k % 2) * math.pi / 4, lit=k % 2 == 0)
        at = at + d * length * 0.92
    centre = at + way(1.0) * 0.06
    for k, n in enumerate(_ico()):   # a ball of facets, each a short point
        crystal(m, centre + n * 0.026, n, 0.04 if k % 2 else 0.055, 0.026, sides=4, widest=0.3, spin=k)
    return m


def _ico():
    """The twelve directions of an icosahedron's corners."""
    g = (1 + 5 ** 0.5) / 2
    out = [(0, s1, s2 * g) for s1 in (1, -1) for s2 in (1, -1)]
    out += [(s1, s2 * g, 0) for s1 in (1, -1) for s2 in (1, -1)] + [(s2 * g, 0, s1) for s1 in (1, -1) for s2 in (1, -1)]
    return [unit(v) for v in out]


def staff(foot=-1.253, top=0.868):
    """A dark staff, wound in leather where the fists hold it, bound in crystal plates at its middle and shod in
    crystal at its foot; at its head a crown of crystal blades curling up round a long shard."""
    m = Mesh()
    head = top - 0.26
    haft(m, foot + 0.05, head + 0.02, 0.0165, wraps=[(-0.12, 0.12), (-0.55, -0.4)], bands=(-0.9, 0.35))
    collar(m, -0.25, 0.0165, count=5, length=0.08, up=1.0)
    collar(m, -0.25, 0.0165, count=5, length=0.08, up=-1.0, spin=TAU / 10)
    crystal(m, (0, 0, foot + 0.06), (0, 0, -1), 0.06, 0.02, sides=5)
    collar(m, head, 0.0165, count=6, length=0.06, up=-1.0)
    for k in range(5):   # the crown's blades, flaring out and up, then turned in toward the shard
        t = TAU * k / 5
        out = np.array((math.cos(t), math.sin(t), 0.0))
        fan(m, out * 0.015 + (0, 0, head), [out * 0.55 + (0, 0, 1.0)], (0.2,), 0.045, face=np.cross(out, (0, 0, 1)),
            curve=0.03)
    crystal(m, (0, 0, head - 0.01), (0, 0, 1), top - head + 0.01, 0.034, sides=6, widest=0.45)
    return m


def bow(half, grip_at=0.045):
    """The bow straight, as the forge builds one to bend it (gear.py `build_metal_bow`, shape.py `_bow`): along Z, its
    back to -Y. Each limb a faceted stave of crystal tapering to its tip, its back keeled and lit; blades of crystal
    rising off its back near the grip, raked toward the tips, and a point broken off each tip; the grip leather."""
    m = Mesh()
    grip(m, -grip_at - 0.03, grip_at + 0.03, 0.019, turns=4)
    for s in (1.0, -1.0):
        zs = np.linspace(grip_at, half, 24) * s
        d = np.linspace(0.02, 0.008, len(zs))   # its depth, back to belly
        w = np.linspace(0.016, 0.007, len(zs))   # its width across
        rings = np.stack([np.stack([np.zeros_like(zs), -d, zs], 1), np.stack([w, 0 * zs, zs], 1),
                          np.stack([np.zeros_like(zs), d * 0.6, zs], 1), np.stack([-w, 0 * zs, zs], 1)], 1)
        solid(m, rings, 0.004, PLATE, closed=True, inward=lambda gg: gg * (0.0, 0.0, 1.0))   # toward its axis
        tube(m, rings[:, 0], EDGE * 0.8, GLOW, n=4)
        for at, length in ((0.16, 0.07), (0.32, 0.05)):
            z = s * (grip_at + (half - grip_at) * at)
            o = [(0, -0.015, z - s * 0.02), (0, -0.015, z + s * 0.03), (0, -0.015 - length, z + s * (0.03 + length))]
            plate(m, np.array(o, float), 0.003, 0.004, face=(1, 0, 0))
        crystal(m, (0, 0, s * half), (0, -0.4, s), 0.05, 0.01, sides=4, face=(1, 0, 0))
    return m

def crossbow():
    """In the owner's crossbows' held frame (gear.py `CROSSBOWS`: the supporting fist at the origin under the
    forestock, +X along the aim, +Y across the prod, +Z up, as long as theirs): a dark stock, keeled plates of crystal
    grown along its sides and a rail along its top, leather where the fists hold it; a prod of two faceted crystal
    limbs swept back from its nose, each lit along its front with a blade rising off it; a point of crystal at its
    nose and points at its butt; its string cocked back to the nut; a bolt laid on the rail, headed in crystal."""
    m = Mesh()
    z = 0.01
    tube(m, [(-0.42, 0, z), (0.13, 0, z + 0.012)], 0.028, DARK, n=6)   # the stock
    for y in (1.0, -1.0):   # its side plates, a long keeled plate along each
        o = [(-0.4, y * 0.028, z - 0.03), (-0.26, y * 0.03, z - 0.035), (-0.12, y * 0.03, z - 0.02),
             (0.1, y * 0.03, z - 0.012), (0.13, y * 0.03, z + 0.01), (0.1, y * 0.03, z + 0.03), (-0.3, y * 0.03, z + 0.03),
             (-0.42, y * 0.028, z + 0.02)]
        plate(m, np.array(o, float), 0.004, 0.006, face=(0, y, 0))
    rail = [(-0.36, -0.03, z + 0.03), (-0.2, -0.036, z + 0.032), (0.12, -0.03, z + 0.034), (0.15, 0.0, z + 0.034),
            (0.12, 0.03, z + 0.034), (-0.2, 0.036, z + 0.032), (-0.36, 0.03, z + 0.03), (-0.4, 0.0, z + 0.028)]
    plate(m, np.array(rail, float), 0.005, 0.01, face=(0, 0, 1))   # its top, broad, keeled down the bolt's line
    for x0, x1 in ((-0.33, -0.2), (-0.06, 0.06)):   # leather where the fists hold it
        t = np.linspace(0.0, 1.0, 40)
        tube(m, np.stack([x0 + (x1 - x0) * t, 0.031 * np.cos(TAU * 5 * t), z + 0.031 * np.sin(TAU * 5 * t)], 1),
             0.008, LEATHER, n=4)
    for y in (1.0, -1.0):   # the prod's limbs: from the nose out and swept back, faceted, lit along their front
        ys = np.linspace(0.02, 0.265, 14)
        xs = 0.1 - 0.13 * (ys / 0.265) ** 1.6
        d = np.linspace(0.03, 0.012, len(ys))   # broad along the aim, its face up, as the owner's prods are
        w = np.linspace(0.011, 0.005, len(ys))
        c = np.stack([xs, y * ys, np.full_like(ys, z + 0.04)], 1)
        rings = np.stack([c + np.stack([d, 0 * d, 0 * d], 1), c + np.stack([0 * d, 0 * d, w], 1),
                          c - np.stack([d * 0.6, 0 * d, 0 * d], 1), c - np.stack([0 * d, 0 * d, w], 1)], 1)
        solid(m, rings, 0.003, PLATE, closed=True, inward=lambda gg, c=c: np.broadcast_to(c[:, None], gg.shape))
        tube(m, rings[:, 0], EDGE * 0.8, GLOW, n=4)
        k = 6
        root = c[k] + (d[k], 0, 0)
        crystal(m, root, (1.0, y * 0.5, 0.15), 0.06, 0.012, sides=4, face=(0, 0, 1))
        crystal(m, c[-1], (-0.3, y, 0), 0.04, 0.009, sides=4, face=(0, 0, 1))
        tube(m, [c[-1], (-0.227, 0.0, z + 0.04)], 0.002, STRAP, n=4)   # the string, cocked
    crystal(m, (0.14, 0, z + 0.016), (1, 0, 0.05), 0.08, 0.02, sides=5)   # the nose's point
    for y in (0.6, -0.6):
        crystal(m, (-0.42, 0, z), (-1, y, -0.2), 0.05, 0.016, sides=4)
    b = z + 0.05   # the bolt, over the rail's keel
    tube(m, [(-0.22, 0, b), (0.11, 0, b)], 0.004, DARK, n=5)
    crystal(m, (0.11, 0, b), (1, 0, 0), 0.05, 0.009, sides=4)
    for y in (1.0, -1.0):
        plate(m, np.array([(-0.22, 0, b), (-0.12, 0, b), (-0.2, y * 0.02, b + 0.002)], float), 0.002, 0.002,
              face=(0, 0, 1))
    return m



# ---- the shields -----------------------------------------------------------------------------------------------------

def shield_outline(kind):
    """Each shield's outline, at the forge's size of that kind (shields3p.py), in the XZ plane."""
    if kind in ('buckler', 'round'):
        r = 0.19 if kind == 'buckler' else 0.3
        return [(r * math.sin(TAU * k / 16), 0.0, r * math.cos(TAU * k / 16)) for k in range(16)]
    if kind == 'kite':
        return [(0.0, 0, 0.385), (0.2, 0, 0.35), (0.28, 0, 0.24), (0.26, 0, 0.04), (0.15, 0, -0.22), (0.0, 0, -0.385),
                (-0.15, 0, -0.22), (-0.26, 0, 0.04), (-0.28, 0, 0.24), (-0.2, 0, 0.35)]
    return [(0.0, 0, 0.49), (0.2, 0, 0.45), (0.3, 0, 0.42), (0.3, 0, -0.3), (0.2, 0, -0.43), (0.0, 0, -0.49),
            (-0.2, 0, -0.43), (-0.3, 0, -0.3), (-0.3, 0, 0.42), (-0.2, 0, 0.45)]   # the tower


def shield(kind):
    """A plate of crystal in the shield's outline, keeled to its middle in facets; a lesser plate grown over it, its
    rim broken and lit; points broken out of the shield's rim; a boss of crystal at its heart. Its face toward -Y, its
    back at the arm."""
    m = Mesh()
    o = np.array(shield_outline(kind), float)
    reach = np.linalg.norm(o, axis=1).max()
    keel = 0.12 * reach
    plate(m, o + (0, 0.004, 0), 0.008, keel, centre=(0, 0.004, 0.02))
    k = np.arange(len(o))
    inner = o * (0.6, 1.0, 0.62) * np.where(k % 2, 0.88, 1.0)[:, None]   # its rim broken: every other corner in
    lift = -keel * 0.66   # standing on the plate under it, which has risen this far where its rim lies
    plate(m, inner + (0, lift, 0.0), 0.005, keel * 0.6, centre=(0, lift, 0.02))
    corners = range(0, len(o), 2) if kind in ('buckler', 'round') else range(len(o))
    for k in corners:
        crystal(m, o[k] * 0.94, unit(o[k] + (0, 0.2 * reach, 0)), 0.04 + 0.03 * (kind != 'buckler'), 0.014, sides=4)
    for k in range(6):   # the boss: points from its heart
        t = TAU * k / 6 + 0.3
        crystal(m, (0, lift - keel * 0.55, 0.02), unit((math.cos(t) * 0.7, -1.0, math.sin(t) * 0.7)),
                0.07 if kind != 'buckler' else 0.05, 0.022, sides=5, spin=t)
    return m


MAKES = {'sword': sword, 'dagger': dagger, 'mace': mace, 'flail': flail, 'warhammer': warhammer, 'axe': axe,
         'staff': staff, 'crossbow': crossbow}


def make(layer, chain=None):
    """The mesh of a Lattice look by its layer's name (weaponart.py `looks`): its kind and its make; a flail's chain
    at `chain` (swing, curl, sway), else as the forge's lies (blunts3p.py `CHAIN`)."""
    words = layer.split('_')
    if words[0] == 'flail':
        import blunts3p
        return flail(*(chain or blunts3p.CHAIN))
    if words[0] == 'sword':
        return sword(short=layer.endswith('_short'))
    if words[0] == 'bow':
        import gear
        return bow(gear.BOW_HALF * gear.BOW_KINDS[words[1]][0], gear.BOW_GRIP)
    if words[0] == 'shield':
        return shield(words[1])
    return MAKES[words[0]]()


def object_of(layer, palette, chain=None, name=None):
    """The look as one object named as the forge names its kind's (so shape.py sizes a sword or an axe, and bends a
    bow, as it does the forge's), or `name`, in the suit's materials."""
    words = layer.split('_')
    name = name or {'sword': 'sword_lattice', 'axe': 'axe_lattice', 'bow': f'bow_{words[1]}'}.get(words[0], layer)
    return make(layer, chain).object(name, A._mats(A.palette(METAL, palette)), SPLIT)

def register():
    """The Lattice beside the forge's metals, before its layers load (they list each metal's weapons as they load):
    its name in each list of metals, and each builder handed the Lattice's make for it, its own for every other
    metal. The suit's set first (armoury.py), whose materials and grade the weapons wear."""
    import blunts3p
    import bows
    import daggers3p
    import gear
    import shields3p
    armoury.register()
    bows.METALS = bows.METALS + (METAL,)
    daggers3p.METALS = daggers3p.METALS + (METAL,)
    daggers3p.LAYERS = daggers3p.LAYERS + ('dagger_lattice',)
    blunts3p.METALS = blunts3p.METALS + (METAL,)
    own = tuple(f'{kind}_lattice' for kind in blunts3p.KINDS)
    blunts3p.LAYERS = blunts3p.LAYERS + own
    blunts3p.HELD = {**blunts3p.HELD, **{name: blunts3p.KINDS[name.split('_')[0]][1] for name in own}}
    shields3p.METALS = shields3p.METALS + (METAL,)
    gear.CROSSBOW_METALS = gear.CROSSBOW_METALS + ('lattice',)

    def mine(metal, theirs, layer):
        return lambda *a, **k: [object_of(layer(*a, **k), materials_())] if metal(*a, **k) == METAL else theirs(*a, **k)
    sword_, axe_, staff_, bow_ = gear.build_sword, gear.build_axe, gear.build_staff, gear.build_metal_bow
    gear.build_sword = mine(lambda M, metal='Steel', short=False: metal, sword_,
                            lambda M, metal='Steel', short=False: 'sword_lattice' + ('_short' if short else ''))
    gear.build_axe = mine(lambda M, metal=None: metal, axe_, lambda M, metal=None: 'axe_lattice')
    gear.build_staff = mine(lambda M, metal=None: metal, staff_, lambda M, metal=None: 'staff_lattice')
    gear.build_metal_bow = mine(lambda M, metal, kind: metal, bow_, lambda M, metal, kind: f'bow_{kind}_lattice')
    crossbow_ = gear.build_crossbow
    gear.build_crossbow = mine(lambda metal: METAL if metal == 'lattice' else metal, crossbow_,
                               lambda metal: 'crossbow_lattice')
    owner = gear.owner_sword   # the short sword a Shortsword is held as: the Lattice draws its own
    gear.owner_sword = lambda metal, short=False: 'lattice' if metal == METAL and short else owner(metal, short)
    daggers3p.build = mine(lambda metal: metal, daggers3p.build, lambda metal: 'dagger_lattice')
    blunt = blunts3p.build
    blunts3p.build = lambda kind, metal, name=None, chain=blunts3p.CHAIN: (
        [object_of(f'{kind}_lattice', materials_(), chain, name)] if metal == METAL else blunt(kind, metal, name, chain))
    shield_ = shields3p.build
    shields3p.build = lambda kind, metal, M, A_: (
        [object_of(f'shield_{kind}_lattice', M)] if metal == METAL else shield_(kind, metal, M, A_))
    import sheaths   # the dagger worn: its hilt over a sheath fitted to its blade, as the forge fits its own
    worn = sheaths._dagger

    def dagger_worn(metal, A_):
        if metal != METAL:
            return worn(metal, A_)
        root, tip, half = DAGGER
        hilt = dagger(drawn=False).object('dagger_lattice', A._mats(A.palette(METAL, materials_())), SPLIT)
        girth = half * 0.75 + 0.003   # as sheaths.py rounds its sheath over a blade's flat
        return (sheaths._scabbard('sheath_dagger_lattice', tip - root + 0.01, girth, A_, root), [hilt],
                sheaths._scabbard('scabbard_dagger_lattice', tip - root + 0.01, girth, A_, root))
    sheaths._dagger = dagger_worn
    import dollrender   # the pictures' blunt weapons, a flail's chain hung as asked
    doll = dollrender._blunt
    dollrender._blunt = lambda kind, metal, chain=None: (
        [object_of(f'{kind}_lattice', materials_(), chain)] if metal == METAL else doll(kind, metal, chain))


_MATERIALS = []


def materials_():
    """The body's palette (materials.py `palette`), made once in the scene the weapons are built in, and again after a
    forge empties the scene (the first person's does before each run)."""
    import materials
    try:
        next(iter(_MATERIALS[0].values())).name if _MATERIALS else None
    except ReferenceError:   # freed with the scene
        _MATERIALS.clear()
    if not _MATERIALS:
        _MATERIALS.append(materials.palette())
    return _MATERIALS[0]



def pictures(out, wanted):
    """Each look drawn large, by the forge's own weapon pictures (weaponart.py), the Lattice registered."""
    sys.argv[1:] = ['--out', out, '--looks', ','.join(name for name in looks() if not wanted or name in wanted)]
    import weaponart
    weaponart.main()


def looks():
    """Every look of the Lattice's: each weapon kind, the short sword, each bow's make and each shield's."""
    import gear
    import shields3p
    out = [f'{kind}_lattice' for kind in ('sword', 'dagger', 'mace', 'flail', 'warhammer', 'axe', 'staff', 'crossbow')]
    out += ['sword_lattice_short'] + [f'bow_{make}_lattice' for make in gear.BOW_KINDS]
    return out + [f'shield_{make}_lattice' for make in shields3p.KINDS]


def main():
    asked = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    asked.add_argument('--out', required=True)
    asked.add_argument('--looks', default='', help='only these, by layer name')
    asked.add_argument('--held', action='store_true',
                       help="held by the figure: the rest go to the forge's layers.py (--body, --anims, --layers)")
    known, rest = asked.parse_known_args()
    out = os.path.abspath(known.out)
    if os.path.commonpath([out, FORGE]) == FORGE:
        sys.exit(f'--out {known.out} is inside tools/forge/, which a Lattice render never writes into')
    register()
    if not known.held:
        pictures(out, {name for name in known.looks.split(',') if name})
        return
    import layers   # after the Lattice is registered: the forge lists each metal's weapons as it loads
    graded_as = layers.set_of   # a crossbow slung over a shield ends in the shield's kind, not its metal: still ours
    layers.set_of = lambda name: METAL if name.startswith('sheath_crossbow_lattice_') else graded_as(name)
    layers.LOOKS = os.path.join(out, 'forgeLooks.json')
    sys.argv[1:] = ['--set', 'classic', '--out', out, *rest]
    layers.main()

if __name__ == '__main__':
    main()
