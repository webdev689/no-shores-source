//! How a garrison's groups stand: a band drawn, a post found among the open points, the seas they stand at, a group
//! standing again by airship once cleared, and one of its foes stood at its place; and Wildlife's packs (`packs.rs`).

use super::{Group, foe_type, index};
use crate::Room;
use combat::fighter::FighterId;
use combat::sight::apart;
use naval::random::Mulberry32;
use reach::Section;

/// A group of two to four, each foe drawn from `from`.
pub(super) fn band(draws: &mut Mulberry32, from: &[(u8, ::foes::Rank)]) -> Group {
    let size = 2 + index(draws, 3);
    let members = (0..size).map(|_| from[index(draws, from.len())]).collect();
    Group { members, leads: false, farthest: false }
}

/// Tries the open points in turn, each the one `pick` names, until `post` stands a post at one; only that one clears
/// the points within POSTS_APART of it, so a point refused takes no good point near it with it.
pub(super) fn first_post<T>(
    open: &mut Vec<(f64, f64)>,
    draws: &mut Mulberry32,
    pick: impl Fn(&[(f64, f64)], &mut Mulberry32) -> usize,
    mut post: impl FnMut((f64, f64), &mut Mulberry32) -> Option<T>,
) -> Option<T> {
    while !open.is_empty() {
        let point = open.remove(pick(open, draws));
        if let Some(stood) = post(point, draws) {
            open.retain(|&other| apart([other.0, other.1], [point.0, point.1]) >= super::POSTS_APART);
            return Some(stood);
        }
    }
    None
}

impl Room {
    /// Sets the difficulty the room's voyage set out at, and raises the garrison standing to it. Only Normal seas stand
    /// a Breach's gate, as a run asks its zone's Normal room alone whether its gate opened.
    pub fn set_difficulty(&mut self, difficulty: gear::Difficulty) {
        self.difficulty = difficulty;
        if difficulty != gear::Difficulty::Normal {
            self.breach_gate = None;
        }
        self.raise_garrison();
    }

    /// A group of the garrison standing again: under the open sky it comes back by airship.
    pub(crate) fn stand_group_again(&mut self, post: usize) {
        self.stand_post(post);
        let standing = self.garrison[post].standing.clone();
        self.by_airship(&standing);
    }

    /// Stands the `nth` foe of a post's group at its place, idle, facing as it was posted, leashed to it, at its level
    /// raised by the seas and with its shield whole, if it has one.
    pub(super) fn stand_member(&mut self, post: usize, nth: usize) -> Option<FighterId> {
        let (number, rank, place, facing) = *self.garrison[post].members.get(nth)?;
        let (level, shield) = *self.garrison[post].girds.get(nth)?;
        let id = self.stand_foe(foe_type(number)?, rank, place, facing, None);
        self.gird(id, self.at_seas(level), shield);
        self.foes.get_mut(&id)?.brain.posted_at(place, facing);
        Some(id)
    }
}

#[path = "packs.rs"]
mod packs;
pub(crate) use packs::pack_rooms;

#[cfg(test)]
#[path = "packs_tests.rs"]
mod packs_tests;

/// The open point farthest from the nearest spawn; the first of any as far.
pub(super) fn farthest(open: &[(f64, f64)], section: &Section) -> usize {
    let from_spawns = |&(x, y): &(f64, f64)| {
        section.spawns.iter().map(|&[sx, sy]| apart([x, y], [sx, sy])).fold(f64::INFINITY, f64::min)
    };
    let mut best = 0;
    for (at, point) in open.iter().enumerate() {
        if from_spawns(point) > from_spawns(&open[best]) {
            best = at;
        }
    }
    best
}
