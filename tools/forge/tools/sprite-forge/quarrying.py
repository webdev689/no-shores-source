"""A player quarrying ore (Quarrying): the weapon put away, the Pick-Axe (props3p.py `pickaxe`) in both fists, the left
at its butt and the right up the haft, as the axe is held (felling.py). It is raised overhead and back, brought over,
struck down with the body bent into it on a rock face low ahead, its point biting, and rebounds off the stone. Four
frames, a loop the page plays while ore is worked, keyed in body space as the drink is, the same in every view.

This move is the player's own, as the drink is: no weapon in hand is drawn in it (layers.py `held_anims`).

Points and ways are in body space, as poses.py's: the ground under the body, +X its left, -Y ahead, +Z up."""
from mathutils import Vector

import people
import poses
from felling import both_hands
from playing import stand

QUARRY = {'quarry': 4}
ELBOW_L = (0.6, -0.2, -0.8)   # the elbows forward and down under the haft, never out at the sides
ELBOW_R = (-0.6, -0.2, -0.8)
SWING = Vector((1.0, 0.0, 0.0))   # the swing turns about the body's left: the point leads it, square to the haft
# each key: the trunk and the legs (degrees forward by joint), the left fist in body space and the haft's way up
# from it. Raised overhead and back, the body risen; brought over; struck low ahead, bent into it, the knees given;
# rebounded off the stone
KEYS = [
    ({'spine': -8, 'chest': -4, 'neck': 4, 'head': 6}, (-0.04, -0.02, 1.62), (0.0, 0.75, 0.66)),
    ({'spine': 6, 'chest': 2, 'neck': 2, 'head': 2}, (-0.04, -0.28, 1.45), (0.0, -0.45, 0.89)),
    ({'spine': 30, 'chest': 8, 'neck': -12, 'head': -8, 'thigh_L': -24, 'shin_L': 28, 'thigh_R': -8, 'shin_R': 20},
     (-0.04, -0.32, 0.98), (0.0, -0.6, -0.8)),
    ({'spine': 18, 'chest': 6, 'neck': -6, 'head': -6, 'thigh_L': -18, 'shin_L': 20, 'thigh_R': -6, 'shin_R': 14},
     (-0.04, -0.33, 1.06), (0.0, -0.92, -0.38)),
]


def quarry(frame, view, yaw):
    """A key of the quarrying (`KEYS`): the pick in both fists, its point leading the swing."""
    bend, at, way = KEYS[frame]
    p = stand({j: (d, 0, 0) for j, d in bend.items()}, yaw)
    pick = both_hands(p, at, way, SWING.cross(Vector(way)), pole_l=ELBOW_L, pole_r=ELBOW_R)
    return p, {'fist': {'L': True, 'R': True}, 'props': {'pickaxe': pick}}


ANIMS = {'quarry': quarry}
poses.ANIMS.update(ANIMS)
poses.FISTS.update({'quarry': 'LR'})
people.PROPS_OF['quarry'] = ('pickaxe',)   # the pick's layer is drawn where its pose sets it out, as the people's props
