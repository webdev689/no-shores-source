//! Triumphs and titles, after Destiny 2's seals: each title in `content/gear/triumphs.json` holds triumphs, each a
//! task counting the moments the rules name (`Moment`), and is kept for ever the moment every one is done. A player
//! wears one title or none. The Compendium's record (`collected`) lives here too: every rolled piece, named piece and
//! material a character has held, kept from the first time, so selling or spending loses nothing.

use crate::asks::{Done, Refusal};
use crate::character::Character;
use crate::item::Item;
use crate::kinds::Kind;
use crate::rarity::Rarity;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

/// A triumph as the file holds it: the moment it counts, the values each of the moment's fields must be one of
/// (`when`), how many it takes, and with `distinct` the field whose each different value counts once.
#[derive(Clone, Debug, Deserialize)]
pub struct TriumphDef {
    pub id: String,
    pub name: String,
    pub moment: String,
    #[serde(default)]
    pub when: BTreeMap<String, Vec<String>>,
    pub target: u32,
    #[serde(default)]
    pub distinct: Option<String>,
}

/// A title, its seal and its triumphs.
#[derive(Clone, Debug, Deserialize)]
pub struct TitleDef {
    pub id: String,
    pub title: String,
    pub triumphs: Vec<TriumphDef>,
}

#[derive(Deserialize)]
struct TriumphsFile {
    titles: Vec<TitleDef>,
}

/// Every title, in `content/gear/triumphs.json`'s order, which the wire numbers them by.
///
/// # Panics
/// Never for the file in the repository: its test reads it.
#[must_use]
pub fn titles() -> &'static [TitleDef] {
    static TITLES: OnceLock<Vec<TitleDef>> = OnceLock::new();
    TITLES.get_or_init(|| {
        let file: TriumphsFile = serde_json::from_str(include_str!("../../../content/gear/triumphs.json"))
            .expect("content/gear/triumphs.json reads: its test says so");
        file.titles
    })
}

/// Every triumph, title by title in the file's order, which the wire's progress follows.
pub fn triumphs() -> impl Iterator<Item = &'static TriumphDef> {
    titles().iter().flat_map(|title| title.triumphs.iter())
}

/// A triumph by its id.
#[must_use]
pub fn triumph(id: &str) -> Option<&'static TriumphDef> {
    triumphs().find(|triumph| triumph.id == id)
}

/// A character's progress on a triumph by its id; 0 for one the file does not hold.
#[must_use]
pub fn progress_of(character: &Character, id: &str) -> u32 {
    triumph(id).map_or(0, |triumph| character.progress(triumph))
}

/// A title's number, from its id.
#[must_use]
pub fn number_of(id: &str) -> Option<u8> {
    titles().iter().position(|title| title.id == id).and_then(|at| u8::try_from(at).ok())
}

/// Something done that a triumph may count: its kind (`felled`, `run`, `seal`, ...) and its fields, each a name and
/// its value. A field the moment does not have matches no `when` naming it.
#[derive(Clone, Copy, Debug)]
pub struct Moment<'a> {
    pub kind: &'a str,
    pub fields: &'a [(&'a str, &'a str)],
}

impl<'a> Moment<'a> {
    #[must_use]
    pub const fn new(kind: &'a str, fields: &'a [(&'a str, &'a str)]) -> Self {
        Self { kind, fields }
    }

    /// A field's value, if the moment has it.
    #[must_use]
    pub fn field(&self, name: &str) -> Option<&'a str> {
        self.fields.iter().find(|(field, _)| *field == name).map(|(_, value)| *value)
    }
}

impl TriumphDef {
    /// Whether a moment is one this triumph counts: of its kind, and each field it names one of its values.
    #[must_use]
    pub fn counts(&self, moment: &Moment<'_>) -> bool {
        self.moment == moment.kind
            && self
                .when
                .iter()
                .all(|(field, values)| moment.field(field).is_some_and(|value| values.iter().any(|it| it == value)))
    }
}

/// A triumph's progress as kept: a count, or the values seen of its `distinct` field.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(untagged)]
pub enum Progress {
    Count(u32),
    Seen(BTreeSet<String>),
}

impl Progress {
    fn amount(&self) -> u32 {
        match self {
            Progress::Count(count) => *count,
            Progress::Seen(seen) => u32::try_from(seen.len()).unwrap_or(u32::MAX),
        }
    }

    /// The two together, never less than either: counts by the higher, values seen by both.
    fn merged(self, other: &Progress) -> Progress {
        match (self, other) {
            (Progress::Count(mine), Progress::Count(theirs)) => Progress::Count(mine.max(*theirs)),
            (Progress::Seen(mut mine), Progress::Seen(theirs)) => {
                mine.extend(theirs.iter().cloned());
                Progress::Seen(mine)
            }
            (mine, theirs) => {
                if mine.amount() >= theirs.amount() {
                    mine
                } else {
                    theirs.clone()
                }
            }
        }
    }
}

/// The weapon and armour sources the Compendium counts a rolled piece's kind from; a faction's pieces are all named.
const COLLECTED_SOURCES: [crate::source::Source; 6] = {
    use crate::source::Source;
    [Source::World, Source::Dungeon, Source::Elite, Source::Abyss, Source::Sea, Source::Breach]
};

/// The keys serde writes for each kind, source and rarity, by its number: made once, as the record is kept on every
/// kill and ask.
struct Keys {
    kinds: Vec<String>,
    sources: Vec<String>,
    rarities: Vec<String>,
}

fn keys() -> &'static Keys {
    static KEYS: OnceLock<Keys> = OnceLock::new();
    KEYS.get_or_init(|| {
        let most = Kind::ALL.iter().map(|kind| *kind as u8).max().unwrap_or_default();
        let kinds = (0..=most).map(|number| Kind::from_number(number).map(key_of).unwrap_or_default());
        let sources = crate::source::Source::ALL.map(key_of).into();
        Keys { kinds: kinds.collect(), sources, rarities: Rarity::ALL.map(key_of).into() }
    })
}

/// A name as serde writes it.
fn key_of(value: impl Serialize) -> String {
    serde_json::to_value(value).ok().and_then(|value| value.as_str().map(str::to_owned)).unwrap_or_default()
}

/// Writes the Compendium's key for an item held into `key`, answering whether it has one: `named:<id>` for a named
/// piece, `module:<kind>:<rarity>` for a ship's module, and `item:<source>:<kind>` for a rolled weapon or armour piece
/// at Magic or above.
fn item_key(item: &Item, key: &mut String) -> bool {
    let keys = keys();
    let kind = keys.kinds[item.kind as usize].as_str();
    let parts = if let Some(named) = &item.named {
        ["named:", named.as_str(), "", ""]
    } else if item.kind.module() {
        ["module:", kind, ":", keys.rarities[item.rarity as usize].as_str()]
    } else if (item.kind.weapon() || item.kind.armour())
        && item.rarity >= Rarity::Magic
        && COLLECTED_SOURCES.contains(&item.source)
    {
        ["item:", keys.sources[item.source as usize].as_str(), ":", kind]
    } else {
        return false;
    };
    parts.iter().for_each(|part| key.push_str(part));
    true
}

impl Character {
    /// A triumph's progress, up to its target: a `lore` one the chapters found of its books.
    #[must_use]
    pub fn progress(&self, triumph: &TriumphDef) -> u32 {
        let amount = if triumph.moment == "lore" {
            let books = triumph.when.get("book").map(Vec::as_slice).unwrap_or_default();
            let of_book =
                |key: &&String| books.iter().any(|book| key.split_once('/').is_some_and(|(of, _)| of == book));
            u32::try_from(self.lore.iter().filter(of_book).count()).unwrap_or(u32::MAX)
        } else {
            self.triumphs.get(&triumph.id).map_or(0, Progress::amount)
        };
        amount.min(triumph.target)
    }

    /// Counts a moment toward every triumph it matches, up to each one's target; then keeps any title it completes.
    pub fn count(&mut self, moment: &Moment<'_>) {
        for triumph in triumphs().filter(|triumph| triumph.counts(moment)) {
            self.add_progress(triumph, moment);
        }
        self.keep_titles_due();
    }

    /// One moment's progress on a triumph.
    fn add_progress(&mut self, triumph: &TriumphDef, moment: &Moment<'_>) {
        let target = triumph.target;
        match &triumph.distinct {
            Some(field) => {
                let Some(value) = moment.field(field) else { return };
                let entry = self.triumphs.entry(triumph.id.clone()).or_insert_with(|| Progress::Seen(BTreeSet::new()));
                // A triumph counting values seen keeps no count: one kept as a count starts again as values seen.
                if matches!(entry, Progress::Count(_)) {
                    *entry = Progress::Seen(BTreeSet::new());
                }
                if let Progress::Seen(seen) = entry
                    && (seen.len() as u64) < u64::from(target)
                {
                    seen.insert(value.to_owned());
                }
            }
            None => {
                let entry = self.triumphs.entry(triumph.id.clone()).or_insert(Progress::Count(0));
                if let Progress::Seen(seen) = entry {
                    *entry = Progress::Count(u32::try_from(seen.len()).unwrap_or(u32::MAX));
                }
                if let Progress::Count(count) = entry {
                    *count = count.saturating_add(1).min(target);
                }
            }
        }
    }

    /// Keeps each title whose triumphs are all done, for ever.
    pub(crate) fn keep_titles_due(&mut self) {
        for title in titles() {
            if !self.titles.contains(&title.id)
                && title.triumphs.iter().all(|triumph| self.progress(triumph) >= triumph.target)
            {
                self.titles.push(title.id.clone());
            }
        }
    }

    /// What the game kept before triumphs counts as a character is read: each Breach's Steward laid to rest at a tier
    /// (`story.breaches`), each house's quest finished (`quests.places`) and each kind of fish landed (`catches`), once
    /// each. A count is raised to what the record holds, never added to, so a character read again counts nothing
    /// twice. Then any title it, or the lore, completes is kept.
    pub(crate) fn count_kept(&mut self) {
        let won: Vec<[(&'static str, &'static str); 3]> = crate::breach::BREACHES
            .iter()
            .flat_map(|breach| crate::breach::Tier::ALL.map(|tier| (breach, tier)))
            .filter(|(breach, tier)| self.breach_won(breach, *tier))
            .filter_map(|(breach, tier)| {
                Some([("breach", breach.id), ("tier", tier.key()), ("find", breach.encounters.last()?.key)])
            })
            .collect();
        let finished: Vec<String> =
            self.quests.places.iter().filter(|(_, place)| place.done).map(|(quest, _)| quest.clone()).collect();
        let quests_done: Vec<[(&str, &str); 1]> = finished.iter().map(|quest| [("quest", quest.as_str())]).collect();
        let landed: Vec<[(&str, &str); 1]> = fishing::fish()
            .iter()
            .enumerate()
            .filter(|(kind, _)| self.catches.count(*kind) > 0 || self.catches.biggest(*kind) > 0)
            .map(|(_, fish)| [("fish", fish.id.as_str())])
            .collect();
        let kept: Vec<Moment<'_>> = won
            .iter()
            .map(|fields| Moment::new("breach", fields))
            .chain(quests_done.iter().map(|fields| Moment::new("house_quest", fields)))
            .chain(landed.iter().map(|fields| Moment::new("fish", fields)))
            .collect();
        for triumph in triumphs().filter(|_| !kept.is_empty()) {
            let counted: Vec<&Moment<'_>> = kept.iter().filter(|moment| triumph.counts(moment)).collect();
            if triumph.distinct.is_some() {
                for moment in counted {
                    self.add_progress(triumph, moment);
                }
            } else if !counted.is_empty() {
                let held = u32::try_from(counted.len()).unwrap_or(u32::MAX);
                let count = held.max(self.progress(triumph)).min(triumph.target);
                self.triumphs.insert(triumph.id.clone(), Progress::Count(count));
            }
        }
        self.keep_titles_due();
    }

    /// Adds to the Compendium's record everything held now.
    pub(crate) fn collect_due(&mut self) {
        let keys = self.held_keys();
        self.collected.extend(keys);
    }

    /// The Compendium's keys of everything held now that its record lacks: each piece's, and each material's held at
    /// all. Each key is written into one buffer and made its own only when new, as this runs on every kill and ask.
    pub(crate) fn held_keys(&self) -> Vec<String> {
        let held = &self.materials;
        let ship = &held.ship;
        let amounts = [
            ("aurem", held.aurem),
            ("shapes", u32::from(held.shapes)),
            ("weapon_fragments", u32::from(held.weapon_fragments)),
            ("armor_fragments", u32::from(held.armor_fragments)),
            ("weapon_essence", u32::from(held.weapon_essence)),
            ("armor_essence", u32::from(held.armor_essence)),
            ("fruit", u32::from(held.fruit)),
            ("ship:timber", u32::from(ship.timber)),
            ("ship:canvas", u32::from(ship.canvas)),
            ("ship:iron", u32::from(ship.iron)),
            ("ship:heartwood", u32::from(ship.heartwood)),
        ];
        let resources = crate::catalogue::catalogue().resources.iter().zip(&held.resources);
        let (mut new, mut key) = (Vec::new(), String::new());
        let mut keep = |key: &mut String| {
            if !self.collected.contains(key.as_str()) {
                new.push(key.clone());
            }
            key.clear();
        };
        for (name, _) in amounts.iter().filter(|(_, amount)| *amount > 0) {
            key.push_str("material:");
            key.push_str(name);
            keep(&mut key);
        }
        for (resource, _) in resources.filter(|(_, held)| **held > 0) {
            key.push_str("material:resource:");
            key.push_str(&resource.id);
            keep(&mut key);
        }
        for (item, _) in self.items.values() {
            if item_key(item, &mut key) {
                keep(&mut key);
            }
        }
        new
    }

    /// Takes forward the triumphs, titles and Compendium record `other` holds that this does not.
    pub(crate) fn carry_records_forward(&mut self, other: &Self) {
        for (id, theirs) in &other.triumphs {
            let merged = match self.triumphs.remove(id) {
                Some(mine) => mine.merged(theirs),
                None => theirs.clone(),
            };
            self.triumphs.insert(id.clone(), merged);
        }
        for title in &other.titles {
            if !self.titles.contains(title) {
                self.titles.push(title.clone());
            }
        }
        self.collected.extend(other.collected.iter().cloned());
        self.keep_titles_due();
    }

    /// Wears a title kept, by its number plus one; 0 takes the one worn off.
    pub(crate) fn wear_title(&mut self, title: u8) -> Result<Option<Done>, Refusal> {
        let Some(number) = title.checked_sub(1) else {
            self.title.clear();
            return Ok(None);
        };
        let def = titles().get(usize::from(number)).ok_or(Refusal::NotKept)?;
        if !self.titles.contains(&def.id) {
            return Err(Refusal::NotKept);
        }
        self.title.clone_from(&def.id);
        Ok(None)
    }
}

#[cfg(test)]
#[path = "triumphs_tests.rs"]
mod triumphs_tests;
