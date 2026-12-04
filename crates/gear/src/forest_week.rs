//! What a character keeps of a hub town's forest's week beside their trip, so it lasts past the trip until the week
//! turns: the dead they searched, block by block, so each body is searched once a week; the notes whose questline they
//! began, so each begins one once; the questline under way, one at a time; and the nodes worked today, each spent for
//! them until the day turns, as a sea island's are (`crate::activity`). A questline begun by a note at a block's
//! depth leads two blocks deeper, to a marked body to search, then two more, to a cache to open. A body searched pays
//! from the region's tables (`skills::Table`): one time in ten one of all its materials by their weights, ship
//! materials among them, as much of it as a gather at level 0 gives; and a gather's chances at level 0 of Aurem, a
//! Vestige and a piece of gear. A cache pays a material drawn so, one time in ten too, and Aurem by its block's depth.

use crate::character::{Character, Stuff, UnknownKeys, Vestige};
use crate::dice::{Dice, Purpose};
use crate::errand::Material;
use crate::finds::MATERIAL_CHANCE;
use crate::skills::{AUREM, AUREM_CHANCE, Drawn, ITEM_CHANCE, Skill, Table, VESTIGE_CHANCE, chance_at};
use crate::source::Source;
use serde::{Deserialize, Serialize};

/// How many blocks deeper than its note a questline's marked body stands, and its cache.
pub const MARKED_DEEPER: u32 = 2;
pub const CACHE_DEEPER: u32 = 4;
/// The Aurem a questline's cache pays for each depth of the block it stands in.
pub const CACHE_AUREM_A_DEPTH: u32 = 10;
/// A Minor's rank, whose colours a body's Vestige and piece of gear come in, as a gather's.
const MINOR: u8 = 1;
/// The stream a body's Vestige and piece of gear are rolled on, apart from its material's draw.
const LOOT_STREAM: u64 = 0x6465_6164;

/// A block of a hub town's forest: its hub town's node id, the week of its forest and its depth.
pub type Block<'named> = (&'named str, u64, u32);

/// A hub town's forest's week as the character keeps it.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
pub struct ForestWeek {
    pub hub: String,
    pub week: u64,
    /// The dead searched, each its block's depth and its number among the block's dead.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub searched: Vec<[u32; 2]>,
    /// The notes whose questline began, each its block's depth and its number among the block's dead.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub begun: Vec<[u32; 2]>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub questline: Option<Questline>,
    /// The day nodes were last worked, and each worked that day, its block's depth and its number among the block's
    /// nodes.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub gathered: Option<(u64, Vec<[u32; 2]>)>,
    #[serde(flatten)]
    pub unknown: UnknownKeys,
}

/// A questline under way: the depth of the block whose note began it, and the step it is at.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
pub struct Questline {
    pub from: u32,
    pub step: Step,
}

/// A questline's step: the marked body to search, then the cache to open.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Step {
    Marked,
    Cache,
}

impl Questline {
    /// The depth of the block its step stands in.
    #[must_use]
    pub fn at(&self) -> u32 {
        self.from.saturating_add(match self.step {
            Step::Marked => MARKED_DEEPER,
            Step::Cache => CACHE_DEEPER,
        })
    }
}

/// What a body searched or a cache opened gave its player: the material drawn (none nine times in ten), how much it
/// gave and how much was taken under the stock's most, the Aurem found, and the Vestiges to be thrown out before them
/// as a kill's are.
#[derive(Clone, Debug, PartialEq)]
pub struct DeadFound {
    pub material: Option<Material>,
    pub amount: u16,
    pub taken: u16,
    pub aurem: u32,
    pub vestiges: Vec<Vestige>,
}

impl Character {
    /// The record of `hub`'s forest of `week`; none kept of it.
    #[must_use]
    pub fn forest_week(&self, hub: &str, week: u64) -> Option<&ForestWeek> {
        self.forest.as_ref().filter(|kept| kept.hub == hub && kept.week == week)
    }

    /// The record of `hub`'s forest of `week`, begun afresh in place of another forest's or week's.
    fn forest_week_mut(&mut self, hub: &str, week: u64) -> &mut ForestWeek {
        let kept = self.forest.take().filter(|kept| kept.hub == hub && kept.week == week);
        self.forest.insert(kept.unwrap_or_else(|| ForestWeek { hub: hub.to_owned(), week, ..ForestWeek::default() }))
    }

    /// The questline under way in `hub`'s forest of `week`.
    #[must_use]
    pub fn questline(&self, hub: &str, week: u64) -> Option<Questline> {
        self.forest_week(hub, week).and_then(|kept| kept.questline)
    }

    /// Whether the `dead`th body of a block was searched this week.
    #[must_use]
    pub fn dead_searched(&self, (hub, week, depth): Block<'_>, dead: u32) -> bool {
        self.forest_week(hub, week).is_some_and(|kept| kept.searched.contains(&[depth, dead]))
    }

    /// The nodes of a block worked on `day`, by their numbers among its nodes: none on another day.
    #[must_use]
    pub fn forest_gathered(&self, (hub, week, depth): Block<'_>, day: u64) -> Vec<u8> {
        let today = self.forest_week(hub, week).and_then(|kept| kept.gathered.as_ref()).filter(|(on, _)| *on == day);
        let nodes = today.map(|(_, nodes)| nodes.iter().filter(|[at, _]| *at == depth)).into_iter().flatten();
        nodes.filter_map(|&[_, node]| u8::try_from(node).ok()).collect()
    }

    /// Notes the `node`th of a block's nodes worked on `day`, begun afresh first when `day` is later than the one kept;
    /// never turned back, so a room whose clock is a few seconds behind keeps it with the later day's.
    pub fn gather_in_forest(&mut self, (hub, week, depth): Block<'_>, day: u64, node: u8) {
        let kept = self.forest_week_mut(hub, week).gathered.get_or_insert_with(|| (day, Vec::new()));
        if day > kept.0 {
            *kept = (day, Vec::new());
        }
        let worked = [depth, u32::from(node)];
        if !kept.1.contains(&worked) {
            kept.1.push(worked);
        }
    }

    /// Reads the note beside the `dead`th body of a block: where it `starts` a questline, none is under way and this
    /// note never began one, one begins at the block's depth. Whether it began.
    pub fn read_note(&mut self, (hub, week, depth): Block<'_>, dead: u32, starts: bool) -> bool {
        let kept = self.forest_week_mut(hub, week);
        if !starts || kept.questline.is_some() || kept.begun.contains(&[depth, dead]) {
            return false;
        }
        kept.begun.push([depth, dead]);
        kept.questline = Some(Questline { from: depth, step: Step::Marked });
        true
    }

    /// Searches the `dead`th body of a block, from the region's `table`, its Vestige of `level` from `source`: none
    /// where it was searched this week.
    pub fn search_dead(
        &mut self,
        (hub, week, depth): Block<'_>,
        dead: u32,
        table: &Table,
        (level, source): (u8, Source),
        dice: &Dice,
    ) -> Option<DeadFound> {
        let kept = self.forest_week_mut(hub, week);
        if kept.searched.contains(&[depth, dead]) {
            return None;
        }
        kept.searched.push([depth, dead]);
        self.pay_body(table, (level, source), dice)
    }

    /// Searches a questline's marked body in its block, paid as any body is: its questline goes on to its cache. None
    /// where no questline's marked body stands there.
    pub fn search_marked(
        &mut self,
        (hub, week, depth): Block<'_>,
        table: &Table,
        (level, source): (u8, Source),
        dice: &Dice,
    ) -> Option<DeadFound> {
        let line = self.questline(hub, week).filter(|line| line.step == Step::Marked && line.at() == depth)?;
        self.forest_week_mut(hub, week).questline = Some(Questline { step: Step::Cache, ..line });
        self.pay_body(table, (level, source), dice)
    }

    /// Opens a questline's cache in its block: Aurem by the block's depth and one time in ten a material drawn from the
    /// region's `table`, and the questline ends. None where no questline's cache stands there.
    pub fn open_cache(&mut self, (hub, week, depth): Block<'_>, table: &Table, dice: &Dice) -> Option<DeadFound> {
        self.questline(hub, week).filter(|line| line.step == Step::Cache && line.at() == depth)?;
        self.forest_week_mut(hub, week).questline = None;
        let (material, amount, taken) = self.maybe_material(table, dice);
        let aurem = CACHE_AUREM_A_DEPTH.saturating_mul(depth);
        self.materials.add_aurem(aurem);
        Some(DeadFound { material, amount, taken, aurem, vestiges: Vec::new() })
    }

    /// A body's pay: one time in ten a material drawn, and a gather's chances at level 0 of Aurem, a Vestige and a
    /// piece of gear.
    fn pay_body(&mut self, table: &Table, (level, source): (u8, Source), dice: &Dice) -> Option<DeadFound> {
        let (material, amount, taken) = self.maybe_material(table, dice);
        let aurem = if dice.roll(Purpose::Dead, 2) < chance_at(AUREM_CHANCE, 0) {
            let [least, most] = AUREM;
            least + u32::try_from(dice.pick(Purpose::Dead, 3, (most - least + 1) as usize)).unwrap_or(0)
        } else {
            0
        };
        self.materials.add_aurem(aurem);
        let chances = (chance_at(VESTIGE_CHANCE, 0), chance_at(ITEM_CHANCE, 0));
        let vestiges = self.loot(chances, MINOR, level, source, &Dice { seed: dice.seed ^ LOOT_STREAM, ..*dice });
        self.collect_due();
        Some(DeadFound { material, amount, taken, aurem, vestiges })
    }

    /// One time in ten (`MATERIAL_CHANCE`), a material drawn: it, how much and how much was taken; else none.
    fn maybe_material(&mut self, table: &Table, dice: &Dice) -> (Option<Material>, u16, u16) {
        if dice.roll(Purpose::Dead, 4) >= MATERIAL_CHANCE {
            return (None, 0, 0);
        }
        self.draw_material(table, dice)
            .map_or((None, 0, 0), |(material, amount, taken)| (Some(material), amount, taken))
    }

    /// One of all the region's materials, by their weights, and as much of it as its skill's gather gives at level 0:
    /// the material, how much and how much was taken under the stock's most. None where the table gives nothing.
    fn draw_material(&mut self, table: &Table, dice: &Dice) -> Option<(Material, u16, u16)> {
        let pool = pooled(table);
        let weights: Vec<u32> = pool.iter().map(|(_, drawn)| drawn.weight).collect();
        let (skill, drawn) = *pool.get(dice.weighted(Purpose::Dead, 0, &weights))?;
        let [least, most] = skill.works().yields();
        let amount = least + u16::try_from(dice.pick(Purpose::Dead, 1, usize::from(most - least) + 1)).unwrap_or(0);
        let taken = match drawn.material {
            Material::Island(resource) => self.find_material(Stuff::Resource(resource), amount),
            Material::Ship(ship) => self.materials.ship.add(ship, amount),
        };
        Some((drawn.material, amount, taken))
    }
}

/// Every material of a table, each with the skill that gives it, in `Skill::ALL`'s order.
#[must_use]
pub fn pooled(table: &Table) -> Vec<(Skill, Drawn)> {
    Skill::ALL.into_iter().flat_map(|skill| table.of(skill).iter().map(move |drawn| (skill, *drawn))).collect()
}

#[cfg(test)]
#[path = "forest_week_tests.rs"]
mod forest_week_tests;
