"""Exports the cabin every ship opens into (tools/ships/build_cabin.py, painted by tools/ships/paint_ship.py) to the
game's mesh, and publishes the model and the mesh to R2, as tools/ships/export_ship.py does a ship.

    <python with bpy> tools/ships/export_cabin.py /path/to/Cabin.blend [--dry-run]

Its frame is a ship's as the manifest holds one (x toward her bow, y to starboard, z up, its floor at 0), which is
the world's frame of the cabin's room on the page (`client/src/game/decor/dwellings.ts`: its bow east, its port north).
The manifest's `cabin` names its mesh and its source, and where `Cabin.Inside` and `Cabin.Exit` stand. With --dry-run
it writes `cabin.mesh` into the working folder and uploads nothing.
"""
import argparse
import json
import os
import sys

import bpy  # noqa: I001 - Blender's own modules load once bpy has

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from deck import MANIFEST, write_manifest  # noqa: E402
from export_ship import mesh_bytes, triangles, wound_outward  # noqa: E402
from r2 import PUBLIC, published, put  # noqa: E402

# Its size as the mesh's header holds a ship's waterline: its length and width at its floor, nothing under it.
SIZE = {'level_m': 0.0, 'length_m': 10.0, 'beam_m': 6.4, 'draught_m': 0.0}


def marker(name):
    """Where an empty of the cabin's stands, in the manifest's frame."""
    found = bpy.data.objects.get(name)
    if found is None:
        sys.exit(f'the cabin has no {name}: build it with tools/ships/build_cabin.py')
    at = found.matrix_world.translation
    return [round(at.x, 4), round(-at.y, 4), round(at.z, 4)]


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('blend', help='the painted cabin, an absolute path')
    parser.add_argument('--dry-run', action='store_true', help='write cabin.mesh here and upload nothing')
    args = parser.parse_args()
    bpy.ops.wm.open_mainfile(filepath=args.blend)
    faces = list(triangles(bpy.context.evaluated_depsgraph_get()))
    outward = wound_outward(faces)
    if outward < 0.99:
        sys.exit(f'only {outward:.1%} of the faces are wound outward: recalculate the normals in Blender (Shift+N)')
    header, mesh = mesh_bytes('cabin', faces, SIZE)
    print(json.dumps(header), f'{len(mesh) / 2 ** 20:.2f} MiB')
    if args.dry_run:
        with open('cabin.mesh', 'wb') as file:
            file.write(mesh)
        return
    with open(args.blend, 'rb') as file:
        source = put(file.read(), 'sources', 'blend', 'application/octet-stream')
    shape = put(mesh, 'ships', 'mesh', 'application/octet-stream')
    manifest = {'base': PUBLIC, 'ships': {}}
    if os.path.exists(MANIFEST):
        with open(MANIFEST) as file:
            manifest = json.load(file)
    manifest['cabin'] = {'mesh': shape, 'source': source, 'inside': marker('Cabin.Inside'), 'exit': marker('Cabin.Exit')}
    for key in (shape, source):
        published(manifest, key)
    write_manifest(manifest)
    print(f'cabin: mesh {shape}, source {source}; manifest written to {MANIFEST}')


if __name__ == '__main__':
    main()
