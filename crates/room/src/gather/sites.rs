//! Where each room's nodes stand: a sea island's are its own trees, rocks and shrubs (`isle::nodes`), and a block of
//! Explore's forest its tract's own trees and ferns, chosen as an island's are; a dungeon's are veins of ore and a pool
//! of water against its walls; and a patrol's, a passage's vein and the Test Ground's are a resource's piles where
//! their layouts stand them, each worked by the skill whose material its resource is.

use super::{Look, MaterialNode, Nodes};
use crate::Floor;
use crate::finds::Finds;
use crate::garrison::{draws_of, index};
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

    /// A block of Explore's forest's, on `floor`: its tract's nodes (`forest_nodes`), each by its placement, drawing
    /// from the table of `place`, its hub town's forest's (`forest_dead::forest_place`).
    pub(crate) fn of_forest(tract: &Tract, place: Option<&'static str>, floor: &Floor) -> Self {
        let list = forest_nodes(tract).into_iter().filter_map(|node| {
            let [x, y] = node.at;
            let look = Look::Placement(u32::try_from(node.placement).ok()?);
            Some(MaterialNode { x, y, z: floor.height_at(x, y), skill: skill_of(node.growth), look })
        });
        Self { list: list.collect(), place, ..Self::default() }
    }

    /// A dungeon's, drawn from `seed`: one to three veins of ore, pictured as Cairn Iron, and none or one pool of
    /// water, pictured as Bog Pearl, each at a place a chest would stand against a wall, `DUNGEON_APART_M` from the
    /// others. A place taken is no chest's after, and none is taken from a vault's room nor the last of a room.
    pub(crate) fn of_dungeon(finds: &mut Finds, seed: u64) -> Self {
        let mut draws = draws_of(seed ^ NODES_STREAM);
        let mut list: Vec<MaterialNode> = Vec::new();
        for (skill, least, most) in DUNGEON_NODES {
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

/// Whether a dungeon's chest place may hold a node instead: not in a vault's room, and not its room's last.
fn spare(finds: &Finds, at: usize) -> bool {
    let room = finds.groups[at];
    let vault = finds.vaults.contains(&room) || finds.hidden == Some(room);
    !vault && finds.groups.iter().filter(|&&other| other == room).count() > 1
}
