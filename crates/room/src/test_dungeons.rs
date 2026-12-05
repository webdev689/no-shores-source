//! Test dungeons drawn by a key: a key's dungeons by their numbers, each its seed and one of the six styles, and the
//! shared room each stands as, so a test names a dungeon the same every run.

use crate::Room;
use crate::run::Run;
use ::foes::Rank::Miniboss;
use ::foes::roster::REEVE;
use dungeon::Dungeon;
use dungeon::lane::{self, Lane};

/// How many dungeons a test key draws: one of each style.
pub(crate) const DRAWN: usize = 6;

/// A test key's dungeon by its number: its seed, from the key, and its style. A key's six dungeons take the six
/// styles, one each, in an order shuffled by the key.
pub(crate) fn drawn(key: &str, number: usize) -> (u32, dungeon::Style) {
    let mut order: [usize; dungeon::STYLES.len()] = core::array::from_fn(|index| index);
    let mut lane = Lane::named(&format!("styles:{key}"));
    for last in (1..order.len()).rev() {
        order.swap(last, lane.below(last + 1));
    }
    (lane::named(&format!("dungeon:{key}:{number}")), dungeon::STYLES[order[number % order.len()]])
}

/// A test key's dungeon by its number as a shared room, a mission's gate on it, its garrison standing at `levels`
/// with a Reeve at its end, on the island of the key's region where the regions name it: none for a number past
/// DRAWN.
pub(crate) fn shared(key: &str, number: usize, levels: Option<(u8, u8)>) -> Option<Room> {
    if number >= DRAWN {
        return None;
    }
    let (seed, style) = drawn(key, number);
    let (name, laid) = (format!("{key}--dungeon-{number}"), Dungeon::forge(seed, style));
    let mut room = Room::laid_dungeon(&name, &laid, levels, (REEVE, Miniboss), Some(Run::default()))?;
    room.place = Some(gear::gate::Place::Mission);
    room.source = gear::Source::Dungeon;
    room.island = None;
    if let Some(region) = world::regions::of_node(key) {
        room.set_island(&region.island);
    }
    Some(room)
}

/// A test key's dungeon by its number as a sea island's run, on the island of the key's region where the regions name
/// it, else continent 1's.
pub(crate) fn run(key: &str, number: usize) -> crate::RunOf {
    let (seed, style) = drawn(key, number);
    let continent = world::regions::of_node(key).map_or("continent-1", |region| region.island.as_str());
    crate::RunOf::Sea { seed, style: style.key.to_owned(), continent: continent.to_owned() }
}
