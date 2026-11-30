"""Draw one of the forge's beasts as the game's figure strips, without touching tools/forge/. Run from tools/forge/
with Blender's module:

    python -I ../beasts/render.py --beast rat --out <folder> [--moves idle,walk] [--samples 32]

Writes `<out>/<beast>/body_<beast>_<move>.png` and its `_z` twin, and `<out>/forgeLooks.json`, which marks the body a
beast so the publish gives it no skin."""
import argparse
import json
import os
import sys
import tempfile

sys.dont_write_bytecode = True   # nothing written beside the forge's code
for redirect in ('FORGE_KEYS', 'FORGE_FITTED', 'FORGE_LOOKS'):   # the forge's own homes for them are never used here
    os.environ.pop(redirect, None)
HERE = os.path.dirname(os.path.abspath(__file__))
FORGE = os.path.abspath(os.path.join(HERE, '..', 'forge'))
SPRITE_FORGE = os.path.join(FORGE, 'tools', 'sprite-forge')
sys.path[:0] = [HERE, os.path.join(SPRITE_FORGE, 'beasts'), SPRITE_FORGE]

import bpy  # noqa: E402
import numpy as np  # noqa: E402

import beastfit  # noqa: E402
import beastforge  # noqa: E402
import beastshape  # noqa: E402
import fit  # noqa: E402
import forge  # noqa: E402
import moves  # noqa: E402
import stage  # noqa: E402

# Each beast's spec (its archive in the forge), and its work frame: wide enough for the scorpion side on, with room
# under the ground for what reaches toward the eye.
SPECS = {'rat': 255, 'bat': 258, 'spider': 261, 'scorpion': 275}
WORK = {'rat': (300, 200), 'bat': (360, 240), 'spider': (320, 200), 'scorpion': (320, 200)}
# Each beast's size against the forge's: the scorpion about 2 m from claw to sting, the forge's near 4.8 m
# (Wildlife's decision), so no taller than the spider.
SIZE = {'scorpion': 0.42}
BELOW = 40
DEPTH_BASE, DEPTH_SCALE = -3.0, 10000.0   # as layers.py: a depth from -3 m to 3.5 m in tenths of a millimetre
PART = 1   # the part of the body every texel shows: the game reads none


def lie(beast, cloud, pose, share):
    """The pose lowered `1 - share` of the way from where it is posed to lying with its lowest point on the ground."""
    low = float(cloud.mesh(pose)[0][:, 2].min())
    pose.root_loc.z -= low * (1.0 - share)
    return pose


def frame_of(beast, cloud, name, anim, frame, view, tmp):
    """One frame of a move from a view, rendered and graded, cut to what it draws: (colour, depth, x0, y0, part), or
    None where it draws nothing."""
    pose = beast.kind.pose_for(anim, frame, -45.0 * view, {})
    if anim == 'death':
        pose = lie(beast, cloud, pose, moves.HEIGHT[name][frame])
    beast.place(pose)
    stage.set_lights(beastforge.lights_for(pose.yaw))
    work = stage.render_rgba(tmp)
    v, t, c = cloud.mesh(pose)
    px, py, depth = fit.project(v, 1.0)
    ids, zs = fit.rasterize(px, py, depth, t, c, stage.WORK_W, stage.WORK_H, with_depth=True)
    if forge.GRADE:
        work = forge.grade_frame(work, ids, cloud.names)
    on = work[..., 3] > 0
    if not on.any():
        return None
    hole = on & np.isinf(zs)
    if hole.any():   # an edge the render softens past the raster: the depth beside it
        from scipy import ndimage
        dist, (iy, ix) = ndimage.distance_transform_edt(np.isinf(zs), return_indices=True)
        zs = np.where(hole & (dist <= 3), zs[iy, ix], zs)
    zs = np.where(on & np.isinf(zs), DEPTH_BASE, zs)
    ys, xs = np.nonzero(on)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    cut = (slice(y0, y1), slice(x0, x1))
    return work[cut], zs[cut], int(x0), int(y0), np.where(on[cut], PART, 0).astype(np.uint8)


def cell_of(rows):
    """The move's cell round every view's frames, the root on its middle column (layers.py's reckoning)."""
    boxes = [(x0, y0, x0 + w.shape[1], y0 + w.shape[0]) for row in rows for got in row if got
             for w, _, x0, y0, _ in [got]]
    rx, ry = stage.ROOT_PX
    half = max(max(rx - b[0], b[2] - 1 - rx) for b in boxes) + 1
    top, low = min(b[1] for b in boxes), max(b[3] for b in boxes) - 1
    return [2 * half + 1, low - top + 1], [half, ry - top]


def strip(rows, cell, root):
    """Each view's frames laid a row a view and a cell a frame: the colour, and the depth in red and green with the
    part in blue (layers.py `strip`)."""
    cw, ch = cell
    rx, ry = stage.ROOT_PX
    rgba = np.zeros((ch * len(rows), cw * max(len(r) for r in rows), 4), np.uint8)
    zimg = np.zeros_like(rgba)
    for v, row in enumerate(rows):
        for f, got in enumerate(row):
            if got is None:
                continue
            work, zs, x0, y0, part = got
            cx, cy = x0 - (rx - root[0]), y0 - (ry - root[1])
            h, w = work.shape[:2]
            at = (slice(v * ch + cy, v * ch + cy + h), slice(f * cw + cx, f * cw + cx + w))
            mine = work[..., 3] > 0
            d = np.where(mine, np.clip(np.round((zs - DEPTH_BASE) * DEPTH_SCALE), 0, 65535), 0).astype(np.uint32)
            rgba[at] = np.where(mine[..., None], work, rgba[at])
            z = zimg[at]
            z[..., 0] = np.where(mine, d >> 8, z[..., 0])
            z[..., 1] = np.where(mine, d & 255, z[..., 1])
            z[..., 2] = np.where(mine, part, z[..., 2])
            z[..., 3] = np.where(mine, 255, z[..., 3])
    return rgba, zimg


def main():
    asked = argparse.ArgumentParser()
    asked.add_argument('--beast', required=True, choices=tuple(SPECS))
    asked.add_argument('--out', required=True)
    asked.add_argument('--moves', default='', help='the game moves to draw (idle, walk, ...); all by default')
    asked.add_argument('--samples', type=int, default=32)
    args = asked.parse_args()
    out = os.path.abspath(args.out)
    if os.path.commonpath([out, FORGE]) == FORGE:
        sys.exit(f'--out {args.out} is inside tools/forge/, which a beast render never writes into')
    name = args.beast
    wanted = [move for move in args.moves.split(',') if move] or list(moves.MOVES[name])
    unknown = set(wanted) - set(moves.MOVES[name])
    if unknown:
        sys.exit(f'{name} has no move {sorted(unknown)}: its moves are {list(moves.MOVES[name])}')
    spec_path = os.path.join(SPRITE_FORGE, 'beasts', 'specs', f'{SPECS[name]}.json')
    spec, tables = beastforge.read_spec(spec_path)
    beastforge.load_tables(tables)   # its shape, tints, grade and lights; its view's elevation stays the figures'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    stage.ELEVATION, stage.PX_PER_M = 8.0, 62.0 * beastshape.SHAPE['scale'] * SIZE.get(name, 1.0)
    stage.setup(args.samples)
    stage.resize(*WORK[name], below=BELOW)
    beast = beastforge.Beast(spec['beast'])
    moves.register(name, beast.kind)
    cloud = beastfit.Cloud(beast, beastfit.material_ids(beast))
    cloud.scale = 1.0   # the stage's pixels a metre already hold the fitted size
    folder = os.path.join(out, name)
    os.makedirs(folder, exist_ok=True)
    tmp = os.path.join(tempfile.mkdtemp(), 'f.png')
    index_path = os.path.join(out, 'forgeLooks.json')
    index = {}
    if os.path.exists(index_path):
        with open(index_path) as file:
            index = json.load(file)
    body = index.setdefault('bodies', {}).setdefault(name, {'anims': {}, 'layers': {'body': []}})
    for move in wanted:
        anim, frames = moves.MOVES[name][move]
        rows = [[frame_of(beast, cloud, name, anim, f, v, tmp) for f in range(frames)] for v in range(5)]
        cell, root = cell_of(rows)
        rgba, zimg = strip(rows, cell, root)
        own = f'{name}_{move}'
        stage.write_png(os.path.join(folder, f'body_{own}.png'), rgba)
        stage.write_png(os.path.join(folder, f'body_{own}_z.png'), zimg)
        body['anims'][own] = {'frames': frames, 'cell': cell, 'root': root}
        if own not in body['layers']['body']:
            body['layers']['body'].append(own)
        print(f'{own}: {frames} frames, cell {cell}, root {root}', flush=True)
    index['depth'] = {'base': DEPTH_BASE, 'scale': DEPTH_SCALE}
    index['beasts'] = sorted(set(index.get('beasts', [])) | {name})
    with open(index_path, 'w') as file:
        json.dump(index, file, indent=1)


if __name__ == '__main__':
    main()
