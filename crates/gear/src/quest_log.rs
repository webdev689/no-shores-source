//! A player's place in every quest, kept in their character by the quest's id and the task's, read leniently, and
//! each Art's fragment choices waiting (`quests.rs`).

use crate::arts::arts;
use crate::character::UnknownKeys;
use crate::kinds::Slot;
use crate::quest_defs::{QuestsDef, quests};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// A player's place in one quest: the task reached, by its id, that task's goals' counts, and whether the quest is
/// done.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(default)]
pub struct QuestPlace {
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
    #[serde(rename = "roads")]
    pub places: BTreeMap<String, QuestPlace>,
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
        let Some(place) = self.places.get_mut(quest) else { return false };
        if place.fought.len() <= goal {
            place.fought.resize(goal + 1, 0);
        }
        let stood = usize::from(place.fought[goal]);
        place.fought[goal] = u16::try_from(stood.max(wave + 1)).unwrap_or(u16::MAX);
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
            let place = self.places.entry(quest.id.clone()).or_insert_with(|| QuestPlace {
                task: quest.kept.clone().unwrap_or_default(),
                ..QuestPlace::default()
            });
            // A task kept by an old id starts afresh: its goals need not be the old task's.
            if let Some(now) = quest.tasks.iter().find(|task| task.was.contains(&place.task)) {
                (place.task, place.counts, place.fought) = (now.id.clone(), Vec::new(), Vec::new());
            }
            // A task this file does not hold (another build's) reads as a character kept before the quest's tasks
            // did: a reward before `kept`, such as a keeper's gift on the round, may already be paid.
            if !quest.tasks.iter().any(|task| task.id == place.task) {
                let first = quest.tasks.first().map(|task| task.id.clone()).unwrap_or_default();
                place.task = quest.kept.clone().unwrap_or(first);
                place.counts.clear();
                place.fought.clear();
            }
            let task = quest.tasks.iter().find(|task| task.id == place.task);
            let goals = task.map_or(&[][..], |task| task.goals.as_slice());
            place.counts.resize(goals.len(), 0);
            place.counts.iter_mut().zip(goals).for_each(|(count, goal)| *count = (*count).min(goal.count));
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
            log.places.insert(quest.id.clone(), QuestPlace { task, ..QuestPlace::default() });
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
            let place = self.places.entry(id.clone()).or_default();
            if !place.done {
                place.done = true;
                before.extend(defs.iter().filter(|it| it.id == *id).flat_map(|it| &it.after));
            }
        }
        let place = self.places.entry(def.id.clone()).or_default();
        (place.task, place.counts, place.done, place.fought) =
            (at.id.clone(), vec![0; at.goals.len()], false, Vec::new());
        // A place set is a place walked to: the quest is held as acquired, as one walked there was.
        if !self.acquired.contains(&def.id) {
            self.acquired.push(def.id.clone());
        }
    }

    /// A quest's place, by the quest's place in the file.
    #[must_use]
    pub fn place(&self, quest: usize) -> Option<&QuestPlace> {
        self.places.get(&quests().quests.get(quest)?.id)
    }
}
