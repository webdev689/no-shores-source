//! The fire barrels a fight's ships roll over their sterns, as DFO's: each floats where it lands, drifting down the
//! wind, and once armed bursts on the first ship of another flag it comes within its fuse of, its blast a hull hit
//! that always leaves a fire of its own; one that meets no ship sinks at the end of its life.

use super::{Event, Fight, Part, STRUCK_GRACE_S, Sailor};
use crate::arms::{Side, unposed};
use crate::ballistics::Block;
use crate::damage::{PLAYER_CREW_TOUGHNESS, SHIP_TOUGHNESS, State, Zone, shot_harm};
use crate::gunnery::{Lay, drops};
use crate::guns::{BARREL, Gun};
use crate::shots::{Flag, ShipId, Target};
use sailing::TICK_SECONDS;
use sailing::waters::Waters;

/// A fire barrel afloat: its number in the fight, who rolled it and under which flag, where it floats, when it was
/// rolled (seconds of the fight), and its blast as it was armed then (a captain's by its rank's might).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct FireBarrel {
    pub id: u32,
    pub shooter: ShipId,
    pub flag: Flag,
    pub at: [f64; 3],
    pub born: f64,
    pub gun: Gun,
}

impl FireBarrel {
    /// Every number it holds, in a fixed order.
    #[must_use]
    pub fn numbers(&self) -> [f64; 7] {
        let flag = f64::from(u8::from(self.flag != Flag::Player));
        [f64::from(self.id), f64::from(self.shooter), flag, self.at[0], self.at[1], self.at[2], self.born]
    }
}

/// Whether `point` lies within `block` grown by `pad` on every axis: a box's reach, not a sphere's.
fn within(block: &Block, point: [f64; 3], pad: f64) -> bool {
    let off = [0, 1, 2].map(|axis| point[axis] - block.centre[axis]);
    (0..3).all(|axis| {
        let along = block.axes[axis];
        (off[0] * along[0] + off[1] * along[1] + off[2] * along[2]).abs() <= block.half[axis] + pad
    })
}

impl Fight {
    /// A stern lay's barrels rolled by `id` under `flag`: each afloat where it lands, armed as its blast will be,
    /// told, and the stern's pause begun, a barrel fewer.
    pub(super) fn roll_barrels(&mut self, id: ShipId, laid: &Lay, flag: Flag, events: &mut Vec<Event>) {
        let Some(vessel) = self.ships.get_mut(&id) else { return };
        let armed = |command: &super::Command| command.mind.commission.armed(BARREL.blast, command.mind.strength);
        let gun = vessel.command().map_or(BARREL.blast, armed);
        for at in drops(laid, vessel.pose.heave) {
            self.barrels.push(FireBarrel { id: self.next_barrel, shooter: id, flag, at, born: self.clock, gun });
            self.next_barrel = self.next_barrel.wrapping_add(1);
            events.push(Event::Barrel { ship: id, point: at });
        }
        vessel.guns.fired(Side::Stern, vessel.damage.crew_share(), true);
    }

    /// Each barrel afloat a tick on: past its life it sinks; it drifts with the wind where it floats (`wind_at`, m/s)
    /// at a share of its speed, riding the sea's surface (`waters` at `time`); once armed it bursts on the first ship
    /// of another flag, by number, afloat and not the one that rolled it, whose hull's box grown by its fuse holds it.
    pub(super) fn float_barrels(
        &mut self,
        (wind_at, waters, time): (&impl Fn([f64; 2]) -> [f64; 2], &impl Waters, f64),
        targets: &[Target],
        events: &mut Vec<Event>,
    ) {
        let clock = self.clock;
        let mut burst = Vec::new();
        self.barrels.retain_mut(|barrel| {
            let age = clock - barrel.born;
            if age >= BARREL.life_s - 1e-9 {
                return false;
            }
            let wind = wind_at([barrel.at[0], barrel.at[1]]);
            barrel.at[0] += wind[0] * BARREL.drift * TICK_SECONDS;
            barrel.at[1] += wind[1] * BARREL.drift * TICK_SECONDS;
            if let Some(surface) = waters.at(barrel.at[0], barrel.at[1], time).surface {
                barrel.at[2] = surface;
            }
            if age < BARREL.arm_s - 1e-9 {
                return true;
            }
            let meets = |target: &&Target| {
                target.alive
                    && target.flag != barrel.flag
                    && target.id != barrel.shooter
                    && within(&target.hull, barrel.at, BARREL.fuse_m)
            };
            match targets.iter().find(meets) {
                Some(target) => {
                    burst.push((*barrel, target.id));
                    false
                }
                None => true,
            }
        });
        for (barrel, target) in burst {
            self.blast(&barrel, target, events);
        }
    }

    /// A barrel's blast on `target`: a hull hit of the barrel's harm as a ball's is (as it was armed, both ships'
    /// fittings, halved for a braced crew), the struck grace for a captain who struck within it, its fire
    /// always set, burning the barrel's own while; and a captain blasted by a ship in the fight is provoked by it.
    fn blast(&mut self, barrel: &FireBarrel, target: ShipId, events: &mut Vec<Event>) {
        let clock = self.clock;
        let gun = self.fitted_gun(barrel.gun, barrel.shooter, target, Zone::Hull);
        let shooter_in_fight = self.ships.contains_key(&barrel.shooter);
        let roll = self.draws.draw();
        let Some(vessel) = self.ships.get_mut(&target) else { return };
        let (tough, braced, floor) = match &vessel.sailor {
            Sailor::Captain(command) => {
                let graced = command.struck_at.is_some_and(|at| clock - at <= STRUCK_GRACE_S);
                (SHIP_TOUGHNESS, false, if graced { 1.0 } else { 0.0 })
            }
            Sailor::Player => (PLAYER_CREW_TOUGHNESS, vessel.guns.braced, 0.0),
        };
        let mut hurt = shot_harm(&gun, Zone::Hull, braced, roll, tough);
        hurt.fire = true;
        let (floor, stood) = match self.fittings.get_mut(&target) {
            Some(fitted) => {
                let was = fitted.stood;
                (fitted.stand(&mut vessel.damage, &hurt, floor), fitted.stood && !was)
            }
            None => (floor, false),
        };
        let state = vessel.damage.apply_fire(hurt, clock, floor, (BARREL.burn_per_s, BARREL.burn_s));
        if let Some(fitted) = self.fittings.get_mut(&target).filter(|_| !stood) {
            fitted.owe(&hurt);
        }
        events.push(Event::Blast { ship: target, by: barrel.shooter, point: barrel.at });
        let at = unposed(&vessel.ship, &vessel.pose, barrel.at);
        events.push(Event::Hit { ship: target, at, part: Part::Hull });
        if let Sailor::Captain(command) = &mut vessel.sailor {
            if state == Some(State::Struck) {
                command.struck_at = Some(clock);
            }
            if shooter_in_fight {
                command.mind.provoke(barrel.shooter);
            }
        }
        if let Some(state) = state {
            events.push(Event::State { ship: target, state });
        }
        self.struck_by(barrel.shooter, target, (Zone::Hull, false), state);
    }
}

#[cfg(test)]
#[path = "fight_barrels_tests.rs"]
mod tests;
