//! Ships that come into a sea fight under way: a player who comes within `ENGAGE_RANGE` of one, or a hostile ship at
//! sea. Each is brought in close (`naval::fight::CLOSE_IN_M`), toward the nearest ship of another flag still afloat in
//! it: a player toward its captains, a hostile ship toward the players' ships, so no fight begins minutes out of reach.

use super::{Fights, PLAYERS_FROM, SeaFight};
use crate::PlayerId;
use crate::clash::ship_at;
use crate::hostiles::Hostile;
use crate::sea::Coast;
use crate::sea_weather::CoastWaters;
use naval::damage::State;
use naval::fight::PLAYER;
use naval::shots::ShipId;
use sailing::HullKind;
use sailing::ship::{FULL_SAIL, Ship};

impl SeaFight {
    /// Brings ship `id` in toward the nearest ship still afloat in the fight under another flag than its own: a struck
    /// one's fight is done.
    pub(super) fn close_in(&mut self, id: ShipId, coasts: &[Coast], time: f64) {
        let Some(coming) = self.fight.vessel(id) else { return };
        let (from, flag) = ([coming.ship.x, coming.ship.y], coming.flag());
        let foes = self
            .fight
            .ships
            .iter()
            .filter(|(other, vessel)| **other != id && vessel.in_fight() && vessel.flag() != flag)
            .filter(|(_, vessel)| vessel.damage.state == State::Afloat);
        let apart = |at: [f64; 2]| libm::hypot(at[0] - from[0], at[1] - from[1]);
        let nearest = foes
            .map(|(_, vessel)| [vessel.ship.x, vessel.ship.y])
            .min_by(|one, other| apart(*one).total_cmp(&apart(*other)));
        let Some(to) = nearest else { return };
        let waters = CoastWaters { coasts, swell: &self.swell };
        self.fight.bring_in(id, to, &waters, time);
    }
}

impl Fights {
    /// The first fight a player's ship (`own`) comes within `ENGAGE_RANGE` of; whether they joined one, their ship hove
    /// to.
    pub(crate) fn join(&mut self, own: (PlayerId, Ship, [f64; 3], HullKind), coasts: &[Coast], time: f64) -> bool {
        let Some(fought) = self.list.iter_mut().find(|fought| fought.near([own.1.x, own.1.y])) else { return false };
        fought.put_in(own, coasts, time);
        true
    }

    /// The first fight a hostile ship at sea comes within `ENGAGE_RANGE` of; whether the ship joined it, on its own
    /// side, under sail, its temper and its chances drawn from its seed.
    pub(crate) fn join_hostile(&mut self, hostile: &Hostile, coasts: &[Coast], time: f64) -> bool {
        let Some(fought) = self.list.iter_mut().find(|fought| fought.near([hostile.x, hostile.y])) else {
            return false;
        };
        let captains = fought.fight.ships.keys().copied().filter(|id| *id < PLAYERS_FROM);
        let id = captains.max().unwrap_or(PLAYER) + 1;
        let ship = ship_at(hostile.x, hostile.y, hostile.heading, FULL_SAIL);
        let waters = CoastWaters { coasts, swell: &fought.swell };
        fought.fight.enlist(id, ship, hostile.commission, hostile.seed, &waters, time);
        fought.fight.raise(id, hostile.strength());
        fought.close_in(id, coasts, time);
        fought.hostiles.insert(id, *hostile);
        true
    }
}
