//! Where each room's nodes stand: a sea island's are its own trees, rocks and shrubs (`isle::nodes`), and a block of
//! Explore's forest its tract's own trees and ferns, chosen as an island's are, and its pond where it holds one; a
//! dungeon's are veins of ore against its walls and its water landmarks' water, or a pool against its walls where it
//! has none; and a patrol's, a passage's vein and the Test Ground's are a resource's piles where their layouts stand
//! them, each worked by the skill whose material its resource is.

use super::{Look, MaterialNode, Nodes};
use crate::asks::NODE_REACH;
use crate::finds::Finds;
use crate::garrison::{draws_of, index};
use crate::{Floor, Room};
use gear::catalogue::catalogue;
use gear::skills::Skill;
use isle::nodes::{Count, Growth, Node};
use movement::Terrain;
use wilds::Tract;

/// How many of a dungeon's nodes of each skill stand, least and most, drawn evenly: veins of ore, and a pool.
const DUNGEON_NODES: [(Skill, usize, usize); 2] = [(Skill::Quarrying, 1, 3), (Skill::Fishing, 0, 1)];
/// How far apart a dungeon's nodes stand at least, metres: two cells and more.
pub const DUNGEON_APART_M: f64 = 7.0;
/// How many places each skill tries before it settles for fewer nodes.
const TRIES: usize = 40;
/// The stream a dungeon's nodes are drawn on, apart from its foes' and its finds'.
const NODES_STREAM: u64 = 0x6E0D_E500_0000_0000;
/// How many nodes of each a block of Explore's forest holds, least and most: an island's count of trees and of shrubs,
/// its ferns. Its rocks hold none: quarrying is a dungeon's and an island's.
const FOREST_NODES: [Count; 2] = [(Growth::Tree, 2, 3), (Growth::Shrub, 1, 2)];
/// The stream of a tract's seed a block's nodes are drawn on, apart from all else its tract draws.
const FOREST_NODES_STREAM: u64 = 0x7c1;
/// A landmark's glow of its water, by its kind's number (`content/dungeon/landmarks.json` `glowKinds`).
const WATER_GLOW: f64 = 8.0;
/// How far out from a water's middle a node of it may stand, and the step out, metres: to its landmark's edge.
const WATER_OUT_M: f64 = 3.0;
const WATER_STEP_M: f64 = 0.5;

/// The skill that works a node of a dressing: a tree felled, a rock quarried and a shrub reaped.
fn skill_of(growth: Growth) -> Skill {
    match growth {
        Growth::Tree => Skill::Forestry,
        Growth::Rock => Skill::Quarrying,
        Growth::Shrub => Skill::Gathering,
    }
}

/// A block of Explore's forest's nodes: its tract's own trees and ferns, chosen as an island's are
/// (`isle::nodes::chosen`) from its seed on a stream of their own, so every copy of the block stands the same and
/// nothing else of it moves, each worked from ground clear of its dungeon's door too.
#[must_use]
pub fn forest_nodes(tract: &Tract) -> Vec<Node> {
    let (_, blocks) = crate::forest_ground(tract);
    let draws = isle::draws::Draws::of(tract.seed, FOREST_NODES_STREAM);
    isle::nodes::chosen(&FOREST_NODES, draws, (&tract.placements, &tract.ground, &blocks))
}

/// A resource's place in the catalogue, by its id; the first's for an id it has not.
fn resource_of(id: &str) -> u8 {
    catalogue().resource_index(id).and_then(|at| u8::try_from(at).ok()).unwrap_or(0)
}

impl MaterialNode {
    /// A pile of `resource` where a layout stands one, at `at` (x, y and its foot), worked by the skill whose
    /// material it is: a number past the catalogue's, which no layout gives, is quarried.
    #[must_use]
    pub fn of_resource(at: [f64; 3], resource: u8) -> Self {
        let id = catalogue().resources.get(usize::from(resource)).map_or("", |found| found.id.as_str());
        let skill = Skill::ALL.into_iter().find(|skill| skill.materials().contains(&id)).unwrap_or(Skill::Quarrying);
        Self { x: at[0], y: at[1], z: at[2], skill, look: Look::Picture(resource) }
    }

    /// A vein of a passage's island, at `at`: quarried always, pictured as the island's `resource` where that is
    /// quarried, else as Cairn Iron.
    #[must_use]
    pub fn vein(at: [f64; 3], resource: u8) -> Self {
        let node = Self::of_resource(at, resource);
        let look = if node.skill == Skill::Quarrying { node.look } else { Look::Picture(resource_of("cairn_iron")) };
        Self { skill: Skill::Quarrying, look, ..node }
    }
}

impl Nodes {
    /// Piles where a layout stands them (`MaterialNode::of_resource`), drawing from the room's place's table.
    #[must_use]
    pub fn of(list: Vec<MaterialNode>) -> Self {
        Self { list, ..Self::default() }
    }

    /// A sea island's, with its middle at `at` in the world on `floor`: its plan's nodes (`isle::Plan::nodes`), a tree
    /// felled, a rock quarried and a shrub reaped, each by its placement; drawing from the table of the island whose
    /// resource is `resource`, in whose water it lies.
    pub(crate) fn of_isle(plan: &isle::Plan, at: [f64; 2], resource: u8, floor: &Floor) -> Self {
        let list = plan.nodes().into_iter().filter_map(|node| {
            let [x, y] = isle::placed(node.at, at);
            let look = Look::Placement(u32::try_from(node.placement).ok()?);
            Some(MaterialNode { x, y, z: floor.height_at(x, y), skill: skill_of(node.growth), look })
        });
        let place = catalogue().resources.get(usize::from(resource)).map(|found| found.continent.as_str());
        Self { list: list.collect(), place, ..Self::default() }
    }

    /// A block of Explore's forest's, on `floor`: its tract's nodes (`forest_nodes`), each by its placement, and its
    /// pond's water at its middle, at its level, where it holds one; drawing from the table of `place`, its hub town's
    /// forest's (`forest_dead::forest_place`).
    pub(crate) fn of_forest(tract: &Tract, place: Option<&'static str>, floor: &Floor) -> Self {
        let list = forest_nodes(tract).into_iter().filter_map(|node| {
            let [x, y] = node.at;
            let look = Look::Placement(u32::try_from(node.placement).ok()?);
            Some(MaterialNode { x, y, z: floor.height_at(x, y), skill: skill_of(node.growth), look })
        });
        let pond = tract.pond.map(|pond| MaterialNode {
            x: pond.at[0],
            y: pond.at[1],
            z: pond.level,
            skill: Skill::Fishing,
            look: Look::Water(resource_of("bog_pearl")),
        });
        Self { list: list.chain(pond).collect(), place, ..Self::default() }
    }

    /// A dungeon's, drawn from `seed`: one to three veins of ore, pictured as Cairn Iron, each at a place a chest
    /// would stand against a wall, `DUNGEON_APART_M` from the others; and a node of each of `waters` (its water
    /// landmarks', `Room::dungeon_waters`), drawn as nothing but the water, or where it has none, none or one pool of
    /// water, pictured as Bog Pearl, at a chest's place as a vein is. A place taken is no chest's after, and none is
    /// taken from a vault's room nor the last of a room.
    pub(crate) fn of_dungeon(finds: &mut Finds, seed: u64, waters: &[[f64; 3]]) -> Self {
        let mut draws = draws_of(seed ^ NODES_STREAM);
        let mut list: Vec<MaterialNode> = Vec::new();
        let water = Look::Water(resource_of("bog_pearl"));
        let fished = waters.iter().map(|&[x, y, z]| MaterialNode { x, y, z, skill: Skill::Fishing, look: water });
        for (skill, least, most) in DUNGEON_NODES {
            if skill == Skill::Fishing && !waters.is_empty() {
                list.extend(fished.clone());
                continue;
            }
            let wanted = least + index(&mut draws, most - least + 1);
            let picture = resource_of(if skill == Skill::Fishing { "bog_pearl" } else { "cairn_iron" });
            let mut laid = 0;
            for _ in 0..TRIES {
                if laid >= wanted {
                    break;
                }
                let spare: Vec<usize> = (0..finds.places.len()).filter(|&at| spare(finds, at)).collect();
                let Some(&at) = spare.get(index(&mut draws, spare.len())) else { break };
                let [x, y, z, _] = finds.places[at];
                if list.iter().all(|node| libm::hypot(node.x - x, node.y - y) >= DUNGEON_APART_M) {
                    finds.places.remove(at);
                    finds.groups.remove(at);
                    list.push(MaterialNode { x, y, z, skill, look: Look::Picture(picture) });
                    laid += 1;
                }
            }
        }
        finds.count = finds.count.min(finds.places.len());
        Self::of(list)
    }
}

impl Room {
    /// Where each water landmark of `dungeon` is fished: its water's middle at the water's own height where a body
    /// standing on the floor beside it reaches it, else the nearest point of its water out from the middle that one
    /// does; none for a water no body standing reaches.
    pub(crate) fn dungeon_waters(&self, dungeon: &dungeon::Dungeon) -> Vec<[f64; 3]> {
        let glows = dungeon.landmarks.iter().flat_map(|placed| placed.glows.iter());
        glows.filter(|glow| glow[3] == WATER_GLOW).filter_map(|&[x, y, z, _]| self.fished_at([x, y, z])).collect()
    }

    /// The first point out from `middle` (half a metre at a time, round eight bearings) a body standing beside it
    /// reaches.
    fn fished_at(&self, middle: [f64; 3]) -> Option<[f64; 3]> {
        (0..=(WATER_OUT_M / WATER_STEP_M) as u32).find_map(|ring| {
            let out = f64::from(ring) * WATER_STEP_M;
            let bearings = if ring == 0 { 1 } else { 8 };
            (0..bearings).map(|nth| on_bearing(middle, out, nth, 8)).find(|&at| self.stood_beside(at).is_some())
        })
    }

    /// Where a body stands on the floor, a body's breadth clear of its rock and solids, and reaches `foot` as a node
    /// is reached (`Room::node_reached`): the first of the points on rings round it out to `NODE_REACH`.
    pub(crate) fn stood_beside(&self, foot: [f64; 3]) -> Option<movement::Body> {
        let node = MaterialNode { x: foot[0], y: foot[1], z: foot[2], skill: Skill::Fishing, look: Look::Water(0) };
        (1..=5)
            .flat_map(|ring| (0..16).map(move |nth| on_bearing(foot, NODE_REACH * f64::from(ring) / 5.0, nth, 16)))
            .find_map(|[x, y, _]| {
                let feet = [x, y, self.floor.floor_under(x, y, foot[2] + movement::TUNING.step)];
                let body = movement::Body { x, y, z: feet[2], ..movement::standing(x, y) };
                (self.floor.standing_clear(feet) == feet && self.node_reached(&body, &node, NODE_REACH)).then_some(body)
            })
    }
}

/// The point `out` metres from `from` along the `nth` of `bearings` even bearings, at its height.
fn on_bearing(from: [f64; 3], out: f64, nth: u32, bearings: u32) -> [f64; 3] {
    let turn = core::f64::consts::TAU * f64::from(nth) / f64::from(bearings);
    [from[0] + out * libm::cos(turn), from[1] + out * libm::sin(turn), from[2]]
}

/// Whether a dungeon's chest place may hold a node instead: not in a vault's room, and not its room's last.
fn spare(finds: &Finds, at: usize) -> bool {
    let room = finds.groups[at];
    let vault = finds.vaults.contains(&room) || finds.hidden == Some(room);
    !vault && finds.groups.iter().filter(|&&other| other == room).count() > 1
}
