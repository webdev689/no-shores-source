"""The Fishing Rod's skins the Angler sells (content/fishing/angler.json): each its cane, grip and fittings as Blender's
materials in the skin's own colours, for the first person's rod (fprod.py, a variant a skin) and the figure's
(props3p.py, a layer a skin). A wood skin keeps the cane's grain; a lacquer, a bone or a gilt one is smooth, and its
fittings shine as their metal does. The page names each layer by the skin's id (client/src/player/rodLayers.ts)."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SKINS = json.load(open(os.path.join(HERE, '..', '..', '..', '..', 'content', 'fishing', 'angler.json')))['skins']
IDS = tuple(skin['id'] for skin in SKINS)
# each skin's cane (whether its grain shows, metal, roughness, specular) and its fittings' (metal, roughness)
FINISH = {
    'driftwood': ((True, 0.0, 0.9, 0.15), (0.6, 0.55)),
    'brass_bound': ((True, 0.0, 0.6, 0.3), (0.9, 0.3)),
    'whalebone': ((False, 0.0, 0.45, 0.4), (0.7, 0.35)),
    'lacquered_red': ((False, 0.0, 0.2, 0.7), (0.2, 0.3)),
    'gilded': ((False, 0.9, 0.3, 0.6), (0.9, 0.25)),
    'moonscale': ((False, 0.3, 0.25, 0.7), (0.8, 0.25)),
}


def linear(hex_colour):
    """A page's hex colour as Blender's linear RGB."""
    srgb = [int(hex_colour[k:k + 2], 16) / 255 for k in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def skin_of(skin_id):
    return next(skin for skin in SKINS if skin['id'] == skin_id)


def materials(skin_id, cane, grip, fittings):
    """A skin's cane, grip and fittings as materials named `cane`, `grip` and `fittings`."""
    import axes
    import materials as made
    skin = skin_of(skin_id)
    (grain, metal, rough, spec), (fit_metal, fit_rough) = FINISH[skin_id]
    colour = linear(skin['cane'])
    if grain:
        wood = axes.wood(cane, tuple(c * 0.55 for c in colour), colour, scale=(160.0, 160.0, 4.0))
    else:
        wood = made.plain(cane, colour, metal=metal, rough=rough, spec=spec)
    return {cane: wood,
            grip: made.plain(grip, linear(skin['grip']), rough=0.9),
            fittings: made.plain(fittings, linear(skin['fittings']), metal=fit_metal, rough=fit_rough, spec=0.6)}
