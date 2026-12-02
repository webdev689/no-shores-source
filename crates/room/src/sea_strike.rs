//! The sea strike (bible "Sea Strikes"): Captain Brannoc Thule's Frigate, the Grey Tithe's flagship, with a Brig and
//! a Schooner at its side, standing in one of the Tithe's two waters by the day (the gear clock's, so it moves as the
//! day turns, the same for everyone), clear of coasts and lanes. A player who sails within reach of an escort begins
//! the fight; up to `FLEET_MOST` ships fight it, players coming on together joining together or not at all. The
//! flagship holds off until both escorts are sunk or struck, then comes in; at half its hull it calls two more. Sunk,
//! or struck and gone down, it leaves the strike's chest in the flotsam for each player who fought it.

use super::Sea;
use super::musters::{Mustered, Stand};
use crate::PlayerId;
use crate::battle::Sank;
use crate::chart::Charted;
use crate::flotsam::{FLOAT_TICKS, Floating, SeaChest};
use crate::hostiles::{Hostile, Voyager};
use crate::sea::islands::off_leg;
use naval::captain::{Temper, temper_for};
use naval::fight::{Event, Piece};
use naval::random::Mulberry32;
use naval::ranks::{Commission, GREY_TITHE, Rank};
use std::collections::BTreeSet;
use std::f64::consts::TAU;
use world::layout::Layout;
use world::waters::Holder;

/// The Grey Tithe's two waters, the Sunscorch Coves and the Rimeholt Deep: the strike stands in one, by the day.
pub const TITHE_WATERS: [&str; 2] = ["continent-4", "continent-9"];
/// The island whose sea past its home waters the Grey Tithe holds and players always sail: Overlook's. The strike
/// stands there while the day's Tithe water is locked.
pub const HOME_WATER: &str = "continent-1";
/// The most ships that fight the strike at once.
pub const FLEET_MOST: usize = 4;
/// How clear of every coast and of every leg the friendly ships sail the flagship stands, metres.
pub const CLEAR_OF_COAST_M: f64 = 8_000.0;
pub const CLEAR_OF_LANES_M: f64 = 6_000.0;
/// How far out past its island's own reach the flagship may stand, metres.
const OUT_MOST_M: f64 = 60_000.0;
/// How far from the flagship its escorts stand, and how far either side of its heading, metres and radians.
const ESCORT_OFF_M: f64 = 600.0;
const ESCORT_ARC_RAD: f64 = 1.0;
/// How near a player's ship the flagship comes in, once its escorts are beaten, metres: inside its gunners' reach.
const COMES_IN_M: f64 = 650.0;
/// The share of its hull at which the flagship calls two more.
pub const CALLS_AT_HULL: f64 = 0.5;
/// The strike's told line, and what it tells: begun, the flagship come in, two more called, won, the fight full.
pub const STRIKE_TOLD: f64 = 43.0;
pub const BEGUN: f64 = 1.0;
pub const FLAGSHIP_IN: f64 = 2.0;
pub const CALLED: f64 = 3.0;
pub const WON: f64 = 4.0;
pub const FULL: f64 = 5.0;
/// How long the strike's chest lies to be gathered, ticks: ten minutes.
const CHEST_TICKS: u64 = FLOAT_TICKS * 10 / 3;
/// The numbers the strike's ships sail under, past every rolled ship's.
const IDS_FROM: u32 = 0xF000_0000;
const PLACE_TRIES: usize = 512;

/// The flagship, its two escorts and the two it calls, by their place in the strike's ships.
pub const FLAGSHIP: usize = 0;
const ESCORTS: [usize; 2] = [1, 2];

/// The strike as it stands: the day it stands for and where, its ships (the flagship first, then its escorts, then
/// any it called), whether it called two more, whether it is won today, and each player told the fight is full while
/// they are near it.
#[derive(Debug, Default)]
pub struct Strike {
    /// Each Tithe water the layout holds: its continent's index and the middle and reach of its island.
    waters: Vec<(&'static str, usize, [f64; 2], f64)>,
    pub day: Option<u64>,
    pub at: Option<[f64; 2]>,
    pub ships: Vec<Mustered>,
    pub called: bool,
    pub won: bool,
    told_full: BTreeSet<PlayerId>,
    /// Each player whose own ship sailed in the strike's fight: only they are paid for it, never another character
    /// given their place in the fight as they left (`Fights::owe_to`).
    fighters: BTreeSet<PlayerId>,
}

/// The water the strike stands in on `day`: the two Tithe waters by turns.
#[must_use]
pub fn strike_water(day: u64) -> &'static str {
    TITHE_WATERS[(day % 2) as usize]
}

/// The water the strike stands in on `day` where `open` says which seas are sailed: the day's Tithe water, or while
/// it is locked, the Tithe's sea past Overlook's home waters.
#[must_use]
pub fn strike_water_in(day: u64, open: impl Fn(&str) -> bool) -> &'static str {
    let water = strike_water(day);
    if open(water) { water } else { HOME_WATER }
}

/// Where the flagship stands on `day` round the island of continent `continent` (its middle and reach): the first of
/// the places drawn by the day that lies in that island's Tithe water, `CLEAR_OF_COAST_M` from every coast and
/// `CLEAR_OF_LANES_M` from every lane; none with none.
#[must_use]
pub fn strike_place(
    charted: &Charted,
    (continent, middle, reach): (usize, [f64; 2], f64),
    day: u64,
) -> Option<[f64; 2]> {
    let mut draws = Mulberry32::new((day as u32).wrapping_mul(0x9E37_79B9) ^ 0x0057_17e5);
    for _ in 0..PLACE_TRIES {
        let (bearing, out) = (draws.draw() * TAU, reach + draws.between(CLEAR_OF_COAST_M, OUT_MOST_M));
        let at = [middle[0] + libm::sin(bearing) * out, middle[1] - libm::cos(bearing) * out];
        let water = super::whole(&at).and_then(|_| charted.water(at));
        let ours = water.is_some_and(|(water, _)| water.continent == continent && water.holder == Holder::GreyTithe);
        if ours
            && !charted.locked(at)
            && charted.clearance(at) >= CLEAR_OF_COAST_M
            && charted.sailed.iter().all(|&[from, to]| off_leg(at, from, to) >= CLEAR_OF_LANES_M)
        {
            return Some(at);
        }
    }
    None
}

/// A seed drawn from `draws` with which a captain of `commission` is bold: the strike's ships all come on.
fn bold_seed(draws: &mut Mulberry32, commission: Commission) -> u32 {
    let mut seed = draws.seed();
    for _ in 0..64 {
        if temper_for(commission, seed) == Temper::Bold {
            break;
        }
        seed = draws.seed();
    }
    seed
}

impl Strike {
    /// The strike of a layout: each of its Tithe waters it holds, none standing until the host sets the minute.
    #[must_use]
    pub fn new(layout: &Layout) -> Self {
        let waters = TITHE_WATERS.iter().chain(&[HOME_WATER]).filter_map(|&water| {
            let index = layout.continents.iter().position(|continent| continent.id == water)?;
            let outline = &layout.continents[index].outline;
            let xs = outline.iter().map(|point| point.x as f64);
            let ys = outline.iter().map(|point| point.y as f64);
            let (west, east) = (xs.clone().fold(f64::INFINITY, f64::min), xs.fold(f64::NEG_INFINITY, f64::max));
            let (north, south) = (ys.clone().fold(f64::INFINITY, f64::min), ys.fold(f64::NEG_INFINITY, f64::max));
            let middle = [(west + east) / 2.0, (north + south) / 2.0];
            Some((water, index, middle, libm::hypot(east - west, south - north) / 2.0))
        });
        Strike { waters: waters.collect(), ..Strike::default() }
    }

    /// The strike's ships standing anew for `day` at its place, of levels from its water's band raised to the sea's
    /// tier: none where its water has no place clear.
    fn stand(&mut self, charted: &Charted, day: u64, difficulty: gear::Difficulty) {
        let held = |water: &str| self.waters.iter().find(|(id, ..)| *id == water).copied();
        let water = strike_water_in(day, |id| held(id).is_some_and(|(_, index, ..)| !charted.sea_locked(index)));
        let place = held(water);
        let at = place.and_then(|(_, continent, middle, reach)| strike_place(charted, (continent, middle, reach), day));
        *self = Strike { waters: std::mem::take(&mut self.waters), day: Some(day), at, ..Strike::default() };
        let Some(at) = at else { return };
        let high = charted.water(at).and_then(|(_, levels)| levels).map_or(0, |(_, high)| high);
        let level = if high == 0 { 0 } else { difficulty.raise(high) };
        let mut draws = Mulberry32::new((day as u32) ^ 0x0074_17e5);
        let heading = draws.draw() * TAU;
        let ranks = [(Rank::Boss, 0.0, 0.0), (Rank::Miniboss, 1.0, ESCORT_OFF_M), (Rank::Elite, -1.0, ESCORT_OFF_M)];
        for (nth, (rank, side, off)) in ranks.into_iter().enumerate() {
            let commission = Commission { faction: GREY_TITHE, rank };
            let bearing = heading + side * ESCORT_ARC_RAD;
            let place = [at[0] + libm::sin(bearing) * off, at[1] - libm::cos(bearing) * off];
            let id = IDS_FROM | ((day as u32 & 0xFFFF) << 4) | nth as u32;
            let seed = bold_seed(&mut draws, commission);
            let hostile = Hostile { level, ..Hostile::standing(id, seed, commission, place, heading, true) };
            self.ships.push(Mustered::at_sea(hostile));
        }
    }

    /// The middle of the island of Tithe water `water`, if the layout holds it.
    pub(super) fn middle_of(&self, water: &str) -> Option<[f64; 2]> {
        self.waters.iter().find(|(id, ..)| *id == water).map(|&(_, _, middle, _)| middle)
    }

    /// The strike's ships at sea, as the page draws them.
    pub fn at_sea(&self) -> impl Iterator<Item = Hostile> + '_ {
        self.ships.iter().filter(|ship| ship.stand == Stand::AtSea).map(|ship| ship.hostile)
    }

    /// Whether any of its ships is in a fight.
    #[must_use]
    pub fn fighting(&self) -> bool {
        self.ships.iter().any(|ship| ship.stand == Stand::Fighting)
    }
}

impl Sea {
    /// The fight the strike's ships are in, by its place in the fights.
    fn strike_fight(&self) -> Option<usize> {
        let fighting = self.strike.ships.iter().filter(|ship| ship.stand == Stand::Fighting);
        fighting.filter_map(|ship| self.fight_of(ship.hostile.id)).next()
    }

    /// Tells each player of `players` a strike's line: what happened.
    fn tell_strike(&mut self, players: &[PlayerId], what: f64) {
        let tick = self.clock as f64;
        self.harbour.told.extend(players.iter().map(|player| (*player, vec![STRIKE_TOLD, tick, what])));
    }

    /// The players before this tick's joining who would join the strike's fight: those not fighting, out of home
    /// waters, within reach of one of its ships. Where they would pass `FLEET_MOST` ships, none of them joins: each
    /// is left out of `ships` this tick and told, once while near it, that the fight is full.
    pub(super) fn keep_the_fleet(&mut self, ships: Vec<Voyager>, met: &[(PlayerId, Hostile)]) -> Vec<Voyager> {
        let Some(index) = self.strike_fight() else {
            self.strike.told_full.clear();
            return ships;
        };
        let fought = &self.fights.list[index];
        // A player joins the first fight near them (`Fights::join`): only those it is the strike's count to its cap.
        let earlier = &self.fights.list[..index];
        let theirs = |at: [f64; 2]| fought.near(at) && !earlier.iter().any(|other| other.near(at));
        // One met by a rolled ship this tick goes to that fight, never this one.
        let met_now = |player: PlayerId| met.iter().any(|(each, _)| *each == player);
        let coming = |ship: &Voyager| !ship.fighting && !ship.home && !met_now(ship.player) && theirs(ship.at);
        let joining: Vec<PlayerId> = ships.iter().filter(|ship| coming(ship)).map(|ship| ship.player).collect();
        self.strike.told_full.retain(|player| joining.contains(player));
        if fought.crews.len() + joining.len() <= FLEET_MOST {
            return ships;
        }
        let untold: Vec<PlayerId> =
            joining.iter().copied().filter(|player| !self.strike.told_full.contains(player)).collect();
        self.tell_strike(&untold, FULL);
        self.strike.told_full.extend(untold);
        ships.into_iter().filter(|ship| !joining.contains(&ship.player)).collect()
    }

    /// One tick of the strike, after the fights stepped (`sank`, the ships that sank this tick): it stands anew as the
    /// day turns once no fight holds it; its ships in a fight are followed; the flagship comes in once its escorts are
    /// beaten and calls two more at half its hull; sunk, its chest is laid for each who fought it; else a player who
    /// comes within reach of an escort (or of the flagship, its escorts gone) begins the fight.
    pub(super) fn tick_strike(&mut self, sank: &[Sank], time: f64) {
        if self.minute == 0 {
            return;
        }
        let day = gear::clock::day_of(self.minute);
        if self.strike.day != Some(day) && !self.strike.fighting() {
            self.strike.stand(&self.chart, day, self.hostiles.difficulty);
        }
        let mut ships = std::mem::take(&mut self.strike.ships);
        self.follow(&mut ships, sank);
        self.strike.ships = ships;
        if let Some(down) =
            sank.iter().find(|gone| self.strike.ships.first().is_some_and(|it| it.hostile.id == gone.hostile.id))
        {
            self.strike.won = true;
            let laid = self.lay_strike_chests(down);
            // Each is told whether a chest floats for them: one already paid today, or who took no ship in, has none.
            let tick = self.clock as f64;
            let won = down
                .players
                .iter()
                .map(|player| (*player, vec![STRIKE_TOLD, tick, WON, f64::from(u8::from(laid.contains(player)))]));
            self.harbour.told.extend(won);
        }
        if self.strike.won {
            return;
        }
        match self.strike_fight() {
            Some(index) => self.press_the_strike(index, time),
            None => self.meet_the_strike(time),
        }
        self.count_fighters();
    }

    /// Each player whose ship is in the strike's fight is noted among its fighters, and each new to it told it began.
    fn count_fighters(&mut self) {
        let Some(index) = self.strike_fight() else { return };
        let crews: Vec<PlayerId> = self.fights.list[index].crews.keys().copied().collect();
        let new: Vec<PlayerId> = crews.into_iter().filter(|player| self.strike.fighters.insert(*player)).collect();
        self.tell_strike(&new, BEGUN);
    }

    /// The strike's fight: the flagship comes in once both escorts are sunk or struck, `COMES_IN_M` from the nearest of
    /// its players toward where it stood; at half its hull it calls a Brig and a Schooner to its side.
    fn press_the_strike(&mut self, index: usize, time: f64) {
        let escorts_beaten = ESCORTS.iter().all(|&nth| self.strike.ships.get(nth).is_none_or(|ship| !ship.fights_on()));
        let crews: Vec<PlayerId> = self.fights.list[index].crews.keys().copied().collect();
        let Some(flagship) = self.strike.ships.get(FLAGSHIP).copied() else { return };
        if flagship.stand == Stand::AtSea && escorts_beaten {
            let fought = &self.fights.list[index];
            let stood = [flagship.hostile.x, flagship.hostile.y];
            let players =
                fought.crews.values().filter_map(|crew| fought.fight.vessel(crew.ship)).map(|vessel| vessel.ship);
            let nearest = players.min_by(|one, other| {
                libm::hypot(one.x - stood[0], one.y - stood[1])
                    .total_cmp(&libm::hypot(other.x - stood[0], other.y - stood[1]))
            });
            let Some(nearest) = nearest else { return };
            let toward = naval::captain::course::heading_to([nearest.x, nearest.y], stood);
            let x = nearest.x + libm::sin(toward) * COMES_IN_M;
            let y = nearest.y - libm::cos(toward) * COMES_IN_M;
            let heading = (toward + TAU / 2.0).rem_euclid(TAU);
            let hostile = Hostile { x, y, heading, ..flagship.hostile };
            let coming = Mustered { hostile, stand: Stand::Fighting, ..flagship };
            self.enlist(index, &coming, time);
            self.strike.ships[FLAGSHIP] = coming;
            self.tell_strike(&crews, FLAGSHIP_IN);
        } else if flagship.stand == Stand::Fighting && !self.strike.called && flagship.hull <= CALLS_AT_HULL {
            self.strike.called = true;
            self.call_two(index, &flagship.hostile, time);
            self.tell_strike(&crews, CALLED);
        }
    }

    /// A Brig and a Schooner called to the flagship's side in fight `index`, on the ring a called captain comes to.
    fn call_two(&mut self, index: usize, flagship: &Hostile, time: f64) {
        let Some(fought) = self.fights.list.get_mut(index) else { return };
        let Some(near) = fought
            .hostiles
            .iter()
            .find(|(_, it)| it.id == flagship.id)
            .and_then(|(number, _)| fought.fight.vessel(*number))
        else {
            return;
        };
        let near = near.ship;
        for (nth, rank) in [(3, Rank::Miniboss), (4, Rank::Elite)] {
            let commission = Commission { faction: GREY_TITHE, rank };
            let captains = fought.fight.ships.keys().copied().filter(|id| *id < crate::battle::PLAYERS_FROM);
            let number = captains.max().unwrap_or(naval::fight::PLAYER) + 1;
            let waters = crate::sea_weather::CoastWaters { coasts: &self.coasts, swell: &fought.swell };
            if fought.fight.call_captain(number, &near, commission, &waters, time).is_err() {
                continue;
            }
            let Some(ship) = fought.fight.vessel(number).map(|vessel| vessel.ship) else { continue };
            let id = (flagship.id & !0xF) | nth;
            let hostile = Hostile {
                id,
                commission,
                ..Hostile::standing(id, flagship.seed ^ nth, commission, [ship.x, ship.y], ship.heading, true)
            };
            let hostile = Hostile { level: flagship.level, ..hostile };
            fought.fight.raise(number, hostile.strength());
            fought.hostiles.insert(number, hostile);
            self.strike.ships.push(Mustered { stand: Stand::Fighting, ..Mustered::at_sea(hostile) });
        }
    }

    /// No fight holds the strike: the nearest player within reach of an escort still afloat begins it with that
    /// escort, the other joining; with both escorts gone, of the flagship, any it called still afloat joining it.
    fn meet_the_strike(&mut self, time: f64) {
        let leads: Vec<usize> =
            if ESCORTS.iter().any(|&nth| self.strike.ships.get(nth).is_some_and(Mustered::fights_on)) {
                ESCORTS.to_vec()
            } else {
                std::iter::once(FLAGSHIP).chain(ESCORTS.len() + 1..self.strike.ships.len()).collect()
            };
        for &nth in &leads {
            let at_sea = |ship: &Mustered| ship.stand == Stand::AtSea && ship.fights_on();
            let Some(lead) = self.strike.ships.get(nth).copied().filter(at_sea) else {
                continue;
            };
            let Some(&player) = self.coming_on([lead.hostile.x, lead.hostile.y]).first() else { continue };
            let others: Vec<usize> = leads
                .iter()
                .copied()
                .filter(|&other| other != nth)
                .filter(|&other| {
                    self.strike.ships.get(other).is_some_and(|ship| ship.stand == Stand::AtSea && ship.fights_on())
                })
                .collect();
            let also: Vec<Mustered> = others.iter().map(|&other| self.strike.ships[other]).collect();
            if self.bring_in(player, &lead, &also, time) {
                for joined in std::iter::once(nth).chain(others) {
                    self.strike.ships[joined].stand = Stand::Fighting;
                }
            }
            return;
        }
    }

    /// The strike's chest laid where the flagship sank for each player who fought it whose character has not had one
    /// today (or whose character the sea does not hold, as playing alone: it floats for them as any piece does, paying
    /// only a character), told as a piece of what floats is.
    fn lay_strike_chests(&mut self, down: &Sank) -> BTreeSet<PlayerId> {
        let day = gear::clock::day_of(self.minute);
        let tick = self.clock as f64;
        let mut laid_for = BTreeSet::new();
        for &player in &down.players {
            if !self.strike.fighters.contains(&player) {
                continue;
            }
            let paid_today = self
                .harbour
                .characters
                .get_mut(&player)
                .is_some_and(|character| character.activity.today(day).sea_strike);
            if paid_today {
                continue;
            }
            let chest = SeaChest::Strike { day, week: gear::clock::week_of(self.minute) };
            let laid = self.harbour.flotsam.lay_chest(player, down, chest, self.clock + CHEST_TICKS);
            if let Some(numbers) =
                naval::wire::told_numbers(&Event::Flotsam { id: laid.id, at: laid.at, kind: Piece::Chest }, tick)
            {
                self.harbour.told.push((player, numbers));
            }
            laid_for.insert(player);
        }
        laid_for
    }

    /// For a development page's pictures only, a step of the strike's fight brought on at once: 1 sinks its escorts in
    /// it, 2 wears the flagship to under half its hull, 3 sinks the flagship. Whether its fight held the ships.
    pub fn qa_strike(&mut self, step: u8) -> bool {
        let wanted: Vec<usize> = match step {
            1 => ESCORTS.to_vec(),
            2 | 3 => vec![FLAGSHIP],
            _ => return false,
        };
        let mut done = false;
        for nth in wanted {
            let Some(id) = self.strike.ships.get(nth).map(|ship| ship.hostile.id) else { continue };
            let Some(index) = self.fight_of(id) else { continue };
            let fought = &mut self.fights.list[index];
            let Some(number) = fought.hostiles.iter().find(|(_, hostile)| hostile.id == id).map(|(number, _)| *number)
            else {
                continue;
            };
            let Some(vessel) = fought.fight.ships.get_mut(&number) else { continue };
            vessel.damage.hull = vessel.damage.max_hull * if step == 2 { 0.45 } else { 0.0 };
            if step != 2 {
                vessel.damage.scuttle();
            }
            done = true;
        }
        done
    }

    /// Where the strike stands today and how it stands, for the snapshot and the held map.
    #[must_use]
    pub fn strike_seen(&self) -> Option<StrikeSeen> {
        let at = self.strike.at?;
        let state = if self.strike.won {
            3
        } else if self.strike.fighting() {
            2
        } else {
            1
        };
        let flagship = self.strike.ships.get(FLAGSHIP).map_or(1.0, |ship| ship.hull);
        let fleet = self.strike_fight().map_or(0, |index| self.fights.list[index].crews.len());
        let turn_minutes = if self.minute == 0 { 0 } else { gear::clock::minutes_to_next_day(self.minute) };
        Some(StrikeSeen { at, state, fleet: fleet as u8, flagship, turn_minutes: turn_minutes as u32 })
    }
}

/// The strike as a snapshot carries it: where the flagship stands, how it stands (1 waiting, 2 fought, 3 won today),
/// how many ships fight it, the share of the flagship's hull it keeps and the minutes to the day's turn.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct StrikeSeen {
    pub at: [f64; 2],
    pub state: u8,
    pub fleet: u8,
    pub flagship: f64,
    pub turn_minutes: u32,
}

impl crate::flotsam::Flotsam {
    /// A sea chest of `chest` laid for `player` where `down` sank, lying until `until`; the piece laid.
    pub(crate) fn lay_chest(&mut self, player: PlayerId, down: &Sank, chest: SeaChest, until: u64) -> Floating {
        let piece = Floating {
            player,
            id: self.take_id(),
            kind: Piece::Chest,
            at: down.at,
            rank: down.hostile.commission.rank,
            drop: None,
            level: down.hostile.level.max(1),
            until,
            wind: down.wind,
            ship: down.hostile.commission.rank,
            lattice: false,
            hold: false,
            chest: Some(chest),
        };
        self.pieces.push(piece);
        piece
    }
}

#[cfg(test)]
#[path = "sea_strike_tests.rs"]
mod tests;
