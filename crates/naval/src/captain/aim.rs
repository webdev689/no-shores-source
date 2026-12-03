//! A captain's guns, as DFO's: each broadside and its bow guns laid on where its gunners judge its mark will be when
//! its balls arrive, run out as a warning (the tell) when loaded, in reach, near their bearing, bearing soon and their
//! lay would strike, and fired no sooner than the tell's 1.3 s, within the gunners' window, long or short by their
//! error. Each volley's gunners misjudge as they lay it, by their want of skill and their rank: the mark's bearing as
//! they fire, its way, and their elevation. A battery run out too long unfired, or that loses its mark, is run in. A
//! fire barrel is rolled, with no tell, at a mark close astern.

use super::course::{DEGREE, distance, heading_to, lead_point, velocity_of, wrap};
use crate::arms::{Arms, Build, Side};
use crate::ballistics::{GRAVITY, launch_velocity};
use crate::gunnery::{Guns, Lay, lay, lay_on};
use crate::guns::SWIVEL;
use crate::random::Mulberry32;
use sailing::pose::Pose;
use sailing::ship::Ship;
use std::f64::consts::PI;

/// The captain lays on its mark this share of its freeboard up.
pub const AIM_FREEBOARD: f64 = 0.4;
/// The tell: seconds a side stands run out before it fires; within this many degrees of its beam it may run out,
/// past this many it runs in; unfired this long after the tell it runs in; and once run in it waits this long.
pub const RUN_OUT_S: f64 = 1.3;
pub const RUN_OUT_DEG: f64 = 30.0;
pub const RUN_IN_DEG: f64 = 45.0;
pub const RUN_OUT_WAIT_S: f64 = 2.5;
pub const RUN_IN_S: f64 = 2.0;
/// It runs out within this share of its reach, and fires within this many degrees at the most.
pub const RUN_OUT_REACH: f64 = 1.0;
pub const BEAR_DEG: f64 = 13.0;
/// The bow guns run out within this many degrees of dead ahead, and fire within this many at the most.
pub const BOW_RUN_OUT_DEG: f64 = 24.0;
pub const BOW_BEAR_DEG: f64 = 11.0;
/// A fire barrel is rolled at a mark lying more than this many degrees off its bow and nearer than this, metres,
/// middle to middle.
pub const BARREL_ASTERN_DEG: f64 = 160.0;
pub const BARREL_WITHIN_M: f64 = 45.0;
/// The miss its gunners allow, as a share of the mark's length across its line of fire, and its skill's part.
pub const FIRE_EXTENT_K: f64 = 0.35;
pub const FIRE_EXTENT_SKILL: f64 = 0.65;
/// Its crew's lay is long or short by up to half this share of the range, by their want of skill.
pub const LAY_ERR: f64 = 0.9;
/// A volley's gunners misjudge, at their whole want of skill and a Major's rank, by up to: where the mark stands
/// across their line as they fire (metres at the mark), the share of its speed and the degrees of its course they
/// lead it by, and their elevation (degrees). Across the line is what most often sends a broadside past a ship's bow
/// or stern, at any range.
pub const JUDGE_ACROSS_M: f64 = 80.0;
pub const JUDGE_SPEED: f64 = 0.8;
pub const JUDGE_COURSE_DEG: f64 = 40.0;
pub const JUDGE_ELEVATION_DEG: f64 = 3.0;

/// How a volley's gunners misjudge it, drawn as its side runs out: the metres across their line they hold the mark
/// off, the share of its speed and the radians of its course they lead it off, and the radians of elevation they
/// lay off.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Judgement {
    pub across_m: f64,
    pub speed: f64,
    pub course: f64,
    pub elevation: f64,
}

impl Judgement {
    /// A volley's misjudgement by gunners of `skill` at a rank's `aim_error` (1 a Major's): each even either way,
    /// most often small (the mean of two draws).
    pub fn drawn(skill: f64, aim_error: f64, draws: &mut Mulberry32) -> Self {
        let want = (1.0 - skill).max(0.0) * aim_error;
        let mut either = |most: f64| (draws.draw() + draws.draw() - 1.0) * most * want;
        Self {
            across_m: either(JUDGE_ACROSS_M),
            speed: either(JUDGE_SPEED),
            course: either(JUDGE_COURSE_DEG).to_radians(),
            elevation: either(JUDGE_ELEVATION_DEG).to_radians(),
        }
    }

    /// A mark's way as the gunners judge it.
    #[must_use]
    pub fn way(&self, velocity: [f64; 2]) -> [f64; 2] {
        let (sine, cosine) = (libm::sin(self.course), libm::cos(self.course));
        let scale = 1.0 + self.speed;
        [(velocity[0] * cosine - velocity[1] * sine) * scale, (velocity[0] * sine + velocity[1] * cosine) * scale]
    }

    fn numbers(&self) -> [f64; 4] {
        [self.across_m, self.speed, self.course, self.elevation]
    }
}

/// The captain's mark as its guns see it: where it is, its heading if it has way, its velocity now and smoothed over
/// the last second, the water under it, and its arms (its hull's box).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Mark {
    pub place: [f64; 2],
    pub heading: Option<f64>,
    pub velocity: [f64; 2],
    pub smoothed: [f64; 2],
    pub level: f64,
    pub arms: &'static Arms,
}

/// The captain's ship as its guns work it, and how far its rank widens its gunners' error (1 a Major's).
#[derive(Debug, Clone, Copy)]
pub struct Aboard<'a> {
    pub ship: &'a Ship,
    pub pose: &'a Pose,
    pub arms: &'a Arms,
    pub guns: &'a Guns,
    pub build: &'a Build,
    pub aim_error: f64,
}

/// The degrees off its battery's bearing it fires within at `at`: the miss its gunners allow on the mark's length
/// across its line of fire (all of it, end-on, over a mark with no way), never under its scatter nor over `bear` (a
/// broadside's `BEAR_DEG`, the bow's `BOW_BEAR_DEG`).
#[must_use]
pub fn fire_window(me: [f64; 2], at: [f64; 2], mark_heading: Option<f64>, target: &Arms, skill: f64, bear: f64) -> f64 {
    let [low, high] = target.hull;
    let (half_length, half_beam) = ((high[0] - low[0]) / 2.0, (high[1] - low[1]) / 2.0);
    let line = heading_to(me, at);
    let extent = mark_heading.map_or((half_length + half_beam) * 2.0 / PI, |heading| {
        half_length * libm::sin(heading - line).abs() + half_beam * libm::cos(heading - line).abs()
    });
    let miss = extent * (FIRE_EXTENT_K + FIRE_EXTENT_SKILL * (1.0 - skill));
    let spread = SWIVEL.yaw_spread_deg * (1.5 - skill).clamp(0.4, 1.5);
    let range = distance(me, at).max(1.0);
    bear.min(spread.max(libm::asin((miss / range).min(1.0)) / DEGREE))
}

/// The metres of a fight's range, centre to centre, that lie inside the two hulls along the line of fire from `me`
/// to `at`: its own half beam, out to its gun mouths, and the mark's depth along the line (its half length end-on,
/// its half beam abeam; its middle with no way). A ball laid to its reach strikes a mark their sum farther off.
#[must_use]
pub fn hull_span(me: [f64; 2], at: [f64; 2], mark_heading: Option<f64>, own: &Arms, target: &Arms) -> [f64; 2] {
    let half = |arms: &Arms| ((arms.hull[1][0] - arms.hull[0][0]) / 2.0, (arms.hull[1][1] - arms.hull[0][1]) / 2.0);
    let ((_, own_beam), (half_length, half_beam)) = (half(own), half(target));
    let line = heading_to(me, at);
    let depth = mark_heading.map_or((half_length + half_beam) * 2.0 / PI, |heading| {
        half_length * libm::cos(heading - line).abs() + half_beam * libm::sin(heading - line).abs()
    });
    [own_beam, depth]
}

/// Seconds until the bearing of `lead`, moving at `relative` to it, comes within `window` of `want_deg` off its bow;
/// never while it opens or stands.
#[must_use]
pub fn bears_within(ship: &Ship, lead: [f64; 2], relative: [f64; 2], want_deg: f64, window: f64) -> f64 {
    let (east, south) = (lead[0] - ship.x, lead[1] - ship.y);
    let square = east * east + south * south;
    if square < 1.0 {
        return 0.0;
    }
    let error = wrap(heading_to([ship.x, ship.y], lead) - ship.heading - want_deg.to_radians()) / DEGREE;
    if error.abs() <= window {
        return 0.0;
    }
    let rate = ((east * relative[1] - south * relative[0]) / square - ship.turn.to_radians()) / DEGREE;
    if rate.abs() < 1e-6 || rate.signum() == error.signum() {
        return f64::INFINITY;
    }
    (error.abs() - window) / rate.abs()
}

/// Whether the lay's middle gun (its aftmost middle one, of an even battery), unscattered, passes within `band`
/// (heights, a hand under its foot allowed) where it comes abreast of `at`.
#[must_use]
pub fn lay_passes(lay: &Lay, carry: [f64; 3], at: [f64; 2], band: [f64; 2]) -> bool {
    let start = lay.mouths[lay.mouths.len() / 2];
    let launch = launch_velocity(lay.direction, lay.elevation, lay.gun.speed, carry);
    let along = launch[0] * lay.direction[0] + launch[1] * lay.direction[1];
    let out = (at[0] - start[0]) * lay.direction[0] + (at[1] - start[1]) * lay.direction[1];
    if along <= 1e-6 || out <= 0.0 {
        return false;
    }
    let time = out / along;
    let height = start[2] + launch[2] * time - 0.5 * GRAVITY * time * time;
    (band[0] - 0.25..=band[1]).contains(&height)
}

/// The nearest range, in whole metres from its middle, at which `side`'s guns laid on a mark of its own height pass
/// through it, set by their mouths and its hull box: inside that range their carriage cannot depress onto its mark.
#[must_use]
pub fn dead_zone(arms: &Arms, side: Side) -> f64 {
    let ship = Ship { x: 0.0, y: 0.0, heading: 0.0, ahead: 0.0, abeam: 0.0, turn: 0.0, sail_way: 0.0, rung: 0 };
    let pose = Pose { heave: 0.0, pitch: 0.0, roll: 0.0, aground: false };
    let top = arms.hull[1][2];
    let way = match side {
        Side::Port => [-1.0, 0.0],
        Side::Starboard => [1.0, 0.0],
        Side::Bow => [0.0, -1.0],
        Side::Stern => return 0.0,
    };
    let reach = lay(&ship, &pose, arms, side, crate::guns::Shot::Round, 0.0, None).reach;
    let mut range = 1.0;
    while range < reach {
        let at = [way[0] * range, way[1] * range];
        let laid = lay_on(&ship, &pose, arms, side, crate::guns::Shot::Round, [at[0], at[1], top * AIM_FREEBOARD]);
        if lay_passes(&laid, [0.0; 3], at, [0.0, top]) {
            return range;
        }
        range += 1.0;
    }
    reach
}

/// Each gun battery's tell (port, starboard, the bow): when it was run out, and when last run in; and how its gunners
/// misjudge the volley it stands for. The barrels have none.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct RunOut {
    out: [Option<f64>; 3],
    run_in: [f64; 3],
    judged: [Judgement; 3],
}

impl Default for RunOut {
    fn default() -> Self {
        Self::new()
    }
}

impl RunOut {
    #[must_use]
    pub fn new() -> Self {
        Self { out: [None; 3], run_in: [f64::NEG_INFINITY; 3], judged: [Judgement::default(); 3] }
    }

    /// When `side` was run out, if it stands run out.
    #[must_use]
    pub fn out(&self, side: Side) -> Option<f64> {
        self.out.get(side.index()).copied().flatten()
    }

    /// Every number the tells hold, in a fixed order.
    #[must_use]
    pub fn numbers(&self) -> Vec<f64> {
        let mut numbers: Vec<f64> = self.out.iter().map(|out| out.unwrap_or(-1.0)).collect();
        numbers.extend(self.run_in);
        numbers.extend(self.judged.iter().flat_map(Judgement::numbers));
        numbers
    }

    /// Every battery run in: a ship that no longer fights.
    pub fn clear(&mut self) {
        self.out = [None; 3];
    }
}

/// What its guns did this step: a battery run out (the tell), a battery fired, laid, and a fire barrel rolled.
#[derive(Debug, Clone, PartialEq)]
pub struct Battery {
    pub run_out: Option<Side>,
    pub fire: Option<Lay>,
    pub barrel: bool,
}

/// Its broadsides and its bow guns at `clock` against its mark, and its barrels. The lay's error is drawn from
/// `draws`; the caller fires the lay and rolls the barrel.
pub fn captain_guns(run: &mut RunOut, at: &Aboard, mark: &Mark, clock: f64, draws: &mut Mulberry32) -> Battery {
    let mut battery = Battery { run_out: None, fire: None, barrel: false };
    let ship = at.ship;
    let me = [ship.x, ship.y];
    let own = velocity_of(ship);
    let carry = [own[0], own[1], 0.0];
    let top = mark.arms.hull[1][2];
    let band = [mark.level, mark.level + top];
    let skill = at.build.skill;
    let batteries = [
        (Side::Starboard, 90.0_f64, RUN_OUT_DEG, BEAR_DEG),
        (Side::Port, -90.0, RUN_OUT_DEG, BEAR_DEG),
        (Side::Bow, 0.0, BOW_RUN_OUT_DEG, BOW_BEAR_DEG),
    ];
    for (side, want, run_out_deg, bear) in batteries {
        let gun = at.guns.gun();
        // Its gunners lead the mark by its way as they last saw it, as they misjudge it for the volley run out.
        let judged = run.out[side.index()].map_or_else(Judgement::default, |_| run.judged[side.index()]);
        let seen = judged.way(mark.smoothed);
        let relative = [seen[0] - own[0], seen[1] - own[1]];
        let lead = lead_point(me, mark.place, relative, gun.speed);
        let range = distance(me, lead);
        let error = wrap(heading_to(me, lead) - ship.heading - want.to_radians()).abs() / DEGREE;
        let loaded = at.guns.ready(side);
        // Its reach out to the mark's near side, as a player's balls strike it: from its broadside's beam, or from
        // its bow guns as far forward as they stand.
        let [beam, depth] = hull_span(me, lead, mark.heading, at.arms, mark.arms);
        let square = lay(ship, at.pose, at.arms, side, at.guns.load, 0.0, None);
        let ahead = (square.centre[0] - me[0]) * square.direction[0] + (square.centre[1] - me[1]) * square.direction[1];
        let reach = square.reach + if side.broadside() { beam } else { ahead } + depth;
        let laid_toward = |share: f64| {
            let target = [
                me[0] + (lead[0] - me[0]) * share,
                me[1] + (lead[1] - me[1]) * share,
                mark.level + top * AIM_FREEBOARD,
            ];
            lay_on(ship, at.pose, at.arms, side, at.guns.load, target).laid_on(target)
        };
        // Fired as they judge it: as far across the mark as they misjudge it, the ship swinging under them as they
        // touch off, but never further off its bearing than the battery ever fires (`bear`); and as high or low as
        // they misjudge their elevation.
        let misjudged = |share: f64| {
            let laid = laid_toward(share);
            let off = libm::atan2(judged.across_m, range.max(1.0)).clamp((-bear).to_radians(), bear.to_radians());
            let (sine, cosine) = (libm::sin(off), libm::cos(off));
            let direction = [
                laid.direction[0] * cosine - laid.direction[1] * sine,
                laid.direction[0] * sine + laid.direction[1] * cosine,
            ];
            // Never past what its carriage depresses or raises to.
            let (low, high) = (laid.gun.min_elevation_deg.to_radians(), laid.gun.max_elevation_deg.to_radians());
            Lay { elevation: (laid.elevation + judged.elevation).clamp(low, high), direction, ..laid }
        };
        // The mark's near side, where a ball laid past its middle's reach still strikes it.
        let toward = depth.min(range) / range.max(1e-6);
        let near = [lead[0] - (lead[0] - me[0]) * toward, lead[1] - (lead[1] - me[1]) * toward];
        let strikes =
            || lay_passes(&laid_toward(1.0), carry, lead, band) || lay_passes(&laid_toward(1.0), carry, near, band);
        let window = fire_window(me, lead, mark.heading, mark.arms, skill, bear);
        let Some(since) = run.out[side.index()] else {
            if run.run_in[side.index()] > clock - RUN_IN_S {
                continue;
            }
            // How fast its bearing moves is read from its way smoothed, as DFO's is.
            let swept = [mark.smoothed[0] - own[0], mark.smoothed[1] - own[1]];
            let soon = error <= window || bears_within(ship, lead, swept, want, window) <= RUN_OUT_S;
            if loaded && range <= reach * RUN_OUT_REACH && error <= run_out_deg && soon && strikes() {
                run.out[side.index()] = Some(clock);
                run.judged[side.index()] = Judgement::drawn(skill, at.aim_error, draws);
                battery.run_out = Some(side);
            }
            continue;
        };
        if !loaded || range > reach * 1.02 || error > RUN_IN_DEG || clock - since > RUN_OUT_S + RUN_OUT_WAIT_S {
            run.out[side.index()] = None;
            run.run_in[side.index()] = clock;
            continue;
        }
        if clock - since < RUN_OUT_S || error > window || !strikes() {
            continue;
        }
        battery.fire = Some(misjudged(1.0 + (draws.draw() - 0.5) * LAY_ERR * (1.0 - skill) * at.aim_error));
        run.out[side.index()] = None;
    }
    // A mark close under its stern meets a barrel, rolled as soon as one is ready, its position and not its lead.
    let astern = wrap(heading_to(me, mark.place) - ship.heading).abs() / DEGREE;
    battery.barrel =
        astern > BARREL_ASTERN_DEG && distance(me, mark.place) < BARREL_WITHIN_M && at.guns.ready(Side::Stern);
    battery
}

#[cfg(test)]
#[path = "aim_tests.rs"]
mod tests;
