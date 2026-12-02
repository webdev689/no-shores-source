"""Builds a derelict: one of the game's hulls drifting barren, stripped of her canvas, her masts snapped, holed, listing
and settled low, painted with the game's pictures, ready for tools/wreck/export_derelict.py.

    <python with bpy> tools/wreck/derelict.py <name> <out.blend> --sloop <the Sloop's source .blend>
        --shaped <the Sloop shaped at her size> --pictures <file>

bpy is Blender as a Python module (a Python 3.13 venv with `pip install bpy==5.3.0`); the shaped Sloop is what
tools/ships/shape_ship.py makes of her source with --scale 3; the pictures are the bytes
`node tools/ships/ship_pictures.ts <file>` writes. Each name is a hull and one of its looks, in LOOKS. Her list and
her settling are laid into her points, about her sound waterline at z 1.2, which stays the sea's height.
"""
import argparse
import math
import os
import random
import sys

import bpy  # noqa: I001 - Blender's own modules load once bpy has
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'ships'))
from build_ship import HULLS  # noqa: E402
from derelict_shape import (  # noqa: E402
    Shape, break_rail, breach, dismount, drop_pieces, over_side, spar, stump,
)
from paint_ship import GLASS, SLOTS, paint, picture_materials, read_pictures  # noqa: E402
from ship_details import build_details  # noqa: E402
from ship_fittings import build_fittings, place_guns  # noqa: E402
from ship_hull import Hull, build_hull  # noqa: E402
from ship_mesh import Piece  # noqa: E402
from ship_rig import build_rig  # noqa: E402
from wreck_ships import SEA_Z, meshes, move  # noqa: E402

# The Sloop's one mast, measured from her shaped model: its foot along her, its radius at her deck, and its rake.
SLOOP_MASTS = ({'x': -3.38, 'radius_m': 0.17, 'rake_deg': 2},)
# A spar, line or fitting whose top stands this far over her deck stood aloft, and went with her masts.
ALOFT_M = 3.0
# Each look, by name: each mast's stump over her deck, fore to aft, metres; her list (the side she lies down to, 1 port
# or -1 starboard, and degrees) and her trim (degrees, bow down); the share of her freeboard amidships she has settled;
# her fallen spar, its heel on her deck (x, a share of her half-beam to port) and its end over her rail at x on a side,
# or hung from a stump over her low side; her holes, at her waterline or through her rail, on her high side; her rails
# broken; the guns left lying on her deck (spot, turn and tip, degrees); and the seed of her splinters.
LOOKS = {
    'sloop-1': {'masts': (5.5,), 'list': (-1, 12), 'trim_deg': 1.5, 'settled': 0.4,
                'fallen': {'deck': ((-2.8, -0.55), (2.6, 1)), 'radius_m': 0.14},
                'holes': ({'x': (1.2, 3.2), 'at': 'waterline'}, {'x': (-7.4, -5.8), 'at': 'rail'}),
                'rails': ({'side': -1, 'x': (-6.5, -4.8)},), 'guns': (((-1.0, 0.3), 35, 90),), 'seed': 11},
    'sloop-2': {'masts': (4.2,), 'list': (1, 9), 'trim_deg': -1.0, 'settled': 0.45,
                'fallen': {'over': 0, 'radius_m': 0.13},
                'holes': ({'x': (-6.6, -4.6), 'at': 'waterline'}, {'x': (2.0, 3.4), 'at': 'rail'}),
                'rails': ({'side': 1, 'x': (0.8, 2.4)},), 'guns': (), 'seed': 12},
    'schooner-1': {'masts': (3.0, 8.5), 'list': (-1, 14), 'trim_deg': 1.0, 'settled': 0.35,
                   'fallen': {'over': 1, 'radius_m': 0.18},
                   'holes': ({'x': (-0.6, 1.6), 'at': 'waterline'}, {'x': (6.4, 7.8), 'at': 'rail'}),
                   'rails': ({'side': -1, 'x': (8.5, 10.0)}, {'side': 1, 'x': (-5.8, -4.4)}),
                   'guns': (((2.4, 0.35), 20, 85), ((-4.5, -0.3), -50, 95)), 'seed': 21},
    'schooner-2': {'masts': (9.0, 2.2), 'list': (1, 10), 'trim_deg': -2.0, 'settled': 0.5,
                   'fallen': {'deck': ((-6.6, 0.5), (-1.0, -1)), 'radius_m': 0.2},
                   'holes': ({'x': (-8.0, -5.8), 'at': 'waterline'}, {'x': (2.4, 3.8), 'at': 'rail'}),
                   'rails': ({'side': 1, 'x': (-4.6, -3.0)},), 'guns': (), 'seed': 22},
    'brig-1': {'masts': (10.0, 2.5), 'list': (1, 11), 'trim_deg': 0.8, 'settled': 0.4,
               'fallen': {'over': 0, 'radius_m': 0.2},
               'holes': ({'x': (1.0, 3.4), 'at': 'waterline'}, {'x': (-8.4, -6.8), 'at': 'rail'}),
               'rails': ({'side': 1, 'x': (-1.5, 0.2)},), 'guns': (((-6.0, -0.35), 25, 90),), 'seed': 31},
    'brig-2': {'masts': (3.0, 7.0), 'list': (-1, 15), 'trim_deg': -1.2, 'settled': 0.33,
               'fallen': {'deck': ((-1.4, -0.6), (5.0, 1)), 'radius_m': 0.22},
               'holes': ({'x': (-6.4, -4.0), 'at': 'waterline'}, {'x': (7.6, 9.2), 'at': 'rail'}),
               'rails': ({'side': -1, 'x': (-7.6, -6.0)},),
               'guns': (((1.8, 0.4), -30, 92), ((-6.8, 0.2), 60, 80)), 'seed': 32},
    'frigate-1': {'masts': (4.0, 11.0, 2.0), 'list': (-1, 8), 'trim_deg': 1.2, 'settled': 0.45,
                  'fallen': {'over': 1, 'radius_m': 0.26},
                  'holes': ({'x': (3.2, 6.0), 'at': 'waterline'}, {'x': (-9.0, -7.0), 'at': 'rail'}),
                  'rails': ({'side': -1, 'x': (6.0, 8.0)}, {'side': 1, 'x': (12.0, 13.0)}),
                  'guns': (((-6.0, 0.3), 15, 88), ((8.8, -0.35), -40, 95)), 'seed': 41},
    'frigate-2': {'masts': (12.0, 3.5, 1.0), 'list': (1, 13), 'trim_deg': -1.5, 'settled': 0.38,
                  'fallen': {'deck': ((-9.6, -0.55), (-3.0, 1)), 'radius_m': 0.28},
                  'holes': ({'x': (-4.2, -1.4), 'at': 'waterline'}, {'x': (9.0, 10.8), 'at': 'rail'}),
                  'rails': ({'side': 1, 'x': (-6.0, -4.0)},), 'guns': (), 'seed': 42},
}


def load(hull_name, collection, sloop, shaped):
    """Her sound model in her own frame: the Sloop's shaped model, or a hull built as the ships tool builds it. Gives
    her masts, and where her boat stands along her (the Sloop carries none)."""
    if hull_name == 'sloop':
        with bpy.data.libraries.load(shaped) as (source, wanted):
            wanted.objects = list(source.objects)
        for item in wanted.objects:
            if item is not None and item.type == 'MESH':
                item.data = item.data.copy()
                collection.objects.link(item)
        return SLOOP_MASTS, None
    hull = Hull(HULLS[hull_name])
    build_hull(hull, collection)
    build_rig(hull, collection)
    build_fittings(hull, collection)
    build_details(hull, collection)
    place_guns(hull, collection, sloop)
    # Her guns share one gun's mesh: each takes its own, so laying one over moves only it.
    for item in meshes(collection):
        if item.data.users > 1:
            item.data = item.data.copy()
    return hull.numbers['masts'], hull.numbers['boat_x_m']


def settling(look, shape):
    """How she lies: listed, trimmed and settled, about her sound waterline's middle."""
    side, degrees = look['list']
    sink = look['settled'] * (shape.floor(0.0) - SEA_Z)
    middle = Vector((0.0, 0.0, SEA_Z))
    turn = (Matrix.Rotation(math.radians(look['trim_deg']), 4, 'Y')
            @ Matrix.Rotation(math.radians(-side * degrees), 4, 'X'))
    return Matrix.Translation(middle - Vector((0, 0, sink))) @ turn @ Matrix.Translation(-middle)


def sea_on(placed, x, y):
    """The sea's height in her frame at (x, y), as she lies."""
    row = placed.row[2]
    return (SEA_Z - row[3] - row[0] * x - row[1] * y) / row[2]


def guns(collection, shape, kept):
    """Her guns are gone over the side but those `kept`, each laid over on her deck."""
    found = sorted((item for item in meshes(collection) if item.name.startswith('Cannon.')), key=lambda item: item.name)
    for number, (item, (spot, yaw, roll)) in enumerate(zip(found, kept), start=1):
        item.name = f'Gun.{number}'
        dismount(item, shape, spot, yaw, roll)
    for item in found[len(kept):]:
        bpy.data.objects.remove(item)


def strip(collection, shape, masts, tops, boat_x):
    """Takes her canvas, everything that stood aloft, the lines left hanging, and whatever hung on her masts above
    their stumps (`tops`, each stump's top), and her boat."""
    keep_parts = ('hull', 'deck')

    def gone(low, high, part, _faces):
        if part == 'sail':
            return True
        middle = (low + high) / 2
        if part not in keep_parts and high.z > shape.floor(middle.x) + ALOFT_M:
            return True
        # A boom, gaff or yard: bare of its canvas it would read as a sound rig.
        if part == 'spar' and high.x - low.x > 3 and low.z > shape.floor(middle.x) + 1.2 and middle.x < shape.fore:
            return True
        # A ratline or a line's end, with nothing left to hang from.
        if (part == 'iron' and (high - low).length < 3
                and low.z > shape.rail(middle.x, 1 if middle.y > 0 else -1) - 0.15):
            return True
        # Her boat, upturned on its chocks amidships, face by face: her people left in it.
        if (boat_x is not None and abs(middle.x - boat_x) < 2.0 and abs(middle.y) < 0.8
                and shape.floor(middle.x) + 0.25 < low.z and high.z < shape.floor(middle.x) + 1.0):
            return True
        for mast, top in zip(masts, tops, strict=True):
            reach = mast['radius_m'] + 0.6
            if (part not in keep_parts and low.z > top.z - 0.15 and low.x - reach < top.x < high.x + reach
                    and low.y - reach < 0 < high.y + reach):
                return True
        return False

    drop_pieces(collection, gone)


def build(name, out, sloop, shaped, pictures):
    look = LOOKS[name]
    hull_name = name.split('-')[0]
    rng = random.Random(look['seed'])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    collection = bpy.data.collections.new('Derelict')
    bpy.context.scene.collection.children.link(collection)
    masts, boat_x = load(hull_name, collection, sloop, shaped)
    for item in [item for item in collection.objects if item.type != 'MESH']:
        bpy.data.objects.remove(item)
    shape = Shape(collection)
    placed = settling(look, shape)
    low_side = look['list'][0]
    guns(collection, shape, look['guns'])
    wreck = Piece()
    tops = []
    for mast, height in zip(masts, look['masts'], strict=True):
        foot = (mast['x'], 0.0, shape.floor(mast['x']) - 0.1)
        tops.append(stump(wreck, foot, height, mast['radius_m'], mast['rake_deg'], rng))
    strip(collection, shape, masts, tops, boat_x)
    fallen = look['fallen']
    if 'over' in fallen:
        heel, end = over_side(shape, tops[fallen['over']], low_side, fallen['radius_m'],
                              lambda point: point.z < sea_on(placed, point.x, point.y) - 0.5)
    else:
        (x0, share), (x1, side) = fallen['deck']
        y0, y1 = share * shape.half_beam(x0), side * (shape.half_beam(x1) - 0.1)
        heel = Vector((x0, y0, shape.floor(x0, y0) + fallen['radius_m']))
        end = Vector((x1, y1, shape.rail(x1, side) + fallen['radius_m']))
        end += (end - heel).normalized() * 1.2
    spar(wreck, heel, end, fallen['radius_m'], rng)
    ends = [tuple(round(value, 2) for value in point) for point in (heel, end)]
    print(f'{name}: a spar fallen from {ends[0]} to {ends[1]}')
    for hole in look['holes']:
        x0, x1 = hole['x']
        middle = (x0 + x1) / 2
        side = -low_side
        if hole['at'] == 'waterline':
            sea = sea_on(placed, middle, side * shape.half_beam(middle))
            heights = (sea - 0.45, sea + 0.9)
        else:
            heights = (shape.floor(middle) - 0.7, shape.rail(middle, side) + 0.2)
        breach(collection, shape, wreck, {'side': side, 'x': (x0, x1), 'z': heights}, rng)
    for gap in look['rails']:
        break_rail(collection, shape, wreck, gap, rng)
    wreck.build('Wreck', collection)
    move(collection, placed)
    materials = picture_materials(read_pictures(pictures) if pictures else None)
    triangles = 0
    for item in meshes(collection):
        paint(item, materials)
        # No lantern burns aboard her, so no pane of hers glows: each is iron, dark as her empty hold.
        for polygon in item.data.polygons:
            if polygon.material_index == SLOTS.index(GLASS):
                polygon.material_index = SLOTS.index('iron')
            triangles += len(polygon.vertices) - 2
    bpy.context.scene['derelict_high_side'] = -low_side
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out), compress=True)
    print(f'{name}: about {triangles} triangles; saved {out}')


def main():
    arguments = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    arguments.add_argument('name', choices=sorted(LOOKS))
    arguments.add_argument('out')
    arguments.add_argument('--sloop', required=True, help="the Sloop's source .blend, for every ship's guns")
    arguments.add_argument('--shaped', required=True, help='the Sloop shaped at her size (tools/ships/shape_ship.py)')
    arguments.add_argument('--pictures')
    given = arguments.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
    build(given.name, given.out, os.path.abspath(given.sloop), os.path.abspath(given.shaped), given.pictures)


if __name__ == '__main__':
    main()
