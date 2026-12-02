"""The common kit's signs and marks: the Grey Tithe's flagpole, a cache's mound of turned earth and the chest dug up
from it. Numbers are the module's frame: x east, y south, z up, metres; the front at -y.
"""
import math

import catalog


def _size(module):
    return catalog.MODULES[module]['size']


def flagpole(kit, module):
    """A tall tapered mast in a cairn of piled stones, braced from it, an iron cap on its truck, small
    cross-trees below it and a halyard down its west side to a cleat. It flies no flag: the game hangs the flag on the
    east side, from the top down to about 9.4 m, so nothing stands there."""
    x, y, z = _size(module)
    made = [kit.tube([(0, 0, -0.4), (0, 0, z * 0.5), (0, 0, z - 0.25)], [0.12, 0.095, 0.065], sides=8, part='wood')]
    made.append(kit.cylinder((0, 0, z - 0.25), (0, 0, z - 0.17), 0.1, sides=8, part='wood'))
    made.append(kit.cone((0, 0, z - 0.17), (0, 0, z), 0.08, 0.0, sides=6, part='iron', smooth=None))
    # The cross-trees run north and south, so the flag on the east side hangs clear of them.
    made.append(kit.box(-0.05, -0.42, z - 1.05, 0.05, 0.42, z - 0.97, part='wood'))
    made.append(kit.box(-0.04, -0.06, z - 1.12, 0.04, 0.06, z - 0.9, part='wood'))
    for side in (-1, 1):
        made.append(kit.tube([(0, side * 0.4, z - 0.98), (0, side * 0.07, z - 2.2)], 0.018, sides=4, part='rope'))
        made.append(kit.box(-0.03, side * 0.07 - 0.03, z - 2.25, 0.03, side * 0.07 + 0.03, z - 2.15, part='iron'))
    for gap in (-0.04, 0.04):
        made.append(kit.tube([(-0.09, gap, z - 0.21), (-0.13, gap, 1.25)], 0.016, sides=4, part='rope'))
    made.append(kit.box(-0.16, -0.08, 1.15, -0.11, 0.08, 1.23, part='iron'))
    for corner in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        foot = (corner[0] * 0.2, corner[1] * 0.2, 0.5)
        made.append(kit.tube([foot, (corner[0] * 0.09, corner[1] * 0.09, 1.5)], 0.04, sides=4, part='wood',
                             smooth=None))
    # A cairn of stones piled round the foot, in three rings, so it reads from far off.
    for ring, (count, reach, low, size) in enumerate(((7, 0.3, -0.15, 0.3), (5, 0.22, 0.12, 0.26), (3, 0.16, 0.32,
                                                                                                  0.24))):
        for number in range(count):
            angle = math.tau * (number + 0.5 * ring) / count
            made.append(kit.rock(reach * math.cos(angle), reach * math.sin(angle), low, (size, size * 0.9, size),
                                 seed=f'{module}.{ring}.{number}', detail=0, roughness=0.2, base=0.1,
                                 part='stone' if (number + ring) % 2 else 'stoneAlt', smooth=None))
    return kit.join(made)


def mound(kit, module):
    """A dome of freshly turned dark earth, clods round its foot and a few stones thrown out of the hole, two stakes
    crossed in an X driven into its front slope toward whoever comes, and the spade stuck upright in its crown."""
    x, y, z = _size(module)
    profile = [(0.0, 0.42), (0.4, 0.38), (0.7, 0.28), (0.92, 0.15), (1.05, 0.02), (1.08, -0.12), (0.0, -0.12)]
    heap = kit.scale(kit.lathe(profile, sides=12, part='earth', smooth=40.0), 1.0, 0.86, 1.0)
    made = [kit.jitter(heap, 0.035, seed=f'{module}.heap')]
    for number in range(6):
        angle = math.tau * (number + 0.3) / 6
        made.append(kit.rock(1.0 * math.cos(angle), 0.86 * math.sin(angle), -0.05, 0.2, seed=f'{module}.clod{number}',
                             detail=0, roughness=0.25, base=0.3, part='earth', smooth=None))
    for number, (sx, sy, size) in enumerate(((-0.6, 0.45, 0.16), (0.7, 0.5, 0.14))):
        made.append(kit.rock(sx, sy, 0.15, size, seed=f'{module}.{number}', detail=0, roughness=0.2, base=0.2,
                             part='stone', smooth=None))
    # The X stands in the front slope, so it rises highest above the earth within the module's height.
    front = -0.62
    for hand in (-1, 1):
        made.append(kit.prism((hand * 0.27, front, 0.1), (-hand * 0.2, front + 0.08, z - 0.02), 0.045, sides=4,
                              turn=45, part='plank', smooth=None))
    made.append(kit.box(-0.06, front - 0.02, 0.38, 0.06, front + 0.1, 0.46, part='rope'))
    made.append(kit.cylinder((0.42, 0.1, 0.25), (0.45, 0.12, z - 0.07), 0.03, sides=5, part='wood'))
    made.append(kit.box(0.35, 0.09, z - 0.08, 0.55, 0.15, z - 0.03, part='wood'))
    made.append(kit.box(0.32, 0.08, 0.2, 0.52, 0.11, 0.42, part='iron'))
    return kit.fit(kit.join(made), (-x / 2, -y / 2, -0.12), (x / 2, y / 2, z))


def chest(kit, module):
    """The cache dug up: an old iron-bound sea chest standing in its hole, a rim of turned earth and clods round it,
    its lid thrown back past upright on its hinges at the back, a heap of coin in it with a goblet and a trinket on
    top, its broken lock hanging from the hasp, and the spade dropped beside it."""
    x, y, z = _size(module)
    rim = kit.scale(kit.ring((0, 0, 0), 0.82, 0.18, sides=10, tube_sides=4, part='earth'), 1.0, 0.92, 0.7)
    made = [kit.jitter(rim, 0.03, seed=f'{module}.rim'),
            kit.cylinder((0, 0, -0.2), (0, 0, -0.12), 0.75, sides=8, part='earth')]
    for number, (cx, cy) in enumerate(((-0.75, 0.5), (0.8, 0.35), (0.35, -0.82))):
        made.append(kit.rock(cx, cy, 0.0, 0.22, seed=f'{module}.clod{number}', detail=0, roughness=0.25, base=0.3,
                             part='earth', smooth=None))
    hx, hy, top = 0.55, 0.35, 0.6
    made.append(kit.box(-hx, -hy, -0.15, hx, hy, top, part='plank'))
    for band in (-0.32, 0.32):
        made.append(kit.box(band - 0.05, -hy - 0.02, -0.1, band + 0.05, hy + 0.02, top + 0.01, part='iron'))
    # The lid, made shut and swung back about its hinge on the back edge, past upright.
    lid = [kit.box(-hx, -hy, top, hx, hy, top + 0.1, part='plank')]
    for band in (-0.32, 0.32):
        lid.append(kit.box(band - 0.05, -hy - 0.02, top - 0.01, band + 0.05, hy + 0.02, top + 0.12, part='iron'))
    made.append(kit.rotate(kit.join(lid), -105, 'x', (0, hy, top)))
    made.append(kit.rock(0, -0.02, top - 0.08, (0.95, 0.58, 0.22), seed=f'{module}.coin', detail=0, roughness=0.2,
                         base=0.0, part='sand', smooth=None))
    made.append(kit.cone((0.22, 0.05, top + 0.08), (0.25, 0.05, top + 0.38), 0.04, 0.1, sides=6, part='iron',
                         smooth=None))
    made.append(kit.rotate_z(kit.box(-0.3, -0.12, top + 0.06, -0.12, 0.0, top + 0.16, part='stone'), 20))
    made.append(kit.box(-0.05, -hy - 0.05, top - 0.16, 0.05, -hy, top - 0.02, part='iron'))
    lock = kit.box(-0.07, -0.05, -0.16, 0.07, 0.0, 0.0, part='iron')
    made.append(kit.translate(kit.rotate(lock, 25, 'y'), 0.03, -hy - 0.05, top - 0.16))
    made.append(kit.cylinder((-0.95, -0.88, 0.1), (0.3, -0.95, 0.12), 0.03, sides=5, part='wood'))
    made.append(kit.box(0.3, -1.06, 0.06, 0.62, -0.84, 0.1, part='iron'))
    return kit.fit(kit.join(made), (-x / 2, -y / 2, -0.2), (x / 2, y / 2, z))


def pieces(kit):
    """The common kit's signs and marks."""
    return {'sign.flagpole': flagpole(kit, 'common.sign.flagpole'), 'cache.mound': mound(kit, 'common.cache.mound'),
            'cache.chest': chest(kit, 'common.cache.chest')}
