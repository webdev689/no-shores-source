"""The hold's smaller kit: a rotten hammock slung over a sea chest and a shot garland under a hung cable for the
features, the deck's planking and a hatch grating for the floors, and the companion ladder's head, string and the
gallery's rail for the stairs.

A feature stands on its wall (y 0 the wall, out to y 0.3). The planking runs along x the way a corridor runs, so a
run of it reads unbroken; the stairs' pieces span x ±1.6 and repeat every 1.6.
"""
import math

import details
from shapes import ring as torus
from styles.mines.fittings import coil

from .forms import (FRONT, OPEN, UP, barnacles, bent, board, grip, make, nail, shot, strap, timber,
                    treenail, weed)
from .openings import kit_ring


def sheet(points_of, columns, rows):
    """A cloth sheet over a grid of points (`points_of(i, j)`), both faces, its UVs metres along it."""
    grid = [[points_of(i, j) for i in range(columns + 1)] for j in range(rows + 1)]
    faces = []
    for j in range(rows):
        for i in range(columns):
            ring = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
            uvs = [(i * 0.25, j * 0.25), ((i + 1) * 0.25, j * 0.25), ((i + 1) * 0.25, (j + 1) * 0.25),
                   (i * 0.25, (j + 1) * 0.25)]
            faces.append(list(zip(ring, uvs)))
            faces.append(list(zip(ring[::-1], uvs[::-1])))
    return faces


def feature_a(kit):
    """A sea chest stood against the side, its lid shut and iron-bound, rope beckets at its ends, and a coil of
    cable laid down on it, its end run over the front to the deck."""
    found = [make(kit, timber((0.0, 0.15, 0.0), (0.0, 0.15, 0.46), 1.2, 0.26, up=FRONT, chamfer=0.012,
                              caps=(False, True), seed='hold.chest'), 'stoneAlt')]
    found.append(make(kit, timber((-0.62, 0.15, 0.485), (0.62, 0.15, 0.485), 0.28, 0.05, chamfer=0.01,
                                  seed='hold.chest.lid')))
    found.append(make(kit, timber((-0.55, 0.015, 0.03), (0.55, 0.015, 0.03), 0.06, 0.03, chamfer=0.0,
                                  seed='hold.chest.skid')))
    for x in (-0.45, 0.45):
        found.append(make(kit, strap([(x, 0.282, 0.0), (x, 0.282, 0.51)], 0.05, 0.005, FRONT), 'iron'))
        found.append(make(kit, strap([(x, 0.02, 0.511), (x, 0.28, 0.511)], 0.05, 0.005, UP), 'iron'))
    found.append(make(kit, timber((0.0, 0.286, 0.38), (0.0, 0.286, 0.47), 0.07, 0.012, up=FRONT, chamfer=0.0),
                      'iron'))
    for side in (-1, 1):
        becket = [(side * 0.6, 0.08, 0.36), (side * 0.66, 0.1, 0.3), (side * 0.66, 0.2, 0.3), (side * 0.6, 0.22, 0.36)]
        found.append(kit.rope(becket, radius=0.014, sides=4, step=0.06))
    turns = details.helix((-0.12, 0.15, 0.53), 0.1, 3.6, 0.034, steps=10)
    run = [(-0.12 + 0.1, 0.15, 0.53 + 0.034 * 3.6), (0.15, 0.24, 0.55), (0.3, 0.26, 0.5), (0.34, 0.27, 0.25),
           (0.42, 0.26, 0.025), (0.62, 0.22, 0.022)]
    found.append(kit.rope(turns + run[1:], radius=0.022, sides=5, step=0.07))
    found.append(make(kit, barnacles('hold.chest.shells', 9, lambda a, b: (-0.58 + 1.16 * a, 0.28, 0.02 + 0.12 * b),
                                     FRONT), 'bone'))
    found.append(make(kit, weed('hold.chest.weed', [(-0.35, 0.27, 0.2), (0.1, 0.27, 0.16)], length=(0.08, 0.15)),
                      'rope', smooth=40.0))
    return kit.join(found, 'feature.a')


def feature_b(kit):
    """A shot garland on the side, its round shot rusted in their hollows, and a cable's coil hung over it."""
    found = [make(kit, timber((-0.74, 0.08, 0.95), (0.74, 0.08, 0.95), 0.16, 0.12, up=FRONT, chamfer=0.015,
                              ragged=(0.03, 0.03), seed='hold.garland'))]
    found += [make(kit, nail((x, 0.142, 0.92), FRONT, 0.025, 0.008), 'iron') for x in (-0.6, 0.6)]
    # Two knees under it, spiked to the side.
    found += [make(kit, bent([(x, 0.03, 0.5), (x, 0.04, 0.75), (x, 0.1, 0.86)], 0.07, 0.06)) for x in (-0.6, 0.6)]
    balls = []
    # One hollow stands empty: its shot is the one rolled onto the deck.
    for number, x in enumerate((-0.48, -0.32, -0.16, 0.0, 0.16, 0.32)):
        if number != 2:
            balls += shot((x, 0.12, 1.07), 0.075, sides=7)
    found.append(make(kit, balls, 'iron', smooth=60.0))
    found.append(make(kit, shot((0.5, 0.2, 0.075), 0.075, sides=7), 'ore', smooth=60.0))
    found.append(make(kit, shot((0.35, 0.22, 0.07), 0.07, sides=7), 'iron', smooth=60.0))
    found.append(make(kit, timber((-0.12, 0.03, 2.25), (0.22, 0.03, 2.25), 0.06, 0.05, chamfer=0.01, seed='hold.cleat'),
                      'wood'))
    found += coil(kit, 0.05, 2.25, y=0.13, loops=4, seed='hold.cable')
    found.append(make(kit, weed('hold.garland.weed', [(-0.7, 0.14, 0.88), (0.7, 0.14, 0.9)], length=(0.2, 0.3)), 'rope',
                      smooth=40.0))
    return kit.join(found, 'feature.b')


def deck_planks(kit, seed, half_y=1.6, skip=()):
    """The deck's planks along x from cell to cell, and their treenails in pairs where the beams cross under."""
    draw = details.seeded(seed)
    found, nails = [], []
    count = 12
    width = 2 * half_y / count
    for number in range(count):
        if number in skip:
            continue
        y = -half_y + width * (number + 0.5)
        top = 0.022 - draw.uniform(0.0, 0.008)
        found.append(make(kit, board((-1.6, y, top / 2), (1.6, y, top / 2), width - 0.012, top, caps=OPEN,
                                     seed=f'{seed}{number}'), 'floor'))
        nails += [face for x in (-0.8, 0.8) for z in (-1, 1)
                  for face in treenail(x + draw.uniform(-0.02, 0.02), y + z * width * 0.22, top + 0.001)]
    return found + [make(kit, nails, 'rope', closed=False)]


def floor_a(kit):
    """The deck's planking, worn, a plank gone rotten in its run, a little water standing in the seams."""
    found = deck_planks(kit, 'hold.floor.a', skip=(7,))
    found.append(make(kit, board((0.6, 0.4, 0.009), (1.6, 0.4, 0.009), 0.24, 0.018,
                                 snapped=(0.08, 0.0), caps=(False, False), seed='hold.floor.a.rot'), 'floor'))
    puddle = [(-0.55 + 0.42 * math.cos(turn), -0.4 + 0.2 * math.sin(turn), 0.024)
              for turn in (math.tau * step / 8 for step in range(8))]
    found.append(kit.polygon(puddle, part='water', smooth=None))
    found.append(make(kit, barnacles('hold.floor.a.shells', 6, lambda a, b: (-1.5 + 0.5 * a, 1.2 + 0.3 * b, 0.022),
                                     UP), 'bone'))
    return kit.join(found, 'floor.a')


def floor_b(kit):
    """A hatch grating let into the deck: its coaming low, its bars crossing over the dark of the hold below."""
    found = []
    half = 0.72
    for side in (-1, 1):
        found.append(make(kit, timber((-half - 0.08, side * half, 0.02), (half + 0.08, side * half, 0.02), 0.16, 0.04,
                                      chamfer=0.0, seed=f'hold.floor.b.coaming{side}')))
        found.append(make(kit, timber((side * half, -half + 0.08, 0.02), (side * half, half - 0.08, 0.02), 0.16, 0.04,
                                      chamfer=0.0, caps=OPEN, seed=f'hold.floor.b.end{side}')))
    bars = []
    for number in range(6):
        at = -0.55 + number * 0.22
        bars += timber((at, -half + 0.08, 0.03), (at, half - 0.08, 0.03), 0.05, 0.03, chamfer=0.0, caps=OPEN)
    for number in range(6):
        at = -0.55 + number * 0.22
        bars += timber((-half + 0.08, at, 0.024), (half - 0.08, at, 0.024), 0.04, 0.03, chamfer=0.0, caps=OPEN)
    found.append(make(kit, bars, 'floor'))
    found.append(kit.polygon([(-0.64, -0.64, 0.004), (0.64, -0.64, 0.004), (0.64, 0.64, 0.004), (-0.64, 0.64, 0.004)],
                             part='iron', smooth=None))
    found.append(make(kit, torus((0.0, -half, 0.04), 0.045, 0.006, sides=8, tube_sides=3), 'iron'))
    return kit.join(found, 'floor.b')


LINTEL = 2.92
TOP = 3.2


def stair_head(kit):
    """The companionway's frame over the ladder's head: two posts, a beam across on them, a knee in each corner."""
    found = [make(kit, timber((-1.6, 0.15, (LINTEL + TOP) / 2), (1.6, 0.15, (LINTEL + TOP) / 2), 0.26, TOP - LINTEL,
                              chamfer=0.025, facets=0.01, check='bottom', stations=3, caps=OPEN,
                              seed='hold.stair.head.beam'))]
    for side in (-1, 1):
        found.append(make(kit, timber((side * 1.42, 0.15, 0.0), (side * 1.42, 0.15, LINTEL), 0.26, 0.24, up=FRONT,
                                      chamfer=0.025, facets=0.01, check='top', caps=OPEN,
                                      seed=f'hold.stair.head.post{side}')))
        # An iron knee strapped over the joint on the landing's face, its arm along the beam over the way.
        found.append(make(kit, strap([(side * 1.42, 0.27, 2.45), (side * 1.42, 0.27, 3.07)], 0.06, 0.006, FRONT),
                          'iron'))
        found.append(make(kit, strap([(side * 1.45, 0.28, 3.05), (side * 0.95, 0.28, 3.05)], 0.06, 0.006, FRONT),
                          'iron'))
        found += [make(kit, nail(spot, FRONT, 0.022, 0.006), 'iron') for spot in
                  ((side * 1.42, 0.276, 2.55), (side * 1.42, 0.276, 2.8), (side * 1.05, 0.286, 3.05))]
        found.append(make(kit, barnacles(f'hold.stair.head.shells{side}', 6,
                                         lambda a, b, s=side: (s * (1.3 + 0.24 * a), 0.27, 0.03 + 0.3 * b), FRONT),
                          'bone'))
    return kit.join(found, 'stair.head')


def stair_side(kit):
    """The ladder's string along the wall, and a handrail on two iron stanchions."""
    found = [make(kit, board((-1.6, 0.025, -0.1), (1.6, 0.025, -0.1), 0.3, 0.05, up=FRONT, caps=OPEN,
                             seed='hold.stair.side.string')),
             make(kit, grip((-1.6, 0.11, 0.37), (1.6, 0.11, 0.37), 0.03, 6), 'wood')]
    for x in (-0.8, 0.8):
        found.append(make(kit, bent([(x, 0.05, 0.02), (x, 0.11, 0.1), (x, 0.11, 0.34)], 0.018, 0.018), 'iron'))
    return kit.join(found, 'stair.side')


def balustrade(kit):
    """The gallery's rail: turned stanchions under a cap rail, a rope run through between, a waterway at the foot."""
    found = [make(kit, timber((-1.6, 0.125, 0.92), (1.6, 0.125, 0.92), 0.16, 0.07, chamfer=0.015, stations=3,
                              caps=OPEN, seed='hold.balustrade.rail')),
             make(kit, timber((-1.6, 0.125, 0.04), (1.6, 0.125, 0.04), 0.22, 0.08, chamfer=0.012, caps=OPEN,
                              seed='hold.balustrade.waterway')),
             kit.rope(details.sag_path((-1.6, 0.125, 0.5), (1.6, 0.125, 0.5), 0.05, steps=10), radius=0.018, sides=5,
                      step=0.25)]
    for x in (-0.8, 0.8):
        found.append(kit.lathe([(0.04, 0.08), (0.05, 0.12), (0.035, 0.3), (0.042, 0.55), (0.03, 0.8), (0.045, 0.85),
                                (0.045, 0.885)], x, 0.125, 0.0, sides=6, part='trim', smooth=40.0))
        found.append(make(kit, kit_ring((x, 0.125, 0.5), 0.05, 0.008), 'iron'))
    found.append(make(kit, weed('hold.balustrade.weed', [(-1.2, 0.2, 0.06), (0.3, 0.2, 0.06)], length=(0.03, 0.04)),
                      'rope', smooth=40.0))
    return kit.join(found, 'balustrade')
