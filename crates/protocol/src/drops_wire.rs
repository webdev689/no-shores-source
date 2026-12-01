//! The drops lying for a player on the wire, carried with their gear: what each is, where it lies and flew from, how
//! long it flies yet, and an item lying as itself, whole.

use crate::messages;
use flatbuffers::{FlatBufferBuilder, ForwardsUOffset, Vector, WIPOffset};
use gear::At;
use room::{Drop, Dropped, PlayerId, Room};

/// Every drop lying for `player` in `room`, as the room keeps them.
pub(crate) fn drops_offset<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    room: &Room,
    player: PlayerId,
) -> WIPOffset<Vector<'built, ForwardsUOffset<messages::GearDrop<'built>>>> {
    let drops: Vec<Drop> = room.drops_for(player).cloned().collect();
    let drops: Vec<_> = drops
        .iter()
        .map(|drop| {
            let (at, from) = (Some(builder.create_vector(&drop.at)), Some(builder.create_vector(&drop.from)));
            let (kind, rarity, slot, tier, item) = match &drop.what {
                Dropped::Vestige(vestige) => (0, vestige.rarity as u8, vestige.slot as u8, 0, None),
                Dropped::AmmoBox => (1, 0, 0, 0, None),
                Dropped::Chest { tier, .. } => (3, 0, 0, *tier, None),
                Dropped::Item(item, _) | Dropped::Quest(_, item) => {
                    (4, item.rarity as u8, item.bucket as u8, 0, Some(item))
                }
            };
            // An item lying is none of the player's yet: it crosses as one carried, for its picture and its card.
            let item = item.map(|item| crate::item_wire::item_offset(builder, item, At::Carried, 0));
            let flying = u8::try_from(drop.rests.saturating_sub(room.clock())).unwrap_or(u8::MAX);
            let poured = drop.poured;
            let args = messages::GearDropArgs { id: drop.id, rarity, slot, at, kind, from, flying, tier, poured, item };
            messages::GearDrop::create(builder, &args)
        })
        .collect();
    builder.create_vector(&drops)
}

#[cfg(test)]
#[path = "drops_wire_tests.rs"]
mod drops_wire_tests;
