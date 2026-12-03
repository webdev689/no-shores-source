"""The envelopes, the pack and the shapes, without Blender.

    python3 -I tools/dungeon/test_envelope.py
    python3 -m unittest tools/dungeon/test_envelope.py    (from the repository)

Under -I unittest cannot import a file by its path, and discovery would import the kit, which needs Blender.
"""
import hashlib
import io
import json
import math
import os
import shutil
import struct
import sys
import tempfile
import unittest
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import catalog  # noqa: E402
import cc0_dae  # noqa: E402
import cc0_files  # noqa: E402
import cc0_mirror  # noqa: E402
import details  # noqa: E402
import envelope  # noqa: E402
import export  # noqa: E402
import r2  # noqa: E402
import shapes  # noqa: E402


def triangles(faces):
    """Faces (shapes.py's) cut into triangles as fans: three corner positions each."""
    return [(face[0][0], face[k][0], face[k + 1][0]) for face in faces for k in range(1, len(face) - 1)]


def corner_at(point, size=0.01):
    """A small triangle with a corner at `point`."""
    x, y, z = point
    return (point, (x + size, y, z), (x, y + size, z))


def footprint_floor(landmark):
    """Two triangles laying a landmark's floor at z 0 over its whole footprint."""
    width, depth = (cells * catalog.CELL_M for cells in landmark['cells'])
    return [((0, 0, 0), (width, 0, 0), (width, depth, 0)), ((0, 0, 0), (width, depth, 0), (0, depth, 0))]


def under_dome(faces):
    """Faces bent down as the smallest dome falls away from the origin."""
    return [[((x, y, z - envelope.dome_drop(math.hypot(x, y))), uv) for (x, y, z), uv in face] for face in faces]


def broken(module, faces_or_triangles):
    return envelope.problems(module, faces_or_triangles)


class PlanCases(unittest.TestCase):
    def test_a_door_corner_in_the_way_through_fails(self):
        found = broken('crypt.door.a', [corner_at((0, 0.1, 1.0))])
        self.assertTrue(any('way through' in problem for problem in found), found)

    def test_a_landmark_corner_in_the_walk_zone_over_no_solid_fails(self):
        landmark = catalog.landmark('crypt.collapsed-vault')
        found = broken('crypt.collapsed-vault', footprint_floor(landmark) + [corner_at((0.2, 0.2, 1.0))])
        self.assertTrue(any('walk zone' in problem for problem in found), found)

    def test_a_landmark_corner_over_a_solid_passes(self):
        landmark = catalog.landmark('crypt.collapsed-vault')
        self.assertEqual(broken('crypt.collapsed-vault', footprint_floor(landmark) + [corner_at((3.0, 3.0, 1.0))]), [])

    def test_a_floor_piece_at_z_0_06_fails(self):
        self.assertTrue(broken('crypt.floor.a', [corner_at((0, 0, 0.06))]))


class KitEnvelopes(unittest.TestCase):
    def passes(self, module, faces):
        self.assertEqual(broken(module, triangles(faces)), [])

    def fails(self, module, faces, words):
        found = broken(module, triangles(faces))
        self.assertTrue(any(words in problem for problem in found), found)

    def test_door(self):
        jambs = shapes.box(0.85, -0.12, 0, 1.6, 0.42, 2.3) + shapes.box(-1.6, -0.12, 0, -0.85, 0.42, 2.3)
        self.passes('crypt.door.a', jambs + shapes.box(-1.6, -0.1, 2.3, 1.6, 0.4, 2.8))
        self.fails('crypt.door.b', shapes.box(-1.0, 0.0, 1.0, 1.0, 0.2, 1.2), 'way through')
        self.fails('crypt.door.a', shapes.box(0.9, 0.0, 0, 1.6, 0.45, 2.0), 'y > 0.42')
        self.fails('crypt.door.a', shapes.box(0.9, 0.0, 0, 1.6, 0.3, 3.5), 'z > 3.4')
        self.fails('crypt.door.a', shapes.box(0.9, 0.0, 0, 1.7, 0.3, 2.0), 'x > 1.6')

    def test_a_triangle_crossing_the_way_through_fails_though_its_corners_do_not(self):
        crossing = [((-1.0, 0.1, 1.0), (1.0, 0.1, 1.0), (1.0, 0.1, 1.2))]
        self.assertTrue(broken('crypt.door.a', crossing))

    def test_pillar_base(self):
        self.passes('crypt.pillar.base', shapes.box(-0.55, -0.55, 0, 0.55, 0.55, 0.25)
                    + shapes.box(-0.35, -0.35, 0.25, 0.35, 0.35, 0.6))
        self.fails('crypt.pillar.base', shapes.box(-0.6, -0.5, 0, 0.5, 0.5, 0.2), '±0.55')
        self.fails('crypt.pillar.base', shapes.box(-0.4, -0.3, 0.3, 0.3, 0.3, 0.5), '±0.35')
        self.fails('crypt.pillar.base', shapes.box(-0.3, -0.3, 0, 0.3, 0.3, 0.65), 'z > 0.6')

    def test_pillar_shaft(self):
        self.passes('crypt.pillar.shaft', shapes.cylinder((0, 0, 0), (0, 0, 1), 0.35))
        self.fails('crypt.pillar.shaft', shapes.cylinder((0, 0, 0), (0, 0, 1), 0.4), '±0.35')
        self.fails('crypt.pillar.shaft', shapes.cylinder((0, 0, 0), (0, 0, 1.1), 0.3), 'z > 1')

    def test_pillar_capital(self):
        self.passes('crypt.pillar.capital', shapes.box(-0.7, -0.7, 0, 0.7, 0.7, 0.7))
        self.fails('crypt.pillar.capital', shapes.box(-0.75, -0.7, 0, 0.7, 0.7, 0.5), '±0.7')
        self.fails('crypt.pillar.capital', shapes.box(-0.5, -0.5, 0, 0.5, 0.5, 0.75), 'z > 0.7')

    def test_wall_base_and_shaft(self):
        self.passes('crypt.wall.base', shapes.box(-0.8, 0, 0, 0.8, 0.3, 2.4) + shapes.box(-1.0, 0, 2.4, 1.0, 0.6, 2.6))
        self.fails('crypt.wall.base', shapes.box(-0.5, 0, 0, 0.5, 0.35, 1.0), 'y 0.3')
        self.fails('crypt.wall.base', shapes.box(-0.9, 0, 0, 0.5, 0.2, 1.0), '|x| 0.8')
        self.fails('crypt.wall.base', shapes.box(-0.5, 0, 2.5, 0.5, 0.65, 2.8), 'past y 0.6')
        self.passes('crypt.wall.shaft', shapes.box(-0.8, 0, 0, 0.8, 0.3, 1))
        self.fails('crypt.wall.shaft', shapes.box(-0.5, 0, 0, 0.5, 0.31, 1), 'shaft spans it')

    def test_wall_cap_hangs_from_the_least_ceiling(self):
        self.passes('crypt.wall.cap', shapes.box(-1.2, 0, 0, 1.2, 0.5, 0.4))
        tall = shapes.box(-0.5, 0, 0, 0.5, 0.5, 1.2)
        self.fails('crypt.wall.cap', tall, 'below z 0.4')
        self.passes('sanctum.wall.cap', tall)
        self.fails('crypt.wall.cap', shapes.box(-0.5, 0, 0, 0.5, 0.65, 0.4), 'y 0.6')

    def test_feature(self):
        self.passes('crypt.feature.a', shapes.box(-0.8, -0.2, 0, 0.8, 0.3, 3.0))
        self.fails('crypt.feature.a', shapes.box(-0.85, 0, 0, 0.8, 0.3, 2.0), 'x < -0.8')
        self.fails('crypt.feature.b', shapes.box(-0.5, 0, 0, 0.5, 0.3, 3.1), 'z > 3')

    def test_ceiling_hangs_by_the_least_ceiling(self):
        self.passes('crypt.ceiling.a', under_dome(shapes.cone((0, 0, 0), (0, 0, -0.8), 0.3)))
        self.fails('crypt.ceiling.a', shapes.cone((0, 0, 0), (0, 0, -0.9), 0.3), 'hangs at most 0.8')
        self.passes('caverns.ceiling.b', shapes.cone((0, 0, 0), (0, 0, -1.9), 0.3))
        self.fails('crypt.ceiling.c', shapes.box(-0.2, -0.2, -0.3, 0.2, 0.2, 0.1), 'z > 0')
        self.fails('crypt.ceiling.b', shapes.box(-1.7, -0.1, -0.3, 1.6, 0.1, 0), 'x < -1.6')

    def test_a_ceiling_piece_under_a_dome_or_a_vault_keeps_near_its_origin(self):
        arms = shapes.box(-0.9, -0.1, -0.2, 0.9, 0.1, 0)
        self.fails('sanctum.ceiling.c', arms, 'x > 0.8')
        self.fails('halls.ceiling.a', shapes.box(-0.1, -0.85, -0.2, 0.1, 0.1, 0), 'y < -0.8')
        self.passes('crypt.ceiling.b', under_dome(shapes.box(-0.8, -0.8, -0.2, 0.8, 0.8, 0)))
        self.passes('cells.ceiling.c', arms)
        self.passes('caverns.ceiling.a', arms)

    def test_a_ceiling_piece_under_a_dome_or_a_vault_keeps_under_the_smallest_domes_curve(self):
        boss = shapes.box(-0.4, -0.4, -0.2, 0.4, 0.4, 0)
        self.fails('halls.ceiling.a', boss, "smallest dome's curve")
        self.passes('halls.ceiling.a', under_dome(boss))
        lifted = [[((x, y, z + 0.003), uv) for (x, y, z), uv in face] for face in under_dome(boss)]
        self.fails('crypt.ceiling.b', lifted, "smallest dome's curve")
        self.passes('cells.ceiling.a', boss)
        self.passes('caverns.ceiling.c', boss)

    def test_the_smallest_dome_is_the_pages(self):
        path = os.path.join(HERE, '..', '..', 'client', 'src', 'game', 'dungeonCeilings.ts')
        with open(path) as file:
            source = file.read()
        dome = float(source.split('const RISE_M = {')[1].split('dome:')[1].split('}')[0])
        share = float(source.split('const RISE_SHARE =')[1].split(';')[0])
        self.assertEqual(envelope.DOME_RADIUS_M, catalog.CELL_M)
        self.assertAlmostEqual(envelope.DOME_RISE_M, min(dome, envelope.DOME_RADIUS_M * share))

    def test_floor(self):
        self.passes('crypt.floor.b', shapes.box(-1.6, -1.6, -0.2, 1.6, 1.6, 0.05))
        self.fails('crypt.floor.a', shapes.box(-1.7, -1.0, 0, 1.0, 1.0, 0.03), 'x < -1.6')

    def test_sconce(self):
        plate = shapes.box(-0.06, 0, -0.25, 0.06, 0.03, 0.05) + shapes.box(-0.02, 0.03, -0.17, 0.02, 0.29, -0.13)
        cup = shapes.box(-0.06, 0.29, -0.15, 0.06, 0.41, -0.07)
        self.passes('crypt.sconce', plate + cup)
        self.fails('crypt.sconce', plate, 'nothing holds')
        self.fails('crypt.sconce', plate + cup + shapes.box(-0.02, 0.33, -0.07, 0.02, 0.37, 0.1), 'flame')
        self.fails('crypt.sconce', plate + cup + shapes.box(-0.25, 0, 0, 0.2, 0.03, 0.05), 'x < -0.2')
        self.fails('crypt.sconce', plate + shapes.box(-0.06, 0.29, -0.15, 0.06, 0.45, -0.07), 'y > 0.42')

    def test_portal_and_exit(self):
        posts = shapes.box(0.75, 0, 0, 1.05, 0.18, 2.6) + shapes.box(-1.05, 0, 0, -0.75, 0.18, 2.6)
        backing = shapes.box(-1, -0.5, 0, 1, 0, 3)
        self.passes('crypt.portal', posts + shapes.box(-1.05, 0, 2.6, 1.05, 0.18, 2.9) + backing)
        self.fails('crypt.exit', posts + shapes.box(-0.5, 0, 1.0, 0.5, 0.1, 1.2), "code's face")
        self.fails('crypt.exit', posts + shapes.box(-1.05, 0, 2.6, 1.05, 0.18, 3.2), 'z > 3.1')
        self.fails('crypt.portal', shapes.box(1.0, 0, 0, 1.35, 0.18, 2.6), 'x > 1.3')

    def test_stair_head(self):
        posts = shapes.box(1.25, 0, 0, 1.6, 0.3, 2.9) + shapes.box(-1.6, 0, 0, -1.25, 0.3, 2.9)
        self.passes('crypt.stair.head', posts + shapes.box(-1.6, 0, 2.9, 1.6, 0.3, 3.2))
        self.fails('crypt.stair.head', posts + shapes.box(-1.6, 0, 2.85, 1.6, 0.3, 3.2), 'way up the flight')
        self.fails('crypt.stair.head', shapes.box(1.25, -0.05, 0, 1.6, 0.3, 2.9), 'y < 0')
        self.fails('crypt.stair.head', shapes.box(1.25, 0, 0, 1.6, 0.35, 2.9), 'y > 0.3')
        self.fails('crypt.stair.head', shapes.box(-1.6, 0, 2.9, 1.6, 0.3, 3.25), 'z > 3.2')

    def test_stair_side_spans_its_wall(self):
        self.passes('crypt.stair.side', shapes.box(-1.6, 0, -0.3, 1.6, 0.15, 0.45))
        self.fails('crypt.stair.side', shapes.box(-1.6, 0, -0.3, 1.6, 0.2, 0.45), 'y > 0.15')
        self.fails('crypt.stair.side', shapes.box(-1.6, 0, -0.35, 1.6, 0.15, 0.45), 'z < -0.3')
        self.fails('crypt.stair.side', shapes.box(-1.5, 0, -0.3, 1.6, 0.15, 0.45), 'whole edge')

    def test_balustrade_is_the_rules_solid(self):
        self.passes('crypt.balustrade', shapes.box(-1.6, 0, 0, 1.6, 0.25, 1.0))
        self.fails('crypt.balustrade', shapes.box(-1.6, 0, 0, 1.6, 0.25, 1.05), 'z > 1')
        self.fails('crypt.balustrade', shapes.box(-1.6, -0.02, 0, 1.6, 0.25, 1.0), 'y < 0')
        self.fails('crypt.balustrade', shapes.box(-1.6, 0, 0, 1.2, 0.25, 1.0), 'whole edge')

    def test_a_kit_piece_over_its_own_kind_of_budget_fails(self):
        floor = [corner_at((0, 0, 0))]
        self.assertTrue(any('300 a floor.a' in problem for problem in broken('crypt.floor.a', floor * 301)))
        self.assertFalse(any('triangles, over' in problem for problem in broken('crypt.floor.a', floor * 300)))
        self.assertEqual(envelope.kit_budget('door.b'), 1500)
        self.assertEqual(envelope.kit_budget('pillar.capital'), 750)
        self.assertEqual(envelope.kit_budget('ceiling.c'), 600)
        self.assertEqual(envelope.kit_budget('stair.side'), 150)

    def test_the_way_through_a_door_is_the_rules_doorway(self):
        rules = os.path.join(HERE, '..', '..', 'crates', 'dungeon', 'src', 'dungeon.rs')
        with open(rules) as file:
            line = next(line for line in file if line.startswith('pub const DOORWAY_HALF_M'))
        self.assertEqual(float(line.split('=')[1].strip(' ;\n')), envelope.DOORWAY_HALF_M)

    def test_the_portals_torches_stand_clear_of_its_arch_inside_their_cell(self):
        rules = os.path.join(HERE, '..', '..', 'crates', 'dungeon', 'src', 'torches.rs')
        with open(rules) as file:
            line = next(line for line in file if 'const PORTAL_TORCH_M' in line)
        along = float(line.split('=')[1].strip(' ;\n'))
        clear = along - envelope.SCONCE_HALF_M - envelope.ARCH_HALF_M
        self.assertGreaterEqual(clear, envelope.PORTAL_CLEAR_M - 1e-9)
        self.assertLess(along, catalog.CELL_M / 2)

    def test_an_unknown_module_fails(self):
        self.assertTrue(broken('crypt.nothing', [corner_at((0, 0, 0))]))


class LandmarkEnvelopes(unittest.TestCase):
    def test_a_landmark_keeps_to_its_footprint(self):
        landmark = catalog.landmark('mines.collapse')
        found = broken('mines.collapse', footprint_floor(landmark) + [corner_at((-0.1, 3.0, 0.01))])
        self.assertTrue(any('footprint' in problem for problem in found), found)

    def test_a_landmark_keeps_under_its_styles_least_ceiling(self):
        for module, top, fails in (('crypt.collapsed-vault', 3.15, True), ('halls.fallen-chandelier', 3.15, False)):
            landmark = catalog.landmark(module)
            found = broken(module, footprint_floor(landmark) + [corner_at((3.2, 3.2, top))])
            self.assertEqual(any('least ceiling' in problem for problem in found), fails, (module, found))

    def test_a_triangle_spanning_the_walk_zone_between_solids_fails(self):
        landmark = catalog.landmark('caverns.stone-teeth')
        beam = [((1.2, 1.2, 1.0), (5.2, 1.4, 1.0), (5.2, 1.4, 1.2))]
        found = broken('caverns.stone-teeth', footprint_floor(landmark) + beam)
        self.assertTrue(any('span the walk zone' in problem for problem in found), found)

    def test_geometry_over_one_solid_or_out_of_the_walk_zone_passes(self):
        landmark = catalog.landmark('caverns.stone-teeth')
        solids = [face for x0, y0, x1, y1, top in landmark['solids'] for face in shapes.box(x0, y0, 0, x1, y1, top)]
        rug = shapes.box(0, 0, -0.05, 6.4, 6.4, 0.05) + shapes.box(0, 0, -1.0, 6.4, 6.4, -0.5)
        high = [((0.5, 0.5, 2.2), (5.9, 0.5, 2.2), (5.9, 5.9, 2.3))]
        self.assertEqual(broken('caverns.stone-teeth', triangles(solids + rug) + high), [])

    def test_a_landmark_draws_its_own_floor(self):
        landmark = catalog.landmark('crypt.bone-pit')
        half = footprint_floor(landmark)[:1]
        found = broken('crypt.bone-pit', half)
        self.assertTrue(any('floor is open' in problem for problem in found), found)

    def test_a_landmark_floor_sunk_or_raised_where_a_body_stands_is_open(self):
        landmark = catalog.landmark('caverns.stone-teeth')
        floor = footprint_floor(landmark)
        for lift in (-0.5, 3.0):
            moved = [tuple((x, y, z + lift) for x, y, z in corners) for corners in floor]
            found = broken('caverns.stone-teeth', moved)
            self.assertTrue(any('floor is open' in problem for problem in found), (lift, found))
        self.assertFalse(any('floor is open' in problem for problem in broken('caverns.stone-teeth', floor)))

    def test_a_landmark_floor_meets_the_rooms_at_its_edge_or_is_skirted(self):
        landmark = catalog.landmark('caverns.stone-teeth')
        width, depth = (cells * catalog.CELL_M for cells in landmark['cells'])
        for low, top, fails in ((0.0, 0.01, True), (-0.02, 0.01, True), (-0.05, -0.01, True), (-0.05, 0.01, False),
                                (-0.05, 0.0, False), (0.0, 0.001, False)):
            found = broken('caverns.stone-teeth', triangles(shapes.box(0, 0, low, width, depth, top)))
            self.assertEqual(any('edge' in problem for problem in found), fails, (low, top, found))
        raised = [tuple((x, y, 0.01) for x, y, _ in corners) for corners in footprint_floor(landmark)]
        found = broken('caverns.stone-teeth', raised)
        self.assertTrue(any('edge' in problem for problem in found), found)

    def test_still_waters_edge_meets_a_bank_at_or_over_it(self):
        def square(x0, y0, x1, y1, z):
            return [((x0, y0, z), (x1, y0, z), (x1, y1, z)), ((x0, y0, z), (x1, y1, z), (x0, y1, z))]

        def frame(inner):
            low, high = 3.2 - inner, 3.2 + inner
            return (square(0, 0, 6.4, low, 0) + square(0, high, 6.4, 6.4, 0) + square(0, low, low, high, 0)
                    + square(high, low, 6.4, high, 0))

        water = square(2.0, 2.0, 4.4, 4.4, -0.1)
        # The shore falls to a foot below the water just past its edge: the trench shows under the edge.
        trench = frame(1.4) + square(1.8, 1.8, 4.6, 4.6, -0.3)
        found = envelope.problems('caverns.still-lake', trench + water, water=water)
        self.assertTrue(any('still water' in problem for problem in found), found)
        # A bank the water runs under closes it.
        bank = frame(1.0) + square(2.2, 2.2, 4.2, 4.2, -0.3)
        self.assertEqual(envelope.problems('caverns.still-lake', bank + water, water=water), [])
        # A kit piece's puddle lies on the room's floor, which runs under it, so its edge shows no void.
        puddle = square(-0.5, -0.5, 0.5, 0.5, 0.01)
        self.assertEqual(envelope.problems('caverns.floor.b', puddle, water=puddle), [])
        # Two sheets at different heights meeting along one line leave the drop between them open.
        upper, lower = square(2.0, 2.0, 3.2, 4.4, -0.1), square(3.2, 2.0, 4.4, 4.4, -0.3)
        steps = frame(1.0) + square(2.2, 2.2, 4.2, 4.2, -0.4) + upper + lower
        found = envelope.problems('caverns.still-lake', steps, water=upper + lower)
        self.assertTrue(any('still water' in problem for problem in found), found)
        # Water that runs on down a face of its own, a falling sheet, shows water under its edge.
        falling = [((3.2, 2.0, -0.1), (3.2, 4.4, -0.1), (3.2, 4.4, -0.3)), ((3.2, 2.0, -0.1), (3.2, 4.4, -0.3),
                                                                          (3.2, 2.0, -0.3))]
        wet = upper + falling + lower
        self.assertEqual(envelope.problems('caverns.still-lake', steps + falling, water=wet), [])

    def test_a_landmark_floor_off_the_rooms_over_a_solid_at_its_edge_passes(self):
        rest = [face for x0, y0, x1, y1 in ((0, 0, 0.6, 3.2), (5.8, 0, 6.4, 3.2), (0.6, 1.2, 5.8, 3.2))
                for face in shapes.box(x0, y0, -0.01, x1, y1, 0)]
        hearth = shapes.box(0.6, 0, 0, 5.8, 1.2, 0.01)
        self.assertEqual(broken('halls.great-hearth', triangles(rest + hearth)), [])
        wider = shapes.box(0.2, 0, 0, 5.8, 1.2, 0.01)
        self.assertTrue(any('edge' in problem for problem in broken('halls.great-hearth', triangles(rest + wider))))


def read_pack(data):
    """A reader of the pack written from its format alone, apart from export.py: header, vertices and indices."""
    length = struct.unpack_from('<I', data, 0)[0]
    header = json.loads(data[4:4 + length].decode())
    start = 4 + length
    vertex_count = sum(module['vertexCount'] for module in header['modules'])
    index_count = sum(module['indexCount'] for module in header['modules'])
    vertices = [struct.unpack_from('<3f4b2f4B', data, start + 28 * index) for index in range(vertex_count)]
    indices = struct.unpack_from(f'<{index_count}I', data, start + 28 * vertex_count)
    assert len(data) == start + 28 * vertex_count + 4 * index_count, 'bytes left over'
    modules = {}
    for module in header['modules']:
        own = vertices[module['vertexStart']:module['vertexStart'] + module['vertexCount']]
        order = indices[module['indexStart']:module['indexStart'] + module['indexCount']]
        assert all(index < module['vertexCount'] for index in order), 'an index past its module'
        modules[module['name']] = [[own[index] for index in order[at:at + 3]] for at in range(0, len(order), 3)]
    return header, modules


class PassageEnvelopes(unittest.TestCase):
    def test_a_passage_piece_keeps_to_its_size_from_its_middle_and_may_sink_its_foot(self):
        self.assertEqual(broken('passage.reliquary', [corner_at((0.0, 0.0, -0.2))]), [])
        found = broken('passage.reliquary', [corner_at((0.0, 0.0, -0.4))])
        self.assertTrue(any('reach z < -0.3' in problem for problem in found), found)
        found = broken('passage.reliquary', [corner_at((0.75, 0.0, 0.5))])
        self.assertTrue(any('reach x > 0.7' in problem for problem in found), found)

    def test_nothing_in_the_walk_zone_but_over_a_box_or_a_disc(self):
        self.assertEqual(broken('passage.lamp', [corner_at((0.5, 0.5, 1.0)), corner_at((0.0, -3.5, 2.0))]), [])
        found = broken('passage.lamp', [corner_at((2.0, 0.0, 1.0))])
        self.assertTrue(any('walk zone' in problem for problem in found), found)
        # A lamp over the plinth, above head height, needs no solid.
        self.assertEqual(broken('passage.lamp', [corner_at((0.0, 0.0, 3.0))]), [])

    def test_a_long_triangle_across_the_walk_zone_is_caught_at_its_middle(self):
        found = broken('passage.mouth.open', [((-1.0, 0.0, 1.0), (1.0, 0.0, 1.0), (0.0, 0.0, 1.1))])
        self.assertTrue(any('walk zone' in problem for problem in found), found)

    def test_the_lamps_stones_stand_on_its_ring_as_the_passages_rules_stand_them(self):
        stones = catalog.PASSAGE_MODULES['passage.lamp']['discs']
        self.assertEqual(len(stones), 5)
        for number, (x, y, radius, top) in enumerate(stones):
            turn = math.radians(72 * number)
            self.assertAlmostEqual(x, 3.5 * math.sin(turn), places=3)
            self.assertAlmostEqual(y, -3.5 * math.cos(turn), places=3)
            self.assertEqual((radius, top), (0.5, 2.2))


class Pack(unittest.TestCase):
    def corners(self, faces, part):
        return [[(point, shapes.normal_of(list(corners)), (point[0], point[2]), part) for point in corners]
                for corners in triangles(faces)]

    def test_a_pack_round_trips(self):
        door = self.corners(shapes.box(0.9, 0, 0, 1.6, 0.3, 2.3), catalog.PARTS.index('trim'))
        pit = self.corners(shapes.cylinder((3.2, 3.2, 0), (3.2, 3.2, 0.7), 2.0), catalog.PARTS.index('bone'))
        data = export.pack('crypt', [('crypt.door.a', door), ('crypt.bone-pit', pit)])
        self.assertEqual((4 + struct.unpack_from('<I', data)[0]) % 4, 0)
        header, modules = read_pack(data)
        self.assertEqual((header['format'], header['style'], header['parts']), (1, 'crypt', list(catalog.PARTS)))
        self.assertEqual([module['name'] for module in header['modules']], ['crypt.door.a', 'crypt.bone-pit'])
        self.assertEqual(header['modules'][0]['bounds'], [0.9, 0, 0, 1.6, 0.3, 2.3])
        self.assertEqual(header['modules'][1]['indexStart'], header['modules'][0]['indexCount'])
        for name, wrote in (('crypt.door.a', door), ('crypt.bone-pit', pit)):
            read = modules[name]
            self.assertEqual(len(read), len(wrote))
            for got, want in zip(read, wrote):
                for vertex, (position, normal, uv, part) in zip(got, want):
                    for value, expected in zip(vertex[0:3] + vertex[7:9], position + uv):
                        self.assertAlmostEqual(value, expected, places=5)
                    for value, expected in zip(vertex[3:6], normal):
                        self.assertAlmostEqual(value / 127, expected, delta=0.01)
                    self.assertEqual(vertex[6], 0)
                    self.assertEqual(vertex[9:], (part, 0, 0, 0))
        self.assertEqual(export.read_header(data)['style'], 'crypt')

    @unittest.skipUnless(os.environ.get('DUNGEON_MODULES'), "set DUNGEON_MODULES to a build's --out folder")
    def test_a_builds_packs_read_whole_and_hold_every_module_in_order(self):
        for style in catalog.PACKS:
            with open(os.path.join(os.environ['DUNGEON_MODULES'], f'{style}.modules'), 'rb') as file:
                header, modules = read_pack(file.read())
            self.assertEqual((header['style'], list(modules)), (style, catalog.required(style)))
            water = catalog.PARTS.index('water')
            for name, read in modules.items():
                found = envelope.problems(name, [[vertex[0:3] for vertex in corners] for corners in read],
                                          water=[[vertex[0:3] for vertex in corners] for corners in read
                                                 if corners[0][9] == water])
                self.assertEqual(found, [])

    def test_a_pack_refuses_a_part_past_the_parts_and_an_empty_module(self):
        with self.assertRaises(ValueError):
            export.pack('crypt', [('crypt.door.a', self.corners(shapes.box(0, 0, 0, 1, 1, 1), len(catalog.PARTS)))])
        with self.assertRaises(ValueError):
            export.pack('crypt', [('crypt.door.a', [])])


def volume(faces):
    """The volume a closed mesh holds, positive when its faces wind outward."""
    return sum(shapes.dot(a, shapes.cross(b, c)) for a, b, c in triangles(faces)) / 6


class Shapes(unittest.TestCase):
    def test_a_cylinders_u_runs_round_it_in_metres_and_its_v_up_it(self):
        faces = shapes.cylinder((0, 0, 0), (0, 0, 2), 0.5, sides=24)
        sides = [face for face in faces if abs(shapes.normal_of([point for point, _ in face])[2]) < 0.5]
        us = [uv[0] for face in sides for _, uv in face]
        self.assertAlmostEqual(max(us) - min(us), 24 * 2 * 0.5 * math.sin(math.pi / 24), places=6)
        self.assertAlmostEqual(max(us) - min(us), 2 * math.pi * 0.5, delta=0.01)
        for face in sides:
            for point, uv in face:
                self.assertAlmostEqual(uv[1], point[2], places=6)

    def test_a_flat_upright_face_has_v_up_and_u_rightward(self):
        north = shapes.box(0, 0, 0, 1, 1, 1)[2]
        for (x, _, z), (u, v) in north:
            self.assertAlmostEqual(v, z)
            self.assertAlmostEqual(u, -x)

    def test_every_shape_is_closed_and_wound_outward(self):
        made = {
            'box': shapes.box(0, 0, 0, 1, 0.5, 0.3),
            'bevelled box': shapes.bevelled_box(0, 0, 0, 1, 0.5, 0.3, bevel=0.05, wear=0.01, seed='a'),
            'cone': shapes.cone((0, 0, 0), (0.3, 0.2, -1), 0.2),
            'lathe': shapes.lathe([(0, 0.6), (0.15, 0.6), (0.1, 0.5), (0.25, 0.3), (0.2, 0), (0, 0)]),
            'ring': shapes.ring((0, 0, 1), 0.3, 0.03, axis=(0, 1, 0)),
            'outline xz': shapes.extrude_outline([(-1, 0), (1, 0), (1, 2), (0.5, 2), (0.5, 1), (-0.5, 1),
                                                  (-0.5, 2), (-1, 2)], 0, 0.3, 'xz'),
            'round arch': details.arch(0.8, 2.3, 0.2, 0, 0.3, stones=7, keystone=0.05),
            'pointed arch': details.arch(0.8, 2.0, 0.2, 0, 0.3, shape='pointed'),
            'segmental arch': details.arch(0.8, 2.0, 0.2, 0, 0.3, shape='segmental', rise=0.3, stones=5),
            'rock': details.rock(0, 0, 0, (0.5, 0.4, 0.3), seed='a', detail=2),
            'planks': details.planks((-0.7, 0, 0), (0.7, 0.05, 2.2), along='z', across='x', seed='d'),
            'stones': details.stones(-0.8, 0.8, 0, 1.2, seed='w')['stone'],
            'chain': details.chain(details.sag_path((0, 0, 2), (1, 0, 2), 0.3)),
            'rope': details.rope(details.helix((0, 0, 0.03), 0.1, 2, 0, radius_end=0.3), radius=0.03),
            'drape': details.drape(-0.6, 0.6, 2.5, 0.8, folds=3, ragged=0.1),
        }
        for name, faces in made.items():
            edges = {}
            for face in faces:
                points = [tuple(round(value, 6) for value in point) for point, _ in face]
                for a, b in zip(points, points[1:] + points[:1]):
                    edges[a, b] = edges.get((a, b), 0) + 1
            self.assertTrue(all(edges.get((b, a)) == count for (a, b), count in edges.items()), f'{name}: open')
            self.assertGreater(volume(faces), 0, name)

    def test_a_rock_fills_its_size_and_the_same_call_makes_the_same_rock(self):
        rock = details.rock(1, 2, 0.5, (0.6, 0.4, 0.3), seed='x')
        points = [point for face in rock for point, _ in face]
        for axis, (low, high) in enumerate(((0.7, 1.3), (1.8, 2.2), (0.5, 0.8))):
            self.assertAlmostEqual(min(point[axis] for point in points), low, places=6)
            self.assertAlmostEqual(max(point[axis] for point in points), high, places=6)
        self.assertEqual(rock, details.rock(1, 2, 0.5, (0.6, 0.4, 0.3), seed='x'))
        self.assertNotEqual(rock, details.rock(1, 2, 0.5, (0.6, 0.4, 0.3), seed='y'))

    def test_masonry_stays_in_its_box(self):
        points = [point for faces in details.stones(-0.8, 0.8, 0, 2.4, 0, 0.25, alt=0.5, seed='s').values()
                  for face in faces for point, _ in face]
        for axis, (low, high) in enumerate(((-0.8, 0.8), (0, 0.25), (0, 2.4))):
            self.assertGreaterEqual(min(point[axis] for point in points), low - 1e-9)
            self.assertLessEqual(max(point[axis] for point in points), high + 1e-9)


class Catalog(unittest.TestCase):
    def test_a_style_needs_every_kit_piece_but_those_it_leaves_and_its_three_landmarks(self):
        for style in catalog.STYLES:
            names = catalog.required(style)
            pieces = [piece for piece in catalog.PIECES if piece not in catalog.STYLES[style].get('leaves', ())]
            self.assertEqual(names[:len(pieces)], [f'{style}.{piece}' for piece in pieces])
            self.assertEqual(len(names), len(pieces) + 3)
            self.assertTrue(all(catalog.landmark(name)['style'] == style for name in names[len(pieces):]))
        self.assertNotIn('chalk.stair.head', catalog.required('chalk'), "a passage's style lays no flight")
        self.assertIn('crypt.stair.head', catalog.required('crypt'))
        self.assertEqual(catalog.piece_of('mines.wall.cap'), 'wall.cap')
        self.assertIsNone(catalog.piece_of('mines.collapse'))

    def test_the_passages_pack_holds_its_own_modules_and_no_style_holds_them(self):
        self.assertEqual(catalog.PACKS[-1], 'passage')
        names = catalog.required('passage')
        self.assertEqual(names, list(catalog.PASSAGE_MODULES))
        self.assertTrue(all(name.startswith('passage.') for name in names))
        self.assertTrue(all(catalog.piece_of(name) is None and catalog.landmark(name) is None for name in names))
        self.assertIn(catalog.PASSAGE_PICTURES, catalog.STYLES)


def as_packed(faces):
    """A shape's triangles as a pack holds a piece made of it: Blender's winding, its y mirrored, so each turns."""
    return [tuple(reversed(corners)) for corners in triangles(faces)]


class CC0Envelopes(unittest.TestCase):
    CONTRACT = {'size': [1.0, 2.0, 1.0], 'budget': 12, 'parts': ['stone']}
    STONE = catalog.PARTS.index('stone')

    def found(self, faces, parts=None, contract=None):
        packed = as_packed(faces)
        return envelope.cc0_problems('cc0.test', contract or self.CONTRACT, packed, parts or [self.STONE] * len(packed))

    def test_a_piece_within_its_size_seated_and_wound_outward_passes(self):
        self.assertEqual(self.found(shapes.box(-0.5, -0.4, 0, 0.5, 0.4, 0.9)), [])

    def test_a_piece_past_its_size_or_filling_no_side_of_it_is_refused(self):
        self.assertIn('not within its size', self.found(shapes.box(-0.52, -0.4, 0, 0.52, 0.4, 0.9))[0])
        self.assertIn('not within its size', self.found(shapes.box(-0.4, -0.4, 0, 0.4, 0.4, 0.9))[0])
        self.assertEqual(self.found(shapes.box(-0.505, -0.4, 0, 0.505, 0.4, 0.9)), [], 'within 2%')

    def test_a_piece_off_its_foot_or_its_middle_is_refused(self):
        self.assertIn('not at 0, 0, 0', self.found(shapes.box(-0.5, -0.4, 0.1, 0.5, 0.4, 1.0))[0])
        self.assertIn('not at 0, 0, 0', self.found(shapes.box(-0.4, -0.4, 0, 0.6, 0.4, 0.9))[0])

    def test_a_piece_over_its_budget_is_refused(self):
        contract = dict(self.CONTRACT, budget=11)
        self.assertIn('over its budget of 11', self.found(shapes.box(-0.5, -0.4, 0, 0.5, 0.4, 0.9), None, contract)[0])

    def test_every_part_a_piece_names_is_worn_and_none_other(self):
        box = shapes.box(-0.5, -0.4, 0, 0.5, 0.4, 0.9)
        contract = dict(self.CONTRACT, parts=['stone', 'iron'])
        self.assertEqual(self.found(box, None, contract), ['cc0.test: no face in iron, a part it names'])
        wood = [self.STONE] * 11 + [catalog.PARTS.index('wood')]
        self.assertEqual(self.found(box, wood), ['cc0.test: a face in wood, a part it does not name'])

    def test_a_piece_wound_inward_is_refused(self):
        inward = [tuple(reversed(corners)) for corners in as_packed(shapes.box(-0.5, -0.4, 0, 0.5, 0.4, 0.9))]
        found = envelope.cc0_problems('cc0.test', self.CONTRACT, inward, [self.STONE] * len(inward))
        self.assertEqual(len(found), 1)
        self.assertIn('wind inward', found[0])

    def test_each_loose_piece_winds_about_its_own_middle_so_an_open_one_far_below_another_passes(self):
        # A lidless bin on the floor and a block hung high above: about the whole's middle the bin's faces hold less
        # than nothing, about its own they hold the bin.
        bin_, block = shapes.box(-0.5, -0.4, 0, 0.5, 0.4, 0.2)[1:], shapes.box(-0.1, -0.1, 2.0, 0.1, 0.1, 2.1)
        contract = dict(self.CONTRACT, size=[1.0, 2.0, 3.0], budget=40)
        self.assertEqual(self.found(bin_ + block, None, contract), [])
        turned = [tuple(reversed(corners)) for corners in as_packed(bin_)] + as_packed(block)
        found = envelope.cc0_problems('cc0.test', contract, turned, [self.STONE] * len(turned))
        self.assertEqual(found, ['cc0.test: 1 of its loose pieces wind inward (one a volume of -0.1333 m³ about its '
                                 'middle)'])

    @unittest.skipUnless(os.environ.get('DUNGEON_MODULES'), "set DUNGEON_MODULES to a build's --out folder")
    def test_a_builds_cc0_pack_reads_whole_and_holds_every_module_in_order_within_its_envelope(self):
        with open(os.path.join(os.environ['DUNGEON_MODULES'], 'cc0.modules'), 'rb') as file:
            header, modules = read_pack(file.read())
        self.assertEqual((header['style'], list(modules)), ('cc0', catalog.required('cc0')))
        self.assertEqual(len(modules), len(catalog.CC0_MODULES))
        for name, read in modules.items():
            found = envelope.cc0_problems(name, catalog.CC0_MODULES[name],
                                          [[vertex[0:3] for vertex in corners] for corners in read],
                                          [corners[0][9] for corners in read])
            self.assertEqual(found, [])


COLLADA = '''<?xml version="1.0"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
  <asset><unit meter="0.01"/><up_axis>Y_UP</up_axis></asset>
  <library_materials><material id="m1" name="Stone"/></library_materials>
  <library_geometries><geometry id="g"><mesh>
    <source id="p"><float_array id="pa" count="9">0 0 0 100 0 0 0 100 0</float_array>
      <technique_common><accessor source="#pa" count="3" stride="3"/></technique_common></source>
    <vertices id="v"><input semantic="POSITION" source="#p"/></vertices>
    <polylist material="sym" count="1"><input semantic="VERTEX" source="#v" offset="0"/>
      <input semantic="NORMAL" source="#n" offset="1"/><vcount>3</vcount><p>0 0 1 0 2 0</p></polylist>
  </mesh></geometry></library_geometries>
  <library_visual_scenes><visual_scene id="s">
    <node name="Rock"><translate>0 0 200</translate><rotate>0 1 0 90</rotate><instance_geometry url="#g">
      <bind_material><technique_common><instance_material symbol="sym" target="#m1"/></technique_common>
      </bind_material></instance_geometry></node>
    <node><instance_geometry url="#g"/></node>
  </visual_scene></library_visual_scenes>
</COLLADA>'''


class CC0Files(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.folder)

    def entry(self, data, name='pick.zip', **more):
        return dict(id='pick', url=f'https://maker.test/{name}', file=name, sha256=hashlib.sha256(data).hexdigest(),
                    size=len(data), **more)

    def test_a_collada_is_read_placed_by_its_nodes_in_metres_and_z_up_with_its_materials(self):
        path = os.path.join(self.folder, 'rock.dae')
        with open(path, 'w') as file:
            file.write(COLLADA)
        (rock, placed), (unnamed, bare) = cc0_dae.read(path)
        self.assertEqual((rock, unnamed), ('Rock', None))
        # A quarter turn about y takes x to -z, then the node moves 200 cm along z; z up, a file's z is -y.
        corners, material = placed[0]
        for got, want in zip(corners, [(0, -2, 0), (0, -1, 0), (0, -2, 1)]):
            for value, expected in zip(got, want):
                self.assertAlmostEqual(value, expected, places=9)
        self.assertEqual(material, 'Stone')
        self.assertEqual([material for _, material in bare], ['sym'])
        self.assertEqual(bare[0][0][1], (1.0, -0.0, 0.0))

    def test_the_mirror_sends_only_what_r2_lacks_each_checked_and_named_by_its_hash(self):
        held, lacked = self.entry(b'held'), self.entry(b'lacked', name='lacked.7z')
        answers = {('HEAD', r2.PUBLIC + cc0_mirror.key_of(held)): 200, ('GET', lacked['url']): 200}
        asked, sent = [], []

        def fetch(method, url, data=None, kind=None):
            asked.append((method, url))
            return answers.get((method, url), 404), b'lacked'

        def put(data, folder, extension, kind):
            sent.append((data, folder, extension))
            return f'{folder}/{hashlib.sha256(data).hexdigest()}.{extension}'

        keys = cc0_mirror.mirror([held, lacked], fetch, put)
        self.assertEqual(keys, [f"dungeon/cc0/{held['sha256']}.zip", f"dungeon/cc0/{lacked['sha256']}.7z"])
        self.assertEqual(sent, [(b'lacked', 'dungeon/cc0', '7z')])
        self.assertNotIn(('GET', held['url']), asked, 'what R2 holds is not downloaded')

    def test_a_file_not_as_the_manifest_says_stops_the_mirror_naming_it_before_it_is_sent(self):
        wrong = self.entry(b'expected')
        with self.assertRaises(SystemExit) as stop:
            cc0_mirror.mirror([wrong], lambda method, url, *rest: (404 if method == 'HEAD' else 200, b'other'),
                              lambda *args: self.fail('sent'))
        self.assertIn('pick:', str(stop.exception))

    def test_an_itch_upload_is_fetched_through_the_link_its_page_form_gives(self):
        entry = dict(self.entry(b'pack', via='itch'), url='https://maker.itch.io/pack/file/7')
        answers = {('GET', 'https://maker.itch.io/pack'): b'<input name="csrf_token" value="t0k" />',
                   ('POST', 'https://maker.itch.io/pack/file/7?source=game_download'): b'{"url": "https://cdn.test/p"}',
                   ('GET', 'https://cdn.test/p'): b'pack'}
        posted = []

        def fetch(method, url, data=None, kind=None):
            if method == 'POST':
                posted.append(data)
            return (200, answers[(method, url)]) if (method, url) in answers else (404, b'')

        self.assertEqual(cc0_mirror.download(entry, fetch), b'pack')
        self.assertEqual(posted, [b'csrf_token=t0k'])

    def test_a_pick_comes_from_a_folder_by_its_hash_checked_and_its_members_unpacked(self):
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, 'w') as packed:
            packed.writestr('a/rock.obj', 'v 0 0 0\n')
            packed.writestr('other.txt', 'not asked for')
        data = archive.getvalue()
        entry = self.entry(data)
        with open(os.path.join(self.folder, f"{entry['sha256']}.zip"), 'wb') as file:
            file.write(data)
        self.assertEqual(cc0_files.fetched(entry, self.folder), data)
        paths = cc0_files.unpacked(entry, data, ['a/rock.obj'], os.path.join(self.folder, 'out'))
        with open(paths['a/rock.obj']) as file:
            self.assertEqual(file.read(), 'v 0 0 0\n')
        self.assertFalse(os.path.exists(os.path.join(self.folder, 'out', 'other.txt')))
        with self.assertRaises(SystemExit):
            cc0_files.unpacked(entry, data, ['a/none.obj'], os.path.join(self.folder, 'again'))
        with self.assertRaises(SystemExit):
            cc0_files.fetched(dict(entry, size=1), self.folder)

    def slimmed(self, order, deflated):
        """crystals-lowpoly's entry and a zip of the build's two members and another, in `order`, packed as asked."""
        archive = io.BytesIO()
        kind = zipfile.ZIP_DEFLATED if deflated else zipfile.ZIP_STORED
        with zipfile.ZipFile(archive, 'w', kind) as packed:
            for name in order:
                packed.writestr(zipfile.ZipInfo(name, date_time=(2020, 5, 1, 12, 0, 0) if deflated else
                                                (2024, 1, 2, 3, 4, 6)), f'{name} in full\n' * 50, kind)
        data = archive.getvalue()
        return dict(self.entry(data, name='crystals.zip'), id='crystals-lowpoly'), data

    def test_a_zip_is_mirrored_as_its_slim_copy_the_same_bytes_however_its_source_was_packed(self):
        wanted, other = ['OBJ/crystal_1.obj', 'OBJ/crystal_18.obj'], 'Textures/crystal.png'
        self.assertEqual(cc0_mirror.members({'id': 'crystals-lowpoly'}), wanted)
        first, data = self.slimmed([other, *reversed(wanted)], True)
        second, again = self.slimmed([*wanted, other], False)
        self.assertNotEqual(data, again)
        kept = cc0_mirror.slim(first, data)
        self.assertEqual(kept, cc0_mirror.slim(second, again))
        with zipfile.ZipFile(io.BytesIO(kept)) as copy:
            self.assertEqual(copy.namelist(), wanted)
            self.assertEqual({(info.compress_type, info.date_time) for info in copy.infolist()},
                             {(zipfile.ZIP_STORED, cc0_mirror.STAMP)})
            self.assertEqual(copy.read(wanted[1]), b'OBJ/crystal_18.obj in full\n' * 50)
        entry = dict(first, slim={'sha256': hashlib.sha256(kept).hexdigest(), 'size': len(kept)})
        sent = []

        def put(data, folder, extension, kind):
            sent.append(data)
            return f'{folder}/{hashlib.sha256(data).hexdigest()}.{extension}'

        answer = lambda method, url, *rest: (404, b'') if method == 'HEAD' else (200, data)  # noqa: E731
        self.assertEqual(cc0_mirror.mirror([entry], answer, put), [f"dungeon/cc0/{entry['slim']['sha256']}.zip"])
        self.assertEqual(sent, [kept])
        with self.assertRaises(SystemExit) as stop:
            cc0_mirror.mirror([dict(entry, slim=dict(entry['slim'], size=1))], answer, put)
        self.assertIn('its slim copy', str(stop.exception))

    def test_a_file_over_what_r2_takes_in_one_request_is_refused_before_it_is_downloaded(self):
        big = dict(self.entry(b'big'), size=cc0_mirror.MOST_BYTES + 1)
        with self.assertRaises(SystemExit) as stop:
            cc0_mirror.mirror([big], lambda *args: self.fail('asked'), lambda *args: self.fail('sent'))
        self.assertIn('pick: 95000001 bytes', str(stop.exception))

    def test_a_pick_missing_from_the_folder_comes_from_the_mirror_and_is_kept_or_names_the_mirror_job(self):
        entry = self.entry(b'pick bytes')
        asked = []

        def fetch(method, url):
            asked.append(url)
            return 200, b'pick bytes'

        held = os.path.join(self.folder, 'held')
        self.assertEqual(cc0_files.fetched(entry, held, fetch), b'pick bytes')
        self.assertEqual(cc0_files.fetched(entry, held, fetch), b'pick bytes')
        self.assertEqual(asked, [r2.PUBLIC + cc0_mirror.key_of(entry)], 'the second build takes the kept copy')
        with self.assertRaises(SystemExit) as stop:
            cc0_files.fetched(self.entry(b'not yet'), held, lambda *args: (404, b''))
        self.assertIn('not mirrored yet', str(stop.exception))
        self.assertIn('CLOUDFLARE_TOKEN', str(stop.exception))

    def test_a_pick_that_is_one_file_is_written_whole_and_holds_no_member(self):
        entry = self.entry(b'blend', name='statue.blend')
        paths = cc0_files.unpacked(entry, b'blend', [None], os.path.join(self.folder, 'one'))
        with open(paths[None], 'rb') as file:
            self.assertEqual(file.read(), b'blend')
        with self.assertRaises(SystemExit):
            cc0_files.unpacked(entry, b'blend', ['a.obj'], os.path.join(self.folder, 'two'))


class CC0Manifest(unittest.TestCase):
    with open(os.path.join(catalog.CONTENT, 'cc0.json')) as file:
        MANIFEST = json.load(file)

    def test_the_fifty_picks_are_named_each_with_its_source_hash_and_licence(self):
        listed = self.MANIFEST['picks'] + self.MANIFEST['textures']
        self.assertEqual((len(self.MANIFEST['picks']), len(self.MANIFEST['textures'])), (47, 3))
        self.assertEqual(len({entry['id'] for entry in listed}), 50)
        for entry in listed:
            self.assertRegex(entry['sha256'], '^[0-9a-f]{64}$')
            self.assertGreater(entry['size'], 0)
            for key in ('name', 'source', 'author', 'page', 'licence', 'url', 'file'):
                self.assertTrue(entry[key], f"{entry['id']} names no {key}")
        for texture in self.MANIFEST['textures']:
            self.assertEqual(len(texture['pixels']), 2)
            self.assertGreaterEqual(texture['frames'], 1)

    def test_each_zip_the_build_reads_is_mirrored_slim_and_nothing_mirrored_is_over_what_r2_takes(self):
        for entry in self.MANIFEST['picks'] + self.MANIFEST['textures']:
            read = cc0_mirror.extension(entry) == 'zip' and cc0_mirror.members(entry)
            self.assertEqual('slim' in entry, bool(read), entry['id'])
            pin = cc0_mirror.pinned(entry)
            self.assertRegex(pin['sha256'], '^[0-9a-f]{64}$')
            self.assertLessEqual(pin['size'], cc0_mirror.MOST_BYTES, entry['id'])

    def test_each_pick_names_the_modules_made_of_it_and_each_module_its_pick(self):
        picks = cc0_files.picks(self.MANIFEST)
        self.assertEqual(len(picks), 47)
        for pick, entry in picks.items():
            made = [name for name, module in catalog.CC0_MODULES.items() if module['pick'] == pick]
            self.assertTrue(made, f'{pick} makes no module')
            self.assertEqual(entry['uses'], made)
            self.assertTrue(set(entry['styles']) <= set(catalog.STYLES))
            self.assertIn(entry['part'], catalog.PARTS)
            self.assertTrue(set(entry.get('parts', {}).values()) <= set(catalog.PARTS))
        for name, module in catalog.CC0_MODULES.items():
            self.assertTrue(name.startswith('cc0.'))
            self.assertIn(module['pick'], picks)
            self.assertTrue(module['parts'] and set(module['parts']) <= set(catalog.PARTS), name)
            self.assertTrue(all(side > 0 for side in module['size']) and len(module['size']) == 3, name)
            self.assertLessEqual(module['budget'], 4000, name)


if __name__ == '__main__':
    unittest.main()
