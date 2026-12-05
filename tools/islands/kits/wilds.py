"""The wilds kit: the pieces Explore's forest stands by hand. A ruined village after The Witcher 3's: stone and timber
houses, roofs half fallen in, a well and a chapel, the forest taking it back. A cave after Skyrim's: rock tunnels
opening into a big chamber, roots through the roof, a shaft of daylight. Numbers are the module's frame: x east,
y south, z up, metres; the front at -y.
"""
import math
import random

from mathutils import Vector
from mathutils.bvhtree import BVHTree

import catalog
import details
import shapes

# A wall's stones: how long and how high, metres (a range).
BLOCK = (0.55, 1.0)
COURSE = (0.3, 0.45)
# A roof's pitch, radians, and its boards' and rafters' thickness, metres.
PITCH = math.radians(38.0)
BOARD_M = 0.06
RAFTER = (0.12, 0.16)
# A chapel's stones, larger and squarer: dressed, not rubble.
BIG = {'block': (0.8, 1.4), 'course': (0.42, 0.58)}
# How far an arch's stones stand proud of its wall's faces, and a spandrel's slab sits back from them, metres.
PROUD_M = 0.03
# How far a piece's mesh may stray past its size, metres: the envelope's own tolerance.
OVER_M = 0.02


def _size(module):
    return catalog.MODULES[module]['size']


def _kept(item, module, floor):
    """A piece as built, neither moved nor stretched, so the numbers it was built by are its module's and its solids
    (kits.json) and its joints with the pieces beside it stand where they were written. Refuses one that strays past
    its size."""
    x, y, z = _size(module)
    points = [(vertex.co.x, -vertex.co.y, vertex.co.z) for vertex in item.data.vertices]
    for axis, (low, high) in enumerate(((-x / 2, x / 2), (-y / 2, y / 2), (floor, z))):
        least, most = min(point[axis] for point in points), max(point[axis] for point in points)
        if least < low - OVER_M or most > high + OVER_M:
            raise ValueError(f'{module} runs {least:.2f}..{most:.2f} along {"xyz"[axis]}, past its size '
                             f'{low:g}..{high:g}')
    return item


def _caster(item):
    """How high an object's faces first stand over or under a point of the module's frame, straight up (`up`) or
    down from it; None where none do."""
    data = item.data
    tree = BVHTree.FromPolygons([vertex.co for vertex in data.vertices],
                                [tuple(polygon.vertices) for polygon in data.polygons])

    def height(x, y, z, up):
        hit = tree.ray_cast(Vector((x, -y, z)), Vector((0.0, 0.0, 1.0 if up else -1.0)), 100.0)[0]
        return None if hit is None else hit.z
    return height


def _wall(kit, runs, thick, seed, low=-0.6, alt=0.25, block=BLOCK, course=COURSE):
    """A stone wall along x, `thick` deep about y = 0, its face at -y: each run `(x0, x1, top)`, a gap where a run's
    top is None, a run's stones fixed by its own seed. Tops step down where a wall is broken."""
    made = []
    for number, (x0, x1, top) in enumerate(runs):
        if top is None or top <= low:
            continue
        made.append(kit.stones(x0, x1, low, top, thick / 2, -thick / 2, block=block, course=course, bevel=0.0,
                               alt=alt, seed=f'{seed}.{number}'))
    return kit.join(made)


def _gable(kit, half, eave, ridge, thick, seed, broken=0.0, block=BLOCK, course=COURSE):
    """A stone gable along x between ±`half`, from `eave` to `ridge`, in courses each as wide as the slope at its top,
    so its edge steps; with `broken`, that many metres of its peak fallen."""
    made, z, number = [], eave, 0
    draw = kit.seeded(seed)
    while z < ridge - broken - 0.2:
        rise = draw.uniform(*course)
        width = half * (ridge - (z + rise)) / (ridge - eave)
        if width < 0.3:
            break
        made.append(kit.stones(-width, width, z, z + rise, thick / 2, -thick / 2, block=block, course=(rise, rise),
                               bevel=0.0, alt=0.25, seed=f'{seed}.{number}'))
        z, number = z + rise, number + 1
    return kit.join(made)


def _beam(kit, start, end, size=(0.2, 0.2), part='wood'):
    """A squared timber from `start` to `end`, `size[0]` square: a post, a sill, a brace, a fallen rafter."""
    return kit.prism(start, end, size[0] / math.sqrt(2.0), sides=4, turn=45.0, part=part, smooth=None)


def _roof(kit, x0, x1, half, eave, ridge, side, boards=True, seed=None):
    """One slope of a pitched roof over x0..x1, its eave `half` out from the ridge on `side` (+1 south, -1 north):
    rafters 0.9 m apart under boards (or the rafters alone)."""
    run = math.hypot(half, ridge - eave)
    pitch = math.degrees(math.atan2(ridge - eave, half))
    made = []
    count = max(1, int((x1 - x0) / 0.9))
    for number in range(count + 1):
        x = x0 + (x1 - x0) * number / count
        made.append(kit.box(x - RAFTER[0] / 2, 0, -RAFTER[1], x + RAFTER[0] / 2, run, 0, part='wood'))
    if boards:
        made.append(kit.planks((x0 - 0.15, 0, 0), (x1 + 0.15, run + 0.25, BOARD_M), along='y', across='x',
                               width=0.24, split=0.12, seed=seed))
    slope = kit.join(made)
    slope = kit.rotate(slope, -pitch, 'x')
    if side < 0:
        slope = kit.scale(slope, 1, -1, 1)
    return kit.translate(slope, 0, 0, ridge)


def _moss(kit, x0, x1, z, thick, seed):
    """A worn cushion of moss along a wall's top."""
    return kit.jitter(kit.box(x0, -thick / 2 - 0.04, z - 0.05, x1, thick / 2 + 0.04, z + 0.12, part='moss'), 0.04,
                      seed=seed)


def _rubble(kit, spots, seed):
    """Fallen stones lying about: each spot (x, y, size)."""
    return kit.join([kit.rock(x, y, -0.15, (size, size * 0.8, size * 0.55), seed=f'{seed}.{number}', detail=0,
                              roughness=0.2, part='stone')
                     for number, (x, y, size) in enumerate(spots)])


def longhouse(kit, module):
    """A long house of stone below and timber above, its west gable stone to the ridge, its door in the front; its
    roof fallen in over the east half, rafters standing bare and two lying in it where they fell."""
    x, y, z = _size(module)
    half_x, half_y, thick = x / 2 - 0.4, y / 2 - 0.6, 0.5
    eave, ridge = 3.2, z - 0.35
    door = 0.6
    made = []
    front = _wall(kit, [(-half_x, -door, 1.4), (-door, door, None), (door, 2.4, 1.4), (2.4, half_x, 0.8)], thick,
                  f'{module}.front')
    made.append(kit.translate(front, 0, -half_y + thick / 2))
    back = _wall(kit, [(-half_x, 1.6, 1.4), (1.6, half_x, 1.0)], thick, f'{module}.back')
    made.append(kit.translate(kit.rotate_z(back, 180), 0, half_y - thick / 2))
    west = kit.join([_wall(kit, [(-half_y, half_y, eave)], thick, f'{module}.west'),
                     _gable(kit, half_y, eave, ridge, thick, f'{module}.westGable', broken=0.5)])
    made.append(kit.translate(kit.rotate_z(west, -90), -half_x + thick / 2, 0))
    east = _wall(kit, [(-half_y, -0.5, 1.1), (-0.5, half_y, 0.6)], thick, f'{module}.east')
    made.append(kit.translate(kit.rotate_z(east, 90), half_x - thick / 2, 0))
    made.append(kit.translate(_moss(kit, -half_x, -1.0, 1.4, thick, f'{module}.moss'), 0, half_y - thick / 2))
    # The timber frame on the long walls: a sill on the stone, posts, a plate under the eaves, braces in two bays.
    inner = half_x - thick
    for side, plate_to in ((-1, 0.8), (1, 2.2)):
        wall_y = side * (half_y - thick / 2)
        if side > 0:
            made.append(_beam(kit, (-inner, wall_y, 1.5), (inner, wall_y, 1.5)))
        else:
            # The front's sill stops either side of the door, a lintel over it on the posts beside it.
            made.append(_beam(kit, (-inner, wall_y, 1.5), (-door - 0.1, wall_y, 1.5)))
            made.append(_beam(kit, (door + 0.1, wall_y, 1.5), (2.4, wall_y, 1.5)))
            made.append(_beam(kit, (-inner * 0.2 - 0.1, wall_y, 2.15), (inner * 0.2 + 0.1, wall_y, 2.15)))
        made.append(_beam(kit, (-inner, wall_y, eave), (plate_to, wall_y, eave)))
        for post in range(6):
            px = -inner + (2 * inner) * post / 5
            if side < 0 and px > 2.2:
                continue
            made.append(_beam(kit, (px, wall_y, 1.4), (px, wall_y, eave if px < plate_to + 0.2 else 2.6)))
        made.append(_beam(kit, (-inner, wall_y, 1.6), (-inner + 1.7, wall_y, eave - 0.1), (0.14, 0.14)))
    for side in (-1, 1):
        wall_y = side * (half_y - thick / 2)
        made.append(kit.planks((-inner + 0.1, wall_y - 0.04, 1.6), (-inner + 1.6, wall_y + 0.04, eave - 0.1),
                               along='z', across='x', width=0.22, split=0.3, seed=f'{module}.infill{side}'))
    # The roof: whole at the west, its boards gone from the east half, the ridge snapped.
    made.append(_beam(kit, (-half_x, 0, ridge - 0.05), (0.9, 0, ridge - 0.05), (0.22, 0.22)))
    made.append(_roof(kit, -half_x, 0.6, half_y + 0.3, eave - 0.2, ridge, 1, seed=f'{module}.roofS'))
    made.append(_roof(kit, -half_x, -1.8, half_y + 0.3, eave - 0.2, ridge, -1, seed=f'{module}.roofN'))
    made.append(_roof(kit, -1.0, 0.9, half_y + 0.3, eave - 0.2, ridge, -1, boards=False))
    made.append(_beam(kit, (1.8, -half_y + 0.4, 0.05), (2.6, 0.2, 2.2), RAFTER))
    made.append(_beam(kit, (3.6, half_y - 0.6, 0.05), (2.9, -0.4, 1.6), RAFTER))
    made.append(_rubble(kit, [(3.2, -half_y - 0.3, 0.5), (4.3, -half_y - 0.15, 0.4), (half_x + 0.1, 1.4, 0.45)],
                        f'{module}.rubble'))
    return _kept(kit.join(made), module, -0.6)


def cottage(kit, module):
    """A stone cottage, its walls broken down to the sill on one side, its roof gone but for its ridge and a few
    rafters, its chimney standing whole against its east gable."""
    x, y, z = _size(module)
    half_x, half_y, thick = x / 2 - 0.9, y / 2 - 0.35, 0.55
    eave, ridge = 2.6, 5.3
    made = []
    front = _wall(kit, [(-half_x, -1.6, 2.6), (-1.6, -0.6, None), (-0.6, 1.0, 1.9), (1.0, half_x, 1.0)], thick,
                  f'{module}.front')
    made.append(kit.translate(front, 0, -half_y + thick / 2))
    back = _wall(kit, [(-half_x, -0.4, 2.6), (-0.4, 0.6, 1.2), (0.6, half_x, 2.6)], thick, f'{module}.back')
    made.append(kit.translate(kit.rotate_z(back, 180), 0, half_y - thick / 2))
    east = kit.join([_wall(kit, [(-half_y, half_y, eave)], thick, f'{module}.east'),
                     _gable(kit, half_y, eave, ridge, thick, f'{module}.eastGable')])
    made.append(kit.translate(kit.rotate_z(east, 90), half_x - thick / 2, 0))
    west = _wall(kit, [(-half_y, 0.4, 1.7), (0.4, half_y, 1.1)], thick, f'{module}.west')
    made.append(kit.translate(kit.rotate_z(west, -90), -half_x + thick / 2, 0))
    # The chimney, its stack in three courses narrowing, a flat cap.
    chimney = [kit.bevelled_box(half_x - 0.1, -0.7, -0.6, half_x + 0.85, 0.7, 2.2, bevel=0.04, part='stoneAlt'),
               kit.bevelled_box(half_x - 0.05, -0.55, 2.2, half_x + 0.7, 0.55, z - 0.6, bevel=0.04, part='stone'),
               kit.bevelled_box(half_x - 0.15, -0.65, z - 0.6, half_x + 0.8, 0.65, z - 0.35, bevel=0.03,
                                part='stoneAlt'),
               _moss(kit, half_x - 0.1, half_x + 0.8, z - 0.4, 1.0, f'{module}.capMoss')]
    made += chimney
    made.append(kit.translate(_moss(kit, -half_x, -1.6, 2.6, thick, f'{module}.moss'), 0, -half_y + thick / 2))
    back_moss = _moss(kit, 0.6, half_x, 2.6, thick, f'{module}.moss2')
    made.append(kit.translate(kit.rotate_z(back_moss, 180), 0, half_y - thick / 2))
    # The roof's bones: a ridge snapped short, three rafters on the north, one fallen across the floor.
    made.append(_beam(kit, (half_x - 0.3, 0, ridge), (half_x - 2.6, 0, ridge - 0.15), (0.2, 0.2)))
    made.append(_roof(kit, half_x - 2.4, half_x - 0.5, half_y + 0.3, eave - 0.1, ridge, -1, boards=False))
    made.append(_beam(kit, (-half_x + 0.6, half_y - 0.8, 0.05), (0.4, -half_y + 0.9, 1.4), RAFTER))
    made.append(_rubble(kit, [(-half_x - 0.3, 0.6, 0.6), (-0.2, -half_y - 0.1, 0.5), (1.6, -half_y - 0.1, 0.4),
                              (-1.4, 0.5, 0.5)], f'{module}.rubble'))
    return _kept(kit.join(made), module, -0.6)


def barn(kit, module):
    """A timber barn on a low stone plinth, its frame of posts and tie beams standing, boarded at the west, its roof
    whole over the west and fallen through at the east, rafters hanging there."""
    x, y, z = _size(module)
    half_x, half_y = x / 2 - 0.3, y / 2 - 0.6
    eave, ridge = 3.4, z - 0.3
    made = [kit.translate(_wall(kit, [(-half_x, half_x, 0.45)], 0.5, f'{module}.plinthN'), 0, -half_y),
            kit.translate(_wall(kit, [(-half_x, half_x, 0.45)], 0.5, f'{module}.plinthS'), 0, half_y),
            kit.translate(kit.rotate_z(_wall(kit, [(-half_y + 0.25, half_y - 0.25, 0.45)], 0.5, f'{module}.plinthW'),
                                       -90), -half_x, 0)]
    bays = 5
    for bay in range(bays + 1):
        px = -half_x + 0.2 + (2 * half_x - 0.4) * bay / bays
        broken = bay == bays
        for side in (-1, 1):
            made.append(_beam(kit, (px, side * half_y, 0.4), (px, side * half_y, 2.2 if broken and side > 0 else
                                                                     eave), (0.26, 0.26)))
        if not broken:
            made.append(_beam(kit, (px, -half_y, eave), (px, half_y, eave), (0.24, 0.24)))
            made.append(_beam(kit, (px, 0, eave), (px, 0, ridge), (0.18, 0.18)))
    for side in (-1, 1):
        made.append(_beam(kit, (-half_x, side * half_y, eave), (half_x - 2.0, side * half_y, eave), (0.24, 0.24)))
        made.append(kit.planks((-half_x + 0.3, side * half_y - 0.05, 0.45), (-0.6, side * half_y + 0.05, eave - 0.1),
                               along='z', across='x', width=0.28, split=0.5, seed=f'{module}.boards{side}'))
    made.append(kit.planks((-half_x - 0.05, -half_y, 0.45), (-half_x + 0.05, half_y, eave - 0.1), along='z',
                           across='y', width=0.28, split=0.4, seed=f'{module}.gable'))
    made.append(_beam(kit, (-half_x, 0, ridge), (half_x - 2.2, 0, ridge), (0.24, 0.24)))
    for side in (-1, 1):
        made.append(_roof(kit, -half_x, 0.4, half_y + 0.35, eave - 0.3, ridge, side, seed=f'{module}.roof{side}'))
        made.append(_roof(kit, 1.3, half_x - 2.4, half_y + 0.35, eave - 0.3, ridge, side, boards=False))
    made.append(_beam(kit, (half_x - 1.6, -half_y + 0.3, 0.05), (half_x - 2.4, 0.6, 2.8), RAFTER))
    made.append(_beam(kit, (half_x - 0.6, half_y - 0.8, 0.05), (half_x - 2.5, -0.2, 3.3), RAFTER))
    made.append(kit.planks((half_x - 3.0, -1.4, 0.0), (half_x - 0.8, 0.2, BOARD_M), along='x', across='y',
                           width=0.24, split=0.3, seed=f'{module}.fallen'))
    return _kept(kit.join(made), module, -0.6)


def well(kit, module):
    """A round stone well, its coping mossed, a timber frame over it with its windlass, half its little roof fallen
    against its side."""
    x, y, z = _size(module)
    made = [kit.lathe([(1.05, -0.5), (1.05, 0.7), (1.12, 0.7), (1.12, 0.86), (0.72, 0.86), (0.72, 0.72),
                       (0.78, 0.72), (0.78, -0.3)], sides=14, part='stone'),
            kit.jitter(kit.ring((0.0, 0.0, 0.88), 0.92, 0.08, sides=14, tube_sides=4, part='moss'), 0.03,
                       seed=f'{module}.moss')]
    for side in (-1, 1):
        made.append(_beam(kit, (side * 0.95, 0, 0.6), (side * 0.95, 0, z - 0.32), (0.16, 0.16)))
    made.append(_beam(kit, (-1.05, 0, z - 0.37), (1.05, 0, z - 0.37), (0.14, 0.14)))
    made.append(kit.cylinder((-0.85, 0, 2.2), (0.85, 0, 2.2), 0.11, sides=8, part='wood'))
    made.append(kit.rope([(0.0, 0.0, 2.2), (0.02, 0.0, 1.45), (0.0, 0.0, 0.7)], 0.02, sides=4, part='rope'))
    slope = kit.planks((-1.25, 0, 0), (1.25, 0.95, BOARD_M), along='y', across='x', width=0.25, seed=f'{module}.roof')
    made.append(kit.translate(kit.rotate(slope, -35, 'x'), 0, 0, z - 0.14))
    fallen = kit.planks((-1.1, 0, 0), (1.1, 0.9, BOARD_M), along='y', across='x', width=0.25,
                        seed=f'{module}.fallen')
    made.append(kit.translate(kit.rotate(fallen, 70, 'x'), 0, -1.22, 0.0))
    return _kept(kit.join(made), module, -0.5)


def _pointed(kit, x0, x1, spring, ring, head, thick, stones, keystone=0.0):
    """A pointed head over a gap x0..x1 in a wall along x, `thick` deep: its arch `ring` deep springing at `spring`,
    standing a little proud of the wall's faces, and the spandrels over it up to `head` a little back from them."""
    half, middle = (x1 - x0) / 2, (x0 + x1) / 2
    arch = kit.arch(half, spring, ring, -thick / 2 - PROUD_M, thick / 2 + PROUD_M, shape='pointed', stones=stones,
                    keystone=keystone, x=middle, part='stoneAlt')
    under = details.arch_curve(half, spring, shape='pointed', x=middle)
    slab = kit.extrude_outline(under + [(x1, head), (x0, head)], -thick / 2 + PROUD_M, thick / 2 - PROUD_M, 'xz',
                               part='stone', smooth=None)
    return kit.join([arch, slab])


def chapel(kit, module):
    """A stone chapel, its door under a pointed arch in its front gable, a bell-cote over it with its bell, pointed
    windows down its sides; its roof fallen in but for a few rafters at the front, its east wall broken down at the
    back, its altar standing."""
    x, y, z = _size(module)
    half_x, half_y, thick = x / 2 - 0.6, y / 2 - 0.6, 0.7
    eave, ridge = 4.8, 7.6
    made = []
    door = (-0.9, 0.9)
    front = kit.join([_wall(kit, [(-half_x, door[0], eave), (door[0], door[1], None), (door[1], half_x, eave)],
                            thick, f'{module}.front', **BIG),
                      _wall(kit, [(door[0], door[1], eave)], thick, f'{module}.overDoor', low=4.4, **BIG),
                      _pointed(kit, door[0], door[1], 2.4, 0.35, 4.4, thick, 7, keystone=0.1),
                      _gable(kit, half_x, eave, ridge, thick, f'{module}.frontGable', **BIG)])
    made.append(kit.translate(front, 0, -half_y + thick / 2))
    # The bell-cote: two piers and a pointed arch on the gable's peak, a little gable over, the bell hung in it.
    cote = [kit.bevelled_box(side * 0.95 - 0.25, -0.3, ridge - 0.6, side * 0.95 + 0.25, 0.3, ridge + 1.5,
                             bevel=0.04, part='stone') for side in (-1, 1)]
    cote.append(kit.arch(0.7, ridge + 1.3, 0.3, -0.3, 0.3, shape='pointed', stones=5, part='stoneAlt'))
    cote.append(kit.prism((-1.25, 0, ridge + 2.15), (1.25, 0, ridge + 2.15), 0.55, sides=3, turn=90.0,
                          part='stoneAlt', smooth=None))
    cote.append(kit.lathe([(0.0, ridge + 0.55), (0.32, ridge + 0.6), (0.24, ridge + 1.0), (0.12, ridge + 1.22),
                           (0.0, ridge + 1.25)], sides=10, part='iron'))
    made.append(kit.translate(kit.join(cote), 0, -half_y + thick / 2))
    windows = [(-3.6, -2.6), (0.0, 1.0), (3.4, 4.4)]
    for side in (-1, 1):
        runs, last = [], -half_y
        broken = side > 0
        for number, (w0, w1) in enumerate(windows):
            top = eave if not (broken and number == 2) else 3.0
            runs += [(last, w0, top), (w0, w1, None)]
            last = w1
        runs.append((last, half_y, 2.2 if broken else eave))
        wall = [_wall(kit, runs, thick, f'{module}.side{side}', **BIG)]
        for number, (w0, w1) in enumerate(windows):
            wall.append(_wall(kit, [(w0, w1, 2.0)], thick, f'{module}.sill{side}.{number}', **BIG))
            if not (broken and number == 2):
                wall.append(_pointed(kit, w0, w1, 3.5, 0.3, eave, thick, 5))
        wall = kit.join(wall)
        wall = kit.rotate_z(wall, -90 if side < 0 else 90)
        made.append(kit.translate(wall, side * (half_x - thick / 2), 0))
    back = kit.join([_wall(kit, [(-half_x, half_x, eave)], thick, f'{module}.back', **BIG),
                     _gable(kit, half_x, eave, ridge, thick, f'{module}.backGable', broken=1.4, **BIG)])
    made.append(kit.translate(kit.rotate_z(back, 180), 0, half_y - thick / 2))
    # Corner buttresses, stepped.
    for cx in (-1, 1):
        for cy in (-1, 1):
            bx, by = cx * (half_x + 0.15), cy * (half_y + 0.15)
            made.append(kit.bevelled_box(bx - 0.45, by - 0.45, -0.6, bx + 0.45, by + 0.45, 2.6, bevel=0.04,
                                         part='stoneAlt'))
            made.append(kit.bevelled_box(bx - 0.35, by - 0.35, 2.6, bx + 0.35, by + 0.35, 3.8, bevel=0.04,
                                         part='stoneAlt'))
    moss = _moss(kit, -half_y, -2.0, eave, thick, f'{module}.moss')
    made.append(kit.translate(kit.rotate_z(moss, -90), -(half_x - thick / 2), 0))
    # Three rafter pairs at the front, the rest fallen; the altar at the back.
    for rx in (-half_y + 1.2, -half_y + 2.1, -half_y + 3.0):
        for side in (-1, 1):
            pair = _roof(kit, rx - 0.1, rx + 0.1, half_x + 0.3, eave - 0.1, ridge, side, boards=False)
            made.append(kit.rotate_z(pair, 90))
    made.append(_beam(kit, (-1.6, 1.0, 0.05), (1.2, -1.6, 1.0), RAFTER))
    made.append(_beam(kit, (1.8, 3.5, 0.05), (-0.8, 2.2, 0.7), RAFTER))
    made.append(kit.bevelled_box(-1.2, half_y - 2.2, -0.3, 1.2, half_y - 1.2, 1.0, bevel=0.05, part='stoneAlt'))
    made.append(_rubble(kit, [(half_x + 0.15, 3.5, 0.6), (half_x + 0.2, 5.0, 0.5), (1.8, 4.0, 0.5),
                              (half_x + 0.15, 6.2, 0.45)], f'{module}.rubble'))
    return _kept(kit.join(made), module, -0.6)


def _noise(seed, count=4):
    """A smooth bumpiness over two numbers, -1..1: a few waves at drawn turns and phases."""
    draw = random.Random(seed)
    waves = [(draw.uniform(0.6, 2.4), draw.uniform(0.6, 2.4), draw.uniform(0, math.tau), draw.uniform(0, math.tau))
             for _ in range(count)]

    def at(a, b):
        return sum(math.sin(fa * a + pa) * math.cos(fb * b + pb) for fa, fb, pa, pb in waves) / count * 1.6
    return at


def _faces_out(faces):
    """Faces wound the other way when the topmost faces down: a sweep's band, its outside out."""
    top = max(faces, key=lambda face: sum(point[2] for point, _ in face))
    return faces if shapes.normal_of([point for point, _ in top])[2] > 0 else [face[::-1] for face in faces]


def _capped(sections):
    """A band's two ends closed, each across its section from its outer arch to its inner (a section is the outer arch
    and then the inner, back the other way, as many points each), so its hollow never shows where it ends."""
    caps = []
    for section, way in ((sections[0], -1.0), (sections[-1], 1.0)):
        count = len(section) // 2
        for number in range(count - 1):
            quad = [section[number], section[number + 1], section[-2 - number], section[-1 - number]]
            caps.append(shapes.facing(shapes.flat(quad), (0.0, way, 0.0)))
    return caps


def _finer(arch):
    """An arch with a point added halfway between each two of its points."""
    points = [arch[0]]
    for (ax, az), (bx, bz) in zip(arch, arch[1:]):
        points += [((ax + bx) / 2, (az + bz) / 2), (bx, bz)]
    return points


def _band(outer, inner, length, slices, seed, rough=(1.1, 0.55), flare=None):
    """A tunnel's rock: the band between an outer and an inner arch (each [(x, z), ...] from the left foot over to the
    right), swept along y over `length`, its outside pushed in or out by up to `rough[0]` metres and its inside by up to
    `rough[1]`, bumpy and lumpy; with `flare(share)`, the inner arch widened toward the front. Gives faces, its outside
    out."""
    outer, inner = _finer(outer), _finer(inner)
    draw = random.Random(f'{seed}.grain')
    sections = []
    for step in range(slices + 1):
        share = step / slices
        y = -length / 2 + length * share
        grow = flare(share) if flare else 1.0
        ring = []
        for arch, scale, sign, amount in ((outer, 1.0, 1, rough[0]), (list(reversed(inner)), grow, -1, rough[1])):
            bump, lump = _noise(f'{seed}.bump{sign}', 6), _noise(f'{seed}.lump{sign}', 3)
            for number, (ax, az) in enumerate(arch):
                along = number / (len(arch) - 1)
                push = (bump(along * 9.0, share * length * 0.9) * 0.5 + lump(along * 3.0, share * length * 0.25)
                        + draw.uniform(-0.25, 0.25)) * amount * sign
                reach = math.hypot(ax, az - 1.0) or 1.0
                out = (ax / reach, (az - 1.0) / reach) if az > 0.2 else (math.copysign(1.0, ax), 0.0)
                foot = az <= -0.5
                ring.append((ax * scale + out[0] * push, y,
                             -0.8 if foot else max(az * (scale if az > 0 else 1.0) + out[1] * push, -0.6)))
        sections.append(ring)
    return _faces_out(shapes.sweep(sections, closed=True)) + _capped(sections)


# How far a mouth's band stops behind its rocks' faces, and how high its brow stands, metres.
RECESS_M = 1.2
BROW_M = 9.0

TUNNEL_INNER = [(-5.4, -0.8), (-5.6, 1.2), (-5.4, 2.8), (-5.0, 4.2), (-4.1, 5.5), (-2.8, 6.5), (-1.4, 7.1), (0.0, 7.3),
                (1.4, 7.1), (2.8, 6.5), (4.1, 5.5), (5.0, 4.2), (5.4, 2.8), (5.6, 1.2), (5.4, -0.8)]


def _arch_out(width, height, foot=-0.8):
    """An outer arch, as many points as TUNNEL_INNER, from its left foot over to its right."""
    points = []
    for number in range(len(TUNNEL_INNER)):
        turn = math.pi * number / (len(TUNNEL_INNER) - 1)
        points.append((-width * math.cos(turn), max(foot, height * math.sin(turn) ** 0.7 + foot * (1 - math.sin(turn)))))
    points[0], points[-1] = (-width, foot), (width, foot)
    return points


def _roots(kit, roof, spots, seed):
    """Roots hanging through a roof (`roof`, a caster over the rock): each spot (x, y, length), three roots round it,
    each from a little up inside the rock right over where it hangs; none where no roof is over it (a shaft)."""
    draw = kit.seeded(seed)
    made = []
    for x, y, length in spots:
        for _ in range(3):
            sx, sy = x + draw.uniform(-0.6, 0.6), y + draw.uniform(-0.6, 0.6)
            drop = length * draw.uniform(0.5, 1.0)
            bow = (draw.uniform(-0.6, 0.6), draw.uniform(-0.6, 0.6), 0.0)
            z = roof(sx, sy, 1.0, True)
            if z is None:
                continue
            points = kit.bent((sx, sy, z + 0.25), (sx + bow[0] * 0.5, sy + bow[1] * 0.5, z - drop), bow, steps=4)
            made.append(kit.tube(points, [0.09, 0.07, 0.05, 0.035, 0.02], sides=5, part='bark'))
    return kit.join(made)


def _draped(kit, ground, x0, x1, y0, y1, step, part, seed, lift=0.06, steep=0.5):
    """A sheet laid over the top of rock (`ground`, a caster), x0..x1 by y0..y1 in cells `step` apart, `lift` over
    it: moss on a brow. A cell over a drop (its corners further apart in height than `steep`) is left out."""
    columns, rows = round((x1 - x0) / step), round((y1 - y0) / step)
    height = {}
    for column in range(columns + 1):
        for row in range(rows + 1):
            x, y = x0 + column * step, y0 + row * step
            height[column, row] = ground(x, y, 40.0, False)
    faces = []
    for column in range(columns):
        for row in range(rows):
            corners = [(column, row), (column + 1, row), (column + 1, row + 1), (column, row + 1)]
            zs = [height[corner] for corner in corners]
            if None in zs or max(zs) - min(zs) > steep:
                continue
            quad = [(x0 + c * step, y0 + r * step, z + lift) for (c, r), z in zip(corners, zs)]
            faces.append(shapes.facing(shapes.flat(quad), (0.0, 0.0, 1.0)))
    return kit.jitter(kit.mesh(faces, part=part, name='draped', smooth=60.0, closed=False), 0.03, seed=seed)


def tunnel(kit, module):
    """A stretch of rock tunnel, its walls rough and its roof arched, roots hanging through it: laid end to end along
    a trail, overlapping, it winds as the trail does."""
    x, y, z = _size(module)
    faces = _band(_arch_out(x / 2 - 0.75, z - 0.8), TUNNEL_INNER, y, 10, module)
    rock = kit.mesh(faces, part='rock', name='tunnel', smooth=50.0, closed=False)
    made = [_roots(kit, _caster(rock), [(-1.6, -1.5, 2.4), (2.2, 2.0, 1.8)], f'{module}.roots'), rock,
            kit.rock(-4.8, 1.6, -0.3, (1.3, 2.2, 1.3), seed=f'{module}.foot0', detail=1, roughness=0.3),
            kit.rock(4.8, -2.2, -0.3, (1.2, 1.8, 1.0), seed=f'{module}.foot1', detail=1, roughness=0.3)]
    return _kept(kit.join(made), module, -0.8)


def mouth(kit, module):
    """A cave's mouth in a rock face: the tunnel's rock widening to the front, where great rocks stand as its cheeks
    and its brow, ferns hanging over it and moss on its brow."""
    x, y, z = _size(module)
    front = -y / 2
    # The band stops a little behind the rocks' faces, which close round its front.
    faces = _band(_arch_out(x / 2 - 1.6, z - 3.2), TUNNEL_INNER, y - RECESS_M, 12, module,
                  flare=lambda share: 1.0 + 0.22 * max(0.0, 1.0 - share * 2.2))
    made = [kit.translate(kit.mesh(faces, part='rock', name='mouth', smooth=50.0, closed=False), 0, RECESS_M / 2)]
    for number, (cx, cz, sx, sy, sz) in enumerate([(-8.8, -0.6, 6.2, 4.0, 10.0), (8.8, -0.6, 6.2, 4.2, 9.0),
                                                   (0.0, 7.4, 13.0, 4.4, 5.2), (-4.5, 9.0, 8.0, 4.0, 4.6),
                                                   (4.8, 8.6, 7.0, 4.2, 4.6), (-10.5, -0.6, 3.0, 4.0, 6.0),
                                                   (10.5, -0.6, 3.0, 4.0, 5.0)]):
        made.append(kit.rock(cx, front + sy / 2 + 0.6, cz, (sx, sy, sz), seed=f'{module}.face{number}', detail=2,
                             roughness=0.22, base=0.15))
    rock = kit.join(made)
    over = _caster(rock)
    made = [rock, _draped(kit, over, -5.0, 5.0, front + 1.0, front + 3.4, 0.4, 'moss', f'{module}.moss')]
    for number in range(7):
        fx = -4.2 + 1.4 * number
        # Each frond from the brow's front edge: the first rock high over the mouth, looking in from its front.
        edge = next(((fy, top) for fy in (front + 0.6 + 0.2 * step for step in range(20))
                     if (top := over(fx, fy, 40.0, False)) is not None and top > BROW_M), None)
        if edge:
            # Out over the edge as far as the mouth's face, no further.
            made.append(kit.frond((fx, edge[0] + 0.1, edge[1] - 0.05), -90 + 8 * (number - 3),
                                  min(1.1, edge[0] - front - 0.1), 0.5, 1.6, part='leaf' if number % 2 else 'leafAlt'))
    made.append(_roots(kit, over, [(-1.2, front + 3.0, 1.6), (1.8, front + 6.0, 2.0)], f'{module}.roots'))
    return _kept(kit.join(made), module, -0.8)


def chamber(kit, module):
    """A great cave chamber: a dome of rough rock with a way in at its front and a way out at its back, each the
    tunnel's arch, and a shaft open to the sky at its crown where the daylight falls in, roots hanging round it and
    through its roof, fallen rocks along its walls."""
    x, y, z = _size(module)
    outer_r, inner_r, inner_z, hole = x / 2, x / 2 - 3.0, z - 3.6, 2.6
    # Each door is the tunnel's own arch, so a tunnel's end (crates/wilds `CHAMBER_DOOR_M` from the middle) stands under
    # its roof whole; the rock round it stays quiet, so that roof reaches out as far as the tunnel needs it.
    door_half = max(abs(px) for px, _ in TUNNEL_INNER)
    door_high = max(pz for _, pz in TUNNEL_INNER) + 0.3
    bump, lump = _noise(f'{module}.bump', 6), _noise(f'{module}.lump', 3)
    sides, rows = 72, 13
    sections = []
    for step in range(sides):
        turn = math.tau * step / sides
        across, along = math.cos(turn), math.sin(turn)
        x_at_door = inner_r * across
        floor = -0.8
        if abs(x_at_door) < door_half:
            floor = max(floor, door_high * math.sqrt(1.0 - (x_at_door / door_half) ** 2))
        quiet = min(1.0, max(0.2, (abs(x_at_door) - door_half) / 2.0))
        ring = []
        for radius, height, sign in ((outer_r, z, 1), (inner_r, inner_z, -1)):
            low = math.asin(max(-1.0, min(1.0, floor / height)))
            top = math.acos(hole / radius)
            angles = [low + (top - low) * number / rows for number in range(rows + 1)]
            if sign < 0:
                angles.reverse()
            for number, angle in enumerate(angles):
                amount = 1.4 if sign > 0 else 1.0
                push = (bump(turn * 5.0, angle * 6.0) * 0.6 + lump(turn * 2.0, angle * 2.5)) * amount * sign
                push *= min(1.0, (top - angle) * 4.0) * quiet
                reach = radius * math.cos(angle) + push * math.cos(angle)
                ring.append((reach * across, reach * along, max(floor, height * math.sin(angle) +
                                                                push * math.sin(angle) * 0.5)))
        sections.append(ring)
    faces = _faces_out(shapes.sweep(sections + [sections[0]], closed=True))
    dome = kit.mesh(faces, part='rock', name='chamber', smooth=50.0, closed=False)
    # Roots round the shaft's rim, hanging from just past its edge, and two more through the roof.
    rim = [(hole * 1.3 * math.cos(math.tau * k / 6), hole * 1.3 * math.sin(math.tau * k / 6), 3.0) for k in range(6)]
    made = [_roots(kit, _caster(dome), rim + [(5.0, -4.0, 2.4), (-6.0, 3.0, 2.0)], f'{module}.roots'), dome]
    draw = kit.seeded(module)
    for number in range(9):
        turn = math.tau * (number + 0.5) / 9 + draw.uniform(-0.15, 0.15)
        if abs(math.cos(turn)) * inner_r < door_half + 1.5:
            continue
        at = inner_r - 1.2
        made.append(kit.rock(at * math.cos(turn), at * math.sin(turn), -0.4,
                             (draw.uniform(2.0, 3.4), draw.uniform(2.0, 3.0), draw.uniform(1.4, 2.6)),
                             seed=f'{module}.fallen{number}', detail=1, roughness=0.3))
    made.append(kit.jitter(kit.ring((0.0, 0.0, z - 0.7), hole + 0.6, 0.5, sides=12, tube_sides=5, part='moss'),
                           0.15, seed=f'{module}.moss'))
    return _kept(kit.join(made), module, -0.8)


def build(kit):
    return {'wilds.house.long': longhouse(kit, 'wilds.house.long'),
            'wilds.house.cottage': cottage(kit, 'wilds.house.cottage'),
            'wilds.house.barn': barn(kit, 'wilds.house.barn'),
            'wilds.well': well(kit, 'wilds.well'),
            'wilds.chapel': chapel(kit, 'wilds.chapel'),
            'wilds.cave.tunnel': tunnel(kit, 'wilds.cave.tunnel'),
            'wilds.cave.mouth': mouth(kit, 'wilds.cave.mouth'),
            'wilds.cave.chamber': chamber(kit, 'wilds.cave.chamber')}
