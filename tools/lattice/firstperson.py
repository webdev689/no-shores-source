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
# the crystal's grade: each frame's own light, share for share, onto a fixed spread of the suit's colours
# (armoury.py `CRYSTAL`), so it reads the same red under every archive's lamp; held off grey
CRYSTAL = {'share': [[1.0, 10.0, 30.0, 50.0, 70.0, 90.0, 99.0], [70.0, 120.0, 160.0, 185.0, 205.0, 228.0, 248.0]],
           'colours': armoury.CRYSTAL}
EDGE = 0.002   # a lit edge seen this close: a third person's would be a band
# the warhammer's bare haft, lit: the archive's haft grade takes it down to the dark core it is, its shading kept (the
# suit's own dark, so near black before the grade, fell on the grade's blacks, a flat shape up close)
HAFT_TONE = (92, 86, 96)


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

    def lattice_palette():
        """Its materials, the haft and grip lit as the forge's own are: the grip lifted, the haft lit at `HAFT_TONE`
        and casting no shadow, so up close neither falls on the grade's blacks."""
        lift = lambda rgb: tuple(min(255.0, c * W.GRIP_LIFT ** (1 / 2.2)) for c in rgb)  # noqa: E731  (linear x2.5)
        out = stuffs({'hammer_head': 'crystal', 'hammer_collar': 'crystal', 'hammer_accent': 'crystal',
                      'hammer_glow': 'glow'})
        out['hammer_grip'] = plain('hammer_grip', lift(A.LEATHER))
        out['haft'] = fpwarhammer.shadowless(plain('haft', HAFT_TONE))
        return out
    W.palette = lambda metal: lattice_palette() if metal == METAL else palette(metal)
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


# ---- the battleaxe --------------------------------------------------------------------------------------------------

def axe():
    """The battleaxe's forge (fpmetals.py) handed the Lattice's: its part as the third person's raised by the third
    person's hold (gear.py `AXE_HOLD`), its crystal graded as the head over Daggerfall's axe grade."""
    import fpforge
    import fpmetals
    import fpmodel
    import fpsword
    import gear
    mats = ('axehead', 'haft', 'lattice_grip', 'lattice_glow')
    roles = {A.S_PLATE: 0, A.S_TRIM: 0, A.S_DARK: 1, A.S_LEATHER: 2, A.S_STRAP: 2, A.S_GLOW: 3}
    wield, own_load = fpmetals.wield, fpmetals.own_load

    def lattice_wield(metal, weapon='sword'):
        if metal != METAL:
            return wield(metal, weapon)
        base, palette, design = dict(fpmodel.WEAPONS[weapon]), fpmodel.palette, dict(fpsword.DESIGN)
        lift = lambda v: (v + (0.0, 0.0, gear.AXE_HOLD), False)  # noqa: E731
        fpmodel.WEAPONS[weapon] = {**base, 'parts': {'axe': lambda S: arrays(arsenal.axe(), roles, lift)},
                                   'mats': mats}
        fpmodel.palette = lambda: {**palette(), **stuffs({'axehead': 'crystal', 'haft': 'dark',
                                                          'lattice_grip': 'leather', 'lattice_glow': 'glow'})}
        return base, palette, design

    def lattice_load(weapon, metal, load):
        if metal != METAL:
            return own_load(weapon, metal, load)

        def graded(path):
            spec = load(path)
            for table in (fpforge.GRADE, *fpforge.RECORD_GRADE.values(), *fpforge.FRAME_GRADE.values()):
                table['axehead'] = CRYSTAL
            return spec
        return graded
    fpmetals.wield, fpmetals.own_load = lattice_wield, lattice_load
    sys.argv[1:1] = ['--weapon', 'battleaxe']
    return fpmetals.main


# ---- the crossbow ---------------------------------------------------------------------------------------------------

def crossbow():
    """The crossbow's forge (fpcrossbow.py, carried at a run) handed the Lattice's: its model is gear.py's, which
    arsenal.py hands the Lattice's; its crystal graded by its own colours. Its forge draws every metal it lists, so the
    list is the Lattice's alone."""
    import fpcrossbow
    import fpheldforge
    crystal_ramp = {'ramp': [[0.0, 20.0, 50.0, 100.0, 180.0, 255.0], [60.0, 135.0, 175.0, 210.0, 240.0, 255.0],
                             *armoury.CRYSTAL]}   # a held object's grade has no share: its light lifted as a ramp
    fpcrossbow.METALS = ('lattice',)
    fpcrossbow.variant_grade = lambda variant: {'xbow0': crystal_ramp, 'xbow1': crystal_ramp}
    sys.argv[1:1] = ['--spec', os.path.join(os.path.dirname(fpheldforge.__file__), 'specs', 'CROSSBOW.json'),
                     '--objects']
    return fpheldforge.main


# ---- the dagger and the sword, each in its own layer over the hand (fplayers.py) ------------------------------------

def dagger():
    """The dagger's forge handed the Lattice's (fpdaggers.py `design`): the whole dagger in the blade's place, its
    grip's middle in the fist's (the dagger's frame), its crystal graded as the blade."""
    import fpdagger as D
    import fpdaggers
    import fpforge
    import fpmodel
    design = fpdaggers.design
    roles = {A.S_PLATE: D.BLADE, A.S_TRIM: D.BLADE, A.S_GLOW: D.GLOW, A.S_LEATHER: D.GRIP, A.S_STRAP: D.GRIP,
             A.S_DARK: D.GRIP}
    middle = (arsenal.DAGGER_GRIP[0] + arsenal.DAGGER_GRIP[1]) / 2
    centred = lambda v: (v - (0.0, 0.0, middle), False)  # noqa: E731

    def lattice_design(metal):
        if metal != METAL:
            return design(metal)
        saved = dict(D.DESIGN), fpmodel.palette, fpforge.load
        D.DESIGN.update(blade=lambda S: arrays(arsenal.dagger(), roles, centred), hilt=lambda S: [])
        base, load = fpmodel.palette, fpforge.load
        fpmodel.palette = lambda: {**base(), **stuffs({'dagger_blade': 'crystal', 'dagger_glow': 'glow',
                                                       'dagger_grip': 'leather'})}
        fpforge.load = graded(load, ('dagger_blade',))
        return saved
    fpdaggers.design = lattice_design
    import fplayers
    sys.argv[1:1] = ['--weapon', 'dagger', '--sets', '']
    return fplayers.main


def sword():
    """The sword's forge handed the Lattice's (fpsword.py `sword`): the long sword or the short, its guard's underside
    on the fist's top as the forge sets its own, its crystal graded as the blade, its guard with it."""
    import fparm
    import fpmetals
    import fpsword as W
    names = fparm.mats() + W.SWORD_MATS
    roles = {A.S_PLATE: names.index('sword_blade'), A.S_TRIM: names.index('sword_blade'),
             A.S_GLOW: names.index('sword_glow'), A.S_LEATHER: names.index('sword_grip'),
             A.S_STRAP: names.index('sword_grip'), A.S_DARK: names.index('sword_grip')}
    ours = (METAL, METAL + W.SHORT)
    sword_, mats_, palette_, own_, own_load = W.sword, W.mats, W.palette, W.own_mats, fpmetals.own_load

    def lattice_sword(S, metal=None):
        metal = metal or W.DESIGN['metal']
        if metal not in ours:
            return sword_(S, metal)
        lift = lambda v: (v + (0.0, 0.0, W.fist_top(S) + W.GAP - arsenal.GUARD_UNDER), False)  # noqa: E731
        return arrays(arsenal.sword(short=metal != METAL), roles, lift)
    W.sword = lattice_sword
    W.mats = lambda metal=None: names if (metal or W.DESIGN['metal']) in ours else mats_(metal)
    W.own_mats = lambda metal: () if metal in ours else own_(metal)   # no hilt material past the sword's own
    W.palette = lambda metal=None: stuffs({'sword_blade': 'crystal', 'sword_glow': 'glow', 'sword_groove': 'crystal',
                                           'sword_inlay': 'crystal', 'sword_fit': 'crystal', 'sword_grip': 'leather',
                                           'sword_blade_glow': 'glow'}) \
        if (metal or W.DESIGN['metal']) in ours else palette_(metal)
    fpmetals.own_load = lambda weapon, metal, load: graded(load, ('sword_blade',)) if metal in ours \
        else own_load(weapon, metal, load)
    import fplayers
    sys.argv[1:1] = ['--weapon', 'sword', '--sets', '']
    return fplayers.main


def graded(load, names):
    """`load` (fpforge.py's) with the crystal's grade laid over each of `names` in the archive's, every record's and
    every frame's grades."""
    import fpforge

    def crystal_load(path):
        spec = load(path)
        for table in (fpforge.GRADE, *fpforge.RECORD_GRADE.values(), *fpforge.FRAME_GRADE.values()):
            table.update(dict.fromkeys(names, CRYSTAL))
        return spec
    return crystal_load


# ---- the flail ------------------------------------------------------------------------------------------------------

def flail():
    """The flail's forge (fpflails.py) handed the Lattice's: its handle up to the fitted flail's eye, its chain made
    again at each pose's swing, curl and sway, its crystal graded as the head."""
    import fpflails
    import fpforge
    import fpmodel
    import fpsword
    import flails
    wield = fpflails.wield
    mats = ('flail_head', 'flailwood', 'flail_grip', 'flail_core')
    roles = {A.S_PLATE: 0, A.S_TRIM: 0, A.S_DARK: 1, A.S_LEATHER: 2, A.S_STRAP: 2, A.S_GLOW: 3}

    def made(S, pose=None):
        p = pose or {}
        eye = flails.chain_curve(S)[0][0][2]
        return arrays(arsenal.flail(p.get('swing', 0.0), p.get('curl', 0.0), p.get('sway', 0.0), eye=eye), roles)

    def lattice_wield(metal):
        if metal != METAL:
            return wield(metal)
        base, palette, design = dict(fpmodel.WEAPONS['flail']), fpmodel.palette, dict(fpsword.DESIGN)
        load, classes = fpforge.load, dict(fpforge.CLASSES)
        fpmodel.WEAPONS['flail'] = {**base, 'parts': {'flail': made}, 'mats': mats,
                                    'posed_joints': lambda S, v, pose: made(S, pose)[0]}
        fpmodel.palette = lambda: {**palette(), **stuffs({'flail_head': 'crystal', 'flailwood': 'dark',
                                                          'flail_grip': 'leather', 'flail_core': 'glow'})}
        fpforge.load = graded(load, ('flail_head',))
        fpforge.CLASSES.update({'flail_head': 5})
        return (base, palette, design), load, classes
    fpflails.wield = lattice_wield
    return fpflails.main


# ---- the bow --------------------------------------------------------------------------------------------------------

def bow():
    """The bow's forge (fpbowlayers.py) handed the Lattice's make: a look (bows.py) whose limb is a keeled crystal
    stave laid along whatever line the bow's bend gives it, so it bends through every draw, blades rising off its back
    toward the tip and a point broken off the tip; its grip leather; its crystal graded as the collars are."""
    import bows
    import fpbowlayers
    import fpforge
    from armourkit import solid, tube
    look = {'metal': True, 'collars': False}
    bows.LOOK = {**bows.LOOK, METAL: look}
    limb, make_palette, wear = bows.limb, fpbowlayers.make_palette, fpbowlayers.wear

    def stave(c, w, a, b, x):
        m = arsenal.Mesh()
        a, b = np.asarray(a, float)[:, None], np.asarray(b, float)[:, None]
        back, belly = c + w * b * 1.3, c - w * b * 0.7
        rings = np.stack([back, c + x * a, belly, c - x * a], axis=1)
        solid(m, rings, 0.002, A.S_PLATE, closed=True, inward=lambda g: np.broadcast_to(c[:, None], g.shape))
        tube(m, back, EDGE, A.S_GLOW, n=4)
        along = np.gradient(c, axis=0)
        along /= np.linalg.norm(along, axis=1, keepdims=True)
        for share, length in ((0.12, 0.07), (0.26, 0.06), (0.4, 0.045)):   # points off its side, raked to the tip,
            i = int(share * (len(c) - 1))   # where the archer's eye meets them: its back faces away
            arsenal.crystal(m, c[i] - x * a[i, 0], along[i] * 0.8 - x, length, 0.011, sides=4, face=w[i])
        arsenal.crystal(m, c[-1], along[-1] + w[-1] * 0.3, 0.04, float(a[-1, 0]) * 1.5, sides=4, face=x)
        v, t, k = arrays(m, {A.S_PLATE: 0, A.S_GLOW: 1})
        return [(v, t[k == 0], 'metal'), (v, t[k == 1], 'vein')]
    bows.limb = lambda lk, c, w, a, b, x, *rest, **named: (stave(np.asarray(c, float), np.asarray(w, float), a, b,
                                                                  np.asarray(x, float)) if lk is look
                                                            else limb(lk, c, w, a, b, x, *rest, **named))
    fpbowlayers.make_palette = lambda metal: stuffs({'collar': 'crystal', 'vein': 'glow', 'hammer_head': 'crystal',
                                                     'hammer_accent': 'crystal', 'hammer_grip': 'leather',
                                                     'wrap': 'leather'}) if metal == METAL else make_palette(metal)

    def lattice_wear(metal):
        if metal != METAL:
            return wear(metal)
        fpforge.GRADE.update(dict.fromkeys(('collar', 'hammer_head', 'hammer_accent'), CRYSTAL))
        fpforge.CLASSES['wrap'] = 6   # its grip leather, graded as leather is, never dyed as metal
    fpbowlayers.wear = lattice_wear
    sys.argv[1:1] = ['--hands', '']
    return fpbowlayers.main


# ---- the shields ----------------------------------------------------------------------------------------------------

def shield():
    """The shields' forge (fpshield.py, drawn by fpheldforge.py) handed the Lattice's: no boards and no rim, its whole
    shield as the fittings, laid in the shield's plane (x across, y up, z the inside's normal) at the first person's
    size (shields3p.py `SCALE`, the first-person outline to a body's); the forge's handle, strap and arm kept. Every
    condition tier draws it whole: crystal shows no wear."""
    import fpheldforge
    import fpshield as F
    import shields3p
    boards, rim, fittings, palette = F._boards, F._rim, F.fittings, F.palette
    roles = {A.S_PLATE: F.OWN.index('facing'), A.S_TRIM: F.OWN.index('facing'), A.S_GLOW: F.OWN.index('seam'),
             A.S_LEATHER: F.OWN.index('strap'), A.S_STRAP: F.OWN.index('strap'), A.S_DARK: F.OWN.index('planks')}
    ours = lambda S: S.get('design') == METAL  # noqa: E731
    none = (np.zeros((0, 3)), np.zeros((0, 3), dtype=np.int64), np.zeros(0, dtype=bool), None)
    F._boards = lambda kind, S, pts: none if ours(S) else boards(kind, S, pts)
    F._rim = lambda pts, z, *rest, **named: [] if z is None else rim(pts, z, *rest, **named)

    def lattice_fittings(kind, S, pts, rim_):
        if not ours(S):
            return fittings(kind, S, pts, rim_)
        plane = lambda v: (v[:, [0, 2, 1]] * (-1.0, 1.0, 1.0) / shields3p.SCALE[kind], False)  # noqa: E731
        v, t, m = arrays(arsenal.shield(kind), roles, plane)
        return [(v, t[m == k], int(k)) for k in np.unique(m)]
    F.fittings = lattice_fittings
    F.DESIGNS = {**F.DESIGNS, METAL: {}}
    F.variants = lambda rec: tuple((tier, METAL) for tier in range(len(F.TIER_RECORDS)))
    F.variant_grade = lambda variant: {'facing': CRYSTAL}
    F.palette = lambda: {**palette(), 'seam': glow('seam'), 'facing': crystal('facing')}   # smooth, not dented
    sys.argv[1:1] = ['--spec', os.path.join(os.path.dirname(fpheldforge.__file__), 'specs', 'SHIELD.json'),
                     '--objects', '--no-hands']
    return fpheldforge.main


WEAPONS = {'mace': mace, 'warhammer': warhammer, 'staff': staff, 'axe': axe, 'crossbow': crossbow, 'dagger': dagger,
           'sword': sword, 'flail': flail, 'bow': bow, 'shield': shield}


def main():
    asked = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    asked.add_argument('--weapon', required=True, choices=tuple(WEAPONS))
    known, rest = asked.parse_known_args()
    arsenal.register()
    arsenal.EDGE = EDGE
    sys.argv[1:] = [] if known.weapon in ('crossbow', 'shield') else ['--metals', 'Lattice,LatticeShort' if known.weapon == 'sword'
                                                          else METAL]
    sys.argv += rest
    run = WEAPONS[known.weapon]()   # a kind's own forge may take arguments of its own
    run()


if __name__ == '__main__':
    main()
