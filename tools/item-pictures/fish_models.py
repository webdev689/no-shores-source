"""The fish the game's anglers land, each a model of its own built from a few shapes in an empty Blender scene, seen
side-on as a catch is held up: its body, its belly, its fins and tail, its eye, and what marks it (spots, bars, a
stripe, a bill, a glow). In the order of `content/fishing/fish.json`; `write.py` bakes them into the client.
"""
from scene import ball, mesh, rod

# Every fish is seen from its left side, a little from above, laid on the diagonal nose down to the right, so a long
# one fills the picture.
SIDE = {'azimuth': 0, 'elevation': 8, 'roll': -32}


def fin(points, colour, **kinds):
    """A flat fin: a polygon in the x-z plane (x along the fish, z up), a little thick across."""
    near = [(x, -0.025, z) for x, z in points]
    far = [(x, 0.025, z) for x, z in points]
    count = len(points)
    faces = [tuple(range(count)), tuple(count + index for index in reversed(range(count)))]
    faces += [(index, (index + 1) % count, count + (index + 1) % count, count + index) for index in range(count)]
    mesh(near + far, faces, colour, rough=0.6, **kinds)


def tail(at, size, colour, shape='fork', **kinds):
    """A tail fin behind `at` (x, z): forked, squared or rounded."""
    x, z = at
    if shape == 'fork':
        fin([(x + 0.05, z), (x - size, z + size * 0.9), (x - size * 0.55, z), (x - size, z - size * 0.9)], colour,
            **kinds)
    elif shape == 'square':
        fin([(x + 0.05, z + 0.08), (x - size, z + size * 0.7), (x - size * 0.9, z), (x - size, z - size * 0.7),
             (x + 0.05, z - 0.08)], colour, **kinds)
    else:
        fin([(x + 0.05, z), (x - size * 0.7, z + size * 0.6), (x - size, z), (x - size * 0.7, z - size * 0.6)],
            colour, **kinds)


def body(length, depth, colour, belly, width=0.38, at=(0, 0), glow=0.0, metal=0.0):
    """A fish's body, `length` long and `depth` deep, its belly lighter under it, and its eye near its nose."""
    x, z = at
    kinds = {'glow': glow, 'metal': metal, 'rough': 0.35}
    ball(0.5, (x, 0, z), colour, stretch=(length, width, depth), rings=16, **kinds)
    ball(0.5, (x + length * 0.04, -0.03, z - depth * 0.18), belly, stretch=(length * 0.86, width * 0.92, depth * 0.62),
         rings=16, rough=0.4, glow=glow)
    eye((x + length * 0.36, -width * 0.42, z + depth * 0.12), depth)


def eye(at, depth=0.5):
    """An eye: a pale ring and a dark pupil, big enough to stand two cells at the picture's 24."""
    x, y, z = at
    ball(0.085 + depth * 0.05, (x, y, z), '#f4ead2', rough=0.2)
    ball(0.055 + depth * 0.035, (x + 0.005, y - 0.05, z), '#120e0a', rough=0.2)


def dots(points, colour, size=0.05, width=0.38, **kinds):
    """Spots on the fish's near side."""
    for x, z in points:
        ball(size, (x, -width * 0.5, z), colour, stretch=(1, 0.5, 1), rings=6, **kinds)


def bars(xs, depth, colour, width=0.38, **kinds):
    """Dark bars down the fish's near side."""
    for x in xs:
        ball(0.5, (x, -width * 0.44, 0.02), colour, stretch=(0.07, 0.12, depth * 0.82), rings=8, **kinds)


def grey_char():
    body(2.0, 0.55, '#56625a', '#d8603c')
    fin([(0.1, 0.25), (-0.15, 0.48), (-0.35, 0.24)], '#56605e')
    fin([(0.35, -0.12), (0.12, -0.35), (0.02, -0.12)], '#c96a4a')
    tail((-0.95, 0), 0.45, '#56605e')
    dots([(0.5, 0.08), (0.2, -0.05), (-0.1, 0.1), (-0.4, -0.02), (0.05, 0.15), (-0.55, 0.12)], '#e8c4a0')


def frostjaw_cod():
    body(2.0, 0.66, '#7a7448', '#ece6d2', width=0.42)
    fin([(0.35, 0.28), (0.15, 0.5), (0.0, 0.28)], '#6f7458')
    fin([(-0.05, 0.28), (-0.25, 0.46), (-0.45, 0.26)], '#6f7458')
    fin([(-0.1, -0.28), (-0.35, -0.42), (-0.5, -0.24)], '#6f7458')
    tail((-0.95, 0), 0.4, '#6f7458', 'square')
    rod((0.98, -0.05, -0.2), (1.04, -0.05, -0.5), 0.035, '#d8d2b8')
    dots([(0.4, 0.05), (0.1, 0.12), (-0.2, 0.05), (-0.5, 0.1), (0.25, -0.05)], '#5d6148', size=0.04, width=0.42)


def ice_pike():
    body(2.6, 0.5, '#5d7f6a', '#e8eed8', width=0.32)
    fin([(-0.75, 0.17), (-0.95, 0.38), (-1.15, 0.16)], '#486553')
    tail((-1.25, 0), 0.38, '#486553')
    rod((1.15, 0, 0.0), (1.6, 0, -0.02), 0.14, '#5d7f6a', tip=0.05)
    dots([(0.6, 0.0), (0.2, 0.08), (-0.2, -0.02), (-0.6, 0.06), (0.4, 0.1), (0.0, -0.06)], '#cfe8e0', size=0.045,
         width=0.32)


def pale_sturgeon():
    body(2.9, 0.55, '#b6b3a4', '#f0ece0', width=0.36)
    for x in (0.9, 0.55, 0.2, -0.15, -0.5, -0.85):
        ball(0.09, (x, -0.02, 0.26), '#4a4838', stretch=(1.4, 1, 1.1), rings=6)
        ball(0.07, (x - 0.15, -0.2, 0.0), '#5a5846', stretch=(1.4, 1, 1), rings=6)
    for x in (1.45, 1.55):
        rod((x, -0.08, -0.12), (x, -0.08, -0.32), 0.025, '#4a4838')
    fin([(-0.9, 0.18), (-1.05, 0.34), (-1.25, 0.16)], '#9a9788')
    fin([(-1.35, 0.05), (-1.8, 0.45), (-1.6, -0.05), (-1.65, -0.18)], '#9a9788')
    rod((1.35, 0, -0.02), (1.75, 0, -0.1), 0.1, '#b6b3a4', tip=0.02)
    rod((1.4, -0.08, -0.16), (1.42, -0.08, -0.3), 0.015, '#e8e4d4')


def saltmere_herring():
    body(1.8, 0.42, '#24527a', '#eef4f6', width=0.3, metal=0.35)
    ball(0.5, (0.0, -0.15, 0.02), '#1a2e44', stretch=(1.5, 0.03, 0.035), rings=6)
    fin([(0.05, 0.2), (-0.1, 0.38), (-0.3, 0.19)], '#4a7088')
    tail((-0.85, 0), 0.38, '#4a7088')


def copper_bream():
    body(1.8, 0.95, '#b8743a', '#ecc88a', width=0.3, metal=0.4)
    fin([(0.35, 0.45), (0.0, 0.7), (-0.5, 0.42)], '#8a5328')
    fin([(0.1, -0.45), (-0.2, -0.62), (-0.45, -0.38)], '#8a5328')
    tail((-0.85, 0), 0.45, '#8a5328')


def mud_eel():
    for index, (x, z) in enumerate([(1.0, 0.0), (0.55, -0.12), (0.1, -0.05), (-0.35, 0.1), (-0.8, 0.05)]):
        ball(0.5, (x, 0, z), '#6a5634', stretch=(0.62, 0.3, 0.4 - index * 0.03), rings=10, rough=0.3)
    ball(0.5, (0.6, -0.02, -0.16), '#8a7a4e', stretch=(1.6, 0.22, 0.12), rings=10)
    fin([(0.6, 0.1), (-1.05, 0.15), (-1.15, 0.05), (0.5, 0.06)], '#3a3020')
    ball(0.5, (1.35, 0, 0.02), '#4a3c22', stretch=(0.42, 0.32, 0.34), rings=10, rough=0.3)
    rod((1.5, -0.12, -0.06), (1.62, -0.12, -0.04), 0.02, '#1a140c')
    eye((1.38, -0.16, 0.09), 0.3)


def ghost_carp():
    body(2.0, 0.85, '#e8e6dc', '#f8f6ee', width=0.4, glow=0.15)
    fin([(0.35, 0.4), (0.0, 0.62), (-0.55, 0.38)], '#d8d4c4', glow=0.1)
    tail((-0.95, 0), 0.5, '#d8d4c4', glow=0.1)
    rod((0.98, -0.12, -0.1), (1.04, -0.12, -0.28), 0.018, '#c8c0a8')
    dots([(0.25, 0.12), (-0.15, -0.05), (-0.45, 0.18)], '#d88a5a', size=0.09, width=0.4)


def sandfin_mullet():
    body(2.0, 0.5, '#a89a74', '#f0e8d2', width=0.36)
    fin([(0.2, 0.24), (0.05, 0.42), (-0.1, 0.24)], '#e0c890')
    fin([(-0.25, 0.22), (-0.4, 0.38), (-0.55, 0.2)], '#e0c890')
    tail((-0.95, 0), 0.4, '#e0c890')
    for z in (0.08, -0.04):
        ball(0.5, (0, -0.17, z), '#8a7e5c', stretch=(1.6, 0.04, 0.03), rings=6)


def reef_snapper():
    body(2.0, 0.72, '#c8443a', '#f0b4a0', width=0.36)
    fin([(0.4, 0.34), (0.1, 0.58), (-0.55, 0.32)], '#a8332a')
    fin([(-0.1, -0.34), (-0.35, -0.5), (-0.55, -0.3)], '#a8332a')
    tail((-0.95, 0), 0.45, '#a8332a', 'square')


def parrot_wrasse():
    body(2.0, 0.7, '#3aa88a', '#a8e0d0', width=0.36)
    fin([(0.45, 0.33), (0.1, 0.5), (-0.6, 0.3)], '#e8803a')
    tail((-0.95, 0), 0.42, '#e8803a', 'round')
    bars((0.55, 0.15, -0.25), 0.7, '#3a64c8', width=0.36)
    ball(0.5, (0.85, -0.1, -0.05), '#f0d0c0', stretch=(0.22, 0.22, 0.2), rings=8)


def sunscale_grouper():
    body(2.2, 0.85, '#c8962a', '#f0d890', width=0.46, glow=0.1)
    fin([(0.4, 0.4), (0.1, 0.6), (-0.7, 0.36)], '#a87a1e')
    fin([(-0.2, -0.4), (-0.45, -0.58), (-0.7, -0.36)], '#a87a1e')
    tail((-1.05, 0), 0.45, '#a87a1e', 'round')
    dots([(0.55, 0.15), (0.25, -0.05), (-0.05, 0.2), (-0.35, 0.0), (-0.65, 0.18), (0.4, -0.2), (-0.2, -0.25)],
         '#f8e070', size=0.07, width=0.46, glow=0.6)


def silver_mackerel():
    body(2.0, 0.45, '#3a7a5a', '#e8f0f2', width=0.32, metal=0.4)
    for x in (0.55, 0.3, 0.05, -0.2, -0.45):
        ball(0.5, (x, -0.15, 0.1), '#10261c', stretch=(0.09, 0.06, 0.3), turn=(0, 25, 0), rings=6)
    fin([(0.15, 0.22), (0.0, 0.38), (-0.2, 0.2)], '#2e5260')
    for x in (-0.6, -0.7, -0.8):
        fin([(x, 0.13), (x - 0.04, 0.2), (x - 0.08, 0.12)], '#d8c050')
    tail((-0.95, 0), 0.42, '#2e5260')


def bluefin_bonito():
    body(2.2, 0.6, '#2a4a88', '#e8eef4', width=0.4, metal=0.3)
    for z in (0.18, 0.08):
        ball(0.5, (0.0, -0.19, z), '#1a2e58', stretch=(1.7, 0.04, 0.03), rings=6)
    fin([(0.25, 0.28), (0.05, 0.5), (-0.2, 0.28)], '#1a2e58')
    fin([(0.4, -0.05), (0.0, -0.18), (0.05, -0.04)], '#3a5aa0')
    tail((-1.05, 0), 0.52, '#1a2e58')


def lantern_squid():
    ball(0.5, (-0.2, 0, 0.0), '#b04a6e', stretch=(1.6, 0.5, 0.55), rings=14, glow=0.1)
    fin([(-0.9, 0.0), (-1.15, 0.3), (-0.8, 0.12)], '#c85a7a', glow=0.2)
    fin([(-0.9, 0.0), (-1.15, -0.3), (-0.8, -0.12)], '#c85a7a', glow=0.2)
    ball(0.5, (0.72, 0, 0.0), '#e8869e', stretch=(0.4, 0.42, 0.42), rings=10)
    ball(0.06, (0.75, -0.2, 0.07), '#120e0a')
    # four thick arms fanned wide and darker than the mantle, so they read apart at 24 cells
    for index in range(3):
        z = -0.3 + index * 0.3
        rod((0.85, -0.05, z * 0.3), (2.2 - abs(index - 1) * 0.2, -0.05, z * 2.2), 0.08, '#e8869e', tip=0.035)
    dots([(0.25, 0.04), (-0.6, 0.04)], '#30e8ff', size=0.16, width=0.5, glow=6.0)


def pale_swordfish():
    body(2.4, 0.55, '#8a9aac', '#eef0f2', width=0.4, metal=0.25)
    fin([(0.45, 0.25), (0.35, 0.7), (0.15, 0.25)], '#6a7a8c')
    tail((-1.15, 0), 0.62, '#6a7a8c')
    rod((1.1, 0, 0.06), (2.0, 0, 0.04), 0.11, '#c8ccd0', tip=0.02)


def gilded_albacore():
    body(2.2, 0.62, '#2a4a6a', '#f2eacc', width=0.4, metal=0.5)
    ball(0.5, (0.05, -0.04, -0.02), '#e8c24a', stretch=(1.9, 0.4, 0.2), rings=10, metal=0.6, glow=0.25)
    fin([(0.35, -0.02), (-0.45, -0.12), (0.2, -0.1)], '#e8c24a', metal=0.6, glow=0.3)
    fin([(0.2, 0.28), (0.0, 0.48), (-0.2, 0.28)], '#e8c24a', metal=0.6)
    tail((-1.05, 0), 0.52, '#2a4a6a')


def moonscale_eel():
    for index, (x, z) in enumerate([(1.0, 0.05), (0.55, -0.08), (0.1, 0.0), (-0.35, 0.12), (-0.8, 0.04)]):
        ball(0.5, (x, 0, z), '#4a5a80', stretch=(0.62, 0.26, 0.34 - index * 0.05), rings=10, metal=0.5, glow=0.1)
    fin([(0.6, 0.15), (-1.05, 0.17), (-1.15, 0.07), (0.5, 0.1)], '#3a4a70', glow=0.1)
    # its moonlit scales: big pale spots glowing on a dark body, so the glow reads at 24 cells
    dots([(0.95, 0.06), (0.1, 0.02), (-0.75, 0.06)], '#e8f4ff', size=0.12, width=0.3, glow=5.0)
    eye((1.22, -0.13, 0.1), 0.3)


def storm_marlin():
    body(2.9, 0.6, '#1a2440', '#9aa8c8', width=0.42, metal=0.3)
    fin([(0.95, 0.26), (0.75, 1.25), (0.0, 1.05), (-0.75, 0.6), (-0.9, 0.26)], '#3a3a8a', glow=0.35)
    tail((-1.4, 0), 0.8, '#1a2440')
    rod((1.35, 0, 0.06), (2.4, 0, 0.03), 0.11, '#5a6a88', tip=0.02)
    for x, z in ((0.6, 0.0), (0.25, 0.1), (-0.1, -0.02), (-0.45, 0.08)):
        ball(0.5, (x, -0.2, z), '#9adcff', stretch=(0.04, 0.03, 0.2), turn=(0, 25, 0), rings=6, glow=4.0)


# Each fish in content/fishing/fish.json's order: its id, its model, and its view.
FISH = [(name.__name__, name, SIDE) for name in (
    grey_char, frostjaw_cod, ice_pike, pale_sturgeon, saltmere_herring, copper_bream, mud_eel, ghost_carp,
    sandfin_mullet, reef_snapper, parrot_wrasse, sunscale_grouper, silver_mackerel, bluefin_bonito, lantern_squid,
    pale_swordfish, gilded_albacore, moonscale_eel, storm_marlin)]
