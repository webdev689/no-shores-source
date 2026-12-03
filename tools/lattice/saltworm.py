"""The Old Saltworm, the great worm in the den at the foot of the Saltworm Warrens' Worm's Throat: no man, a worm as
long as a ship, of which the fight sees the forepart risen out of the salt, its hide grey-brown and ringed, crusted
white with salt, a churned mound of salt round where it breaks out of the floor; its head a blunt round maw ringed with
bone teeth turned inward, one fang longer than the rest (Saltfang, which is cut from it). Built on the forge's body only
for its rig: the man's body is never drawn (BODY), and each ring of the worm hangs on the trunk's joints from the hips
up, so the trunk's turns bend the worm. Its layers are its own (`saltworm_coils`, `saltworm_jaw`), not the Lattice's.
Drawn by render.py; its moves are saltworm_moves.py's."""
import numpy as np

import growth
import materials
from body import blob, blob_mesh
from rig import rest
from saltworm_moves import MOVES  # noqa: F401

PREFIX = 'saltworm_'   # its layers' names begin with its own, not `lattice_<foe>_`
BODY = False           # the man's body is its rig alone
HANDS = False
CLUSTERS = []          # no crystal grows on it
STRAIN = 'red'
SEED = 54
PARTS = ['coils', 'jaw']
MAKE = {'scale': 1.6}
WORK = (700, 700)
BELOW = {move: 30 for move in MOVES}   # rows under the ground for the mound it breaks out of
HIDE = (0.11, 0.09, 0.07)     # grey-brown, dark: the hide between its rings
RING = (0.07, 0.055, 0.045)   # each ring's ridge, darker
SALT = (0.55, 0.53, 0.48)     # the crust of salt dried on it, and the mound
MAW = (0.02, 0.006, 0.006)    # the wet dark in its mouth
BONE = (0.42, 0.38, 0.3)      # its teeth
CHAIN = ['pelvis', 'spine', 'chest', 'neck', 'head']
WIDE = [0.3, 0.28, 0.25, 0.22, 0.21]   # its girth at each joint, metres on the forge's body, the head's the maw's


def stations():
    """Each joint's rest place up the trunk, from the ground under the hips to the crown, with the girth there."""
    points = [np.array(rest(joint)) for joint in CHAIN]
    ground = points[0] * np.array((1.0, 1.0, 0.0))
    crown = points[-1] + np.array((0.0, -0.05, 0.16))
    return [ground, *points, crown], [WIDE[0] * 1.08, *WIDE, WIDE[-1]]


def coils(hide, ring, salt):
    """Its body from the floor to its head, a segment between each pair of joints hung on the lower, a ridged ring at
    each joint and between, salt crusted round it, and the mound of salt it broke out of."""
    points, wide = stations()
    pick = np.random.default_rng(SEED)
    made = []
    for k, (a, b) in enumerate(zip(points, points[1:])):
        joint = CHAIN[max(k - 1, 0)] if k < len(CHAIN) else CHAIN[-1]
        # a round tube of balls run a little past both joints into its neighbours', never one flat lens between them,
        # so the worm is one body however its joints bend
        steps = np.linspace(-0.2, 1.2, max(3, int(np.linalg.norm(b - a) / (wide[k + 1] * 0.4)) + 2))
        tube = [blob(a + (b - a) * t, (girth * 0.78,) * 3)   # overlapping balls swell past their own size
                for t in steps for girth in [wide[k] + (wide[k + 1] - wide[k]) * float(np.clip(t, 0, 1))]]
        body = blob_mesh(f'saltworm_segment_{k}', tube, res=0.008)
        body.materials.append(hide)
        # two rings a segment, standing proud of the tube's swell, so it reads ringed from every side
        rings = [blob(a + (b - a) * t, (girth * 1.12, girth * 1.12, 0.045), along=tuple(b - a))
                 for t in (0.5, 1.0) for girth in [wide[k] + (wide[k + 1] - wide[k]) * t]]
        ridge = blob_mesh(f'saltworm_ring_{k}', rings, res=0.006)
        ridge.materials.append(ring)
        crust = [blob(a + (b - a) * pick.uniform(0.1, 0.9) + np.array((np.cos(turn), np.sin(turn), 0.0)) * wide[k] * 0.88,
                      (0.06, 0.06, 0.04)) for turn in pick.uniform(0, 2 * np.pi, 6)]
        dried = blob_mesh(f'saltworm_salt_{k}', crust, res=0.005)
        dried.materials.append(salt)
        made.append((joint, [growth.linked(mesh.name, mesh) for mesh in (body, ridge, dried)]))
    heaps = [blob(points[0] + np.array((np.cos(t) * 0.42, np.sin(t) * 0.42, 0.0)), (0.16, 0.16, 0.07))
             for t in np.linspace(0, 2 * np.pi, 9, endpoint=False)]
    mound = blob_mesh('saltworm_mound', heaps, res=0.008)
    mound.materials.append(salt)
    made.append(('pelvis', [growth.linked(mound.name, mound)]))
    return made


def jaw(maw, bone):
    """Its maw at the head's front, a dark round mouth, the teeth round its rim turned in, and Saltfang, one fang
    half as long again, at its lower edge."""
    points, wide = stations()
    head = points[-2]
    mouth = head + np.array((0.0, -wide[-1] * 0.9, 0.04))
    dark = blob_mesh('saltworm_maw', [blob(mouth, (wide[-1] * 0.72, 0.05, wide[-1] * 0.72))], res=0.005)
    dark.materials.append(maw)
    made = [growth.linked(dark.name, dark)]
    for k, t in enumerate(np.linspace(0, 2 * np.pi, 14, endpoint=False)):
        rim = mouth + np.array((np.cos(t), 0.0, np.sin(t))) * wide[-1] * 0.7
        inward = (mouth - rim) / np.linalg.norm(mouth - rim) + np.array((0.0, -0.4, 0.0))
        long = 1.5 if k == 10 else 1.0   # Saltfang, at the lower edge
        made.append(growth.shard(f'saltworm_tooth_{k}', rim, inward, 0.08 * long, 0.022, k, bone, widest=0.4))
    return made


def parts(fighter):
    hide = materials.plain('saltworm.hide', HIDE, rough=0.7, spec=0.3)
    ring = materials.plain('saltworm.ring', RING, rough=0.6, spec=0.35)
    salt = materials.plain('saltworm.salt', SALT, rough=0.95, spec=0.1)
    maw = materials.plain('saltworm.maw', MAW, rough=0.2, spec=0.7)
    bone = materials.plain('saltworm.bone', BONE, rough=0.5, spec=0.4)
    body = [ob for joint, obs in coils(hide, ring, salt) for ob in growth.hung(fighter, joint, obs)]
    return {'coils': body, 'jaw': growth.hung(fighter, 'head', jaw(maw, bone))}
