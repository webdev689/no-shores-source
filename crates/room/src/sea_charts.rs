//! Charts at sea. Each chart a player holds is set, once its holder's character reaches the sea, at a place drawn from
//! its seed 12 to 30 km from their ship, in hostile water clear of every coast, island and lane as a rolled island is.
//! Within 8 km of it the sea stands the chart's island there, for its holder alone, held as any island is while they
//! are near or ashore; a chart that marks an island not there stands nothing, and is spent with a word once its holder
//! sails within 2 km of the empty sea. Rolled islands keep clear of every chart's place.

use super::{
    CLEAR_OF_COAST_M, CLEAR_OF_COURSES_M, CLEAR_OF_ISLANDS_M, CLEAR_OF_SHIPS_M, FIND_M, MOST, NEAR_M, clear_of_home,
    off_leg,
};
use crate::PlayerId;
use crate::sea::{Sailing, Sea, on_land, whole};
use combat::sight::apart;
use gear::charts::Truth;
use isle::draws::Draws;
use std::collections::BTreeSet;
use world::waters::Holder;

/// How far from the ship that first carries it a chart's place is drawn, metres, and how many places are tried.
const PLACE_FROM_M: f64 = 12_000.0;
const PLACE_TO_M: f64 = 30_000.0;
const PLACE_TRIES: u32 = 48;
/// How clear of every other island a chart's island stands as it stands, metres: rolled ones keep 3 km off a chart's
/// place, so only one rolled before the chart was set stands nearer.
const CHART_CLEAR_OF_ISLANDS_M: f64 = 1_500.0;
/// The sea's told line for a chart that marked an island not there: the code and the sea's tick.
pub const CHART_WRONG: f64 = 30.0;

impl Sea {
    /// Each sailing player's charts for a tick: set where unset, an island stood near a true one's place, a wrong one
    /// spent at its empty sea; then who holds each chart's island standing, and the places rolled islands keep off.
    pub(super) fn tick_charts(&mut self) {
        let ships: Vec<(PlayerId, [f64; 2])> = self
            .berths
            .iter()
            .filter_map(|(player, berth)| {
                berth.sailing.as_ref().map(|Sailing { ship, .. }| (*player, [ship.x, ship.y]))
            })
            .collect();
        // Every chart's place the sea's characters hold, sailing or not, keeps rolled islands off it.
        let places = self.harbour.characters.values().flat_map(|character| character.charts.iter());
        let mut kept_clear: Vec<[f64; 2]> =
            places.filter_map(|chart| chart.at).map(|[x, y]| [x as f64, y as f64]).collect();
        for (player, ship) in ships {
            let Some(charts) = self.harbour.characters.get(&player).map(|character| character.charts.clone()) else {
                continue;
            };
            for chart in charts {
                let Some([x, y]) = chart.at else {
                    if let Some(at) = self.chart_place(chart.seed, ship) {
                        self.set_chart(player, chart.seed, at);
                        kept_clear.push(at.map(|value| value as f64));
                    }
                    continue;
                };
                let at = [x as f64, y as f64];
                let off = apart(at, ship);
                if chart.truth == Truth::NoIsland {
                    if off <= FIND_M {
                        self.chart_was_wrong(player, chart.seed);
                    }
                } else if off <= NEAR_M && self.islands.standing.iter().all(|island| island.seed != chart.seed) {
                    self.stand_chart(player, chart.seed, at);
                }
            }
        }
        // A holder keeps the island once the chart is spent, dug or not, until it fades.
        let characters = &self.harbour.characters;
        for island in &mut self.islands.standing {
            if let Some(holders) = island.holders.as_mut() {
                let holds =
                    |player: &PlayerId| characters.get(player).is_some_and(|it| it.chart_of(island.seed).is_some());
                holders.extend(characters.keys().filter(|player| holds(player)).copied());
            }
        }
        self.islands.kept_clear = kept_clear;
    }

    /// Whether an island whose coast reaches `reach` may stand at `place`: hostile open sea out of every locked sea,
    /// wholly out of home waters, 3 km clear of every coast, `islands` clear of every other island, and clear of every
    /// friendly ship's leg by its reach and 300 m.
    fn open_for_chart(&self, place: [f64; 2], reach: f64, islands: f64) -> bool {
        let Some((water, _)) = self.chart.water(place) else { return false };
        let Some(point) = whole(&place) else { return false };
        water.holder != Holder::Home
            && !self.chart.locked(place)
            && clear_of_home(&self.chart, place, reach)
            && !on_land(&self.coasts, point)
            && self.chart.clearance(place) >= CLEAR_OF_COAST_M
            && self.islands.standing.iter().all(|island| apart(island.at, place) >= islands)
            && self.chart.sailed.iter().all(|&[from, to]| off_leg(place, from, to) >= reach + CLEAR_OF_COURSES_M)
    }

    /// Where a chart of `seed` marks, drawn from its seed round a ship at `ship`: the first open place of those tried,
    /// to the whole metre; none where none is open, when the next tick tries from where the ship is then.
    fn chart_place(&self, seed: u64, ship: [f64; 2]) -> Option<[i64; 2]> {
        let mut draws = Draws::of(seed ^ ship[0].to_bits() ^ ship[1].to_bits().rotate_left(17), 0xc4a7);
        let reach = isle::reach_of(seed);
        (0..PLACE_TRIES).find_map(|_| {
            let bearing = draws.between(0.0, core::f64::consts::TAU);
            let off = draws.between(PLACE_FROM_M, PLACE_TO_M);
            let place = [ship[0] + libm::sin(bearing) * off, ship[1] - libm::cos(bearing) * off];
            let place = place.map(f64::round);
            self.open_for_chart(place, reach, CLEAR_OF_ISLANDS_M).then(|| place.map(|value| value as i64))
        })
    }

    /// Sets where a player's chart marks, and sends them their gear with it.
    fn set_chart(&mut self, player: PlayerId, seed: u64, at: [i64; 2]) {
        let Some(character) = self.harbour.characters.get_mut(&player) else { return };
        if let Some(chart) = character.charts.iter_mut().find(|chart| chart.seed == seed) {
            chart.at = Some(at);
            self.harbour.changed.insert(player);
        }
    }

    /// A chart that marked an island not there, its holder at its empty sea: spent, and they are told so.
    fn chart_was_wrong(&mut self, player: PlayerId, seed: u64) {
        let Some(character) = self.harbour.characters.get_mut(&player) else { return };
        if character.spend_chart(seed) {
            self.harbour.changed.insert(player);
            self.harbour.told.push((player, vec![CHART_WRONG, self.clock as f64]));
        }
    }

    /// Stands a true chart's island at its place for its holder, if the sea there is open to it and no ship but theirs
    /// lies within 1.2 km; else it waits for a later tick.
    fn stand_chart(&mut self, player: PlayerId, seed: u64, at: [f64; 2]) {
        let reach = isle::reach_of(seed);
        let parked = self.parked.by_account.values().map(|parked| [parked.ship.x, parked.ship.y]);
        let hostiles = self.hostiles().iter().map(|hostile| [hostile.x, hostile.y]).collect::<Vec<_>>();
        let others = self.berths.iter().filter(|(other, _)| **other != player);
        let sailing = others.filter_map(|(_, berth)| berth.sailing.as_ref().map(|it| [it.ship.x, it.ship.y]));
        let crowded = hostiles.into_iter().chain(parked).chain(sailing).any(|ship| apart(ship, at) < CLEAR_OF_SHIPS_M);
        let Some((water, levels)) = self.chart.water(at) else { return };
        if crowded || self.islands.standing.len() >= MOST || !self.open_for_chart(at, reach, CHART_CLEAR_OF_ISLANDS_M) {
            return;
        }
        let clock = self.clock;
        let Some(mut island) = self.islands.island(seed, at, (water.continent, water.holder, levels)) else { return };
        island.holders = Some(BTreeSet::from([player]));
        island.held_at = clock;
        self.islands.standing.push(island);
    }
}
