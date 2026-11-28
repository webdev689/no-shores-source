//! Patrol tasks, after Destiny 2's patrol beacons: in a patrol zone whose brief asks for them, a player at one of its
//! patrol beacons takes a short task, one at a time and held only while they stay in the zone. The room counts it as
//! it counts a bounty (`saw`), and pays it as it is done, a third of a first tier bounty at their level.

use crate::asks::{FALLEN, NOT_YET, OUT_OF_REACH};
use crate::{PlayerId, Room};
use gear::dice::Purpose;
use gear::objectives::{ELITE_RANK, Feat, Objective};

/// How near a beacon a player stands to take a task at it, metres: a metre past where the page offers it.
pub const BEACON_REACH_M: f64 = 4.0;
/// A task taken at a beacon: its own yes, as `TO_SHIP` is.
pub const PATROL_TAKEN: u8 = 111;

/// The tasks a beacon gives, by their number: what each counts and how many. The page words them by number.
pub const TASKS: [(Objective, u32); 3] = [
    (Objective::Fell { faction: None, rank: None, island: None }, 12),
    (Objective::Fell { faction: None, rank: Some(ELITE_RANK), island: None }, 1),
    (Objective::Gather { resource: None }, 2),
];

/// A player's patrol: the task held, by its number with its count, and how many they have done in the room.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Patrol {
    pub task: Option<(u8, u32)>,
    pub done: u16,
}

impl Room {
    /// The patrol beacons of a patrol zone whose brief asks for patrol tasks, each where a player takes one.
    pub fn set_beacons(&mut self, beacons: Vec<[f64; 2]>) {
        self.beacons = beacons;
    }

    /// The zone's patrol beacons, as `set_beacons` laid them.
    #[must_use]
    pub fn beacons(&self) -> &[[f64; 2]] {
        &self.beacons
    }

    /// Gives a player standing at beacon `beacon` a patrol task drawn from `TASKS`, another than the one they hold:
    /// `PATROL_TAKEN`, or why not (`OUT_OF_REACH` for a beacon the zone has not or one too far, `NOT_YET` before the
    /// accounts give the room the character, `FALLEN`).
    pub(crate) fn take_patrol(&mut self, player: PlayerId, beacon: u8) -> u8 {
        let Some(&[x, y]) = self.beacons.get(usize::from(beacon)) else { return OUT_OF_REACH };
        let drawn = self.dice(player).pick(Purpose::PatrolTask, 0, TASKS.len());
        let Some(found) = self.players.get_mut(&player) else { return OUT_OF_REACH };
        let body = found.fighter.body;
        if libm::hypot(body.x - x, body.y - y) > BEACON_REACH_M {
            return OUT_OF_REACH;
        }
        if !found.claimed {
            return NOT_YET;
        }
        if found.fighter.dead() || matches!(found.standing, crate::Standing::Dead { .. }) {
            return FALLEN;
        }
        let held = found.patrol.task.map(|(task, _)| usize::from(task));
        let task = if held == Some(drawn) { (drawn + 1) % TASKS.len() } else { drawn };
        found.patrol.task = Some((u8::try_from(task).unwrap_or(0), 0));
        found.gear_changed = true;
        PATROL_TAKEN
    }

    /// Counts a feat toward a player's patrol task; done, it pays them and is let go.
    pub(crate) fn patrol_saw(&mut self, player: PlayerId, feat: &Feat<'_>) {
        let Some(found) = self.players.get_mut(&player) else { return };
        let Some((task, count)) = found.patrol.task else { return };
        let Some((objective, target)) = TASKS.get(usize::from(task)) else { return };
        if !objective.counts(feat) {
            return;
        }
        found.gear_changed = true;
        if count + 1 < *target {
            found.patrol.task = Some((task, count + 1));
            return;
        }
        let (xp, aurem) = patrol_pay(found.character.level());
        found.character.earn_play_xp(xp, None);
        found.character.materials.add_aurem(aurem);
        found.patrol = Patrol { task: None, done: found.patrol.done.saturating_add(1) };
    }
}

/// What a patrol task pays at a level, in XP and Aurem: a third of a first tier bounty's (`bounty_pay`).
#[must_use]
pub fn patrol_pay(level: u8) -> (u32, u32) {
    let (xp, aurem) = gear::bounties::bounty_pay(level, 1);
    (xp / 3, aurem / 3)
}

#[cfg(test)]
#[path = "patrol_tasks_tests.rs"]
mod patrol_tasks_tests;
