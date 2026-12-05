"""A player felling a tree (Forestry): the weapon put away, the Wood-Axe (props3p.py `woodaxe`) in both fists, the
left at its butt and the right up the haft. It is drawn back over the right shoulder with the trunk turned away, swung
round level, struck into a trunk ahead at chest-to-waist height with the weight thrown in, its edge leading, and
recoils out of the cut. Four frames, a loop the page plays while a tree is worked, keyed in body space as the drink
is, the same in every view.

This move is the player's own, as the drink is: no weapon in hand is drawn in it (layers.py `held_anims`).

Points and ways are in body space, as poses.py's: the ground under the body, +X its left, -Y ahead, +Z up."""
from mathutils import Vector

import people
import poses
from playing import stand

FELL = {'fell': 4}
UP = 0.2   # the right fist up the haft from the left
SWING = Vector((0.0, 0.0, 1.0))   # the swing turns about the upright: the edge leads it, square to the haft
LEGS = {'thigh_L': (-16, -4, 0), 'shin_L': (14, 0, 0), 'thigh_R': (12, 6, 0), 'shin_R': (8, 0, 0)}   # the left foot led
ELBOW_L = (0.6, 0.2, -1.0)
ELBOW_R = (-1.0, 0.3, -0.6)
# each key: the trunk (spine, chest, neck, head: degrees forward, to the left, turned to the left), the left fist in
# body space and the haft's way up from it. Drawn back over the right shoulder, the head turned on to the tree; swung
# round level before the right hip, the head trailing; struck into the trunk ahead; recoiled out of the cut
KEYS = [
    (((-4, 0, -24), (0, 0, -12), (0, 0, 14), (0, 0, 14)), (-0.18, 0.0, 1.25), (-0.55, 0.7, 0.45)),
    (((2, 0, -10), (2, 0, -4), (0, 0, 6), (0, 0, 6)), (-0.22, -0.3, 1.18), (-0.95, 0.1, 0.25)),
    (((12, 0, 16), (4, 0, 8), (0, 0, -10), (2, 0, -8)), (-0.02, -0.38, 1.08), (0.45, -0.89, -0.05)),
    (((4, 0, -2), (2, 0, 0), (0, 0, 2), (0, 0, 2)), (-0.16, -0.3, 1.16), (-0.5, -0.8, 0.3)),
]


def both_hands(p, at, way, edge, up=UP, pole_l=ELBOW_L, pole_r=ELBOW_R):
    """A tool's haft in both fists, the left at its butt on body-space `at` and the right `up` along it, the haft
    rising along `way`: its matrix (world), its working side toward `edge`."""
    held, way_w, _ = poses.grip(p, 'L', at, way, pole_l)
    R = poses.root_matrix(p)
    poses.grip(p, 'R', tuple(R.inverted() @ (held + way_w * up)), way, pole_r)
    return poses.frame_matrix(held, way_w, R.to_3x3() @ Vector(edge))


def fell(frame, view, yaw):
    """A key of the felling (`KEYS`): the axe in both fists, its edge leading the swing."""
    (spine, chest, neck, head), at, way = KEYS[frame]
    p = stand({'spine': spine, 'chest': chest, 'neck': neck, 'head': head, **LEGS}, yaw)
    axe = both_hands(p, at, way, SWING.cross(Vector(way)))
    return p, {'fist': {'L': True, 'R': True}, 'props': {'woodaxe': axe}}


ANIMS = {'fell': fell}
poses.ANIMS.update(ANIMS)
poses.FISTS.update({'fell': 'LR'})
people.PROPS_OF['fell'] = ('woodaxe',)   # the axe's layer is drawn where its pose sets it out, as the people's props
