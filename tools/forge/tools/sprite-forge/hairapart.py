"""Hair drawn apart from itself: in each cell of a hair layer's strips (each view, each frame), any texels of the hair
cut off from the rest of it, as a braid hung clear of the head is. What is tied to the head starts on it: the cap,
what falls from it and what is tied to it touch in every view. No Blender; it reads the strips layers.py wrote.

    python -I tools/sprite-forge/hairapart.py public/art/studio/forge/layers/male/hair_warrior_idle.png ...
    python -I tools/sprite-forge/hairapart.py --check

Each strip is `<out>/<body>/<layer>_<anim>.png`, its cell read from the index (forgeLooks.json) the same run wrote. It prints each cell
with a piece apart (its view, its frame, the row down to which it is apart, the pieces' sizes in texels) and exits 1
if there is one."""

import argparse
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
INDEX = os.path.join(HERE, '..', '..', 'src', 'systems', 'studioArt', 'forgeLooks.json')
VIEWS = 5
LEAST = 2   # a piece this small or smaller is a stray texel of the edge's shading, not hair hung apart


def apart(alpha, cell):
    """Each cell of a strip's coverage (`alpha`, views down and frames across, `cell` its width and height) whose
    hair is ever in more than one piece, read down from its top: a braid that starts apart from the head is apart
    even where it touches the hair lower down. (view, frame, the row it is apart down to, the pieces' sizes there,
    largest first)."""
    w, h = cell
    out = []
    for v in range(alpha.shape[0] // h):
        for f in range(alpha.shape[1] // w):
            on = alpha[v * h:(v + 1) * h, f * w:(f + 1) * w] > 0
            for row in range(h):
                parts, _ = ndimage.label(on[:row + 1], np.ones((3, 3), bool))
                sizes = sorted(np.bincount(parts.ravel())[1:].tolist(), reverse=True)
                if len(sizes) > 1 and sizes[1] > LEAST:
                    out.append((v, f, row, sizes))
                    break
    return out


def cell_of(index, body, layer, anim):
    B = index['bodies'][body]
    c = B['cells'].get(layer, {}).get(anim) or B['anims'][anim]
    return c['cell'], c['frames']


def check():
    a = np.zeros((2 * VIEWS, 6), np.uint8)
    a[0, :] = a[1, 1] = 255   # one view's hair, in one piece
    assert apart(a, (6, 2)) == []
    a[3, 0:2], a[3, 4:6] = 255, 255   # the next view's in two
    assert apart(a, (6, 2)) == []   # each of two texels: no larger than a stray
    a[2, 0:2], a[2, 4:6] = 255, 255
    assert apart(a, (6, 2)) == [(1, 0, 1, [4, 4])], apart(a, (6, 2))   # a braid's four texels apart
    a[3, 0:2] = 0
    assert apart(a, (3, 2)) == []   # two frames across, each in one piece
    b = np.zeros((VIEWS * 4, 3), np.uint8)
    b[0, 0] = b[0, 2] = b[1, 0] = b[1, 2] = b[2, 0] = b[2, 2] = b[3, :] = 255   # a braid that starts apart, joined at its foot
    assert apart(b, (3, 4)) == [(0, 0, 2, [3, 3])], apart(b, (3, 4))
    print('hairapart: check passed')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('strips', nargs='*')
    ap.add_argument('--index', default=INDEX)
    ap.add_argument('--check', action='store_true', help='its own check, on made-up strips')
    args = ap.parse_args()
    if args.check:
        check()
        return 0
    index = json.load(open(args.index))
    bad = 0
    strips = [p for p in args.strips if not p.endswith('_z.png')]   # the depth beside each strip: no coverage of its own
    for path in strips:
        body = os.path.basename(os.path.dirname(os.path.abspath(path)))
        stem = os.path.basename(path)[:-len('.png')]
        anims = index['bodies'][body]['anims']
        anim = max((a for a in anims if stem.endswith('_' + a)), key=len, default=None)
        if anim is None:
            sys.exit(f'{path}: its name ends in no move the index knows')
        layer = stem[:-len(anim) - 1]
        alpha = np.asarray(Image.open(path).convert('RGBA'))[..., 3]
        (w, h), frames = cell_of(index, body, layer, anim)
        if alpha.shape != (VIEWS * h, frames * w):   # drawn in another cell than the index says: read it from its run
            sys.exit(f'{path}: {alpha.shape[1]}x{alpha.shape[0]}, but the index lays it {frames}x{w} by {VIEWS}x{h}')
        for v, f, row, sizes in apart(alpha, (w, h)):
            bad += 1
            print(f'{path}: view {v} frame {f}: down to row {row} in {len(sizes)} pieces, {sizes} texels')
    print(f'hairapart: {len(strips)} strips, {bad} cells apart')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
