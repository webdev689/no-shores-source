//! A player's lay among the ships of a fight: the side their look picks, laid on the point of a ship of another flag
//! the look's ray meets (DFO's `lookOnShip`), else for the water's range; and where each gun's ball, unscattered,
//! would stop. Free functions over the ships as numbers, so a browser lays the same lay the room fires.

use crate::arms::{LARGE_BOAT, Side, arms_of, hull_block, sail_blocks, side_for_bearing};
use crate::ballistics::{Block, segment_entry};
use crate::damage::State;
use crate::fight::{Aim, Fight, Refusal, Vessel, carry_of};
use crate::gunnery::{Lay, RIPPLE_S, aimed, drops, lay, lay_on, zone_radius};
use crate::guns::Shot;
use crate::rigging::masts_of;
use crate::shots::{Flag, ShipId, Stop, Target, stop_of};

use sailing::pose::Pose;
use sailing::ship::Ship;
use sailing::waters::Waters;
use sailing::{HullKind, TICK_SECONDS};

/// A look meets a ship within this far past the laid gun's longest throw (metres): DFO's `LOOK_REACH_PAD`.
pub const LOOK_REACH_PAD_M: f64 = 60.0;
/// The farthest a look's eye stands from its ship's middle, metres: the sea fight's camera, 75 m out from a point 6 m
/// over the ship (client/src/game/seaCombat.ts `ORBIT`), and the way the ship makes before the room hears the look. A
/// ray from farther lays nothing: no player looks from beside the ship they aim at.
pub const LOOK_EYE_M: f64 = 100.0;
/// A stern lay's mark where its barrel lands, metres across from its middle: DFO's barrel ring.
pub const BARREL_MARK_M: f64 = 2.0;

/// A ship as a lay sees it: its number and flag, its hull, its helm's numbers, how it lies, and whether it floats.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Sighted {
    pub id: ShipId,
    pub flag: Flag,
    pub hull: HullKind,
    pub ship: Ship,
    pub pose: Pose,
    pub afloat: bool,
    /// The masts fallen, one bit a mast fore to aft: a ball passes where their sails stood.
    pub fallen: u8,
}

impl Sighted {
    #[must_use]
    pub fn of(id: ShipId, vessel: &Vessel) -> Self {
        let afloat = vessel.damage.state != State::Sunk;
        let fallen = vessel.rigging.fallen_bits();
        Self { id, flag: vessel.flag(), hull: vessel.hull, ship: vessel.ship, pose: vessel.pose, afloat, fallen }
    }

    /// The ship as a ball meets it.
    #[must_use]
    pub fn target(&self) -> Target {
        Target {
            id: self.id,
            flag: self.flag,
            hull: hull_block(&self.ship, &self.pose, arms_of(self.hull)),
            rig: sail_blocks(&self.ship, &self.pose, arms_of(self.hull)),
            up: masts_of(self.hull).iter().map(|mast| self.fallen & (1 << mast) == 0).collect(),
            alive: self.afloat,
        }
    }
}

/// The side `shooter`'s look lays with `load`, as its guns would fire it now, if a side bears there: on the point
/// of a ship of another flag the look's ray meets, else where it meets the water (`on_water`, so the balls come down
/// under the look whatever the swell), else `range_m` out along its fire from its middle, so from its guns' middle
/// less the way they stand out from it. A stern lay rolls its barrels over the stern whatever the look meets.
#[must_use]
pub fn lay_for(
    shooter: &Sighted,
    load: Shot,
    aim: &Aim,
    ships: &[Sighted],
    (waters, time): (&impl Waters, f64),
) -> Option<Lay> {
    let side = side_for_bearing(aim.bearing_deg)?;
    let (ship, pose, arms) = (&shooter.ship, &shooter.pose, arms_of(shooter.hull));
    let square = lay(ship, pose, arms, side, load, 0.0, None);
    if side == Side::Stern {
        return Some(square);
    }
    let met = aim.ray.and_then(|ray| {
        look_on(shooter, &square, ray, ships).or_else(|| on_water(shooter, &square, ray, (waters, time)))
    });
    // A player's guns are each elevated for the point laid on, so a long battery throws its weight as a short one does.
    if let Some(point) = met {
        return Some(lay_on(ship, pose, arms, side, load, point).laid_on(point));
    }
    let out = (square.centre[0] - ship.x) * square.direction[0] + (square.centre[1] - ship.y) * square.direction[1];
    let range = (aim.range_m - out).max(0.0);
    let laid = lay(ship, pose, arms, side, load, range, None);
    let point = [laid.centre[0] + laid.direction[0] * range, laid.centre[1] + laid.direction[1] * range, pose.heave];
    Some(laid.laid_on(point))
}

/// The point to lay on where the look's ray first meets a ship of another flag, its hull or its canvas, within the
/// square lay's longest throw and `LOOK_REACH_PAD_M` (DFO's `lookOnShip`); none from an eye past `LOOK_EYE_M`. A look
/// on its canvas lays chain for that very point and every other load for its hull's middle: a ball laid for a sail
/// flies on through it. The point is led along the fire by its way over the ball's flight there; across the fire the
/// timing is the helm's.
fn look_on(shooter: &Sighted, square: &Lay, [eye, look]: [[f64; 3]; 2], ships: &[Sighted]) -> Option<[f64; 3]> {
    let length = (look[0] * look[0] + look[1] * look[1] + look[2] * look[2]).sqrt();
    let off = [eye[0] - shooter.ship.x, eye[1] - shooter.ship.y, eye[2] - shooter.pose.heave];
    if length <= 0.0 || (off[0] * off[0] + off[1] * off[1] + off[2] * off[2]).sqrt() > LOOK_EYE_M {
        return None;
    }
    let far = [0, 1, 2].map(|axis| eye[axis] + look[axis] / length * (square.reach + LOOK_REACH_PAD_M));
    let met = ships
        .iter()
        .filter(|other| other.flag != shooter.flag && other.id != shooter.id && other.afloat)
        .filter_map(|other| {
            let mark = other.target();
            let hull = segment_entry(eye, far, &mark.hull, 0.0).map(|share| (share, false));
            // Where a fallen mast stood, the look passes as a ball does.
            let standing = mark.rig.iter().zip(&mark.up).filter(|(_, up)| **up).map(|(sail, _)| sail);
            let rig = standing.filter_map(|sail| segment_entry(eye, far, sail, 0.0)).map(|share| (share, true));
            let first = hull.into_iter().chain(rig).min_by(|one, other| one.0.total_cmp(&other.0))?;
            Some((first, other, mark.hull.centre))
        })
        .min_by(|one, other| one.0.0.total_cmp(&other.0.0));
    let ((share, on_rig), mark, middle) = met?;
    let met = [0, 1, 2].map(|axis| eye[axis] + (far[axis] - eye[axis]) * share);
    let point = if on_rig && square.shot != Shot::Chain { middle } else { met };
    let (way, fire, from) = (carry_of(&mark.ship), square.direction, &shooter.ship);
    // DFO's own flight time: the way out over 0.97 of the muzzle speed, the ball's speed along the water.
    let flown = libm::hypot(point[0] - from.x, point[1] - from.y) / (square.gun.speed * 0.97).max(1.0);
    let along = (way[0] * fire[0] + way[1] * fire[1]) * flown;
    Some([point[0] + fire[0] * along, point[1] + fire[1] * along, point[2]])
}

/// The steepest a swell's face rises across the water, metres a metre: past a rough sea's sum of waves.
const STEEPEST_SWELL: f64 = 0.4;
/// The look has met the water once it stands this near it, metres; it is felt at most this many times.
const MET_WITHIN_M: f64 = 0.01;
const MOST_FEELS: usize = 64;

/// Where the look's ray first meets the water (or the ground where it is dry), within the square lay's longest throw
/// and `LOOK_REACH_PAD_M`, the swell felt as a ball laid there would come down on it (DFO's own flight time out to
/// it). Each step on goes only as far as the swell, at its steepest, could not rise to meet the look, so a look
/// grazing a crest is met on its near face, never past it. None for a look level or over the horizon, or from an eye
/// past `LOOK_EYE_M`.
fn on_water(
    shooter: &Sighted,
    square: &Lay,
    [eye, look]: [[f64; 3]; 2],
    (waters, time): (&impl Waters, f64),
) -> Option<[f64; 3]> {
    let length = (look[0] * look[0] + look[1] * look[1] + look[2] * look[2]).sqrt();
    let off = [eye[0] - shooter.ship.x, eye[1] - shooter.ship.y, eye[2] - shooter.pose.heave];
    if length <= 0.0 || look[2] >= 0.0 || (off[0] * off[0] + off[1] * off[1] + off[2] * off[2]).sqrt() > LOOK_EYE_M {
        return None;
    }
    let (down, across) = (-look[2] / length, libm::hypot(look[0], look[1]) / length);
    let at = |along: f64| [0, 1, 2].map(|axis| eye[axis] + look[axis] / length * along);
    let (from, most) = (&shooter.ship, square.reach + LOOK_REACH_PAD_M);
    let mut along = 0.0;
    for _ in 0..MOST_FEELS {
        let point = at(along);
        let flown = libm::hypot(point[0] - from.x, point[1] - from.y) / (square.gun.speed * 0.97).max(1.0);
        let spot = waters.at(point[0], point[1], time + flown);
        let over = point[2] - spot.surface.unwrap_or(spot.bed);
        if over < MET_WITHIN_M {
            break;
        }
        along += over / (down + STEEPEST_SWELL * across);
        if along > most {
            return None;
        }
    }
    (along > 0.0).then(|| at(along))
}

/// Where each gun of `shooter`'s lay stops, its ball unscattered and flown by the law every ball flies by, with
/// every other ship where its way will have carried it when it gets there; none for a ball still aloft past its
/// life.
#[must_use]
pub fn ends_of(shooter: &Sighted, lay: &Lay, ships: &[Sighted], waters: &impl Waters, time: f64) -> Vec<Option<Stop>> {
    let carry = carry_of(&shooter.ship);
    let targets: Vec<(Target, [f64; 3])> = ships
        .iter()
        .map(|other| {
            let way = if other.id == shooter.id { [0.0; 3] } else { carry_of(&other.ship) };
            (other.target(), way)
        })
        .collect();
    (0..lay.mouths.len())
        .map(|index| {
            let delay = index as f64 * RIPPLE_S;
            let moved = |block: &Block, way: [f64; 3], seconds: f64| Block {
                centre: [block.centre[0] + way[0] * seconds, block.centre[1] + way[1] * seconds, block.centre[2]],
                ..*block
            };
            let at = |flown: f64| {
                let seconds = delay + flown;
                let place = |(target, way): &(Target, [f64; 3])| {
                    let rig = target.rig.iter().map(|sail| moved(sail, *way, seconds)).collect();
                    Target { hull: moved(&target.hull, *way, seconds), rig, ..target.clone() }
                };
                targets.iter().map(place).collect()
            };
            let ball = aimed(lay, index, carry, 0.0, (shooter.id, shooter.flag));
            stop_of(ball, at, (waters, time + delay, TICK_SECONDS))
        })
        .collect()
}

/// What a lay shows before it is fired: the lay, where each gun's ball stops, each gun's unscattered launch (where
/// its ball leaves, then its velocity), the landing zone's radius at the mean range its balls splash at, and whether
/// any would strike a ship. A stern lay's launch is each barrel's mouth, then where it lands, its end that landing,
/// its mark `BARREL_MARK_M` across, and never on a ship.
#[derive(Debug, Clone, PartialEq)]
pub struct Preview {
    pub lay: Lay,
    pub ends: Vec<Option<Stop>>,
    pub launches: Vec<[f64; 6]>,
    pub radius: f64,
    pub on_target: bool,
}

/// The preview of `shooter`'s look laid with `load` among `ships`, if a battery bears, its scatter `scatter` times
/// its gun's own (as its fitting trims it).
#[must_use]
pub fn preview(
    shooter: &Sighted,
    load: Shot,
    aim: &Aim,
    ships: &[Sighted],
    (waters, time): (&impl Waters, f64),
    scatter: f64,
) -> Option<Preview> {
    let laid = lay_for(shooter, load, aim, ships, (waters, time))?;
    if laid.side == Side::Stern {
        let landings = drops(&laid, shooter.pose.heave);
        let ends = landings.iter().map(|point| Some(Stop { time: 0.0, point: *point, water: true, strike: None }));
        let launch = |(from, to): (&[f64; 3], &[f64; 3])| [from[0], from[1], from[2], to[0], to[1], to[2]];
        let launches = laid.mouths.iter().zip(&landings).map(launch).collect();
        let ends = ends.collect();
        return Some(Preview { lay: laid, ends, launches, radius: BARREL_MARK_M, on_target: false });
    }
    let ends = ends_of(shooter, &laid, ships, waters, time);
    let splashes: Vec<f64> = ends
        .iter()
        .flatten()
        .filter(|stop| stop.water)
        .map(|stop| {
            let (east, south) = (stop.point[0] - laid.centre[0], stop.point[1] - laid.centre[1]);
            (east * east + south * south).sqrt()
        })
        .collect();
    let range = splashes.iter().sum::<f64>() / splashes.len().max(1) as f64;
    // Each gun's ball as it leaves, a ripple after the one before and carried on by its way meanwhile, as `ends_of`
    // flies it: so each arc ends on its own stop.
    let carry = carry_of(&shooter.ship);
    let launches = (0..laid.mouths.len())
        .map(|index| {
            let ball = aimed(&laid, index, carry, 0.0, (shooter.id, shooter.flag));
            [ball.start[0], ball.start[1], ball.start[2], ball.launch[0], ball.launch[1], ball.launch[2]]
        })
        .collect();
    let widened = crate::guns::Gun { yaw_spread_deg: laid.gun.yaw_spread_deg * scatter, ..laid.gun };
    let radius = zone_radius(&widened, LARGE_BOAT.skill, range);
    let on_target = ends.iter().flatten().any(|stop| stop.strike.is_some());
    Some(Preview { lay: laid, ends, launches, radius, on_target })
}

impl Fight {
    /// The preview of a player's look as their guns would lay it now (`preview`), the fight's ships as they lie, its
    /// scatter as their ship's fitting trims it.
    #[must_use]
    pub fn preview(&self, shooter: ShipId, aim: &Aim, waters: &impl Waters, time: f64) -> Option<Preview> {
        let vessel = self.vessel(shooter)?;
        let trim = self.fitting(shooter).map_or(1.0, |fitted| fitted.trim.scatter);
        preview(&Sighted::of(shooter, vessel), vessel.guns.load, aim, &self.sighted(), (waters, time), trim)
    }

    /// Every ship still in the fight as a lay and a ball see it, by number.
    #[must_use]
    pub fn sighted(&self) -> Vec<Sighted> {
        let in_fight = self.ships.iter().filter(|(_, vessel)| vessel.in_fight());
        in_fight.map(|(id, vessel)| Sighted::of(*id, vessel)).collect()
    }

    /// Every ship still in the fight as a ball meets it, by number.
    pub(crate) fn targets(&self) -> Vec<Target> {
        self.sighted().iter().map(Sighted::target).collect()
    }

    /// The side a player's look lays, as their guns would fire it now on `waters` at `time`; none for a ship not
    /// theirs or no side bearing.
    #[must_use]
    pub fn laid(&self, shooter: ShipId, aim: &Aim, waters: &impl Waters, time: f64) -> Option<Lay> {
        let vessel = self.vessel(shooter)?;
        lay_for(&Sighted::of(shooter, vessel), vessel.guns.load, aim, &self.sighted(), (waters, time))
    }

    /// A player's lay on `waters` at `time`, or why their guns will not fire it.
    pub(crate) fn fire_order(
        &self,
        shooter: ShipId,
        aim: Option<&Aim>,
        (waters, time): (&impl Waters, f64),
    ) -> Result<Lay, Refusal> {
        let lay = aim.and_then(|aim| self.laid(shooter, aim, waters, time)).ok_or(Refusal::NoGuns)?;
        let player = self.vessel(shooter).ok_or(Refusal::NoGuns)?;
        if matches!(player.damage.state, State::Sinking | State::Sunk) {
            return Err(Refusal::Silent);
        }
        if player.guns.braced {
            return Err(Refusal::Braced);
        }
        if lay.side == Side::Stern && player.guns.barrels == 0 {
            return Err(Refusal::NoBarrels);
        }
        if !player.guns.ready(lay.side) {
            return Err(Refusal::Reloading { side: lay.side, left: player.guns.left(lay.side) });
        }
        Ok(lay)
    }
}

#[cfg(test)]
#[path = "laying_tests.rs"]
mod tests;
