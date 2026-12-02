//! What the sea shows of its ships beside the players': the hostile and friendly ships at sea, the traffic taken off
//! its routes, the clashes among captains and the players' fights.

use super::Sea;
use crate::PlayerId;
use crate::battle::SeaFight;
use crate::clash::Clash;
use crate::friendlies::Friendly;
use crate::hostiles::Hostile;

impl Sea {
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
