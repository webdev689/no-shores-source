//! What stands in a block of a hub town's forest: the Grey Tithe's bands and its dead, drawn from the block's own seed
//! so every copy of its room agrees (the bible's Explore's Forest). What a character has searched and their questline
//! are kept on the character (`gear::forest_week`), so they hold in whichever copy; a body to search, the marked body
//! and the cache are the room's finds, searched and opened as any (`find_holds.rs`).

use crate::asks::{OUT_OF_REACH, answer_code};
use crate::finds::{Chest, Finds, Holder, Standing};
use crate::forest_room::Forest;
use crate::forest_waves::forest_foes::roster_of;
use crate::garrison::{Group, draws_of, index, node_seed};
use crate::{PlayerId, Room};
use ::foes::Rank;
use combat::sight::apart;
use core::f64::consts::TAU;
use gear::Refusal;
use gear::forest_week::Step;
use gear::quests::{Event, quests};
use gear::skills::Table;
use movement::Terrain;
use naval::random::Mulberry32;
use reach::Section;
use wilds::Tract;

/// A body's model among a room's holders: no prop's, so the page names it a body.
pub const BODY_MODEL: f64 = -1.0;
/// The numbers a questline's marked body and its cache are found by; each other body's is its place among the dead
/// and one.
pub const MARKED_NUMBER: u32 = 100;
pub const CACHE_NUMBER: u32 = 101;
/// The share of notes that begin a questline.
const QUEST_SHARE: f64 = 0.2;
/// How near a body a note beside it is read from, metres: a chest's reach.
pub const NOTE_REACH_M: f64 = 2.5;
/// A body's box: how far it reaches either way from its middle, and how high it lies, metres.
const BODY_HALF_M: f64 = 0.5;
const BODY_TOP_M: f64 = 0.4;
/// The block's seed's streams its dead and its bands are drawn on, apart from each other.
const DEAD_STREAM: u64 = 0x6465_6164_0000_0001;
const BAND_STREAM: u64 = 0x7469_7468_0000_0002;
const BEAT_STREAM: u64 = 0x7469_7468_0000_0003;

/// What a body is: posed where it fell, beside a note to read, or one to search.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DeadKind {
    Posed,
    Note,
    Search,
}

/// One of a block's dead: where it lies and the way it faces, what it is, its note's place in the notes' file (a
/// note's alone), whether that note begins a questline, and the number its look is drawn from.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Dead {
    pub at: [f64; 2],
    pub facing: f64,
    pub kind: DeadKind,
    pub note: usize,
    pub quest: bool,
    pub look: u32,
}

/// Where a questline's marked body lies in a block, and where its cache stands.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Marks {
    pub body: [f64; 2],
    pub cache: [f64; 2],
}

/// A block's seed, from its hub town, week and depth alone, as its room's is laid.
pub(crate) fn block_seed((hub, week, depth): (&str, u64, u32)) -> u64 {
    node_seed(&format!("forest:{hub}:{week}:{depth}"))
}

/// A block's dead and its questline's marks: so many dead by its kind, each at a spot of its own drawn from the
/// block's seed, and the marks at the next two spots (its arrival where it has too few); none at its dungeon's door,
/// whose offer would stand over a note or a cache there.
#[must_use]
pub fn dead_of(tract: &Tract, block: (&str, u64, u32)) -> (Vec<Dead>, Marks) {
    let mut draws = draws_of(block_seed(block) ^ DEAD_STREAM);
    let mut order: Vec<usize> = (0..tract.spots.len()).collect();
    for last in (1..order.len()).rev() {
        order.swap(last, index(&mut draws, last + 1));
    }
    let door = crate::forest_dungeon::door_of(tract).map(|door| door.at);
    order.retain(|&spot| Some(tract.spots[spot]) != door);
    let count = if tract.key == "village" { 3 + index(&mut draws, 3) } else { index(&mut draws, 3) };
    let kinds = [DeadKind::Posed, DeadKind::Note, DeadKind::Search];
    let dead = (order.iter().take(count))
        .map(|&spot| {
            // Every draw is made for every body, so each body's are the same whatever the others are.
            let kind = kinds[index(&mut draws, kinds.len())];
            let (note, quest) = (index(&mut draws, wilds::notes().len()), draws.draw() < QUEST_SHARE);
            let (facing, look) = (draws.draw() * TAU, (draws.draw() * f64::from(u32::MAX)) as u32);
            Dead { at: tract.spots[spot], facing, kind, note, quest: quest && kind == DeadKind::Note, look }
        })
        .collect();
    let at = |nth: usize| order.get(nth).map_or(tract.arrive, |&spot| tract.spots[spot]);
    (dead, Marks { body: at(count), cache: at(count + 1) })
}

/// The bands a block of a kind stands, drawn: one at each of its `posts` in a village, one light band one block in two
/// in a gorge, a ridge, a climb or a cave, none in any other.
fn bands_of(kind: &str, posts: usize, depth: u8, draws: &mut Mulberry32) -> Vec<Group> {
    let (members, elites) = roster_of(depth);
    let member = |draws: &mut Mulberry32| members[index(draws, members.len())];
    let walking = |members| Group { members, leads: false, farthest: false, holds: false };
    match kind {
        "village" => (0..posts)
            .map(|nth| {
                let size = 2 + index(draws, 3);
                let mut band: Vec<(u8, Rank)> = (0..size).map(|_| member(draws)).collect();
                if depth >= if nth % 3 == 0 { 6 } else { 11 } {
                    band[0] = (elites[index(draws, elites.len())], Rank::Elite);
                }
                walking(band)
            })
            .collect(),
        "gorge" | "ridge" | "climb" | "cave" if draws.draw() < 0.5 => vec![walking(vec![member(draws), member(draws)])],
        _ => Vec::new(),
    }
}

/// The levels a block's foes stand at: its hub town's island's band, raised by its depth (`gear::band::depth_levels`).
#[must_use]
pub fn forest_levels(hub: &str, depth: u32) -> Option<(u8, u8)> {
    use gear::band::{DEPTHS, depth_levels};
    let region = world::regions::of_node(hub)?;
    let band = gear::world::island_levels(&region.island)?;
    Some(depth_levels(band, u8::try_from(depth.min(u32::from(DEPTHS))).unwrap_or(DEPTHS)))
}

/// The place whose table a hub town's forest pays from, by its key in the tables: its region's (its name's words but
/// "The", joined by dashes), else its island's.
#[must_use]
pub fn forest_place(hub: &str) -> Option<&'static str> {
    let region = world::regions::of_node(hub)?;
    let name = region.name.to_lowercase();
    let key = name.strip_prefix("the ").unwrap_or(&name).replace(' ', "-");
    let tables = gear::skills::tables();
    tables.key(&key).or_else(|| tables.key(&region.island))
}

/// The table a hub town's forest pays from (`forest_place`).
#[must_use]
pub fn forest_table(hub: &str) -> Option<&'static Table> {
    forest_place(hub).and_then(gear::skills::table)
}

/// What a find of a block is: a body to search by its place among the dead, the questline's marked body, or its cache.
#[derive(Clone, Copy, PartialEq, Eq)]
enum DeadFind {
    Body(u32),
    Marked,
    Cache,
}

impl Room {
    /// Stands a block's bands as its room opens, each at its own post or the next that holds it, walking among the
    /// tract's spots, kept off the floor's edge and clear of the arrival.
    pub(crate) fn stand_forest_bands(&mut self, tract: &Tract, (hub, week, depth): (&str, u64, u32)) {
        let seed = block_seed((hub, week, depth));
        let mut draws = draws_of(seed ^ BAND_STREAM);
        let mut beats = draws_of(seed ^ BEAT_STREAM);
        let deep = u8::try_from(depth).unwrap_or(u8::MAX);
        let bands = bands_of(&tract.key, tract.posts.len(), deep, &mut draws);
        let section = Section {
            ring: tract.floor.clone(),
            spawns: vec![tract.arrive],
            falls_kill: false,
            fall_zones: Vec::new(),
        };
        let lattice: Vec<(f64, f64)> = tract.spots.iter().map(|&[x, y]| (x, y)).collect();
        let mut taken = vec![false; tract.posts.len()];
        for (nth, band) in bands.iter().enumerate() {
            let count = tract.posts.len();
            for post in (0..count).map(|turn| (nth + turn) % count).filter(|&post| !taken[post]) {
                let [x, y] = tract.posts[post];
                let laid = (&section, lattice.as_slice(), None);
                if let Some(stood) = self.post_at(band, (x, y), laid, (&mut draws, &mut beats)) {
                    self.garrison.push(stood);
                    taken[post] = true;
                    break;
                }
            }
        }
        self.gird_and_stand(forest_levels(hub, depth));
    }

    /// Lays a block's dead to search, and its questline's marked body and cache, as the room's finds: none moves on and
    /// none is drawn again; who may not search or open one is kept as having done so (`dead_arrived`).
    pub(crate) fn lay_dead_finds(&mut self, dead: &[Dead], marks: Marks) {
        let floor = &self.floor;
        let box_at = |[x, y]: [f64; 2]| -> Holder {
            let foot = floor.height_at(x, y);
            [x - BODY_HALF_M, y - BODY_HALF_M, x + BODY_HALF_M, y + BODY_HALF_M, foot, foot + BODY_TOP_M, BODY_MODEL]
        };
        let searched = dead.iter().enumerate().filter(|(_, body)| body.kind == DeadKind::Search);
        let numbered: Vec<(u32, Holder)> = searched.map(|(nth, body)| (nth as u32 + 1, box_at(body.at))).collect();
        let mut holders: Vec<Holder> = numbered.iter().map(|&(_, held)| held).collect();
        let mut searchable: Vec<(usize, u32)> = numbered.iter().enumerate().map(|(at, &(n, _))| (at, n)).collect();
        holders.push(box_at(marks.body));
        searchable.push((holders.len() - 1, MARKED_NUMBER));
        let [x, y] = marks.cache;
        let place = [x, y, self.floor.height_at(x, y), 0.0];
        let chest = Chest { place: 0, number: CACHE_NUMBER, until: u64::MAX, vault: false, hidden: false };
        self.finds = Finds {
            places: vec![place],
            groups: vec![0],
            holders,
            patrol: true,
            count: 1,
            chests: vec![chest],
            searchable,
            searchable_until: u64::MAX,
            drawn: true,
            ..Finds::default()
        };
    }

    /// As a player comes into a block, their character's week judges its dead's finds for them afresh: each body their
    /// character searched this week kept as searched, and the marked body and the cache kept as opened but where their
    /// questline's step stands in this block.
    pub(crate) fn dead_arrived(&mut self, player: PlayerId) {
        let Some(block) = self.forest_block() else { return };
        let Some(found) = self.players.get(&player) else { return };
        let (character, here) = (&found.character, (block.hub.as_str(), block.week, block.depth));
        let line = character.questline(&block.hub, block.week).filter(|line| line.at() == block.depth);
        let bodies = (1..).zip(&block.dead).filter(|(_, body)| body.kind == DeadKind::Search);
        let mut hidden: Vec<u32> =
            bodies.filter(|&(number, _)| character.dead_searched(here, number - 1)).map(|(number, _)| number).collect();
        if !line.is_some_and(|line| line.step == Step::Marked) {
            hidden.push(MARKED_NUMBER);
        }
        if !line.is_some_and(|line| line.step == Step::Cache) {
            hidden.push(CACHE_NUMBER);
        }
        let chapel = crate::forest_room::forest_rewards::CHAPEL_NUMBER;
        if !self.chapel_open_to(player) {
            hidden.push(chapel);
        }
        let count = block.dead.len() as u32;
        let opened = self.finds.by_player.entry(player).or_default();
        opened.retain(|&number| number > count && ![MARKED_NUMBER, CACHE_NUMBER, chapel].contains(&number));
        opened.extend(hidden);
    }

    /// Reads the note beside the `dead`th body of the block, which may begin a questline: 0, or why not. None is read
    /// while the player is down, nor from farther than NOTE_REACH_M.
    pub(crate) fn read_note(&mut self, player: PlayerId, dead: u8) -> u8 {
        let Some(fighter) = self.fighter(player).copied() else { return OUT_OF_REACH };
        let fallen =
            self.players.get(&player).is_some_and(|found| matches!(found.standing, crate::Standing::Dead { .. }));
        if fighter.dead() || fallen {
            return answer_code(Err(Refusal::Fallen));
        }
        let Some(block) = self.forest_block() else { return answer_code(Err(Refusal::NotInForest)) };
        let note = block.dead.get(usize::from(dead)).filter(|body| body.kind == DeadKind::Note);
        let Some(note) = note.filter(|body| apart([fighter.body.x, fighter.body.y], body.at) <= NOTE_REACH_M) else {
            return OUT_OF_REACH;
        };
        let (here, starts) = ((block.hub.clone(), block.week, block.depth), note.quest);
        let Some(found) = self.players.get_mut(&player) else { return OUT_OF_REACH };
        found.gear_changed |= found.character.read_note((&here.0, here.1, here.2), u32::from(dead), starts);
        0
    }

    /// Pays a block's find by its number, when it is one of its dead's: kept as the player's and their account's, paid
    /// from the forest's table by their character's week (`gear::forest_week`), a body searched told to their quests,
    /// and its spoils laid as a find's are, a questline's cache opened being a quest's drop (`forest_rewards.rs`), as
    /// the chapel's chest is opened there. Whether the number was one of the dead's or the chapel's.
    pub(crate) fn pay_forest_find(&mut self, player: PlayerId, number: u32) -> bool {
        let Some(Forest::Block(block)) = self.forest.as_ref() else { return false };
        if number == crate::forest_room::forest_rewards::CHAPEL_NUMBER {
            self.open_chapel_chest(player);
            return true;
        }
        let what = match number {
            MARKED_NUMBER => DeadFind::Marked,
            CACHE_NUMBER => DeadFind::Cache,
            _ if (1..=block.dead.len() as u32).contains(&number) => DeadFind::Body(number - 1),
            _ => return false,
        };
        let (hub, week, depth) = (block.hub.clone(), block.week, block.depth);
        let (Some(standing), Some(table)) = (self.finds.standing(number), forest_table(&hub)) else { return true };
        let level = forest_levels(&hub, depth).map_or(1, |(low, high)| low + high.saturating_sub(low) / 2);
        let (dice, source, defs) = (self.dice(player), self.source, self.quests.defs.unwrap_or_else(quests));
        let Some(found) = self.players.get_mut(&player) else { return true };
        self.finds.by_player.entry(player).or_default().push(number);
        self.finds.last_paid.insert(player, number);
        if let Some(owner) = &found.owner {
            self.finds.opened.entry(owner.clone()).or_default().push(number);
        }
        let here = (hub.as_str(), week, depth);
        let mut opened = false;
        let spoils = crate::drops::laid(&mut found.character, |character| {
            let paid = match what {
                DeadFind::Body(nth) => character.search_dead(here, nth, table, (level, source), &dice),
                DeadFind::Marked => character.search_marked(here, table, (level, source), &dice),
                DeadFind::Cache => character.open_cache(here, table, &dice),
            };
            opened = paid.is_some();
            paid.map(|paid| paid.vestiges).unwrap_or_default()
        });
        if !matches!(what, DeadFind::Cache) {
            found.character.tell_in(defs, &Event::DeadSearched);
        }
        found.gear_changed = true;
        let body = [found.fighter.body.x, found.fighter.body.y, found.fighter.body.z];
        match standing {
            Standing::Chest([x, y, z, _]) => self.pour(player, spoils, [x, y, z], None),
            Standing::Holder([west, north, east, south, _, top, _]) => {
                for dropped in spoils {
                    self.lay(player, dropped, body, [f64::midpoint(west, east), f64::midpoint(north, south), top]);
                }
            }
        }
        if opened && what == DeadFind::Cache {
            self.forest_cache_drop(player, true);
        }
        true
    }
}

#[cfg(test)]
#[path = "forest_dead_tests.rs"]
mod forest_dead_tests;
