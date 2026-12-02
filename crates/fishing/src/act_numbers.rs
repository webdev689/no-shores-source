//! An act as the numbers it crosses the wire in, and back: the room sends its own, and a page sets its act to them
//! and runs its inputs on from there, as it predicts its body. Its dice cross as two halves of 32 bits.

use super::{Act, Bite, Ended, NUMBERS, Phase};
use crate::tuning::NIBBLES;

const fn flag(value: bool) -> f64 {
    if value { 1.0 } else { 0.0 }
}

impl Act {
    /// The act as its numbers, in the order `from_numbers` reads them.
    #[must_use]
    pub fn numbers(&self) -> Vec<f64> {
        let bite = &self.bite;
        let mut out = vec![
            f64::from(self.phase as u8),
            f64::from(self.ended as u8),
            self.clock,
            self.wind,
            self.wind_s,
            self.throw_m,
            self.cast_yaw,
            bite.fight,
            bite.rest[0],
            bite.rest[1],
            bite.speed,
            bite.wait_mult,
            flag(bite.school),
            flag(self.bitten),
            self.wait_s,
            self.wait_left,
            self.nibble,
        ];
        out.extend(self.nibble_at);
        out.extend([
            self.nibbles as f64,
            f64::from(self.spooks),
            self.tug_left,
            flag(self.fighting),
            self.fish_deg,
            self.fish_to,
            self.rest,
            flag(self.darting),
            self.look,
            flag(self.on_fish),
            flag(self.reeling),
            self.stamina,
            self.tension,
            self.line_m,
            self.released_at,
            self.reel_left,
            self.reel_of,
            self.reel_from_m,
            self.buck,
            self.haul_s,
            self.fill,
            flag(self.was_held),
            flag(self.was_attack),
            self.stamina_s,
            self.run_speed,
            (self.draws >> 32) as f64,
            (self.draws & 0xFFFF_FFFF) as f64,
        ]);
        out
    }

    /// An act from its numbers, or none for numbers that are not one.
    #[must_use]
    pub fn from_numbers(numbers: &[f64]) -> Option<Act> {
        if numbers.len() != NUMBERS || numbers.iter().any(|number| number.is_nan()) {
            return None;
        }
        let at = |index: usize| numbers[index];
        let on = |index: usize| numbers[index] != 0.0;
        let phase = match at(0) as u8 {
            0 => Phase::Wind,
            1 => Phase::Fly,
            2 => Phase::Wait,
            3 => Phase::Tug,
            4 => Phase::Haul,
            _ => Phase::Done,
        };
        let ended = match at(1) as u8 {
            1 => Ended::Missed,
            2 => Ended::Snapped,
            3 => Ended::Slow,
            4 => Ended::PutAway,
            _ => Ended::Landed,
        };
        let half = |index: usize| (at(index).clamp(0.0, f64::from(u32::MAX)) as u64) & 0xFFFF_FFFF;
        let bite =
            Bite { fight: at(7), rest: [at(8), at(9)], speed: at(10), wait_mult: at(11), school: on(12), seed: 0 };
        let nibble_at: [f64; NIBBLES] = std::array::from_fn(|index| at(17 + index));
        let after = 17 + NIBBLES;
        Some(Act {
            phase,
            ended,
            clock: at(2),
            wind: at(3),
            wind_s: at(4),
            throw_m: at(5),
            cast_yaw: at(6),
            bite,
            bitten: on(13),
            wait_s: at(14),
            wait_left: at(15),
            nibble: at(16),
            nibble_at,
            nibbles: (at(after) as usize).min(NIBBLES),
            spooks: at(after + 1) as u32,
            tug_left: at(after + 2),
            fighting: on(after + 3),
            fish_deg: at(after + 4),
            fish_to: at(after + 5),
            rest: at(after + 6),
            darting: on(after + 7),
            look: at(after + 8),
            on_fish: on(after + 9),
            reeling: on(after + 10),
            stamina: at(after + 11),
            tension: at(after + 12),
            line_m: at(after + 13),
            released_at: at(after + 14),
            reel_left: at(after + 15),
            reel_of: at(after + 16),
            reel_from_m: at(after + 17),
            buck: at(after + 18),
            haul_s: at(after + 19),
            fill: at(after + 20),
            was_held: on(after + 21),
            was_attack: on(after + 22),
            stamina_s: at(after + 23),
            run_speed: at(after + 24),
            draws: half(after + 25) << 32 | half(after + 26),
        })
    }
}
