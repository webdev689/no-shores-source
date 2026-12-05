//! The rod at the water, ported from DFO's act: ticked once an input with Use held, the attack held and the
//! look's bearing (degrees). Hold Use to draw back; let go and the cast flies 3 to 12 m along the look. The float waits
//! by the hour and the weather, nibbled now and then; a strike at a nibble scares the fish and the wait runs longer. At
//! the bite, a moment to strike; missed, the fish is gone. A small fish comes straight in. A fighter darts and rests:
//! reeled with the look on it, in the catch zone (wider the higher the angler's Fishing), it tires; off it the line
//! strains; let go, it recovers. Tired, it comes in; at full strain the hook slips; a fight past 25 s is lost. Every
//! number it keeps crosses the wire whole (`numbers`), so a page runs on from the room's own state.

use crate::tuning::{
    FLY_S, HAUL_S, JERK, JERK_S, LINE_NEAR_M, NIBBLE_S, NIBBLES, RECOVER, REEL_S, SMALL_FIGHT, SPOOK_S, SPREAD_DEG,
    STAMINA_FIGHT, STAMINA_S, TENSION_DOWN, TENSION_UP, TUG_S, WAIT_MAX_S, WAIT_MIN_S, WIND_HOLD_S, WIND_MAX_S,
    WIND_MIN_S, ZONE_DEG, throw_m, wrap_degrees,
};

/// Where the act stands.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum Phase {
    #[default]
    Wind = 0,
    Fly = 1,
    Wait = 2,
    Tug = 3,
    Haul = 4,
    Done = 5,
}

/// How an act ended: landed, the bite missed, the hook slipped at full strain, the fish fought too long, or put away.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum Ended {
    #[default]
    Landed = 0,
    Missed = 1,
    Slipped = 2,
    Slow = 3,
    PutAway = 4,
}

/// One tick's buttons: Use held (the wind, then the reel), the attack held, and the look's bearing in degrees.
#[derive(Clone, Copy, Debug, PartialEq, Default)]
pub struct Pressed {
    pub held: bool,
    pub attack: bool,
    pub yaw_deg: f64,
}

/// What bites, set by the room once the cast lands: how hard the fish fights (0 to 1), its rests between darts
/// (seconds, least and most) and its speed; how its wait is stretched (`tuning::wait_mult`); the catch zone's
/// half-width either side of the look (degrees, `tuning::zone_deg`); and the act's own dice.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bite {
    pub fight: f64,
    pub rest: [f64; 2],
    pub speed: f64,
    pub wait_mult: f64,
    pub zone: f64,
    pub seed: u64,
}

impl Default for Bite {
    /// DFO's plain fish, caught by a Novice.
    fn default() -> Self {
        Bite { fight: 0.5, rest: [1.4, 2.6], speed: 1.0, wait_mult: 1.0, zone: ZONE_DEG, seed: 0 }
    }
}

/// The act's whole state. Times in seconds, bearings in degrees off the cast's line (to the right), distances in
/// metres, shares 0 to 1.
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Act {
    pub phase: Phase,
    pub ended: Ended,
    pub clock: f64,
    pub wind: f64,
    pub wind_s: f64,
    pub throw_m: f64,
    pub cast_yaw: f64,
    pub bite: Bite,
    /// Whether the room has said what bites: the wait does not begin before it.
    pub bitten: bool,
    pub wait_s: f64,
    pub wait_left: f64,
    pub nibble: f64,
    /// The nibbles to come, as the wait's time left at each, latest first; `nibbles` of them are live.
    pub nibble_at: [f64; NIBBLES],
    pub nibbles: usize,
    pub spooks: u32,
    pub tug_left: f64,
    pub fighting: bool,
    pub fish_deg: f64,
    pub fish_to: f64,
    pub rest: f64,
    pub darting: bool,
    pub look: f64,
    pub on_fish: bool,
    pub reeling: bool,
    pub stamina: f64,
    pub tension: f64,
    pub line_m: f64,
    pub released_at: f64,
    pub reel_left: f64,
    pub reel_of: f64,
    pub reel_from_m: f64,
    /// How far the rod's buck has run: quicker as the line strains.
    pub buck: f64,
    pub haul_s: f64,
    pub fill: f64,
    pub was_held: bool,
    pub was_attack: bool,
    pub stamina_s: f64,
    pub run_speed: f64,
    /// The act's own dice, a SplitMix64 stream seeded by the bite.
    pub draws: u64,
}

/// How many numbers an act crosses the wire as.
pub const NUMBERS: usize = 47;

impl Act {
    /// A fresh act, the rod drawing back with Use held.
    #[must_use]
    pub fn new() -> Self {
        Act { stamina: 1.0, was_held: true, released_at: f64::NEG_INFINITY, ..Act::default() }
    }

    /// Whether the act has ended.
    #[must_use]
    pub fn done(&self) -> bool {
        self.phase == Phase::Done
    }

    /// What bites where the line lands, as the room rolls it: the wait it begins once the line is down, the fight and
    /// the catch zone, and the act's own dice.
    pub fn bitten_by(&mut self, bite: Bite) {
        self.bite = bite;
        self.draws = bite.seed;
        self.bitten = true;
    }

    /// The fish on the line as it bites, as the room rolls it then (`catch::bite_of`): its fight, rests and speed; the
    /// wait, the catch zone and the act's own dice stay as the cast set them (`bitten_by`), so nothing of the fish
    /// crosses the wire before it bites.
    pub fn fish_on(&mut self, bite: Bite) {
        (self.bite.fight, self.bite.rest, self.bite.speed) = (bite.fight, bite.rest, bite.speed);
    }

    /// Put away: the act ends with nothing.
    pub fn put_away(&mut self) {
        if !self.done() {
            self.end(Ended::PutAway);
        }
    }

    fn end(&mut self, ended: Ended) {
        self.phase = Phase::Done;
        self.ended = ended;
    }

    /// The next of the act's own draws, in [0, 1).
    fn draw(&mut self) -> f64 {
        self.draws = self.draws.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut mixed = self.draws;
        mixed = (mixed ^ (mixed >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        mixed = (mixed ^ (mixed >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        ((mixed ^ (mixed >> 31)) >> 11) as f64 / (1_u64 << 53) as f64
    }

    fn reel_in(&mut self, seconds: f64) {
        self.reel_left = seconds;
        self.reel_of = seconds;
        self.reel_from_m = self.line_m;
    }

    fn begin_wait(&mut self, extra: f64) {
        self.phase = Phase::Wait;
        self.wait_s = (WAIT_MIN_S + self.draw() * (WAIT_MAX_S - WAIT_MIN_S)) * self.bite.wait_mult + extra;
        self.wait_left = self.wait_s;
        let count = ((self.draw() * (NIBBLES + 1) as f64) as usize).min(NIBBLES);
        let mut at = [0.0; NIBBLES];
        for slot in at.iter_mut().take(count) {
            *slot = self.wait_s * (0.2 + 0.7 * self.draw());
        }
        at[..count].sort_by(|first, second| second.total_cmp(first));
        self.nibble_at = at;
        self.nibbles = count;
    }

    fn hook(&mut self) {
        self.phase = Phase::Haul;
        self.line_m = self.throw_m;
        let fight = self.bite.fight.clamp(0.0, 1.0);
        self.bite.fight = fight;
        self.stamina_s = STAMINA_S + STAMINA_FIGHT * fight;
        self.run_speed = (8.0 + 26.0 * fight) * self.bite.speed.max(0.3);
        if fight < SMALL_FIGHT {
            self.reel_in(REEL_S);
            return;
        }
        self.fighting = true;
        self.fish_deg = 0.0;
        self.fish_to = 0.0;
        self.rest = self.bite.rest[0] * 0.5;
    }

    /// One tick of `seconds`.
    pub fn tick(&mut self, seconds: f64, pressed: Pressed) {
        if self.done() {
            return;
        }
        let step = if seconds.is_finite() { seconds.clamp(0.0, 0.25) } else { 0.0 };
        let yaw_deg = if pressed.yaw_deg.is_finite() { pressed.yaw_deg } else { 0.0 };
        let struck = (pressed.attack && !self.was_attack) || (pressed.held && !self.was_held);
        if !pressed.held && self.was_held {
            self.released_at = self.clock;
        }
        self.was_held = pressed.held;
        self.was_attack = pressed.attack;
        self.clock += step;
        match self.phase {
            Phase::Wind => self.wind_up(step, pressed.held, yaw_deg),
            Phase::Fly => {
                if self.clock >= FLY_S && self.bitten {
                    self.begin_wait(0.0);
                }
            }
            Phase::Wait => self.wait(step, struck),
            Phase::Tug => {
                if struck {
                    self.hook();
                } else {
                    self.tug_left -= step;
                    if self.tug_left <= 0.0 {
                        self.end(Ended::Missed);
                    }
                }
            }
            Phase::Haul => self.haul(step, pressed.held, struck, yaw_deg),
            Phase::Done => {}
        }
    }

    fn wind_up(&mut self, step: f64, held: bool, yaw_deg: f64) {
        // Drawn back, the rod points where the look does, so its line hangs ahead of the angler.
        self.cast_yaw = wrap_degrees(yaw_deg);
        if held && self.wind_s < WIND_HOLD_S {
            self.wind_s += step;
            self.wind = ((self.wind_s - WIND_MIN_S) / (WIND_MAX_S - WIND_MIN_S)).clamp(0.0, 1.0);
            return;
        }
        self.throw_m = throw_m(self.wind_s);
        self.phase = Phase::Fly;
        self.clock = 0.0;
        // The wind's let-go is on the old clock: never a snatch of the reel.
        self.released_at = f64::NEG_INFINITY;
    }

    fn wait(&mut self, step: f64, struck: bool) {
        self.wait_left -= step;
        if struck {
            // A strike at nothing: the fish near take fright, the nibble under way ends, and the wait runs longer.
            self.spooks += 1;
            let mut kept = [0.0; NIBBLES];
            let mut count = 0;
            for at in self.nibble_at.iter().take(self.nibbles).filter(|at| **at < self.wait_left) {
                kept[count] = at + SPOOK_S;
                count += 1;
            }
            (self.nibble_at, self.nibbles) = (kept, count);
            self.wait_left += SPOOK_S;
            self.wait_s += SPOOK_S;
            self.nibble = 0.0;
            return;
        }
        // A nibble dips the float from the moment it comes (a time left on the wait) for NIBBLE_S.
        while self.nibbles > 0 && self.wait_left <= self.nibble_at[0] - NIBBLE_S {
            self.nibble_at.copy_within(1.., 0);
            self.nibbles -= 1;
        }
        self.nibble = if self.nibbles > 0 && self.wait_left <= self.nibble_at[0] {
            libm::sin(core::f64::consts::PI * ((self.nibble_at[0] - self.wait_left) / NIBBLE_S).min(1.0))
        } else {
            0.0
        };
        if self.wait_left <= 0.0 {
            self.phase = Phase::Tug;
            self.nibble = 0.0;
            self.tug_left = TUG_S;
        }
    }

    fn haul(&mut self, step: f64, held: bool, struck: bool, yaw_deg: f64) {
        self.haul_s += step;
        self.buck += step * if self.fighting { 0.6 + 1.6 * self.tension } else { 1.0 };
        if !self.fighting {
            // The line drawn in from where the fish was, its bearing easing onto the line's as it comes.
            self.reeling = true;
            let was = self.reel_left;
            self.reel_left -= step;
            let left = self.reel_left.max(0.0) / self.reel_of.max(1e-6);
            self.fill = (self.fill + step / REEL_S).min(1.0);
            self.line_m = LINE_NEAR_M + (self.reel_from_m - LINE_NEAR_M) * left;
            self.fish_deg *= if was > 0.0 { self.reel_left.max(0.0) / was } else { 0.0 };
            if self.reel_left <= 0.0 {
                self.end(Ended::Landed);
            }
            return;
        }
        self.run(step);
        self.look = wrap_degrees(yaw_deg - self.cast_yaw);
        self.on_fish = (self.look - self.fish_deg).abs() <= self.bite.zone;
        self.reeling = held;
        if struck && self.clock - self.released_at <= JERK_S {
            self.stamina = (self.stamina + JERK).min(1.0);
        }
        let fight = self.bite.fight;
        if held && self.on_fish {
            self.stamina = (self.stamina - step / self.stamina_s).max(0.0);
            self.tension += if self.darting { 0.25 * fight } else { -TENSION_DOWN * 0.5 } * step;
        } else if held {
            self.tension += TENSION_UP * (0.6 + 0.8 * fight) * step;
        } else {
            self.tension -= TENSION_DOWN * step;
            self.stamina = (self.stamina + RECOVER * step).min(1.0);
        }
        self.tension = self.tension.clamp(0.0, 1.0);
        self.line_m = LINE_NEAR_M + (self.throw_m - LINE_NEAR_M) * self.stamina;
        self.fill = 1.0 - self.stamina;
        if self.tension >= 1.0 {
            self.end(Ended::Slipped);
        } else if self.stamina <= 0.0 {
            self.fighting = false;
            self.reel_in(REEL_S * 0.5);
        } else if self.haul_s >= HAUL_S {
            self.end(Ended::Slow);
        }
    }

    /// The fish runs: a dart to a new bearing, then a rest, by its kind; slower as it tires.
    fn run(&mut self, step: f64) {
        let tire = 0.35 + 0.65 * self.stamina;
        if self.darting {
            let gap = self.fish_to - self.fish_deg;
            let travel = self.run_speed * tire * step;
            if gap.abs() <= travel {
                self.fish_deg = self.fish_to;
                self.darting = false;
                let [least, most] = self.bite.rest;
                self.rest = least + self.draw() * (most - least);
            } else {
                self.fish_deg += gap.signum() * travel;
            }
        } else {
            self.rest -= step;
            // It holds against the line, never quite still.
            self.fish_deg += (self.draw() * 2.0 - 1.0) * 2.0 * step;
            if self.rest <= 0.0 {
                // The next run mostly crosses the water.
                let side = if self.fish_deg >= 0.0 { -1.0 } else { 1.0 };
                let far = SPREAD_DEG * (0.4 + 0.6 * self.draw()) * (0.5 + 0.5 * self.stamina);
                self.fish_to = if self.draw() < 0.75 { side } else { -side } * far;
                self.darting = true;
            }
        }
        self.fish_deg = self.fish_deg.clamp(-SPREAD_DEG, SPREAD_DEG);
    }
}

#[path = "act_numbers.rs"]
mod numbers;

#[cfg(test)]
#[path = "act_tests.rs"]
mod tests;
