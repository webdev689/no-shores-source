"""A player fishing, from DFO's rod (the line's act, crates/fishing): the weapon put away, the Fishing Rod (props3p.py
`rod`) in the right fist, the left arm hanging as the walk's free arm does, or on the rod above the right as it hauls.
One frame for each of the rod's states, as the first person's records run (specs/RODHELD.json): held out at rest;
drawn back over the right shoulder as the cast winds; snapped out forward as the line flies; held out low as the float
waits; snatched up at the bite; and hauled back against the fish, the body leaning from it. The game shows the frame
of the line's state, the same in every view; the line is the game's own, run from the rod's tip to its float.

This move is the player's own, as the drink is: no weapon in hand is drawn in it (layers.py `held_anims`).

Points and ways are in body space, as poses.py's: the ground under the body, +X its left, -Y ahead, +Z up."""
from mathutils import Vector

import people
import poses
import rodskins
from playing import stand
from quaff import FREE_L

ANGLE = {'angle': 6}
BUTT = 0.32                   # the rod's butt behind the right fist (props3p.py `rod`), metres
ELBOW_R = (-0.8, 0.2, -0.6)   # the right elbow's way: out, back and down
ELBOW_L = (0.8, 0.2, -0.6)
BOWED = 4                     # the first frame a fish bows the rod: the tug, then the haul
LEFT_UP = 0.3                 # how far up the rod from the right fist the left holds it as it hauls
# each key: the trunk's bend (spine, neck, head, degrees forward), the right fist in body space, the way up the rod
# from it, and whether the left fist holds the rod too
KEYS = [
    ((0, 0, 0), (-0.2, -0.32, 1.0), (0.0, -0.6, 0.8), False),
    ((-3, -2, -2), (-0.22, -0.02, 1.45), (0.05, 0.55, 0.83), False),
    ((4, 2, 2), (-0.2, -0.45, 1.22), (0.0, -0.9, 0.44), False),
    ((2, 2, 4), (-0.2, -0.36, 1.02), (0.0, -0.86, 0.5), False),
    ((-2, 0, 0), (-0.2, -0.22, 1.38), (0.0, -0.25, 0.97), False),
    ((-8, -2, 0), (-0.18, -0.3, 1.15), (0.0, -0.45, 0.89), True),
]


# every rod layer the pose sets out (props3p.py): straight, then bowed under a fish, each plain and in every skin
RODS = ('rod', *(f'rod_{skin}' for skin in rodskins.IDS))
BENT = ('rod_bent', *(f'rod_bent_{skin}' for skin in rodskins.IDS))


def angle(frame, view, yaw):
    """A key of the fishing (`KEYS`): the rod in the right fist, the left hanging or on the rod as it hauls."""
    (spine, neck, head), at, way, both = KEYS[frame]
    free = {} if both else FREE_L
    p = stand({'spine': (spine, 0, 0), 'neck': (neck, 0, 0), 'head': (head, 0, 0), **free}, yaw)
    held, way_w, _ = poses.grip(p, 'R', at, way, ELBOW_R)
    R = poses.root_matrix(p)
    if both:
        poses.grip(p, 'L', tuple(R.inverted() @ (held + way_w * LEFT_UP)), way, ELBOW_L)
    rod = poses.frame_matrix(held - way_w * BUTT, way_w, R.to_3x3() @ Vector((1.0, 0.0, 0.0)))
    # at the bite and the haul a fish bows the rod, as the first person's does
    return p, {'fist': {'L': both, 'R': True}, 'props': {name: rod for name in (BENT if frame >= BOWED else RODS)}}


ANIMS = {'angle': angle}
poses.ANIMS.update(ANIMS)
poses.FISTS.update({'angle': 'R'})
# the rod's layers, straight and bowed, plain and in each skin, drawn where its pose sets them out, as the people's
# props; the page shows the worn skin's
people.PROPS_OF['angle'] = RODS + BENT
