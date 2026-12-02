"""Two of the hold's landmarks, each in its own frame from its footprint's north-west corner (metres; the ship's side
is the wall at y 0, the room to the south): the Gun Deck, two guns run in on their carriages against the side under
their shut ports, and the Captain's Cabin, the stern windows across the wall over a window seat, a chart table
before them. Each lays its own floor over the whole footprint; bilge.py holds the Flooded Bilge.
"""
import math

import details
from shapes import extrude_outline, revolve

from .fittings import sheet
from .forms import (FRONT, OPEN, UP, barnacles, bent, board, curve, grip, make, nail, shot, strap, timber,
                    weed)
from .openings import kit_ring

WIDE = 6.4
DEEP = 3.2


def floor(kit, width, depth):
    return kit.polygon([(0.0, 0.0, 0.0), (width, 0.0, 0.0), (width, depth, 0.0), (0.0, depth, 0.0)], part='floor',
                       smooth=None)


def side_frames(kit, xs, top, seed):
    """The ship's frames standing on the side at each x, curving in at the bilge and again under the deck."""
    found = []
    for x in xs:
        path = [(x, 0.24, 0.0), (x, 0.15, 0.25), (x, 0.1, 0.6)] + curve((x, 0.1, 0.9), (x, 0.17, top),
                                                                        (0.0, -0.02, 0.0), steps=3)[1:]
        found.append(make(kit, bent(path, 0.2, 0.15, caps=(False, True)), name=f'{seed}{x}'))
        found.append(make(kit, barnacles(f'{seed}.shells{x}', 6, lambda a, b, x=x: (x - 0.09 + 0.18 * a, 0.27,
                                                                                    0.02 + 0.25 * b), FRONT), 'bone'))
    return found


def waterway(kit, x0, x1, seed):
    """The thick plank where the deck meets the side, weed caught along it."""
    found = [make(kit, timber((x0, 0.16, 0.06), (x1, 0.16, 0.06), 0.3, 0.12, up=UP, chamfer=0.02, caps=OPEN,
                              seed=seed))]
    draw = details.seeded(seed)
    spots = [(draw.uniform(x0 + 0.2, x1 - 0.2), 0.31, 0.11) for _ in range(6)]
    found.append(make(kit, weed(f'{seed}.weed', spots, length=(0.05, 0.08)), 'rope', smooth=40.0))
    return found


def gunport(kit, x, seed, ajar=False):
    """A gunport in the side: its sill, lintel and cheeks framed in, the lid shut over it, its hinges' bolts and the
    lanyard's ring."""
    low, high, half = 0.58, 1.28, 0.38
    found = [make(kit, timber((x - half - 0.1, 0.07, low - 0.06), (x + half + 0.1, 0.07, low - 0.06), 0.14, 0.12,
                              up=UP, chamfer=0.015, seed=f'{seed}.sill')),
             make(kit, timber((x - half - 0.1, 0.07, high + 0.06), (x + half + 0.1, 0.07, high + 0.06), 0.14, 0.12,
                              up=UP, chamfer=0.015, seed=f'{seed}.lintel'))]
    for side in (-1, 1):
        found.append(make(kit, timber((x + side * (half + 0.05), 0.07, low), (x + side * (half + 0.05), 0.07, high),
                                      0.1, 0.14, up=FRONT, chamfer=0.012, caps=OPEN, seed=f'{seed}.cheek{side}')))
    # With `ajar`, one board of the lid is stove in, a dark gap where it was.
    boards = (-0.285, -0.095, 0.285) if ajar else (-0.285, -0.095, 0.095, 0.285)
    lid = [make(kit, board((x + offset, 0.035, low), (x + offset, 0.035, high), 0.19, 0.04, up=FRONT,
                           seed=f'{seed}.lid{offset}'), 'stoneAlt') for offset in boards]
    lid.append(make(kit, strap([(x - half, 0.058, high - 0.12), (x + half - 0.05, 0.058, high - 0.12)], 0.05, 0.006,
                               FRONT), 'iron'))
    lid.append(make(kit, strap([(x - half, 0.058, low + 0.15), (x + half - 0.05, 0.058, low + 0.15)], 0.05, 0.006,
                               FRONT), 'ore'))
    lid.append(make(kit, kit_ring((x, 0.075, (low + high) / 2), 0.05, 0.009), 'iron'))
    lid = kit.join(lid)
    found.append(lid)
    return found


def barrel(kit, centre, seed):
    """The gun's barrel along y, its muzzle to the side at `centre`'s y: cascabel, reinforces, trunnions, the
    muzzle's swell and its bore."""
    x, y, z = centre
    profile = [(0.0, 0.0), (0.06, 0.02), (0.06, 0.09), (0.035, 0.12), (0.2, 0.16), (0.235, 0.2), (0.235, 0.28),
               (0.22, 0.3), (0.21, 0.85), (0.195, 0.88), (0.19, 1.25), (0.17, 1.28), (0.16, 1.82), (0.19, 1.9),
               (0.19, 1.98), (0.085, 1.98), (0.085, 1.9)]
    found = [make(kit, revolve(profile, (x, y + 1.98, z), (0.0, -1.0, 0.0), sides=14, seam=(0.0, 0.0, -1.0)),
                  'iron', smooth=40.0)]
    found.append(make(kit, grip((x - 0.3, y + 1.15, z), (x + 0.3, y + 1.15, z), 0.07, 8), 'iron', smooth=40.0))
    found.append(make(kit, barnacles(f'{seed}.rust', 9, lambda a, b: (x - 0.12 + 0.24 * a, y + 0.1 + 1.6 * b,
                                                                      z + 0.17), UP, size=(0.015, 0.03)), 'ore'))
    return found


def carriage(kit, x, y0, seed):
    """A truck carriage from y0 (its front, to the side) back 1.35: stepped cheeks, two axletrees, four trucks, a
    bed and the quoin under the breech."""
    found = []
    steps = [(y0, 0.24), (y0 + 1.35, 0.24), (y0 + 1.35, 0.5), (y0 + 1.05, 0.5), (y0 + 1.05, 0.62), (y0 + 0.75, 0.62),
             (y0 + 0.75, 0.72), (y0 + 0.42, 0.72), (y0 + 0.38, 0.86), (y0 + 0.2, 0.86), (y0, 0.7)]
    for side in (-1, 1):
        found.append(make(kit, extrude_outline(steps, x + side * 0.26, x + side * 0.36, 'yz')))
        found.append(make(kit, nail((x + side * 0.36, y0 + 0.5, 0.45), (side, 0, 0), 0.04, 0.012), 'iron'))
    for at, radius in ((y0 + 0.25, 0.21), (y0 + 1.12, 0.18)):
        found.append(make(kit, timber((x - 0.46, at, 0.25), (x + 0.46, at, 0.25), 0.18, 0.16, chamfer=0.015,
                                      seed=f'{seed}.axle{at}')))
        for side in (-1, 1):
            found.append(make(kit, revolve([(radius, 0.0), (radius, 0.09)], (x + side * 0.38, at, radius),
                                           (side, 0, 0), sides=12), smooth=30.0))
            found.append(make(kit, grip((x + side * 0.47, at, radius), (x + side * 0.5, at, radius), 0.03, 6),
                              'iron'))
    found.append(make(kit, timber((x - 0.27, y0 + 0.75, 0.42), (x + 0.27, y0 + 0.75, 0.42), 0.6, 0.06,
                                  chamfer=0.0, seed=f'{seed}.bed')))
    found.append(make(kit, extrude_outline([(y0 + 1.0, 0.45), (y0 + 1.45, 0.45), (y0 + 1.45, 0.58)], x - 0.12,
                                           x + 0.12, 'yz'), 'wood'))
    found.append(make(kit, grip((x, y0 + 1.43, 0.53), (x, y0 + 1.58, 0.55), 0.025, 5), 'wood'))
    return found


def tackle(kit, start, end, seed):
    """A gun tackle: a block hooked at each end, the falls between them slack."""
    found = []
    for at in (start, end):
        found.append(make(kit, timber((at[0], at[1], at[2] - 0.08), (at[0], at[1], at[2] + 0.08), 0.1, 0.07, up=FRONT,
                                      chamfer=0.02, seed=f'{seed}{at}'), 'wood', smooth=40.0))
    for offset in (-0.02, 0.02):
        path = details.sag_path((start[0] + offset, start[1], start[2]), (end[0] + offset, end[1], end[2]), 0.1, 6)
        found.append(kit.rope(path, radius=0.012, sides=4, step=0.2))
    tail = [(end[0], end[1], end[2] - 0.05), (end[0] + 0.05, end[1] + 0.1, 0.15), (end[0] + 0.15, end[1] + 0.2, 0.02)]
    found.append(kit.rope(tail, radius=0.012, sides=4, step=0.15))
    return found


def gun(kit, x, seed):
    """A gun run in: its carriage back from the port, the breeching rope from the side's ring bolts through the
    cascabel, a tackle each side."""
    found = carriage(kit, x, 0.65, seed) + barrel(kit, (x, 0.42, 0.86), seed)
    bolts = [(x + side * 0.72, 0.06, 0.62) for side in (-1, 1)]
    found += [make(kit, kit_ring((bx, 0.07, bz), 0.05, 0.012), 'iron') for bx, _, bz in bolts]
    path = [bolts[0], (x - 0.4, 1.0, 0.78), (x - 0.12, 2.32, 0.88), (x, 2.46, 0.86), (x + 0.12, 2.32, 0.88),
            (x + 0.4, 1.0, 0.78), bolts[1]]
    found.append(kit.rope(path, radius=0.03, sides=6, step=0.15))
    for side in (-1, 1):
        found += tackle(kit, (x + side * 0.72, 0.12, 0.95), (x + side * 0.42, 1.35, 0.55), f'{seed}.tackle{side}')
    return found


def gun_deck(kit, entry):
    found = [floor(kit, WIDE, DEEP)]
    found += side_frames(kit, (0.15, 3.2, 6.25), 2.95, 'hold.gun.frame')
    found += waterway(kit, 0.0, WIDE, 'hold.gun.waterway')
    found += gunport(kit, 1.6, 'hold.gun.port1') + gunport(kit, 4.8, 'hold.gun.port2', ajar=True)
    found += gun(kit, 1.6, 'hold.gun1') + gun(kit, 4.8, 'hold.gun2')
    # The shot garland on the side between the guns, its shot rusted in their hollows.
    found.append(make(kit, timber((2.55, 0.1, 0.45), (3.85, 0.1, 0.45), 0.14, 0.12, up=FRONT, chamfer=0.015,
                                  seed='hold.gun.garland')))
    found.append(make(kit, sum((shot((2.7 + 0.16 * n, 0.12, 0.585), 0.075, sides=7) for n in range(8) if n != 5),
                               []), 'iron', smooth=60.0))
    found.append(make(kit, shot((3.45, 0.34, 0.075), 0.075, sides=7), 'ore', smooth=60.0))
    # The rammer and the sponge racked on hooks along the side over the ports.
    for z, head in ((1.95, 'rammer'), (2.2, 'sponge')):
        found.append(make(kit, grip((0.35, 0.2, z), (3.05, 0.2, z), 0.022, 6), 'wood', smooth=40.0))
        found.append(make(kit, revolve([(0.0, 0.0), (0.075, 0.0), (0.075, 0.22), (0.0, 0.22)], (3.05, 0.2, z),
                                       (1.0, 0.0, 0.0), sides=8), 'cloth' if head == 'sponge' else 'wood',
                          smooth=30.0))
        for hx in (0.7, 2.4):
            found.append(make(kit, bent([(hx, 0.012, z + 0.02), (hx, 0.2, z - 0.04), (hx, 0.25, z + 0.04)], 0.02, 0.02),
                              'iron'))
    found.append(make(kit, grip((3.55, 0.25, 1.95), (6.0, 0.25, 2.1), 0.02, 6), 'wood', smooth=40.0))
    found.append(make(kit, bent([(3.4, 0.25, 1.9), (3.55, 0.25, 1.95)], 0.05, 0.05), 'iron'))
    for hx in (4.0, 5.6):
        found.append(make(kit, bent([(hx, 0.012, 2.05), (hx, 0.25, 1.97), (hx, 0.3, 2.06)], 0.02, 0.02), 'iron'))
    return kit.join(found, entry['module'])


def stern_window(kit, x0, x1, low, high, seed, broken):
    """One light of the stern windows: its panes of dark glass catching the lights in a grid of lead cames, the panes
    in `broken` gone."""
    found = []
    columns, rows = 3, 4
    panes, cames = [], []
    for column in range(columns):
        for row in range(rows):
            a, b = x0 + (x1 - x0) * column / columns, x0 + (x1 - x0) * (column + 1) / columns
            c, d = low + (high - low) * row / rows, low + (high - low) * (row + 1) / rows
            if (column, row) in broken:
                continue
            panes.append([((a, 0.04, c), (0, 0)), ((a, 0.04, d), (0, 1)), ((b, 0.04, d), (1, 1)),
                          ((b, 0.04, c), (1, 0))])
    for column in range(1, columns):
        x = x0 + (x1 - x0) * column / columns
        cames += timber((x, 0.045, low), (x, 0.045, high), 0.018, 0.02, up=FRONT, chamfer=0.0, caps=OPEN)
    for row in range(1, rows):
        z = low + (high - low) * row / rows
        cames += timber((x0, 0.045, z), (x1, 0.045, z), 0.018, 0.02, chamfer=0.0, caps=OPEN)
    found.append(make(kit, panes, 'water', closed=False))
    found.append(make(kit, cames, 'iron'))
    return found


def window_seat(kit, x0, x1, seed):
    """The seat under the windows: lockers boarded along the front, their lids the seat, a rotted cushion on it."""
    found = [make(kit, timber((x0, 0.3, 0.45), (x1, 0.3, 0.45), 0.6, 0.06, chamfer=0.012, caps=OPEN, seed=seed))]
    found += [make(kit, board((x, 0.59, 0.0), (x, 0.59, 0.42), 0.2, 0.03, up=FRONT, caps=(False, True),
                              seed=f'{seed}.front{x:.2f}'), 'stone') for x in (x0 + 0.1 + 0.205 * n for n in range(28))
              if x < x1 - 0.1]
    for x in (x0 + 1.0, x0 + 2.6, x0 + 4.2):
        found.append(make(kit, kit_ring((x, 0.62, 0.3), 0.03, 0.007), 'iron'))
    draw = details.seeded(f'{seed}.cushion')
    lumps = [draw.uniform(0.0, 0.03) for _ in range(9)]

    def cushion(i, j):
        x = x0 + 0.3 + 2.2 * i / 8
        return (x, 0.06 + 0.46 * j / 2, 0.48 + 0.05 * math.sin(math.pi * j / 2) - lumps[i])
    found.append(make(kit, sheet(cushion, 8, 2), 'cloth', smooth=40.0, closed=False))
    found.append(make(kit, barnacles(f'{seed}.shells', 14, lambda a, b: (x0 + (x1 - x0) * a, 0.605, 0.02 + 0.12 * b),
                                     FRONT), 'bone'))
    return found


def chart_table(kit, x0, y0, x1, y1, top):
    """The chart table: a board top on four turned legs and their stretchers, a chart curling on it, the dividers."""
    found = [make(kit, timber((x0, (y0 + y1) / 2, top - 0.03), (x1, (y0 + y1) / 2, top - 0.03), y1 - y0, 0.06,
                              chamfer=0.012, seed='hold.cabin.table'), 'wood')]
    legs = [(x0 + 0.12, y0 + 0.1), (x1 - 0.12, y0 + 0.1), (x0 + 0.12, y1 - 0.1), (x1 - 0.12, y1 - 0.1)]
    for x, y in legs:
        found.append(kit.lathe([(0.04, 0.0), (0.05, 0.08), (0.03, 0.3), (0.045, 0.5), (0.03, 0.7), (0.045, top - 0.12),
                                (0.045, top - 0.06)], x, y, 0.0, sides=6, part='wood', smooth=40.0))
    for y in (y0 + 0.1, y1 - 0.1):
        found.append(make(kit, timber((x0 + 0.12, y, 0.18), (x1 - 0.12, y, 0.18), 0.05, 0.05, chamfer=0.0,
                                      caps=OPEN, seed=f'hold.cabin.stretcher{y}'), 'wood'))

    def chart(i, j):
        x = x0 + 0.35 + 0.9 * i / 6
        curl = 0.05 * max(0.0, (i - 4) / 2) ** 2
        return (x - curl * 0.3, y0 + 0.15 + 0.55 * j / 2, top + 0.004 + curl)
    found.append(make(kit, sheet(chart, 6, 2), 'wax', smooth=40.0, closed=False))
    hinge = (x0 + 1.5, y0 + 0.4, top + 0.008)
    for spread in (-0.05, 0.05):
        found.append(make(kit, bent([hinge, (hinge[0] + 0.17, hinge[1] + spread, hinge[2])], 0.008, 0.008, across=UP),
                          'brass'))
    found.append(make(kit, shot((x1 - 0.25, y1 - 0.25, top + 0.04), 0.04, sides=6), 'brass', smooth=50.0))
    return found


def fallen_chair(kit, x, y):
    """A chair knocked onto its back: its seat upright, the legs out toward the room."""
    found = [make(kit, board((x - 0.22, y, 0.23), (x + 0.22, y, 0.23), 0.44, 0.04, up=FRONT, seed='hold.chair.seat'),
                  'wood')]
    for sx in (-1, 1):
        found.append(make(kit, timber((x + sx * 0.19, y - 0.2, 0.03), (x + sx * 0.19, y + 0.3, 0.03), 0.04, 0.04,
                                      chamfer=0.0, seed=f'hold.chair.back{sx}'), 'wood'))
        for sz in (0.06, 0.4):
            found.append(make(kit, timber((x + sx * 0.18, y + 0.02, sz), (x + sx * 0.18, y + 0.42, sz), 0.035, 0.035,
                                          chamfer=0.0, seed=f'hold.chair.leg{sx}{sz}'), 'wood'))
    for z in (0.02, 0.1):
        found.append(make(kit, timber((x - 0.19, y - 0.18 + z, 0.025), (x + 0.19, y - 0.18 + z, 0.025), 0.03, 0.03,
                                      chamfer=0.0, seed=f'hold.chair.rail{z}'), 'wood'))
    return found


def captains_cabin(kit, entry):
    found = [floor(kit, WIDE, DEEP)]
    found += side_frames(kit, (0.12, 6.28), 2.95, 'hold.cabin.frame')
    draw = details.seeded('hold.cabin.panes')
    lights = [(0.3 + 1.18 * n, 0.3 + 1.18 * n + 1.0) for n in range(5)]
    for number, (x0, x1) in enumerate(lights):
        broken = {(draw.randrange(3), draw.randrange(4)) for _ in range(3 + number % 3)}
        found += stern_window(kit, x0, x1, 1.0, 2.45, f'hold.cabin.light{number}', broken)
    # The mullions between the lights, the sill under them and the transom over, carved along its face.
    for x in [0.22] + [x1 + 0.09 for _, x1 in lights[:-1]] + [6.18]:
        found.append(make(kit, timber((x, 0.07, 0.48), (x, 0.07, 2.62), 0.16, 0.14, up=FRONT, chamfer=0.02,
                                      caps=OPEN, seed=f'hold.cabin.mullion{x:.2f}')))
    found.append(make(kit, timber((0.14, 0.09, 0.95), (6.26, 0.09, 0.95), 0.18, 0.1, up=UP, chamfer=0.015,
                                  caps=OPEN, seed='hold.cabin.sill')))
    found.append(make(kit, timber((0.14, 0.1, 2.62), (6.26, 0.1, 2.62), 0.2, 0.34, up=UP, chamfer=0.03, facets=0.01,
                                  caps=OPEN, seed='hold.cabin.transom')))
    found.append(make(kit, sum((timber((0.2, 0.21, z), (6.2, 0.21, z), 0.03, 0.04, up=FRONT, chamfer=0.01, caps=OPEN)
                                for z in (2.52, 2.62, 2.72)), []), 'trim'))
    found += window_seat(kit, 0.12, 6.28, 'hold.cabin.seat')
    found += chart_table(kit, 2.2, 1.25, 4.2, 2.05, 0.9)
    found += fallen_chair(kit, 5.1, 1.6)
    found.append(make(kit, weed('hold.cabin.weed', [(0.5, 0.62, 0.4), (2.9, 0.62, 0.35), (5.5, 0.62, 0.38)],
                                length=(0.12, 0.25)), 'rope', smooth=40.0))
    return kit.join(found, entry['module'])
