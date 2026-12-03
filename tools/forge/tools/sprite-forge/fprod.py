"""The Fishing Rod in first person, held: the rod of lifetools.py (`rod`: its cord-wrapped grip, its iron cap and spool,
the cane tapering to its tip, bent as each pose asks) in the right fist, the arm every first-person hand wears
(fparm.py) closed round its grip, the rod running on past the fist to its tip. Drawn as held things are
(fpheldforge.py): the rod alone, and the hands alone in the bare glove or any armour set, cut where the rod lies
nearer the eye, so the game lays the gauntlets worn over it as the flask's. Its poses are the rod's own, keyed by hand
for fptools.py (specs/ROD-fit.json, copied as RODHELD-fit.json), so its tip lands where theirs does.

    python -I tools/sprite-forge/fprod.py --spec tools/sprite-forge/specs/RODHELD.json --grade    # the rod's grade
    python -I tools/sprite-forge/fpheldforge.py --spec tools/sprite-forge/specs/RODHELD.json \\
        --out public/art/studio/forge/held --objects

The part's space: the root the fist's middle on the grip's axis, +Z up the rod to its tip, its bend toward +X."""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # run as a script, the forge's modules beside it
import fparm  # noqa: E402
import fpguns  # noqa: E402
import fptorch  # noqa: E402
import lifetools  # noqa: E402
import rodskins  # noqa: E402

OWN = ('axehead', 'rodwood', 'cord', 'line')
CLASSES = {'rodwood': 1, 'cord': 1, 'line': 1}
SHEETS = ()
# the grip's butt kept short behind the fist and its spool left off, so a rod held upright shows no cord or wound
# line below the fist
SHAPE = {'focal': 200.0, 'aspect': 1.0, **fpguns.ARM, **lifetools.ROD, 'grip_tilt': -10.0, 'grip_len': 0.1,
         'spool': 0.0}
# the way the forearm leaves the wrist at rest, in the part's space; and in every pose, in the eye's (+X right, +Y away,
# +Z up): down and to the right and back toward the eye, so the arm always runs off the screen's bottom right corner
# however far the rod is drawn back or bowed
FORE = np.array([1.0, 0.0, 0.0])
FORE_SEEN = np.array([0.55, -0.45, -0.7])


def length(S, part=None):
    """The fist to the rod's tip: what a pose aims along."""
    return S['rod_len']


def fore(S, pose=None):
    """The way the forearm leaves the wrist in the part's space: `FORE_SEEN` brought into the pose's part frame and
    laid square to the grip, or `FORE` at rest."""
    if not pose:
        return FORE
    import fpstage
    M, _ = fpstage.pose_matrix(pose, S, length(S))
    side = M[:3, :3].T @ fpguns._unit(FORE_SEEN)
    side[2] = 0.0
    return fpguns._unit(side)


def _arm(S):
    """The left arm closed round the grip (fptorch.arm, the torch's fist) and the way its forearm runs from the wrist to
    the elbow; laid as a right one by fpguns._laid."""
    v, q, m = fptorch.arm(S, {'l_tilt': S['grip_tilt']}, S['grip_r'], OWN)
    elbow, wrist = fptorch._marks_of(fptorch.grip_shape(S, S['grip_r']), v)
    return v, q, m, fpguns._unit(v[elbow].mean(axis=0) - v[wrist].mean(axis=0))


def scene(S, pose=None):
    """The rod at the pose's bend and the right arm round its grip, in the part's space: (vertices, triangles,
    material a triangle among fptorch.mats(armour, OWN))."""
    bend = {j[0]: (pose or {}).get(j[0], j[4]) for j in lifetools.ROD_JOINTS}
    rv, rq, rm = lifetools.rod({**S, **bend})
    arm = fpguns._laid(_arm(S), np.zeros(3), np.array([0.0, 0.0, 1.0]), fore(S, pose), 0.0, mirror=True)
    return fptorch._join([(rv, rq, rm + len(fparm.mats())), arm])


def part(S):
    return scene(S)


def posed(v, pose, S):
    """The rod made again at a pose's bend (its vertices are the rest's, one for one), the arm as it was."""
    out = scene(S, pose)[0]
    assert len(out) == len(v), "every pose keeps the rod's vertices"
    return out


def palette():
    """The rod's own materials (lifetools.py): the cane, the grip's cord and the line; its iron the axe's. In one of the
    Angler's skins (the shape's `rod_skin`), its cane, cord and iron in the skin's own (rodskins.py)."""
    import fpmodel
    own = lifetools.palette()
    plain = {name: own[name] for name in ('rodwood', 'cord', 'line')}
    skin = fpmodel.SHAPE.get('rod_skin', 'plain')
    if skin == 'plain':
        return plain
    # lit as the fitter lights every material (fpmodel._diffuse), so the grade maps its light, not a sheen's
    own = rodskins.materials(skin, 'rodwood', 'cord', 'axehead')
    return {**plain, **{name: fpmodel._diffuse(made) for name, made in own.items()}}


def variants(rec):
    """The plain rod, then each of the Angler's skins."""
    return ('plain', *rodskins.IDS)


def set_variant(S, variant):
    S['rod_skin'] = variant


def variant_grade(variant):
    """A skin's cane, grip and fittings graded onto its own colours (content/fishing/angler.json): the cane's and the
    grip's each channel mapped from the plain rod's raw light, share for share, onto a ramp from under a third of its
    colour in the shade to a little over it in the light; the fittings a metal in their own colours at the iron's
    brightness. The plain rod keeps the archive's grade."""
    if variant == 'plain':
        return {}
    import json
    table = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'specs', 'RODHELD-grade.json')))
    skin = rodskins.skin_of(variant)
    wood = table['rodwood']['rgb'][0][0]

    def ramp(src, colour):
        srgb = [int(colour[k:k + 2], 16) / 255 for k in (1, 3, 5)]
        share = [k / (len(src) - 1) for k in range(len(src))]
        return {'rgb': [[src, [round(min(255.0, 255 * c * (0.3 + 1.1 * s)), 2) for s in share]] for c in srgb]}
    srgb = [int(skin['fittings'][k:k + 2], 16) for k in (1, 3, 5)]
    # its fittings a metal in their own colours at the iron's brightness, as elven gold is
    shine = [[round(c * 0.15) for c in srgb], [round(c * 0.8) for c in srgb], [min(255, round(c * 1.25)) for c in srgb]]
    fittings = {**table['axehead'], 'colours': [[0, 128, 255], shine]}
    return {'rodwood': ramp(wood, skin['cane']), 'cord': ramp(wood, skin['grip']), 'axehead': fittings}


def object_name(rec, variant):
    """`Rod`, and a skin's `Rod<Skin>` (`brass_bound` as `RodBrassBound`)."""
    return 'Rod' + ('' if variant == 'plain' else ''.join(word.capitalize() for word in variant.split('_')))


def record_name(rec, r, variant):
    return r


def over(eye, scr, pose, part, frame):
    return scr


# the rod's materials graded as fptools.py grades the rod (its TONES): its iron onto the axe's, its cane onto a haft's
TONES = {'axehead': ('WEAPON08', 'axehead'), 'rodwood': ('PICKAXE', 'haft')}


def write_grade(spec_path):
    """The rod's grade (<spec>-grade.json beside the hands'): each of its materials' raw brightness over every frame,
    at the grade's shares, onto its reference's, as fptools.py `tones` grades the rod drawn alone."""
    __import__('bpy')
    import json
    import fpcolour
    import fpforge
    import fpheldforge
    import fpmodel
    spec = fpforge.load(spec_path)
    weapon = spec['weapon']
    fpmodel.WEAPONS[weapon] = {**fpmodel.WEAPONS[weapon], 'mats': fptorch.mats(None, OWN)}
    fpmodel.palette = fptorch.with_torch(fpmodel.palette, palette, None)
    eye = fpheldforge._eye(spec, 32, sys.modules[__name__])
    seen = {n: [] for n in TONES}
    for r, rec in enumerate(spec['records']):
        part = fpforge.part_of(spec, rec)
        for f in range(rec['frames']):
            pose = fpforge.FIT[f'{r}:{f}']
            work = eye.screen(pose, part, raw=True, record=r, frame=f)
            ids = eye.id_map(pose, part, record=r)
            for n in seen:
                hit = (work[..., 3] > 0) & (ids == eye.names.index(n) + 1)
                seen[n].append(work[hit][:, :3].astype(np.float64))
    at = lambda v: fpcolour.rising(np.percentile(v, fpcolour.GRADE_AT)).round(2).tolist()   # noqa: E731
    path = spec_path[:-len('.json')] + '-grade.json'
    with open(path) as fh:
        table = json.load(fh)
    for n, (name, mat) in TONES.items():
        px = np.concatenate(seen[n])
        theirs = json.load(open(os.path.join(os.path.dirname(spec_path), f'{name}-grade.json')))[mat]
        table[n] = ({'lum': [at(px.mean(axis=1)), theirs['lum'][1]]} if 'lum' in theirs
                    else {'rgb': [[at(px[:, c]), theirs['rgb'][c][1]] for c in range(3)]})
    with open(path, 'w') as fh:
        json.dump(table, fh, indent=1)
        fh.write('\n')
    return table


if __name__ == '__main__' and '--grade' in sys.argv:
    write_grade(sys.argv[sys.argv.index('--spec') + 1])


def tips(spec_path):
    """Where the rod's tip lands on the 320 x 200 screen in each frame, [u, v] by record and frame: where the game ties
    the line it runs to the float (client/src/firstperson/rodFrames.ts holds them)."""
    import json
    import fpforge
    import fpmodel
    import fpstage
    spec = fpforge.load(spec_path)
    out = []
    for r, rec in enumerate(spec['records']):
        row = []
        for f in range(rec['frames']):
            pose = fpforge.FIT[f'{r}:{f}']
            S = {**fpmodel.SHAPE, **SHAPE, **{j[0]: pose.get(j[0], j[4]) for j in lifetools.ROD_JOINTS}}
            M, _ = fpstage.pose_matrix(pose, S, length(S))
            end = lifetools.rod_spine(S)[0][-1]
            u, v, _ = fpstage.project((M[:3, :3] @ end + M[:3, 3])[None, :], S)
            row.append([round(float(u[0]), 1), round(float(v[0]), 1)])
        out.append(row)
    print(json.dumps(out))
    return out


if __name__ == '__main__' and '--tips' in sys.argv:
    tips(sys.argv[sys.argv.index('--spec') + 1])
