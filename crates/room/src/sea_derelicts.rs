//! The sea's derelicts: barren shipwrecks adrift in hostile water, rolled near players' ships as the islands are but
//! rarer, at most one within `NEAR_M` of a ship, each a place and a seed that every machine draws the same hull and
//! look from. A ship within `FIND_M` finds one; one is held while a ship is within `NEAR_M` of it or a player is
//! aboard it (its hold's room names them, `hold_aboard`), and fades `FADE_TICKS` after. A ship at rest within
//! `BOARDING_M` of one lies by it: its account may go below into the derelict's hold, a dungeon of its own style.

use super::islands::{CLEAR_OF_COAST_M, CLEAR_OF_COURSES_M, CLEAR_OF_ISLANDS_M, CLEAR_OF_SHIPS_M, off_leg};
use super::{Coast, Sailing, Sea};
use crate::PlayerId;
use crate::chart::Charted;
use combat::sight::apart;
use isle::draws::Draws;
use std::collections::{BTreeMap, BTreeSet};
use world::waters::Holder;

/// How far off a player is told of a derelict, metres: as far as an island.
pub const SIGHT_M: f64 = super::islands::SIGHT_M;
/// How near a ship comes to a derelict to find it: it is then marked on the held map and the sea's map while it
/// stands.
pub const FIND_M: f64 = 2_000.0;
/// How near a ship holds a derelict, and wants none other rolled round it.
pub const NEAR_M: f64 = 8_000.0;
/// How often the sea rolls for a derelict round each ship with none near, ticks, and the chance a roll makes one:
/// about one every four minutes sailed in open hostile water, against the islands' near half of every roll.
const ROLL_EVERY_TICKS: u64 = 600;
pub const ROLL_CHANCE: f64 = 0.04;
/// How far from the ship a derelict is rolled, metres, as an island is.
const ROLL_FROM_M: f64 = 3_000.0;
const ROLL_TO_M: f64 = 7_000.0;
/// How far a derelict reaches from its middle, metres: half the Frigate's length and more, so courses clear it.
const REACH_M: f64 = 40.0;
/// How long a derelict stands once nothing holds it: ten minutes, as an island.
pub const FADE_TICKS: u64 = super::islands::FADE_TICKS;
/// How long a word from its hold's room that players are aboard holds a derelict, as an island's ashore does.
pub const ABOARD_TICKS: u64 = super::islands::ASHORE_TICKS;
/// The most derelicts the sea holds at once.
const MOST: usize = 48;
/// How near a ship at rest lies by a derelict to board it, metres: the page asks within this, as at an anchorage.
pub const BOARDING_M: f64 = 40.0;
/// A derelict's number is this and more, so it never shares one with an island where the rooms ashore name either.
pub const FIRST_ID: u32 = 1 << 31;
/// How many looks each hull's derelict is built in (tools/wreck/derelict.py).
pub const LOOKS: u64 = 2;

/// A derelict at sea: its number and seed, where it lies, the continent whose water it lies in, that water's band of
/// levels, and the tick it was last held.
#[derive(Debug)]
pub struct Derelict {
    pub id: u32,
    pub seed: u64,
    pub at: [f64; 2],
    pub continent: usize,
    pub levels: Option<(u8, u8)>,
    held_at: u64,
}

/// The hull a derelict of `seed` was (0 the Sloop to 3 the Frigate) and its look of that hull's: the page draws the
/// same from the seed (client/src/game/seaDerelicts.ts `derelictModel`).
#[must_use]
pub fn hull_and_look(seed: u64) -> (u8, u8) {
    ((seed % 4) as u8, ((seed / 4) % LOOKS) as u8)
}

/// The room of a derelict's hold at Normal: its water's continent and its seed folded to 32 bits in 8 hex digits
/// (server/roomNames.ts `seaDungeonRoom`, client/src/game/seaDerelicts.ts `derelictRoomName`).
#[must_use]
pub fn derelict_room(seed: u64, continent: &str) -> String {
    let folded = (seed ^ (seed >> 32)) as u32;
    format!("sea-derelict-{continent}-{folded:08x}")
}

/// Every derelict standing, the draws they are rolled from, each player's found ones, and each account aboard one by
/// its number and its boarding's own, and how many boardings there have been.
#[derive(Debug)]
pub struct Derelicts {
    pub(crate) standing: Vec<Derelict>,
    draws: Draws,
    next_id: u32,
    found: BTreeMap<PlayerId, BTreeSet<u32>>,
    lying_by: BTreeMap<String, (u32, u32)>,
    boardings: u32,
}

/// A ship as the derelicts see it: its player, where it is, and the course it sails.
pub(crate) type ShipAndCourse = (PlayerId, [f64; 2], Vec<[f64; 2]>);
/// The hostile and parked ships a roll keeps clear of, then the islands' middles.
type Others<'roll> = (&'roll [[f64; 2]], &'roll [[f64; 2]]);

impl Derelicts {
    /// None yet, rolled from `seed` on a stream of their own, so no island's roll moves.
    #[must_use]
    pub fn new(seed: u32) -> Self {
        Derelicts {
            standing: Vec::new(),
            draws: Draws::of(u64::from(seed), 0xde7e_11c7),
            next_id: FIRST_ID,
            found: BTreeMap::new(),
            lying_by: BTreeMap::new(),
            boardings: 0,
        }
    }

    /// Every standing derelict, in the order they were rolled.
    pub fn standing(&self) -> impl Iterator<Item = &Derelict> {
        self.standing.iter()
    }

    /// The derelict by its number, if it stands.
    #[must_use]
    pub fn by_id(&self, id: u32) -> Option<&Derelict> {
        self.standing.iter().find(|derelict| derelict.id == id)
    }

    /// Whether a player has found a derelict.
    #[must_use]
    pub fn found(&self, player: PlayerId, id: u32) -> bool {
        self.found.get(&player).is_some_and(|found| found.contains(&id))
    }

    /// The derelicts a player at `at` is told of: those in sight, and those they have found, wherever they lie.
    pub fn told(&self, player: PlayerId, at: [f64; 2]) -> impl Iterator<Item = &Derelict> {
        self.standing
            .iter()
            .filter(move |derelict| apart(derelict.at, at) <= SIGHT_M || self.found(player, derelict.id))
    }

    /// The number of an account's boarding of the standing derelict `id` of `seed`, if its ship lies by it.
    #[must_use]
    pub fn aboard(&self, id: u32, seed: u64, account: &str) -> Option<u32> {
        let (on, boarding) = *self.lying_by.get(account)?;
        (on == id && self.by_id(id).is_some_and(|derelict| derelict.seed == seed)).then_some(boarding)
    }

    /// Holds a derelict while players are aboard it: its hold's room's naming of them, every 15 seconds.
    pub fn hold_aboard(&mut self, id: u32, seed: u64, clock: u64) -> bool {
        let Some(derelict) = self.standing.iter_mut().find(|derelict| derelict.id == id && derelict.seed == seed)
        else {
            return false;
        };
        derelict.held_at = derelict.held_at.max(clock + ABOARD_TICKS);
        true
    }

    pub fn forget(&mut self, player: PlayerId) {
        self.found.remove(&player);
    }

    /// One tick: each ship finds the derelicts within `FIND_M` and holds those within `NEAR_M`; one held by none for
    /// `FADE_TICKS` fades; and every `ROLL_EVERY_TICKS` each ship with none near may have one rolled.
    fn tick(&mut self, clock: u64, ships: &[ShipAndCourse], others: Others<'_>, chart: (&Charted, &[Coast])) {
        for (player, at, _) in ships {
            for derelict in &mut self.standing {
                let off = apart(derelict.at, *at);
                if off <= NEAR_M {
                    derelict.held_at = derelict.held_at.max(clock);
                }
                if off <= FIND_M {
                    self.found.entry(*player).or_default().insert(derelict.id);
                }
            }
        }
        let standing = self.standing.len();
        self.standing.retain(|derelict| clock <= derelict.held_at + FADE_TICKS);
        if self.standing.len() < standing {
            for found in self.found.values_mut() {
                found.retain(|id| self.standing.iter().any(|derelict| derelict.id == *id));
            }
            self.lying_by.retain(|_, (id, _)| self.standing.iter().any(|derelict| derelict.id == *id));
        }
        if !clock.is_multiple_of(ROLL_EVERY_TICKS) {
            return;
        }
        for (_, at, _) in ships {
            let near = self.standing.iter().any(|derelict| apart(derelict.at, *at) <= NEAR_M);
            if near || self.standing.len() >= MOST || self.draws.unit() >= ROLL_CHANCE {
                continue;
            }
            if let Some(mut derelict) = self.roll(*at, ships, others, chart) {
                derelict.held_at = clock;
                self.standing.push(derelict);
            }
        }
    }

    /// A derelict rolled round a ship at `at`, in the first of eight places drawn that is hostile open sea, clear of the
    /// coasts, the islands (`others` holds them with the hostile and parked ships), every ship, every course and every
    /// leg the friendly ships sail.
    fn roll(
        &mut self,
        at: [f64; 2],
        ships: &[ShipAndCourse],
        (others, islands): Others<'_>,
        (charted, coasts): (&Charted, &[Coast]),
    ) -> Option<Derelict> {
        for _ in 0..8 {
            let bearing = self.draws.between(0.0, core::f64::consts::TAU);
            let off = self.draws.between(ROLL_FROM_M, ROLL_TO_M);
            let place = [at[0] + libm::sin(bearing) * off, at[1] - libm::cos(bearing) * off];
            let seed = self.draws.next_whole();
            let Some((water, levels)) = charted.water(place) else { continue };
            let Some(point) = super::whole(&place) else { continue };
            let open = water.holder != Holder::Home
                && !charted.home(place)
                && !super::on_land(coasts, point)
                && charted.clearance(place) >= CLEAR_OF_COAST_M
                && islands.iter().all(|&island| apart(island, place) >= CLEAR_OF_ISLANDS_M)
                && self.standing.iter().all(|derelict| apart(derelict.at, place) >= NEAR_M)
                && others
                    .iter()
                    .chain(ships.iter().map(|(_, ship, _)| ship))
                    .all(|&ship| apart(ship, place) >= CLEAR_OF_SHIPS_M)
                && ships.iter().all(|(_, ship, course)| {
                    core::iter::once(ship)
                        .chain(course)
                        .zip(course)
                        .all(|(&from, &to)| off_leg(place, from, to) >= REACH_M + CLEAR_OF_COURSES_M)
                })
                && charted.sailed.iter().all(|&[from, to]| off_leg(place, from, to) >= REACH_M + CLEAR_OF_COURSES_M);
            if open {
                let id = self.next_id;
                self.next_id = self.next_id.checked_add(1).unwrap_or(FIRST_ID);
                return Some(Derelict { id, seed, at: place, continent: water.continent, levels, held_at: 0 });
            }
        }
        None
    }
}

impl Sea {
    /// The sea's derelicts.
    #[must_use]
    pub fn derelicts(&self) -> &Derelicts {
        &self.derelicts
    }

    /// The standing derelict whose hold is the dungeon room `room` (`derelict_room`, its name at Normal): its hold
    /// opens on this word alone, never for a seed a page names.
    #[must_use]
    pub fn derelict_behind(&self, room: &str) -> Option<&Derelict> {
        let named =
            |derelict: &Derelict| self.chart.water_id(derelict.at).map(|water| derelict_room(derelict.seed, water));
        self.derelicts.standing.iter().find(|derelict| named(derelict).is_some_and(|name| name == room))
    }

    /// The derelicts' tick, after the islands': each ship's finds and holds, the fading and the rolls, then which
    /// accounts' ships lie at rest by one.
    pub(super) fn tick_derelicts(&mut self) {
        let rolls = self.clock.is_multiple_of(ROLL_EVERY_TICKS);
        let ships: Vec<ShipAndCourse> = self
            .berths
            .iter()
            .filter_map(|(player, berth)| {
                let Sailing { ship, course } = berth.sailing.as_ref()?;
                Some((*player, [ship.x, ship.y], if rolls { course.iter().copied().collect() } else { Vec::new() }))
            })
            .collect();
        let (others, islands): (Vec<[f64; 2]>, Vec<[f64; 2]>) = if rolls {
            let parked = self.parked.by_account.values().map(|parked| [parked.ship.x, parked.ship.y]);
            let hostiles = self.hostiles().iter().map(|hostile| [hostile.x, hostile.y]).collect::<Vec<_>>();
            (hostiles.into_iter().chain(parked).collect(), self.islands.standing().map(|island| island.at).collect())
        } else {
            (Vec::new(), Vec::new())
        };
        self.derelicts.tick(self.clock, &ships, (&others, &islands), (&self.chart, &self.coasts));
        let derelicts = &mut self.derelicts;
        for (player, berth) in &self.berths {
            let Some(account) = self.harbour.accounts.get(player) else { continue };
            let rest = berth.sailing.as_ref().filter(|sailing| sailing.course.is_empty());
            let at = rest.map(|sailing| [sailing.ship.x, sailing.ship.y]);
            let lies = at.and_then(|at| derelicts.standing.iter().find(|each| apart(each.at, at) <= BOARDING_M));
            match lies {
                // Still lying where it boarded, the same boarding; by another, a new one.
                Some(derelict) if derelicts.lying_by.get(account).is_some_and(|&(on, _)| on == derelict.id) => {}
                Some(derelict) => {
                    derelicts.boardings = derelicts.boardings.wrapping_add(1).max(1);
                    derelicts.lying_by.insert(account.clone(), (derelict.id, derelicts.boardings));
                }
                None => {
                    derelicts.lying_by.remove(account);
                }
            }
        }
    }

    /// Whether `id` names a derelict rather than an island, as the rooms ashore and aboard name both alike.
    #[must_use]
    pub fn is_derelict(id: u32) -> bool {
        id >= FIRST_ID
    }

    /// The number of an account's landing on the island, or boarding of the derelict, `id` of `seed`: the word a room
    /// ashore or aboard opens on for its players (`islands::Islands::landed`, `Derelicts::aboard`).
    #[must_use]
    pub fn landed(&self, id: u32, seed: u64, account: &str) -> Option<u32> {
        if Self::is_derelict(id) {
            self.derelicts.aboard(id, seed, account)
        } else {
            self.islands.landed(id, seed, account)
        }
    }
}

#[cfg(test)]
#[path = "sea_derelicts_tests.rs"]
mod sea_derelicts_tests;
