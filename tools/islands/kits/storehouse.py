"""The common kit's storehouse of the Grey Tithe: its timber hall, the palisade and gate round it, the beacon tower, the
hoard, and the crates and barrels stacked about the yard. Numbers are the module's frame: x east, y south, z up,
metres; the front at -y.
"""
import math

import catalog
from nature import sheet


def _size(module):
    return catalog.MODULES[module]['size']


def _post(kit, x, y, z0, z1, half=0.15, part='wood'):
    return kit.box(x - half, y - half, z0, x + half, y + half, z1, part=part)


def _chevron(kit, x, y, z, width, part='snow'):
    """The Tithe's mark, a chevron pointing down, laid on a board facing north at y, its middle at (x, z)."""
    arm = width / 2
    made = []
    for side in (-1, 1):
        bar = kit.box(-arm * 0.62, y - 0.03, -0.06, arm * 0.62, y, 0.06, part=part)
        made.append(kit.translate(kit.rotate(bar, -side * 32, 'y'), x + side * arm * 0.5, 0, z))
    return made


def _brace(kit, start, end, half=0.07, part='wood'):
    """A square timber from `start` to `end`."""
    return kit.prism(start, end, half * 1.41, sides=4, turn=45, part=part, smooth=None)


def _strap(kit, x0, x1, y, z, part='iron'):
    """An iron strap across a leaf or shutter, facing north at y."""
    return kit.box(x0, y - 0.025, z - 0.04, x1, y, z + 0.04, part=part)


def _lantern(kit, x, y, low, hook):
    """A lantern hung from a chain at `hook` over (x, y), its foot at `low`: an iron cage round its glass, the
    glass an ember under 0.4 m wide, so the game lights it as a lantern."""
    made = [kit.cylinder((x, y, low + 0.5), (x, y, hook), 0.015, sides=4, part='iron'),
            kit.box(x - 0.12, y - 0.12, low, x + 0.12, y + 0.12, low + 0.04, part='iron'),
            kit.cone((x, y, low + 0.36), (x, y, low + 0.5), 0.17, 0.03, sides=4, part='iron', smooth=None),
            kit.box(x - 0.07, y - 0.07, low + 0.05, x + 0.07, y + 0.07, low + 0.35, part='ember')]
    for cx, cy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        made.append(kit.box(x + cx * 0.1 - 0.015, y + cy * 0.1 - 0.015, low + 0.04, x + cx * 0.1 + 0.015,
                            y + cy * 0.1 + 0.015, low + 0.37, part='iron'))
    return made


def hall(kit, module):
    """A heavy timber-framed hall on a stone plinth: posts at every solid, sills and plates, plank walls, braced
    corners, shuttered windows with iron hinges (two open in each side wall, their shutters swung out), gables under a
    pitched roof of shingle courses with its ridge along x and a skylight left in its back slope. In the middle of the
    front a doorway 3.2 m wide under a lintel, its two doors swung back against the wall inside, and over it the
    Tithe's board; within, the floor is planked and open, and two lanterns hang from the tie beams."""
    x, y, z = _size(module)
    contract = catalog.MODULES[module]
    wx, wy, floor, plate, door = 6.4, 4.4, 0.3, 4.6, 1.6
    made = [kit.bevelled_box(-x / 2 + 0.4, -4.75, -0.4, x / 2 - 0.4, 4.75, floor - 0.05, bevel=0.06, part='stone'),
            kit.bevelled_box(-x / 2 + 0.3, -4.85, -0.4, x / 2 - 0.3, 4.85, -0.05, bevel=0.04, part='stoneAlt'),
            kit.bevelled_box(-door - 0.2, -y / 2, -0.4, door + 0.2, -4.7, 0.1, bevel=0.04, part='stoneAlt'),
            kit.planks((-wx + 0.1, -wy + 0.1, floor - 0.05), (wx - 0.1, wy - 0.1, floor), along='x', across='y',
                       width=0.4, seed=f'{module}.floor')]
    posts = {(px, py) for px, py, _ in contract['solids']} | {(-door, -wy), (door, -wy)}
    for px, py in sorted(posts):
        made.append(_post(kit, px, py, -0.05, plate, 0.17))
    for side in (-1, 1):
        made.append(kit.box(-wx - 0.15, side * wy - 0.16, floor - 0.05, wx + 0.15, side * wy + 0.16, floor + 0.2,
                            part='wood'))
        made.append(kit.box(-wx - 0.2, side * wy - 0.18, plate, wx + 0.2, side * wy + 0.18, plate + 0.3, part='wood'))
        made.append(kit.box(side * wx - 0.16, -wy, floor - 0.05, side * wx + 0.16, wy, floor + 0.2, part='wood'))
        made.append(kit.box(side * wx - 0.18, -wy - 0.2, plate, side * wx + 0.18, wy + 0.2, plate + 0.3, part='wood'))
    boards = dict(width=0.34, split=0.03)
    made.append(kit.planks((-wx, wy - 0.06, floor + 0.2), (wx, wy + 0.06, plate), along='z', across='x',
                           seed=f'{module}.back', **boards))
    # Each side wall has two windows open in it, between its posts; elsewhere boards run from sill to plate.
    sill, head, openings = 1.9, 3.0, (-2.0, 1.2)
    edges = [-wy] + [edge for middle in openings for edge in (middle - 0.45, middle + 0.45)] + [wy]
    for side in (-1, 1):
        for number, (low, high) in enumerate(zip(edges, edges[1:])):
            heights = [(floor + 0.2, sill), (head, plate)] if number % 2 else [(floor + 0.2, plate)]
            for bottom, top in heights:
                made.append(kit.planks((side * wx - 0.06, low, bottom), (side * wx + 0.06, high, top), along='z',
                                       across='y', seed=f'{module}.side{side}.{number}.{bottom}', **boards))
                # A lining inside the boards, so no light shows through the joints between them.
                made.append(kit.box(side * (wx - 0.1), max(low, -wy + 0.1), bottom, side * (wx - 0.06),
                                    min(high, wy - 0.1), top, part='plank'))
        made.append(kit.planks((side * door, -wy - 0.06, floor + 0.2), (side * wx, -wy + 0.06, plate), along='z',
                               across='x', seed=f'{module}.front{side}', **boards))
        made.append(kit.box(side * door, -wy + 0.06, floor, side * (wx - 0.1), -wy + 0.1, plate, part='plank'))
    made.append(kit.box(-wx + 0.1, wy - 0.1, floor, wx - 0.1, wy - 0.06, plate, part='plank'))
    lintel = 3.5
    made.append(kit.box(-door - 0.35, -wy - 0.2, lintel, door + 0.35, -wy + 0.2, lintel + 0.32, part='wood'))
    made.append(kit.planks((-door, -wy - 0.06, lintel + 0.32), (door, -wy + 0.06, plate), along='x', across='z',
                           seed=f'{module}.over', **boards))
    # The doors stand swung right back against the front wall inside, so the whole way is clear.
    for side in (-1, 1):
        leaf = [kit.planks((0.0, -0.05, floor + 0.05), (door - 0.05, 0.05, lintel - 0.05), along='z', across='x',
                           width=0.4, seed=f'{module}.door{side}')]
        for height in (0.9, lintel - 0.6):
            leaf.append(kit.box(0.05, -0.09, height - 0.05, door - 0.3, -0.05, height + 0.05, part='iron'))
            leaf.append(kit.box(0.05, 0.05, height - 0.05, door - 0.3, 0.09, height + 0.05, part='iron'))
        leaf = kit.rotate_z(kit.join(leaf), 8 if side > 0 else 172)
        made.append(kit.translate(leaf, side * door, -wy + 0.25, 0))
    # Braces at every corner of the long walls, outside, in the bay beside the corner post.
    for sx in (-1, 1):
        for sy in (-1, 1):
            made.append(_brace(kit, (sx * wx, sy * (wy + 0.14), floor + 0.25),
                               (sx * (wx - 1.5), sy * (wy + 0.14), plate - 0.05)))
            made.append(_brace(kit, (sx * (wx + 0.14), sy * wy, floor + 0.25),
                               (sx * (wx + 0.14), sy * (wy - 1.5), plate - 0.05)))
    # Shutters closed over the windows: two on the back, one a side, one either side of the door.
    windows = [(-2.4, wy, 1), (2.4, wy, 1), (-4.0, -wy, -1), (4.0, -wy, -1)]
    for at, wall, face in windows:
        out = wall + face * 0.07
        made.append(kit.box(at - 0.55, out - 0.0, 2.0, at + 0.55, out + face * 0.06, 3.0, part='wood'))
        made.append(kit.box(at - 0.45, out + face * 0.06, 2.1, at + 0.45, out + face * 0.1, 2.9, part='plank'))
        for height in (2.3, 2.7):
            made.append(kit.box(at - 0.5, out + face * 0.1, height - 0.035, at + 0.2, out + face * 0.13,
                                height + 0.035, part='iron'))
    # The side windows: a sill and a head across each, and its two shutters swung out on their hinges.
    for side in (-1, 1):
        for middle in openings:
            for level in (sill - 0.1, head):
                made.append(kit.box(side * wx - 0.14, middle - 0.55, level, side * wx + 0.14, middle + 0.55,
                                    level + 0.1, part='wood'))
            for hand in (-1, 1):
                leaf = [kit.box(0.0, -0.025, sill + 0.02, 0.44, 0.025, head - 0.02, part='plank')]
                for height in (sill + 0.25, head - 0.25):
                    leaf.append(kit.box(0.0, -0.045, height - 0.03, 0.3, 0.045, height + 0.03, part='iron'))
                # Swung 110 degrees out from shut: pointing out from the wall, 20 degrees away from the window.
                turn = math.degrees(math.atan2(hand * math.sin(math.radians(20)), side * math.cos(math.radians(20))))
                leaf = kit.rotate_z(kit.join(leaf), turn)
                made.append(kit.translate(leaf, side * (wx + 0.08), middle + hand * 0.45, 0.0))
    # Gables, the roof's courses of shingle laid from the eaves up, and the ridge.
    eave, ridge = y / 2, z - 0.25
    for side in (-1, 1):
        made.append(kit.extrude_outline([(-wy, plate + 0.3), (wy, plate + 0.3), (0.0, ridge - 0.05)],
                                        side * wx - 0.07, side * wx + 0.07, 'yz', part='plank', smooth=None))
        made.append(kit.box(side * (wx + 0.08), -0.35, 5.6, side * (wx + 0.14), 0.35, 6.3, part='wood'))
    slope = math.atan2(ridge - plate, eave)
    courses = 7
    run = math.hypot(eave, ridge - plate) / courses
    for side in (-1, 1):
        for number in range(courses):
            low = eave - number * run * math.cos(slope)
            part = 'wood' if number % 2 else 'plank'
            # Over the back half the middle of three courses is left out: a skylight the day falls in through.
            spans = [(-x / 2, -1.3), (1.3, x / 2)] if side > 0 and 2 <= number <= 4 else [(-x / 2, x / 2)]
            for west, east in spans:
                course = kit.box(west, 0.0, -0.05, east, run + 0.25, 0.1, part=part)
                course = kit.rotate(course, math.degrees(slope), 'x')
                course = kit.translate(course, 0, -low, plate + number * run * math.sin(slope) + 0.04 * (number % 2))
                if side > 0:
                    course = kit.scale(course, 1, -1, 1)
                made.append(course)
    made.append(kit.box(-x / 2, -0.22, ridge - 0.05, x / 2, 0.22, z, part='wood'))
    # Tie beams across from the front plate to the back, and a lantern hung from the middle one over the hoard's
    # place and another inside the door.
    for at in (-3.2, 0.0, 3.2):
        made.append(kit.box(at - 0.14, -wy, plate, at + 0.14, wy, plate + 0.28, part='wood'))
    for ly in (2.4, -2.8):
        made += _lantern(kit, 0.0, ly, 3.3, plate)
    # The Tithe's board over the door: grey, the white chevron on it.
    board = -wy - 0.2
    made.append(kit.box(-1.3, board - 0.06, 3.95, 1.3, board, 4.5, part='stone'))
    made += _chevron(kit, 0.0, board - 0.06, 4.22, 1.3)
    return kit.fit(kit.join(made), (-x / 2, -y / 2, -0.4), (x / 2, y / 2, z))


def wall(kit, module):
    """A run of tall sharpened palisade logs along x on a bank of earth, bound to two heavy rails behind, so walls laid
    end to end run on unbroken."""
    x, y, z = _size(module)
    made = [kit.extrude_outline([(-y / 2, -0.4), (y / 2, -0.4), (y / 2 - 0.2, 0.25), (-y / 2 + 0.25, 0.3)],
                                -x / 2, x / 2, 'yz', part='earth', smooth=None)]
    count = 17
    draw = kit.seeded(module)
    step = x / count
    for number in range(count):
        at = -x / 2 + step * (number + 0.5)
        top = z - 0.75 - draw.uniform(0, 0.3)
        lean = draw.uniform(-0.04, 0.04) if 0 < number < count - 1 else 0.0
        made.append(kit.prism((at, 0, -0.6), (at + lean, 0, top), step / 2 + 0.01, sides=7, turn=draw.uniform(0, 50),
                              part='bark'))
        made.append(kit.cone((at + lean, 0, top), (at + lean, 0, top + 0.7), step / 2 + 0.01, 0.0, sides=7,
                             part='wood', smooth=None))
    for height in (0.9, 2.5):
        made.append(kit.box(-x / 2, 0.21, height, x / 2, 0.45, height + 0.26, part='wood'))
    for at in (-x / 4, x / 4):
        made.append(_brace(kit, (at, 0.33, 2.6), (at, y / 2 - 0.1, 0.0), 0.09))
        made.append(kit.box(at - 0.06, 0.45, 0.75, at + 0.06, 0.49, 2.95, part='iron'))
    return kit.join(made)


def gate(kit, module):
    """A gateway: two heavy posts on footings of piled stone, a lintel across them with the Tithe's grey board hung
    under it, and the two gates folded back behind the posts, banded in iron, so the way between is clear."""
    x, y, z = _size(module)
    made = []
    for side in (-1, 1):
        px = side * 3.0
        made.append(kit.cylinder((px, 0, -0.6), (px, 0, z - 0.45), 0.34, sides=8, part='wood'))
        made.append(kit.cone((px, 0, z - 0.45), (px, 0, z), 0.34, 0.08, sides=8, part='wood', smooth=None))
        for height in (0.6, 3.0, 4.4):
            made.append(kit.ring((px, 0, height), 0.35, 0.03, sides=8, tube_sides=4))
        for number, (sx, sy, size) in enumerate(((0.0, -0.6, 0.6), (0.05, 0.62, 0.62), (-side * 0.45, -0.2, 0.5),
                                                 (-side * 0.4, 0.3, 0.45))):
            made.append(kit.rock(px + sx, sy, -0.3, (size, size * 0.9, size * 0.8), seed=f'{module}.{side}.{number}',
                                 detail=0, roughness=0.2, base=0.15, part='stone' if number % 2 else 'stoneAlt',
                                 smooth=None))
        # Each gate is three leaves folded back on its hinges behind the post, as a carriage gate folds.
        hinge, depth, fold = side * 2.62, 0.82, 0.16
        for leaf in range(3):
            xa = hinge - side * fold * leaf
            ya, yb = (0.12, 0.12 + depth) if leaf % 2 == 0 else (0.12 + depth, 0.12)
            xb = xa - side * fold
            panel = kit.planks((0.0, -0.04, 0.15), (math.hypot(depth, fold), 0.04, 3.7), along='z', across='x',
                               width=0.27, seed=f'{module}.leaf{side}{leaf}')
            for height in (0.7, 3.1):
                panel = kit.join([panel, kit.box(0.0, -0.065, height - 0.06, math.hypot(depth, fold), 0.065,
                                                 height + 0.06, part='iron')])
            made.append(kit.translate(kit.rotate_z(panel, math.degrees(math.atan2(yb - ya, xb - xa))), xa, ya, 0))
    made.append(kit.box(-x / 2, -0.3, 4.45, x / 2, 0.3, 4.95, part='wood'))
    made.append(kit.box(-x / 2 + 0.2, -0.24, 4.95, x / 2 - 0.2, 0.24, 5.12, part='plank'))
    for rx in (-0.75, 0.75):
        made.append(kit.tube([(rx, -0.25, 4.45), (rx, -0.36, 4.12)], 0.025, sides=4, part='rope'))
    made.append(kit.box(-1.0, -0.42, 3.4, 1.0, -0.34, 4.15, part='stone'))
    made += _chevron(kit, 0.0, -0.42, 3.78, 1.0)
    return kit.join(made)


def tower(kit, module):
    """The beacon tower: four timber legs splayed on a stone footing, girts and cross-braces in each bay, a ladder up
    its front, a planked platform with a rail, and on it an iron fire basket, logs on its glowing coals."""
    x, y, z = _size(module)
    deck = 10.3
    foot, head = 1.72, 1.15
    made = [kit.bevelled_box(-1.6, -1.6, -0.4, 1.6, 1.6, 0.15, bevel=0.05, part='stone')]
    corners = ((1, 1), (1, -1), (-1, -1), (-1, 1))

    def leg_at(sx, sy, height):
        reach = foot + (head - foot) * height / deck
        return sx * reach, sy * reach, height

    for sx, sy in corners:
        made.append(kit.rock(sx * foot, sy * foot, -0.3, (0.5, 0.5, 0.55), seed=f'{module}.{sx}{sy}', detail=0,
                             roughness=0.15, base=0.2, part='stoneAlt', smooth=None))
        made.append(kit.prism(leg_at(sx, sy, 0.0), leg_at(sx, sy, deck + 0.05), 0.2, sides=4, turn=45, part='wood',
                              smooth=None))
    levels = (0.5, 3.8, 7.0, deck - 0.2)
    for (ax, ay), (bx, by) in zip(corners, corners[1:] + corners[:1]):
        for level in levels:
            made.append(_brace(kit, leg_at(ax, ay, level), leg_at(bx, by, level), 0.08))
        for low, high in zip(levels, levels[1:]):
            made.append(_brace(kit, leg_at(ax, ay, low), leg_at(bx, by, high), 0.06))
            made.append(_brace(kit, leg_at(bx, by, low), leg_at(ax, ay, high), 0.06))
    # The ladder up the front, leaning with the legs.
    for rail in (-0.3, 0.3):
        made.append(kit.cylinder((rail, -foot - 0.22, 0.0), (rail, -1.56, deck + 0.9), 0.045, sides=5,
                                 part='wood'))
    for rung in range(1, 30):
        height = rung * 0.35
        at = -foot - 0.22 + (foot + 0.22 - 1.56) * height / (deck + 0.9)
        made.append(kit.box(-0.3, at - 0.03, height - 0.03, 0.3, at + 0.03, height + 0.03, part='wood'))
    made.append(kit.planks((-1.5, -1.5, deck), (1.5, 1.5, deck + 0.12), along='x', across='y', width=0.3,
                           seed=f'{module}.deck'))
    for sx, sy in corners:
        made.append(_post(kit, sx * 1.42, sy * 1.42, deck + 0.12, deck + 1.1, 0.06))
    for (ax, ay), (bx, by) in zip(corners, corners[1:] + corners[:1]):
        for height in (deck + 0.55, deck + 1.1):
            made.append(_brace(kit, (ax * 1.42, ay * 1.42, height), (bx * 1.42, by * 1.42, height), 0.04))
    # The fire basket: an iron stand, a pan, bars flaring to a ring at the top, the coals in it and logs on them.
    base, top = deck + 1.2, z - 0.05
    for turn in range(3):
        angle = math.tau * turn / 3
        made.append(kit.cylinder((0.6 * math.cos(angle), 0.6 * math.sin(angle), deck + 0.12),
                                 (0.25 * math.cos(angle), 0.25 * math.sin(angle), base), 0.04, sides=4, part='iron'))
    made.append(kit.cylinder((0, 0, base - 0.06), (0, 0, base + 0.05), 0.42, sides=10, part='iron'))
    made.append(kit.ring((0, 0, base + 0.05), 0.44, 0.035, sides=10, tube_sides=4))
    made.append(kit.ring((0, 0, top - 0.03), 0.78, 0.04, sides=12, tube_sides=4))
    made.append(kit.ring((0, 0, (base + top) / 2), 0.62, 0.03, sides=12, tube_sides=4))
    for bar in range(10):
        angle = math.tau * bar / 10
        made.append(kit.cylinder((0.44 * math.cos(angle), 0.44 * math.sin(angle), base),
                                 (0.8 * math.cos(angle), 0.8 * math.sin(angle), top), 0.03, sides=4, part='iron'))
    made.append(kit.rock(0, 0, base + 0.05, (0.95, 0.95, 0.45), seed=f'{module}.coals', detail=1, roughness=0.25,
                         base=0.0, part='ember'))
    for log in range(5):
        angle = math.tau * log / 5 + 0.3
        made.append(kit.tube([(0.5 * math.cos(angle), 0.5 * math.sin(angle), base + 0.3),
                              (0.08 * math.cos(angle + 0.6), 0.08 * math.sin(angle + 0.6), top - 0.2)],
                             [0.08, 0.05], sides=5, part='bark'))
    return kit.join(made)


def _sack(kit, seed, size):
    """A burlap sack standing on the origin, `size` (x, y, z) metres, gathered and tied at its neck."""
    sx, sy, sz = size
    body = kit.rock(0, 0, 0.0, (sx, sy, sz), seed=seed, detail=1, roughness=0.12, base=0.05, part='rope', smooth=50.0)
    neck = kit.cone((0, 0, sz - 0.04), (0, 0, sz + 0.12), sx * 0.2, sx * 0.3, sides=6, part='rope', smooth=None)
    tie = kit.ring((0, 0, sz + 0.01), sx * 0.21, 0.02, sides=6, tube_sides=3, part='plank')
    return kit.join([body, neck, tie])


def _coin(kit, x, y, z=0.0, tilt=0.0, turn=0.0, thick=0.012):
    """A coin (or with `thick` a stack of them) lying on z, tipped by `tilt` degrees and turned by `turn`."""
    coin = kit.cylinder((0, 0, 0), (0, 0, thick), 0.035, sides=6, part='gold', smooth=None)
    return kit.translate(kit.rotate_z(kit.rotate(coin, tilt, 'x'), turn), x, y, z)


def hoard(kit, module):
    """The hoard: an iron-bound chest, its lid thrown up, heaped with loose coin that spills down its front onto the
    floor, a goblet and a necklace on top; a small strongbox locked shut beside it, three burlap sacks tied at the
    neck leaning on them, and coins scattered and stacked in front."""
    x, y, z = _size(module)
    cx, cy, hx, hy, body = -0.12, 0.14, 0.42, 0.26, 0.5
    made = [kit.box(cx - hx, cy - hy, 0.0, cx + hx, cy + hy, body, part='plank')]
    for band in (cx - hx + 0.1, cx + hx - 0.1):
        made.append(kit.box(band - 0.035, cy - hy - 0.02, 0.0, band + 0.035, cy + hy + 0.02, body + 0.01,
                            part='iron'))
    made.append(kit.box(cx - hx - 0.02, cy - hy - 0.02, body - 0.06, cx + hx + 0.02, cy + hy + 0.02, body,
                        part='iron'))
    # The lid, made shut and swung up about its hinge on the back edge, a little past upright.
    lid = [kit.box(cx - hx, cy - hy, body, cx + hx, cy + hy, body + 0.07, part='plank')]
    for band in (cx - hx + 0.1, cx + hx - 0.1):
        lid.append(kit.box(band - 0.035, cy - hy - 0.02, body - 0.01, band + 0.035, cy + hy + 0.02, body + 0.09,
                           part='iron'))
    made.append(kit.rotate(kit.join(lid), -100, 'x', (0, cy + hy, body)))
    # The gold: loose coin laid over low heaps, in the chest's mouth, down its front and pooled on the floor; some
    # coins lie flat, some tip or stand on edge, and a few stacks stand on the floor.
    draw = kit.seeded(f'{module}.coin')
    front = cy - hy
    made.append(kit.rock(cx, cy, body - 0.1, (0.78, 0.44, 0.16), seed=f'{module}.heap', detail=1, roughness=0.12,
                         base=0.1, part='gold', smooth=None))

    def tip():
        # Most coins lie near flat; one in five stands up on its edge.
        return draw.uniform(60, 85) if draw.random() < 0.2 else draw.uniform(-30, 30)

    # Coins laid on the heap's dome, each set on its surface so none sinks in or floats.
    for _ in range(36):
        u, v = draw.uniform(-1, 1), draw.uniform(-1, 1)
        if u * u + v * v > 0.85:
            u, v = u * 0.6, v * 0.6
        made.append(_coin(kit, cx + 0.37 * u, cy + 0.2 * v, body - 0.1 + 0.15 * math.sqrt(1 - u * u - v * v),
                          tip(), draw.uniform(0, 360)))
    # The spill: a run of thin heaps down the chest's front, each overlapping the one above, coins on each.
    for step in range(5):
        share = step / 4
        low, across = (body - 0.16) * (1 - share) - 0.02, front - 0.05 - 0.26 * share
        made.append(kit.rock(cx + draw.uniform(-0.04, 0.04), across, low, (0.42 - 0.03 * step, 0.17, 0.12),
                             seed=f'{module}.spill{step}', detail=0, roughness=0.3, base=0.1, part='gold',
                             smooth=None))
        for _ in range(4):
            made.append(_coin(kit, cx + draw.uniform(-0.16, 0.16), across + draw.uniform(-0.05, 0.05), low + 0.1,
                              -35 + draw.uniform(-30, 30), draw.uniform(-40, 40)))
    for px, py in ((-0.5, -0.4), (-0.32, -0.46), (0.12, -0.45), (0.26, -0.38), (0.36, -0.46), (-0.18, -0.47),
                   (0.05, -0.36), (-0.42, -0.3)):
        made.append(_coin(kit, px, py, 0.0, draw.uniform(-8, 8), draw.uniform(0, 360)))
    for px, py, count in ((-0.6, -0.3, 5), (0.3, -0.25, 7), (0.45, -0.42, 3)):
        made.append(_coin(kit, px, py, 0.0, 0.0, 0.0, 0.012 * count))
        made.append(_coin(kit, px + 0.012, py - 0.008, 0.012 * count, 4.0, 15.0))
    # On top of the heap a goblet, and a necklace thrown over it.
    made.append(kit.cylinder((cx + 0.2, cy + 0.04, body + 0.05), (cx + 0.2, cy + 0.04, body + 0.07), 0.05, sides=6,
                             part='iron', smooth=None))
    made.append(kit.cylinder((cx + 0.2, cy + 0.04, body + 0.07), (cx + 0.2, cy + 0.04, body + 0.15), 0.015, sides=4,
                             part='iron', smooth=None))
    made.append(kit.cone((cx + 0.2, cy + 0.04, body + 0.15), (cx + 0.2, cy + 0.04, body + 0.27), 0.03, 0.06, sides=6,
                         part='iron', smooth=None))
    necklace = kit.ring((0, 0, 0), 0.09, 0.009, sides=12, tube_sides=3, part='gold')
    made.append(kit.translate(kit.rotate(necklace, 25, 'x'), cx - 0.15, cy - 0.04, body + 0.1))
    box = [kit.box(0.4, 0.06, 0.0, 0.76, 0.34, 0.26, part='plank')]
    for band in (0.47, 0.69):
        box.append(kit.box(band - 0.025, 0.05, 0.0, band + 0.025, 0.35, 0.27, part='iron'))
    box.append(kit.box(0.54, 0.02, 0.1, 0.62, 0.06, 0.2, part='iron'))
    made.append(kit.rotate_z(kit.join(box), -8, (0.58, 0.2)))
    for number, (sx, sy, lean, size) in enumerate(((-0.68, -0.05, 14, (0.24, 0.22, 0.42)),
                                                   (0.48, -0.3, -12, (0.26, 0.24, 0.4)),
                                                   (0.64, 0.38, -8, (0.2, 0.18, 0.32)))):
        sack = kit.rotate(_sack(kit, f'{module}.sack{number}', size), lean, 'y')
        made.append(kit.translate(kit.rotate(sack, -8, 'x'), sx, sy, 0.0))
    return kit.fit(kit.join(made), (-x / 2, -y / 2, 0.0), (x / 2, y / 2, z - 0.02))


def _crate(kit, size, seed, stripe=False):
    """A crate of `size` metres a side on the ground at the origin: plank sides in a frame of battens, a grey stripe
    stencilled round it if `stripe`."""
    h, made = size / 2, []
    made.append(kit.box(-h + 0.03, -h + 0.03, 0.0, h - 0.03, h - 0.03, size - 0.02, part='plank'))
    t = 0.07
    for sx in (-1, 1):
        for sy in (-1, 1):
            made.append(kit.box(sx * h - t * (sx > 0), sy * h - t * (sy > 0), 0.0, sx * h + t * (sx < 0),
                                sy * h + t * (sy < 0), size, part='wood'))
    for level in (0.0, size - t):
        for sy in (-1, 1):
            made.append(kit.box(-h, sy * h - t * (sy > 0), level, h, sy * h + t * (sy < 0), level + t, part='wood'))
        for sx in (-1, 1):
            made.append(kit.box(sx * h - t * (sx > 0), -h, level, sx * h + t * (sx < 0), h, level + t, part='wood'))
    made.append(_brace(kit, (-h + t, -h - 0.01, t), (h - t, -h - 0.01, size - t), 0.035))
    if stripe:
        made.append(kit.box(-h + 0.005, -h + 0.005, size * 0.42, h - 0.005, h - 0.005, size * 0.58, part='stone'))
    return kit.join(made, seed)


def crates(kit, module):
    """Six tithe crates stacked four, then two, then one small, a rope bound round the lowest four; some stencilled
    with the Tithe's grey stripe."""
    x, y, z = _size(module)
    made = []
    for number, (cx, cy, turn) in enumerate(((-0.6, -0.6, 3), (0.6, -0.6, -2), (-0.6, 0.6, -4), (0.6, 0.6, 2))):
        crate = _crate(kit, 1.12, f'{module}.{number}', stripe=number in (0, 3))
        made.append(kit.translate(kit.rotate_z(crate, turn), cx, cy, 0.0))
    for number, (cx, cy, turn) in enumerate(((-0.55, -0.1, 12), (0.6, 0.35, -6))):
        crate = _crate(kit, 0.95, f'{module}.up{number}', stripe=number == 0)
        made.append(kit.translate(kit.rotate_z(crate, turn), cx, cy, 1.12))
    small = _crate(kit, 0.42, f'{module}.small')
    made.append(kit.translate(kit.rotate_z(small, 25), -0.55, -0.1, 2.07))
    loop = [(-1.17, -1.17), (1.17, -1.17), (1.17, 1.17), (-1.17, 1.17), (-1.17, -1.17)]
    made.append(kit.tube([(px, py, 0.75) for px, py in loop], 0.03, sides=4, part='rope', smooth=None))
    return kit.fit(kit.join(made), (-x / 2, -y / 2, 0.0), (x / 2, y / 2, z))


def _barrel(kit, radius, height):
    """A barrel standing on the origin: bellied staves and three iron hoops."""
    profile = [(0.0, 0.0), (radius * 0.84, 0.0), (radius, height * 0.5), (radius * 0.84, height), (0.0, height)]
    made = [kit.lathe(profile, sides=12, part='wood', smooth=None)]
    for share in (0.1, 0.5, 0.9):
        reach = radius * (0.84 + 0.16 * math.sin(math.pi * share)) + 0.012
        made.append(kit.ring((0, 0, height * share), reach, 0.025, sides=12, tube_sides=4))
    return kit.join(made)


def _mean(grid, j, k):
    """The mean of a grid's point and its neighbours."""
    near = [grid[jj][kk] for jj in range(max(j - 1, 0), min(j + 2, len(grid)))
            for kk in range(max(k - 1, 0), min(k + 2, len(grid[0])))]
    return sum(near) / len(near)


def barrels(kit, module):
    """Four barrels standing, a fifth laid across the back two, and a tarp thrown over the back half of them."""
    x, y, z = _size(module)
    r, tall = 0.42, 1.0
    standing = ((-0.6, -0.55), (0.58, -0.62), (-0.62, 0.62), (0.62, 0.6))
    made = [kit.translate(_barrel(kit, r, tall), sx, sy, 0.0) for sx, sy in standing]
    lying = kit.rotate(_barrel(kit, 0.38, 1.1), 90, 'y')
    made.append(kit.translate(lying, -0.55, 0.62, tall + 0.38))
    cover = [((sx, sy), r, tall) for sx, sy in standing[2:]]

    def drape(px, py):
        # The tarp lies on what is under it and falls off at a slope round it.
        height = 0.0
        # The lying barrel is taken a little fatter than it is, so its hoops stay under the cloth on its flanks.
        if abs(py - 0.62) <= 0.46 and -0.66 <= px <= 0.66:
            height = tall + 0.38 + math.sqrt(max(0.46 ** 2 - (py - 0.62) ** 2, 0.0))
        for (sx, sy), reach, top in cover:
            beyond = max(math.hypot(px - sx, py - sy) - reach, 0.0)
            height = max(height, top - 1.6 * beyond)
        return max(height, 0.03) + 0.09

    across, along = 17, 12
    heights = [[drape(-1.18 + 2.3 * k / (across - 1), -0.1 + 1.3 * step / (along - 1)) for k in range(across)]
               for step in range(along)]
    # Softened by averaging each point with its neighbours, but never let below what it lies on, so it drapes
    # smoothly and nothing pokes through.
    for _ in range(3):
        heights = [[max(heights[j][k], _mean(heights, j, k)) for k in range(across)] for j in range(along)]
    rows = [[(-1.18 + 2.3 * k / (across - 1), -0.1 + 1.3 * j / (along - 1), heights[j][k]) for k in range(across)]
            for j in range(along)]
    made.append(kit.mesh(sheet(rows), 'cloth', 'tarp', 50.0, closed=False))
    return kit.fit(kit.join(made), (-x / 2, -y / 2, 0.0), (x / 2, y / 2, z))


def pieces(kit):
    """Every piece of the Grey Tithe's storehouse in the common kit."""
    return {'storehouse.hall': hall(kit, 'common.storehouse.hall'),
            'storehouse.wall': wall(kit, 'common.storehouse.wall'),
            'storehouse.gate': gate(kit, 'common.storehouse.gate'),
            'storehouse.tower': tower(kit, 'common.storehouse.tower'),
            'storehouse.hoard': hoard(kit, 'common.storehouse.hoard'),
            'storehouse.crates': crates(kit, 'common.storehouse.crates'),
            'storehouse.barrels': barrels(kit, 'common.storehouse.barrels')}
