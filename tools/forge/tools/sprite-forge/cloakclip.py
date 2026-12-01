"""Where a leg shows through a cloak from behind: the composed strips of a still move, each cloak over the body (and
whatever else is worn under it), counted as the composer weighs them. Strips only, no render.

    python -I tools/sprite-forge/cloakclip.py --body male --strips <layers dir> [--looks forgeLooks.json] \\
        [--anims idle] [--views 3,4] [--under body] [--sheet out.png]

In each view seen from behind (3, the back three-quarters, and 4, the back; the views drawn mirrored are these
flipped), a texel inside the cloak's outline (its own edge left out) where a leg, knee or boot of a layer under it is
drawn over it (clipcheck.py `outer_wins`) is a leg through the cloak. Only its near panel counts: where its depth falls
`FAR` behind its own within `REACH` texels, the eye sees its far side past its hem, and a shin below the hem rightly
stands in front of that. It prints each cloak's count and exits 1 when any is above `--most`."""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clipcheck  # noqa: E402

LEGS = (4, 5, 7, 8)   # fit.py PIECE_OF: the thighs and shins, then the feet
FAR, REACH = 0.05, 2   # metres behind its own nearest within this many texels: the cloak's far side, not its panel
CLOAKS = ('casual_cloak', 'casual_cloak_hooded', 'casual_cloak_short', 'formal_cloak', 'formal_cloak_hooded')


def through(s, cloak, under, anim, view, key):
    """The texels of `under` legs drawn over `cloak` inside its outline, and the pair's frames on one canvas."""
    canvas, place = s.canvas([cloak, *under], anim)
    fo = s.frame(cloak, anim, view, key, canvas, place)
    inside = ndimage.binary_erosion(fo[0], iterations=clipcheck.EDGE)
    # its near panel alone: where its depth falls far behind its own near it, past its hem's or its edge's line, the
    # eye sees its far side under it, which a leg outside it rightly stands in front of
    lies = np.where(fo[0], fo[1], np.iinfo(np.int32).max)
    inside &= lies - ndimage.minimum_filter(lies, size=2 * REACH + 1) <= FAR * s.scale
    bad = np.zeros_like(inside)
    shown = fo[0].copy()
    frames = []
    for u in under:
        fi = s.frame(u, anim, view, key, canvas, place)
        frames.append(fi)
        lost = fi[0] & ~clipcheck.outer_wins(s, u, cloak, fi, fo)
        shown &= ~lost
        bad |= inside & lost & np.isin(fi[2], LEGS)
    return bad, (shown,) + fo[1:], frames


def picture(bad, fo, frames, scale=3):
    """The cloak and what is under it as composed, the legs through it in magenta."""
    img = np.zeros(fo[0].shape + (3,), np.uint8) + 58
    for fi in frames:
        img[fi[0]] = fi[3][fi[0]]
    img[fo[0]] = fo[3][fo[0]]
    img[bad] = (255, 0, 255)
    h, w = bad.shape
    return Image.fromarray(img).resize((w * scale, h * scale), Image.NEAREST)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--body', default='male')
    ap.add_argument('--strips', default=clipcheck.STRIPS)
    ap.add_argument('--looks', default=clipcheck.LOOKS)
    ap.add_argument('--anims', default='idle')
    ap.add_argument('--views', default='3,4')
    ap.add_argument('--under', default='body')
    ap.add_argument('--cloaks', default=','.join(f'{c}_drape' for c in CLOAKS))
    ap.add_argument('--most', type=int, default=0, help='texels a frame may show through and still pass')
    ap.add_argument('--sheet', default='')
    args = ap.parse_args()
    s = clipcheck.Strips(json.load(open(args.looks)), args.body, args.strips)
    under = args.under.split(',')
    worst, tiles = 0, []
    for anim in args.anims.split(','):
        for cloak in args.cloaks.split(','):
            if s.strip(cloak, anim) is None:
                print(f'{args.body} {anim} {cloak}: no strip')
                continue
            frames = len(s.own['anims'][anim]['frames']) if isinstance(s.own['anims'][anim]['frames'], list) \
                else s.own['anims'][anim]['frames']
            for view in map(int, args.views.split(',')):
                for key in range(frames):
                    bad, fo, fs = through(s, cloak, under, anim, view, key)
                    n = int(bad.sum())
                    worst = max(worst, n)
                    print(f'{args.body} {anim} {cloak} view {view} frame {key}: {n} leg texels through')
                    if args.sheet:
                        tiles.append(picture(bad, fo, fs))
    if tiles:
        w, h = sum(t.width for t in tiles), max(t.height for t in tiles)
        out = Image.new('RGB', (w, h), (40, 42, 48))
        x = 0
        for t in tiles:
            out.paste(t, (x, 0))
            x += t.width
        out.save(args.sheet)
    sys.exit(1 if worst > args.most else 0)


if __name__ == '__main__':
    main()
