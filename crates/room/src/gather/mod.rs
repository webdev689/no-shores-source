//! The life skills' nodes in a room and the act that works one (`gear::skills`). A player begins the act at a node
//! within reach (`Asked::Gather`), their page plays it, and says it done, clean or not (`Asked::GatherDone`): the room
//! pays it once the act's least time has passed and the body still reaches the node, from the table of the room's
//! place, and the node is spent for the player: on a sea island and in a block of Explore's forest, kept on their
//! character until the day turns, so it holds in every room of the place (`keep_spent`); elsewhere while the room
//! stands. Let go of (`Asked::StopGather`), the act ends and nothing is lost. Water is fished with the rod instead,
//! from the player's own inputs (`fishing.rs`). Where each room's nodes stand is `sites.rs`; what a full stock leaves
//! out of a node's draw, `full.rs`.

pub mod catches;
pub mod fishing;
mod full;
mod sites;

pub use sites::forest_nodes;

use crate::asks::{MOUNTED, NODE_REACH, NOT_YET, OUT_OF_REACH, STOCK_FULL};
use crate::{EventKind, PlayerId, Room, Standing};
use gear::catalogue::catalogue;
use gear::character::{Character, Stuff};
use gear::errand::Material;
use gear::objectives::Feat;
use gear::skills::{Skill, Table};

/// What a skill's act takes: its least time, ticks, the quickest a perfect act can be done. The page plays the act,
/// its blows (a felling's chops, a quarrying's strikes, a reaping's plants), and judges whether it was clean; the room
/// bounds it by time alone, so no page says one done sooner.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Act {
    pub least_ticks: u64,
}

/// A felling: five chops, a chop in the cut counting two, so three swings of 0.45 s: 1.35 s at least.
pub const FELL: Act = Act { least_ticks: 81 };
/// A quarrying: four strikes, a strike in the crack counting two, so two swings of 0.45 s: 0.9 s at least.
pub const MINE: Act = Act { least_ticks: 54 };
/// A reaping: a patch of five plants, one a swing of 0.42 s: 2.1 s at least.
pub const REAP: Act = Act { least_ticks: 126 };
/// How far past `NODE_REACH` a body may come during an act, metres: a swing or a step carries it about.
pub const ACT_REACH_MORE_M: f64 = 1.0;
/// How long an act stands at most, ticks: thirty seconds, past which one no page said done ends.
pub const ACT_MOST_TICKS: u64 = 30 * 60;

/// How a node looks: a piece of a sea island's dressing, by its place in the island's plan; a resource's pile, by its
/// place in the catalogue, where a layout or a dungeon stands one; or nothing but the water it is (a block's pond, a
/// dungeon's pool), by the resource whose island's table it draws from where the room names no place, as a pile's.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Look {
    Placement(u32),
    Picture(u8),
    Water(u8),
}

/// A node in a room: where it stands, its foot's height on the floor it stands on, the skill that works it, and how it
/// looks.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MaterialNode {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub skill: Skill,
    pub look: Look,
}

/// A room's nodes, numbered by their place here as the page numbers them, and the place whose table they draw from
/// where the room names one: a sea island's, or a hub town's forest's region's (`Nodes::of_forest`); and each
/// player's rod at the water (`fishing.rs`).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Nodes {
    pub(crate) list: Vec<MaterialNode>,
    pub(crate) place: Option<&'static str>,
    pub(crate) rods: std::collections::BTreeMap<PlayerId, fishing::Rod>,
}

/// An act under way: its node, the skill working it, the tick it began, and the body's health last tick.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Gathering {
    pub node: u8,
    pub skill: Skill,
    pub since: u64,
    pub health: f64,
    /// Whether the page has said it half done (`Room::creak`).
    pub creaked: bool,
}

/// A skill's act held at its node; none for fishing, whose act is the rod's (`fishing.rs`).
#[must_use]
pub fn act(skill: Skill) -> Option<Act> {
    match skill {
        Skill::Forestry => Some(FELL),
        Skill::Quarrying => Some(MINE),
        Skill::Gathering => Some(REAP),
        Skill::Fishing => None,
    }
}

/// The least time a skill's act held at its node takes, ticks; none for fishing.
#[must_use]
pub fn least_ticks(skill: Skill) -> Option<u64> {
    act(skill).map(|act| act.least_ticks)
}

impl MaterialNode {
    /// The resource its pile pictures, if it is one.
    #[must_use]
    pub fn pictured(&self) -> Option<u8> {
        match self.look {
            Look::Picture(resource) => Some(resource),
            Look::Placement(_) | Look::Water(_) => None,
        }
    }

    /// The resource whose island's table it draws from where the room names no place: its pile's or its water's.
    fn drawn_as(&self) -> Option<u8> {
        match self.look {
            Look::Picture(resource) | Look::Water(resource) => Some(resource),
            Look::Placement(_) => None,
        }
    }
}

impl Room {
    /// The room's nodes, numbered by their place here.
    #[must_use]
    pub fn nodes(&self) -> &[MaterialNode] {
        &self.gather.list
    }

    /// The nodes a player may still gather, each with its number.
    pub fn nodes_for(&self, player: PlayerId) -> impl Iterator<Item = (u8, &MaterialNode)> + '_ {
        let spent = self.players.get(&player).map(|found| found.spent.as_slice()).unwrap_or_default();
        self.gather.list.iter().enumerate().filter_map(move |(index, node)| {
            let number = u8::try_from(index).ok()?;
            (!spent.iter().any(|&(gathered, _)| gathered == number)).then_some((number, node))
        })
    }

    /// The table a node draws from: the room's place's, else its island's, else that of the island whose resource its
    /// pile pictures or its water draws as.
    fn table_of(&self, node: &MaterialNode) -> Option<&'static Table> {
        let resources = &catalogue().resources;
        let pictured = node.drawn_as().and_then(|resource| resources.get(usize::from(resource)));
        let place = self.gather.place.or(self.island).or(pictured.map(|resource| resource.continent.as_str()));
        place.and_then(gear::skills::table)
    }

    /// The table of the room's place, its sea island's or its island's, which the sea off its shore is fished from.
    pub(crate) fn place_table(&self) -> Option<&'static Table> {
        self.gather.place.or(self.island).and_then(gear::skills::table)
    }

    /// Begins `player`'s act at `node`: refused as `gather_refused` says, or out of `NODE_REACH`. Their weapon is put
    /// away while it lasts (`stepping.rs`).
    pub(crate) fn gather(&mut self, player: PlayerId, node: u8) -> u8 {
        if let Some(refused) = self.gather_refused(player, node) {
            return refused;
        }
        let (Some(spot), Some(fighter)) = (self.gather.list.get(usize::from(node)), self.fighter(player)) else {
            return OUT_OF_REACH;
        };
        if !self.node_reached(&fighter.body, spot, NODE_REACH) {
            return OUT_OF_REACH;
        }
        let gathering =
            Gathering { node, skill: spot.skill, since: self.clock, health: fighter.health, creaked: false };
        let Some(found) = self.players.get_mut(&player) else { return OUT_OF_REACH };
        found.gathering = Some(gathering);
        0
    }

    /// Why `player` may not hold an act at `node` now, as its answer's code: refused as `node_refused` says, or it is
    /// water, fished with the rod (`fishing.rs`) and never held, or their line is out: one thing worked at a time.
    pub(crate) fn gather_refused(&self, player: PlayerId, node: u8) -> Option<u8> {
        let water = self.gather.list.get(usize::from(node)).is_some_and(|spot| least_ticks(spot.skill).is_none());
        let busy = water || self.angling(player);
        self.node_refused(player, node).or(busy.then_some(OUT_OF_REACH))
    }

    /// Why `player` may not work `node` now, as its answer's code, wherever they stand: it does not stand for them
    /// (they gathered it and it has not returned for them) or draws from no table, they are down or not landed, on
    /// horseback, or their full stock leaves it nothing to draw (`full.rs`).
    pub(crate) fn node_refused(&self, player: PlayerId, node: u8) -> Option<u8> {
        let Some(spot) = self.gather.list.get(usize::from(node)) else { return Some(OUT_OF_REACH) };
        let (Some(fighter), Some(found)) = (self.fighter(player), self.players.get(&player)) else {
            return Some(OUT_OF_REACH);
        };
        let dead = fighter.dead() || matches!(found.standing, Standing::Dead { .. });
        let landed = self.landed_here(player);
        let spent = found.spent.iter().any(|&(spent, _)| spent == node);
        if spent || dead || !landed || self.table_of(spot).is_none() {
            Some(OUT_OF_REACH)
        } else if found.mounted {
            Some(MOUNTED)
        } else if self.drawn_full(spot, &self.left_out(player)) {
            Some(STOCK_FULL)
        } else {
            None
        }
    }

    /// Whether `player` may gather here: anywhere but a sea island, where only an account the sea says is landed there
    /// gathers, as only one scavenges.
    pub(crate) fn landed_here(&self, player: PlayerId) -> bool {
        let owner = self.players.get(&player).and_then(|found| found.owner.as_ref());
        let landed = self.isle.as_ref().and_then(|isle| isle.landed.as_ref());
        landed.is_none_or(|landed| owner.is_some_and(|owner| landed.contains_key(owner)))
    }

    /// Whether a body reaches a node: within `reach` across, on its level and with nothing solid between but the
    /// node's own (`Room::within_reach_solid`).
    pub(crate) fn node_reached(&self, body: &movement::Body, node: &MaterialNode, reach: f64) -> bool {
        libm::hypot(body.x - node.x, body.y - node.y) <= reach
            && self.within_reach_solid(body, [node.x, node.y, node.z])
    }

    /// `player`'s act at `node` said done, `clean` as their page judged it: paid once its least time has passed, else
    /// refused as not yet and still under way. The page times its act from the room's answer, so its done comes after
    /// that time by a round trip. None under way at that node, or one broken since the last tick (`act_broken`), is out
    /// of reach.
    pub(crate) fn gather_done(&mut self, player: PlayerId, node: u8, clean: bool) -> u8 {
        let under_way = self.players.get(&player).and_then(|found| found.gathering);
        let Some(gathering) = under_way.filter(|gathering| gathering.node == node) else { return OUT_OF_REACH };
        let least = least_ticks(gathering.skill).unwrap_or(u64::MAX);
        if self.clock < gathering.since.saturating_add(least) {
            return NOT_YET;
        }
        // Heard between ticks, it is judged as the tick judges: an act broken since the last is not paid.
        let broken = self.act_broken(player, gathering);
        if let Some(found) = self.players.get_mut(&player) {
            found.gathering = None;
        }
        let paid = if broken { OUT_OF_REACH } else { self.pay_gather(player, node, clean) };
        if paid == 0 {
            self.tell(EventKind::Worked, None, player, player, f64::from(gathering.skill as u8));
        }
        paid
    }

    /// `player`'s act under way said half done by their page, told to every player once an act, so each hears the
    /// tree creak where they work it; none under way, nothing.
    pub(crate) fn creak(&mut self, player: PlayerId) {
        let Some(found) = self.players.get_mut(&player) else { return };
        let Some(gathering) = found.gathering.as_mut().filter(|gathering| !gathering.creaked) else { return };
        gathering.creaked = true;
        let skill = gathering.skill;
        self.tell(EventKind::Creaked, None, player, player, f64::from(skill as u8));
    }

    /// Ends `player`'s act, nothing lost: E let go of.
    pub(crate) fn stop_gather(&mut self, player: PlayerId) {
        if let Some(found) = self.players.get_mut(&player) {
            found.gathering = None;
        }
    }

    /// Keeps a sea island's or a forest block's gathered nodes for a tick: each a player gathered returns for them once
    /// the day turns at 09:00 UTC, and they are sent the nodes they may gather now.
    pub(crate) fn keep_spent(&mut self) {
        if self.isle.is_none() && self.forest_block().is_none() {
            return;
        }
        let today = self.day();
        let returned = |&(_, at): &(u8, u64)| gear::clock::day_of(at) < today;
        for found in self.players.values_mut() {
            if found.spent.iter().any(returned) {
                found.spent.retain(|spent| !returned(spent));
                found.gear_changed = true;
            }
        }
        self.gathered.retain(|_, nodes| {
            nodes.retain(|spent| !returned(spent));
            !nodes.is_empty()
        });
    }

    /// Keeps each act under way for a tick: one broken (`act_broken`) ends with nothing paid. Then keeps the lines out
    /// (`fishing.rs` `keep_angling`).
    pub(crate) fn keep_gathering(&mut self) {
        let under_way: Vec<PlayerId> =
            self.players.iter().filter(|(_, found)| found.gathering.is_some()).map(|(&id, _)| id).collect();
        for player in under_way {
            let Some(gathering) = self.players.get(&player).and_then(|found| found.gathering) else { continue };
            let Some(fighter) = self.fighter(player).copied() else { continue };
            let broken = self.act_broken(player, gathering);
            let Some(found) = self.players.get_mut(&player) else { continue };
            // A blow is measured from the health it found last, so a heal meanwhile hides none.
            found.gathering = (!broken).then_some(Gathering { health: fighter.health, ..gathering });
        }
        self.keep_angling();
    }

    /// Whether `player`'s act may no longer go on: its node refused them (`gather_refused`), their body reaches it no
    /// longer within `ACT_REACH_MORE_M` past `NODE_REACH`, they were hurt, or it has stood `ACT_MOST_TICKS`.
    fn act_broken(&self, player: PlayerId, gathering: Gathering) -> bool {
        let Some(fighter) = self.fighter(player) else { return true };
        let reached = (self.gather.list.get(usize::from(gathering.node)))
            .is_some_and(|node| self.node_reached(&fighter.body, node, NODE_REACH + ACT_REACH_MORE_M));
        self.gather_refused(player, gathering.node).is_some()
            || !reached
            || fighter.health < gathering.health
            || self.clock >= gathering.since + ACT_MOST_TICKS
    }

    /// Pays `player` for working `node`: a gather of its skill from its table, but what their full stock leaves out
    /// (`full.rs`, `pay_skill`), and the node spent for them.
    fn pay_gather(&mut self, player: PlayerId, node: u8, clean: bool) -> u8 {
        let Some(spot) = self.gather.list.get(usize::from(node)).copied() else { return OUT_OF_REACH };
        let Some(table) = self.draw_of(player, &spot) else { return OUT_OF_REACH };
        if self.pay_skill(player, spot.skill, &table, clean).is_none() {
            return OUT_OF_REACH;
        }
        let (isle, day, minute) = (self.isle.as_ref().map(|isle| isle.seed), self.day(), self.minute);
        let block = self.forest_block().map(|block| (block.hub.clone(), block.week, block.depth));
        let Some(found) = self.players.get_mut(&player) else { return OUT_OF_REACH };
        found.spent.push((node, minute));
        // On a sea island the node stays spent for the character until the day turns, in any room of it.
        if let Some(seed) = isle {
            found.character.activity.gather_on(day, seed, node);
        }
        // In a forest's block, on the character's week there, so it holds in every copy of the block.
        if let Some((hub, week, depth)) = &block {
            found.character.gather_in_forest((hub, *week, *depth), day, node);
        }
        // Elsewhere the account's own, for a rejoin; in a forest block the character's record holds it, so another
        // character of the account finds it standing.
        if let (Some(owner), None) = (&found.owner, &block) {
            self.gathered.entry(owner.clone()).or_default().push((node, minute));
        }
        0
    }

    /// Pays `player` a gather of `skill` from `table` (`Character::gather_by_skill`), one more of what it gave for the
    /// Forager trait, its Vestiges and gear thrown out as a kill's; told to their quests and bounties. Answers the
    /// material it gave, none where the table gives nothing.
    pub(crate) fn pay_skill(&mut self, player: PlayerId, skill: Skill, table: &Table, clean: bool) -> Option<Material> {
        let (dice, level, source) = (self.dice(player), self.find_level(), self.source);
        let defs = self.quest_defs();
        let found = self.players.get_mut(&player)?;
        let mut gathered = None;
        let spoils = crate::drops::laid(&mut found.character, |character| {
            gathered = character.gather_by_skill(skill, table, clean, (level, source), &dice);
            gathered.as_mut().map(|gathered| std::mem::take(&mut gathered.vestiges)).unwrap_or_default()
        });
        let gathered = gathered?;
        let feat = gathered_more(&mut found.character, gathered.material, defs);
        found.gear_changed = true;
        let body = found.fighter.body;
        self.drop_spoils(player, spoils, 0, [body.x, body.y, body.z], &dice);
        self.saw(player, &feat);
        Some(gathered.material)
    }
}

/// What a gather of `material` gives besides its draw, on land and at sea alike: one more for the Forager trait, the
/// gather told to the character's quests as the room reads them (`defs`). Answers the feat it is, for the bounties.
pub(crate) fn gathered_more(
    character: &mut Character,
    material: Material,
    defs: &'static gear::quests::QuestsDef,
) -> Feat<'static> {
    let more = u16::from(character.has_trait("forager"));
    match material {
        Material::Island(resource) if more > 0 => {
            character.materials.add(Stuff::Resource(resource), more);
        }
        Material::Ship(ship) if more > 0 => {
            character.materials.ship.add(ship, more);
        }
        _ => {}
    }
    character.tell_in(defs, &gear::quests::Event::Gather(gear::skills::id_of(material)));
    let resource = match material {
        Material::Island(resource) => u8::try_from(resource).ok(),
        Material::Ship(_) => None,
    };
    Feat::Gathered { resource }
}

#[cfg(test)]
#[path = "act_tests.rs"]
pub(crate) mod act_tests;
#[cfg(test)]
#[path = "full_tests.rs"]
mod full_tests;
#[cfg(test)]
#[path = "sites_tests.rs"]
pub(crate) mod sites_tests;
