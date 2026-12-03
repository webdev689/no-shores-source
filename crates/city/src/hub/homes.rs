//! Overlook's homes: the plank doors under the arcades of the hub's stone ranges, three to each plain range
//! (`tools/modules/ranges.py` sets one under every other arch, on the arcade's back wall), nine to a side. Each is a
//! home a player may buy, entered at its door; it is named by the range it is in, west (on the West Court's side) or
//! east (on the Forge Yard's), and its door's number from the sea landward.

use super::Laid;
use crate::courtyard::Frame;
use serde::Serialize;

/// Where the doors stand along a plain range in its own frame, metres from its middle, and how far behind its front
/// the arcade's back wall stands.
const DOORS_ALONG_M: [f64; 3] = [-10.0, -2.0, 6.0];
const ARCADE_BACK_M: f64 = 3.6;
/// How far before its door one stands to open it, metres.
pub(crate) const STAND_BEFORE_M: f64 = 1.2;

/// A home's door: the home's key, the middle of its door's foot, where one stands before it, and the way they face
/// to it (radians clockwise from north).
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct HomeDoor {
    pub key: String,
    pub door: [f64; 2],
    pub stand: [f64; 2],
    pub facing: f64,
}

/// Every home's door, each range's from the sea landward.
#[must_use]
pub(crate) fn homes(frame: &Frame, laid: &Laid) -> Vec<HomeDoor> {
    let across = [-frame.seaward[1], frame.seaward[0]];
    let dot = |one: [f64; 2], two: [f64; 2]| one[0] * two[0] + one[1] * two[1];
    let mut doors: Vec<(bool, f64, HomeDoor)> = Vec::new();
    for (front, out) in laid.sockets_of("range", "front") {
        // The range's own x, turned as it stands: its front's way out, a quarter turn back.
        let along = [-out[1], out[0]];
        for x in DOORS_ALONG_M {
            let door =
                [front[0] - out[0] * ARCADE_BACK_M + along[0] * x, front[1] - out[1] * ARCADE_BACK_M + along[1] * x];
            let stand = [door[0] + out[0] * STAND_BEFORE_M, door[1] + out[1] * STAND_BEFORE_M];
            let facing = libm::atan2(-out[0], out[1]);
            let middle = [door[0] - frame.middle[0], door[1] - frame.middle[1]];
            let west = dot(middle, across) < 0.0;
            doors.push((west, dot(middle, frame.seaward), HomeDoor { key: String::new(), door, stand, facing }));
        }
    }
    let mut homes = Vec::new();
    for (west, side) in [(true, "west"), (false, "east")] {
        let mut ranged: Vec<_> = doors.iter().filter(|(on, ..)| *on == west).collect();
        ranged.sort_by(|one, two| two.1.total_cmp(&one.1));
        for (number, (_, _, door)) in ranged.into_iter().enumerate() {
            homes.push(HomeDoor { key: format!("{side}-{}", number + 1), ..door.clone() });
        }
    }
    homes
}

#[cfg(test)]
#[path = "homes_tests.rs"]
mod tests;
