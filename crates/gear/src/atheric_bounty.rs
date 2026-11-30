//! The Atheric quests, after Destiny 1's exotic bounties: an Atheric that nothing else gives, had once a character
//! from its quest. Each is data (`content/gear/atheric_bounties.json`): the item, the least level, how it starts, and
//! its steps, each counted to its number. It starts with a find (a named thing dropped in a kind of place, by a
//! chance), from a keeper (taken by speaking with them at their counter), or hidden (a mission of its own finishes it,
//! `Character::finish_quest`). Lanternfall's find goes into a dive's haul, so a death loses it; kept at a lamp, its
//! quest is held from its first step. Every other find is held as it is found. A step of pieces gathers named pieces
//! in any order, each dropped once, surely, to one holding the quest at that step. The last step done, the Atheric is
//! kept as found. A step kind is code (`StepKind`); which quest uses it is data.

use crate::character::{Character, UnknownKeys};
use crate::dice::{Dice, Purpose};
use crate::kinds::Kind;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

/// Where a find drops, and its chance there: from the cache of a lamp's zone of the quest's island, by the lamp's
/// number, or of any deal's zone past a depth; as the company fills the Spire in the Waking; or in the flotsam of a
/// ship the player sank of that rank or above (the foes' ranks, Minor 1 to Boss 5). A weekly drop rolls on the
/// character's first chance of the week alone.
#[derive(Clone, Debug, PartialEq, Deserialize)]
pub struct Drop {
    #[serde(default)]
    pub lamp: Option<u8>,
    #[serde(default)]
    pub past: Option<u8>,
    #[serde(default)]
    pub waking: bool,
    #[serde(default)]
    pub sank: Option<u8>,
    #[serde(default)]
    pub weekly: bool,
    pub chance: f64,
}

/// What a step counts: a lamp lit on the quest's island (that lamp alone, if it names one); a Kindle finished there;
/// a foe brought down in its passages, or in a patrol node's if the step names one (with a weapon of that kind, and
/// an aimed shot, if it says); a word with a keeper or a house's leader at their counter (`talk`, and `bring` once the
/// pieces are held); the Waking won; a place of a node reached under a thunderstorm; wreckage scavenged on different
/// sea islands; a counter landed after a perfect dodge; a boarding won with the colours cut and no fall; the step's
/// pieces gathered; a blow blocked, or a riposte landed, with a weapon of that kind; a Tenet cast in the Abyss
/// Playlist.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum StepKind {
    Lamp,
    Kindle,
    Fell,
    Talk,
    Bring,
    Waking,
    Storm,
    Scavenge,
    Counter,
    Board,
    Pieces,
    Block,
    Riposte,
    Tenet,
}

/// Where a piece drops: from the Boss of that roster type at the Elite tier; in the flotsam of a ship the player
/// sank of that rank or above, or of any ship sunk in the Lattice's waters; from Marrow, the Tithe raid's heroic boss;
/// from a reliquary opened in an island's passages past a depth.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Source {
    EliteBoss(u8),
    Sank(u8),
    LatticeSank,
    Marrow,
    Reliquary { island: String, past: u8 },
}

/// A piece of a step of pieces: its name, its words and where it drops.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
pub struct Piece {
    pub id: String,
    pub name: String,
    pub words: String,
    pub from: Source,
}

/// One step of a quest. A step of pieces counts to its number of pieces.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
pub struct Step {
    pub kind: StepKind,
    pub count: u32,
    #[serde(default)]
    pub lamp: Option<u8>,
    #[serde(default)]
    pub weapon: Option<Kind>,
    /// A fell's patrol node, or the node of a storm's place.
    #[serde(default)]
    pub node: Option<String>,
    #[serde(default)]
    pub aimed: bool,
    /// The keeper's or house's key a talk or a bring is said to.
    #[serde(default)]
    pub to: Option<String>,
    /// A storm's place, and the climate of the land it stands on (the layout's, whose sky the browser draws).
    #[serde(default)]
    pub place: Option<String>,
    #[serde(default)]
    pub climate: Option<String>,
    #[serde(default)]
    pub pieces: Vec<Piece>,
    pub words: String,
}

/// An Atheric quest.
#[derive(Clone, Debug, PartialEq, Deserialize)]
pub struct Bounty {
    pub id: String,
    /// The Atheric it gives, by its id in the catalogue.
    pub item: String,
    /// The least level a character finds or takes it at.
    pub level: u8,
    /// The island, by its continent's id, whose passages a find drops in and the steps count in; none for a quest
    /// found elsewhere.
    #[serde(default)]
    pub island: String,
    /// A find's name and its words; none for a keeper's quest or a hidden one.
    #[serde(default)]
    pub find: String,
    #[serde(default)]
    pub words: String,
    /// Where a find drops, the first that fits.
    #[serde(default)]
    pub drops: Vec<Drop>,
    /// The keeper or house whose counter offers it, by key, and what they say of it.
    #[serde(default)]
    pub keeper: Option<String>,
    #[serde(default)]
    pub offer: String,
    /// A hidden mission's: no find and no steps, finished by the mission alone.
    #[serde(default)]
    pub hidden: bool,
    #[serde(default)]
    pub steps: Vec<Step>,
}

/// Every Atheric quest.
#[must_use]
pub fn bounties() -> &'static [Bounty] {
    static READ: OnceLock<Vec<Bounty>> = OnceLock::new();
    READ.get_or_init(|| {
        serde_json::from_str(include_str!("../../../content/gear/atheric_bounties.json"))
            .expect("content/gear/atheric_bounties.json reads: its test says so")
    })
}

/// Whether a named item is an Atheric quest's, which comes from its quest alone.
#[must_use]
pub fn is_bounty_item(id: &str) -> bool {
    bounties().iter().any(|bounty| bounty.item == id)
}

/// A character's Atheric quests: each held by its id with its step and the count toward it, and those finished; the
/// pieces each holds, the sea islands each has scavenged on, and the week each weekly find last rolled.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(default)]
pub struct Bounties {
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub held: BTreeMap<String, (u8, u32)>,
    #[serde(skip_serializing_if = "BTreeSet::is_empty")]
    pub finished: BTreeSet<String>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub pieces: BTreeMap<String, BTreeSet<String>>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub isles: BTreeMap<String, BTreeSet<u64>>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub rolled: BTreeMap<String, u64>,
    #[serde(flatten)]
    pub unknown: UnknownKeys,
}

impl Bounties {
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.held.is_empty()
            && self.finished.is_empty()
            && self.pieces.is_empty()
            && self.isles.is_empty()
            && self.rolled.is_empty()
            && self.unknown.is_empty()
    }

    /// Whether a quest is neither held nor finished.
    fn free(&self, id: &str) -> bool {
        !self.held.contains_key(id) && !self.finished.contains(id)
    }

    /// Takes in what another copy of the record holds (a boarder's sea copy beside their deck's): each quest finished
    /// in either is finished, each held one at the farther of its two steps and counts, and the pieces, islands and
    /// weekly rolls of both kept.
    pub fn merge(&mut self, other: &Self) {
        self.finished.extend(other.finished.iter().cloned());
        for (id, at) in &other.held {
            let mine = self.held.entry(id.clone()).or_insert(*at);
            *mine = (*mine).max(*at);
        }
        for (id, pieces) in &other.pieces {
            self.pieces.entry(id.clone()).or_default().extend(pieces.iter().cloned());
        }
        for (id, isles) in &other.isles {
            self.isles.entry(id.clone()).or_default().extend(isles.iter().copied());
        }
        for (id, week) in &other.rolled {
            let mine = self.rolled.entry(id.clone()).or_insert(*week);
            *mine = (*mine).max(*week);
        }
        let finished = &self.finished;
        self.held.retain(|id, _| !finished.contains(id));
        self.pieces.retain(|id, _| !finished.contains(id));
        self.isles.retain(|id, _| !finished.contains(id));
    }
}

/// What a room saw that a step may count.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Toward<'a> {
    /// A lamp lit, a Kindle finished, a foe brought down in an island's passages (the kind of the weapon whose blow
    /// last landed).
    Lamp {
        island: &'a str,
        lamp: u8,
    },
    Kindled {
        island: &'a str,
    },
    Felled {
        island: &'a str,
        weapon: Option<Kind>,
    },
    /// A foe brought down in a patrol node: the killing blow's weapon kind, and whether it was an aimed shot.
    Downed {
        node: &'a str,
        weapon: Option<Kind>,
        aimed: bool,
    },
    /// A word with a keeper or a house's leader at their counter, by key.
    Talk {
        to: &'a str,
    },
    Waking,
    /// A player standing in a node's place while a thunderstorm stands over them.
    Storm {
        node: &'a str,
        place: &'a str,
    },
    /// Wreckage scavenged on a sea island, by its seed.
    Scavenged {
        isle: u64,
    },
    Counter,
    /// A boarding won, the colours cut, by a player who never fell aboard.
    Boarded,
    Blocked {
        weapon: Option<Kind>,
    },
    Riposted {
        weapon: Option<Kind>,
    },
    /// A Tenet cast, and whether in an Abyss Playlist's room.
    Tenet {
        abyss_playlist: bool,
    },
}

/// Where something a quest wants dropped: the Spire filled in the Waking; a ship the player sank (its rank, and
/// whether in the Lattice's waters); an Elite Dungeon's Boss downed (its roster type, and whether at Elite); Marrow
/// downed; a reliquary opened in an island's passages at a depth.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum At<'a> {
    Waking,
    Sank { rank: u8, lattice: bool },
    Boss { foe: u8, elite: bool },
    Marrow,
    Reliquary { island: &'a str, depth: u8 },
}

/// A find or a piece a drop gave a character, to be taken (`Character::take_found`): the quest's id, and the piece's.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Found {
    pub quest: String,
    pub piece: Option<String>,
}

impl Drop {
    fn fits(&self, at: At<'_>) -> bool {
        match at {
            At::Waking => self.waking,
            At::Sank { rank, .. } => self.sank.is_some_and(|least| rank >= least),
            At::Boss { .. } | At::Marrow | At::Reliquary { .. } => false,
        }
    }
}

impl Source {
    fn fits(&self, at: At<'_>) -> bool {
        match (self, at) {
            (Self::EliteBoss(want), At::Boss { foe, elite }) => elite && foe == *want,
            (Self::Sank(least), At::Sank { rank, .. }) => rank >= *least,
            (Self::LatticeSank, At::Sank { lattice, .. }) => lattice,
            (Self::Marrow, At::Marrow) => true,
            (Self::Reliquary { island, past }, At::Reliquary { island: on, depth }) => island == on && depth > *past,
            _ => false,
        }
    }
}

impl Step {
    fn counts(&self, island: &str, toward: Toward<'_>) -> bool {
        let weapon_fits = |weapon: Option<Kind>| self.weapon.is_none_or(|want| weapon == Some(want));
        match (self.kind, toward) {
            (StepKind::Lamp, Toward::Lamp { island: on, lamp }) => {
                on == island && self.lamp.is_none_or(|want| want == lamp)
            }
            (StepKind::Kindle, Toward::Kindled { island: on }) => on == island,
            (StepKind::Fell, Toward::Felled { island: on, weapon }) => {
                self.node.is_none() && on == island && weapon_fits(weapon)
            }
            (StepKind::Fell, Toward::Downed { node, weapon, aimed }) => {
                self.node.as_deref() == Some(node) && weapon_fits(weapon) && (aimed || !self.aimed)
            }
            (StepKind::Talk | StepKind::Bring, Toward::Talk { to }) => self.to.as_deref() == Some(to),
            (StepKind::Storm, Toward::Storm { node, place }) => {
                self.node.as_deref() == Some(node) && self.place.as_deref() == Some(place)
            }
            (StepKind::Block, Toward::Blocked { weapon }) | (StepKind::Riposte, Toward::Riposted { weapon }) => {
                weapon_fits(weapon)
            }
            (StepKind::Tenet, Toward::Tenet { abyss_playlist }) => abyss_playlist,
            (StepKind::Waking, Toward::Waking)
            | (StepKind::Counter, Toward::Counter)
            | (StepKind::Board, Toward::Boarded)
            | (StepKind::Scavenge, Toward::Scavenged { .. }) => true,
            _ => false,
        }
    }
}

impl Character {
    /// Rolls for a find in a cache of a zone of an island's passages (its lamp's number in a lamp's zone): for a
    /// character of its level who holds none, has not finished its quest and holds none in the haul, at the first of
    /// its drops that fits, on the character's first cache of that zone in the zone's week; found, it goes into the
    /// haul. Whether one was found.
    pub fn roll_find(&mut self, at: crate::lamps::Zone<'_>, lamp: Option<u8>, dice: &Dice) -> bool {
        let (island, depth, level) = (at.island, at.depth, self.level());
        let Some(dive) = self.passage.as_mut().filter(|dive| dive.here && dive.haul.lantern.is_none()) else {
            return false;
        };
        let held = &self.atheric_bounties;
        for (nth, bounty) in (0..).zip(bounties()) {
            if bounty.island != island || level < bounty.level || !held.free(&bounty.id) {
                continue;
            }
            let fits = |drop: &&Drop| match (drop.lamp, drop.past) {
                (Some(want), _) => lamp == Some(want),
                (None, Some(past)) => depth > past,
                (None, None) => false,
            };
            let Some(drop) = bounty.drops.iter().find(fits) else { continue };
            let record = &mut self.activity;
            let first = at.week >= record.this_week.week
                && record.this_week(at.week).passage_finds.entry(island.to_owned()).or_default().insert(at.zone);
            if !first {
                return false;
            }
            if dice.roll(Purpose::Passage, 1 + nth) < drop.chance {
                dive.haul.lantern = Some(bounty.id.clone());
                return true;
            }
        }
        false
    }

    /// What a drop at `at` gives the character in week `week`: each quest's find whose drop fits, for one of its
    /// level who holds it not and has not finished it, by its chance (a weekly drop rolls once a week); and each piece
    /// from there of a quest held at its step of pieces, surely, that they hold not yet. Nothing is taken
    /// (`take_found`), but a weekly roll is spent.
    pub fn finds_at(&mut self, at: At<'_>, week: u64, dice: &Dice) -> Vec<Found> {
        let level = self.level();
        let mut found = Vec::new();
        for (nth, bounty) in (0..).zip(bounties()) {
            let record = &mut self.atheric_bounties;
            if let Some(drop) = bounty.drops.iter().find(|drop| drop.fits(at))
                && level >= bounty.level
                && record.free(&bounty.id)
            {
                let spent = drop.weekly && record.rolled.insert(bounty.id.clone(), week) == Some(week);
                if !spent && dice.roll(Purpose::AthericQuest, nth) < drop.chance {
                    found.push(Found { quest: bounty.id.clone(), piece: None });
                }
            }
            let Some(step) = held_step(record, bounty).filter(|step| step.kind == StepKind::Pieces) else { continue };
            let has = record.pieces.get(&bounty.id);
            for piece in step.pieces.iter().filter(|piece| piece.from.fits(at)) {
                if has.is_none_or(|has| !has.contains(&piece.id)) {
                    found.push(Found { quest: bounty.id.clone(), piece: Some(piece.id.clone()) });
                }
            }
        }
        found
    }

    /// Takes what a drop gave (`finds_at`): a find holds its quest from its first step, if still free; a piece is
    /// held, if its quest is still at that step and holds it not, and the last of them done moves the quest on.
    /// Whether it was taken.
    pub fn take_found(&mut self, found: &Found) -> bool {
        let Some(bounty) = bounties().iter().find(|bounty| bounty.id == found.quest) else { return false };
        let record = &mut self.atheric_bounties;
        let Some(piece) = &found.piece else {
            if !record.free(&bounty.id) {
                return false;
            }
            record.held.insert(bounty.id.clone(), (0, 0));
            return true;
        };
        let Some(step) = held_step(record, bounty) else { return false };
        if step.kind != StepKind::Pieces || !step.pieces.iter().any(|each| &each.id == piece) {
            return false;
        }
        if !record.pieces.entry(bounty.id.clone()).or_default().insert(piece.clone()) {
            return false;
        }
        let gathered = record.pieces[&bounty.id].len();
        self.count_to(bounty, u32::try_from(gathered).unwrap_or(u32::MAX));
        true
    }

    /// `finds_at`, each taken at once: for a sure drop the room gives where it falls. What was taken.
    pub fn find_now(&mut self, at: At<'_>, week: u64, dice: &Dice) -> Vec<Found> {
        let found = self.finds_at(at, week, dice);
        found.into_iter().filter(|found| self.take_found(found)).collect()
    }

    /// Whether a lamp of an island stands cold for the character: it is the lamp a held quest's last step lights, to
    /// be kindled under waves as a Kindle's dead lamps are, not lit as any other.
    #[must_use]
    pub fn lamp_cold(&self, island: &str, lamp: u8) -> bool {
        bounties().iter().any(|bounty| {
            let at = self.atheric_bounties.held.get(&bounty.id).map(|(step, _)| usize::from(*step));
            at.is_some_and(|at| at + 1 == bounty.steps.len())
                && bounty.island == island
                && bounty.steps.last().is_some_and(|step| step.kind == StepKind::Lamp && step.lamp == Some(lamp))
        })
    }

    /// Holds the quest of a find kept at a lamp, from its first step.
    pub(crate) fn hold_bounty(&mut self, id: &str) {
        if !self.atheric_bounties.finished.contains(id) {
            self.atheric_bounties.held.entry(id.to_owned()).or_insert((0, 0));
        }
    }

    /// A word with a keeper or a house's leader at their counter, by key: takes each quest they offer that the
    /// character is of the level for and holds not and has not finished, and counts toward a step said to them.
    /// Whether anything was taken or counted.
    pub fn speak_to_quests(&mut self, key: &str) -> bool {
        let level = self.level();
        let mut moved = false;
        for bounty in bounties() {
            let offers = bounty.keeper.as_deref() == Some(key) && !bounty.hidden && level >= bounty.level;
            if offers && self.atheric_bounties.free(&bounty.id) {
                self.atheric_bounties.held.insert(bounty.id.clone(), (0, 0));
                moved = true;
            }
        }
        self.toward_bounties(Toward::Talk { to: key }) || moved
    }

    /// The quests a keeper or house offers the character now, by key: of their level, neither held nor finished.
    #[must_use]
    pub fn quests_offered(&self, key: &str) -> Vec<&'static Bounty> {
        let level = self.level();
        bounties()
            .iter()
            .filter(|bounty| bounty.keeper.as_deref() == Some(key) && !bounty.hidden && level >= bounty.level)
            .filter(|bounty| self.atheric_bounties.free(&bounty.id))
            .collect()
    }

    /// Counts what a room saw toward each held quest's step, one step at a time; the last step done, the quest is
    /// finished and its Atheric kept as found, outside any haul. A step of islands counts each island once. Whether
    /// any count moved.
    pub fn toward_bounties(&mut self, toward: Toward<'_>) -> bool {
        let mut moved = false;
        for bounty in bounties() {
            let record = &mut self.atheric_bounties;
            let Some(wanted) = held_step(record, bounty) else { continue };
            if !wanted.counts(&bounty.island, toward) {
                continue;
            }
            let count = if let Toward::Scavenged { isle } = toward {
                let isles = record.isles.entry(bounty.id.clone()).or_default();
                if !isles.insert(isle) {
                    continue;
                }
                u32::try_from(isles.len()).unwrap_or(u32::MAX)
            } else {
                record.held[&bounty.id].1 + 1
            };
            moved = true;
            self.count_to(bounty, count);
        }
        moved
    }

    /// Sets a held quest's count toward its step; reaching the step's number moves it to the next, and past the last
    /// it is finished.
    fn count_to(&mut self, bounty: &Bounty, count: u32) {
        let Some(held) = self.atheric_bounties.held.get_mut(&bounty.id) else { return };
        let Some(wanted) = bounty.steps.get(usize::from(held.0)) else { return };
        held.1 = count;
        if count >= wanted.count {
            *held = (held.0 + 1, 0);
            if usize::from(held.0) >= bounty.steps.len() {
                self.finish_quest(&bounty.id);
            }
        }
    }

    /// Finishes a quest by its id and gives its Atheric, once a character: kept as found, outside any haul, stowed
    /// with its slot's carried else in the vault. The one call a hidden mission makes. Whether it was given.
    pub fn finish_quest(&mut self, id: &str) -> bool {
        let Some(bounty) = bounties().iter().find(|bounty| bounty.id == id) else { return false };
        let record = &mut self.atheric_bounties;
        if !record.finished.insert(bounty.id.clone()) {
            return false;
        }
        record.held.remove(&bounty.id);
        record.pieces.remove(&bounty.id);
        record.isles.remove(&bounty.id);
        record.rolled.remove(&bounty.id);
        let Some(named) = crate::catalogue::catalogue().named(&bounty.item) else { return true };
        let item = crate::vestige::named_item(0, named, named.kind.slot());
        // Kept as itself, never into a haul nor a Vestige, which opens to no quest's item: the quest is done, so the
        // vault keeps it over its limit if it must.
        if let Some(item) = self.stow(item) {
            let id = self.take_id();
            self.items.insert(id, (crate::Item { id, ..item }, crate::At::Vault));
        }
        true
    }
}

/// The step a held quest is at.
fn held_step<'q>(record: &Bounties, bounty: &'q Bounty) -> Option<&'q Step> {
    record.held.get(&bounty.id).and_then(|(step, _)| bounty.steps.get(usize::from(*step)))
}

#[path = "atheric_problems.rs"]
mod atheric_problems;
pub use atheric_problems::problems;

#[cfg(test)]
#[path = "atheric_bounty_tests.rs"]
mod atheric_bounty_tests;

#[cfg(test)]
#[path = "atheric_quest_tests.rs"]
mod atheric_quest_tests;
