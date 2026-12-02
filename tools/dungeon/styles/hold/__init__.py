"""The hold: the inside of a barren wreck boarded from the sea. Old dark oak gone grey with salt, weed and barnacles
low on every timber, rusted iron, a little water standing. A frame stands on both walls of every cell with a deck
beam laid across over them, as the mines' timber sets are laid. frames.py holds the frames, the decks and the mast;
openings.py the doorways, the portal's hatch, the companionway out and the lantern; fittings.py the features, the
floors and the stairs; landmarks.py the Gun Deck and the Captain's Cabin; bilge.py the Flooded Bilge.
"""
import catalog

from . import bilge, fittings, frames, landmarks, openings


def build(kit):
    """Every module of the hold: {name: object}."""
    return {
        'door.a': openings.door_a(kit), 'door.b': openings.door_b(kit),
        'pillar.base': frames.pillar_base(kit), 'pillar.shaft': frames.pillar_shaft(kit),
        'pillar.capital': frames.pillar_capital(kit),
        'wall.base': frames.wall_base(kit), 'wall.shaft': frames.wall_shaft(kit), 'wall.cap': frames.wall_cap(kit),
        'feature.a': fittings.feature_a(kit), 'feature.b': fittings.feature_b(kit),
        'ceiling.a': frames.ceiling_a(kit), 'ceiling.b': frames.ceiling_b(kit), 'ceiling.c': frames.ceiling_c(kit),
        'floor.a': fittings.floor_a(kit), 'floor.b': fittings.floor_b(kit),
        'sconce': openings.sconce(kit), 'portal': openings.portal(kit), 'exit': openings.exit_frame(kit),
        'stair.head': fittings.stair_head(kit), 'stair.side': fittings.stair_side(kit),
        'balustrade': fittings.balustrade(kit),
        'hold.gun-deck': landmarks.gun_deck(kit, catalog.landmark('hold.gun-deck')),
        'hold.flooded-bilge': bilge.flooded_bilge(kit, catalog.landmark('hold.flooded-bilge')),
        'hold.captains-cabin': landmarks.captains_cabin(kit, catalog.landmark('hold.captains-cabin')),
    }
