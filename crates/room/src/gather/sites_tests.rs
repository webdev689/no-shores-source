//! Where nodes stand: a sea island's are its own dressing's, a forest block's its tract's trees and ferns, a dungeon's
//! against its walls, each drawn the same each time and worked from open ground beside it. A forest block's node
//! worked stays spent for its character in every copy of the block until the day turns.

use super::act_tests::work;
use super::forest_nodes;
use super::sites::DUNGEON_APART_M;
use super::{Look, MaterialNode};
use crate::asks::{NODE_REACH, OUT_OF_REACH};
use crate::{PlayerId, Room};
use gear::Character;
use gear::skills::Skill;
use isle::catalog::{Role, catalog};
use isle::nodes::{Growth, NODES_APART_M};
use movement::Terrain;
use wilds::{Tract, Venture};

/// Where the islands of these tests lie in the world.
const AT: [f64; 2] = [612_345.5, 287_654.25];

fn stand_at(room: &mut Room, player: PlayerId, [x, y]: [f64; 2]) {
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, room.floor.height_at(x, y));
    room.set_fighter(player, there);
}

#[test]
fn an_islands_nodes_are_its_trees_felled_rocks_quarried_and_shrubs_reaped_each_worked_from_beside_it() {
    for (seed, climate) in [(3, "woodland"), (5, "highland"), (8, "rainforest"), (13, "tundra")] {
        let plan = isle::Plan::new(seed, climate).expect("a climate that dresses islands");
        let room = Room::island(&plan, AT, None, None, Some(2));
        let drawn = plan.nodes();
        assert_eq!(room.nodes().len(), drawn.len(), "{climate}: one for each the plan draws");
        assert_eq!(room.gather.place, Some("continent-3"), "{climate}: Heartwood Resin's island's table");
        for (node, from) in room.nodes().iter().zip(&drawn) {
            let skill = match from.growth {
                Growth::Tree => Skill::Forestry,
                Growth::Rock => Skill::Quarrying,
                Growth::Shrub => Skill::Gathering,
            };
            assert_eq!(node.skill, skill, "{climate}");
            assert_eq!(node.look, Look::Placement(u32::try_from(from.placement).expect("few")), "{climate}");
            assert_eq!([node.x, node.y], isle::placed(from.at, AT), "{climate}: moved with its island");
            assert!((node.z - room.floor.height_at(node.x, node.y)).abs() < 1e-9, "{climate}: on its ground");
        }
        // Every one is worked from where it says a body stands.
        let mut room = Room::island(&plan, AT, None, None, Some(2));
        let player = room.join().expect("a room with space");
        for (number, from) in (0..).zip(&drawn) {
            stand_at(&mut room, player, isle::placed(from.stand, AT));
            let body = room.fighter(player).expect("in").body;
            let node = room.nodes()[usize::from(number)];
            assert!(room.node_reached(&body, &node, NODE_REACH), "{seed} {climate}: node {number} out of reach");
            assert_eq!(work(&mut room, player, number, true), 0, "{seed} {climate}: node {number} worked");
        }
    }
}

/// A patrol's dungeon by its number, laid.
fn dungeon(number: usize) -> Room {
    Room::dungeon("saltgrass-downs", number, Some((1, 4))).expect("a patrol's dungeon")
}

#[test]
fn a_dungeon_stands_one_to_three_veins_and_at_most_a_pool_apart_against_its_walls_and_the_same_each_time() {
    for number in 0..dungeon::PER_PATROL {
        let room = dungeon(number);
        let nodes = room.nodes();
        let count = |skill: Skill| nodes.iter().filter(|node| node.skill == skill).count();
        assert!((1..=3).contains(&count(Skill::Quarrying)), "{number}: {} veins", count(Skill::Quarrying));
        let waters = room.nodes().iter().filter(|node| matches!(node.look, Look::Water(_))).count();
        assert!(count(Skill::Fishing) <= waters.max(1), "{number}: a pool at most, or its water landmarks'");
        assert_eq!(nodes.len(), count(Skill::Quarrying) + count(Skill::Fishing), "{number}: no other");
        assert_eq!(nodes, dungeon(number).nodes(), "{number}: drawn the same each time");
        for (nth, node) in nodes.iter().enumerate() {
            let others = nodes[..nth].iter();
            assert!(others.clone().all(|other| libm::hypot(other.x - node.x, other.y - node.y) >= DUNGEON_APART_M));
            let water = node.skill == Skill::Fishing && matches!(node.look, Look::Water(_));
            assert!(water || matches!(node.look, Look::Picture(_)), "{number}: a pile's picture or its water");
            // No chest stands where a node does.
            let chest = room.finds.places.iter().any(|place| libm::hypot(place[0] - node.x, place[1] - node.y) < 0.1);
            assert!(!chest, "{number}: a chest's place at {:?}", [node.x, node.y]);
        }
    }
}

#[test]
fn a_dungeons_nodes_keep_off_its_great_spaces_seal_halls_and_pits_hollow_and_each_is_reached_from_beside_it() {
    let patrols = ["saltgrass-downs", "lion-grasslands", "bogmire-sloughs"].into_iter().flat_map(|patrol| {
        (0..dungeon::PER_PATROL).map(move |number| {
            let (seed, style) = dungeon::of_patrol(patrol, number);
            (
                Room::dungeon(patrol, number, Some((1, 4))).expect("a patrol's dungeon"),
                dungeon::Dungeon::forge(seed, style),
            )
        })
    });
    let elites = gear::activities::elite_dungeons().map(|elite| {
        let laid = crate::encounters::encounters_tests::laid_dungeon(elite.id);
        (crate::encounters::encounters_tests::elite_room(elite.id), laid)
    });
    let (mut nodes, mut spaces, mut halls) = (0, 0, 0);
    for (room, laid) in patrols.chain(elites) {
        spaces += laid.spaces.len();
        halls += laid.arenas.len();
        for node in room.nodes() {
            let cell = laid.cell_at([node.x, node.y, node.z]);
            let owner = laid.room_at(cell).expect("in a room");
            assert!(
                !laid.in_space(owner) && !laid.arenas.contains(&owner),
                "{owner}: a great space's or a seal's hall"
            );
            assert!(!laid.in_chamber_shaft(cell), "in a great pit's hollow");
            let body = room.stood_beside([node.x, node.y, node.z]).expect("a body on the floor beside it");
            assert!(room.node_reached(&body, node, NODE_REACH), "reached from {:?}", [body.x, body.y]);
            nodes += 1;
        }
    }
    assert!(nodes > 40 && spaces > 20 && halls > 30, "{nodes} nodes, {spaces} great spaces, {halls} seal halls");
}

/// A dungeon's room laid with its water landmarks: their water glows (x, y, z) and their footprints (west, north, east,
/// south).
pub(crate) type Watered = (Room, Vec<[f64; 3]>, Vec<[f64; 4]>);

/// Dungeons of each style that hold a water landmark, laid from the first seeds that place one.
pub(crate) fn watered() -> Vec<Watered> {
    let mut found = Vec::new();
    for style in dungeon::STYLES {
        let mut of_style = 0;
        for seed in 0..400_u32 {
            let laid = dungeon::Dungeon::forge(seed, style);
            let waters: Vec<&dungeon::Placed> =
                laid.landmarks.iter().filter(|placed| placed.glows.iter().any(|glow| glow[3] == 8.0)).collect();
            if waters.is_empty() {
                continue;
            }
            let glows = waters.iter().flat_map(|placed| placed.glows.iter()).filter(|glow| glow[3] == 8.0);
            let glows = glows.map(|&[x, y, z, _]| [x, y, z]).collect();
            let boxes = waters.iter().map(|placed| {
                let [width, depth] = placed.landmark.cells.map(|cells| cells as f64 * dungeon::CELL_M);
                let [width, depth] = if placed.turns % 2 == 1 { [depth, width] } else { [width, depth] };
                [placed.origin[0], placed.origin[1], placed.origin[0] + width, placed.origin[1] + depth]
            });
            let end = (::foes::roster::REEVE, ::foes::Rank::Miniboss);
            let room = Room::laid_dungeon(style.key, &laid, Some((1, 4)), end, None).expect("its room");
            found.push((room, glows, boxes.collect()));
            of_style += 1;
            if of_style >= 3 {
                break;
            }
        }
    }
    found
}

#[test]
fn a_dungeons_water_landmark_stands_its_fishing_node_at_its_water_reached_from_the_floor_beside_it() {
    let watered = watered();
    assert!(watered.len() >= 6, "{} dungeons with water", watered.len());
    for (room, glows, boxes) in &watered {
        let fished: Vec<&MaterialNode> = room.nodes().iter().filter(|node| node.skill == Skill::Fishing).collect();
        assert_eq!(fished.len(), glows.len(), "one at each water, none drawn at a wall");
        for (node, glow) in fished.iter().zip(glows) {
            assert!(matches!(node.look, Look::Water(_)), "drawn as nothing but its water");
            assert!((node.z - glow[2]).abs() < 1e-9, "at its water's height");
            let inside = |[west, north, east, south]: &[f64; 4]| {
                node.x >= *west && node.x <= *east && node.y >= *north && node.y <= *south
            };
            assert!(boxes.iter().any(inside), "on its landmark: {:?}", [node.x, node.y]);
            let body = room.stood_beside([node.x, node.y, node.z]).expect("a body on the floor beside it");
            assert!(room.node_reached(&body, node, NODE_REACH), "reached from {:?}", [body.x, body.y]);
            assert_eq!(room.floor.standing_clear([body.x, body.y, body.z]), [body.x, body.y, body.z]);
        }
        assert!(room.nodes().iter().any(|node| node.skill == Skill::Quarrying), "its veins");
    }
}

#[test]
fn a_dungeons_vein_is_worked_once_each_run_by_each_account() {
    let mut room = dungeon(0);
    let player = room.join().expect("a room with space");
    room.own(player, "account-a");
    let vein = room.nodes().iter().position(|node| node.skill == Skill::Quarrying).expect("a vein");
    let (number, node) = (u8::try_from(vein).expect("few"), room.nodes()[vein]);
    room.players.get_mut(&player).expect("in").fighter.health = 1e9;
    stand_at(&mut room, player, [node.x, node.y]);
    assert_eq!(work(&mut room, player, number, false), 0, "quarried");
    room.set_minute(room.minute + 60 * 24 * 2);
    room.leave(player);
    let back = room.join().expect("a room with space");
    room.own(back, "account-a");
    assert!(!room.nodes_for(back).any(|(index, _)| index == number), "spent for the run, however long it lasts");
}

#[test]
fn a_passages_vein_is_quarried_and_pictured_as_ore() {
    let resources = &gear::catalogue::catalogue().resources;
    for (number, resource) in resources.iter().enumerate() {
        let vein = MaterialNode::vein([0.0; 3], u8::try_from(number).expect("few"));
        assert_eq!(vein.skill, Skill::Quarrying, "{}", resource.id);
        let pictured = vein.pictured().and_then(|at| resources.get(usize::from(at))).expect("pictured");
        assert_eq!(MaterialNode::of_resource([0.0; 3], vein.pictured().expect("a pile")).skill, Skill::Quarrying);
        assert!(pictured.id == resource.id || pictured.id == "cairn_iron", "{}: {}", resource.id, pictured.id);
    }
}

const HUB: &str = "underbough";
const WEEK: u64 = 2_900;

/// The tract of Underbough's forest's week at `depth`, and its kind.
fn tract_at(depth: u32) -> Tract {
    let venture = Venture::of(wilds::forest(HUB).expect("Underbough's forest"), WEEK);
    venture.tract(&venture.stop(depth))
}

#[test]
fn a_forest_blocks_nodes_are_its_trees_felled_and_ferns_reaped_apart_alike_in_every_copy_and_worked_beside_them() {
    let (mut trees, mut ferns) = (0, 0);
    for depth in 1..=7 {
        let tract = tract_at(depth);
        let room = Room::forest(&tract, (HUB, WEEK, depth));
        let drawn = forest_nodes(&tract);
        assert_eq!(room.nodes(), Room::forest(&tract_at(depth), (HUB, WEEK, depth)).nodes(), "{depth}: every copy");
        assert_eq!(room.nodes().len(), drawn.len() + usize::from(tract.pond.is_some()), "{depth}: and its pond");
        assert_eq!(room.gather.place, Some("beacon-shore"), "{depth}: the Beacon Shore's table");
        let count = |growth: Growth| drawn.iter().filter(|node| node.growth == growth).count();
        assert!(count(Growth::Tree) <= 3 && count(Growth::Shrub) <= 2 && count(Growth::Rock) == 0, "{depth}");
        (trees, ferns) = (trees + count(Growth::Tree), ferns + count(Growth::Shrub));
        for (number, (node, from)) in room.nodes().iter().zip(&drawn).enumerate() {
            let role = catalog().module(tract.placements[from.placement].module).role;
            let skill = if role == Role::Tree { Skill::Forestry } else { Skill::Gathering };
            assert!(matches!(role, Role::Tree | Role::Shrub), "{depth}: a tree or a fern, not {role:?}");
            assert_eq!((node.skill, node.look), (skill, Look::Placement(from.placement as u32)), "{depth}");
            assert_eq!([node.x, node.y], from.at, "{depth}: in the tract's own frame");
            let apart = |other: &&isle::nodes::Node| libm::hypot(other.at[0] - from.at[0], other.at[1] - from.at[1]);
            let before = drawn[..number].iter();
            assert!(before.clone().all(|other| apart(&other) >= NODES_APART_M), "{depth}: apart");
            assert!(before.clone().all(|other| other.placement != from.placement), "{depth}: twice");
        }
        // Every one is worked from where it says a body stands.
        let mut room = Room::forest(&tract, (HUB, WEEK, depth));
        let player = room.join().expect("a room with space");
        for (number, from) in (0..).zip(&drawn) {
            assert!(tract.ground.stands_at(from.stand[0], from.stand[1]), "{depth}: node {number} stood on ground");
            room.players.get_mut(&player).expect("in").fighter.health = 1e9;
            stand_at(&mut room, player, from.stand);
            let body = room.fighter(player).expect("in").body;
            let node = room.nodes()[usize::from(number)];
            assert!(room.node_reached(&body, &node, NODE_REACH), "{depth}: node {number} out of reach");
            assert_eq!(work(&mut room, player, number, true), 0, "{depth}: node {number} worked");
        }
    }
    assert!(trees > 0 && ferns > 0, "trees felled and ferns reaped");
}

#[test]
fn a_forest_blocks_node_worked_stays_spent_for_its_character_in_every_copy_until_the_day_turns() {
    let depth = 2;
    let tract = tract_at(depth);
    let block = || Room::forest(&tract, (HUB, WEEK, depth));
    let joined = |room: &mut Room, character: &Character| {
        let player = room.join().expect("a room with space");
        assert!(room.restore_character(player, &character.to_json()), "let in");
        room.players.get_mut(&player).expect("in").fighter.health = 1e9;
        stand_at(room, player, forest_nodes(&tract)[0].stand);
        player
    };
    let mut room = block();
    let player = joined(&mut room, &Character::starting());
    assert_eq!(work(&mut room, player, 0, true), 0, "worked");
    let kept = room.player(player).expect("in").character.clone();
    let mut copy = block();
    let again = joined(&mut copy, &kept);
    assert!(!copy.nodes_for(again).any(|(number, _)| number == 0), "spent in another copy");
    assert_eq!(work(&mut copy, again, 0, true), OUT_OF_REACH, "and not worked there");
    assert!(copy.nodes_for(again).any(|(number, _)| number == 1), "the others stand");
    copy.set_minute(copy.minute + 60 * 24);
    copy.tick();
    assert!(copy.nodes_for(again).any(|(number, _)| number == 0), "back once the day turns");
    let mut later = block();
    later.set_minute(60 * 24);
    let next_day = joined(&mut later, &kept);
    assert!(later.nodes_for(next_day).any(|(number, _)| number == 0), "nor kept spent into the next day");
}

#[test]
fn a_forest_blocks_node_one_character_worked_stands_for_another_character_of_the_same_account() {
    let depth = 2;
    let tract = tract_at(depth);
    let mut room = Room::forest(&tract, (HUB, WEEK, depth));
    let stand = forest_nodes(&tract)[0].stand;
    let first = room.join().expect("a room with space");
    assert!(room.own(first, "account") && room.restore_character(first, &Character::starting().to_json()));
    room.players.get_mut(&first).expect("in").fighter.health = 1e9;
    stand_at(&mut room, first, stand);
    assert_eq!(work(&mut room, first, 0, true), 0, "the first character works it");
    room.leave(first);
    let second = room.join().expect("a room with space");
    assert!(room.own(second, "account") && room.restore_character(second, &Character::starting().to_json()));
    room.players.get_mut(&second).expect("in").fighter.health = 1e9;
    stand_at(&mut room, second, stand);
    assert_eq!(work(&mut room, second, 0, true), 0, "the second works it for the first time");
}
