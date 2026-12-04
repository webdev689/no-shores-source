//! The life skills, after DFO Online's professions: Forestry, Quarrying, Gathering and Fishing, each worked with a tool
//! of its own and each from level 0 to 100. A gather draws a material from its place's table
//! (`content/lifeskills/tables.json`), the rarer ones likelier the higher the skill; gives more of it the higher the
//! skill and for a clean act; pays the skill its XP; and may turn up Aurem, a Vestige or a piece of gear.

use crate::catalogue::catalogue;
use crate::character::{Character, Stuff, Vestige};
use crate::dice::{Dice, Purpose};
use crate::errand::Material;
use crate::ship::materials::ShipMaterial;
use crate::source::Source;
use serde::Deserialize;
use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

/// A life skill. The numbers are its place among a character's skills and on the wire.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Skill {
    Forestry = 0,
    Quarrying = 1,
    Gathering = 2,
    Fishing = 3,
}

/// What a skill works: a tree, a vein of ore, a stand of flora, or water.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Worked {
    Tree,
    Ore,
    Flora,
    Water,
}

/// A skill's highest level, and the XP that reaches it, past which none is kept.
pub const LEVEL_MOST: u8 = 100;
pub const XP_MOST: u32 = 100_000;
/// The level each rank begins at, and the word it is said by.
pub const RANKS: [(u8, &str); 5] =
    [(0, "Novice"), (25, "Apprentice"), (50, "Journeyman"), (75, "Expert"), (100, "Master")];
/// The XP a gather pays for each tier of the material it got.
pub const TIER_XP: u32 = 15;
/// A gather's chances of Aurem, a Vestige and a piece of gear: each its chance at level 0 and what level 100 adds.
pub const AUREM_CHANCE: [f64; 2] = [0.12, 0.08];
pub const VESTIGE_CHANCE: [f64; 2] = [0.02, 0.03];
pub const ITEM_CHANCE: [f64; 2] = [0.005, 0.015];
/// The Aurem a gather finds, least and most, each as likely, before the skill's level raises it.
pub const AUREM: [u32; 2] = [3, 9];
/// A Minor's rank, whose colours a gather's Vestige and piece of gear come in.
const MINOR: u8 = 1;
/// The stream a gather's Vestige and piece of gear are rolled on, apart from a kill's in the same tick.
const FINDS_STREAM: u64 = 0x6761_7468;
/// The most a material is weighed at in the tables' file.
const WEIGHT_MOST: u32 = 1_000;

impl Skill {
    pub const ALL: [Self; 4] = [Self::Forestry, Self::Quarrying, Self::Gathering, Self::Fishing];

    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::Forestry => "Forestry",
            Self::Quarrying => "Quarrying",
            Self::Gathering => "Gathering",
            Self::Fishing => "Fishing",
        }
    }

    /// The tool it is worked with.
    #[must_use]
    pub fn tool(self) -> &'static str {
        match self {
            Self::Forestry => "woodaxe",
            Self::Quarrying => "pickaxe",
            Self::Gathering => "sickle",
            Self::Fishing => "rod",
        }
    }

    #[must_use]
    pub fn works(self) -> Worked {
        match self {
            Self::Forestry => Worked::Tree,
            Self::Quarrying => Worked::Ore,
            Self::Gathering => Worked::Flora,
            Self::Fishing => Worked::Water,
        }
    }

    /// The materials it gives, by their ids: an island's resource by the catalogue's, the ship's by their own.
    #[must_use]
    pub fn materials(self) -> &'static [&'static str] {
        match self {
            Self::Forestry => &["heartwood_resin", "timber", "windthistle"],
            Self::Quarrying => &["iron", "cairn_iron", "sunstone", "rimecrystal", "brineglass"],
            Self::Gathering => &["goldgrass_seed", "mistbloom", "canvas"],
            Self::Fishing => &["bog_pearl"],
        }
    }

    /// The skill whose material `id` is, if any.
    #[must_use]
    pub fn of_material(id: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|skill| skill.materials().contains(&id))
    }
}

impl Worked {
    /// How much one gather gives, least and most, each as likely, before the skill's level and a clean act raise it.
    #[must_use]
    pub fn yields(self) -> [u16; 2] {
        match self {
            Self::Tree => [2, 4],
            Self::Ore => [2, 3],
            Self::Flora => [1, 3],
            Self::Water => [1, 2],
        }
    }

    /// The XP one gather pays before its material's tier and a clean act raise it.
    #[must_use]
    pub fn xp(self) -> u32 {
        match self {
            Self::Tree => 30,
            Self::Ore => 35,
            Self::Flora => 25,
            Self::Water => 45,
        }
    }
}

/// The XP a skill's level takes in all: ten times its square, so each level takes longer than the last.
#[must_use]
pub fn xp_for(level: u8) -> u32 {
    10 * u32::from(level.min(LEVEL_MOST)).pow(2)
}

/// A skill's level at its XP: the highest whose XP it holds.
#[must_use]
pub fn level(xp: u32) -> u8 {
    u8::try_from((xp.min(XP_MOST) / 10).isqrt()).unwrap_or(LEVEL_MOST).min(LEVEL_MOST)
}

/// The XP still to earn to the next level; none at the highest.
#[must_use]
pub fn to_next(xp: u32) -> u32 {
    let level = level(xp);
    if level >= LEVEL_MOST { 0 } else { xp_for(level + 1) - xp }
}

/// The word a level's rank is said by.
#[must_use]
pub fn rank(level: u8) -> &'static str {
    RANKS.iter().rev().find(|(from, _)| level >= *from).map_or(RANKS[0].1, |(_, word)| word)
}

/// How many a gather of `base` gives for sure at the skill's `level`, the act `clean` or not, and the chance of one
/// more: `base` times one and the level's share, times 1.25 for a clean act, its fraction the chance.
#[must_use]
pub fn yielded(base: u16, level: u8, clean: bool) -> (u16, f64) {
    // In 400ths: the level in hundredths, and a clean act in quarters.
    let scaled = u32::from(base) * (100 + u32::from(level.min(LEVEL_MOST))) * if clean { 5 } else { 4 };
    (u16::try_from(scaled / 400).unwrap_or(u16::MAX), f64::from(scaled % 400) / 400.0)
}

/// The XP a gather pays for working this, a material of `tier` got, the act `clean` or not: half again when clean.
#[must_use]
pub fn gather_xp(worked: Worked, tier: u8, clean: bool) -> u32 {
    let xp = worked.xp() + TIER_XP * u32::from(tier);
    if clean { xp * 3 / 2 } else { xp }
}

/// A chance at the skill's `level`: its first at level 0, grown by its share of the second.
#[must_use]
pub fn chance_at(chance: [f64; 2], level: u8) -> f64 {
    chance[0] + chance[1] * f64::from(level.min(LEVEL_MOST)) / 100.0
}

/// A material a place gives, its weight at level 0 and its tier: 0 the skill's ship material, 1 the island's own
/// resource, 2 another island's, each rarer than the one before.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Drawn {
    pub material: Material,
    pub weight: u32,
    pub tier: u8,
}

/// What a place's nodes give: the island it is of, by its continent's id, and each skill's materials in
/// `Skill::ALL`'s order, never none.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Table {
    island: String,
    skills: [Vec<Drawn>; 4],
}

impl Table {
    #[must_use]
    pub fn island(&self) -> &str {
        &self.island
    }

    /// What a skill draws from here.
    #[must_use]
    pub fn of(&self, skill: Skill) -> &[Drawn] {
        &self.skills[skill as usize]
    }

    /// This table with the materials `left_out` names left out of `skill`'s draw, as though they weighed nothing.
    #[must_use]
    pub fn without(&self, skill: Skill, left_out: impl Fn(Material) -> bool) -> Self {
        let mut table = self.clone();
        table.skills[skill as usize].retain(|drawn| !left_out(drawn.material));
        table
    }

    /// A skill's weights at its `level`, in hundredths: each times one and its tier's share of the level, so at 100
    /// the island's own resource is drawn twice as often against the ship's material, another island's three times.
    #[must_use]
    pub fn weights(&self, skill: Skill, level: u8) -> Vec<u32> {
        let level = u32::from(level.min(LEVEL_MOST));
        self.of(skill).iter().map(|drawn| drawn.weight * (100 + u32::from(drawn.tier) * level)).collect()
    }
}

/// Every place's table, by its key: each island by its continent's id, and each region its own.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Tables(BTreeMap<String, Table>);

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct TablesFile {
    islands: BTreeMap<String, PlaceFile>,
    regions: BTreeMap<String, PlaceFile>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct PlaceFile {
    #[serde(default)]
    island: Option<String>,
    forestry: BTreeMap<String, u32>,
    quarrying: BTreeMap<String, u32>,
    gathering: BTreeMap<String, u32>,
    fishing: BTreeMap<String, u32>,
}

impl Tables {
    /// The tables from their file's text.
    ///
    /// # Errors
    ///
    /// The first thing the rules cannot draw from, said in a line: an island of the catalogue with no table, a place
    /// no island the catalogue knows, a material no skill gives or another skill's, a weight of none or past
    /// `WEIGHT_MOST`, a skill that gives nothing, or a file not of the tables' shape.
    pub fn parse(text: &str) -> Result<Self, String> {
        let file: TablesFile = serde_json::from_str(text).map_err(|error| error.to_string())?;
        let islands: BTreeSet<&str> = catalogue().resources.iter().map(|found| found.continent.as_str()).collect();
        if let Some(missing) = islands.iter().find(|island| !file.islands.contains_key(**island)) {
            return Err(format!("{missing} has no table"));
        }
        let mut tables = BTreeMap::new();
        for (key, place) in file.islands {
            if !islands.contains(key.as_str()) || place.island.is_some() {
                return Err(format!("{key} is no island the catalogue knows, or an island naming another"));
            }
            let table = place.table(&key, key.clone())?;
            tables.insert(key, table);
        }
        for (key, place) in file.regions {
            let island = place.island.clone().unwrap_or_default();
            if !islands.contains(island.as_str()) || tables.contains_key(&key) {
                return Err(format!("region {key} names no island the catalogue knows, or an island's own key"));
            }
            let table = place.table(&key, island)?;
            tables.insert(key, table);
        }
        Ok(Self(tables))
    }

    /// A place's table, by an island's continent id or a region's key.
    #[must_use]
    pub fn of(&self, place: &str) -> Option<&Table> {
        self.0.get(place)
    }

    /// A place's key as the tables hold it, by an island's continent id or a region's key: none for one with no table.
    #[must_use]
    pub fn key(&self, place: &str) -> Option<&str> {
        self.0.get_key_value(place).map(|(key, _)| key.as_str())
    }
}

impl PlaceFile {
    /// The table of the place `key`, of `island`.
    fn table(&self, key: &str, island: String) -> Result<Table, String> {
        let written = [&self.forestry, &self.quarrying, &self.gathering, &self.fishing];
        let mut skills: [Vec<Drawn>; 4] = Default::default();
        for (skill, weights) in Skill::ALL.into_iter().zip(written) {
            for (id, &weight) in weights {
                let material = material_of(id).filter(|_| skill.materials().contains(&id.as_str()));
                let Some(material) = material else {
                    let owner = Skill::of_material(id);
                    let whose = owner.map_or("no skill's".to_owned(), |other| format!("{}'s", other.name()));
                    return Err(format!("{key}: {} gives {id}, {whose} material", skill.name()));
                };
                if !(1..=WEIGHT_MOST).contains(&weight) {
                    return Err(format!("{key}: {id} weighs {weight}, not 1 to {WEIGHT_MOST}"));
                }
                skills[skill as usize].push(Drawn { material, weight, tier: tier_of(material, &island) });
            }
            if skills[skill as usize].is_empty() {
                return Err(format!("{key}: {} gives nothing", skill.name()));
            }
        }
        Ok(Table { island, skills })
    }
}

/// A material by its id: an island's resource by the catalogue's, or the ship's Timber, Canvas or Iron.
fn material_of(id: &str) -> Option<Material> {
    match id {
        "timber" => Some(Material::Ship(ShipMaterial::Timber)),
        "canvas" => Some(Material::Ship(ShipMaterial::Canvas)),
        "iron" => Some(Material::Ship(ShipMaterial::Iron)),
        _ => catalogue().resource_index(id).map(Material::Island),
    }
}

/// A material's id, as the tables and the triumphs name it.
#[must_use]
pub fn id_of(material: Material) -> &'static str {
    match material {
        Material::Island(resource) => catalogue().resources.get(resource).map_or("", |found| found.id.as_str()),
        Material::Ship(_) => material.name(),
    }
}

/// A material's tier on `island`: the ship's 0, the island's own resource 1, another island's 2.
fn tier_of(material: Material, island: &str) -> u8 {
    match material {
        Material::Ship(_) => 0,
        Material::Island(resource)
            if catalogue().resources.get(resource).is_some_and(|found| found.continent == island) =>
        {
            1
        }
        Material::Island(_) => 2,
    }
}

/// The tables built into the rules, read once.
///
/// # Panics
///
/// When `content/lifeskills/tables.json` is spoiled, saying how; never for the file in the repository, which
/// `the_tables_file_reads_whole_each_island_and_the_beacon_shore_written_by_the_rule` reads.
#[must_use]
pub fn tables() -> &'static Tables {
    static READ: OnceLock<Tables> = OnceLock::new();
    READ.get_or_init(|| {
        Tables::parse(include_str!("../../../content/lifeskills/tables.json"))
            .unwrap_or_else(|problem| panic!("content/lifeskills/tables.json: {problem}"))
    })
}

/// A place's table, by an island's continent id or a region's key.
#[must_use]
pub fn table(place: &str) -> Option<&'static Table> {
    tables().of(place)
}

/// What one gather gave its player: the material drawn, how much the gather gave and how much was taken under the
/// stock's most, the XP it paid the skill and the skill's level before and after, the Aurem found, and the Vestiges to
/// be thrown out before them as a kill's are. A piece of gear found is kept, or set aside while `laying`.
#[derive(Clone, Debug, PartialEq)]
pub struct Gathered {
    pub material: Material,
    pub amount: u16,
    pub taken: u16,
    pub xp: u32,
    pub levels: [u8; 2],
    pub aurem: u32,
    pub vestiges: Vec<Vestige>,
}

impl Character {
    /// A skill's level, by its XP.
    #[must_use]
    pub fn skill_level(&self, skill: Skill) -> u8 {
        level(self.skills[skill as usize])
    }

    /// Gathers with `skill` at a place of `table`, the act `clean` or not, where foes stand at `band_level` (the level
    /// a piece of gear found comes at), in `source`'s content: draws a material by the weights at the skill's level,
    /// pays what it gives under the stock's most (an island's resource into a dive's haul, as any find), pays the
    /// skill its XP, and rolls Aurem, a Vestige and a piece of gear, each apart. None where the table gives nothing.
    pub fn gather_by_skill(
        &mut self,
        skill: Skill,
        table: &Table,
        clean: bool,
        (band_level, source): (u8, Source),
        dice: &Dice,
    ) -> Option<Gathered> {
        let before = self.skill_level(skill);
        let drawn = *table.of(skill).get(dice.weighted(Purpose::Gather, 0, &table.weights(skill, before)))?;
        let [least, most] = skill.works().yields();
        let base = least + u16::try_from(dice.pick(Purpose::Gather, 1, usize::from(most - least) + 1)).unwrap_or(0);
        let (whole, more) = yielded(base, before, clean);
        let amount = whole + u16::from(dice.roll(Purpose::Gather, 2) < more);
        let taken = match drawn.material {
            Material::Island(resource) => self.find_material(Stuff::Resource(resource), amount),
            Material::Ship(ship) => self.materials.ship.add(ship, amount),
        };
        self.count(&crate::triumphs::Moment::new("gathered", &[("resource", id_of(drawn.material))]));
        let xp = gather_xp(skill.works(), drawn.tier, clean);
        let held = &mut self.skills[skill as usize];
        *held = held.saturating_add(xp).min(XP_MOST);
        let aurem = if dice.roll(Purpose::Gather, 3) < chance_at(AUREM_CHANCE, before) {
            let [least, most] = AUREM;
            let found = least + u32::try_from(dice.pick(Purpose::Gather, 4, (most - least + 1) as usize)).unwrap_or(0);
            libm::round(f64::from(found) * (1.0 + f64::from(before) / 100.0)) as u32
        } else {
            0
        };
        self.materials.add_aurem(aurem);
        let chances = (chance_at(VESTIGE_CHANCE, before), chance_at(ITEM_CHANCE, before));
        let vestiges = self.loot(chances, MINOR, band_level, source, &Dice { seed: dice.seed ^ FINDS_STREAM, ..*dice });
        self.collect_due();
        Some(Gathered {
            material: drawn.material,
            amount,
            taken,
            xp,
            levels: [before, self.skill_level(skill)],
            aurem,
            vestiges,
        })
    }
}

/// Each skill's XP as a kept character holds it, read so that no save fails on it: the first four numbers, each within
/// `XP_MOST`, any missing or unreadable read as none.
///
/// # Errors
///
/// None the deserializer gives: any value is read.
pub fn kept_xp<'de, D: serde::Deserializer<'de>>(deserializer: D) -> Result<[u32; 4], D::Error> {
    let kept = serde_json::Value::deserialize(deserializer)?;
    let numbers = kept.as_array().map(Vec::as_slice).unwrap_or_default();
    let read = |place: usize| numbers.get(place).and_then(serde_json::Value::as_u64).unwrap_or(0);
    Ok(std::array::from_fn(|place| u32::try_from(read(place).min(u64::from(XP_MOST))).unwrap_or(XP_MOST)))
}

/// Whether no skill has earned any XP, so a save need not hold them.
#[must_use]
pub fn none_earned(skills: &[u32; 4]) -> bool {
    skills.iter().all(|xp| *xp == 0)
}

#[cfg(test)]
#[path = "skills_tests.rs"]
mod skills_tests;
