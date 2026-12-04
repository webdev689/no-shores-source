//! The Crossings' levers, wheels and floods as the room keeps them (`dungeon::Crossing`): each a breakable a player's
//! hit works as one is broken, standing still to be seen. A lever thrown lays its section at once; a wheel turned
//! raises its flood, whose floats stand risen CROSSING_RISE_TICKS on. Each stands again with the breakables, never
//! while a player, fallen or not, or a living foe is over its space, so no section or float is taken from under one.

use super::{Breaks, Kind};
use crate::Room;
use combat::fighter::FighterId;
use dungeon::CrossingKind;
use movement::Block;

/// How long a flood's water takes to rise to its doorways, ticks: twelve seconds.
pub const CROSSING_RISE_TICKS: u64 = 12 * 60;

/// What a dungeon's Crossings add to what a hit breaks, after all else so every bit before keeps its number: each
/// drawbridge's levers in the order its sections are crossed, each flood's wheel and then the flood itself, each of
/// its space by number. None is a solid.
pub(crate) fn crossing_pieces(dungeon: &dungeon::Dungeon) -> Vec<Breaks> {
    let mut pieces = Vec::new();
    for (number, space) in dungeon.spaces.iter().enumerate() {
        let Some(crossing) = &space.crossing else { continue };
        let piece = |kind, at| Breaks { kind, at, solid: None, of: Some(number), behind: None, crushed: None };
        match crossing.kind {
            CrossingKind::Drawbridge => pieces.extend(crossing.levers.iter().map(|&at| piece(Kind::Lever, at))),
            CrossingKind::Flood => {
                pieces.push(piece(Kind::Wheel, crossing.levers.first().copied().unwrap_or_default()));
                let floats = crossing.opens.iter();
                let risen = floats.fold([f64::MAX, f64::MAX, f64::MIN, f64::MIN, f64::MAX, f64::MIN], |all, float| {
                    core::array::from_fn(|axis| {
                        if matches!(axis, 0 | 1 | 4) { all[axis].min(float[axis]) } else { all[axis].max(float[axis]) }
                    })
                });
                pieces.push(piece(Kind::Flood, risen));
            }
        }
    }
    pieces
}

/// The blocks each of what a hit breaks on a dungeon's ground lays once worked, by its number: a lever's section
/// lowered, a flood's floats risen; as the room stands them and the page predicts with them.
#[must_use]
pub fn crossing_opens(
    dungeon: &dungeon::Dungeon,
    ground: &crate::dungeon_ground::DungeonGround,
) -> Vec<(usize, Block)> {
    let laid = &ground.breakable;
    let block =
        |&[min_x, min_y, max_x, max_y, bottom, top]: &[f64; 6]| Block { min_x, min_y, max_x, max_y, top, bottom };
    let mut levers = vec![0; dungeon.spaces.len()];
    let mut opens = Vec::new();
    for (number, each) in laid.iter().enumerate() {
        let Some((space, crossing)) = each
            .of
            .filter(|_| matches!(each.kind, Kind::Lever | Kind::Flood))
            .and_then(|space| Some((space, dungeon.spaces.get(space)?.crossing.as_ref()?)))
        else {
            continue;
        };
        if each.kind == Kind::Flood {
            opens.extend(crossing.opens.iter().map(|float| (number, block(float))));
            continue;
        }
        opens.extend(crossing.opens.get(levers[space]).map(|section| (number, block(section))));
        levers[space] += 1;
    }
    opens
}

/// Whether a breakable is a Crossing's: a lever, a wheel or a flood.
pub(crate) const fn works_crossing(kind: Kind) -> bool {
    matches!(kind, Kind::Lever | Kind::Wheel | Kind::Flood)
}

impl Room {
    /// A wheel `by` turned: the flood after it in the list rises, standing its floats CROSSING_RISE_TICKS on.
    pub(super) fn turn_wheel(&mut self, wheel: usize, by: FighterId) {
        self.finds.breakables.rising.push((wheel + 1, self.clock + CROSSING_RISE_TICKS, by));
    }

    /// Each tick: each flood whose water has risen stands its floats, unless its wheel stood again first or it has
    /// risen already (its wheel turned again while it rose), so no float is laid twice.
    pub(super) fn keep_crossings(&mut self) {
        let clock = self.clock;
        let (due, rising): (Vec<_>, Vec<_>) =
            self.finds.breakables.rising.iter().copied().partition(|&(_, at, _)| at <= clock);
        if due.is_empty() {
            return;
        }
        self.finds.breakables.rising = rising;
        let list = &self.finds.breakables.list;
        let turned = |flood: usize| {
            list.get(flood - 1).is_some_and(|wheel| wheel.kind == Kind::Wheel && !wheel.standing)
                && list.get(flood).is_some_and(|flood| flood.standing)
        };
        let risen: Vec<(usize, FighterId)> =
            due.into_iter().filter(|&(flood, ..)| turned(flood)).map(|(flood, _, by)| (flood, by)).collect();
        for &(flood, by) in &risen {
            self.break_one(flood, by);
        }
        self.set_breakables_down(&risen.iter().map(|&(flood, _)| flood).collect::<Vec<_>>(), true);
    }

    /// Whether any of `bodies` stands over the space a Crossing's piece at `at` stands in, inside its rim, where a
    /// fall kills.
    pub(super) fn over_crossing(&self, at: [f64; 6], bodies: &[[f64; 3]]) -> bool {
        let zones = self.section.as_ref().map_or(&[][..], |section| &section.fall_zones[..]);
        let inside =
            |[min_x, min_y, max_x, max_y]: [f64; 4], [x, y]: [f64; 2]| x > min_x && x < max_x && y > min_y && y < max_y;
        let middle = [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3])];
        let Some(&zone) = zones.iter().find(|&&zone| inside(zone, middle)) else { return false };
        bodies.iter().any(|body| inside(zone, [body[0], body[1]]))
    }

    /// Lays or takes the blocks what was worked of `numbers` opens: a lever's section, a flood's floats.
    pub(super) fn open_crossings(&mut self, numbers: &[usize], open: bool) {
        let blocks: Vec<Block> = (self.finds.breakables.opens.iter())
            .filter(|(number, _)| numbers.contains(number))
            .map(|&(_, block)| block)
            .collect();
        for block in blocks {
            if open {
                self.stand_block(block);
            } else {
                self.take_block(block);
            }
        }
    }
}

#[cfg(test)]
#[path = "dungeon_crossings_tests.rs"]
mod dungeon_crossings_tests;
