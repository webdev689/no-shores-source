"""What a derelict is measured by and broken with: her hull's shape read from her own mesh (so the Sloop's model, which
has no numbers, is measured as the built hulls are), and the timber a wreck leaves: stumps, a fallen spar, breaches in
her side with the dark of her hold behind them, broken rails, and splintered ends on every break.

Her frame is the ships tool's: x to her bow, y to port, z up, metres, her sound waterline at z 1.2.
"""
import math
from collections import Counter

import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from wreck_damage import carve, drop, faces_where, open_edges, part_of_face
from wreck_ships import bake_placement, connected, meshes

# Objects that are no part of her shell: her fittings, finer work, spars and canvas, and her guns.
NOT_SHELL = ('Details', 'Fittings', 'Spars', 'Sails', 'Cannon', 'Gun')
# Her shape is read in bins this long along her, metres.
BIN_M = 0.25
# A broken spar's splinters: how many round its end, and how far they stand, as shares of its radius.
CROWN = 9
CROWN_REACH = (1.0, 4.5)
# A breach's splinters stand this far apart along its rim, and reach this far into it, metres.
JAG_EVERY_M = 0.24
JAG_REACH_M = (0.12, 0.6)
# How deep the dark of her hold stands behind a breach, metres.
HOLD_DEEP_M = 1.3


class Shape:
    """Her shell's shape, read once from its mesh: her half-beam, her rail and her floor along her."""

    def __init__(self, collection):
        points, used, upward, every, self.bins = [], set(), [], [], {}
        for item in meshes(collection):
            if item.name.split('.')[0] in NOT_SHELL:
                continue
            bake_placement(item)
            mesh = item.data
            mesh.calc_loop_triangles()
            start = len(points)
            points.extend(vertex.co.copy() for vertex in mesh.vertices)
            slots = item.material_slots
            for triangle in mesh.loop_triangles:
                material = slots[min(triangle.material_index, len(slots) - 1)].material if slots else None
                if material is None or material.name.split('.')[0] not in ('hull', 'deck'):
                    continue
                corners = tuple(start + index for index in triangle.vertices)
                used.update(corners)
                every.append(corners)
                if triangle.normal.z > 0.5:
                    upward.append(corners)
        for index in used:
            self.bins.setdefault(math.floor(points[index].x / BIN_M), []).append(points[index])
        self.aft = min(self.bins) * BIN_M + BIN_M
        self.fore = max(self.bins) * BIN_M
        self.tree = BVHTree.FromPolygons(points, upward, all_triangles=True)
        self.sides = BVHTree.FromPolygons(points, every, all_triangles=True)

    def near(self, x, test=lambda point: True, reach=0.35):
        """Her shell's points near `x` along her that `test` keeps: within `reach`, or further where her sections
        stand apart there (a gunport's width has none)."""
        x = min(max(x, self.aft), self.fore)
        while True:
            low, high = math.floor((x - reach) / BIN_M), math.floor((x + reach) / BIN_M)
            found = [point for key in range(low, high + 1) for point in self.bins.get(key, ())
                     if abs(point.x - x) < reach and test(point)]
            if found or reach > 3:
                return found
            reach *= 1.6

    def half_beam(self, x):
        return max([abs(point.y) for point in self.near(x)] + [0.3])

    def rail(self, x, side=1):
        """The top of her rail on one side (1 port, -1 starboard)."""
        beam = self.half_beam(x)
        return max(point.z for point in self.near(x, lambda point: side * point.y > 0.7 * beam))

    def shell(self, x, z, side):
        """How far out her side stands at height `z`: where a line out from her middle there meets it."""
        hit = self.sides.ray_cast(Vector((x, 0.0, z)), Vector((0, side, 0)))[0]
        return side * hit.y if hit else self.half_beam(x)

    def floor(self, x, y=None):
        """The height of what a body stands on at (x, y), her gangway by default."""
        x = min(max(x, self.aft + 0.5), self.fore - 0.5)
        y = 0.45 * self.half_beam(x) if y is None else y
        hit = self.tree.ray_cast(Vector((x, y, self.rail(x) - 0.05)), Vector((0, 0, -1)))[0]
        return hit.z if hit else self.rail(x) - 1.0


def drop_pieces(collection, judge, skip=('Gun',)):
    """Removes each connected piece of the collection's meshes that `judge(low, high, part, faces)` says goes: its
    bounding corners, the part most of its faces are, and how many faces it has."""
    for item in list(meshes(collection)):
        if item.name.split('.')[0] in skip:
            continue
        bake_placement(item)
        mesh = bmesh.new()
        mesh.from_mesh(item.data)
        doomed = []
        for piece in connected(mesh.faces):
            points = [vertex.co for face in piece for vertex in face.verts]
            low = Vector([min(point[axis] for point in points) for axis in range(3)])
            high = Vector([max(point[axis] for point in points) for axis in range(3)])
            part = Counter(part_of_face(item, face) for face in piece).most_common(1)[0][0]
            if judge(low, high, part, len(piece)):
                doomed.extend(piece)
        drop(mesh, item, doomed)


def crown(piece, end, axis, radius, rng):
    """Splinters standing out of a broken spar's end along `axis`, round its rim, each its own length and lean."""
    axis = Vector(axis).normalized()
    across = axis.orthogonal().normalized()
    for index in range(CROWN):
        turn = Matrix.Rotation(2 * math.pi * (index + rng.random() * 0.6) / CROWN, 3, axis)
        out = turn @ across
        foot = Vector(end) + out * radius * 0.7 - axis * radius * 0.3
        reach = radius * rng.uniform(*CROWN_REACH)
        tip = foot + (axis + out * rng.uniform(0.0, 0.35)).normalized() * reach
        piece.prism(tuple(foot), tuple(tip), radius * rng.uniform(0.25, 0.4), 'spar', sides=4, end_radius=radius * 0.04)


def stump(piece, foot, height, radius, rake_deg, rng):
    """A mast snapped `height` over its foot: its standing length, raked as it stood, and a splintered top."""
    lean = math.tan(math.radians(rake_deg))
    top = (foot[0] - height * lean, foot[1], foot[2] + height)
    piece.prism(foot, top, radius, 'spar', sides=16, end_radius=radius * (1 - 0.15 * height / 12))
    crown(piece, top, (-lean, 0, 1), radius * (1 - 0.15 * height / 12), rng)
    return Vector(top)


def spar(piece, heel, tip, radius, rng):
    """A fallen spar from `heel` to its broken end at `tip`, its heel square and its end splintered."""
    heel, tip = Vector(heel), Vector(tip)
    piece.prism(tuple(heel), tuple(tip), radius, 'spar', sides=12, end_radius=radius * 0.85)
    crown(piece, tip, tip - heel, radius * 0.85, rng)


def over_side(shape, top, side, radius, sinks_below):
    """A spar hanging from a stump's top over her rail on `side` into the sea: its heel by the stump and its end where
    `sinks_below(point)` first says it lies under the sea."""
    x = top.x - 1.2
    rail = Vector((x, side * (shape.half_beam(x) - 0.08), shape.rail(x, side) + radius + 0.03))
    heel = top + Vector((0.4, side * 0.3, -0.25))
    way = (rail - heel).normalized()
    end = rail.copy()
    while not sinks_below(end) and (end - heel).length < 24:
        end += way * 0.25
    return heel, end + way * 0.6


def jag(piece, edges, middle, inward, rng, part):
    """Splintered plank ends along a break's open edges, standing into it toward `middle` and in toward `inward`."""
    middle, inward = Vector(middle), Vector(inward)
    for start, end in edges:
        length = (end - start).length
        count = max(1, int(length / JAG_EVERY_M))
        for step in range(count):
            at = start.lerp(end, (step + rng.random()) / count)
            toward = middle - at
            toward.y = 0.0
            out = (toward.normalized() + inward * 0.5 + Vector([rng.uniform(-0.2, 0.2) for _ in range(3)]))
            tip = at + out.normalized() * rng.uniform(*JAG_REACH_M) * (0.5 if rng.random() < 0.4 else 1.0)
            wide = rng.uniform(0.07, 0.16)
            piece.prism(tuple(at), tuple(tip), wide / 2, part, sides=4, end_radius=wide * 0.1)


def breach(collection, shape, piece, hole, rng):
    """Breaks a hole in her side: `hole` holds its side, its length (x0, x1) and its height (z0, z1). Her side and
    any deck over it there go, splinters stand round its rim, and the dark of her hold stands behind it, so it never
    shows through to nothing."""
    side, (x0, x1), (z0, z1) = hole['side'], hole['x'], hole['z']
    beam = max(shape.half_beam(x) for x in (x0, (x0 + x1) / 2, x1))
    deck = min(shape.floor(x) for x in (x0, x1))
    inner = min(shape.shell(x, z, side) for x in (x0, x1) for z in (z0, min(z1, deck))) - 0.7
    box = (x0, inner, x1, beam + 1.5) if side > 0 else (x0, -beam - 1.5, x1, -inner)
    hold = hold_walls(shape, side, (x0 - 0.25, x1 + 0.25), (z0 - 0.3, min(z1 + 0.3, deck - 0.1)))
    level_cuts(collection, box, (z0, z1))
    carve(collection, box, lambda point, part: z0 < point.z < z1, keep=('Gun',))
    middle = ((x0 + x1) / 2, side * beam, (z0 + z1) / 2)
    edges = open_edges(collection, lambda point: x0 - 0.05 < point.x < x1 + 0.05 and side * point.y > inner - 0.1
                       and z0 - 0.15 < point.z < z1 + 0.15)
    jag(piece, edges, middle, (0, -side, -0.2), rng, 'hull')
    for corners, facing in hold:
        piece.quad(corners, 'iron', facing)


def level_cuts(collection, box, heights):
    """Cuts the faces about `box` (x0, y0, x1, y1) along each of `heights`, so a hole's top and bottom are straight
    and as high as asked, never a whole strake whose middle fell inside."""
    x0, y0, x1, y1 = box
    for item in list(meshes(collection)):
        if item.name.split('.')[0] == 'Gun':
            continue
        mesh = bmesh.new()
        mesh.from_mesh(item.data)
        for z in heights:
            near = [face for face in mesh.faces if any(x0 - 0.7 < vertex.co.x < x1 + 0.7 and y0 - 0.2
                                                          < vertex.co.y < y1 + 0.2 for vertex in face.verts)]
            if near:
                geometry = list({element for face in near for element in (*face.verts, *face.edges)}) + near
                bmesh.ops.bisect_plane(mesh, geom=geometry, plane_co=(0, 0, z), plane_no=(0, 0, 1))
        mesh.to_mesh(item.data)
        mesh.free()
        item.data.update()


def hold_walls(shape, side, along, heights):
    """The dark behind a breach: a back wall HOLD_DEEP_M in from her side, a floor, a ceiling and two ends, each
    reaching out to just inside her shell and facing the hole."""
    (x0, x1), (z0, z1) = along, heights

    def out(x, z):
        return side * (shape.shell(x, z, side) - 0.07)

    back = side * (min(shape.shell(x, z, side) for x in along for z in heights) - HOLD_DEEP_M)
    walls = [([(x0, back, z0), (x1, back, z0), (x1, back, z1), (x0, back, z1)], (0, side, 0)),
             ([(x0, back, z0), (x1, back, z0), (x1, out(x1, z0), z0), (x0, out(x0, z0), z0)], (0, 0, 1)),
             ([(x0, back, z1), (x1, back, z1), (x1, out(x1, z1), z1), (x0, out(x0, z1), z1)], (0, 0, -1))]
    for x, facing in ((x0, 1), (x1, -1)):
        walls.append(([(x, back, z0), (x, out(x, z0), z0), (x, out(x, z1), z1), (x, back, z1)], (facing, 0, 0)))
    return walls


def break_rail(collection, shape, piece, gap, rng):
    """Breaks her bulwark away along `gap` (its side and x0, x1) down to just over her deck, with whatever stood on
    it there, and leaves its ends splintered."""
    side, (x0, x1) = gap['side'], gap['x']

    def on_rail(point):
        return (x0 < point.x < x1 and side * point.y > shape.half_beam(point.x) - 0.5
                and point.z > shape.floor(point.x) + 0.12)

    faces_where(collection, ('Gun',), lambda point, part: on_rail(point))
    drop_pieces(collection, lambda low, high, part, faces: on_rail((low + high) / 2) and (high - low).length < 3)
    middle = ((x0 + x1) / 2, side * shape.half_beam((x0 + x1) / 2), shape.rail((x0 + x1) / 2, side) + 1.0)
    edges = open_edges(collection, lambda point: (abs(point.x - x0) < 0.12 or abs(point.x - x1) < 0.12)
                       and side * point.y > shape.half_beam(point.x) - 0.5 and point.z > shape.floor(point.x) + 0.1)
    jag(piece, edges, middle, (0, 0, 0.3), rng, 'hull')


def dismount(item, shape, spot, yaw_deg, roll_deg):
    """Lays a gun over on her deck at `spot` (x, a share of her half-beam to port), turned and tipped onto its side
    about its barrel, which lies across her as it stood at its port."""
    bake_placement(item)
    points = [vertex.co for vertex in item.data.vertices]
    middle = sum(points, Vector()) / len(points)
    x, share = spot
    turn = Matrix.Rotation(math.radians(yaw_deg), 4, 'Z') @ Matrix.Rotation(math.radians(roll_deg), 4, 'Y')
    item.data.transform(turn @ Matrix.Translation(-middle))
    y = share * shape.half_beam(x)
    lowest = min(vertex.co.z for vertex in item.data.vertices)
    item.data.transform(Matrix.Translation((x, y, shape.floor(x, y) - lowest)))
    item.data.update()
