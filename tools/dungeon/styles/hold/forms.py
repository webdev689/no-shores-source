"""The hold's own shapes as plain faces (shapes.py's form: corners of (point, uv), the dungeon's frame, metres), and
the few helpers every file of the style shares: a timber bent along a path (a frame's rib, a knee), barnacles and
weed for the wet low timbers, round shot, and `make`, a style's faces made an object.

The hewn timbers, boards, nails and wedges are the mines' (styles/mines/forms.py): a ship is built of the same
squared oak.
"""
import math

import details
from shapes import add, cross, dot, facing, flat, frustum, lathe, mul, out_from, sub, sweep, unit
from styles.mines.forms import arc_sweep, board, nail, rod, swapped, tapered, timber, wedge  # noqa: F401

UP = (0.0, 0.0, 1.0)
FRONT = (0.0, 1.0, 0.0)
BACK = (0.0, -1.0, 0.0)
OPEN = (False, False)


def make(kit, faces, part='trim', name='hold', smooth=None, closed=True):
    # The heavy timbers wear the hold's trim record; planking, decks and loose wood say their own part.
    return kit.mesh(faces, part, name, smooth, closed)


def bent(points, sided, moulded, across=(1.0, 0.0, 0.0), caps=(True, True)):
    """A squared timber along a path: `sided` wide along `across` and `moulded` deep square to it, its grain (u)
    along the path. A ship's frame is bent this way, and a knee grown in one piece; an end hidden in the next piece
    is left open by `caps`."""
    sections, middles = [], []
    side = unit(across)
    for index, point in enumerate(points):
        ahead = unit(sub(points[min(index + 1, len(points) - 1)], points[max(index - 1, 0)]))
        width = unit(sub(side, mul(ahead, dot(side, ahead))))
        depth = cross(ahead, width)
        half_w, half_d = sided / 2, moulded / 2
        sections.append([add(point, add(mul(width, a * half_w), mul(depth, b * half_d)))
                         for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        middles.append(point)
    faces = sweep(sections, outward=out_from(middles))
    for end, toward in ((0, sub(middles[0], middles[1])), (-1, sub(middles[-1], middles[-2]))):
        if caps[end]:
            faces.append(facing(flat(sections[end]), toward))
    return faces


def curve(start, end, bulge, steps=4):
    """Points from `start` to `end`, bowed by `bulge` (a vector, its full size at the middle) along a sine."""
    return [add(add(start, mul(sub(end, start), step / steps)), mul(bulge, math.sin(math.pi * step / steps)))
            for step in range(steps + 1)]


def barnacle(at, normal, size):
    """A barnacle's cone on a face, open where it sits: a ring of plates round a small mouth."""
    faces = frustum(at, add(at, mul(unit(normal), size * 0.7)), size, size * 0.35, sides=5)
    return faces[:-2] + faces[-1:]


def barnacles(seed, count, spots, normal, size=(0.012, 0.03)):
    """Barnacles at `count` places drawn from `spots` (a function of two shares 0..1 giving a point on the face)."""
    draw = details.seeded(seed)
    faces = []
    for _ in range(count):
        faces += barnacle(spots(draw.random(), draw.random()), normal, draw.uniform(*size))
    return faces


def weed(seed, top_points, length=(0.15, 0.4), out=FRONT, radius=0.009):
    """Strands of dried weed hanging from each point, kinked a little and thinning to their ends."""
    draw = details.seeded(seed)
    faces = []
    for top in top_points:
        run = draw.uniform(*length)
        path = [top]
        for step in range(1, 4):
            path.append(add(top, (draw.uniform(-0.03, 0.03), out[1] * 0.01 * step, -run * step / 3)))
        faces += arc_sweep(path, [radius, radius * 0.8, radius * 0.55, radius * 0.25], flatten=0.5, sides=3,
                           up=(0.0, 1.0, 0.0))
    return faces


def shot(centre, radius, sides=8):
    """A round shot: a ball turned of `sides` facets."""
    profile = [(radius * math.sin(math.pi * step / 4), -radius * math.cos(math.pi * step / 4)) for step in range(5)]
    return lathe(profile, centre[0], centre[1], centre[2], sides=sides)


def treenail(x, y, z, size=0.022):
    """A treenail's end flush in a plank's face, a little proud of it so it shows: one square face looking up."""
    half = size / 2
    return [flat([(x - half, y - half, z), (x + half, y - half, z), (x + half, y + half, z), (x - half, y + half, z)],
                 UP)]


def strap(points, width, thick, normal):
    """An iron strap lying on a face along a path, `width` across, `thick` off the face along `normal`."""
    across = unit(cross(unit(sub(points[-1], points[0])), normal))
    lifted = [add(point, mul(normal, thick / 2)) for point in points]
    return bent(lifted, width, thick, across)


def grip(a, b, radius, sides=5):
    """A turned rail or bar, its grain along it."""
    return swapped(frustum(a, b, radius, radius, sides))
