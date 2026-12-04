//! A Chasm's moving platform, after Destiny's raids: a stone slab shuttling across the one gap of its way too long to
//! leap, between the two stones either side of it. It waits at one stone, glides to the other with an eased start and
//! stop, waits, and glides back, its place a pure function of the room's clock, so a room and a page agree on it with
//! nothing sent. The rules lay where it runs; the room carries a body standing on it (`crates/room`).

use crate::CELL_M;
use crate::lane::Lane;
use crate::spaces::LEDGE_THICK_M;

/// The open air the platform crosses at the least: a drawbridge section's, past a leap's and a hang's reach (m).
pub const PLATFORM_GAP_M: f64 = crate::crossing::CROSSING_SECTION_M;
/// How long it waits at each stone, and how fast it glides between them on the whole (s, m/s).
pub const PLATFORM_WAIT_S: f64 = 2.0;
pub const PLATFORM_SPEED_M: f64 = 1.5;
/// Its half side: a cell square (m).
pub const PLATFORM_HALF_M: f64 = CELL_M / 2.0;
/// The most stones taken out from between two to open a stretch long enough.
const PLATFORM_TAKEN_MOST: usize = 3;

/// A Chasm's platform: the ledge it leaves from by its number among the space's ledges (it shuttles between that one
/// and the next), its middle where it waits at each, its half side, and its underside and top.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Platform {
    pub after: usize,
    pub from: [f64; 2],
    pub to: [f64; 2],
    pub half: f64,
    pub bottom: f64,
    pub top: f64,
}

impl Platform {
    /// How long one glide takes (s).
    #[must_use]
    pub fn glide_s(&self) -> f64 {
        let (east, south) = (self.to[0] - self.from[0], self.to[1] - self.from[1]);
        (east * east + south * south).sqrt() / PLATFORM_SPEED_M
    }

    /// How far it stands from `from` toward `to` (0 to 1) at `seconds` of the room's clock: waiting, gliding there
    /// eased in and out, waiting, gliding back.
    #[must_use]
    pub fn share_at(&self, seconds: f64) -> f64 {
        let glide = self.glide_s();
        let cycle = 2.0 * (PLATFORM_WAIT_S + glide);
        let phase = seconds - (seconds / cycle).floor() * cycle;
        let eased = |into: f64| {
            let along = (into / glide).clamp(0.0, 1.0);
            along * along * (3.0 - 2.0 * along)
        };
        if phase < PLATFORM_WAIT_S {
            0.0
        } else if phase < PLATFORM_WAIT_S + glide {
            eased(phase - PLATFORM_WAIT_S)
        } else if phase < 2.0 * PLATFORM_WAIT_S + glide {
            1.0
        } else {
            1.0 - eased(phase - 2.0 * PLATFORM_WAIT_S - glide)
        }
    }

    /// Its box (min x, min y, max x, max y, bottom, top) at `seconds` of the room's clock.
    #[must_use]
    pub fn box_at(&self, seconds: f64) -> [f64; 6] {
        let share = self.share_at(seconds);
        let [x, y] = [0, 1].map(|axis| self.from[axis] + (self.to[axis] - self.from[axis]) * share);
        [x - self.half, y - self.half, x + self.half, y + self.half, self.bottom, self.top]
    }

    /// Every place it passes through, as one box.
    #[must_use]
    pub fn swept(&self) -> [f64; 6] {
        let low = |axis: usize| self.from[axis].min(self.to[axis]);
        let high = |axis: usize| self.from[axis].max(self.to[axis]);
        [low(0) - self.half, low(1) - self.half, high(0) + self.half, high(1) + self.half, self.bottom, self.top]
    }

    /// As it stands moved `west` and `north` (m).
    pub(crate) fn moved(self, west: f64, north: f64) -> Self {
        let shift = |[x, y]: [f64; 2]| [x + west, y + north];
        Platform { from: shift(self.from), to: shift(self.to), ..self }
    }
}

/// The open air between two boxes along the axis they stand apart on most, and that axis (0 x, 1 y); none where they
/// stand apart across it too, so a glide from one to the other runs along it.
fn platform_gap(one: &[f64; 6], two: &[f64; 6]) -> Option<(f64, usize)> {
    let apart = |axis: usize| (two[axis] - one[axis + 2]).max(one[axis] - two[axis + 2]);
    let axis = usize::from(apart(1) > apart(0));
    (apart(1 - axis) < 0.0).then_some((apart(axis), axis))
}

/// Lays a Chasm's platform among its ledges (its porches and the stones between, block metres) on the lane
/// `platform:<seed>:<block>`: across a stretch between two stones PLATFORM_GAP_M or more long, the lane picking among
/// those that take out the fewest stones on one leg (no stone a turn stands at), the two it joins set level with the
/// porches at `top`. None where no stretch can be opened.
pub(crate) fn lay_platform(
    seed: u32,
    block: usize,
    ledges: &mut Vec<[f64; 6]>,
    turns: &[[f64; 2]],
    top: f64,
) -> Option<Platform> {
    let at_turn = |ledge: &[f64; 6]| {
        let [x, y] = crate::spaces::middle(ledge);
        turns.iter().any(|turn| (turn[0] - x).abs() < 1e-9 && (turn[1] - y).abs() < 1e-9)
    };
    let last = ledges.len().saturating_sub(1);
    let mut stretches = Vec::new();
    for first in 1..last {
        for then in first + 1..last.min(first + PLATFORM_TAKEN_MOST + 2) {
            if then > first + 1 && at_turn(&ledges[then - 1]) {
                break;
            }
            let Some((gap, _)) = platform_gap(&ledges[first], &ledges[then]) else { break };
            if gap >= PLATFORM_GAP_M {
                stretches.push((then - first - 1, first, then));
                break;
            }
        }
    }
    let fewest = stretches.iter().map(|&(taken, ..)| taken).min()?;
    stretches.retain(|&(taken, ..)| taken == fewest);
    let mut lane = Lane::named(&format!("platform:{seed}:{block}"));
    let (_, first, then) = stretches[lane.below(stretches.len())];
    let (_, axis) = platform_gap(&ledges[first], &ledges[then])?;
    for nth in [first, then] {
        (ledges[nth][4], ledges[nth][5]) = (top - LEDGE_THICK_M, top);
    }
    let (near, far) = (ledges[first], ledges[then]);
    ledges.drain(first + 1..then);
    // Docked flush against the face of each stone toward the other, its middle across in line with the stone's.
    let toward = if far[axis] > near[axis + 2] { 1.0 } else { -1.0 };
    let docked = |stone: &[f64; 6], way: f64| {
        let mut at = crate::spaces::middle(stone);
        let face = if way > 0.0 { stone[axis + 2] } else { stone[axis] };
        at[axis] = face + way * PLATFORM_HALF_M;
        at
    };
    Some(Platform {
        after: first,
        from: docked(&near, toward),
        to: docked(&far, -toward),
        half: PLATFORM_HALF_M,
        bottom: top - LEDGE_THICK_M,
        top,
    })
}

#[cfg(test)]
#[path = "platform_tests.rs"]
mod platform_tests;
