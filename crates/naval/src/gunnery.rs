//! A ship's guns: a reload clock for each of its four batteries, its fire barrels, the brace, the load, a battery laid
//! along its fixed direction for a range, and the volley it fires, rippled down the battery and scattered by its seed.

use crate::arms::{Arms, Side, posed};
use crate::ballistics::{Ball, elevation_for_range, launch_velocity, max_range, scatter};
use crate::guns::{BARREL, Gun, SHOT_SWITCH, SWIVEL, Shot, loaded};
use crate::random::Mulberry32;
use crate::shots::{Flag, ShipId};
use sailing::pose::{Pose, frame};
use sailing::ship::Ship;

/// Seconds between one gun of a broadside and the next.
pub const RIPPLE_S: f64 = 0.09;
/// A gun's reload alone at it, and how much longer each man short of a full crew makes it.
pub const RELOAD_SINGLEHANDED: f64 = 1.4;
pub const RELOAD_UNDERMANNED: f64 = 0.8;

/// The seconds a gun as loaded takes to load again: alone at it, or by a crew this share of its full number.
#[must_use]
pub fn reload_seconds(gun: &Gun, crew_share: f64, crewed: bool) -> f64 {
    if !crewed {
        return gun.reload_s * RELOAD_SINGLEHANDED;
    }
    gun.reload_s * (1.0 + RELOAD_UNDERMANNED * (1.0 - crew_share.clamp(0.0, 1.0)))
}

/// A ship's four batteries: each one's seconds left to load and the length of its last reload, the load its guns
/// fire, the fire barrels left, and whether its crew is braced (no gun fires and no gun loads).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Guns {
    clocks: [f64; 4],
    lengths: [f64; 4],
    pub load: Shot,
    pub barrels: u8,
    pub braced: bool,
}

impl Default for Guns {
    fn default() -> Self {
        Self::new()
    }
}

impl Guns {
    #[must_use]
    pub fn new() -> Self {
        Self { clocks: [0.0; 4], lengths: [1.0; 4], load: Shot::Round, barrels: BARREL.stock, braced: false }
    }

    /// Seconds left before a battery is loaded.
    #[must_use]
    pub fn left(&self, side: Side) -> f64 {
        self.clocks[side.index()]
    }

    /// The share of its reload a battery has done: 1 loaded.
    #[must_use]
    pub fn progress(&self, side: Side) -> f64 {
        let at = side.index();
        if self.clocks[at] > 0.0 { (1.0 - self.clocks[at] / self.lengths[at]).clamp(0.0, 1.0) } else { 1.0 }
    }

    /// Whether a battery would fire now: loaded and unbraced, and for the stern a barrel left to roll.
    #[must_use]
    pub fn ready(&self, side: Side) -> bool {
        !self.braced && self.clocks[side.index()] <= 0.0 && (side != Side::Stern || self.barrels > 0)
    }

    /// The gun as every battery but the barrels fires it now.
    #[must_use]
    pub fn gun(&self) -> Gun {
        loaded(&SWIVEL, self.load)
    }

    /// A battery fired: its reload starts. A barrel rolled takes one from the stock, and the next is ready to roll
    /// after DFO's fixed pause, however the crew stands.
    pub fn fired(&mut self, side: Side, crew_share: f64, crewed: bool) {
        let seconds = if side == Side::Stern {
            self.barrels = self.barrels.saturating_sub(1);
            BARREL.drop_s
        } else {
            reload_seconds(&self.gun(), crew_share, crewed)
        };
        self.clocks[side.index()] = seconds;
        self.lengths[side.index()] = seconds;
    }

    /// A battery's reload, as it stands, taken at `share` of its length: a rank's quicker or slower gunners. The
    /// barrels' pause is no gunner's.
    pub fn pace_reload(&mut self, side: Side, share: f64) {
        if side == Side::Stern {
            return;
        }
        self.clocks[side.index()] *= share;
        self.lengths[side.index()] *= share;
    }

    /// Every battery loaded at once.
    pub fn reload_at_once(&mut self) {
        self.clocks = [0.0; 4];
    }

    /// Loads `shot`: a gun battery standing loaded is drawn and loaded again in a share of the new load's reload, at
    /// `pace` as a volley's reload is paced; one loading takes the new load in, its clock scaled to the new reload. A
    /// barrel takes no load. False when it is the load already.
    pub fn set_load(&mut self, shot: Shot, crew_share: f64, crewed: bool, pace: f64) -> bool {
        if shot == self.load {
            return false;
        }
        let was = reload_seconds(&self.gun(), crew_share, crewed);
        let now = reload_seconds(&loaded(&SWIVEL, shot), crew_share, crewed);
        for side in [Side::Port, Side::Starboard, Side::Bow] {
            let at = side.index();
            if self.clocks[at] > 0.0 {
                self.clocks[at] *= now / was;
                self.lengths[at] *= now / was;
            } else {
                self.clocks[at] = SHOT_SWITCH * now * pace;
                self.lengths[at] = SHOT_SWITCH * now * pace;
            }
        }
        self.load = shot;
        true
    }

    /// Every number the guns hold, in a fixed order.
    #[must_use]
    pub fn numbers(&self) -> Vec<f64> {
        let load = Shot::CYCLE.iter().position(|shot| *shot == self.load).unwrap_or(0) as f64;
        let mut numbers = [self.clocks, self.lengths].concat();
        numbers.extend([load, f64::from(u8::from(self.braced)), f64::from(self.barrels)]);
        numbers
    }

    /// The clocks run, unless its crew is braced.
    pub fn step(&mut self, seconds: f64) {
        if self.braced {
            return;
        }
        for clock in &mut self.clocks {
            *clock = (*clock - seconds.max(0.0)).max(0.0);
        }
    }
}

/// A side laid: its guns' mouths in the world (through its heel), their middle, the direction it fires (square to its
/// upright hull, east and south), its elevation (radians), the gun as loaded with its load, its longest throw from
/// that middle over the water under it, and the point (east, south, up) its look laid it on, where a player lays it:
/// each gun is then elevated for that range from its own port and deck; none where every gun takes the middle's
/// elevation, as a captain's do.
#[derive(Debug, Clone, PartialEq)]
pub struct Lay {
    pub side: Side,
    pub mouths: Vec<[f64; 3]>,
    pub centre: [f64; 3],
    pub direction: [f64; 2],
    pub elevation: f64,
    pub gun: Gun,
    pub shot: Shot,
    pub reach: f64,
    pub on: Option<[f64; 3]>,
}

impl Lay {
    /// The lay laid on `point`: each gun elevated for its range from its own port and deck, so a long battery's
    /// guns, and a second gun deck's, throw to the range the look set as a short battery's do, still square.
    #[must_use]
    pub fn laid_on(self, point: [f64; 3]) -> Self {
        Self { on: Some(point), ..self }
    }

    /// Gun `index`'s elevation: the middle's; or, laid on a point, the middle's moved by how its own port's range out
    /// along the fire and height over the point differ from the middle's, so a lay set off its point (a captain's
    /// misjudged elevation) is set off it at every gun.
    #[must_use]
    pub fn gun_elevation(&self, index: usize) -> f64 {
        let (Some(on), Some(mouth)) = (self.on, self.mouths.get(index)) else { return self.elevation };
        let (low, high) = (self.gun.min_elevation_deg.to_radians(), self.gun.max_elevation_deg.to_radians());
        let from = |port: [f64; 3]| {
            let range = (on[0] - port[0]) * self.direction[0] + (on[1] - port[1]) * self.direction[1];
            elevation_for_range(range, self.gun.speed, port[2] - on[2], low, high)
        };
        (self.elevation + from(*mouth) - from(self.centre)).clamp(low, high)
    }
}

/// `side` laid to throw `range` metres out along its fire, from its pose over still water at its heave: onto the
/// water there, or onto a point `rise` metres above it. Each of its guns throws its share of the Sloop's broadside,
/// a bow gun a whole ball. The stern's barrels are not thrown: they roll over the stern (`drops`).
#[must_use]
pub fn lay(ship: &Ship, pose: &Pose, arms: &Arms, side: Side, shot: Shot, range: f64, rise: Option<f64>) -> Lay {
    let mouths: Vec<[f64; 3]> = arms.battery(side).iter().map(|mouth| posed(ship, pose, *mouth)).collect();
    let guns = mouths.len().max(1) as f64;
    let centre = [0, 1, 2].map(|axis| mouths.iter().map(|mouth| mouth[axis]).sum::<f64>() / guns);
    let (forward, starboard) = frame(ship.heading);
    let [along, out] = side.along_out();
    let direction = [forward[0] * along + starboard[0] * out, forward[1] * along + starboard[1] * out];
    if side == Side::Stern {
        let gun = BARREL.blast;
        return Lay { side, mouths, centre, direction, elevation: 0.0, gun, shot, reach: BARREL.drop_m, on: None };
    }
    let gun = Gun { share: arms.gun_share(side), ..loaded(&SWIVEL, shot) };
    let above = centre[2] - pose.heave;
    let (low, high) = (gun.min_elevation_deg.to_radians(), gun.max_elevation_deg.to_radians());
    let elevation = elevation_for_range(range, gun.speed, above - rise.unwrap_or(0.0), low, high);
    Lay { side, mouths, centre, direction, elevation, gun, shot, reach: max_range(gun.speed, above, high), on: None }
}

/// `side` laid on a point in the world: its range along its fire, its height under its guns' middle.
#[must_use]
pub fn lay_on(ship: &Ship, pose: &Pose, arms: &Arms, side: Side, shot: Shot, target: [f64; 3]) -> Lay {
    let square = lay(ship, pose, arms, side, shot, 0.0, None);
    if side == Side::Stern {
        return square;
    }
    let range =
        (target[0] - square.centre[0]) * square.direction[0] + (target[1] - square.centre[1]) * square.direction[1];
    let (low, high) = (square.gun.min_elevation_deg.to_radians(), square.gun.max_elevation_deg.to_radians());
    let elevation = elevation_for_range(range, square.gun.speed, square.centre[2] - target[2], low, high);
    Lay { elevation, ..square }
}

/// Where each of a stern lay's barrels lands as it rolls over: `BARREL.drop_m` on astern of its mouth, on the sea at
/// `sea` (the ship's waterline).
#[must_use]
pub fn drops(lay: &Lay, sea: f64) -> Vec<[f64; 3]> {
    let [east, south] = lay.direction;
    let landing = |mouth: &[f64; 3]| [mouth[0] + east * BARREL.drop_m, mouth[1] + south * BARREL.drop_m, sea];
    lay.mouths.iter().map(landing).collect()
}

/// The balls a laid side fires: one from each mouth, each `RIPPLE_S` after the one before and from where its port is
/// by then, carried at the deck's velocity, scattered by its crew's skill and the volley's seed.
#[must_use]
pub fn volley(lay: &Lay, carry: [f64; 3], skill: f64, seed: u32, clock: f64, shooter: (ShipId, Flag)) -> Vec<Ball> {
    let mut draws = Mulberry32::new(seed);
    let widen = widening(skill);
    (0..lay.mouths.len())
        .map(|index| {
            let (direction, elevation) = scatter(
                lay.direction,
                lay.gun_elevation(index),
                lay.gun.yaw_spread_deg * widen,
                lay.gun.pitch_spread_deg * widen,
                &mut draws,
            );
            aimed(&Lay { direction, elevation, on: None, ..lay.clone() }, index, carry, clock, shooter)
        })
        .collect()
}

/// Gun `index`'s ball as the lay lies, unscattered (the aim's), at that gun's elevation (`Lay::gun_elevation`):
/// `RIPPLE_S` a gun after the first and from where its port is by then.
#[must_use]
pub fn aimed(lay: &Lay, index: usize, carry: [f64; 3], clock: f64, (shooter, flag): (ShipId, Flag)) -> Ball {
    let delay = index as f64 * RIPPLE_S;
    let mouth = lay.mouths[index];
    Ball {
        start: [0, 1, 2].map(|axis| mouth[axis] + carry[axis] * delay),
        launch: launch_velocity(lay.direction, lay.gun_elevation(index), lay.gun.speed, carry),
        born: clock + delay,
        shooter,
        flag,
        gun: lay.gun,
        shot: lay.shot,
        flown: 0.0,
        fired: false,
        rigged: Vec::new(),
    }
}

/// How much wider than its gun's own spread a crew of `skill` throws.
#[must_use]
pub fn widening(skill: f64) -> f64 {
    (1.5 - skill).clamp(0.4, 1.5)
}

/// The landing zone's radius `range` metres out, DFO's: half the width a crew of `skill` scatters the gun's yaw
/// across there (at least 2 m wide), and never under 1.6 m.
#[must_use]
pub fn zone_radius(gun: &Gun, skill: f64, range: f64) -> f64 {
    let width = (2.0 * range * libm::tan((gun.yaw_spread_deg * widening(skill)).to_radians())).max(2.0);
    (width / 2.0).max(1.6)
}

#[cfg(test)]
#[path = "gunnery_tests.rs"]
mod tests;
