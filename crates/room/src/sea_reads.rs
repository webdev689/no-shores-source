//! What the sea shows of itself: its ships, its hostile and friendly ships, its clashes and its fights, as the doors
//! and the held map read them, and the world time its clock started at.

use super::{Berth, Sea, Ship};
use crate::PlayerId;
use crate::battle::SeaFight;
use crate::clash::Clash;
use crate::friendlies::Friendly;
use crate::hostiles::Hostile;

impl Sea {
    /// Sets the world time the room's clock started at, seconds since the Unix epoch: its fights' weather is the
    /// world's then.
    pub fn set_world_start(&mut self, seconds: f64) {
        self.weather.world_start_s = seconds;
    }

    /// Every ship at sea, in the order of its player's number.
    pub fn ships(&self) -> impl Iterator<Item = (PlayerId, Ship)> + '_ {
        let at_sea =
            |(&player, berth): (&PlayerId, &Berth)| berth.sailing.as_ref().map(|sailing| (player, sailing.ship));
        self.berths.iter().filter_map(at_sea)
    }

    #[must_use]
    pub fn clock(&self) -> u64 {
        self.clock
    }

    /// The hostile ships at sea: each sailing, then each in a clash, where its fight has it. None in a player's fight.
    #[must_use]
    pub fn hostiles(&self) -> Vec<Hostile> {
        let clashing = self.clashes.iter().flat_map(Clash::ships);
        let (events, _) = self.event_ships();
        let strike = self.strike.at_sea();
        self.hostiles.sailing.iter().copied().chain(clashing).chain(strike).chain(events).collect()
    }

    /// Where every hostile ship lies, as the held map marks them: each `hostiles` gives, and each captain still in a
    /// player's fight, where its fight has it.
    #[must_use]
    pub fn hostiles_marked(&self) -> Vec<[f64; 2]> {
        self.hostiles().iter().map(|hostile| [hostile.x, hostile.y]).chain(self.fights.captains_at()).collect()
    }

    /// The friendly ships the room keeps at sea: each sailing on for its port, then each in a clash, where its fight
    /// has it. None in a player's fight.
    #[must_use]
    pub fn friendlies(&self) -> Vec<Friendly> {
        let clashing = self.clashes.iter().flat_map(Clash::friendlies);
        let (_, beset) = self.event_ships();
        self.friendlies.sailing.iter().copied().chain(clashing).chain(beset).collect()
    }

    /// Each traffic id the room has taken off its route, which the page draws no more.
    #[must_use]
    pub fn taken(&self) -> Vec<u64> {
        self.friendlies.taken().collect()
    }

    /// Each fight among captains alone at sea, in the order they began.
    #[must_use]
    pub fn clashes(&self) -> &[Clash] {
        &self.clashes
    }

    /// Each player in a fight with their fight, in the order the fights began and then of their number.
    pub fn fights(&self) -> impl Iterator<Item = (PlayerId, &SeaFight)> + '_ {
        self.fights.each()
    }
}
