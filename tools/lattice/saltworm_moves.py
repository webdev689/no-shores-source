"""The Old Saltworm's own moves for the Sprite Forge: a great worm's forepart risen out of the salt, every move made by
turning the trunk's joints it hangs on (saltworm.py), from the hips up, the legs never drawn. It sways where it rises;
it crawls, a wave rolling up it from side to side; it lunges, drawn back and coiled, held, its tell, then driven
forward maw first; it sweeps, wound round to one side, held, then swung flat across its front; it slams, reared high
and held, then thrown down on the floor before it. Each attack starts and ends in its sway's first frame. Angles and
places as motion.py's: the trunk leans forward on +X, turns on Z."""
import numpy as np

from motion import HURT, STAGGER, drawn, summed, tremor

TRUNK = ('spine', 'chest', 'neck')
RISEN = {'spine': (-4, 0, 0), 'chest': (-6, 0, 0), 'neck': (8, 0, 0), 'head': (14, 0, 0)}   # up, the maw ahead


def posed(rot, yaw):
    """A pose of the trunk alone, the legs left as they stand: no foot is drawn, so none is planted."""
    return drawn(rot, yaw, plant='')


def along(turn, lean=0.0):
    """A turn about Z and a lean on X spread up the trunk, more toward the head, as a worm bends."""
    return {joint: (lean * share, 0, turn * share) for joint, share in zip(('spine', 'chest', 'neck', 'head'),
                                                                         (0.4, 0.7, 1.0, 0.6))}


def stand(frame, view, yaw):
    return posed(RISEN, yaw)


# The sway's twelve frames: a slow turn from side to side, and its breath, the rings opening and closing.
SWAY = [(6 * np.sin(2 * np.pi * k / 12), 2 * np.cos(2 * np.pi * k / 12)) for k in range(12)]


def idle(frame, view, yaw):
    turn, breath = SWAY[frame]
    return posed(summed(RISEN, along(turn, breath), tremor('saltworm_idle', frame, 0.4, TRUNK)), yaw)


# The crawl's twelve frames: a wave rolling up it, each joint a step behind the one under it, leaning ahead.
CRAWL = list(range(12))


def crawl(frame, view, yaw):
    phase = 2 * np.pi * frame / 12
    rot = {joint: (6 + 4 * np.sin(phase - k), 0, 14 * np.sin(phase - k * 0.9))
           for k, joint in enumerate(('spine', 'chest', 'neck', 'head'))}
    return posed(summed(RISEN, rot), yaw)


# The lunge's twelve frames: drawn back and coiled, held three frames shaking, its tell; driven forward and down, maw
# first, held a frame at its reach; drawn back up. Each: how far back (<0) or forward it leans.
LUNGE = [0, -10, -22, -26, -26, -26, 18, 46, 52, 40, 18, 0]


def lunge(frame, view, yaw):
    lean = LUNGE[frame]
    shake = 1.6 if 3 <= frame <= 5 else 0.4
    return posed(summed(RISEN, along(0, lean), tremor('saltworm_lunge', frame, shake, TRUNK)), yaw)


# The sweep's fourteen frames: wound round to its right, held, its tell; swung flat across its front to its left, low;
# carried on; back. Each: its turn and lean.
SWEEP = [(0, 0), (-20, 4), (-40, 8), (-46, 10), (-46, 10), (-46, 10), (-20, 24), (10, 28), (40, 26), (52, 20),
         (46, 12), (30, 6), (12, 2), (0, 0)]


def sweep(frame, view, yaw):
    turn, lean = SWEEP[frame]
    shake = 1.4 if 3 <= frame <= 5 else 0.4
    return posed(summed(RISEN, along(turn, lean), tremor('saltworm_sweep', frame, shake, TRUNK)), yaw)


# The slam's fourteen frames: reared up and back, high, held three frames, its tell; thrown down on the floor before
# it, the jolt; lifted again. Each: its lean.
SLAM = [0, -16, -30, -38, -38, -38, -10, 40, 70, 74, 70, 46, 18, 0]


def slam(frame, view, yaw):
    lean = SLAM[frame]
    shake = 1.8 if 3 <= frame <= 5 else (2.6 if frame == 9 else 0.4)
    return posed(summed(RISEN, along(0, lean), tremor('saltworm_slam', frame, shake, TRUNK)), yaw)


def hurt(frame, view, yaw):
    """Four frames: struck, its forepart thrown back and twisted, then risen again."""
    hard = HURT[frame]
    return posed(summed(RISEN, along(8 * hard, -14 * hard), tremor('saltworm_hurt', frame, 0.4 + hard * 2, TRUNK)),
                 yaw)


def stagger(frame, view, yaw):
    """Eight frames: thrown back hard, sagging to one side, then raising itself again."""
    hard = STAGGER[frame]
    return posed(summed(RISEN, along(-16 * hard, -20 * hard), tremor('saltworm_stagger', frame, 0.4 + hard, TRUNK)),
                 yaw)


MOVES = {'saltworm_stand': (stand, range(1)), 'saltworm_idle': (idle, SWAY), 'saltworm_crawl': (crawl, CRAWL),
         'saltworm_lunge': (lunge, LUNGE), 'saltworm_sweep': (sweep, SWEEP), 'saltworm_slam': (slam, SLAM),
         'saltworm_hurt': (hurt, HURT), 'saltworm_stagger': (stagger, STAGGER)}
