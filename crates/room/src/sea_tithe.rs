//! The Grey Tithe's tenth. A Tithe ship of Minor or Major rank that comes for a player (`hostiles::come_for`) heaves
//! to at hailing range instead of meeting them, and their ship heaves to facing it: it demands a tenth of what they
//! carry (`gear::tithe`). They have 30 s. Paid, the tenth is taken in one step and the ship sails off, and no Tithe
//! ship hails that player again for ten minutes of the sea's clock, kept by their account across a rejoin. Refused, or
//! left unanswered, the fight begins as a met ship's does. Any course set while hailed is running: the ship gives
//! chase and fights if it closes to `ENGAGE_RANGE`, and gives up once the player is past its sight. A ship bound for
//! Overlook's home waters is never hailed: it gets no mercy. Elite and greater ships meet a player as any hostile does.

use super::{Sea, heave_to};
use crate::PlayerId;
use crate::chart::SeaChart;
use crate::hostiles::{Hold, Hostile};
use crate::sighting::Chart;
use combat::sight::apart;
use movement::TICK_SECONDS;
use std::collections::BTreeMap;
use std::f64::consts::{PI, TAU};

/// How far off a hailing ship lies, metres: well within its sight (`sighting::SIGHT_LEAST_M`), outside its guns'
/// reach (`ENGAGE_RANGE`, 750 m).
pub const HAIL_M: f64 = 1_200.0;
/// How long a player has to answer a hail, and how long after paying no Tithe ship hails them again, in the sea's
/// ticks.
pub const ANSWER_TICKS: u64 = (30.0 / TICK_SECONDS) as u64;
pub const PAID_TICKS: u64 = (600.0 / TICK_SECONDS) as u64;
/// How long after a hail begins a course is held back as one the page sent before it knew (`course_held`), ticks: two
/// seconds, past a round trip.
pub const RUN_GRACE_TICKS: u64 = (2.0 / TICK_SECONDS) as u64;

/// The sea's told lines of the tenth: a hail (the code, the tick, the hailing ship's number); the tenth paid (the code,
/// the tick, then each count taken as its group, its index and how many, `gear::tithe::Counted::wire`); the chase
/// given up (the code and the tick); and the chase begun (the code, the tick, the ship's number).
pub const HAILED: f64 = 34.0;
pub const PAID: f64 = 35.0;
pub const GAVE_UP: f64 = 36.0;
pub const CHASED: f64 = 37.0;

/// Why paying or refusing was refused: no Tithe ship hails the player, or the room holds no character of theirs.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct NotHailed;

/// A hail as its player is shown it: the hailing ship's number, each count it would take (its group, index and how
/// many) and the seconds left to answer.
#[derive(Clone, Debug, PartialEq)]
pub struct HailSeen {
    pub ship: u32,
    pub takes: Vec<(u8, u16, u32)>,
    pub left_s: f64,
}

/// Each player hailed, with the hailing ship's number and the tick their answer is due; each ship giving chase, with
/// the player it chases; and the tick each account last paid.
#[derive(Debug, Default)]
pub struct Tithe {
    hails: BTreeMap<PlayerId, (u32, u64)>,
    chases: BTreeMap<u32, PlayerId>,
    paid: BTreeMap<String, u64>,
}

impl Sea {
    /// Whether a player is hailed now.
    #[must_use]
    pub fn hailed(&self, player: PlayerId) -> bool {
        self.tithe.hails.contains_key(&player)
    }

    /// A player's hail as they are shown it, if they are hailed.
    #[must_use]
    pub fn hail_seen(&self, player: PlayerId) -> Option<HailSeen> {
        let &(ship, due) = self.tithe.hails.get(&player)?;
        let takes = self.harbour.characters.get(&player).map(gear::Character::tenth).unwrap_or_default();
        let takes = takes.into_iter().map(|(what, count)| (what.wire().0, what.wire().1, count)).collect();
        Some(HailSeen { ship, takes, left_s: due.saturating_sub(self.clock) as f64 * TICK_SECONDS })
    }

    /// The hailed player pays the tenth: it is taken from their character in one step and told, their gear saved and
    /// sent, and the hailing ship sails off. Refused for a player not hailed or whose character the room does not
    /// hold.
    pub fn pay_tenth(&mut self, player: PlayerId) -> Result<(), NotHailed> {
        let &(ship, _) = self.tithe.hails.get(&player).ok_or(NotHailed)?;
        let character = self.harbour.characters.get_mut(&player).ok_or(NotHailed)?;
        let taken = character.pay_tenth();
        self.tithe.hails.remove(&player);
        let mut told = vec![PAID, self.clock as f64];
        for (what, count) in taken {
            let (group, index) = what.wire();
            told.extend([f64::from(group), f64::from(index), f64::from(count)]);
        }
        self.harbour.told.push((player, told));
        self.harbour.changed.insert(player);
        if let Some(account) = self.harbour.accounts.get(&player) {
            self.tithe.paid.insert(account.clone(), self.clock);
        }
        self.sail_off(ship, player);
        Ok(())
    }

    /// The hailed player refuses: the fight begins on the next tick, as when the count runs out.
    pub fn refuse_tenth(&mut self, player: PlayerId) -> Result<(), NotHailed> {
        let hail = self.tithe.hails.get_mut(&player).ok_or(NotHailed)?;
        hail.1 = self.clock;
        Ok(())
    }

    /// A course set while hailed: the player runs, and the hailing ship gives chase.
    pub(super) fn run_from_hail(&mut self, player: PlayerId) {
        let Some((ship, _)) = self.tithe.hails.remove(&player) else { return };
        self.hostiles.held.remove(&ship);
        if let Some(hostile) = self.hostiles.sailing.iter_mut().find(|hostile| hostile.id == ship) {
            (hostile.bold, hostile.quarry) = (true, Some(player));
            self.tithe.chases.insert(ship, player);
            self.harbour.told.push((player, vec![CHASED, self.clock as f64, f64::from(ship)]));
        }
    }

    /// One tick of the tenth, after the hostile ships sailed and met (`met`): a ship held hailing or sailing off meets
    /// no one, and one that hails meets no one who paid lately and sails off; one that hails and met a player hails
    /// them instead, unless it was giving chase; each chase that lost its player gives up, each hail whose count ran
    /// out becomes a fight in `met`, and each Tithe ship that came within hailing range of its quarry hails them.
    pub(super) fn tick_tithe(&mut self, met: &mut Vec<(PlayerId, Hostile)>) {
        let clock = self.clock;
        self.tithe.paid.retain(|_, at| clock < *at + PAID_TICKS);
        let paid = &self.tithe.paid;
        let accounts = &self.harbour.accounts;
        self.hostiles.let_be = (self.berths.keys())
            .filter(|player| accounts.get(player).is_some_and(|account| paid.contains_key(account)))
            .copied()
            .collect();
        let (spared, fought): (Vec<_>, Vec<_>) = std::mem::take(met).into_iter().partition(|(player, hostile)| {
            self.hostiles.held.contains_key(&hostile.id) || (hostile.hails() && self.hostiles.let_be.contains(player))
        });
        *met = fought;
        for (player, hostile) in spared {
            let held = self.hostiles.held.contains_key(&hostile.id);
            self.hostiles.sailing.push(hostile);
            if !held {
                self.sail_off(hostile.id, player);
            }
        }
        // By night, within its sight, or a wary one: a ship that hails and met a player hails them instead.
        let (hailing, fought): (Vec<_>, Vec<_>) = std::mem::take(met).into_iter().partition(|(player, hostile)| {
            hostile.hails() && !self.tithe.chases.contains_key(&hostile.id) && self.may_hail(*player)
        });
        *met = fought;
        for (player, hostile) in hailing {
            self.hostiles.sailing.push(hostile);
            self.hail(hostile.id, player);
        }
        self.keep_chases();
        let hails: Vec<(PlayerId, (u32, u64))> =
            self.tithe.hails.iter().map(|(player, hail)| (*player, *hail)).collect();
        for (player, (ship, due)) in hails {
            let at = self.hostiles.sailing.iter().position(|hostile| hostile.id == ship);
            // A hail ends unanswered where its ship is gone (met by another), its player is gone or fights.
            let Some(at) = at.filter(|_| self.berths.contains_key(&player) && !self.fights.fighting(player)) else {
                self.tithe.hails.remove(&player);
                self.hostiles.held.remove(&ship);
                continue;
            };
            if clock >= due && !met.iter().any(|(taken, _)| *taken == player) {
                self.tithe.hails.remove(&player);
                self.hostiles.held.remove(&ship);
                met.push((player, self.hostiles.sailing.remove(at)));
            }
        }
        self.hail_quarries(met);
    }

    /// Each Tithe ship that came within hailing range of its quarry hails them, where they may be hailed.
    fn hail_quarries(&mut self, met: &[(PlayerId, Hostile)]) {
        let quarries: Vec<(u32, PlayerId)> = (self.hostiles.sailing.iter())
            .filter(|hostile| hostile.hails() && !self.hostiles.held.contains_key(&hostile.id))
            .filter(|hostile| !self.tithe.chases.contains_key(&hostile.id))
            .filter_map(|hostile| Some((hostile.id, hostile.quarry?, [hostile.x, hostile.y])))
            .filter(|&(_, player, at)| self.ship_at(player).is_some_and(|ship| apart(at, ship) <= HAIL_M))
            .map(|(id, player, _)| (id, player))
            .collect();
        for (id, player) in quarries {
            if self.may_hail(player) && !met.iter().any(|(taken, _)| *taken == player) {
                self.hail(id, player);
            }
        }
    }

    /// Whether a course the player sets now is held back: one in the moment after a hail began, which the page sent
    /// before it knew of the hail and is never taken for running.
    pub(super) fn course_held(&self, player: PlayerId) -> bool {
        self.tithe.hails.get(&player).is_some_and(|&(_, due)| self.clock + ANSWER_TICKS < due + RUN_GRACE_TICKS)
    }

    /// Where a player's ship lies, if it is at sea.
    fn ship_at(&self, player: PlayerId) -> Option<[f64; 2]> {
        self.ships().find(|(each, _)| *each == player).map(|(_, ship)| [ship.x, ship.y])
    }

    /// Whether a player may be hailed now: at sea past home waters, not hailed, fighting or boarding, not bound for
    /// Overlook and not paid within ten minutes.
    fn may_hail(&self, player: PlayerId) -> bool {
        let paid = (self.harbour.accounts.get(&player)).is_some_and(|account| self.tithe.paid.contains_key(account));
        let busy = self.tithe.hails.contains_key(&player) || self.fights.fighting(player) || self.on_deck(player);
        self.ship_at(player).is_some_and(|at| !self.chart.home(at)) && !paid && !busy && !self.bound_home(player)
    }

    /// The sailing ship numbered `id` hails `player`: it comes to rest at hailing range on its bearing from them where
    /// the water there is open to it, else where it lies, broadside on, and their ship heaves to facing it.
    fn hail(&mut self, id: u32, player: PlayerId) {
        let Some([x, y]) = self.ship_at(player) else { return };
        let islands: Vec<&super::Coast> = self.islands.coasts().collect();
        let chart = SeaChart { coasts: &self.coasts, charted: &self.chart, islands: &islands };
        let Some(hailing) = self.hostiles.sailing.iter_mut().find(|hostile| hostile.id == id) else { return };
        let bearing = libm::atan2(hailing.x - x, -(hailing.y - y));
        let off = [x + libm::sin(bearing) * HAIL_M, y - libm::cos(bearing) * HAIL_M];
        if chart.open([hailing.x, hailing.y], off) {
            [hailing.x, hailing.y] = off;
        }
        (hailing.heading, hailing.quarry) = ((bearing + PI / 2.0).rem_euclid(TAU), Some(player));
        self.hostiles.held.insert(id, Hold::HoveTo);
        heave_to((&mut self.berths, &mut self.aboard, &mut self.harbour), player);
        if let Some(sailing) = self.berths.get_mut(&player).and_then(|berth| berth.sailing.as_mut()) {
            sailing.ship.heading = bearing.rem_euclid(TAU);
        }
        self.tithe.hails.insert(player, (id, self.clock + ANSWER_TICKS));
        self.harbour.told.push((player, vec![HAILED, self.clock as f64, f64::from(id)]));
    }

    /// Whether a player's voyage is set for Overlook: its course ends in home waters.
    fn bound_home(&self, player: PlayerId) -> bool {
        let sailing = self.berths.get(&player).and_then(|berth| berth.sailing.as_ref());
        sailing.and_then(|sailing| sailing.course.back()).is_some_and(|&end| self.chart.home(end))
    }

    /// Each ship giving chase: one gone (met, or out of the sea) ends its chase; one whose player is past its sight,
    /// or out of the sea, gives up, tells them so and sails off.
    fn keep_chases(&mut self) {
        let chases: Vec<(u32, PlayerId)> = self.tithe.chases.iter().map(|(ship, player)| (*ship, *player)).collect();
        for (ship, player) in chases {
            let Some(hostile) = self.hostiles.sailing.iter().find(|hostile| hostile.id == ship).copied() else {
                self.tithe.chases.remove(&ship);
                continue;
            };
            let at = self.ship_at(player);
            if at.is_some_and(|at| apart([hostile.x, hostile.y], at) <= hostile.sight_m) {
                continue;
            }
            self.tithe.chases.remove(&ship);
            if at.is_some() {
                self.harbour.told.push((player, vec![GAVE_UP, self.clock as f64]));
            }
            self.sail_off(ship, player);
        }
    }

    /// A Tithe ship turns away from `player` and sails off, coming for no one until it is gone.
    fn sail_off(&mut self, ship: u32, player: PlayerId) {
        let from = self.ship_at(player);
        let Some(hostile) = self.hostiles.sailing.iter_mut().find(|hostile| hostile.id == ship) else { return };
        if let Some([x, y]) = from {
            hostile.heading = libm::atan2(hostile.x - x, -(hostile.y - y)).rem_euclid(TAU);
        }
        hostile.quarry = None;
        self.hostiles.held.insert(ship, Hold::SailingOff);
    }
}

#[cfg(test)]
#[path = "sea_tithe_tests.rs"]
mod tests;
