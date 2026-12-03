//! A fight begins close: a ship that comes into it from farther off than `CLOSE_IN_M` is brought in along its bearing,
//! so the guns bear within seconds of its start rather than after minutes of closing.

use super::Fight;
use crate::shots::ShipId;
use sailing::Hull;
use sailing::pose::{Pose, pose_of, shallower};
use sailing::ship::Ship;
use sailing::waters::Waters;

/// The farthest a ship stands from the one it comes to fight as it comes into a fight, metres: a Sloop's guns throw
/// 149 m at most, so ships closing at a fight's way bear on each other some ten seconds in.
pub const CLOSE_IN_M: f64 = 250.0;
/// How far apart the places a ship brought in is tried at stand, out from `CLOSE_IN_M`, metres; and how far apart its
/// way in is sounded.
const TRY_EVERY_M: f64 = 25.0;
const SOUND_EVERY_M: f64 = 10.0;
/// The bearings its place is tried on, degrees off its own, in turn: round a headland or a bank across its own.
const SWINGS_DEG: [f64; 13] = [0.0, 15.0, -15.0, 30.0, -30.0, 45.0, -45.0, 60.0, -60.0, 75.0, -75.0, 90.0, -90.0];
/// How far clear of every other ship in the fight it stands, metres past both their half lengths.
const CLEAR_OF_SHIPS_M: f64 = 10.0;

impl Fight {
    /// Brings ship `id` in toward `to` to `CLOSE_IN_M` off it (`closed_on`). Whether it now lies that near: a ship
    /// with no such place stays where it is. Its heading and way are kept; its pose is the water's where it comes.
    pub fn bring_in(&mut self, id: ShipId, to: [f64; 2], waters: &impl Waters, time: f64) -> bool {
        let Some(vessel) = self.ships.get(&id) else { return false };
        let (ship, hull) = (vessel.ship, vessel.hull.hull());
        if libm::hypot(ship.x - to[0], ship.y - to[1]) <= CLOSE_IN_M {
            return true;
        }
        let Some((brought, pose)) = self.closed_on(id, (ship, hull), to, waters, time) else { return false };
        if let Some(vessel) = self.ships.get_mut(&id) {
            (vessel.ship, vessel.pose) = (brought, pose);
        }
        true
    }

    /// Where ship `id`, of `hull` and lying at `ship` farther than `CLOSE_IN_M` off `to`, would be brought in, with
    /// its pose there: `CLOSE_IN_M` off `to` on the bearing it lies on from there, else each `TRY_EVERY_M` farther out
    /// up to where it lies, else the same on a bearing swung round (`SWINGS_DEG`); at the first place whose water
    /// floats it, clear of every other ship in the fight, and whose way on to `to` crosses nothing too shallow for it.
    /// None where no such place is, or it lies as near already.
    pub(crate) fn closed_on(
        &self,
        id: ShipId,
        (ship, hull): (Ship, &Hull),
        to: [f64; 2],
        waters: &impl Waters,
        time: f64,
    ) -> Option<(Ship, Pose)> {
        let off = libm::hypot(ship.x - to[0], ship.y - to[1]);
        if off <= CLOSE_IN_M {
            return None;
        }
        let (east, south) = ((ship.x - to[0]) / off, (ship.y - to[1]) / off);
        let floats = |at: [f64; 2]| !shallower(&waters.at(at[0], at[1], time), hull.draught_m);
        let clear_of_ships = |at: [f64; 2]| {
            self.ships.iter().filter(|(other, _)| **other != id).all(|(_, vessel)| {
                let room = hull.half_length_m + vessel.hull.hull().half_length_m + CLEAR_OF_SHIPS_M;
                libm::hypot(vessel.ship.x - at[0], vessel.ship.y - at[1]) >= room
            })
        };
        SWINGS_DEG.iter().find_map(|swing| {
            // Turned clockwise by its swing; unswung, exactly its own bearing.
            let (cos, sin) = (libm::cos(swing.to_radians()), libm::sin(swing.to_radians()));
            let (east, south) = (east * cos - south * sin, south * cos + east * sin);
            let along = |out: f64| [to[0] + east * out, to[1] + south * out];
            let way_in = |out: f64| {
                let mut soundings = (1..).map(|step| f64::from(step) * SOUND_EVERY_M).take_while(|at| *at < out);
                soundings.all(|at| floats(along(at)))
            };
            let tries = (0..).map(|step| CLOSE_IN_M + f64::from(step) * TRY_EVERY_M).take_while(|out| *out < off);
            tries.into_iter().find_map(|out| {
                let at = along(out);
                if !(floats(at) && clear_of_ships(at) && way_in(out)) {
                    return None;
                }
                let brought = Ship { x: at[0], y: at[1], ..ship };
                let pose = pose_of(&brought, hull, waters, time);
                (!pose.aground).then_some((brought, pose))
            })
        })
    }
}

#[cfg(test)]
#[path = "fight_close_tests.rs"]
mod tests;
