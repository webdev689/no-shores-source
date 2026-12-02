"""The common kit, which serves every climate: wreckage, ruins, the dungeon's doors, the isles' landmarks and camps, the
Grey Tithe's storehouse and signs, and caches."""
from kits import doors, landmarks, ruins, signs, storehouse, wreck


def build(kit):
    return {**wreck.pieces(kit), **ruins.pieces(kit), **doors.pieces(kit), **landmarks.pieces(kit),
            **storehouse.pieces(kit), **signs.pieces(kit)}
