"""The hold's frames and decks: a frame (a rib) on every wall with the ceiling planking between, curving in at the
bilge and again under the deck, a hanging knee and a lodging knee under the beam's end on a clamp run along the
side; the deck beams across with carlings and the deck planking over them; and the mast with its step and partners
for the pillars.

The wall's frame: x along the wall, y out of it, z up. A dungeon lays some sixty sets, so the wall's three pieces
keep to their budgets: faces against the wall, in a joint or in the next piece are left out.
"""
import math

import details

from .forms import (FRONT, OPEN, UP, barnacles, bent, board, curve, make, nail, strap, timber, wedge,
                    weed)

# The rib: sided along the wall, moulded out of it; its middle's y up the base, the shaft and the cap.
RIB_SIDED = 0.2
RIB_MOULDED = 0.15
RIB_Y = 0.1
# The base's top and the cap's: the shaft is stretched between them, the cap's top at the ceiling.
BASE_TOP = 0.55
CAP_TOP = 1.0
# The beam's underside, metres under the ceiling, and its half width; the deck planks' underside.
BEAM_UNDER = 0.3
BEAM_HALF = 0.13
DECK_UNDER = -0.045
# The carlings run fore and aft between the beams, this far either side of the middle.
CARLING_X = 0.78
PILLAR_HALF = 0.25
SPAN = 1.6


def rib_uv(lift):
    """The rib's grain up it: u its height, so a stretched shaft keeps the grain's scale."""
    return lambda point, mapped: (lift + point[2], mapped[1])


def ceiling_boards(kit, rows, seed, half=0.78, missing=()):
    """The ceiling planking on the wall between the frames: a board along x at each (z, y) of `rows`, its face out,
    their ends worn ragged; the numbers in `missing` rotted away."""
    draw = details.seeded(seed)
    found = []
    for number, (z, y, width) in enumerate(rows):
        if number in missing:
            continue
        ends = (draw.uniform(0.0, 0.05), draw.uniform(0.0, 0.05))
        found.append(make(kit, board((-half, y, z), (half, y, z), width, 0.035, up=FRONT, ragged=ends,
                                     seed=f'{seed}{number}'), 'stone' if number % 2 else 'stoneAlt'))
    return found


def wall_base(kit):
    # The rib comes in at the bilge: its foot stands out on the floor, upright by the base's top.
    path = [(0.0, 0.22, 0.0), (0.0, 0.22, 0.06), (0.0, 0.17, 0.2), (0.0, 0.125, 0.36), (0.0, RIB_Y, BASE_TOP)]
    rib = make(kit, bent(path, RIB_SIDED, RIB_MOULDED, caps=OPEN))
    boards = ceiling_boards(kit, [(0.1, 0.17, 0.19), (0.31, 0.105, 0.2), (0.5, 0.06, 0.18)], 'hold.wall.base',
                            missing=())
    shells = barnacles('hold.wall.base.shells', 5,
                       lambda a, b: (-0.1 + 0.2 * a, 0.2 + 0.05 * (1 - b), 0.05 + 0.3 * b), FRONT)
    shells += barnacles('hold.wall.base.board', 3, lambda a, b: (-0.7 + 1.4 * a, 0.19, 0.03 + 0.1 * b), FRONT)
    strands = weed('hold.wall.base.weed', [(-0.45, 0.21, 0.2), (0.42, 0.2, 0.22)],
                   length=(0.12, 0.22))
    return kit.join([rib, boards, make(kit, shells, 'bone'), make(kit, strands, 'rope', smooth=40.0)], 'wall.base')


def wall_shaft(kit):
    rib = make(kit, timber((0.0, RIB_Y, 0.0), (0.0, RIB_Y, 1.0), RIB_SIDED, RIB_MOULDED, up=FRONT, chamfer=0.0,
                           caps=OPEN, uv=rib_uv(BASE_TOP), seed='hold.wall.rib'))
    boards = ceiling_boards(kit, [(0.15, 0.0175, 0.24), (0.42, 0.0175, 0.24), (0.7, 0.0175, 0.22),
                                  (0.93, 0.0175, 0.13)], 'hold.wall.shaft', missing=(2,))
    return kit.join([rib, boards], 'wall.shaft')


def wall_cap(kit):
    under = CAP_TOP - BEAM_UNDER
    # The rib comes in again under the deck, and ends in the clamp.
    path = [(0.0, RIB_Y, 0.0)] + curve((0.0, RIB_Y, 0.06), (0.0, RIB_Y + 0.06, under), (0.0, 0.015, 0.0), steps=3)
    found = [make(kit, bent(path, RIB_SIDED, RIB_MOULDED, caps=OPEN))]
    # The clamp: a long timber inside the frames the beams' ends rest on, run on from cell to cell.
    found.append(make(kit, timber((-SPAN, 0.13, under - 0.09), (SPAN, 0.13, under - 0.09), 0.18, 0.18, up=FRONT,
                                  chamfer=0.015, seed='hold.wall.clamp')))
    # The hanging knee: its upright arm down the clamp's face, its arm out under the beam, grown in one piece.
    knee = [(0.0, 0.275, 0.22), (0.0, 0.275, under - 0.2), (0.0, 0.32, under - 0.09), (0.0, 0.48, under - 0.05)]
    found.append(make(kit, bent(knee, 0.17, 0.11, caps=(True, True))))
    found.append(make(kit, timber((0.0, 0.24, under - 0.06), (0.0, 0.6, under - 0.06), 0.17, 0.11, chamfer=0.01,
                                  caps=(False, True), seed='hold.wall.knee.arm')))
    # The lodging knee: flat beside the beam's end, one arm along the clamp, one along the beam.
    lodging = [(0.58, 0.27, under + 0.05), (0.24, 0.28, under + 0.05), (0.15, 0.37, under + 0.05),
               (0.15, 0.58, under + 0.05)]
    found.append(make(kit, bent(lodging, 0.14, 0.1, across=UP)))
    found += [make(kit, nail((0.0, 0.33, z), FRONT, 0.03, 0.01), 'iron') for z in (0.3, 0.48)]
    found += [make(kit, nail((x, 0.22, under - 0.09), FRONT, 0.03, 0.01), 'iron') for x in (-0.9, 0.4, 1.3)]
    rust = strap([(-0.09, 0.22, under - 0.15), (-0.09, 0.22, 0.25)], 0.03, 0.004, FRONT)
    found.append(make(kit, rust, 'ore'))
    boards = ceiling_boards(kit, [(0.12, 0.03, 0.2), (0.34, 0.04, 0.2)], 'hold.wall.cap', missing=(1,))
    return kit.join(found + boards, 'wall.cap')


def plank_layout(half=SPAN, seed='hold.deck'):
    """Where the deck's planks lie across the beam, (middle x, width) each: the same over every beam, so the planks
    run on from cell to cell."""
    draw = details.seeded(seed)
    found, at = [], -half
    while at < half - 0.05:
        width = min(draw.uniform(0.2, 0.26), half - at)
        found.append((at + width / 2, width))
        at += width + 0.012
    return found


def deck(kit, skip=(), y0=-SPAN, y1=SPAN):
    """The deck planks over the beams, along y from cell to cell, but those numbered in `skip`."""
    return [make(kit, board((middle, y0, DECK_UNDER + 0.0175), (middle, y1, DECK_UNDER + 0.0175), width - 0.004,
                            0.035, caps=OPEN, seed=f'hold.deck{number}'), 'ceiling')
            for number, (middle, width) in enumerate(plank_layout()) if number not in skip]


def beam(kit, seed, x0=-SPAN, x1=SPAN, check='bottom'):
    """The deck beam across the way, cambered a little, its ends in the side or the next cell's beam."""
    middle = DECK_UNDER - BEAM_UNDER / 2 - 0.02
    return make(kit, timber((x0, 0.0, middle), (x1, 0.0, middle), BEAM_HALF * 2, BEAM_UNDER - 0.05, chamfer=0.03,
                            facets=0.01, check=check, stations=3, wobble=0.008, caps=OPEN, seed=seed))


def carlings(kit, seed, sides=(-1, 1)):
    """The carlings fore and aft between this beam and the next, let into the beam's side."""
    found = []
    for side in sides:
        for way in (-1, 1):
            found.append(make(kit, timber((side * CARLING_X, way * BEAM_HALF, DECK_UNDER - 0.08),
                                          (side * CARLING_X, way * SPAN, DECK_UNDER - 0.08), 0.15, 0.16,
                                          chamfer=0.015, caps=OPEN, seed=f'{seed}{side}{way}')))
    return found


def ceiling_a(kit):
    found = [beam(kit, 'hold.ceiling.a'), deck(kit), carlings(kit, 'hold.ceiling.a.carling')]
    nails = [make(kit, nail((x, 0.0, DECK_UNDER - BEAM_UNDER + 0.03), (0, 0, -1), 0.03, 0.012), 'iron')
             for x in (-1.2, -0.4, 0.4, 1.2)]
    return kit.join(found + nails, 'ceiling.a')


def ceiling_b(kit):
    """The beam under a hatchway: its head ledges between the carlings, and a grating over the opening."""
    layout = plank_layout()
    open_ = [number for number, (middle, width) in enumerate(layout) if abs(middle) + width / 2 < CARLING_X - 0.06]
    found = [beam(kit, 'hold.ceiling.b'), carlings(kit, 'hold.ceiling.b.carling'),
             deck(kit, skip=open_, y0=-SPAN, y1=SPAN)]
    found += [make(kit, board((layout[number][0], -SPAN, DECK_UNDER + 0.0175),
                              (layout[number][0], BEAM_HALF + 0.02, DECK_UNDER + 0.0175), layout[number][1] - 0.004,
                              0.035, caps=(False, True), seed=f'hold.deck.b{number}'), 'ceiling') for number in open_]
    # The coaming: a head ledge across at the far end, the carlings the sides.
    found.append(make(kit, timber((-CARLING_X, 1.32, DECK_UNDER - 0.08), (CARLING_X, 1.32, DECK_UNDER - 0.08), 0.15,
                                  0.16, chamfer=0.015, caps=OPEN, seed='hold.ceiling.b.ledge')))
    grating = []
    for number in range(7):
        x = -0.6 + number * 0.2
        grating.append(timber((x, BEAM_HALF, DECK_UNDER + 0.0), (x, 1.25, DECK_UNDER + 0.0), 0.05, 0.05,
                              chamfer=0.0, caps=OPEN))
    for number in range(6):
        y = 0.24 + number * 0.19
        grating.append(timber((-CARLING_X + 0.075, y, DECK_UNDER - 0.012), (CARLING_X - 0.075, y,
                                                                            DECK_UNDER - 0.012), 0.045, 0.03,
                              chamfer=0.0, caps=OPEN))
    found.append(make(kit, sum(grating, [])))
    return kit.join(found, 'ceiling.b')


def ceiling_c(kit):
    """The beam split and sagging at its middle, deck planks broken through over it into the dark."""
    sag = -0.42
    middle = DECK_UNDER - BEAM_UNDER / 2 - 0.02
    found = []
    for side in (-1, 1):
        # The beam's sound end runs level out of the side; the split half bows down from it.
        found.append(make(kit, timber((side * SPAN, 0.0, middle), (side * 1.38, 0.0, middle), BEAM_HALF * 2,
                                      BEAM_UNDER - 0.05, chamfer=0.03, caps=(False, True), seed=f'hold.c.end{side}')))
        found.append(make(kit, timber((side * 1.5, 0.0, middle), (side * 0.05, 0.0, middle + sag), BEAM_HALF * 2,
                                      BEAM_UNDER - 0.05, chamfer=0.03, check='bottom', stations=3,
                                      caps=(False, True), snapped=(0.0, 0.14), seed=f'hold.ceiling.c.beam{side}')))
    layout = plank_layout()
    broken = [number for number, (x, width) in enumerate(layout) if abs(x) < 0.5]
    found.append(deck(kit, skip=broken))
    for number in broken:
        x, width = layout[number]
        if number % 2:
            found.append(make(kit, board((x, -SPAN, DECK_UNDER + 0.0175), (x, -0.5, DECK_UNDER + 0.0175),
                                         width - 0.004, 0.035, snapped=(0.0, 0.12), caps=OPEN,
                                         seed=f'hold.ceiling.c.stub{number}'), 'ceiling'))
            found.append(make(kit, board((x, 0.35, DECK_UNDER + 0.0175), (x, SPAN, DECK_UNDER + 0.0175),
                                         width - 0.004, 0.035, snapped=(0.12, 0.0), caps=OPEN,
                                         seed=f'hold.ceiling.c.end{number}'), 'ceiling'))
        else:
            # This one hangs down from its far end, broken, into the light.
            found.append(make(kit, board((x, 0.75, DECK_UNDER + 0.0175), (x + 0.03, -0.35, -0.68), width - 0.01,
                                         0.035, snapped=(0.0, 0.1), seed=f'hold.ceiling.c.hang{number}'), 'ceiling'))
            found.append(make(kit, board((x, 0.75, DECK_UNDER + 0.0175), (x, SPAN, DECK_UNDER + 0.0175),
                                         width - 0.004, 0.035, caps=OPEN, seed=f'hold.ceiling.c.rest{number}'),
                              'ceiling'))
            found.append(make(kit, board((x, -SPAN, DECK_UNDER + 0.0175), (x, -0.9, DECK_UNDER + 0.0175),
                                         width - 0.004, 0.035, snapped=(0.0, 0.1), caps=OPEN,
                                         seed=f'hold.ceiling.c.foot{number}'), 'ceiling'))
    found.append(carlings(kit, 'hold.ceiling.c.carling'))
    return kit.join(found, 'ceiling.c')


def mast(kit, z0, z1, lift):
    """The mast's round, eight-sided, its grain up it; its ends lie in the next piece and are left open."""
    return make(kit, timber((0.0, 0.0, z0), (0.0, 0.0, z1), PILLAR_HALF * 2, PILLAR_HALF * 2, up=FRONT,
                            chamfer=0.073, caps=OPEN, uv=rib_uv(lift), seed='hold.mast'))


def hoop(kit, z, width=0.05):
    return make(kit, timber((0.0, 0.0, z - width / 2), (0.0, 0.0, z + width / 2), PILLAR_HALF * 2 + 0.02,
                            PILLAR_HALF * 2 + 0.02, up=FRONT, chamfer=0.078), 'iron')


def pillar_base(kit):
    """The mast's step: a squared block of oak on the keelson, the mast's heel in it, wedged, barnacled."""
    step = make(kit, timber((-0.5, 0.0, 0.1), (0.5, 0.0, 0.1), 0.7, 0.2, chamfer=0.03, facets=0.01,
                            seed='hold.pillar.step'))
    keelson = make(kit, timber((0.0, -0.52, 0.06), (0.0, 0.52, 0.06), 0.5, 0.12, chamfer=0.02, caps=(True, True),
                               seed='hold.pillar.keelson'))
    found = [step, keelson, mast(kit, 0.2, 0.6, 0.0), hoop(kit, 0.3)]
    for number, (x, y, toward) in enumerate([(0.3, 0.0, (-1, 0, 0)), (-0.3, 0.0, (1, 0, 0)), (0.0, 0.3, (0, -1, 0)),
                                             (0.0, -0.3, (0, 1, 0))]):
        found.append(make(kit, wedge((x, y, 0.2), toward, UP, (0.12, 0.1, 0.03)), name=f'pillar.base.wedge{number}'))
    found.append(make(kit, barnacles('hold.pillar.shells', 14,
                                     lambda a, b: (-0.48 + 0.96 * a, -0.35 + 0.7 * b, 0.2), UP), 'bone'))
    found.append(make(kit, weed('hold.pillar.weed', [(0.25, -0.25, 0.42), (-0.2, 0.24, 0.5)], length=(0.15, 0.22),
                                out=(0, -1, 0)), 'rope', smooth=40.0))
    return kit.join(found, 'pillar.base')


def pillar_shaft(kit):
    return kit.join([mast(kit, 0.0, 1.0, 0.6)], 'pillar.shaft')


def pillar_capital(kit):
    """The mast through the partners: two heavy timbers either side, chocks between, wedges driven round it."""
    found = [mast(kit, 0.0, 0.7, 0.0), hoop(kit, 0.18), hoop(kit, 0.3)]
    for side in (-1, 1):
        found.append(make(kit, timber((-0.68, side * 0.36, 0.57), (0.68, side * 0.36, 0.57), 0.2, 0.26,
                                      chamfer=0.02, facets=0.008, seed=f'hold.pillar.partner{side}')))
        found.append(make(kit, timber((side * 0.36, -0.26, 0.6), (side * 0.36, 0.26, 0.6), 0.2, 0.2,
                                      chamfer=0.015, caps=OPEN, seed=f'hold.pillar.chock{side}')))
    for number in range(8):
        turn = math.tau * (number + 0.5) / 8
        out = (math.cos(turn), math.sin(turn), 0.0)
        at = (0.265 * out[0], 0.265 * out[1], 0.5)
        found.append(make(kit, wedge(at, (0, 0, -1), out, (0.16, 0.08, 0.025)), name=f'pillar.capital.wedge{number}'))
    found += [make(kit, nail((x, y * 0.47, 0.57), (0, y, 0), 0.03, 0.01), 'iron') for x in (-0.5, 0.5)
              for y in (-1, 1)]
    return kit.join(found, 'pillar.capital')
