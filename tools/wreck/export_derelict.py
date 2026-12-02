"""Exports a derelict built by tools/wreck/derelict.py to the game's ship mesh, as tools/ships/export_ship.py writes a
ship's, and stages it for R2 under its hash.

    R2_STAGE=<folder> <python with bpy> tools/wreck/export_derelict.py /path/to/derelict.blend <name>

It prints her manifest entry on one line, `{"<name>": {...}}`, for content/ships/ships.json's `derelicts` once the
stage is published. Her waterline is the sea's height her list and settling were laid about (z 1.2 in her model, 0
in her mesh), measured round her hull alone, so a spar trailing in the sea is no part of it. She has no sails, guns
to fire or lanterns, so her entry names none.
"""
import argparse
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
sys.path.insert(0, TOOLS)
sys.path.insert(0, os.path.join(TOOLS, 'ships'))
from export_ship import HULL_PARTS, PARTS, boxes, mesh_bytes, moved, triangles, waterline, wound_outward  # noqa: E402
from r2 import OCTET, put  # noqa: E402

SEA_Z = 1.2


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('blend', help='the derelict .blend, an absolute path')
    parser.add_argument('name', help="the derelict's name, e.g. sloop-1: its hull, then its look")
    args = parser.parse_args()
    # Only staged, never uploaded from here: the workflow's publishing job sends the stage.
    if not os.environ.get('R2_STAGE'):
        sys.exit('set R2_STAGE to the folder to stage the mesh in')
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    faces = list(triangles(bpy.context.evaluated_depsgraph_get()))
    outward = wound_outward(faces)
    if outward < 0.99:
        sys.exit(f'only {outward:.1%} of the faces are wound outward')
    hull = [corners for corners in faces if PARTS[corners[0][3]] in HULL_PARTS]
    size, (middle_x, middle_y) = waterline(hull, SEA_Z)
    offset = (-middle_x, -middle_y, -SEA_Z)
    struck = boxes(bpy.context.evaluated_depsgraph_get(), offset)
    header, mesh = mesh_bytes(args.name, moved(faces, offset), size)
    key = put(mesh, 'ships', 'mesh', OCTET)
    print(f"{args.name}: {header['indices'] // 3} triangles, {len(mesh)} bytes, {key}")
    entry = {'mesh': key, 'of': args.name.split('-')[0], 'waterline': size, 'boxes': {'hull': struck['hull']}}
    print(json.dumps({args.name: entry}, separators=(',', ':')))


if __name__ == '__main__':
    main()
