"""The common kit's wreckage: pieces of a broken carvel-built hull (planks laid edge to edge on frames, a keel under
them), heeled and half sunk in sand, and what the sea threw up beside it: a mast, a crate, a barrel, planks and a gun.
Numbers are the module's frame: x east, y south, z up, metres; a hull's length runs along y, its front at -y.
"""
import math

import catalog
from details import seeded
from nature import sheet
from shapes import out_from, sweep, facing, flat, sub

STRAKES = 7
HEEL = 16.0


def _size(module):
    return catalog.MODULES[module]['size']


def _section(beam, depth, share):
    """A point (x, z) `share` (0 at the keel, 1 at the rail) round one side of the hull's section."""
    angle = share * math.pi / 2
    return beam * math.sin(angle), depth * (1 - math.cos(angle))


def strake(beam_at, depth, low, high, ys, side, thick=0.07):
    """One strake (a run of planking) from `low` to `high` up the section, along the stations `ys`, on `side` (±1),
    `thick` thick, a closed run with its ends capped."""
    sections, middles = [], []
    for y in ys:
        beam = beam_at(y)
        (xa, za), (xb, zb) = _section(beam, depth, low), _section(beam, depth, high)
        inner = max(beam - thick, 0.02) / max(beam, 0.02)
        ring = [(side * xa, y, za), (side * xb, y, zb), (side * xb * inner, y, zb), (side * xa * inner, y, za)]
        sections.append(ring)
        middles.append(tuple(sum(point[axis] for point in ring) / 4 for axis in range(3)))
    faces = sweep(sections, outward=out_from(middles))
    faces.append(facing(flat(sections[0]), sub(middles[0], middles[1])))
    faces.append(facing(flat(sections[-1]), sub(middles[-1], middles[-2])))
    return faces


def shell(kit, beam_at, y0, y1, depth, seed, frames=6, torn=0.3, stem=False, transom=False, stations=7,
          ribs=6, holes=0.0, weed=0):
    """The parts of a piece of hull from y0 to y1, upright, its keel along y at z 0, its half-breadth beam_at(y):
    strakes of plank on both sides (a share `torn` of them broken short and a share `holes` stove in partway, so the
    frames show; the lowest `weed` of them grown with weed), `frames` frames standing above them, each of `ribs`
    points, the keel, with `stem` a stem post rising at y0, with `transom` a flat stern at y0; choices seeded by
    `seed`."""
    draw = kit.seeded(seed)
    made = [kit.box(-0.13, y0 + 0.2, -0.3, 0.13, y1, 0.05, part='wood')]
    for side in (-1, 1):
        for number in range(STRAKES):
            low, high = number / STRAKES + 0.006, (number + 1) / STRAKES - 0.006
            start, end = y0, y1
            if draw.random() < torn and number > 1:
                if draw.random() < 0.5:
                    start = y0 + (y1 - y0) * draw.uniform(0.25, 0.6)
                else:
                    end = y1 - (y1 - y0) * draw.uniform(0.25, 0.6)
            runs = [(start, end)]
            if holes and number > 0 and draw.random() < holes:
                middle, gap = start + (end - start) * draw.uniform(0.3, 0.7), draw.uniform(0.8, 1.8)
                runs = [(start, middle - gap / 2), (middle + gap / 2, end)]
            part = 'moss' if number < weed else 'plank' if number % 2 else 'wood'
            for first, last in runs:
                if last - first > 0.3:
                    ys = [first + (last - first) * k / (stations - 1) for k in range(stations)]
                    made.append(kit.mesh(strake(beam_at, depth, low, high, ys, side), part, 'strake', None))
    for number in range(frames):
        at = y0 + 0.4 + (y1 - y0 - 0.6) * number / max(frames - 1, 1)
        beam = beam_at(at) - 0.08
        rise = 1.0 + (0.12 if number % 2 else 0.0) - (0.35 if draw.random() < 0.3 else 0.0)
        for side in (-1, 1):
            points = [(side * px, at, pz) for px, pz in (_section(beam, depth, share / (ribs - 1) * rise) for share in
                                                         range(ribs))]
            made.append(kit.tube(points, 0.07, sides=4, part='wood', smooth=None))
    if stem:
        made.append(kit.tube(kit.bent((0, y0 + 0.5, -0.2), (0, y0, depth * 1.1), (0, -0.5, 0), 4), 0.14, sides=5,
                             part='wood', smooth=None))
    if transom:
        made.append(kit.planks((-beam_at(y0), y0, depth * 0.15), (beam_at(y0), y0 + 0.1, depth * 1.05), along='x',
                               across='z', width=0.3, seed=f'{seed}.transom'))
    return made


def hull(kit, module, beam_at, y0, y1, depth, seed, frames=6, torn=0.3, stem=None, transom=False):
    """A piece of hull from y0 to y1 (shell's), heeled to port and sunk to its turn of the bilge in a bank of sand,
    then fitted to its size."""
    x, y, z = _size(module)
    made = shell(kit, beam_at, y0, y1, depth, seed, frames, torn, stem, transom)
    piece = kit.rotate(kit.join(made), -HEEL, 'y', (0, 0, 0))
    sand = kit.rock(0, 0, -0.8, (x, y * 0.86, 1.6), seed=f'{seed}.sand', detail=1, roughness=0.12, base=0.0,
                    part='sand', smooth=40.0)
    kit.fit(piece, (-x / 2 + 0.05, -y / 2, -0.8), (x / 2 - 0.3, y / 2, z))
    return kit.join([piece, sand])


def mast(kit, module):
    """A broken mast lying along y with its spar beside it, a torn sail over them and rope trailing off."""
    x, y, z = _size(module)
    made = [kit.tube([(0.1, -y / 2 + 0.2, 0.35), (0.05, y / 2 - 0.5, 0.4)], [0.32, 0.22], sides=7, part='wood')]
    made.append(kit.cone((0.1, -y / 2 + 0.25, 0.35), (0.25, -y / 2, 0.55), 0.18, 0.0, sides=4, part='wood',
                         smooth=None))
    made.append(kit.tube([(-0.38, -y / 2 + 2.5, 0.15), (-0.3, y / 2, 0.15)], 0.13, sides=6, part='wood'))
    made.append(kit.mesh(sail(-y / 2 + 1.0, 3.5, f'{module}.sail'), 'cloth', 'sail', None, closed=False))
    made.append(kit.tube(kit.sag_path((0.4, 1.0, 0.6), (0.5, y / 2 - 0.1, 0.05), -0.2, 8), 0.04, sides=4, part='rope'))
    made.append(kit.tube(kit.sag_path((-0.2, -3.0, 0.6), (-0.55, -1.0, 0.05), -0.1, 6), 0.04, sides=4, part='rope'))
    piece = kit.join(made)
    return kit.fit(piece, (-x / 2, -y / 2, -0.1), (x / 2, y / 2, z))


def sail(y0, y1, seed):
    """Torn canvas thrown over the fallen mast from y0 to y1: falling to the ground either side in folds, its
    hems ragged and lifted where it tore."""
    draw = seeded(seed)
    rows = []
    for step in range(15):
        at = y0 + (y1 - y0) * step / 14
        fold = 0.07 * math.sin(at * 2.3)
        row = []
        for k in range(9):
            across = -0.6 + 1.2 * k / 8
            height = 0.04 + 0.74 * math.cos(min(abs(across) / 0.62, 1.0) * math.pi / 2) ** 0.6 + fold
            if k in (0, 8):
                height += draw.uniform(0.0, 0.22)
            # The crest lies over the mast, which lies 0.1 east of the middle.
            row.append((across + 0.1, at, max(height, 0.02)))
        rows.append(row)
    return sheet(rows)


def crate(kit, module):
    """A crate of planks on a frame of battens, its lid stove in on one side."""
    x, y, z = _size(module)
    h = x / 2
    made = [kit.planks((-h, -h, 0), (h, -h + 0.05, z * 0.95), along='z', across='x', width=0.24, seed='crate.n'),
            kit.planks((-h, h - 0.05, 0), (h, h, z * 0.95), along='z', across='x', width=0.24, seed='crate.s'),
            kit.planks((-h, -h, 0), (-h + 0.05, h, z * 0.95), along='z', across='y', width=0.24, seed='crate.w'),
            kit.planks((h - 0.05, -h, 0), (h, h, z * 0.95), along='z', across='y', width=0.24, seed='crate.e'),
            kit.planks((-h, -h, z - 0.05), (h * 0.2, h, z), along='y', across='x', width=0.24, seed='crate.lid')]
    for sx in (-1, 1):
        made.append(kit.box(sx * h - 0.04, -h - 0.02, 0, sx * h + 0.04 - 0.08 * sx, -h + 0.06, z, part='wood'))
    lid = kit.planks((h * 0.2, -h, z - 0.05), (h, h, z), along='y', across='x', width=0.24, seed='crate.loose')
    made.append(kit.rotate(lid, 25, 'y', (h * 0.2, 0, z - 0.05)))
    return kit.fit(kit.join(made), (-h, -y / 2, 0), (h, y / 2, z))


def barrel(kit, module):
    """A barrel standing, its staves bellied and bound with three iron hoops."""
    x, y, z = _size(module)
    r = x / 2 - 0.03
    profile = [(0.0, 0.0), (r * 0.82, 0.0), (r, z * 0.5), (r * 0.82, z), (0.0, z - 0.04)]
    made = [kit.lathe(profile, sides=14, part='plank', smooth=None)]
    for height in (0.12, 0.5, 0.88):
        reach = r * (0.82 + 0.18 * math.sin(math.pi * height)) + 0.012
        made.append(kit.ring((0, 0, z * height), reach, 0.025, sides=14, tube_sides=4))
    return kit.join(made)


def heap(kit, module):
    """A heap of broken planks and a frame or two, thrown up criss-cross."""
    x, y, z = _size(module)
    draw = kit.seeded(module)
    made = []
    for number in range(9):
        length, turn = draw.uniform(1.4, 2.6), draw.uniform(-70, 70)
        level = 0.04 * number
        board = kit.box(-length / 2, -0.11, level, length / 2, 0.11, level + 0.05, part='plank' if number % 3 else
                        'wood')
        made.append(kit.rotate_z(kit.translate(board, draw.uniform(-0.5, 0.5), draw.uniform(-0.6, 0.6)), turn))
    made.append(kit.rotate(kit.box(-1.0, -0.08, 0.2, 1.0, 0.08, 0.3, part='wood'), 12, 'x'))
    return kit.fit(kit.join(made), (-x / 2, -y / 2, -0.05), (x / 2, y / 2, z))


def cannon(kit, module):
    """A fallen gun: its barrel along y, muzzle north, tipped off a broken carriage with one wheel."""
    x, y, z = _size(module)
    profile = [(0.0, 0.0), (0.2, 0.0), (0.24, 0.15), (0.2, 0.3), (0.17, 1.2), (0.14, 1.9), (0.17, 1.95),
               (0.06, 2.0)]
    gun = kit.lathe(profile, sides=10, part='iron', smooth=40.0)
    made = [kit.translate(kit.rotate(gun, 90 - 6, 'x'), 0, 0.85, 0.48)]
    made.append(kit.box(-0.32, 0.1, 0.0, -0.18, 1.3, 0.25, part='wood'))
    made.append(kit.rotate(kit.box(0.18, 0.2, 0.0, 0.32, 1.1, 0.25, part='wood'), 14, 'y', (0.25, 0, 0)))
    made.append(kit.cylinder((-0.4, 1.0, 0.18), (-0.3, 1.0, 0.18), 0.2, sides=10, part='wood'))
    return kit.fit(kit.join(made), (-x / 2, -y / 2, -0.1), (x / 2, y / 2, z))


def reef(kit, module):
    """A great three-master on a reef in waist-deep water, seen from far off: her back broken amidships into two
    halves lying at different angles, the bow half lifted and tipped on the rocks, the stern half heeled harder and
    carrying her high stern castle; deep sides with strakes stove in and torn away so her ribs show, weed on her
    lowest strakes, and her mainmast snapped off high, its yard hanging askew with a torn rag of sail and rope."""
    x, y, z = _size(module)
    half, depth, gap, castle = y / 2 - 0.6, 7.0, 1.1, 5.2

    def fore_beam(at):
        return 3.0 * min(1.0, max(0.06, (at + half) / 7.5)) ** 0.55

    def aft_beam(at):
        return 3.0 - 0.6 * max(0.0, (-at - 6.0) / (half - 6.0))

    fore = shell(kit, fore_beam, -half, -gap, depth, f'{module}.fore', frames=6, torn=0.35, stem=True, ribs=4,
                 holes=0.3, weed=2)
    # The stern half is built bow-first and turned about, so its transom and castle stand at its far end.
    aft = shell(kit, aft_beam, -half, -gap, depth, f'{module}.aft', frames=6, torn=0.25, transom=True, stations=5,
                ribs=4, holes=0.25, weed=2)
    front, top, inside = -half + castle, depth + 2.4, aft_beam(-half + castle) - 0.05
    for side in (-1, 1):
        aft.append(kit.planks((side * inside, -half, depth * 0.85), (side * (inside - 0.14), front, top), along='y',
                              across='z', width=0.4, seed=f'{module}.castle{side}'))
    aft.append(kit.planks((-inside, -half, depth * 0.85), (inside, -half + 0.14, top + 0.3), along='x', across='z',
                          width=0.4, seed=f'{module}.taffrail'))
    aft.append(kit.box(-inside, front - 0.14, depth * 0.85, inside, front, top, part='wood'))
    aft.append(kit.planks((-inside, -half, top - 0.1), (inside, front, top), along='y', across='x', width=0.4,
                          seed=f'{module}.quarterdeck'))
    for wx in (-1.2, 0.0, 1.2):
        aft.append(kit.box(wx - 0.25, -half - 0.04, depth + 0.6, wx + 0.25, -half + 0.02, depth + 1.3, part='iron'))
    for at in (-8.0, -4.5, -2.0):
        fore.append(kit.box(-fore_beam(at) + 0.1, at - 0.12, depth * 0.9, fore_beam(at) - 0.1, at + 0.12,
                            depth * 0.9 + 0.2, part='wood'))
    for at in (-4.5, -2.0):
        aft.append(kit.box(-aft_beam(at) + 0.1, at - 0.12, depth * 0.9, aft_beam(at) - 0.1, at + 0.12,
                           depth * 0.9 + 0.2, part='wood'))
    aft = kit.rotate_z(kit.join(aft), 180)
    step, stub = 2.8, 13.6
    mast = [kit.tube([(0, step, 0.0), (0, step, 8.0), (0, step, stub)], [0.42, 0.38, 0.35], sides=8, part='wood')]
    draw = kit.seeded(module)
    for splinter in range(5):
        angle = math.tau * splinter / 5
        foot = (0.22 * math.cos(angle), step + 0.22 * math.sin(angle), stub - 0.1)
        mast.append(kit.cone(foot, (foot[0] * 1.2, foot[1] + 0.04 * math.sin(angle), stub + draw.uniform(0.3, 1.0)),
                             0.13, 0.0, sides=3, part='wood', smooth=None))
    yard = [(0.5, step + 0.4, stub - 1.6), (1.4, step + 5.6, stub - 6.0)]
    mast.append(kit.tube(yard, [0.22, 0.15], sides=6, part='wood'))
    mast.append(kit.tube(kit.sag_path((0.3, step, stub - 0.4), yard[1], 0.3, 5), 0.06, sides=4, part='rope'))
    mast.append(kit.tube([yard[1], (1.5, step + 5.9, stub - 7.6), (1.7, step + 5.8, stub - 8.8)], 0.06, sides=4,
                         part='rope'))
    rows = []
    for k in range(6):
        share = k / 5
        hang = [yard[0][axis] + (yard[1][axis] - yard[0][axis]) * share for axis in range(3)]
        drop = draw.uniform(1.0, 2.6)
        rows.append([(hang[0] + 0.2 + 0.12 * j, hang[1], hang[2] - 0.25 - drop * j / 3) for j in range(4)])
    mast.append(kit.mesh(sheet([list(row) for row in zip(*rows)]), 'cloth', 'rag', None, closed=False))
    aft = kit.join([aft] + mast)
    # The two halves lie as they broke: the bow lifted on the reef and heeled less, the stern heeled hard.
    fore = kit.rotate(kit.rotate(kit.join(fore), -14, 'x', (0, -gap, 0)), -18, 'y')
    aft = kit.rotate(kit.rotate(aft, 10, 'x', (0, gap, 0)), -30, 'y')
    made = [kit.translate(kit.join([fore, aft]), 2.0, 0, -0.5)]
    for number, (rx, ry, sx, sy, sz) in enumerate(((2.6, -7.5, 3.4, 4.6, 1.8), (1.6, 0.0, 4.4, 3.4, 1.6),
                                                   (3.2, 6.0, 2.6, 3.6, 1.2), (0.0, 10.0, 3.0, 3.0, 1.0),
                                                   (-1.4, -4.0, 2.4, 2.8, 0.9))):
        made.append(kit.rock(rx, ry, -0.8, (sx, sy, sz), seed=f'{module}.rock{number}', detail=1, roughness=0.25,
                             base=0.1, part='rockAlt' if number % 2 else 'rock', smooth=None))
    return kit.fit(kit.join(made), (-x / 2, -y / 2, -0.8), (x / 2, y / 2, z))


def pieces(kit):
    """Every wreck piece of the common kit."""
    def bow_beam(at):
        return 2.0 * min(1.0, max(0.08, (at + 4.5) / 6.0)) ** 0.6

    return {
        'wreck.bow': hull(kit, 'common.wreck.bow', bow_beam, -4.5, 4.5, 3.6, 'bow', frames=6, stem=True),
        'wreck.stern': hull(kit, 'common.wreck.stern', lambda at: 2.0 - 0.25 * max(0.0, (-at - 1) / 3), -4.0, 4.0,
                            4.2, 'stern', frames=5, transom=True, torn=0.2),
        'wreck.ribs': hull(kit, 'common.wreck.ribs', lambda at: 2.1, -6.0, 6.0, 2.6, 'ribs', frames=8, torn=0.85),
        'wreck.mast': mast(kit, 'common.wreck.mast'),
        'wreck.crate': crate(kit, 'common.wreck.crate'),
        'wreck.barrel': barrel(kit, 'common.wreck.barrel'),
        'wreck.planks': heap(kit, 'common.wreck.planks'),
        'wreck.cannon': cannon(kit, 'common.wreck.cannon'),
        'wreck.reef': reef(kit, 'common.wreck.reef'),
    }
