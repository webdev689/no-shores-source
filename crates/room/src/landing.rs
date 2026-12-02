//! A patrol zone's landing, where a player arrives: no foe starts a fight with a player standing in it until they
//! strike from it, and a fight brought into it goes on with the foes that brought it, no other joining, so it is
//! somewhere to arrive, not to hide. An officer ashore standing there is left be as its player is, and starts no fight
//! from it. A player the foes leave be is struck by no blow aimed at another. The guards stand beyond it
//! (`garrison.rs`, SPAWN_CLEAR).

use crate::passages::Passage;
use crate::{PlayerId, Room};
use combat::Happening;
use combat::fighter::{Fighter, FighterId};
use combat::sight::apart;
use std::collections::{BTreeMap, BTreeSet};

/// A patrol zone's landing reaches this far from a spawn, metres: past its boardwalk, lanterns, stores and signpost,
/// within about 12 m, and short of every guard, SPAWN_CLEAR off.
const LANDING_M: f64 = 15.0;

/// The longest the foes leave be a body the passages stood on an arrival before its page plays a frame there, ticks:
/// the page holds the way between places over the island meanwhile (`wayBetween.ts`), up to its 20 s wait and more.
const ARRIVING_MOST: u64 = 30 * 60;
/// How long they leave it be from its page's first input there: the way's coming down and walking in, 3 s, then a
/// grace as one stood again has.
pub(crate) const ARRIVAL_GRACE: u64 = 3 * 60 + crate::players::GRACE;
/// How far from where it was stood the arrival's grace reaches, metres: past the way's walk in (1.5 s at a walk, some
/// 6.6 m), short of every foe's post (14 m on), so a runner is never carried untouched across a zone by it.
const ARRIVAL_LEAVE_M: f64 = 9.0;

/// A player stood on an arrival and still in its grace: where they were stood, and the tick.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Arriving {
    pub at: [f64; 2],
    pub stood: u64,
}

impl Room {
    /// A player the passages stood on an arrival (a zone of their dive, or before its mouth come home): left be until
    /// their page's first input in the room and the arrival's grace after it, or that grace alone where their page
    /// plays here already, and only while they keep near where they were stood. A blow, shot or cast ends it
    /// (`struck`).
    pub(crate) fn grace_arrival(&mut self, player: FighterId) {
        let clock = self.clock;
        let Some(found) = self.players.get_mut(&player) else { return };
        let wait = if found.received == 0 { ARRIVING_MOST } else { ARRIVAL_GRACE };
        found.graced = found.graced.max(clock + wait);
        let at = [found.fighter.body.x, found.fighter.body.y];
        if let Some(arriving) = self.arriving_mut() {
            arriving.insert(player, Arriving { at, stood: clock });
        }
    }

    /// A player's input in the room, `first_input` their first: one stood on an arrival has seen it now, so its wait
    /// ends in the arrival's grace, and a Gauntlet's time runs from now where this is their account's first coming.
    pub(crate) fn arrival_seen(&mut self, player: PlayerId, first_input: bool) {
        let clock = self.clock;
        if !first_input {
            return;
        }
        let Some(stood) = self.arriving_mut().and_then(|arriving| arriving.get(&player)).map(|arrival| arrival.stood)
        else {
            return;
        };
        let owner = self.players.get_mut(&player).and_then(|found| {
            found.graced = found.graced.min(clock + ARRIVAL_GRACE);
            found.owner.clone()
        });
        let Some(zone) = self.zone_mut() else { return };
        if zone.arrived.get(&player) == Some(&stood) {
            zone.arrived.insert(player, clock);
        }
        if let Some(owner) = owner
            && zone.came.get(&owner) == Some(&stood)
        {
            zone.came.insert(owner, clock);
        }
    }

    /// The arrivals' graces of those who have gone from where they were stood end; those over are let go.
    fn leave_arrivals(&mut self) {
        let clock = self.clock;
        let arriving = match self.passage.as_mut() {
            Some(Passage::Zone(zone)) => &mut zone.arriving,
            Some(Passage::Mouths { arriving, .. }) => arriving,
            None => return,
        };
        let players = &mut self.players;
        arriving.retain(|player, arrival| {
            let Some(found) = players.get_mut(player) else { return false };
            let body = &found.fighter.body;
            let gone = apart([body.x, body.y], arrival.at) > ARRIVAL_LEAVE_M;
            if gone {
                found.graced = found.graced.min(clock);
            }
            !gone && (found.graced > clock || found.received == 0)
        });
    }

    /// Those the room stood on an arrival who are still in its grace, in a passage zone or a patrol zone's mouths.
    fn arriving_mut(&mut self) -> Option<&mut BTreeMap<PlayerId, Arriving>> {
        match self.passage.as_mut()? {
            Passage::Zone(zone) => Some(&mut zone.arriving),
            Passage::Mouths { arriving, .. } => Some(arriving),
        }
    }

    /// Whether the foes leave a fighter be: a player just stood again, until their grace ends or they strike, one
    /// landed (`landed`) whom no foe fights yet, and a deck's crewman who gave up. Only a foe standing that thinks
    /// fights: an event's inert growth or tithe-taker, or a fallen foe lying with its target kept, does not.
    pub(crate) fn left_be(&self, id: FighterId) -> bool {
        let graced = self.players.get(&id).is_some_and(|found| found.graced > self.clock);
        let landed = self.is_landed(id) && !self.foes.keys().any(|foe| self.fighting(*foe) == Some(id));
        graced || landed || self.gave_up(id)
    }

    /// Whom a foe fights: none for one fallen or inert.
    fn fighting(&self, foe: FighterId) -> Option<FighterId> {
        let found = self
            .foes
            .get(&foe)
            .filter(|found| !found.fighter.dead() && !self.inert.contains(&foe) && !self.arriving(foe))?;
        found.brain.fights()
    }

    /// Whether a fighter stands landed in a patrol zone: a player in its landing who has not struck from it, or an
    /// officer ashore standing there.
    fn is_landed(&self, id: FighterId) -> bool {
        match self.players.get(&id) {
            Some(found) => !self.landing_struck.contains(&id) && self.in_landing(&found.fighter.body),
            None => {
                self.companion(id).is_some() && self.foes.get(&id).is_some_and(|foe| self.in_landing(&foe.fighter.body))
            }
        }
    }

    /// Everyone landed, for each foe's own view of them (`seen_by`); none outside a patrol zone.
    pub(crate) fn in_landings(&self) -> BTreeSet<FighterId> {
        let ids = self.players.keys().chain(self.foes.keys());
        ids.copied().filter(|id| self.place == Some(gear::gate::Place::Patrol) && self.is_landed(*id)).collect()
    }

    /// The fighters among `noticed` that `foe` notices: a foe of the factions sees one landed only if it already
    /// fights them, so no other joins a fight brought in; an officer landed sees only the foes that brought a fight in.
    pub(crate) fn seen_by(
        &self,
        foe: FighterId,
        noticed: &[(FighterId, Fighter)],
        landed: &BTreeSet<FighterId>,
    ) -> Vec<(FighterId, Fighter)> {
        let fights = self.fighting(foe);
        let officer = self.companion(foe).is_some();
        let seen = |id: &FighterId| {
            if !officer {
                return !landed.contains(id) || fights == Some(*id);
            }
            let factions = self.foes.contains_key(id) && self.companion(*id).is_none();
            !landed.contains(&foe)
                || !factions
                || fights == Some(*id)
                || self.fighting(*id).is_some_and(|on| landed.contains(&on))
        };
        noticed.iter().filter(|(id, _)| seen(id)).copied().collect()
    }

    /// Whether a blow of `striker`'s, a foe's, passes the player `defender` by: one the foes leave be, or landed and
    /// not fought by it, is struck by no blow aimed at another.
    pub(crate) fn spares(&self, striker: FighterId, defender: FighterId) -> bool {
        let graced = self.players.get(&defender).is_some_and(|found| found.graced > self.clock);
        let landed = self.players.contains_key(&defender) && self.is_landed(defender);
        graced || (landed && self.fighting(striker) != Some(defender))
    }

    /// A player's blow or shot ends the grace they stood again with, and the landing's leave until they have left it
    /// or stood again.
    pub(crate) fn struck(&mut self, id: FighterId, happening: Option<&Happening>) {
        if matches!(happening, Some(Happening::Swung(_) | Happening::Loosed(_)))
            && let Some(found) = self.players.get_mut(&id)
        {
            found.graced = 0;
            self.landing_struck.insert(id);
        }
    }

    /// A player out of the landing, or gone, has the landing's leave again once they come back to it, and one stood
    /// again, in their grace, has it at once: standing again at the landing they struck from does not leave it. One
    /// gone from an arrival they were stood on has its grace no more.
    pub(crate) fn leave_landings(&mut self) {
        self.leave_arrivals();
        let (players, clock) = (&self.players, self.clock);
        let landed = |id: &FighterId| {
            players.get(id).is_some_and(|found| found.graced <= clock && self.in_landing(&found.fighter.body))
        };
        let kept: std::collections::BTreeSet<FighterId> = self.landing_struck.iter().copied().filter(landed).collect();
        self.landing_struck = kept;
    }

    /// Whether a body stands in a patrol zone's landing: within LANDING_M of one of its spawns.
    fn in_landing(&self, body: &movement::Body) -> bool {
        self.place == Some(gear::gate::Place::Patrol)
            && self
                .section
                .as_ref()
                .is_some_and(|section| section.spawns.iter().any(|&spawn| apart([body.x, body.y], spawn) < LANDING_M))
    }
}
