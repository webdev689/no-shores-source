//! Wildlife's packs: the giant rats, bats, spiders and scorpions. A pack is of one kind, drawn evenly from the four,
//! its count drawn evenly from the kind's: rats and bats all Minor, a pack of spiders or scorpions led by a Major. In a
//! dungeon a band room holds a pack in place of its Tithe band one time in four.

use crate::garrison::{Group, draws_of, index};
use ::foes::Rank::{Major, Minor};
use ::foes::roster::{GIANT_BAT, GIANT_RAT, GIANT_SCORPION, GIANT_SPIDER};
use naval::random::Mulberry32;

/// Each kind of pack: its type, the fewest and the most of it, and whether its first comes Major.
const PACKS: [(u8, usize, usize, bool); 4] =
    [(GIANT_RAT, 3, 4, false), (GIANT_BAT, 2, 3, false), (GIANT_SPIDER, 2, 3, true), (GIANT_SCORPION, 1, 2, true)];

/// A dungeon's band room holds a pack in place of its band at this chance, drawn from a stream of its own by the
/// room's number.
const PACK_ROOM_CHANCE: f64 = 0.25;
const PACK_ROOM_STREAM: u64 = 0x7061_636b_5f72_6f6f;

/// A pack, drawn: of `size` animals when it is given, else of a count drawn evenly from its kind's.
pub(crate) fn pack(draws: &mut Mulberry32, size: Option<usize>) -> Group {
    let (number, least, most, led) = PACKS[index(draws, PACKS.len())];
    let size = size.unwrap_or_else(|| least + index(draws, most - least + 1));
    let members = (0..size).map(|nth| (number, if led && nth == 0 { Major } else { Minor })).collect();
    Group { members, leads: false, farthest: false }
}

/// The pack a dungeon's band room of `count` foes holds in place of its band, one time in four, drawn from the
/// room's own stream; none for the rest.
pub(crate) fn room_pack(seed: u64, room: usize, count: usize) -> Option<Group> {
    let mut draws = draws_of(seed ^ PACK_ROOM_STREAM ^ (room as u64).wrapping_mul(0x9e37_79b9_7f4a_7c15));
    (draws.draw() < PACK_ROOM_CHANCE).then(|| pack(&mut draws, Some(count)))
}

/// The packs a dungeon's band rooms hold, each `(room, its band's count)` in turn: each as `room_pack` draws it, and,
/// where none drew one, one room of two or more holds a pack all the same, drawn, so "a few rooms" never comes to none.
pub(crate) fn pack_rooms(seed: u64, rooms: &[(usize, usize)]) -> Vec<Option<Group>> {
    let mut packs: Vec<Option<Group>> = rooms.iter().map(|&(room, count)| room_pack(seed, room, count)).collect();
    if rooms.len() > 1 && packs.iter().all(Option::is_none) {
        let mut draws = draws_of(seed ^ PACK_ROOM_STREAM);
        let nth = index(&mut draws, rooms.len());
        packs[nth] = Some(pack(&mut draws, Some(rooms[nth].1)));
    }
    packs
}
