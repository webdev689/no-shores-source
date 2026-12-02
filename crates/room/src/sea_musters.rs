//! Ships the sea stands itself, apart from those that roll for players (`hostiles`): the sea strike's flagship and its
//! escorts, and a public event's Tithe ships. Each stands or sails where its strike or event has it, seen from
//! `MUSTER_SIGHT_M`; a player who comes within `ENGAGE_RANGE` of one begins a fight with it, its fellows near it
//! joining on its side. In a fight it is followed where the fight has it; sunk, or struck and gone down, it is gone;
//! left afloat by a fight its players all left, it is back at sea where the fight left it.

use super::{Sea, heave_to};
use crate::PlayerId;
use crate::battle::{PLAYERS_FROM, Sank};
use crate::clash::ship_at;
use crate::hostiles::Hostile;
use crate::sea_weather::CoastWaters;
use naval::damage::State;
use naval::fight::PLAYER;
use sailing::ship::FULL_SAIL;

/// How far off a mustered ship is seen and kept at sea for a player, metres: farther than a rolled ship, as a fleet
/// of the Tithe's stands out on the water.
pub const MUSTER_SIGHT_M: f64 = 4_000.0;

/// Where a mustered ship is: at sea, in a fight, or gone (sunk, or struck and gone down).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Stand {
    AtSea,
    Fighting,
    Gone,
}

/// A ship the sea stands itself: the ship as it sails at sea, where it is, the share of its hull it keeps, and whether
/// it struck its colours.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Mustered {
    pub hostile: Hostile,
    pub stand: Stand,
    pub hull: f64,
    pub struck: bool,
}

impl Mustered {
    /// A ship at sea, whole, seen from `MUSTER_SIGHT_M`.
    #[must_use]
    pub fn at_sea(hostile: Hostile) -> Self {
        Mustered {
            hostile: Hostile { sight_m: MUSTER_SIGHT_M, ..hostile },
            stand: Stand::AtSea,
            hull: 1.0,
            struck: false,
        }
    }

    /// Whether it is still in the fight: neither gone nor struck.
    #[must_use]
    pub fn fights_on(&self) -> bool {
        self.stand != Stand::Gone && !self.struck
    }
}

/// A captain's ship in `fight` brought down to `share` of its hull, as a fight it left afloat had it.
fn worn(fight: &mut naval::fight::Fight, number: naval::shots::ShipId, share: f64) {
    if let Some(vessel) = fight.ships.get_mut(&number) {
        vessel.damage.hull = (vessel.damage.max_hull * share.clamp(0.0, 1.0)).max(1.0);
    }
}

impl Sea {
    /// The fight holding the ship numbered `id` at sea, by its place in the fights.
    pub(super) fn fight_of(&self, id: u32) -> Option<usize> {
        self.fights.list.iter().position(|fought| fought.hostiles.values().any(|hostile| hostile.id == id))
    }

    /// Begins `player`'s fight with `lead` where it lies, each of `also` joining it on its side, each with the hull it
    /// kept from a fight before; whether it began.
    pub(super) fn bring_in(&mut self, player: PlayerId, lead: &Mustered, also: &[Mustered], time: f64) -> bool {
        let Some(own) = heave_to((&mut self.berths, &mut self.aboard, &mut self.harbour), player) else {
            return false;
        };
        let weather = self.weather.at([own.1.x, own.1.y], time);
        self.fights.begin_met(own, &lead.hostile, (weather, &self.coasts), time);
        let index = self.fights.list.len() - 1;
        if let Some(fought) = self.fights.list.get_mut(index) {
            worn(&mut fought.fight, naval::fight::CAPTAIN, lead.hull);
        }
        for mustered in also {
            self.enlist(index, mustered, time);
        }
        true
    }

    /// A ship of the sea's own put into the fight numbered `index` on the Tithe's side, where it lies and under sail,
    /// its level raising it as a rolled ship's does, with the hull it kept from a fight before.
    pub(super) fn enlist(&mut self, index: usize, mustered: &Mustered, time: f64) {
        let Some(fought) = self.fights.list.get_mut(index) else { return };
        let hostile = mustered.hostile;
        let captains = fought.fight.ships.keys().copied().filter(|id| *id < PLAYERS_FROM);
        let id = captains.max().unwrap_or(PLAYER) + 1;
        let ship = ship_at(hostile.x, hostile.y, hostile.heading, FULL_SAIL);
        let waters = CoastWaters { coasts: &self.coasts, swell: &fought.swell };
        fought.fight.enlist(id, ship, hostile.commission, hostile.seed, &waters, time);
        fought.fight.raise(id, hostile.strength());
        worn(&mut fought.fight, id, mustered.hull);
        fought.hostiles.insert(id, hostile);
    }

    /// Follows each of `ships` in a fight: where the fight has it, its hull, whether it struck; gone once it sank
    /// (`sank`, this tick's); back at sea where it was last once no fight holds it and none is taking it down.
    pub(super) fn follow(&self, ships: &mut [Mustered], sank: &[Sank]) {
        for mustered in ships.iter_mut().filter(|mustered| mustered.stand == Stand::Fighting) {
            let id = mustered.hostile.id;
            if sank.iter().any(|gone| gone.hostile.id == id) {
                mustered.stand = Stand::Gone;
                continue;
            }
            let held = self.fights.list.iter().find_map(|fought| {
                let (number, _) = fought.hostiles.iter().find(|(_, hostile)| hostile.id == id)?;
                fought.fight.vessel(*number)
            });
            let Some(vessel) = held else {
                // A struck ship whose players all left goes down with the next tick's sinkings (`Fights::lost`).
                let going = self.fights.lost.iter().any(|gone| gone.hostile.id == id);
                mustered.stand = if going { Stand::Fighting } else { Stand::AtSea };
                continue;
            };
            let damage = &vessel.damage;
            mustered.hull = if damage.max_hull > 0.0 { (damage.hull / damage.max_hull).clamp(0.0, 1.0) } else { 0.0 };
            mustered.struck |= damage.state != State::Afloat;
            let ship = vessel.ship;
            mustered.hostile = Hostile { x: ship.x, y: ship.y, heading: ship.heading, ..mustered.hostile };
        }
    }

    /// The players at sea not fighting and out of home waters within `ENGAGE_RANGE` of `at`, nearest first.
    pub(super) fn coming_on(&self, at: [f64; 2]) -> Vec<PlayerId> {
        let mut near: Vec<(f64, PlayerId)> = self
            .ships()
            .filter(|(player, ship)| !self.fights.fighting(*player) && !self.chart.home([ship.x, ship.y]))
            .map(|(player, ship)| (libm::hypot(ship.x - at[0], ship.y - at[1]), player))
            .filter(|(off, _)| *off <= naval::captain::ENGAGE_RANGE)
            .collect();
        near.sort_by(|one, other| one.0.total_cmp(&other.0));
        near.into_iter().map(|(_, player)| player).collect()
    }
}
