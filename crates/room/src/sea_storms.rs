//! Storms at sea: wherever the sky's storm stands past `sky::sea_storm::STORM_AT_SEA`. Each ship is told as one comes
//! within 20 km of it, which way it lies, and as it sails in and out of one. Inside, outside home waters and out of a
//! fight, its hull and canvas wear a little each second, a lightning bolt that falls within `STRIKE_REACH_M` of it
//! hurts it (the sky's own strikes to the ground, `sky::lightning`, the ones the page draws), and every 60 to 90 s a
//! find bobs up near it: a bundle of wrack holding ship materials, Heartwood more often than a fight's, and now and
//! then a module or a chart. The hurts are kept as a fight's are, until repaired at a port city; a storm leaves a ship
//! a quarter of its hull and canvas at least: it batters, it never sinks. In home waters a storm is drawn and felt, and
//! hurts no ship.

use super::Sea;
use crate::PlayerId;
use crate::flotsam::{FLOAT_TICKS, Floating, Held};
use gear::character::Character;
use gear::dice::Dice;
use gear::ship::found::{Source, salvage};
use movement::TICK_SECONDS;
use naval::fight::{Event, Piece};
use naval::random::Mulberry32;
use naval::ranks::Rank;
use sky::air::Air;
use sky::sea_storm::{STORM_AT_SEA, storm_over_sea};
use std::collections::{BTreeMap, BTreeSet};
use std::f64::consts::TAU;

/// How much of a ship's hull and of its canvas a minute inside a storm wears away, as shares of whole.
pub const WEAR_HULL_A_MINUTE: f64 = 0.01;
pub const WEAR_CANVAS_A_MINUTE: f64 = 0.015;
/// How near a lightning strike must fall to hurt a ship, metres, and what it takes of its hull and canvas.
pub const STRIKE_REACH_M: f64 = 1_200.0;
pub const STRIKE_HULL: f64 = 0.06;
pub const STRIKE_CANVAS: f64 = 0.1;
/// The least of its hull and canvas a storm leaves a ship.
pub const STORM_LEAST_KEPT: f64 = 0.25;
/// How long between a ship's finds inside a storm, seconds, and how far off it each bobs up, metres.
pub const FIND_EVERY_S: [f64; 2] = [60.0, 90.0];
pub const FIND_OUT_M: [f64; 2] = [40.0, 120.0];
/// How often a find holds a chart.
pub const FIND_CHART: f64 = 1.0 / 16.0;
/// How far off a storm is sighted, metres, and the bearings and rings it is looked for on.
pub const SIGHT_M: f64 = 20_000.0;
const BEARINGS: u32 = 16;
const RINGS: u32 = 8;
/// How often the sea looks round each ship for a storm, and judges a ship inside one, in ticks.
const LOOK_EVERY_TICKS: u64 = 300;
const JUDGE_EVERY_TICKS: u64 = 60;

/// The sea's told lines of a storm: one sighted (the code, the tick, the way it lies as a point of eight from north,
/// clockwise, and how far, whole kilometres), the ship in or out of one (the code, the tick, 1 in or 0 out), and what a
/// storm did (the code, the tick, then 0 a strike with the hull and canvas it took, or 1 a chart in a find).
pub const SIGHTED: f64 = 38.0;
pub const WEATHER: f64 = 39.0;
pub const STORM_DID: f64 = 40.0;

/// Each player's ship inside a storm, each the sea told of a storm in sight, the tick each one's next find is due, and
/// the stream the finds are placed by.
#[derive(Debug)]
pub struct Storms {
    inside: BTreeSet<PlayerId>,
    sighted: BTreeSet<PlayerId>,
    next_find: BTreeMap<PlayerId, u64>,
    draws: Mulberry32,
}

impl Storms {
    #[must_use]
    pub fn new(seed: u32) -> Self {
        Storms {
            inside: BTreeSet::new(),
            sighted: BTreeSet::new(),
            next_find: BTreeMap::new(),
            draws: Mulberry32::new(seed ^ 0x5707_0A5E),
        }
    }

    /// Whether a player's ship lies inside a storm, as last judged.
    #[must_use]
    pub fn inside(&self, player: PlayerId) -> bool {
        self.inside.contains(&player)
    }
}

/// The nearest storm in sight of (x, y) at `sky_s`: the way it lies (radians clockwise from north) and how far, metres.
#[must_use]
pub fn storm_in_sight([x, y]: [f64; 2], sky_s: f64) -> Option<(f64, f64)> {
    (1..=RINGS).find_map(|ring| {
        let out = SIGHT_M * f64::from(ring) / f64::from(RINGS);
        (0..BEARINGS).map(|step| TAU * f64::from(step) / f64::from(BEARINGS)).find_map(|bearing| {
            let at = [x + libm::sin(bearing) * out, y - libm::cos(bearing) * out];
            (storm_over_sea(at[0], at[1], sky_s) > STORM_AT_SEA).then_some((bearing, out))
        })
    })
}

impl Sea {
    /// One tick of the storms at `world_s`, the Unix seconds the sea's clock stands at.
    pub(super) fn tick_storms(&mut self, world_s: f64) {
        let sky_s = sky::clock::world_seconds(world_s * 1000.0);
        let (look, judge) = (self.clock.is_multiple_of(LOOK_EVERY_TICKS), self.clock.is_multiple_of(JUDGE_EVERY_TICKS));
        if !look && !judge {
            return;
        }
        let ships: Vec<(PlayerId, [f64; 2])> = self.ships().map(|(player, ship)| (player, [ship.x, ship.y])).collect();
        let at_sea: BTreeSet<PlayerId> = ships.iter().map(|(player, _)| *player).collect();
        self.storms.inside.retain(|player| at_sea.contains(player));
        self.storms.sighted.retain(|player| at_sea.contains(player));
        self.storms.next_find.retain(|player, _| at_sea.contains(player));
        for (player, at) in ships {
            if look {
                self.look_round(player, at, sky_s);
            }
            if judge {
                self.judge(player, at, sky_s);
            }
        }
    }

    /// Tells a player once a storm comes in sight, which way and how far; again only once none is. One sailed into
    /// counts as seen, so coming out of it says nothing more.
    fn look_round(&mut self, player: PlayerId, at: [f64; 2], sky_s: f64) {
        let seen = storm_in_sight(at, sky_s);
        let told = self.storms.sighted.contains(&player);
        match seen {
            Some(_) if self.storms.inside(player) => {
                self.storms.sighted.insert(player);
            }
            Some((bearing, away)) if !told => {
                let point = (bearing / (TAU / 8.0)).round().rem_euclid(8.0);
                self.harbour.told.push((player, vec![SIGHTED, self.clock as f64, point, (away / 1000.0).round()]));
                self.storms.sighted.insert(player);
            }
            None if told => {
                self.storms.sighted.remove(&player);
            }
            _ => {}
        }
    }

    /// A second of a ship in or out of a storm: told as it sails in or out; inside, past home waters and out of a
    /// fight, worn, struck and found.
    fn judge(&mut self, player: PlayerId, at: [f64; 2], sky_s: f64) {
        let inside = storm_over_sea(at[0], at[1], sky_s) > STORM_AT_SEA;
        if inside != self.storms.inside(player) {
            self.harbour.told.push((player, vec![WEATHER, self.clock as f64, f64::from(u8::from(inside))]));
            if inside {
                self.storms.inside.insert(player);
            } else {
                self.storms.inside.remove(&player);
                self.storms.next_find.remove(&player);
                // The wear kept each second is saved and sent as the ship leaves.
                self.harbour.changed.insert(player);
            }
        }
        let sheltered = self.chart.home(at) || self.fights.fighting(player) || self.on_deck(player);
        if !inside || sheltered {
            // Its finds wait afresh once it is out in the storm again.
            self.storms.next_find.remove(&player);
            return;
        }
        // Only a bolt to the ground (the sea) strikes a ship; one that stays in the cloud only lights it.
        let air = Air::of_sea(at[1]);
        let mut strikes = sky::lightning::strikes_near(&air, at[0], at[1], STRIKE_REACH_M, sky_s - 1.0, sky_s);
        strikes.retain(|strike| strike.to_ground);
        let seconds = JUDGE_EVERY_TICKS as f64 * TICK_SECONDS;
        let worn = [WEAR_HULL_A_MINUTE * seconds / 60.0, WEAR_CANVAS_A_MINUTE * seconds / 60.0];
        let struck = [STRIKE_HULL, STRIKE_CANVAS].map(|hurt| hurt * strikes.len() as f64);
        self.wear(player, [worn[0] + struck[0], worn[1] + struck[1]]);
        if !strikes.is_empty() {
            self.harbour.told.push((player, vec![STORM_DID, self.clock as f64, 0.0, struck[0], struck[1]]));
            self.harbour.changed.insert(player);
        } else if self.clock.is_multiple_of(60 * JUDGE_EVERY_TICKS) {
            self.harbour.changed.insert(player);
        }
        let due = *self.storms.next_find.entry(player).or_insert(self.clock + find_wait(&mut self.storms.draws));
        if self.clock >= due {
            self.storms.next_find.insert(player, self.clock + find_wait(&mut self.storms.draws));
            self.lay_find(player, at, sky_s);
        }
    }

    /// Takes `hurt` off a ship's hull and canvas, never under `STORM_LEAST_KEPT`, kept with its character.
    fn wear(&mut self, player: PlayerId, [hull, canvas]: [f64; 2]) {
        let Some(berth) = self.berths.get_mut(&player) else { return };
        let mut kept = berth.kept;
        kept[0] = (kept[0] - hull).max(STORM_LEAST_KEPT.min(kept[0]));
        kept[1] = (kept[1] - canvas).max(STORM_LEAST_KEPT.min(kept[1]));
        super::ports::keep(berth, &mut self.harbour.characters, player, kept);
    }

    /// A find bobs up near a player's ship: a bundle of wrack, theirs alone, drifting down the sky's wind.
    fn lay_find(&mut self, player: PlayerId, [x, y]: [f64; 2], sky_s: f64) {
        let (bearing, out) = (self.storms.draws.draw() * TAU, self.storms.draws.between(FIND_OUT_M[0], FIND_OUT_M[1]));
        let off = [x + libm::sin(bearing) * out, y - libm::cos(bearing) * out];
        // On open water past home waters, else where the ship lies.
        let open = self.chart.water(off).is_some() && !self.chart.home(off);
        let at = if open { off } else { [x, y] };
        let level = self.chart.water(at).and_then(|(_, levels)| levels).map_or(1, |(low, high)| low.midpoint(high));
        let flotsam = &mut self.harbour.flotsam;
        let id = flotsam.take_id();
        let wind = sailing::waters::sea_wind_at(at, sky_s);
        flotsam.pieces.push(Floating {
            player,
            id,
            kind: Piece::Wrack,
            at,
            rank: Rank::Major,
            drop: None,
            level: level.max(1),
            until: self.clock + FLOAT_TICKS,
            wind,
            ship: Rank::Major,
            lattice: false,
            hold: false,
            chest: None,
        });
        let laid = naval::wire::told_numbers(&Event::Flotsam { id, at, kind: Piece::Wrack }, self.clock as f64);
        self.harbour.told.extend(laid.map(|numbers| (player, numbers)));
    }
}

/// The wait for a ship's next find, in ticks.
fn find_wait(draws: &mut Mulberry32) -> u64 {
    (draws.between(FIND_EVERY_S[0], FIND_EVERY_S[1]) / TICK_SECONDS) as u64
}

/// A storm's find opened into a character: its salvage (`Source::Storm`), and now and then a chart, told in a line of
/// its own.
pub(crate) fn open_find(
    piece: &Floating,
    (dice, difficulty, clock): (&Dice, gear::Difficulty, u64),
    character: &mut Character,
) -> Held {
    let found = salvage(Source::Storm, piece.level, difficulty.reward(), dice);
    let salvage = character.take_salvage(found);
    let chart = crate::isle_charts::find_chart(character, dice, FIND_CHART);
    let told = chart.then(|| vec![STORM_DID, clock as f64, 1.0]);
    Held { salvage, told, ..Held::default() }
}

#[cfg(test)]
#[path = "sea_storms_tests.rs"]
mod tests;
