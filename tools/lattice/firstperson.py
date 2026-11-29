"""The Lattice's weapons in first person: each kind's own first-person forge run for the metal `Lattice`, handed the
Lattice's mesh (arsenal.py) in that forge's frame and its materials on that forge's roles, its crystal graded in its
own colours, never grey, so no dye touches it. Run from tools/forge/ with Blender's module:

    python -I ../lattice/firstperson.py --weapon mace --out <folder> [--records 0] [--samples 32]"""
import argparse
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import arsenal  # noqa: E402  (its path set to the forge's, and the Lattice's set registered as the suit's)
import armoury  # noqa: E402
import numpy as np  # noqa: E402

import armour as A  # noqa: E402

METAL = arsenal.METAL
# the crystal's grade by brightness: as the suit's (armoury.py `CRYSTAL`), held off grey, its brightness lifted first,
# as the first person's lamp leaves it darker than the figure's light does
CRYSTAL = {'lum': [[0.0, 20.0, 50.0, 100.0, 180.0, 255.0], [60.0, 135.0, 175.0, 210.0, 240.0, 255.0]],
           'colours': armoury.CRYSTAL}
EDGE = 0.002   # a lit edge seen this close: a third person's would be a band


def arrays(mesh, roles, turn=None):
    """An armour kit `mesh` as the first-person forge takes a part: (vertices, triangles, material a triangle). Every
    face has its own corners, so each facet takes the light as one (the forge shades smooth), fanned into triangles;
    each of its slots onto `roles` (a slot to a material's index). `turn` maps the vertices into that forge's frame;
    a mirror among them turns the triangles over."""
    v = np.concatenate(mesh.v)
    vs, ts, ms = [], [], []
    for face, slot in zip(mesh.f, mesh.m):
        base = len(vs)
        vs += [v[i] for i in face]
        ts += [(base, base + k, base + k + 1) for k in range(1, len(face) - 1)]
        ms += [roles[slot]] * (len(face) - 2)
    v, t = np.array(vs), np.array(ts)
    if turn is not None:
        v, mirrored = turn(v)
        if mirrored:
            t = t[:, ::-1]
    return v, t, np.array(ms)


def glow(name):
    """The purple crystal's light, as along the suit's every edge."""
    import materials
    import metals
    colour, strength = armoury.LIGHT
    m = materials.plain(name, metals._linear(colour), rough=0.6)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = (*metals._linear(colour), 1)
    b.inputs['Emission Strength'].default_value = strength
    return m


def plain(name, rgb, rough=0.7):
    """A matte material of `rgb` (0-255), lit as the forge's fittings are."""
    import materials
    import metals
    from fpmodel import _diffuse
    return _diffuse(materials.plain(name, metals._linear(rgb), rough=rough))


def crystal(name):
    """The crystal drawn grey, as every metal is: its grade (`CRYSTAL`) lays its colours by brightness."""
    return plain(name, (220, 220, 220), rough=0.35)


# ---- the mace -------------------------------------------------------------------------------------------------------

def mace():
    """The mace's forge (fpmaces.py) handed the Lattice's: its part in the same frame as the third person's, its crystal
    on the head and its sleeves, its light on the glow, its leather on the grip, its dark core on the haft."""
    import fpmaces
    import fpwarhammers
    part, palette, own = fpmaces.part, fpmaces.palette, fpmaces.own_grade
    roles = {A.S_PLATE: fpmaces.HEAD, A.S_TRIM: fpmaces.SLEEVE, A.S_GLOW: fpmaces.GLOW, A.S_LEATHER: fpmaces.GRIP,
             A.S_STRAP: fpmaces.GRIP, A.S_DARK: fpmaces.HAFT}
    fpmaces.part = lambda S, metal: arrays(arsenal.mace(), roles) if metal == METAL else part(S, metal)
    fpmaces.palette = lambda metal: stuffs({'macehead': 'crystal', 'mace_sleeve': 'crystal', 'mace_edge': 'crystal',
                                            'mace_accent': 'crystal', 'mace_glow': 'glow', 'mace_grip': 'leather',
                                            'macehaft': 'dark'}) if metal == METAL else palette(metal)
    fpmaces.own_grade = lambda metal: dict.fromkeys(fpmaces.METAL, CRYSTAL) if metal == METAL else own(metal)
    return fpmaces.main


def stuffs(by_role):
    """The Lattice's materials under a forge's names for each role (`crystal`, `glow`, `leather`, `dark`)."""
    make = {'crystal': crystal, 'glow': glow, 'leather': lambda n: plain(n, A.LEATHER), 'dark': lambda n: plain(n, A.DARK)}
    return {name: make[role](name) for name, role in by_role.items()}


# ---- the warhammer --------------------------------------------------------------------------------------------------

def warhammer():
    """The warhammer's forge (fpwarhammers.py) handed the Lattice's: its part as the third person's turned back, end for
    end and lowered by the third person's hold (blunts3p.py `make`), its crystal on the head and collar."""
    import blunts3p
    import fpwarhammer
    import fpwarhammers as W
    part, palette, own = W.part, W.palette, W.own_grade
    roles = {A.S_PLATE: fpwarhammer.HEAD, A.S_TRIM: fpwarhammer.COLLAR, A.S_DARK: fpwarhammer.HAFT, A.S_GLOW: W.GLOW,
             A.S_LEATHER: W.GRIP, A.S_STRAP: W.GRIP}
    turn = lambda v: ((v - (0.0, 0.0, blunts3p.HAMMER_LOW)) * (-1.0, 1.0, 1.0), True)  # noqa: E731
    W.part = lambda S, metal: arrays(arsenal.warhammer(), roles, turn) if metal == METAL else part(S, metal)
    W.palette = lambda metal: stuffs({'hammer_head': 'crystal', 'hammer_collar': 'crystal', 'hammer_accent': 'crystal',
                                      'hammer_glow': 'glow', 'hammer_grip': 'leather', 'haft': 'dark'}) \
        if metal == METAL else palette(metal)
    W.own_grade = lambda metal: dict.fromkeys(W.METAL, CRYSTAL) if metal == METAL else own(metal)
    return W.main


# ---- the staff ------------------------------------------------------------------------------------------------------

def staff():
    """The staff's forge (fpstaffs.py) handed the Lattice's: its head's top at the first person's pole top, its pole
    running on below the screen; its crystal on the head and its plates, its dark core the pole."""
    import fpstaffs as F
    part, palette, own = F.part, F.palette, F.own_grade
    roles = {A.S_PLATE: F.STUFF['head'], A.S_TRIM: F.STUFF['metal'], A.S_DARK: F.STUFF['wood'],
             A.S_GLOW: F.STUFF['vein'], A.S_LEATHER: F.STUFF['grip'], A.S_STRAP: F.STUFF['grip']}
    made = arsenal.staff()
    top = np.concatenate(made.v)[:, 2].max()
    F.part = lambda S, metal: arrays(made, roles, lambda v: (v + (0.0, 0.0, S['staff_len'] + S['cap_len'] - top),
                                                              False)) if metal == METAL else part(S, metal)
    F.palette = lambda metal: stuffs({'staff': 'dark', 'hammer_collar': 'crystal', 'lash': 'leather',
                                      'hammer_glow': 'glow', 'hammer_head': 'crystal', 'hammer_accent': 'crystal',
                                      'hammer_grip': 'leather'}) if metal == METAL else palette(metal)
    F.own_grade = lambda metal: {'hammer_head': CRYSTAL, 'hammer_collar': CRYSTAL} if metal == METAL else own(metal)
    return F.main


WEAPONS = {'mace': mace, 'warhammer': warhammer, 'staff': staff}


def main():
    asked = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    asked.add_argument('--weapon', required=True, choices=tuple(WEAPONS))
    known, rest = asked.parse_known_args()
    arsenal.register()
    arsenal.EDGE = EDGE
    run = WEAPONS[known.weapon]()
    sys.argv[1:] = ['--metals', METAL, *rest]
    run()


if __name__ == '__main__':
    main()
