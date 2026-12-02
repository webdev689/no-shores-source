"""Renders a derelict from tools/wreck/derelict.py on a flat sea at her waterline, small, to check how she reads: from
her high side broadside on, and from three-quarters ahead on her low side, where her deck shows.

    <python with bpy> tools/wreck/derelict_pictures.py <derelict.blend> <out prefix> [--size <pixels wide>]

It writes `<out prefix>broadside.png` and `<out prefix>bow.png`.
"""
import argparse
import math
import os
import sys

import bpy
from mathutils import Vector

SEA_Z = 1.2


def look_from(scene, at, target, lens):
    camera = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))
    camera.data.lens = lens
    camera.data.clip_end = 2000
    camera.location = at
    camera.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    return camera


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('blend')
    parser.add_argument('prefix')
    parser.add_argument('--size', type=int, default=480)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else None)
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
    scene = bpy.context.scene
    high = scene.get('derelict_high_side', 1)
    points = [item.matrix_world @ vertex.co for item in scene.objects if item.type == 'MESH'
              for vertex in item.data.vertices]
    length = max(point.x for point in points) - min(point.x for point in points)
    middle = Vector(((max(point.x for point in points) + min(point.x for point in points)) / 2, 0, SEA_Z + 3))
    bpy.ops.mesh.primitive_plane_add(size=4000, location=(0, 0, SEA_Z))
    sea = bpy.context.active_object
    water = bpy.data.materials.new('sea')
    water.use_nodes = True
    shader = water.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (0.03, 0.09, 0.12, 1)
    shader.inputs['Roughness'].default_value = 0.25
    sea.data.materials.append(water)
    world = bpy.data.worlds.new('sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.62, 0.7, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    scene.world = world
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), 0, math.radians(30 if high > 0 else 150))
    scene.collection.objects.link(sun)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.device = 'CPU'
    scene.render.resolution_x = args.size
    scene.render.resolution_y = args.size * 9 // 16
    scene.render.film_transparent = False
    distance = length * 1.25
    views = {
        'broadside': (middle + Vector((0, high * distance, 2.0)), middle),
        'bow': (middle + Vector((distance * 0.75, -high * distance * 0.55, distance * 0.28)), middle),
    }
    for name, (at, target) in views.items():
        look_from(scene, at, target, 35)
        scene.render.filepath = os.path.abspath(f'{args.prefix}{name}.png')
        bpy.ops.render.render(write_still=True)
        print(f'rendered {scene.render.filepath}')


if __name__ == '__main__':
    main()
