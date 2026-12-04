//! What comes down when a player strikes it, as Diablo III's collapses do: a pillar, a chandelier, a leaning wall or a
//! scaffold (`dungeon::collapses`) crushes the floor it falls on. Every foe standing there is killed by the player who
//! brought it down, its spoils as any kill's, but a Miniboss, a Boss or the room's end foe, which loses a quarter of
//! its whole health; every wooden piece, pot and barrel there is smashed by them. No player is ever harmed by one. A
//! chandelier's ring hangs out of a swing's and an Art's reach, high up: a shot, a ball or a bolt brings it down,
//! stopped where it meets the ring.

use crate::Room;
use crate::atheric::CHAIN;
use crate::judging::How;
use ::foes::Rank;
use combat::Verdict;
use combat::fighter::FighterId;
use combat::judge::{Blow, BlowKind};
use combat::shots::{Flight, Shot};
use movement::TUNING;

use super::{Breakable, Kind};

/// The share of its whole health a great foe loses under a collapse.
const GREAT_SHARE: f64 = 0.25;

/// Whether feet stand on a crushed floor: within a body's half-width of it across, between its floor and its top.
fn stands_on(feet: [f64; 3], [min_x, min_y, max_x, max_y, bottom, top]: [f64; 6]) -> bool {
    let reach = TUNING.radius;
    feet[0] > min_x - reach
        && feet[0] < max_x + reach
        && feet[1] > min_y - reach
        && feet[1] < max_y + reach
        && feet[2] > bottom - TUNING.step
        && feet[2] < top
}

/// Where a line from `from` to `to` enters a box, as a share of the way, if it does.
fn enters(from: [f64; 3], to: [f64; 3], at: [f64; 6]) -> Option<f64> {
    let (mut near, mut far) = (0.0_f64, 1.0_f64);
    for axis in 0..3 {
        let (low, high) = (at[if axis == 2 { 4 } else { axis }], at[if axis == 2 { 5 } else { axis + 2 }]);
        let along = to[axis] - from[axis];
        if along.abs() < 1e-12 {
            if from[axis] < low || from[axis] > high {
                return None;
            }
            continue;
        }
        let (one, other) = ((low - from[axis]) / along, (high - from[axis]) / along);
        near = near.max(one.min(other));
        far = far.min(one.max(other));
    }
    (near <= far).then_some(near)
}

impl Room {
    /// A player's shot's flight this tick, stopped where it first meets a standing chandelier's ring, or a Crossing's
    /// lever or wheel not yet worked, before anything else, so the ring breaks or the lever is thrown where the shot
    /// stops (`break_at`). A foe's flies on past them: none is solid, and a foe works none.
    pub(crate) fn ring_stops(&self, shot: &Shot, flight: Flight) -> Flight {
        if !self.players.contains_key(&shot.owner) {
            return flight;
        }
        let end = match &flight {
            Flight::Flying(next) => next.at,
            Flight::Stopped { at, .. } => *at,
        };
        let hung = |kind: Kind| matches!(kind, Kind::Chandelier | Kind::Lever | Kind::Wheel);
        let rings = self.finds.breakables.list.iter().filter(|each| hung(each.kind) && each.standing);
        let first = rings.filter_map(|each| enters(shot.at, end, each.at)).min_by(f64::total_cmp);
        let Some(share) = first.filter(|&share| share < 1.0) else { return flight };
        let at = core::array::from_fn(|axis| shot.at[axis] + (end[axis] - shot.at[axis]) * share);
        Flight::Stopped { at, struck: None }
    }

    /// A collapse a player brought down on `crushed`: its foes crushed and its pieces smashed by them.
    pub(super) fn crush(&mut self, by: FighterId, crushed: [f64; 6]) {
        let feet = |found: &crate::foes::Foe| [found.fighter.body.x, found.fighter.body.y, found.fighter.body.z];
        let under: Vec<FighterId> = self
            .foes
            .iter()
            .filter(|(_, found)| !found.fighter.dead() && stands_on(feet(found), crushed))
            .map(|(&id, _)| id)
            .collect();
        for foe in under {
            self.crush_foe(by, foe, crushed);
        }
        let meets = |each: &Breakable| {
            let [min_x, min_y, max_x, max_y, bottom, _] = each.at;
            min_x < crushed[2]
                && crushed[0] < max_x
                && min_y < crushed[3]
                && crushed[1] < max_y
                && (bottom - crushed[4]).abs() < TUNING.step
        };
        let smashed: Vec<usize> = self
            .finds
            .breakables
            .list
            .iter()
            .enumerate()
            .filter(|(_, each)| each.standing && each.kind.smashes() && meets(each))
            .map(|(number, _)| number)
            .collect();
        for &number in &smashed {
            self.break_one(number, by);
        }
        self.set_breakables_down(&smashed, true);
    }

    /// One foe under a collapse: a blow of the player's that kills it, or takes a quarter of a great foe's whole
    /// health, judged as a spell's blow is, so no weapon's perk or guard touches it, and settled as theirs. No status
    /// weighs it (`settle_as`): a great foe loses its quarter whatever it or its crusher carries, and a foe a Tempest
    /// holds aloft takes it whole.
    fn crush_foe(&mut self, by: FighterId, foe: FighterId, crushed: [f64; 6]) {
        let Some(found) = self.foes.get(&foe) else { return };
        let then = found.fighter;
        let great = found.brain.rank >= Rank::Miniboss || self.boss() == Some(foe);
        let held = found.shield.filter(|shield| shield.left > 0.0).map_or(0.0, |shield| {
            let times = gear::element::against_shield(None, shield.element);
            if times > 0.0 { shield.left / times } else { 0.0 }
        });
        let damage = if great { then.health_max * GREAT_SHARE } else { then.health + held };
        let blow = Blow {
            striker: by,
            kind: BlowKind::Spell(CHAIN),
            from: [f64::midpoint(crushed[0], crushed[2]), f64::midpoint(crushed[1], crushed[3])],
            damage,
            grace: 0.0,
            guard: 0.0,
            parryable: false,
            blockable: false,
            knocks_down: false,
            through: 1.0,
            stagger: 1.0,
            element: 0,
            crit: false,
        };
        let hand = self.striking(by);
        self.settle_as(&blow, How::Crush, foe, Verdict::Hit { damage, grace: 0.0 }, Some(hand), true);
    }
}

#[cfg(test)]
#[path = "dungeon_collapses_tests.rs"]
mod dungeon_collapses_tests;
