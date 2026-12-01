"""The moves the forge's beasts (tools/forge/tools/sprite-forge/beasts/) lack for the game, each in its beast's own keys
and in the shape its module's `ANIMS` returns: a death for every one, and a still for the scorpion. The bat's idle is
its flight, as it hovers flapping. A death is posed off the ground as it falls; render.py lays its body down on the
ground, `HEIGHT`'s share of the way at each frame (1 where it stands, 0 lying)."""
import math

# Each beast's game moves: its own module's anim, and how many frames of it; and the share of each death frame's fall
# still to come (the beast drawn that share of the way between where it stands and lying on the ground).
MOVES = {
    'rat': {'idle': ('idle', 1), 'walk': ('walk', 8), 'attack': ('attack', 6), 'hurt': ('hurt', 1),
            'death': ('death', 4)},
    'bat': {'idle': ('walk', 4), 'walk': ('walk', 4), 'attack': ('attack', 4), 'hurt': ('hurt', 1),
            'death': ('death', 4)},
    'spider': {'idle': ('idle', 1), 'walk': ('walk', 8), 'attack': ('attack', 6), 'hurt': ('hurt', 1),
               'death': ('death', 4)},
    'scorpion': {'idle': ('idle', 1), 'walk': ('walk', 5), 'attack': ('attack', 4), 'hurt': ('hurt', 1),
                 'death': ('death', 4)},
}
HEIGHT = {'rat': (1, 1, 0, 0), 'bat': (1, 0.6, 0.25, 0), 'spider': (1, 0.6, 0, 0), 'scorpion': (1, 0.5, 0, 0)}


def rat_death(kind):
    """The rat struck and rolled onto its side, its legs stiff out and its tail laid flat."""
    def death(frame, n=4):
        roll = (10, 45, 85, 92)[frame]
        rot = {'pelvis': (-6, roll, 0), 'neck': (-12, 0, 6), 'head': (-10 - 4 * frame, 0, 10),
               'jaw': ((30, 40, 35, 25)[frame], 0, 0)}
        rot.update(kind._legs(0.15, 0.4 - 0.1 * frame))
        stiff = min(1.0, frame / 2)
        for s in 'LR':
            rot[f'shoulder_{s}'] = (-30 * stiff, 0, 0)
            rot[f'hip_{s}'] = (20 * stiff, 0, 0)
        # rolled onto its side, the tail's sway is up and down: it is swayed down to lie along the ground
        rot.update(kind._tail(2, lift=-10 * stiff, sway=10 + 40 * stiff))
        return rot, None
    return death


def bat_death(kind):
    """The bat struck, folding as it falls and lying wings spread on the ground, its body face down."""
    def death(frame, n=4):
        rot = {'body': ((-10, 20, 55, 85)[frame], (12, 25, 15, 5)[frame], 6), 'head': (-25 + 10 * frame, 0, 15),
               'jaw': (30, 0, 0), 'leg_L': (-10, 0, 0), 'leg_R': (-10, 0, 0)}
        rot.update(kind.Wing.flap('R', (5, 30, 10, 0)[frame], (0, 20, 30, 10)[frame], 6, fingers=kind.FINGERS))
        rot.update(kind.Wing.flap('L', (-45, -20, 0, 0)[frame], (15, 30, 25, 10)[frame], -6, fingers=kind.FINGERS))
        return rot, 1.0
    return death


def spider_death(kind):
    """The spider struck, sinking as its legs curl in under it, lying with them drawn up."""
    def death(frame, n=4):
        share = (frame + 1) / 4
        rot = {'thorax': (6 * share, 0, 4 * share), 'abdomen': (-12 * share, 0, 0)}
        for (s, k) in kind.GROUPS:
            rot.update(kind.LEGS[s, k].turn(swing=-8 * share, raise_=-15 * share, knee=60 * share))
        return rot
    return death


def scorpion_idle(kind):
    """The scorpion still, its legs set, its tail curled up over its back and its claws held out."""
    def idle(frame, n=1):
        rot = {'body': (4, 0, 0)}
        for (s, k) in kind.GROUPS:
            rot.update(kind.LEGS[s, k].turn())
        rot.update(kind._tail(14, lift=0))
        rot.update(kind._claws(spread=6, nip=4))
        return rot
    return idle


def scorpion_death(kind):
    """The scorpion struck, its legs giving way so its body drops flat, its tail falling slack behind it and its claws
    open on the ground."""
    def death(frame, n=4):
        share = (frame + 1) / 4
        rot = {'body': (7 - 4 * share, 0, 3 * share)}
        for (s, k) in kind.GROUPS:
            rot.update(kind.LEGS[s, k].turn(swing=4 * share, raise_=-35 * share, knee=-70 * share))
        rot.update(kind._tail(14 * (1 - share), lift=55 * (1 - share) - 8 * share, sway=6 + 10 * share))
        rot.update(kind._claws(spread=14 + 10 * share, raise_=-5 - 10 * share, nip=10))
        return rot
    return death


OWN = {'rat': {'death': rat_death}, 'bat': {'death': bat_death}, 'spider': {'death': spider_death},
       'scorpion': {'idle': scorpion_idle, 'death': scorpion_death}}


def register(name, kind):
    """The beast's module (`kind`) given the moves it lacks, in its own ANIMS, so its pose_for poses them."""
    for anim, make in OWN[name].items():
        kind.ANIMS[anim] = make(kind)
    assert all(own in kind.ANIMS for own, _ in MOVES[name].values()), f'{name}: a move its module cannot pose'


def frames_check():
    """Every death's fall has a share for each of its frames."""
    for name, moves in MOVES.items():
        assert len(HEIGHT[name]) == moves['death'][1], name
    assert math.isclose(min(min(h) for h in HEIGHT.values()), 0.0)
