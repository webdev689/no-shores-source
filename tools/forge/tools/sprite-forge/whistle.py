"""A player's whistle, which calls the horse. The weapon is put away and the body stands as at rest; the right hand
comes up past the chest to the mouth, the elbow out to the side and down, blows with the head tipped back a little and
the chest risen, and lowers again. The left arm hangs at the side as the walk's free arm does. Four frames over the
whistle's two seconds, keyed in body space as the healing drink is, the same in every view, with no prop. The hand
rig closes a fist or opens flat (model.py `hand_bones`), so the hand is a loosely closed fist with the curled index
finger and the thumb at the lips. Moving stops the whistle, so it has no twin on the move.

This move is the player's own, as the drink is: no weapon in hand is drawn in it (layers.py `held_anims`).

Points and ways are in body space, as poses.py's: the ground under the body, +X its left, -Y ahead, +Z up."""
from mathutils import Vector

import poses
import shape
from playing import MOUTH, stand
from quaff import FREE_L

WHISTLE = {'whistle': 4}
ELBOW_R = (-1.0, 0.1, -0.6)   # the right elbow's way: out to the side and down
TO_LIPS = (0.15, 0.95, 0.25)  # the fist's way from its little finger to its index, toward the lips from before them
REACH = 0.017                 # the fist's middle back from the lips (`lips`), along that way
# each key: the trunk's bend (spine, chest, neck, head, degrees forward), then the fist's middle from the lips. Rising
# past the chest under the chin; at the lips; the blow, the head tipped back and the chest risen; lowering, down
# and out to the right before the ribs
KEYS = [
    ((0, 0, 0, 0), (-0.04, -0.06, -0.18)),
    ((0, 0, 0, 0), None),
    ((-2, -3, -3, -6), None),
    ((0, 0, 0, 0), (-0.14, -0.06, -0.48)),
]


def lips(pose):
    """The lips in body space, where the body's own head is drawn: playing.py's `MOUTH` sized and moved with the head
    as shape.py lays it on its neck, as the woman's head sits further back and higher than the man's."""
    S = shape.SHAPE
    at = MOUTH * S.get('head', 1.0) + Vector((0.0, S.get('head_dy', 0.0), S.get('head_dz', 0.0)))
    return poses.root_matrix(pose).inverted() @ (pose.world()['head'] @ at)


def whistle(frame, view, yaw):
    """A key of the whistle (`KEYS`): the right fist at or toward the lips, the left arm hanging."""
    (spine, chest, neck, head), off = KEYS[frame]
    p = stand({'spine': (spine, 0, 0), 'chest': (chest, 0, 0), 'neck': (neck, 0, 0), 'head': (head, 0, 0), **FREE_L},
              yaw)
    way = Vector(TO_LIPS).normalized()
    at = lips(p) + (Vector(off) if off is not None else -way * REACH)
    poses.grip(p, 'R', tuple(at), tuple(way), ELBOW_R)
    return p, {'fist': {'L': False, 'R': True}}


ANIMS = {'whistle': whistle}
poses.ANIMS.update(ANIMS)
poses.FISTS.update({'whistle': 'R'})
