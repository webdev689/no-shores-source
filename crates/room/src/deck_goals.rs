//! A boarded deck's goals, after Black Flag's: enough of its crew cut down, its colours cut at their mast, and its
//! captain fallen. Its captain waits below deck until all but `CREW_SPARED` of its crew have fallen, then comes up
//! from below at its companionway (`arrivals::Bringer::Below`). A boarder cuts its colours by holding E within
//! `CUT_REACH_M` of their mast for `CUT_TICKS`; being hurt, falling, stirring or letting go before its last
//! `GATHER_GRACE_TICKS` stops it. Every goal met, the crew left give up: they stand at rest, no foe fights them and
//! nothing touches them, and the deck is won.

use crate::asks::{GATHER_GRACE_TICKS, GATHER_STIR_M, OUT_OF_REACH};
use crate::{PlayerId, Room, Standing};
use ::foes::Rank;
use combat::fighter::FighterId;
use movement::blocks::ground_at;
use std::collections::{BTreeMap, BTreeSet};

/// How many of its crew are left standing as its captain comes up, to give up once every goal is met.
pub const CREW_SPARED: usize = 1;
/// How long its colours are cut, E held, ticks (three seconds), and how near their mast a body cuts them, metres.
pub const CUT_TICKS: u64 = 180;
pub const CUT_REACH_M: f64 = 2.0;

/// Where its captain is: below deck (its type, rank and level, and the doorstep of its companionway it comes up at), or
/// up on deck by its number.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Captain {
    Below { foe_type: u8, rank: Rank, level: u8, at: [f64; 2] },
    Up(FighterId),
}

/// A cut under way: the tick it began, where the body stood, its health last tick, and whether E was let go of.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Cutting {
    since: u64,
    at: [f64; 2],
    health: f64,
    let_go: bool,
}

/// A deck's goals: its crew stood on it and how many of them must fall, its captain (none for a crew with none),
/// where its colours' mast stands and whether they are cut, each cut under way, whether the crew left gave up, every
/// goal met, and the players who fell aboard.
#[derive(Clone, Debug, PartialEq)]
pub struct Goals {
    pub crew: Vec<FighterId>,
    pub needed: usize,
    pub captain: Option<Captain>,
    pub mast: [f64; 2],
    pub cut: bool,
    cutting: BTreeMap<PlayerId, Cutting>,
    pub gave_up: bool,
    pub fallen: BTreeSet<PlayerId>,
}

impl Goals {
    /// A deck's goals for its `crew` stood on it, its `captain` below, and its colours' `mast`.
    #[must_use]
    pub fn new(crew: Vec<FighterId>, captain: Option<Captain>, mast: [f64; 2]) -> Self {
        let needed = crew.len().saturating_sub(CREW_SPARED);
        Self {
            crew,
            needed,
            captain,
            mast,
            cut: false,
            cutting: BTreeMap::new(),
            gave_up: false,
            fallen: BTreeSet::new(),
        }
    }
}

/// Its captain as the sea tells its boarders: 0 below deck, 1 up and fighting, 2 fallen (or none to fight).
pub const CAPTAIN_BELOW: u8 = 0;
pub const CAPTAIN_UP: u8 = 1;
pub const CAPTAIN_FALLEN: u8 = 2;

impl Room {
    /// Its deck's goals; none in a room that is no deck.
    #[must_use]
    pub fn deck_goals(&self) -> Option<&Goals> {
        self.goals.as_ref()
    }

    /// How many of its deck's crew have fallen; none in a room with no deck.
    #[must_use]
    pub fn crew_fallen(&self) -> usize {
        let Some(goals) = &self.goals else { return 0 };
        goals.crew.iter().filter(|id| self.foes.get(id).is_none_or(|foe| foe.fighter.dead())).count()
    }

    /// Where its deck's captain is (`CAPTAIN_BELOW`, `CAPTAIN_UP` or `CAPTAIN_FALLEN`).
    #[must_use]
    pub fn captain_state(&self) -> u8 {
        match self.goals.as_ref().and_then(|goals| goals.captain) {
            Some(Captain::Below { .. }) => CAPTAIN_BELOW,
            Some(Captain::Up(id)) if self.foes.get(&id).is_some_and(|foe| !foe.fighter.dead()) => CAPTAIN_UP,
            _ => CAPTAIN_FALLEN,
        }
    }

    /// Whether every goal of its deck is met, as it stands now (a captain felled late in a tick counts that tick); in
    /// a room with no goals, whether every foe has fallen.
    #[must_use]
    pub fn goals_met(&self) -> bool {
        let Some(goals) = &self.goals else { return self.cleared() };
        goals.cut && self.crew_fallen() >= goals.needed && self.captain_state() == CAPTAIN_FALLEN
    }

    /// Whether a foe is one of its deck's crew who gave up, every goal met.
    pub(crate) fn gave_up(&self, id: FighterId) -> bool {
        self.goals.as_ref().is_some_and(|goals| goals.gave_up && goals.crew.contains(&id))
    }

    /// Whether nothing touches a foe: one still arriving (`arrivals.rs`), or a deck's crewman who gave up.
    pub(crate) fn untouched(&self, id: FighterId) -> bool {
        self.arriving(id) || self.gave_up(id)
    }

    /// Begins to cut its colours, E held: 0, or why not.
    pub(crate) fn cut_colours(&mut self, player: PlayerId) -> u8 {
        if let Some(refused) = self.cut_refused(player) {
            return refused;
        }
        let Some(fighter) = self.fighter(player).copied() else { return OUT_OF_REACH };
        let cutting =
            Cutting { since: self.clock, at: [fighter.body.x, fighter.body.y], health: fighter.health, let_go: false };
        if let Some(goals) = self.goals.as_mut() {
            goals.cutting.insert(player, cutting);
        }
        0
    }

    /// Why `player` may not cut its colours now: none on this deck, cut already, down, or out of reach of their mast.
    fn cut_refused(&self, player: PlayerId) -> Option<u8> {
        let Some(goals) = self.goals.as_ref().filter(|goals| !goals.cut) else { return Some(OUT_OF_REACH) };
        let (Some(fighter), Some(found)) = (self.fighter(player), self.players.get(&player)) else {
            return Some(OUT_OF_REACH);
        };
        let dead = fighter.dead() || matches!(found.standing, Standing::Dead { .. });
        let far = libm::hypot(fighter.body.x - goals.mast[0], fighter.body.y - goals.mast[1]) > CUT_REACH_M;
        (dead || far).then_some(OUT_OF_REACH)
    }

    /// E let go of: a cut under way ends, unless within its last `GATHER_GRACE_TICKS`.
    pub(crate) fn let_go_colours(&mut self, player: PlayerId) {
        if let Some(cutting) = self.goals.as_mut().and_then(|goals| goals.cutting.get_mut(&player)) {
            cutting.let_go = true;
        }
    }

    /// Each tick on a deck: its captain comes up once enough of its crew have fallen, each cut under way is kept or
    /// ends, and once every goal is met the crew left give up.
    pub(crate) fn keep_deck_goals(&mut self) {
        if self.goals.is_none() {
            return;
        }
        self.bring_up_captain();
        self.keep_cutting();
        let Some(goals) = &self.goals else { return };
        if self.goals_met() && !goals.gave_up {
            let standing: Vec<FighterId> = goals
                .crew
                .iter()
                .copied()
                .filter(|id| self.foes.get(id).is_some_and(|foe| !foe.fighter.dead()))
                .collect();
            // One that thinks no more steps no more: each stands at rest where it gave up, on the planks under it.
            for id in &standing {
                let Some(foe) = self.foes.get_mut(id) else { continue };
                let body = &mut foe.fighter.body;
                body.z = ground_at(&self.blocks, &self.floor, body.x, body.y, body.z);
                (body.vx, body.vy, body.vz, body.mode) = (0.0, 0.0, 0.0, movement::Mode::Ground);
                foe.fighter.action = combat::Action::Idle;
            }
            self.inert.extend(standing);
            if let Some(goals) = self.goals.as_mut() {
                goals.gave_up = true;
            }
        }
    }

    /// Its captain up from below at its companionway, facing its bow, once all but `CREW_SPARED` of its crew have
    /// fallen.
    fn bring_up_captain(&mut self) {
        let Some(goals) = &self.goals else { return };
        let Some(Captain::Below { foe_type, rank, level, at }) = goals.captain else { return };
        if self.crew_fallen() < goals.needed {
            return;
        }
        let Some(found) = ::foes::foe_type(foe_type) else { return };
        let spot = [at[0], at[1], 0.0];
        let spot = self.nav.nearest_point(spot).unwrap_or(spot);
        let id = self.stand_foe(found, rank, spot, 0.0, None);
        self.gird(id, level, None);
        self.coming_up(id);
        if let Some(goals) = self.goals.as_mut() {
            goals.captain = Some(Captain::Up(id));
        }
    }

    /// Keeps each cut under way for a tick, as `keep_opening` keeps a find's: one held its time cuts its colours.
    fn keep_cutting(&mut self) {
        let Some(goals) = &self.goals else { return };
        let under_way: Vec<(PlayerId, Cutting)> = goals.cutting.iter().map(|(&id, &cutting)| (id, cutting)).collect();
        for (player, cutting) in under_way {
            let Some(fighter) = self.fighter(player).copied() else {
                if let Some(goals) = self.goals.as_mut() {
                    goals.cutting.remove(&player);
                }
                continue;
            };
            let stirred = libm::hypot(fighter.body.x - cutting.at[0], fighter.body.y - cutting.at[1]);
            let broken = self.cut_refused(player).is_some() || fighter.health < cutting.health;
            let left = (cutting.since + CUT_TICKS).saturating_sub(self.clock);
            let ended = cutting.let_go || stirred > GATHER_STIR_M;
            let done = !broken && (left == 0 || (ended && left <= GATHER_GRACE_TICKS));
            let Some(goals) = self.goals.as_mut() else { return };
            if done {
                goals.cut = true;
                goals.cutting.clear();
                return;
            }
            if broken || ended {
                goals.cutting.remove(&player);
            } else {
                goals.cutting.insert(player, Cutting { health: fighter.health, ..cutting });
            }
        }
    }
}

#[cfg(test)]
impl Room {
    /// Takes its deck for a test: every foe but the boarders' hands felled, its captain brought up and felled, and its
    /// colours cut; its next tick meets its goals.
    pub(crate) fn take_deck(&mut self) {
        let fell = |room: &mut Room| {
            let hands = &room.ashore.hands;
            for (_, foe) in room.foes.iter_mut().filter(|(id, _)| !hands.contains_key(id)) {
                foe.fighter.action = combat::Action::Dead { elapsed: 0 };
            }
        };
        fell(self);
        self.bring_up_captain();
        fell(self);
        if let Some(goals) = self.goals.as_mut() {
            goals.cut = true;
        }
    }
}

#[cfg(test)]
#[path = "deck_goals_tests.rs"]
mod tests;
