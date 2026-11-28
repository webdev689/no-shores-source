//! The wire of a patrol zone's field: its asks, a fast travel to a landing zone and a patrol task taken at a beacon,
//! each by its number in the ask's `node`; and the gear message's patrol beacons and the task a player holds.

use crate::wire::overlook::wire as messages;
use flatbuffers::FlatBufferBuilder;
use room::Asked;

/// A fast travel to one of the node's landing zones, by its number in `node`.
pub const FAST_TRAVEL: u8 = 97;
/// A patrol task taken at one of the zone's patrol beacons, by its number in `node`.
pub const TAKE_PATROL: u8 = 98;

/// The field's ask of an ask's kind and `node`; none for another kind.
pub(crate) fn asked_of(kind: u8, node: u8) -> Option<Asked> {
    match kind {
        FAST_TRAVEL => Some(Asked::FastTravel { zone: node }),
        TAKE_PATROL => Some(Asked::TakePatrol { beacon: node }),
        _ => None,
    }
}

/// A field's ask's arguments over `args`; `args` as they are for another ask.
pub(crate) fn ask_args<'built>(asked: &Asked, args: messages::AskArgs<'built>) -> messages::AskArgs<'built> {
    match *asked {
        Asked::FastTravel { zone } => messages::AskArgs { kind: FAST_TRAVEL, node: zone, ..args },
        Asked::TakePatrol { beacon } => messages::AskArgs { kind: TAKE_PATROL, node: beacon, ..args },
        _ => args,
    }
}

/// The gear message's `args` with the zone's patrol beacons (x, y each, none outside a zone with patrol tasks), the
/// task `patrol` holds (its number, count and target; empty for none) and how many it has done.
pub(crate) fn with_patrol<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    room: &room::Room,
    patrol: room::patrol_tasks::Patrol,
    args: messages::GearArgs<'built>,
) -> messages::GearArgs<'built> {
    let beacons: Vec<f64> = room.beacons().iter().flatten().copied().collect();
    let beacons = (!beacons.is_empty()).then(|| builder.create_vector(&beacons));
    let held = patrol.task.and_then(|(task, count)| {
        let (_, target) = room::patrol_tasks::TASKS.get(usize::from(task))?;
        let wide = |number: u32| u16::try_from(number).unwrap_or(u16::MAX);
        Some([u16::from(task), wide(count), wide(*target)])
    });
    let task = Some(builder.create_vector(held.as_ref().map_or(&[][..], |held| &held[..])));
    messages::GearArgs { beacons, patrol: task, patrols_done: patrol.done, ..args }
}
