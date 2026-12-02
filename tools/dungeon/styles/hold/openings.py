"""The hold's openings: the bulkhead doorways (a planked door on strap hinges swung back flat, and one torn half off
its hinges), the portal's hatch with its ladder rising out of it, the exit's companionway up to the daylight, and the
ship's lantern on its hook for the torch.

A doorway's frame stands on both faces of the code's jambs (x ±0.9..±1.6, y 0..0.3), the room's face at y < 0 and the
corridor's mirrored past y 0.3; the way under z 2.3 within x ±0.8 stays clear, so the doors stand open against the
bulkhead. The portal and the exit stand round the code's face, y 0..0.3, everything inside x ±0.7 kept over z 2.4.
"""
import details

from shapes import ring as torus

from .forms import BACK, FRONT, OPEN, barnacles, bent, board, grip, make, nail, rod, strap, timber, weed

JAMB_MIDDLE = 0.15
# How a door's room face is layered, metres along y: the bulkhead's planks, the leaf, its ledges and its straps.
PLANK_Y = (-0.035, 0.0)
LEAF_Y = (-0.072, -0.037)
LEDGE_Y = (-0.104, -0.072)
STRAP_Y = -0.104
POST_X = (0.8, 1.02)
HEAD_Z = (2.3, 2.56)


def bulkhead(kit, seed, x0, x1, z0, z1, y=PLANK_Y, width=0.2, missing=()):
    """Upright planks of a bulkhead from x0 to x1, their tops worn ragged, alternately of the hull's two planking
    records; the numbers in `missing` torn out."""
    draw = details.seeded(seed)
    count = max(1, round((x1 - x0) / width))
    step = (x1 - x0) / count
    middle_y = sum(y) / 2
    return [make(kit, board((x0 + step * (n + 0.5), middle_y, z0), (x0 + step * (n + 0.5), middle_y,
                                                                      z1 - draw.uniform(0.0, 0.04)),
                            step - 0.01, y[1] - y[0], up=BACK, ragged=(0.0, 0.03), caps=(False, True),
                            seed=f'{seed}{n}'), 'stone' if n % 2 else 'stoneAlt') for n in range(count)
            if n not in missing]


def frame_half(kit, seed, missing=((), ()), shells=4):
    """The room's face of a doorway's east half: the door post, the head and the bulkhead planked round them."""
    found = [make(kit, timber((sum(POST_X) / 2, -0.05, 0.0), (sum(POST_X) / 2, -0.05, HEAD_Z[0]), POST_X[1] - POST_X[0],
                              0.1, up=BACK, chamfer=0.02, caps=OPEN, seed=f'{seed}.post')),
             make(kit, timber((0.0, -0.055, sum(HEAD_Z) / 2), (1.14, -0.055, sum(HEAD_Z) / 2), HEAD_Z[1] - HEAD_Z[0],
                              0.11, up=BACK, chamfer=0.02, caps=(False, True),
                              seed=f'{seed}.head'))]
    found += bulkhead(kit, f'{seed}.side', POST_X[1], 1.6, 0.0, 2.62, missing=missing[0])
    found += bulkhead(kit, f'{seed}.over', 0.0, 1.6, HEAD_Z[1], 3.36, width=0.22, missing=missing[1])
    if shells:
        found.append(make(kit, barnacles(f'{seed}.shells', shells,
                                         lambda a, b: (POST_X[0] + 0.03 + 0.17 * a, -0.095, 0.03 + 0.4 * b), BACK),
                          'bone'))
    found.append(make(kit, weed(f'{seed}.weed', [(1.1, -0.04, 0.35), (1.35, -0.04, 0.28)], out=BACK), 'rope',
                      smooth=40.0))
    return found


def leaf(kit, seed, x0=0.83, x1=1.57, top=2.22, snap=None):
    """A door's planked leaf swung back flat on the bulkhead, its hinges at x0: planks on two ledges and a brace,
    strap hinges across the ledges to the pintles on the post. With `snap` (a height) its planks end broken there."""
    draw = details.seeded(seed)
    found = []
    count = 4
    step = (x1 - x0) / count
    for n in range(count):
        x = x0 + step * (n + 0.5)
        end = 0.04 if snap is None else snap + draw.uniform(-0.25, 0.25)
        found.append(make(kit, board((x, sum(LEAF_Y) / 2, top), (x, sum(LEAF_Y) / 2, end), step - 0.008,
                                     LEAF_Y[1] - LEAF_Y[0], up=BACK, snapped=(0.0, 0.08 if snap else 0.0),
                                     seed=f'{seed}.plank{n}'), 'stoneAlt'))
    heights = (0.42, 1.86) if snap is None else (1.86,)
    for z in heights:
        found.append(make(kit, board((x0 + 0.02, sum(LEDGE_Y) / 2, z), (x1 - 0.03, sum(LEDGE_Y) / 2, z), 0.15,
                                     LEDGE_Y[1] - LEDGE_Y[0], up=BACK, seed=f'{seed}.ledge{z}')))
        found.append(make(kit, strap([(x0 - 0.01, STRAP_Y, z), (x1 - 0.18, STRAP_Y, z)], 0.045, 0.006, BACK),
                          'iron'))
        found.append(make(kit, rod((x0 - 0.01, STRAP_Y - 0.004, z - 0.06), (x0 - 0.01, STRAP_Y - 0.004, z + 0.06),
                                   0.012, 6), 'iron'))
        found += [make(kit, nail((x, STRAP_Y - 0.006, z), BACK, 0.016, 0.005), 'iron') for x in (x0 + 0.2, x0 + 0.45)]
        found.append(make(kit, strap([(x1 - 0.2, LEDGE_Y[0] + 0.001, z - 0.02), (x1 - 0.22, LEDGE_Y[0] + 0.001,
                                                                                    z - 0.3)], 0.03, 0.003, BACK),
                          'ore'))
    if snap is None:
        brace = [(x0 + 0.1, sum(LEDGE_Y) / 2, 0.52), (x1 - 0.12, sum(LEDGE_Y) / 2, 1.76)]
        found.append(make(kit, bent(brace, LEDGE_Y[1] - LEDGE_Y[0], 0.13, across=FRONT)))
    return found


def _both_faces(kit, room_face):
    """The room's face, its mirror on the corridor's side."""
    return kit.join([room_face, kit.mirror(room_face, 'y', JAMB_MIDDLE)])


def door_a(kit):
    half = kit.join(frame_half(kit, 'hold.door.a'))
    frame = _both_faces(kit, kit.join([half, kit.mirror(half, 'x')]))
    leaves = kit.join(leaf(kit, 'hold.door.a.leaf'))
    return kit.join([frame, leaves, kit.mirror(leaves, 'x')], 'door.a')


def door_b(kit):
    """The same bulkhead stove in, planks torn out of it over the head and beside the posts; on each face one leaf
    hangs askew from its top hinge and the other is torn away to a stub on its strap."""
    east = kit.join(frame_half(kit, 'hold.door.b', missing=((1,), (1, 4, 5)), shells=2))
    west = kit.join(frame_half(kit, 'hold.door.b.west', missing=((0,), (2, 3)), shells=0))
    kit.scale(west, -1, 1, 1)
    frame = _both_faces(kit, kit.join([east, west]))
    hanging = kit.join(leaf(kit, 'hold.door.b.leaf', x1=1.38))
    kit.rotate(hanging, -5, 'y', about=(0.85, 0.0, 1.86))
    stub = kit.join(leaf(kit, 'hold.door.b.stub', x1=1.38, snap=1.55))
    kit.scale(stub, -1, 1, 1)
    # The corridor's face has its pair as well, the other way about, so the wreck shows from either side.
    room = kit.join([hanging, stub])
    corridor = kit.mirror(room, 'y', JAMB_MIDDLE)
    kit.scale(corridor, -1, 1, 1)
    return kit.join([frame, room, corridor], 'door.b')


def portal(kit):
    """A hatch's coaming stood round the dark way down, its planked lid thrown back against the bulkhead over it, and
    the ladder's stiles rising either side to their rounded heads."""
    found = [make(kit, timber((-1.16, 0.13, 2.55), (1.16, 0.13, 2.55), 0.26, 0.26, chamfer=0.025, facets=0.01,
                              check='bottom', stations=3, ragged=(0.04, 0.04), seed='hold.portal.head'))]
    for side in (-1, 1):
        found.append(make(kit, timber((side * 0.82, 0.12, 0.0), (side * 0.82, 0.12, 2.42), 0.22, 0.24, up=FRONT,
                                      chamfer=0.025, facets=0.01, check='top', caps=OPEN,
                                      seed=f'hold.portal.post{side}')))
        found += bulkhead(kit, f'hold.portal.plank{side}', min(side * 0.93, side * 1.3), max(side * 0.93, side * 1.3),
                          0.0, 2.42, y=(0.0, 0.035), width=0.18)
        stile = [(side * 1.1, 0.2, 0.0), (side * 1.1, 0.2, 1.05), (side * 1.06, 0.17, 1.22), (side * 0.97, 0.12, 1.28)]
        found.append(make(kit, bent(stile, 0.09, 0.06, across=FRONT, caps=(False, True)), smooth=40.0))
        found.append(make(kit, grip((side * 0.95, 0.12, 0.7), (side * 1.1, 0.2, 0.7), 0.018, 5), 'iron'))
        found.append(make(kit, barnacles(f'hold.portal.shells{side}', 10,
                                         lambda a, b, s=side: (s * (0.72 + 0.2 * a), 0.24, 0.02 + 0.5 * b), FRONT),
                          'bone'))
        found.append(make(kit, weed(f'hold.portal.weed{side}', [(side * 0.78, 0.245, 0.55), (side * 0.88, 0.245, 0.4),
                                                               (side * 1.2, 0.04, 0.3)]), 'rope', smooth=40.0))
        found.append(make(kit, nail((side * 0.82, 0.26, 2.55), FRONT, 0.04, 0.015), 'iron'))
    # The lid, thrown back: its planks upright on the bulkhead over the head, a ring on its ledges.
    found += bulkhead(kit, 'hold.portal.lid', -0.7, 0.7, 2.7, 3.06, y=(0.0, 0.04), width=0.2)
    for z in (2.78, 2.98):
        found.append(make(kit, board((-0.64, 0.055, z), (0.64, 0.055, z), 0.1, 0.03, up=FRONT,
                                     seed=f'hold.portal.ledge{z}')))
    found.append(make(kit, kit_ring((0.0, 0.085, 2.84), 0.06, 0.009), 'iron'))
    found.append(make(kit, strap([(0.0, 0.07, 2.92), (0.0, 0.07, 2.86)], 0.04, 0.008, FRONT), 'iron'))
    return kit.join(found, 'portal')


def kit_ring(centre, radius, tube):
    return torus(centre, radius, tube, axis=(0.0, 1.0, 0.0), sides=10, tube_sides=4)


def exit_frame(kit):
    """The companionway: its posts and head round the way out, the hatchway over it open to the daylight, the
    ladder's last treads against the sky, man-ropes slung down either side."""
    found = [make(kit, timber((-1.2, 0.13, 2.54), (1.2, 0.13, 2.54), 0.24, 0.26, chamfer=0.025, facets=0.01,
                              check='bottom', stations=3, ragged=(0.04, 0.04), seed='hold.exit.head'))]
    for side in (-1, 1):
        found.append(make(kit, timber((side * 0.83, 0.12, 0.0), (side * 0.83, 0.12, 2.4), 0.24, 0.24, up=FRONT,
                                      chamfer=0.025, facets=0.01, check='top', caps=OPEN,
                                      seed=f'hold.exit.post{side}')))
        # The hatchway's cheeks over the head, either side of the light.
        found.append(make(kit, timber((side * 0.84, 0.15, 2.64), (side * 0.84, 0.15, 3.1), 0.24, 0.3, up=FRONT,
                                      chamfer=0.02, caps=(False, False), seed=f'hold.exit.cheek{side}')))
        found += bulkhead(kit, f'hold.exit.plank{side}', min(side * 0.95, side * 1.3), max(side * 0.95, side * 1.3),
                          0.0, 2.4, y=(0.0, 0.035), width=0.18)
        stanchion = (side * 1.12, 0.2, 1.0)
        found.append(make(kit, rod((side * 1.12, 0.03, 0.98), (side * 1.12, 0.22, 1.0), 0.014, 5), 'iron'))
        found.append(make(kit, kit_ring((stanchion[0], 0.22, 1.0), 0.03, 0.008), 'iron'))
        sag = details.sag_path((side * 0.98, 0.24, 2.36), (side * 1.12, 0.22, 1.03), 0.08, steps=6)
        found.append(kit.rope(sag, radius=0.018, sides=5, step=0.12))
        found.append(make(kit, barnacles(f'hold.exit.shells{side}', 8,
                                         lambda a, b, s=side: (s * (0.73 + 0.2 * a), 0.24, 0.02 + 0.35 * b), FRONT),
                          'bone'))
    # The daylight through the hatchway, and the ladder's treads going up into it.
    found.append(kit.polygon([(-0.72, 0.012, 2.66), (-0.72, 0.012, 3.08), (0.72, 0.012, 3.08), (0.72, 0.012, 2.66)],
                             part='wax', smooth=None))
    for number, (z, y) in enumerate(((2.74, 0.2), (2.96, 0.1))):
        found.append(make(kit, board((-0.72, y, z), (0.72, y, z), 0.14, 0.035, caps=OPEN,
                                     seed=f'hold.exit.tread{number}')))
    found.append(make(kit, timber((-0.7, 0.2, 3.07), (0.7, 0.2, 3.07), 0.2, 0.06, chamfer=0.01, caps=OPEN,
                                  seed='hold.exit.coaming')))
    return kit.join(found, 'exit')


def sconce(kit):
    """A ship's lantern hung on a hook from an iron arm: a pan under the flame, four corner posts, two panes of horn
    left and two broken out, a pierced hood and its ring."""
    found = [make(kit, timber((0.0, 0.02, -0.4), (0.0, 0.02, 0.5), 0.13, 0.04, up=FRONT, chamfer=0.0,
                              seed='hold.sconce.block'))]
    # The arm out from the block and down into the hook the lantern's hood hangs on.
    arm = [(0.0, 0.04, 0.36), (0.0, 0.2, 0.42), (0.0, 0.35, 0.42), (0.0, 0.35, 0.29)]
    found.append(make(kit, bent(arm, 0.02, 0.016, across=(1, 0, 0)), 'iron'))
    middle = (0.0, 0.35)
    # The pan the flame stands in, under the code's cup.
    found.append(make(kit, timber((0.0, middle[1], -0.175), (0.0, middle[1], -0.1), 0.13, 0.13, up=FRONT,
                                  chamfer=0.0), 'iron'))
    for sx in (-1, 1):
        for sy in (-1, 1):
            found.append(make(kit, timber((sx * 0.062, middle[1] + sy * 0.058, -0.14),
                                          (sx * 0.062, middle[1] + sy * 0.058, 0.2), 0.012, 0.012, chamfer=0.0,
                                          caps=OPEN), 'iron'))
    hood = kit.lathe([(0.09, 0.0), (0.03, 0.07), (0.0, 0.09)], 0.0, middle[1], 0.2, sides=4,
                     part='iron', smooth=None)
    kit.rotate_z(hood, 45, about=middle)
    found.append(hood)
    # Two panes of horn left, one of them cracked off half way; the other two sides open.
    low, front, side = -0.1, middle[1] - 0.058, middle[1] + 0.058
    found.append(kit.polygon([(-0.062, side, low), (-0.062, side, 0.2), (0.062, side, 0.2), (0.062, side, low)],
                             part='glow', smooth=None))
    found.append(kit.polygon([(0.062, front, low), (0.062, side, low), (0.062, side, 0.04), (0.062, front, 0.09)],
                             part='glow', smooth=None))
    return kit.join(found, 'sconce')
