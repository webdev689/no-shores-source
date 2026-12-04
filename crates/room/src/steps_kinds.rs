//! A tail's run, a tick at a time: its figure walking, noticing the player and raising its alarm; and what the player
//! is sent of their step, and where its mark stands.

use super::{ARRIVED, FIGURE_PACE, FIGURE_TURN, HELD, NOTICED, RETRY_TICKS, Step, StepSeen, WAITING, WALKING};
use super::{along_way, apart, way_length};
use crate::quests::foes_of;
use crate::{PlayerId, Room};
use combat::fighter::FighterId;
use core::f64::consts::{PI, TAU};
use gear::quests::{Goal, GoalDef, Lane, Place};
use movement::{TICK_SECONDS, Terrain};

/// How far round its figure an alarm stands, and the reach of the mesh it is baked round, metres.
const AMBUSH_OUT: f64 = 6.0;
const AMBUSH_REACH: f64 = 30.0;
/// The stream an alarm's draws come from.
const AMBUSH_STREAM: u64 = 0x616d_6275;

impl Room {
    /// A figure's tick: held while its alarm stands (or waits room to stand); walking back after it noticed the
    /// player, waiting at its way's start until `RETRY_TICKS` after; noticing a player nearer than `far` as it walks;
    /// with the player within `near`, walking and arriving at its way's end; else waiting. It turns to face its way at
    /// `FIGURE_TURN`, never at once, but turns about as it notices.
    pub(super) fn walk_figure(
        &mut self,
        player: PlayerId,
        goal: &'static GoalDef,
        (near, far): (f64, f64),
        at: [f64; 2],
    ) {
        let (clock, step) = (self.clock, FIGURE_PACE * TICK_SECONDS);
        // A tail with an alarm raises it once, as it first notices the player, and walks on after it.
        let alarmed = matches!(&goal.goal, Goal::Tail(tail) if !tail.alarm.is_empty());
        let (foes, floor) = (&self.foes, &self.floor);
        let Some(Step { figure, .. }) = self.quests.steps.get_mut(&player) else { return };
        let standing = |ids: &Vec<FighterId>| ids.iter().any(|id| foes.get(id).is_some_and(|foe| !foe.fighter.dead()));
        let (length, away, before) = (way_length(&figure.way), apart(at, [figure.at[0], figure.at[1]]), figure.state);
        let (mut noticed, mut ambush, mut arrived) = (false, false, false);
        if figure.ambush.as_ref().is_some_and(standing) || figure.state == ARRIVED {
            figure.state = if figure.state == ARRIVED { ARRIVED } else { HELD };
        } else if figure.state == NOTICED {
            figure.along = (figure.along - step).max(0.0);
            if figure.along <= 0.0 && figure.noticed.is_some_and(|tick| clock >= tick + RETRY_TICKS) {
                (figure.state, figure.noticed) = (WAITING, None);
            }
        } else if alarmed && figure.noticed.is_some() && figure.ambush.is_none() {
            // Its alarm raised, it waits until its foes stand, a tick at a time while there is no room or ground.
            (figure.state, ambush) = (WAITING, true);
        } else if figure.state == WALKING && away < far && !(alarmed && figure.noticed.is_some()) {
            if alarmed {
                (figure.state, figure.noticed, noticed, ambush) = (WAITING, Some(clock), true, true);
            } else {
                (figure.state, figure.noticed, noticed) = (NOTICED, Some(clock), true);
            }
        } else if away <= near {
            figure.along = (figure.along + step).min(length);
            arrived = figure.along >= length;
            figure.state = if arrived { ARRIVED } else { WALKING };
        } else {
            figure.state = WAITING;
        }
        let ([x, y], bearing) = along_way(&figure.way, figure.along);
        let aim = if figure.state == NOTICED { bearing + PI } else { bearing };
        // A quarry that notices the player, or walks again once back, turns about at once, never walking backwards.
        let about = (figure.state == NOTICED) != (before == NOTICED);
        let turn = if about { PI } else { FIGURE_TURN * TICK_SECONDS };
        let facing = libm::remainder(figure.facing + libm::remainder(aim - figure.facing, TAU).clamp(-turn, turn), TAU);
        let moved = [x, y] != [figure.at[0], figure.at[1]] || figure.state != before || facing != figure.facing;
        figure.at = [x, y, floor.height_at(x, y)];
        figure.facing = facing;
        let standing_at = figure.at;
        if noticed {
            self.failed(player);
        }
        if ambush {
            self.stand_ambush(player, goal, standing_at);
        }
        if arrived {
            self.stepped(player, goal);
        }
        if let Some(found) = self.players.get_mut(&player).filter(|_| moved) {
            found.gear_changed = true;
        }
    }

    /// The alarm a tail raises, standing round its figure on a mesh baked there, coming at the player, and holding
    /// the figure; it waits a tick while the room has no room for it or a mesh was baked this tick.
    fn stand_ambush(&mut self, player: PlayerId, goal: &'static GoalDef, at: [f64; 3]) {
        let Goal::Tail(tail) = &goal.goal else { return };
        let members = foes_of(tail.alarm.iter());
        if self.living_foes() + members.len() > self.others_most() {
            return;
        }
        let place = Place { name: format!("{} ambush", goal.text), at: [at[0], at[1]], radius: AMBUSH_REACH };
        let Some(ground) = self.ground_of(&place, AMBUSH_REACH + AMBUSH_OUT) else { return };
        let seed = self.world_seed ^ AMBUSH_STREAM ^ u64::from(player);
        let stood = self.stand_arriving(ground, place.at, AMBUSH_REACH, &members, AMBUSH_OUT, seed).unwrap_or_default();
        let target = self.fighter(player).map(|fighter| [fighter.body.x, fighter.body.y, fighter.body.z]);
        let clock = self.clock;
        for id in &stood {
            if let (Some(found), Some(target)) = (self.foes.get_mut(id), target) {
                found.brain.hunt(player, target, clock);
            }
        }
        // An alarm is its tail's one wave: stood before in this task, before a rejoin or a return, it drops nothing.
        let key = self.quests.steps.get(&player).map(|step| step.key);
        let quest = key.and_then(|key| self.quest_defs().quests.get(key[0])).map(|quest| quest.id.as_str());
        let fought = self.players.get_mut(&player).zip(quest.zip(key)).is_some_and(|(found, (quest, key))| {
            !stood.is_empty() && found.character.quests.fought_wave(quest, key[2], 0)
        });
        if fought {
            self.quests.spoilless.extend(&stood);
        }
        if let Some(Step { figure, .. }) = self.quests.steps.get_mut(&player) {
            figure.state = if stood.is_empty() { figure.state } else { HELD };
            figure.ambush = Some(stood);
        }
        if let Some(found) = self.players.get_mut(&player) {
            found.gear_changed = true;
        }
    }

    /// What a player is sent of their step here: a noticing tail's wait (below 0 for none), each goal's failures this
    /// task (the story's task's apart, while a step of the story runs), their figure (look, x, y, z, facing, state: one
    /// that arrived stays), and the horde lending them its Art (`horde_seen`).
    #[must_use]
    pub fn step_seen(&self, player: PlayerId) -> StepSeen {
        let road = |found: &crate::Player| found.character.counts_in(self.quest_defs(), Lane::Road).len();
        let counts = self.players.get(&player).map_or(0, road);
        let horde = self.horde_seen(player);
        let mut seen = StepSeen { clock: -1.0, fails: vec![0; counts], horde, ..StepSeen::default() };
        let figure = |figure: &super::Figure| {
            let [x, y, z] = figure.at;
            vec![f64::from(figure.look), x, y, z, figure.facing, f64::from(figure.state)]
        };
        if let Some(arrived) = self.quests.arrived.get(&player) {
            seen.figures = figure(arrived);
        }
        let Some(step) = self.quests.steps.get(&player) else { return seen };
        // A story's step's failures are sent as its own, its task's counts long, while it runs.
        if self.quest_defs().quests.get(step.key[0]).is_some_and(|quest| quest.story) {
            let character = self.players.get(&player).map(|found| &found.character);
            let counts = character.map_or(0, |found| found.counts_in(self.quest_defs(), Lane::Story).len());
            seen.story_fails = vec![0; counts];
        }
        let fails = if seen.story_fails.is_empty() { &mut seen.fails } else { &mut seen.story_fails };
        if let Some(fails) = fails.get_mut(step.key[2]) {
            *fails = step.fails;
        }
        let clock = self.clock;
        let left = |until: u64| until.saturating_sub(clock) as f64 * TICK_SECONDS;
        let walking = &step.figure;
        seen.figures = figure(walking);
        // A tail that noticed the player starts again once it waited and walked back, whichever is longer.
        let back = walking.along / FIGURE_PACE;
        let noticed = walking.noticed.filter(|_| walking.state == NOTICED);
        seen.clock = noticed.map_or(-1.0, |tick| left(tick + RETRY_TICKS).max(back));
        seen
    }

    /// Where a tail's mark stands for a player here: their figure and the reach they keep within; before it runs, its
    /// figure's first place.
    pub(crate) fn step_spot(&self, player: PlayerId, goal_at: usize, goal: &'static GoalDef) -> Option<[f64; 3]> {
        let Goal::Tail(tail) = &goal.goal else { return None };
        let step =
            self.quests.steps.get(&player).filter(|step| step.key[2] == goal_at && std::ptr::eq(step.goal, goal));
        let walking = step.map(|step| [step.figure.at[0], step.figure.at[1], tail.near]);
        walking.or_else(|| self.place(&tail.from).map(|place| [place.at[0], place.at[1], place.radius]))
    }
}
