//! The rod's tuning, ported from DFO's: drawn back `WIND_MIN_S` to `WIND_MAX_S`, cast `THROW_MIN_M` to
//! `THROW_MAX_M`; the float waits `WAIT_MIN_S` to `WAIT_MAX_S`, nibbled up to `NIBBLES` times, a strike before the bite
//! `SPOOK_S` more. A fish under `SMALL_FIGHT` comes straight in over `REEL_S`. A fighter runs `SPREAD_DEG` either way
//! of the cast: the reel held with it in the catch zone (`ZONE_DEG` at level 0 to `ZONE_MASTER_DEG` at 100) tires it
//! over `STAMINA_S` and `STAMINA_FIGHT` more for a stronger fish; off it the line strains `TENSION_UP` a second; let
//! go, it eases `TENSION_DOWN` and the fish gets back `RECOVER`, a snatch `JERK` more. Full strain slips the hook; a
//! fight past `HAUL_S` is lost.

pub const WIND_MIN_S: f64 = 0.3;
pub const WIND_MAX_S: f64 = 1.5;
pub const THROW_MIN_M: f64 = 3.0;
pub const THROW_MAX_M: f64 = 12.0;
pub const WAIT_MIN_S: f64 = 5.0;
pub const WAIT_MAX_S: f64 = 30.0;
pub const NIBBLES: usize = 3;
pub const SPOOK_S: f64 = 3.0;
pub const TUG_S: f64 = 0.6;
pub const REEL_S: f64 = 1.2;
pub const SPREAD_DEG: f64 = 28.0;
pub const ZONE_DEG: f64 = 5.0;
pub const ZONE_MASTER_DEG: f64 = 8.0;
pub const STAMINA_S: f64 = 3.0;
pub const STAMINA_FIGHT: f64 = 5.0;
pub const TENSION_UP: f64 = 0.6;
pub const TENSION_DOWN: f64 = 0.55;
pub const RECOVER: f64 = 0.06;
pub const JERK: f64 = 0.05;
pub const HAUL_S: f64 = 25.0;
pub const SMALL_FIGHT: f64 = 0.2;

/// How long the cast is in the air, seconds.
pub const FLY_S: f64 = 0.6;
/// A wind held past this is cast at its longest: a key forgotten down is no act held forever.
pub const WIND_HOLD_S: f64 = 4.0;
/// How long a nibble dips the float, seconds.
pub const NIBBLE_S: f64 = 0.35;
/// A snatch of the reel this soon after letting it go is a jerk the fish feels, seconds.
pub const JERK_S: f64 = 0.3;
/// Where the fish ends up as it is reeled in, metres from the angler.
pub const LINE_NEAR_M: f64 = 1.5;
/// The highest level of a life skill, at which the catch zone is widest.
pub const LEVEL_MOST: u8 = 100;

/// The cast's point stands this far ahead along the look, metres, within `CAST_RISE_M` over or under the eye, and no
/// higher than `CAST_OVER_WATER_M` over the water under it: a shore fishes looking down at the water, a cliff does not.
pub const CAST_AHEAD_M: f64 = 3.0;
pub const CAST_RISE_M: f64 = 4.5;
pub const CAST_OVER_WATER_M: f64 = 5.5;

/// The catch zone's half-width at a Fishing level, degrees either side of the look: wider the higher, as DFO's
/// widened with its rank.
#[must_use]
pub fn zone_deg(level: u8) -> f64 {
    ZONE_DEG + (ZONE_MASTER_DEG - ZONE_DEG) * f64::from(level.min(LEVEL_MOST)) / f64::from(LEVEL_MOST)
}

/// The wait's multiplier: the first and last hours of daylight halve it, a storm doubles it.
#[must_use]
pub fn wait_mult(dawn_or_dusk: bool, storm: bool) -> f64 {
    let hour = if dawn_or_dusk { 0.5 } else { 1.0 };
    hour * if storm { 2.0 } else { 1.0 }
}

/// The throw's distance for a wind held `seconds`: 3 m at 0.3 s, 12 m at 1.5 s, straight between.
#[must_use]
pub fn throw_m(seconds: f64) -> f64 {
    let share = ((seconds - WIND_MIN_S) / (WIND_MAX_S - WIND_MIN_S)).clamp(0.0, 1.0);
    THROW_MIN_M + share * (THROW_MAX_M - THROW_MIN_M)
}

/// Where the cast's point stands for an eye at `eye` (x, y, z: east, south, up) looking along `yaw` (radians
/// clockwise from north, as its sine and cosine) and `pitch_sine` (the look's rise): `CAST_AHEAD_M` ahead, at the
/// height the look crosses there, held within `CAST_RISE_M` of the eye.
#[must_use]
pub fn cast_point(eye: [f64; 3], yaw_sine: f64, yaw_cosine: f64, pitch_sine: f64) -> [f64; 3] {
    let level = (1.0 - pitch_sine * pitch_sine).max(0.0).sqrt();
    let rise = if level > 1e-6 {
        (pitch_sine / level * CAST_AHEAD_M).clamp(-CAST_RISE_M, CAST_RISE_M)
    } else if pitch_sine > 0.0 {
        CAST_RISE_M
    } else {
        -CAST_RISE_M
    };
    [eye[0] + yaw_sine * CAST_AHEAD_M, eye[1] - yaw_cosine * CAST_AHEAD_M, eye[2] + rise]
}

/// Whether a cast's point stands low enough over the water's surface under it to be cast on.
#[must_use]
pub fn over_water(point_z: f64, surface_z: f64) -> bool {
    point_z - surface_z <= CAST_OVER_WATER_M
}

/// Where a line cast from `from` (x, y) along `cast_yaw_deg` (degrees clockwise from north) `throw_m` metres lands.
#[must_use]
pub fn landing(from: [f64; 2], cast_yaw_deg: f64, throw_m: f64) -> [f64; 2] {
    let turn = cast_yaw_deg.to_radians();
    [from[0] + libm::sin(turn) * throw_m, from[1] - libm::cos(turn) * throw_m]
}

/// An angle wrapped to (-180, 180] degrees.
#[must_use]
pub fn wrap_degrees(degrees: f64) -> f64 {
    let turned = (degrees + 180.0) - 360.0 * ((degrees + 180.0) / 360.0).floor();
    if turned == 0.0 { 180.0 } else { turned - 180.0 }
}
