//! The houses' roads and the opening that leads to them, as `content/quests/quests.json` has them (`quest_defs.rs`,
//! `quest_goals.rs`); each player's place in every quest, kept in their character by the quest's id and the task's,
//! read leniently; the quest they walk; the events the rooms tell it, each goal met by them; and the rewards its tasks
//! give (`quest_rewards.rs`): the house's Art worn at once, its Tenets, and fragments to choose, paid in Aurem once
//! none is left to own.

use crate::arts::{FRAGMENTS, arts};
use crate::asks::{Done, Here, Refusal};
use crate::character::{At, Character, UnknownKeys, Vestige};
use crate::factions::factions;
use crate::gifts::{GIFT_VESTIGE, MAGES_SLOT, POSTMASTERS_SLOT};
use crate::kinds::Slot;
pub use crate::quest_defs::{
    KEEPERS, OfferDef, PieceDef, QuestDef, QuestsDef, RANKS, RewardDef, STRANGER, TaskDef, keeper_key, keeper_number,
    quests, quests_with, speaker_place,
};
pub use crate::quest_goals::{
    Arrival, Beaten, Foes, Goal, GoalDef, GoalKind, InSlot, KILL_PAST, Landing, Plain, Reach, SPAWN_NEAR, Slay, Spell,
    Tail, Talk,
};
pub use crate::quest_lessons::{Ride, RideAct, Sail, SailAct, Use, UseAct};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// A place of a node, as its file names it: an area or a run of its layout, its middle and its reach, metres.
#[derive(Clone, Debug, PartialEq, Deserialize, Serialize)]
pub struct Place {
    pub name: String,
    pub at: [f64; 2],
    pub radius: f64,
}

impl Place {
    /// Whether a point stands within its reach and `past` beyond.
    #[must_use]
    pub fn holds(&self, at: [f64; 2], past: f64) -> bool {
        libm::hypot(at[0] - self.at[0], at[1] - self.at[1]) <= self.radius + past
    }
}

/// A foe's fall that a player struck, as its room tells it: its node, where it fell, the node's places, its type's
/// name in the roster, its rank's number (1 Minor to 5 Boss), the sea island's kind (`cove` or `isle`) it fell on, and
/// the Art, by its number, whose spell the player felled it with, if one did.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Kill<'told> {
    pub node: Option<&'told str>,
    pub at: [f64; 2],
    pub places: &'told [Place],
    pub foe: &'told str,
    pub rank: u8,
    pub island: Option<&'told str>,
    pub art: Option<u8>,
}

/// Something a player did, as a room tells their quest log of it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Event<'told> {
    /// A keeper spoken with at their counter, by their key.
    Talk(&'told str),
    Pledge,
    Reach {
        node: &'told str,
        place: &'told str,
    },
    Kill(Kill<'told>),
    /// A resource node gathered, by its resource's id.
    Gather(&'told str),
    /// A spell cast, by its name.
    Cast(&'told str),
    /// A hostile ship beaten: its side (`tithe`, the Grey Tithe's) and how (`sink`, `strike` or `board`).
    Sea {
        side: &'told str,
        how: &'told str,
    },
    /// Landed on a sea island of a kind.
    Land(&'told str),
    Scavenge,
    /// A forest block's waves cleared: the last wave the Grey Tithe's airship brought there down, told to every player
    /// in the block.
    Waves,
    /// A dead body searched in a block of a hub town's forest (`forest_week.rs`).
    DeadSearched,
    /// A dungeon run to its end, its cache opened with the player in it.
    Finished,
    /// Arrived in a node, by its id.
    Enter(&'told str),
    /// A smith's ware bought, by its slot.
    Bought(Slot),
    /// A piece worn in a slot.
    Worn(Slot),
    /// A rider's act, and the keeper's counter (by its key) an arrival is made at.
    Ride {
        act: RideAct,
        at: Option<&'told str>,
    },
    /// A captain's act at sea.
    Sail(SailAct),
    /// A keeper's gift used, as the room answered the ask (`UseAct::of`).
    Used(UseAct),
    /// A mission's fight cleared in its run, told to every player there: the run's node and the fight's place.
    Cleared {
        node: &'told str,
        place: &'told str,
    },
    /// Come into a mission's run while the task walked waits at its mouth: its patrol zone's node and the mouth's
    /// place. Each goal there (reaching it, felling its guards) is met whole, as the player is already past it.
    WentDown {
        node: &'told str,
        place: &'told str,
    },
    /// A step the room ran met, of a kind, in a node, at its goal's anchor (`GoalDef::anchor`).
    Stepped {
        kind: GoalKind,
        node: &'told str,
        anchor: &'told str,
    },
}

/// The two quests a player walks at once: the house's road (the opening's, pledged to none), and from the pledge the
/// story's beside it, each counting what the player does.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Lane {
    Road,
    Story,
}

/// Both lanes, the road's first.
pub const LANES: [Lane; 2] = [Lane::Road, Lane::Story];

/// A player's place in one quest: the task reached, by its id, that task's goals' counts, and whether the quest is
/// done.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(default)]
pub struct Road {
    pub task: String,
    pub counts: Vec<u16>,
    pub done: bool,
    /// How many of each goal's waves the character has stood in this task: a tail's alarm comes again on a rejoin or
    /// a return, and the foes already fought drop nothing.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub fought: Vec<u16>,
    /// Keys this room does not know, from a later room's save, written back as read.
    #[serde(flatten)]
    pub unknown: UnknownKeys,
}

/// A player's place in every quest, by the quest's id (one the file no longer holds kept as read), and each Art's
/// fragment choices waiting, by the Art's number less one.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(default)]
pub struct QuestLog {
    pub roads: BTreeMap<String, Road>,
    pub choices: Vec<u8>,
    /// The slots a smith has sold the player a piece for, each once, since the last task that asked for purchases was
    /// met: a `buy` goal is met by one, however long before its task the piece was bought.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub bought: Vec<Slot>,
    /// The keepers' gifts given, by name (`gifts::Gift::key`; one a later room names kept as read), each once ever.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub gifts: Vec<String>,
    /// The slots the Weaponsmith still gives a starter piece for free, her gift chosen at her counter.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub free: Vec<Slot>,
    /// The quests acquired from the keeper who offers them, by id, each once.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub acquired: Vec<String>,
    /// Keys this room does not know, from a later room's save, written back as read.
    #[serde(flatten)]
    pub unknown: UnknownKeys,
}

/// A character's quest log as kept, read leniently: one of a shape this room cannot read is a log unbegun, keeping
/// what was kept (`unread`), so the character is still read and that is written back as it was.
///
/// # Errors
///
/// None the deserializer gives: any value is read.
pub fn lenient<'de, D: serde::Deserializer<'de>>(deserializer: D) -> Result<QuestLog, D::Error> {
    let kept = serde_json::Value::deserialize(deserializer)?;
    Ok(QuestLog::deserialize(&kept).unwrap_or_else(|_| {
        let mut unread = UnknownKeys::new();
        unread.insert("unread".to_owned(), kept);
        QuestLog { unknown: unread, ..QuestLog::default() }
    }))
}

impl QuestLog {
    /// Whether the character has stood wave `wave` of goal `goal` of a quest's task before, noting that it has now.
    pub fn fought_wave(&mut self, quest: &str, goal: usize, wave: usize) -> bool {
        let Some(road) = self.roads.get_mut(quest) else { return false };
        if road.fought.len() <= goal {
            road.fought.resize(goal + 1, 0);
        }
        let stood = usize::from(road.fought[goal]);
        road.fought[goal] = u16::try_from(stood.max(wave + 1)).unwrap_or(u16::MAX);
        wave < stood
    }

    /// As kept, made whole: a place in every quest (unbegun for one never walked), its task one of its quest's (one
    /// kept by an id the task had before read as it; the quest's `kept`, else its first, for a task the file does not
    /// hold), a count for each of that task's goals within the goal's own, and a choice count for every Art.
    #[must_use]
    pub fn kept(self) -> Self {
        self.kept_in(quests())
    }

    /// As kept, made whole by a file of quests (`kept`).
    #[must_use]
    pub fn kept_in(mut self, defs: &QuestsDef) -> Self {
        for quest in &defs.quests {
            // A quest a character holds no place in was laid out after it was kept: it reads at the quest's `kept`.
            let road = self
                .roads
                .entry(quest.id.clone())
                .or_insert_with(|| Road { task: quest.kept.clone().unwrap_or_default(), ..Road::default() });
            // A task kept by an old id starts afresh: its goals need not be the old task's.
            if let Some(now) = quest.tasks.iter().find(|task| task.was.contains(&road.task)) {
                (road.task, road.counts, road.fought) = (now.id.clone(), Vec::new(), Vec::new());
            }
            // A task this file does not hold (another build's) reads as a character kept before the quest's tasks
            // did: a reward before `kept`, such as a keeper's gift on the round, may already be paid.
            if !quest.tasks.iter().any(|task| task.id == road.task) {
                let first = quest.tasks.first().map(|task| task.id.clone()).unwrap_or_default();
                road.task = quest.kept.clone().unwrap_or(first);
                road.counts.clear();
                road.fought.clear();
            }
            let task = quest.tasks.iter().find(|task| task.id == road.task);
            let goals = task.map_or(&[][..], |task| task.goals.as_slice());
            road.counts.resize(goals.len(), 0);
            road.counts.iter_mut().zip(goals).for_each(|(count, goal)| *count = (*count).min(goal.count));
        }
        self.choices.resize(arts().arts.len(), 0);
        self
    }

    /// A new character's: every quest at its first task.
    #[must_use]
    pub fn begun() -> Self {
        let mut log = Self::default();
        for quest in &quests().quests {
            let task = quest.tasks.first().map(|task| task.id.clone()).unwrap_or_default();
            log.roads.insert(quest.id.clone(), Road { task, ..Road::default() });
        }
        log.kept()
    }

    /// Sets a quest's place at one of its tasks, by their places in the file, its counts at nothing, and every quest
    /// before it done: those it comes after, and its house's before it in the file.
    pub fn set_task(&mut self, quest: usize, task: usize) {
        self.set_task_in(quests(), quest, task);
    }

    /// Sets a quest's place among a file's quests (`set_task`).
    pub fn set_task_in(&mut self, defs: &QuestsDef, quest: usize, task: usize) {
        let defs = &defs.quests;
        let Some(def) = defs.get(quest) else { return };
        let Some(at) = def.tasks.get(task) else { return };
        let house = defs[..quest].iter().filter(|before| before.faction == def.faction && before.story == def.story);
        let mut before: Vec<&String> = def.after.iter().chain(house.map(|before| &before.id)).collect();
        while let Some(id) = before.pop() {
            let road = self.roads.entry(id.clone()).or_default();
            if !road.done {
                road.done = true;
                before.extend(defs.iter().filter(|it| it.id == *id).flat_map(|it| &it.after));
            }
        }
        let road = self.roads.entry(def.id.clone()).or_default();
        (road.task, road.counts, road.done, road.fought) = (at.id.clone(), vec![0; at.goals.len()], false, Vec::new());
        // A place set is a place walked to: the quest is held as acquired, as one walked there was.
        if !self.acquired.contains(&def.id) {
            self.acquired.push(def.id.clone());
        }
    }

    /// A quest's place, by the quest's place in the file.
    #[must_use]
    pub fn road(&self, quest: usize) -> Option<&Road> {
        self.roads.get(&quests().quests.get(quest)?.id)
    }
}

impl Character {
    /// The quest the player walks, by its place in the file: the first of their house's (the opening's, pledged to
    /// none) not done whose quests before it are all done; none once there is no such quest.
    #[must_use]
    pub fn quest_walked(&self) -> Option<usize> {
        self.quest_walked_in(quests())
    }

    /// The quest the player walks among a file's (`quest_walked`).
    #[must_use]
    pub fn quest_walked_in(&self, defs: &QuestsDef) -> Option<usize> {
        self.walked_in(defs, Lane::Road)
    }

    /// The quest the player walks in a lane among a file's: the first of the lane's (the house's road, or the story's
    /// once pledged) not done whose quests before it are all done.
    #[must_use]
    pub fn walked_in(&self, defs: &QuestsDef, lane: Lane) -> Option<usize> {
        let faction = self.allegiance.pledge;
        let done = |id: &String| self.quests.roads.get(id).is_some_and(|road| road.done);
        let ours = |quest: &QuestDef| match lane {
            Lane::Road => quest.faction == faction && !quest.story,
            Lane::Story => faction != 0 && quest.story && (self.testing || crate::missions::live_for(quest)),
        };
        let quests = &defs.quests;
        quests.iter().position(|quest| ours(quest) && !done(&quest.id) && quest.after.iter().all(done))
    }

    /// The quest walked and the task the player is on in it, by their places.
    #[must_use]
    pub fn quest_now(&self) -> Option<(usize, usize)> {
        self.now_in(quests(), Lane::Road)
    }

    /// The quest walked in a lane among a file's and the task the player is on in it (`quest_now`).
    #[must_use]
    pub fn now_in(&self, defs: &QuestsDef, lane: Lane) -> Option<(usize, usize)> {
        let quest = self.walked_in(defs, lane)?;
        let def = &defs.quests[quest];
        let held = self.quests.roads.get(&def.id).map_or(def.kept.as_deref(), |road| Some(road.task.as_str()));
        let task = held.and_then(|held| def.tasks.iter().position(|task| task.id == held));
        Some((quest, task.unwrap_or(0)))
    }

    /// The keeper who offers the quest walked while it waits to be acquired from them, by the number ask 64 sends:
    /// on the task its offer names, nothing counted there yet (a save from before offers keeps its place), and not
    /// acquired. None otherwise.
    #[must_use]
    pub fn quest_offered(&self) -> Option<u8> {
        self.offered_in(quests(), Lane::Road)
    }

    /// The keeper offering the quest walked in a lane among a file's (`quest_offered`); a story quest is offered by
    /// none.
    fn offered_in(&self, defs: &QuestsDef, lane: Lane) -> Option<u8> {
        let (quest, task) = self.now_in(defs, lane)?;
        let def = &defs.quests[quest];
        let (from, keeper) = def.offered()?;
        let begun = self.counts_in(defs, lane).iter().any(|count| *count > 0);
        (task == from && !begun && !self.quests.acquired.contains(&def.id)).then_some(keeper)
    }

    /// The counts of the task the player is on, one for each of its goals.
    #[must_use]
    pub fn quest_counts(&self) -> Vec<u16> {
        self.counts_in(quests(), Lane::Road)
    }

    /// The counts of the task the player is on in a lane among a file's (`quest_counts`).
    #[must_use]
    pub fn counts_in(&self, defs: &QuestsDef, lane: Lane) -> Vec<u16> {
        let Some((quest, task)) = self.now_in(defs, lane) else { return Vec::new() };
        let def = &defs.quests[quest];
        let goals = def.tasks.get(task).map_or(0, |task| task.goals.len());
        let road = self.quests.roads.get(&def.id).map_or(&[][..], |road| road.counts.as_slice());
        (0..goals).map(|goal| road.get(goal).copied().unwrap_or(0)).collect()
    }

    /// The goals of the task the player is on not yet met, each with its place in the task; none while the quest waits
    /// to be acquired, so the room neither walks nor marks a goal that cannot count yet.
    pub fn goals_unmet(&self) -> impl Iterator<Item = (usize, &'static GoalDef)> {
        self.unmet_in(quests(), Lane::Road)
    }

    /// The goals not yet met of the task the player is on in a lane among a file's (`goals_unmet`).
    pub fn unmet_in(&self, defs: &'static QuestsDef, lane: Lane) -> impl Iterator<Item = (usize, &'static GoalDef)> {
        let counts = self.counts_in(defs, lane);
        let now = self.now_in(defs, lane).filter(|_| self.offered_in(defs, lane).is_none());
        let now = now.and_then(|(quest, task)| defs.quests[quest].tasks.get(task));
        let goals = now.map_or(&[][..], |task| task.goals.as_slice());
        goals.iter().enumerate().filter(move |(at, goal)| counts.get(*at).is_some_and(|count| *count < goal.count))
    }

    /// Tells the quests walked of something the player did, the house's road and the story beside it: each goal of
    /// their tasks not yet met that the event meets counts once more, a goal's reward given as it is met; every goal
    /// met, the task's reward is given and the next begins at once, its counts at nothing, or the quest is done.
    /// Whether anything counted.
    pub fn tell(&mut self, event: &Event<'_>) -> bool {
        self.tell_in(quests(), event)
    }

    /// Tells both lanes among a file's quests (`tell`).
    pub fn tell_in(&mut self, defs: &'static QuestsDef, event: &Event<'_>) -> bool {
        let road = self.tell_lane(defs, Lane::Road, event);
        self.tell_lane(defs, Lane::Story, event) | road
    }

    /// Tells one lane's quest walked (`tell`).
    fn tell_lane(&mut self, defs: &'static QuestsDef, lane: Lane, event: &Event<'_>) -> bool {
        // A quest waiting to be acquired counts nothing until it is.
        if self.offered_in(defs, lane).is_some() {
            return false;
        }
        let Some((quest, task)) = self.now_in(defs, lane) else { return false };
        let def = &defs.quests[quest];
        let Some(goals) = def.tasks.get(task).map(|task| &task.goals) else { return false };
        // Only the quest's own house's spells fell foes with its Art: another Art's kill is a plain one here.
        let house = factions().faction(def.faction).map(|house| house.art);
        let plain;
        let event = match event {
            Event::Kill(kill) if kill.art.is_some() && kill.art != house => {
                plain = Event::Kill(Kill { art: None, ..*kill });
                &plain
            }
            _ => event,
        };
        self.quests = std::mem::take(&mut self.quests).kept_in(defs);
        let Some(road) = self.quests.roads.get_mut(&def.id) else { return false };
        let mut counted = false;
        let mut met = Vec::new();
        for (count, goal) in road.counts.iter_mut().zip(goals) {
            if *count < goal.count && goal.met_by(event) {
                *count = if matches!(event, Event::WentDown { .. }) { goal.count } else { *count + 1 };
                counted = true;
                if *count == goal.count {
                    met.push(goal.reward);
                }
            }
        }
        let unmet = road.counts.iter().zip(goals).any(|(count, goal)| *count < goal.count);
        // A goal's own reward is given as it is met, before its task's.
        for reward in met {
            self.reward(def.faction, reward);
        }
        // A task whose goals were all met as it was read (a count lowered since) is done at the next event.
        if unmet {
            return counted;
        }
        let Some(road) = self.quests.roads.get_mut(&def.id) else { return counted };
        let last = def.tasks.get(task + 1).is_none();
        match def.tasks.get(task + 1) {
            Some(next) => {
                (road.task, road.counts, road.fought) = (next.id.clone(), vec![0; next.goals.len()], Vec::new())
            }
            None => road.done = true,
        }
        // The purchases a buy task counted are its own: a later buy goal counts only those made after it.
        if goals.iter().any(|goal| goal.kind() == GoalKind::Buy) {
            self.quests.bought.clear();
        }
        // A road's task that sent the player out, not one of words, purchases or dress at a keeper's, pays as a
        // mission's clear does, at their level: Destiny 1 paid each mission done. A story quest is one mission, paid
        // once, at its end.
        let errand =
            |kind| matches!(kind, GoalKind::Talk | GoalKind::Pledge | GoalKind::Buy | GoalKind::Wear | GoalKind::Use);
        let clears = match lane {
            Lane::Road => !goals.iter().all(|goal| errand(goal.kind())),
            Lane::Story => last,
        };
        if clears {
            let level = self.level();
            self.pay(crate::rewards::Clear::Mission.worth(), level, None, crate::world::Difficulty::Normal);
        }
        let done = &def.tasks[task];
        self.reward(def.faction, done.reward);
        if let Some(piece) = done.reward.piece {
            self.give_quest_piece(format!("{}/{}", def.id, done.id), piece);
        }
        if lane == Lane::Road && last {
            self.count(&crate::triumphs::Moment::new("road", &[("quest", def.id.as_str())]));
        }
        self.find_lore_due(crate::lore::lore());
        // The next task counts the pieces held as it begins, whatever met this one: a docking as much as an ask.
        self.tell_held_in(defs);
        true
    }

    /// Tells the quests walked of every piece worn but plain clothes, and of every slot a smith has sold a piece for,
    /// so a piece bought or put on before its task was reached counts once it is; and, to a use goal, of a gift used
    /// before it: the Mage's Vestige no longer held sealed, the Postmaster's letter no longer in the mail, a cloak held
    /// out of the vault, and a dye worn other than the one every player starts in.
    pub(crate) fn tell_held(&mut self) {
        self.tell_held_in(quests());
    }

    /// Tells both lanes among a file's quests of the pieces held (`tell_held`).
    fn tell_held_in(&mut self, defs: &'static QuestsDef) {
        // Told again until nothing more counts: a task met here may reach one the pieces held already meet.
        loop {
            let asks = |kind| LANES.iter().any(|lane| self.unmet_in(defs, *lane).any(|(_, goal)| goal.kind() == kind));
            let (wear, buy) = (asks(GoalKind::Wear), asks(GoalKind::Buy));
            let mut told = false;
            if asks(GoalKind::Use) {
                let gift = |vestige: &Vestige, slot| vestige.slot == slot && vestige.rarity == GIFT_VESTIGE;
                if !self.vestiges.values().any(|(vestige, _)| gift(vestige, MAGES_SLOT)) {
                    told |= self.tell_in(defs, &Event::Used(UseAct::Identify));
                }
                if !self.mail.iter().any(|letter| letter.vestige.as_ref().is_some_and(|it| gift(it, POSTMASTERS_SLOT)))
                {
                    told |= self.tell_in(defs, &Event::Used(UseAct::Letter));
                }
                if self.items.values().any(|(item, at)| item.kind.slot() == Slot::Cloak && *at != At::Vault) {
                    told |= self.tell_in(defs, &Event::Used(UseAct::Withdraw));
                }
                if self.cosmetics.dye != crate::cosmetics::starting(crate::cosmetics::CosmeticKind::Dye) {
                    told |= self.tell_in(defs, &Event::Used(UseAct::Dye));
                }
            }
            for slot in Slot::VESTIGE {
                // Plain clothes are not what a wear goal asks put on: armour of the player's own.
                if wear && self.worn(slot).is_some_and(|item| !item.plain) {
                    told |= self.tell_in(defs, &Event::Worn(slot));
                }
                if buy && self.quests.bought.contains(&slot) {
                    told |= self.tell_in(defs, &Event::Bought(slot));
                }
            }
            if !told {
                return;
            }
        }
    }

    /// Speaks with a keeper at their counter, by the number ask 64 sends, when a goal of the task the player is on
    /// asks it, in either lane, or a held Atheric quest's step is said to them (a talk, or its pieces brought).
    pub(crate) fn speak(&mut self, keeper: u8, here: Here) -> Result<Option<Done>, Refusal> {
        let to_quest = |key| crate::atheric_bounty::Toward::Talk { to: key };
        let atheric = here.social && keeper_key(keeper).is_some_and(|key| self.toward_bounties(to_quest(key)));
        match self.speak_in(quests(), keeper, here) {
            Err(Refusal::NothingToSay) if atheric => Ok(None),
            answer => answer,
        }
    }

    /// Speaks with a keeper among a file's quests (`speak`).
    pub(crate) fn speak_in(
        &mut self,
        defs: &'static QuestsDef,
        keeper: u8,
        here: Here,
    ) -> Result<Option<Done>, Refusal> {
        let key = keeper_key(keeper).ok_or(Refusal::NoSuchKeeper)?;
        if !here.social {
            return Err(Refusal::NotHere);
        }
        // A quest waiting to be acquired has no goal unmet, so asks no word yet: Acquire is the word.
        let asks =
            |lane| self.unmet_in(defs, lane).any(|(_, goal)| matches!(&goal.goal, Goal::Talk(talk) if talk.to == key));
        if !LANES.into_iter().any(asks) {
            return Err(Refusal::NothingToSay);
        }
        self.tell_in(defs, &Event::Talk(key));
        Ok(None)
    }

    /// Acquires the quest walked from the keeper who offers it, by the number ask 64 sends, at their counter: it is a
    /// word with them, so a goal of its task asking one is met by it.
    pub(crate) fn acquire(&mut self, keeper: u8, here: Here) -> Result<Option<Done>, Refusal> {
        let key = keeper_key(keeper).ok_or(Refusal::NoSuchKeeper)?;
        if !here.social {
            return Err(Refusal::NotHere);
        }
        let quest = self.quest_now().filter(|_| self.quest_offered() == Some(keeper)).ok_or(Refusal::NothingOffered)?;
        self.quests.acquired.push(quests().quests[quest.0].id.clone());
        self.tell(&Event::Talk(key));
        Ok(None)
    }

    /// Owns one of an Art's fragments by its place, spending one of the choices its road gave: anywhere.
    pub(crate) fn choose_fragment(&mut self, art: u8, fragment: u8) -> Result<Option<Done>, Refusal> {
        let at = arts().arts.iter().position(|found| found.id == art).ok_or(Refusal::NoSuchFaction)?;
        if self.quests.choices.get(at).copied().unwrap_or(0) == 0 {
            return Err(Refusal::NoChoice);
        }
        self.fragment_free(art, fragment)?;
        self.arts = std::mem::take(&mut self.arts).kept();
        self.own_fragment(at, fragment);
        self.quests.choices[at] -= 1;
        Ok(None)
    }

    /// A fragment choice waiting for an Art with no fragment left to own is its price at the counter, paid and spent.
    pub(crate) fn settle_choices(&mut self) {
        for (at, art) in arts().arts.iter().enumerate() {
            let places = 0..u8::try_from(FRAGMENTS).unwrap_or(u8::MAX);
            let unowned = places.filter(|place| !self.owns_fragment(art.id, *place)).count();
            while self.quests.choices.get(at).is_some_and(|choices| usize::from(*choices) > unowned) {
                self.quests.choices[at] -= 1;
                self.materials.add_aurem(factions().fragment_aurem);
            }
        }
    }

    /// Each quest done, in the file's order.
    #[must_use]
    pub fn quests_done(&self) -> Vec<bool> {
        let done = |at: usize| self.quests.road(at).is_some_and(|road| road.done);
        (0..quests().quests.len()).map(done).collect()
    }

    /// An Art's fragment choices waiting, by the Art's number.
    #[must_use]
    pub fn fragment_choices(&self, art: u8) -> u8 {
        let at = arts().arts.iter().position(|found| found.id == art);
        at.and_then(|at| self.quests.choices.get(at)).copied().unwrap_or(0)
    }
}
