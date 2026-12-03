//! Statuses in the room: the one way every source gives a fighter one (a spell, a weapon's perk, the Test Ground), how
//! long each lasts on whom, Linked's heal each second, and what statuses make of a blow's damage as it is settled. A
//! fighter keeps its own and runs them down as it steps (combat's `status`), so a browser predicting its player runs
//! them down alike; the snapshot carries them to every browser.

use crate::judging::How;
use crate::{EventKind, PlayerId, Room};
use combat::fighter::FighterId;
use combat::status::{LINKED_HEAL, charge_ticks, crits, times};
use combat::{Blow, Fighter, Status, Verdict, give};

/// Linked heals once a second of the room's clock.
const HEAL_EVERY: u64 = 60;

impl Room {
    /// Gives `fighter` a status from `from` (none for the room itself) for `ticks`, or for its own time with none
    /// (`lasts`). Every source gives a status through this. Answers whether it took: a Charge does not on a fighter
    /// already Charged or still immune, and the dead take nothing.
    pub fn give(&mut self, fighter: FighterId, status: Status, ticks: Option<u32>, from: Option<FighterId>) -> bool {
        let ticks = ticks.unwrap_or_else(|| self.lasts(fighter, status));
        let held = self.fighter(fighter).map_or(0, |now| now.statuses.left(status));
        let Some(next) = self.fighter(fighter).and_then(|now| give(now, status, ticks, from)) else { return false };
        self.set_fighter(fighter, next);
        // A Sunwell keeps its share as it gives Linked; any other giver's Linked heals as written, once it outlasts the
        // one held, which a status given again keeps when it is the longer.
        if status == Status::Linked && ticks >= held {
            self.spells.linked.remove(&fighter);
        }
        // Overload: a foe the player Charges is Exposed too, as long as the Art that holds it lasts at its level; a
        // room without Arts gives no fragment (`core`).
        let by = from.filter(|from| self.core(*from, "overload").is_some()).and_then(|from| self.players.get(&from));
        let overload = by.map(|by| by.character.art_shares(by.character.art().id).1);
        if status == Status::Charge
            && let Some(lasting) = overload
        {
            let lasts = combat::ticks(f64::from(Status::Expose.ticks()) / 60.0 * lasting);
            self.give(fighter, Status::Expose, Some(lasts), from);
        }
        true
    }

    /// How long a status lasts on a fighter unless its giver says: a Charge by a foe's rank, a player's as a Minor's;
    /// any other its own time.
    #[must_use]
    pub fn lasts(&self, fighter: FighterId, status: Status) -> u32 {
        match (status, self.foes.get(&fighter)) {
            (Status::Charge, Some(foe)) => charge_ticks(foe.brain.rank as u8),
            _ => status.ticks(),
        }
    }

    /// Each second of the room's clock, every living Linked fighter heals: by the share of the Sunwell that Linked it,
    /// kept from its cast, or as written for a Linked no Sunwell gave (the Test Ground's grant). A share is let go once
    /// its fighter is no longer Linked.
    pub(crate) fn heal_linked(&mut self) {
        if !self.clock.is_multiple_of(HEAL_EVERY) {
            return;
        }
        let shares = std::mem::take(&mut self.spells.linked);
        // Exposure slows what returns to the players alone; a foe heals as it always has.
        let slowed = self.heal_times();
        let players = self.players.iter_mut().map(|(id, found)| (*id, &mut found.fighter, slowed));
        let foes = self.foes.iter_mut().map(|(id, foe)| (*id, &mut foe.fighter, 1.0));
        let mut told = Vec::new();
        for (id, fighter, times) in players.chain(foes).filter(|(_, fighter, _)| fighter.statuses.has(Status::Linked)) {
            let share = shares.get(&id).copied();
            if !fighter.dead() {
                let heal = LINKED_HEAL * share.unwrap_or(1.0) * times;
                let before = fighter.health;
                fighter.health = (fighter.health + heal).min(fighter.health_max);
                told.push((id, fighter.statuses.giver(Status::Linked).unwrap_or(id), fighter.health - before));
            }
            if let Some(share) = share {
                self.spells.linked.insert(id, share);
            }
        }
        // Each player it gives health to is told, as a spell's heal, so the page shows it.
        for (id, giver, given) in told {
            if given > 0.0 && self.players.contains_key(&id) {
                self.tell(EventKind::Healed, Some(How::Spell), giver, id, given);
            }
        }
    }

    /// A verdict's damage as statuses weigh it: a crit, its striker's Linked (as the striker stands now) and its
    /// defender's Expose; a player's crit on an Exposed foe 10% more with Cruelty; and a foe's hit on a caster held
    /// aloft by a Tempest halved, never a `scripted` harm (a boss's mechanic or harmful ground, `harm_share`).
    pub(crate) fn weighed(&self, blow: &Blow, defender: &Fighter, verdict: Verdict, scripted: bool) -> Verdict {
        let striker = self.fighter(blow.striker);
        let cruelty = self.core(blow.striker, "cruelty");
        let cruel = cruelty.filter(|_| defender.statuses.has(Status::Expose) && crits(blow, striker, defender));
        let aloft = if !scripted && combat::anima::aloft(defender) { combat::anima::TEMPEST_TAKEN } else { 1.0 };
        let times = times(blow, striker, defender) * cruel.map_or(1.0, |cruelty| cruelty.crit_times) * aloft;
        match verdict {
            Verdict::Hit { damage, grace } => Verdict::Hit { damage: damage * times, grace },
            Verdict::Blocked { damage, grace } => Verdict::Blocked { damage: damage * times, grace },
            Verdict::GuardBroken { damage } => Verdict::GuardBroken { damage: damage * times },
            other => other,
        }
    }

    /// The Test Ground's grant of a status from the player, on themselves or on every foe, for `ticks` or its own time;
    /// never Tempest's or the Shadow Lashes', which come only with their spell, as their Anima is cast.
    pub(crate) fn grant_status(&mut self, player: PlayerId, status: Status, on_foes: bool, ticks: Option<u32>) {
        if matches!(status, Status::Tempest | Status::Lashes) {
            return;
        }
        let foes = self.foes.iter().filter(|(_, foe)| !foe.fighter.side.is_players()).map(|(id, _)| *id);
        let whom: Vec<FighterId> = if on_foes { foes.collect() } else { vec![player] };
        for fighter in whom {
            self.give(fighter, status, ticks, Some(player));
        }
    }
}

#[cfg(test)]
#[path = "statuses_tests.rs"]
mod statuses_tests;
