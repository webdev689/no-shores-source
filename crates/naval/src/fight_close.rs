//! A fight begins close: a ship that comes into it from farther off than `CLOSE_IN_M` is brought in along its bearing,
//! so the guns bear within seconds of its start rather than after minutes of closing.

use super::Fight;
use crate::shots::ShipId;
use sailing::pose::{pose_of, shallower};
use sailing::waters::Waters;

/// The farthest a ship stands from the one it comes to fight as it comes into a fight, metres: a Sloop's guns throw
/// 149 m at most, so ships closing at a fight's way bear on each other some ten seconds in.
pub const CLOSE_IN_M: f64 = 250.0;
/// How far apart the places a ship brought in is tried at stand, out from `CLOSE_IN_M`, metres; and how far apart its
/// way in is sounded.
const TRY_EVERY_M: f64 = 25.0;
const SOUND_EVERY_M: f64 = 10.0;

impl Fight {
    /// Brings ship `id` in toward `to` to `CLOSE_IN_M` off it, on the bearing it lies on from there, where the water
    /// floats it and its way on to `to` crosses nothing too shallow for it: tried at `CLOSE_IN_M`, then each
    /// `TRY_EVERY_M` farther out, up to where it lies. A ship already as near, or with no such place, stays. Its
    /// heading and way are kept; its pose is the water's where it comes.
    pub fn bring_in(&mut self, id: ShipId, to: [f64; 2], waters: &impl Waters, time: f64) {
        let Some(vessel) = self.ships.get_mut(&id) else { return };
        let (ship, hull) = (vessel.ship, vessel.hull.hull());
        let off = libm::hypot(ship.x - to[0], ship.y - to[1]);
        if off <= CLOSE_IN_M {
            return;
        }
        let (east, south) = ((ship.x - to[0]) / off, (ship.y - to[1]) / off);
        let floats = |out: f64| !shallower(&waters.at(to[0] + east * out, to[1] + south * out, time), hull.draught_m);
        let tries = (0..).map(|step| CLOSE_IN_M + f64::from(step) * TRY_EVERY_M).take_while(|out| *out < off);
        let clear = |out: f64| {
            let soundings = (0..).map(|step| f64::from(step) * SOUND_EVERY_M).take_while(|along| *along < out);
            soundings.skip(1).all(floats) && floats(out)
        };
        let Some(out) = tries.into_iter().find(|out| clear(*out)) else { return };
        let brought = sailing::ship::Ship { x: to[0] + east * out, y: to[1] + south * out, ..ship };
        let pose = pose_of(&brought, hull, waters, time);
        if !pose.aground {
            (vessel.ship, vessel.pose) = (brought, pose);
        }
    }
}

#[cfg(test)]
#[path = "fight_close_tests.rs"]
mod tests;
