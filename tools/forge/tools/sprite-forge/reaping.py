"""A player gathering plants (Gathering): the weapon put away, crouched on the heels with the knees apart and the back
bent over them, the Sickle (props3p.py `sickle`) in the right fist. The left hand reaches out low to the plants ahead
and closes on a bunch of stalks; the sickle is thrust out past them, its hook round them, and drawn back through
them toward the body, cutting; the left fist lifts the cut bunch away. Four frames, a loop the page plays while plants
are worked, keyed in body space as the drink is, the same in every view.

This move is the player's own, as the drink is: no weapon in hand is drawn in it (layers.py `held_anims`).

Points and ways are in body space, as poses.py's: +X the body's left, -Y ahead, +Z up; heights here are taken from
the ground under the body, as the crouch sets the root lower to set the feet down."""
from mathutils import Vector

import people
import poses
from playing import palm

REAP = {'reap': 4}
CROUCH = {'pelvis': (0, 0, 0), 'neck': (-18, 0, 0), 'head': (-20, 0, 0),
          'thigh_L': (-112, -15, 20), 'shin_L': (130, 0, 0), 'foot_L': (-14, 0, 10),
          'thigh_R': (-112, 15, -20), 'shin_R': (130, 0, 0), 'foot_R': (-14, 0, -10)}
# the sickle's hook curls to the body's left round the stalks the left hand holds, tilted up: a blade laid flat is seen
# edge on from a figure's views, a thread of a line, where tilted its crescent reads
HOOK = (0.65, 0.0, 0.75)
ELBOW_R = (-1.0, 0.3, -0.4)
ELBOW_L = (1.0, 0.0, -0.6)
# each key: the trunk's turn to the left (degrees), the right fist and the sickle's way out from it, then the left hand
# and whether it is closed. Reaching open to the plants, the sickle held back at the right; closed on the stalks, the
# sickle thrust out past them; drawn back through them, cutting; the cut bunch lifted, the sickle out at the right
KEYS = [
    (4, (-0.42, -0.22, 0.62), (-0.2, -0.5, 0.85), (0.08, -0.6, 0.28), False),
    (8, (-0.14, -0.56, 0.32), (0.4, -0.92, 0.0), (0.08, -0.52, 0.32), True),
    (-4, (-0.4, -0.42, 0.3), (0.3, -0.95, 0.0), (0.09, -0.5, 0.34), True),
    (-8, (-0.44, -0.3, 0.5), (-0.3, -0.8, 0.5), (0.22, -0.34, 0.55), True),
]


def reap(frame, view, yaw):
    """A key of the reaping (`KEYS`): the sickle in the right fist, the left hand open to the plants or closed on
    them."""
    turn, at, way, left, closed = KEYS[frame]
    rot = dict(CROUCH, spine=(36, 0, turn), chest=(14, 0, turn / 2))
    p = poses.stance(rot, yaw)
    lift = Vector((0.0, 0.0, -p.root_loc.z))   # the ground under the body, in body space
    held, way_w, _ = poses.grip(p, 'R', tuple(Vector(at) + lift), way, ELBOW_R)
    R = poses.root_matrix(p)
    if closed:
        poses.grip(p, 'L', tuple(Vector(left) + lift), (0.0, 0.0, 1.0), ELBOW_L)
    else:
        palm(p, 'L', R, Vector(left) + lift, (0.0, -0.6, -0.8), (0.0, -0.6, 0.8), ELBOW_L)
    sickle = poses.frame_matrix(held, way_w, R.to_3x3() @ Vector(HOOK))
    return p, {'fist': {'L': closed, 'R': True}, 'props': {'sickle': sickle}}


ANIMS = {'reap': reap}
poses.ANIMS.update(ANIMS)
poses.FISTS.update({'reap': 'R'})
people.PROPS_OF['reap'] = ('sickle',)   # the sickle's layer is drawn where its pose sets it out, as the people's props
