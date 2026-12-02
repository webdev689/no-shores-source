"""The Flooded Bilge, in its own frame from its footprint's north-west corner (metres): the deck broken open over a
well of dark standing water, the floor timbers breaking its face, ballast stones just under it and up through it,
the bilge pump's bored trunk snapped off over it with its brake lying broken on the deck, and the staves of a
stove-in cask afloat. It lays its own floor round the well.
"""
import math

import details

from .forms import BACK, FRONT, UP, barnacles, bent, board, grip, make, nail, rod, timber, weed
from .openings import kit_ring

SIDE = 6.4
HOLE = (1.5, 1.6, 4.9, 4.8)
WATER_Z = -0.32
BOTTOM_Z = -0.7


def deck_round(kit):
    """The deck at z 0 round the well, in four strips."""
    x0, y0, x1, y1 = HOLE
    rects = [(0.0, 0.0, SIDE, y0), (0.0, y1, SIDE, SIDE), (0.0, y0, x0, y1), (x1, y0, SIDE, y1)]
    return [kit.polygon([(a, b, 0.0), (c, b, 0.0), (c, d, 0.0), (a, d, 0.0)], part='floor', smooth=None)
            for a, b, c, d in rects]


def well_sides(kit):
    """The well's sides: the inner planking on each, board over board down past the water, facing in."""
    x0, y0, x1, y1 = HOLE
    found = []
    rows = [(-0.1 - 0.2 * n) for n in range(4)]
    for number, z in enumerate(rows):
        for a, b, toward in (((x0, y0 - 0.02), (x1, y0 - 0.02), FRONT), ((x0, y1 + 0.02), (x1, y1 + 0.02), BACK),
                             ((x0 - 0.02, y0), (x0 - 0.02, y1), (1, 0, 0)), ((x1 + 0.02, y0), (x1 + 0.02, y1),
                                                                             (-1, 0, 0))):
            found.append(make(kit, board((*a, z), (*b, z), 0.2, 0.04, up=toward, seed=f'hold.bilge.side{number}{a}'),
                              'stone' if number % 2 else 'stoneAlt'))
    found.append(kit.polygon([(x0, y0, BOTTOM_Z), (x1, y0, BOTTOM_Z), (x1, y1, BOTTOM_Z), (x0, y1, BOTTOM_Z)],
                             part='stoneAlt', smooth=None))
    shells = barnacles('hold.bilge.shells.n', 16, lambda a, b: (x0 + (x1 - x0) * a, y0 + 0.001, WATER_Z + 0.25 * b),
                       FRONT)
    shells += barnacles('hold.bilge.shells.s', 16, lambda a, b: (x0 + (x1 - x0) * a, y1 - 0.001, WATER_Z + 0.25 * b),
                        BACK)
    shells += barnacles('hold.bilge.shells.w', 12, lambda a, b: (x0 + 0.001, y0 + (y1 - y0) * a, WATER_Z + 0.25 * b),
                        (1, 0, 0))
    found.append(make(kit, shells, 'bone'))
    draw = details.seeded('hold.bilge.weed')
    tops = [(draw.uniform(x0 + 0.1, x1 - 0.1), y0 + 0.01, -0.02) for _ in range(5)]
    tops += [(x1 - 0.01, draw.uniform(y0 + 0.1, y1 - 0.1), -0.02) for _ in range(4)]
    found.append(make(kit, weed('hold.bilge.weed', tops, length=(0.25, 0.45), out=(0, 0, 0)), 'rope', smooth=40.0))
    return found


def broken_rim(kit):
    """The deck's planks broken off round the well's edge, their splintered ends bowed down toward the water."""
    x0, y0, x1, y1 = HOLE
    draw = details.seeded('hold.bilge.rim')
    found = []

    def stub(start, toward, number, side):
        reach = draw.uniform(0.25, 0.75)
        end = (start[0] + toward[0] * reach, start[1] + toward[1] * reach, 0.0175 - reach * 0.38)
        found.append(make(kit, board(start, end, 0.21, 0.035, snapped=(0.0, 0.14),
                                     seed=f'hold.bilge.rim.{side}{number}'), 'floor'))
    for number in range(12):
        x = x0 + 0.15 + (x1 - x0 - 0.3) * number / 11
        stub((x, y0 - 0.25, 0.0175), (0, 1), number, 'n')
        if number % 4 != 1:
            stub((x, y1 + 0.25, 0.0175), (0, -1), number, 's')
    for number in range(9):
        y = y0 + 0.2 + (y1 - y0 - 0.4) * number / 8
        stub((x0 - 0.25, y, 0.0175), (1, 0), number, 'w')
        if y > 2.75 and number % 2 == 0:
            stub((x1 + 0.25, y, 0.0175), (-1, 0), number, 'e')
    return found


def floor_timbers(kit):
    """The floor timbers across the well, their backs breaking the water, and the ballast under it: stones lying
    just under the surface all over its floor, a heap of them up through it here and there."""
    x0, y0, x1, y1 = HOLE
    found = [make(kit, timber((x0 - 0.05, y, WATER_Z - 0.07), (x1 + 0.05, y, WATER_Z - 0.07), 0.24, 0.2, chamfer=0.03,
                              facets=0.01, check='top', stations=3, wobble=0.01, seed=f'hold.bilge.floor{y}'))
             for y in (2.5, 3.35, 4.2)]
    draw = details.seeded('hold.bilge.ballast')
    for number in range(26):
        x, y = draw.uniform(x0 + 0.2, x1 - 0.35), draw.uniform(y0 + 0.2, y1 - 0.2)
        size = draw.uniform(0.25, 0.42)
        top = WATER_Z + (draw.uniform(0.03, 0.14) if number % 3 == 0 else -draw.uniform(0.02, 0.08))
        found.append(kit.rock(x, y, BOTTOM_Z, (size, size * 0.85, top - BOTTOM_Z), seed=f'hold.bilge.stone{number}',
                              detail=0 if number % 2 else 1, roughness=0.3, part='ore', smooth=None))
    return found


def pump(kit):
    """The bilge pump: its bored trunk standing up out of the well, snapped off, iron bands on it, the spear's rod
    bent out of its bore; the brake that worked it lies broken on the deck."""
    x, y = 4.5, 2.05
    found = [make(kit, timber((x, y, BOTTOM_Z), (x, y, 1.45), 0.3, 0.3, up=FRONT, chamfer=0.045, facets=0.01,
                              check='top', snapped=(0.0, 0.22), seed='hold.bilge.pump'))]
    found += [make(kit, timber((x, y, z), (x, y, z + 0.06), 0.33, 0.33, up=FRONT, chamfer=0.05), 'iron')
              for z in (-0.25, 0.45, 1.15)]
    found.append(make(kit, bent([(x + 0.02, y, 1.3), (x + 0.04, y + 0.02, 1.55), (x + 0.16, y + 0.06, 1.62)], 0.022,
                                0.022), 'ore'))
    found.append(make(kit, grip((x + 0.15, y, 0.85), (x + 0.38, y, 0.82), 0.04, 6), smooth=40.0))
    found.append(make(kit, timber((x + 0.15, y - 0.08, 0.9), (x + 0.15, y + 0.08, 0.9), 0.06, 0.12, chamfer=0.0),
                      'iron'))
    brake = [(x + 0.2, y + 0.25, 0.03), (x + 0.42, y - 0.25, 0.04), (x + 0.5, y - 0.48, 0.035)]
    found.append(make(kit, bent(brake, 0.08, 0.07, across=UP), 'wood'))
    found.append(make(kit, timber((x + 0.5, y - 0.48, 0.035), (x + 0.54, y - 0.56, 0.035), 0.08, 0.07, chamfer=0.0,
                                  snapped=(0.0, 0.08), seed='hold.bilge.brake.end'), 'wood', smooth=None))
    found.append(make(kit, nail((x + 0.3, y + 0.02, 0.075), UP, 0.03, 0.01), 'iron'))
    return found


def staves(kit):
    """A stove-in cask's staves afloat, bowed as they were in it, and one of its hoops half under."""
    draw = details.seeded('hold.bilge.staves')
    found = []
    for number in range(6):
        x, y = draw.uniform(2.0, 3.8), draw.uniform(2.8, 4.5)
        turn = draw.uniform(0, math.pi)
        run = draw.uniform(0.5, 0.7)
        a = (x - math.cos(turn) * run / 2, y - math.sin(turn) * run / 2, WATER_Z + 0.008)
        b = (x + math.cos(turn) * run / 2, y + math.sin(turn) * run / 2, WATER_Z + 0.008)
        middle = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, WATER_Z + 0.035)
        found.append(make(kit, bent([a, middle, b], 0.09, 0.022, across=(-math.sin(turn), math.cos(turn), 0.0)),
                          'wood', smooth=40.0))
    hoop = kit_ring((3.1, 2.95, WATER_Z), 0.26, 0.012)
    found.append(make(kit, hoop, 'ore'))
    found.append(make(kit, rod((3.36, 2.95, WATER_Z - 0.02), (3.36, 2.95, WATER_Z + 0.02), 0.01, 4), 'ore'))
    return found


def flooded_bilge(kit, entry):
    x0, y0, x1, y1 = HOLE
    found = deck_round(kit) + well_sides(kit) + broken_rim(kit) + floor_timbers(kit) + pump(kit) + staves(kit)
    found.append(kit.polygon([(x0, y0, WATER_Z), (x1, y0, WATER_Z), (x1, y1, WATER_Z), (x0, y1, WATER_Z)],
                             part='water', smooth=None))
    return kit.join(found, entry['module'])
