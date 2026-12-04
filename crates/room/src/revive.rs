//! Destiny's revive. A player fallen in a fight lies where they fell until an ally revives them, holding Use beside
//! them for REVIVE_TICKS, or until they respawn by their own ask once they have lain RESPAWN ticks: revived, they stand
//! where they lay; respawned, where `stand_again` puts them (`respawns.rs`), whole either way, the foes leaving them be
//! for GRACE. A darkness zone (an Elite Dungeon's Court while its Boss stands, at Elite or Abyss; an Abyss run with no
//! revive left) takes no ask to respawn: only an ally stands the fallen up there, and a company all down in the Court
//! falls back to its checkpoint as the Court starts over. In an Abyss run every stand, revived or respawned, takes one
//! of the company's revives (`abyss.rs`). A room with no section (the Test Ground, the prologue's wreck), whose page
//! never asks, stands its fallen again as soon as they may, and a Breach as its rules say (`breach/fallen.rs`).

use crate::dungeon_ground::platforms::platform_tick;
use crate::players::GRACE;
use crate::{EventKind, Input, PlayerId, Room};
use combat::Fighter;
use combat::fighter::{Action, FighterId, player};
use combat::tuning::{FOE_GONE, RESPAWN};
use movement::{Body, Terrain};
use reach::Standing;
use std::collections::BTreeMap;

/// How long an ally holds Use beside a fallen player to revive them: 2 s, as long as a node's gather is held.
pub const REVIVE_TICKS: u32 = 120;
/// How near a fallen player's body an ally stands to revive them, metres across, and at most this far above or below.
pub const REVIVE_REACH_M: f64 = 2.5;
pub const REVIVE_RISE_M: f64 = 2.0;

/// What a room keeps of its players standing again: each fallen player an ally is reviving, with the ally and the
/// ticks they have held; in a patrol zone or a world boss's node the points near where a player fell that they may
/// stand again at (`respawns.rs`); and an activity's checkpoints (`checkpoints.rs`), held in a run's room.
#[derive(Debug, Default)]
pub(crate) struct Respawning {
    pub revivals: BTreeMap<PlayerId, (PlayerId, u32)>,
    pub near: Vec<[f64; 2]>,
    pub checkpoints: Vec<crate::checkpoints::Checkpoint>,
    /// The great spaces' landings, by cell, a living player has stood on: each a checkpoint won for good.
    pub landed: std::collections::BTreeSet<usize>,
    /// Whether a fallen group holds the ground its fall won: a run's room's, kept to one company.
    pub holds_ground: bool,
}

/// A fallen player being revived, as a snapshot carries it: who, by whom, and how much of the hold is done, per mille.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Reviving {
    pub fallen: PlayerId,
    pub reviver: PlayerId,
    pub progress: u16,
}

impl Room {
    /// Each tick, after the fight is judged: an Abyss run whose players are all down starts over (`abyss.rs`), and a
    /// company all down in a darkness zone falls back to its checkpoint; else each revive under way is held on, each
    /// fallen player who asked (and may) respawns, and a foe dead long enough is gone.
    pub(crate) fn raise_the_dead(&mut self) {
        if self.wiped() {
            self.start_over();
            return;
        }
        if self.fallen_in_darkness() {
            self.fall_back();
            return;
        }
        self.keep_revivals();
        let unasked = self.section.is_none();
        let fallen: Vec<(PlayerId, Body)> = self
            .players
            .iter()
            .filter(|(_, found)| matches!(found.fighter.action, Action::Dead { elapsed } if elapsed >= RESPAWN))
            // One the section killed too stands again only by its own respawn, which ends that death as well.
            .filter(|(_, found)| !matches!(found.standing, Standing::Dead { .. }))
            .filter(|(_, found)| unasked || found.respawn_asked)
            .filter(|(id, _)| !self.breach_holds(**id))
            .map(|(id, found)| (*id, found.fighter.body))
            .chain(self.breach_stands_now())
            .collect();
        for found in self.players.values_mut() {
            found.respawn_asked = false;
        }
        for (id, lain) in fallen {
            self.respawn(id, lain);
        }
        let gone: Vec<FighterId> = self
            .foes
            .iter()
            .filter(|(_, foe)| matches!(foe.fighter.action, Action::Dead { elapsed } if elapsed >= FOE_GONE))
            .map(|(id, _)| *id)
            .collect();
        for id in gone {
            self.foes.remove(&id);
            self.quests.spoilless.remove(&id);
            self.board.forget(id);
            self.quiet.remove(&id);
            self.names.remove(&id);
        }
    }

    /// Whether the darkness holds a player where they are now (`dark_at`): none for one not in the room.
    #[must_use]
    pub fn darkness_for(&self, player: PlayerId) -> bool {
        self.players
            .get(&player)
            .is_some_and(|found| self.dark_at([found.fighter.body.x, found.fighter.body.y, found.fighter.body.z]))
    }

    /// Whether a body at (x, y, z) lies in a darkness zone: anywhere in an Abyss run with no revive left, or on a cell
    /// of an Elite Dungeon's Court while it is dark (`court_dark`), so one come back down at the way in may still
    /// respawn.
    fn dark_at(&self, at: [f64; 3]) -> bool {
        // So is inside a boss's ring while it stands (`boss_ring.rs`).
        if self.floor.fence().is_some_and(|ring| ring.holds(at[0], at[1])) {
            return true;
        }
        let in_court = self.encounters.as_ref().is_some_and(|encounters| {
            encounters.plan.cell_at(at).is_some_and(|cell| encounters.court_cells.contains(&cell))
        });
        self.revives() == Some(0) || (in_court && self.court_dark())
    }

    /// Whether an Elite Dungeon's Court is a darkness zone: while its Boss stands, at Elite or Abyss; at Normal its
    /// fallen respawn by their own ask, as anywhere.
    fn court_dark(&self) -> bool {
        self.difficulty != gear::Difficulty::Normal && self.boss().is_some()
    }

    /// Whether every player the room judges (those it keeps, where it keeps anyone) is down while the Court is dark,
    /// the last of them for RESPAWN, so the company sees itself fall before it falls back; one the section
    /// killed counts once it may respawn.
    fn fallen_in_darkness(&self) -> bool {
        let keeps = self.players.values().any(|found| found.owner.is_some());
        let mut judged = self.players.values().filter(|found| !keeps || found.owner.is_some());
        let lain = |found: &crate::players::Player| {
            matches!(found.fighter.action, Action::Dead { elapsed } if elapsed >= RESPAWN)
                || found.standing.may_respawn()
        };
        self.court_dark() && !self.players.is_empty() && judged.all(lain)
    }

    /// A company fallen together while the Court's Boss stands: each player is told, shots, blows waiting and spells
    /// are dropped, every player stands whole at the checkpoint, and then the Court starts over (`court_start_over`),
    /// so a Court won only once reached is still the one they stand at.
    fn fall_back(&mut self) {
        let players: Vec<PlayerId> = self.players.keys().copied().collect();
        for &id in &players {
            self.tell(EventKind::FellBack, None, id, id, 0.0);
        }
        self.shots.clear();
        self.pending.clear();
        self.spells.list.clear();
        self.respawning.revivals.clear();
        for id in players {
            let Some(lain) = self.players.get(&id).map(|found| found.fighter.body) else { continue };
            let body = self.stand_again(id, lain.x, lain.y);
            self.stand_up(id, body, None);
        }
        self.court_start_over();
    }

    /// Each ally holding Use to revive holds on over the fallen player they were reviving while they stay in reach,
    /// else takes up the nearest within reach no one else revives; one let go of starts again from nothing. A hold
    /// done stands the fallen player where they lay. In an Abyss run with no revive left no hold is taken up, nor in a
    /// Breach on one its rules keep down (`breach/fallen.rs`), whose revives a hold done spends.
    fn keep_revivals(&mut self) {
        let at = |body: Body| [body.x, body.y, body.z];
        let revivers: Vec<(PlayerId, [f64; 3])> = self
            .players
            .iter()
            .filter(|(_, found)| found.reviving && found.living() && !found.mounted)
            .map(|(id, found)| (*id, at(found.fighter.body)))
            .collect();
        let fallen: Vec<(PlayerId, [f64; 3])> = self
            .players
            .iter()
            .filter(|(_, found)| found.fighter.dead() && !matches!(found.standing, Standing::Dead { .. }))
            .map(|(id, found)| (*id, at(found.fighter.body)))
            .collect();
        let held = std::mem::take(&mut self.respawning.revivals);
        if self.revives() == Some(0) {
            return;
        }
        let reached = |reviver: PlayerId, from: [f64; 3], (lying, place): (PlayerId, [f64; 3])| {
            libm::hypot(place[0] - from[0], place[1] - from[1]) <= REVIVE_REACH_M
                && (place[2] - from[2]).abs() <= REVIVE_RISE_M
                && self.breach_lets_revive(reviver, lying)
                && !self.ring_parts([place[0], place[1]], [from[0], from[1]])
        };
        // Holds under way first, each its ally's while they stay in reach, so no newcomer takes one over.
        let mut revivals: BTreeMap<PlayerId, (PlayerId, u32)> = BTreeMap::new();
        for &(reviver, from) in &revivers {
            let kept = held.iter().find(|(_, (by, _))| *by == reviver).map(|(lying, (_, ticks))| (*lying, *ticks));
            let kept = kept.filter(|(lying, _)| {
                fallen.iter().any(|&(id, place)| id == *lying && reached(reviver, from, (id, place)))
            });
            if let Some((lying, ticks)) = kept {
                revivals.insert(lying, (reviver, ticks + 1));
            }
        }
        for &(reviver, from) in &revivers {
            if revivals.values().any(|(by, _)| *by == reviver) {
                continue;
            }
            let free = fallen
                .iter()
                .filter(|&&(id, place)| !revivals.contains_key(&id) && reached(reviver, from, (id, place)));
            let far = |place: [f64; 3]| libm::hypot(place[0] - from[0], place[1] - from[1]);
            if let Some((lying, _)) = free.min_by(|one, two| far(one.1).total_cmp(&far(two.1))) {
                revivals.insert(*lying, (reviver, 1));
            }
        }
        let done: Vec<(PlayerId, PlayerId)> =
            revivals.iter().filter(|(_, (_, ticks))| *ticks >= REVIVE_TICKS).map(|(id, (by, _))| (*id, *by)).collect();
        self.respawning.revivals = revivals;
        for (id, by) in done {
            // Asked again for each, so two finished on one tick spend no revive a Breach has not left.
            if !self.revive() || !self.breach_lets_revive(by, id) {
                continue;
            }
            self.spend_breach_revive(id);
            let Some(lain) = self.players.get(&id).map(|found| found.fighter.body) else { continue };
            // On the floor they lay on, a ledge's or a pad's over the ground among them.
            let floor = movement::blocks::ground_at(&self.blocks, &self.floor, lain.x, lain.y, lain.z);
            let body = Body { facing: lain.facing, z: floor, ..movement::standing(lain.x, lain.y) };
            self.stand_up(id, body, Some(by));
        }
    }

    /// A fallen player stands as `body` stands, whole with every healing charge and inside the section, a fall
    /// measured from where their feet stand now, the foes leaving them be for GRACE; every player is told, as revived
    /// by `by` or respawned.
    pub(crate) fn stand_up(&mut self, id: PlayerId, body: Body, by: Option<PlayerId>) {
        let graced = self.clock + GRACE;
        let Some(found) = self.players.get_mut(&id) else { return };
        let arms = found.fighter.arms;
        found.fighter = found.armed(player(body, arms));
        (found.standing, found.stood, found.graced, found.respawn_asked) = (Standing::Inside, body.z, graced, false);
        self.respawning.revivals.remove(&id);
        match by {
            Some(by) => self.tell(EventKind::Revived, None, by, id, 0.0),
            None => self.tell(EventKind::Respawned, None, id, id, 0.0),
        }
    }

    /// Each fallen player an ally is reviving now, as a snapshot carries them.
    #[must_use]
    pub fn reviving_seen(&self) -> Vec<Reviving> {
        let share = |ticks: u32| u16::try_from(u64::from(ticks.min(REVIVE_TICKS)) * 1000 / u64::from(REVIVE_TICKS));
        let seen = self.respawning.revivals.iter();
        seen.map(|(fallen, (reviver, ticks))| Reviving {
            fallen: *fallen,
            reviver: *reviver,
            progress: share(*ticks).unwrap_or(1000),
        })
        .collect()
    }

    /// A dead player's input: the body falls under its own weight (`lying_still`), the input taken without steering
    /// it, and one asking to respawn, once the section allows, stands it where a respawn stands a player.
    pub(crate) fn step_dead(&mut self, id: PlayerId, input: Input, seen: u64, view: &[(FighterId, Fighter)]) {
        let may_respawn = self.may_respawn(id);
        let Some(found) = self.players.get_mut(&id) else { return };
        found.chain = crate::chain::Chain::default();
        found.shown = input.shown;
        found.remember(seen);
        let (lying, dead) = (lying_still(&found.fighter), found.armed(found.fighter));
        found.fighter = platform_tick(id, &dead, &lying, view, (&self.blocks, &self.floor), found.riding.input()).0;
        if input.respawn && found.standing.may_respawn() && may_respawn {
            let lain = found.fighter.body;
            self.respawn(id, lain);
        }
    }

    /// A fallen player stands again by their own respawn, however they fell: not in a darkness, taking a run's
    /// revive where it counts them.
    fn respawn(&mut self, id: PlayerId, lain: Body) {
        if self.dark_at([lain.x, lain.y, lain.z]) || !self.revive() {
            return;
        }
        let body = self.stand_again(id, lain.x, lain.y);
        self.stand_up(id, body, None);
    }

    /// Whether the foes leave a fighter be: a player stood again, until their grace ends or they strike, and a deck's
    /// crewman who gave up.
    pub(crate) fn left_be(&self, id: FighterId) -> bool {
        self.graced(id) || self.gave_up(id)
    }

    /// Whether a player stood again is still in their grace, when no foe's blow or shot strikes them.
    pub(crate) fn graced(&self, id: FighterId) -> bool {
        self.players.get(&id).is_some_and(|found| found.graced > self.clock)
    }

    /// A player's blow or shot ends the grace they stood again with.
    pub(crate) fn struck(&mut self, id: FighterId, happening: Option<&combat::Happening>) {
        if matches!(happening, Some(combat::Happening::Swung(_) | combat::Happening::Loosed(_)))
            && let Some(found) = self.players.get_mut(&id)
        {
            found.graced = 0;
        }
    }
}

/// What a body the section killed is stepped by each tick: no push and its facing kept, letting go of any wall or lip
/// it held, so it falls under its own weight and lies where it lands, as a fight's dead do. The page steps its own
/// dead body by the same (`combat/fighting.ts`).
#[must_use]
pub(crate) fn lying_still(fighter: &combat::Fighter) -> combat::Intent {
    let holding = matches!(fighter.body.mode, movement::Mode::Hang | movement::Mode::Climb);
    let controls = movement::Controls { yaw: fighter.body.facing, let_go: holding, ..movement::Controls::default() };
    combat::Intent { controls, combat: combat::CombatInput::default() }
}

#[cfg(test)]
#[path = "revive_tests.rs"]
mod revive_tests;
