//! A player's Atheric bounties on the wire, in their gear: each held, with its step, its count and its pieces found,
//! and each finished.

use crate::messages;
use flatbuffers::{FlatBufferBuilder, WIPOffset};
use gear::Character;

/// A character's Atheric bounties as their gear carries them, left out when there is none.
pub fn atheric_bounties_of<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    character: &Character,
) -> Option<WIPOffset<flatbuffers::Vector<'built, flatbuffers::ForwardsUOffset<messages::GearAthericBounty<'built>>>>> {
    let held = &character.atheric_bounties;
    let bounties: Vec<_> = held
        .held
        .iter()
        .map(|(id, &(step, count))| (id, step, count, false))
        .chain(held.finished.iter().map(|id| (id, 0, 0, true)))
        .map(|(id, step, count, finished)| {
            let pieces: Vec<_> =
                held.pieces.get(id).into_iter().flatten().map(|piece| builder.create_string(piece)).collect();
            let pieces = (!pieces.is_empty()).then(|| builder.create_vector(&pieces));
            let id = Some(builder.create_string(id));
            let args = messages::GearAthericBountyArgs { id, step, count, finished, pieces };
            messages::GearAthericBounty::create(builder, &args)
        })
        .collect();
    (!bounties.is_empty()).then(|| builder.create_vector(&bounties))
}
