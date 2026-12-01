"""The Arts' three Animas as a player's figure plays them, each a move of its own, the weapon put away. Keyed in body
space as the cast is, the same in every view; the page lays what each casts from the hands it poses
(client/src/player/animaPoses.ts), so the hands here are where the page draws from.

- `hover`: Tempest. The body hangs in the air, legs loose and toes down, the left arm out for balance, the right hand
  raised at the shoulder and aimed, palm ahead, the spark of the storm in it (the cast's spark, recoloured to Volt).
  Four frames on each orb's beat: thrust out as the orb leaves, drawn back, gathering, gathered. The page lifts the
  figure and plays it while the Tempest lasts; its cast plays it too, by its progress.
- `suncall`: the Sunwell's call to the sun. The arms sweep up from the sides, open to the sky, held high with the
  chest risen and the head thrown back, then lowered open as the light comes. Its twin on the move walks under it.
- `lashr` and `lashl`: a crack of the Shadow Lashes from the right hand or the left, the lashes' grips closed in both
  fists: thrown back high over the shoulder, brought over at the head, cracked out at the shoulder with the weight
  thrown onto the front foot, followed through low across the body; the other fist holds its grip at the hip. Their
  twins on the move walk under them. The lashes are the page's, drawn from each fist.

Points and ways are in body space, as poses.py's: +X the body's left, -Y ahead, +Z up. The hands' places are taken
from the ground under the body (`_lifted`), as the page and the room take them, however far the stance moves the
root to set the feet down."""
import math

from mathutils import Matrix, Vector

import poses
from casting import BACK, DRIVE, LUNGE, WRIST
from onehand import GUARD
from rig import solve_arm

MOVES = {'hover': 4, 'suncall': 4, 'lashr': 4, 'lashl': 4}
# Tempest's raised hand, as the page and the room place it (animaPoses.ts RAISED_HAND, room animas.rs `hand_of`): 0.28 m
# right, 0.55 ahead, 1.35 up, the palm ahead
AIMED = Vector((-0.28, -0.55, 1.35))
# each key of the hover: the palm's place off the aimed point, the spark's size (0 none, 1 to 3) and the chest's lean
# (degrees forward). Thrust as the orb leaves, at the arm's full reach, drawn back a hand, gathering, gathered
HOVER_KEYS = [
    ((0.0, 0.0, 0.02), 3, 8),
    ((0.0, 0.16, 0.05), 0, -6),
    ((0.0, 0.08, 0.02), 1, -2),
    ((0.0, 0.04, 0.0), 2, 2),
]
HOVER_FINGERS = (0.0, -0.3, 1.0)   # the aimed hand's fingers up and a little ahead, its back toward the body
HOVER_BACK = (0.0, 1.0, 0.1)
# the legs hanging loose, the toes pointed down, the right knee bent more than the left; the left arm out for balance
HANGING = {'thigh_L': (-14, -4, -4), 'shin_L': (28, 0, 0), 'foot_L': (42, 0, 0),
           'thigh_R': (-6, 4, 6), 'shin_R': (44, 0, 0), 'foot_R': (48, 0, 0),
           'clav_L': (0, -6, 0), 'uarm_L': (-8, -30, 4), 'farm_L': (-34, 0, 14)}
# each key of the call: each palm's place (the right's; the left mirrors it), the fingers' way, the back's way, the
# trunk's bend (spine, chest, neck, head; degrees forward, back negative) and whether the heels rise. Swept out and up
# from the sides; raised high and open to the sky, the head thrown back; held at full stretch on the toes; lowered
# open as the light comes
CALL_KEYS = [
    ((-0.62, -0.10, 1.48), (-0.6, -0.2, 0.8), (0.0, 0.3, -1.0), (0, -2, 0, -6), False),
    ((-0.40, -0.12, 2.02), (-0.3, -0.1, 1.0), (0.0, 1.0, -0.2), (-4, -6, -8, -16), False),
    ((-0.36, -0.08, 2.10), (-0.25, -0.05, 1.0), (0.0, 1.0, -0.3), (-6, -8, -10, -22), True),
    ((-0.58, -0.30, 1.56), (-0.5, -0.5, 0.6), (0.0, 0.8, -0.6), (-2, -2, -2, -8), False),
]
CALL_LEGS = {'thigh_L': (2, -6, -4), 'thigh_R': (2, 6, 4), 'shin_L': (4, 0, 0), 'shin_R': (4, 0, 0)}
TOES = {'foot_L': (24, 0, 0), 'foot_R': (24, 0, 0)}
# a crack's four keys for the right fist (animaPoses.ts CRACK_KEYS, right/ahead/up as there), the chest's turn and
# lean, and the legs; the other fist holds its grip at the hip (GRIP_REST), a little lowered
CRACK_KEYS = [
    ((0.24, -0.22, 1.92), -28, -8, BACK),
    ((0.30, 0.30, 1.72), -6, 4, DRIVE),
    ((0.24, 0.62, 1.38), 22, 12, LUNGE),
    ((0.08, 0.40, 0.98), 30, 8, DRIVE),
]
GRIP_REST = (0.36, 0.08, 0.92)
OTHER_LOWERED = 0.03
ELBOW_OUT = (-0.9, 0.3, -0.4)     # the right elbow's way, out and down; the left's mirrors it
ELBOW_UP = (-0.7, 0.2, 0.7)       # thrown back over the shoulder, the elbow raised


def _body(right_ahead_up):
    """A point given as right, ahead, up (the page's) in body space."""
    right, ahead, up = right_ahead_up
    return Vector((-right, -ahead, up))


def _mirror(v):
    """A body-space point or way on the other side."""
    return Vector((-v[0], v[1], v[2]))


def _lifted(p, point):
    """A body-space point at `point`'s height above the ground under `p`, not above its root: grounding moves the
    root up or down to set the feet down, and the root turns about the vertical alone."""
    return Vector(point) - Vector((0.0, 0.0, p.root_loc.z))


def _mirrored(rot):
    """A pose's joint turns on the other side, as poses.py mirrors a step."""
    return {j.replace('_L', '_X').replace('_R', '_L').replace('_X', '_R'): (x, -y, -z) for j, (x, y, z) in rot.items()}


def _stance(rot, yaw, base=None):
    """A stance of `rot`'s degrees, joint by joint, over `base` (the rest pose with none)."""
    pose = dict(base or {})
    for j, d in rot.items():
        pose[j] = tuple(a + b for a, b in zip(pose.get(j, (0, 0, 0)), d))
    return poses.stance(pose, yaw)


def _open_hand(p, side, palm, fingers, back, pole):
    """An open hand: its palm's middle at body-space `palm`, the fingers along `fingers`, its back toward `back`."""
    R = poses.root_matrix(p)
    rot = R.to_3x3()
    f = (rot @ Vector(fingers)).normalized()
    solve_arm(p, side, R @ Vector(palm) - f * WRIST, rot @ Vector(pole), hand_dir=f, hand_up=rot @ Vector(back))


def hover(frame, view, yaw):
    """A key of the hover (`HOVER_KEYS`): hanging in the air, the right hand aimed, the spark in its palm."""
    off, spark, lean = HOVER_KEYS[frame]
    p = _stance({**HANGING, 'chest': (lean, 0, -4), 'spine': (-4, 0, 0)}, yaw)
    palm = _lifted(p, AIMED + Vector(off))
    _open_hand(p, 'R', palm, HOVER_FINGERS, HOVER_BACK, ELBOW_OUT)
    gear = {'fist': {'L': False, 'R': False}}
    if spark:
        R = poses.root_matrix(p)
        at = R @ (palm + Vector((0.0, -0.08, 0.02)))
        gear['spark'] = (Matrix.Translation(at) @ Matrix.Rotation(math.radians(yaw), 4, 'Z'), spark)
    return p, gear


def suncall(frame, view, yaw):
    """A key of the call to the sun (`CALL_KEYS`): both palms open to the sky, the left the right's mirror."""
    palm, fingers, back, (spine, chest, neck, head), toes = CALL_KEYS[frame]
    legs = {**CALL_LEGS, **(TOES if toes else {})}
    p = _stance({**legs, 'spine': (spine, 0, 0), 'chest': (chest, 0, 0), 'neck': (neck, 0, 0),
                 'head': (head, 0, 0)}, yaw)
    _open_hand(p, 'R', _lifted(p, palm), fingers, back, ELBOW_OUT)
    _open_hand(p, 'L', _lifted(p, _mirror(palm)), _mirror(fingers), _mirror(back), _mirror(ELBOW_OUT))
    return p, {'fist': {'L': False, 'R': False}}


def lash(side):
    """A crack of the lashes from `side`'s fist ('R' or 'L'), the other holding its grip at the hip. The legs are the
    cast's, laid in place of the guard's as the cast lays them; the left fist's crack is the right's whole stance
    mirrored."""
    other = 'L' if side == 'R' else 'R'
    flip = (lambda v: Vector(v)) if side == 'R' else _mirror

    def key(frame, view, yaw):
        grip, turn, lean, legs = CRACK_KEYS[frame]
        base = {**GUARD, **legs}
        p = _stance({'chest': (lean, 0, turn)}, yaw, base) if side == 'R' else \
            _stance({'chest': (lean, 0, -turn)}, yaw, _mirrored(base))
        elbow = ELBOW_UP if frame == 0 else ELBOW_OUT
        poses.grip(p, side, tuple(_lifted(p, flip(_body(grip)))), tuple(flip((0.0, -0.2, -1.0))), tuple(flip(elbow)))
        held = _body((GRIP_REST[0], GRIP_REST[1], GRIP_REST[2] - OTHER_LOWERED))
        poses.grip(p, other, tuple(_lifted(p, _mirror(held) if side == 'R' else held)), (0.0, -0.4, -1.0),
                   tuple(_mirror(ELBOW_OUT) if side == 'R' else ELBOW_OUT))
        return p, {'fist': {'L': True, 'R': True}}
    return key


ANIMS = {'hover': hover, 'suncall': suncall, 'lashr': lash('R'), 'lashl': lash('L')}
poses.ANIMS.update(ANIMS)
poses.FISTS.update({'hover': '', 'suncall': '', 'lashr': 'LR', 'lashl': 'LR'})
