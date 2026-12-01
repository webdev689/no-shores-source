//! A patrol's breakables in its room, laid from its node file as the bake writes it: a barrel walls a body until a
//! player's swing smashes it, its blocks leave the course and every player is told; a foe's blow never breaks one;
//! and each stands again, its blocks back in the course, as the patrol's containers are drawn again, never round a
//! body standing in its place.

use super::{Breakable, Kind};
use crate::judging::EventKind;
use crate::{Floor, PlayerId, Room, Section};
use combat::Happening;
use combat::sight::bearing;
use movement::{Block, Near, TUNING};
use std::path::Path;
use std::sync::OnceLock;

/// The Saltgrass Downs as the bake writes it.
fn saltgrass() -> &'static bake::NodeFile {
    static NODE: OnceLock<bake::NodeFile> = OnceLock::new();
    NODE.get_or_init(|| {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let read = |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files");
        let layout = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
        let continent = layout.continents.iter().find(|continent| continent.id == "continent-1").expect("continent-1");
        let edits = land::edits::parse(&read("content/world/land/continent-1.json")).expect("the edits parse");
        let builders = bake::builders(&root).expect("the builders read");
        let city = city::blocks::Blocks::from_index(&read("content/world/town/index.json"))
            .expect("the town library's index reads");
        let nodes = bake::nodes_of(continent, edits, &city, &builders).expect("continent-1 bakes");
        nodes.into_iter().find(|node| node.id == "saltgrass-downs").expect("the Saltgrass Downs")
    })
}

/// Its room opened as `open_node` opens a patrol's (`room-wasm` node_door.rs), its finds and breakables laid, a player
/// in it and every foe fallen.
fn patrol() -> (Room, PlayerId) {
    let node = saltgrass();
    let blocks = node.boxes.iter().map(|&floats| Block::from_floats(&floats)).collect();
    let section = Section { ring: node.ring.clone(), spawns: node.spawns.clone(), falls_kill: false };
    let mut room = Room::garrisoned(Floor::land(node.ground.clone()), blocks, section, node.kind, (&node.id, None));
    room.lay_finds(&node.chests, node.holders.clone());
    let laid: Vec<super::Laid> = node.breakables.iter().map(|each| (each.kind, each.at, each.boxes.clone())).collect();
    room.lay_breakables(&laid);
    let player = room.join().expect("space");
    room.tick();
    for found in room.foes.values_mut() {
        found.fighter.health = 0.0;
        found.fighter.action = combat::fighter::Action::Dead { elapsed: 0 };
    }
    room.tick();
    (room, player)
}

/// The first barrel the room lays, its number and itself.
fn barrel(room: &Room) -> (usize, Breakable) {
    let mut list = room.finds.breakables.list.iter().copied().enumerate();
    list.find(|(_, each)| each.kind == Kind::Barrel).expect("a barrel stood by a wall")
}

/// Its middle at its foot.
fn middle(at: [f64; 6]) -> [f64; 3] {
    [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3]), at[4]]
}

/// Whether a body could stand at its middle.
fn room_there(room: &Room, at: [f64; 6]) -> bool {
    let [x, y, z] = middle(at);
    movement::blocks::room_at(&room.blocks, x, y, z + 0.05, TUNING.height)
}

/// Stands the player beside it, out from the side of its box `toward` the wall's away side, aimed at its middle.
fn stand_beside(room: &mut Room, player: PlayerId, at: [f64; 6]) {
    let [x, y, z] = middle(at);
    let mut there = *room.fighter(player).expect("in");
    let beside = [[at[0] - 0.4 - TUNING.radius, y], [at[2] + 0.4 + TUNING.radius, y], [x, at[1] - 0.4 - TUNING.radius]]
        .into_iter()
        .chain([[x, at[3] + 0.4 + TUNING.radius]])
        .find(|&[bx, by]| movement::blocks::room_at(&room.blocks, bx, by, z + 0.05, TUNING.height))
        .expect("open ground on one side");
    (there.body.x, there.body.y, there.body.z) = (beside[0], beside[1], z);
    there.aim = bearing(beside, [x, y]);
    there.body.facing = there.aim;
    room.set_fighter(player, there);
}

#[test]
fn a_patrols_vessels_are_the_dungeons_own_sizes() {
    assert_eq!(
        [layout::breakables::POT, layout::breakables::URN, layout::breakables::BARREL],
        [crate::dungeon_ground::pots::POT, crate::dungeon_ground::pots::URN, crate::dungeon_ground::pots::BARREL]
    );
    assert_eq!(layout::breakables::LIGHT_MOST, dungeon::models::SMASHED_MOST);
}

#[test]
fn a_patrols_barrel_walls_a_body_until_a_players_swing_smashes_it_and_its_blocks_leave_the_course() {
    let (mut room, player) = patrol();
    let node = saltgrass();
    assert_eq!(room.finds.breakables.list.len(), node.breakables.len(), "every one its section holds is laid");
    let (number, each) = barrel(&room);
    let blocks = room.finds.breakables.blocks[number].clone();
    assert!(!blocks.is_empty() && blocks.iter().all(|block| room.blocks.all().contains(block)), "in the course");
    assert!(!room_there(&room, each.at), "no body stands in it");
    let foe = *room.foes.keys().next().expect("a foe");
    assert!(!room.break_at(foe, middle(each.at), 0.5), "a foe's blow never breaks one");
    stand_beside(&mut room, player, each.at);
    let striker = *room.fighter(player).expect("in");
    room.happened(player, &striker, Some(Happening::Struck(crate::arts::arts_tests::chop())), &[]);
    assert!(!room.finds.breakables.list[number].standing, "smashed by the swing");
    let told = room.events.iter().any(|event| event.kind == EventKind::Broke && event.amount == number as f64);
    assert!(told, "every player told which broke");
    assert!(blocks.iter().all(|block| !room.blocks.all().contains(block)), "its blocks out of the course");
    assert!(room_there(&room, each.at), "a body stands where it stood");
    let bits = room.broken_bits();
    assert_eq!(bits.len(), node.breakables.len().div_ceil(8));
    assert_eq!(bits[number / 8] & (1 << (number % 8)), 1 << (number % 8), "the snapshot's bit says so");
}

#[test]
fn a_smashed_barrel_stands_again_as_the_patrols_containers_are_drawn_again_never_round_a_body() {
    let (mut room, player) = patrol();
    let (number, each) = barrel(&room);
    let count = room.blocks.all().len();
    assert!(room.break_at(player, middle(each.at), 0.15));
    let [x, y, z] = middle(each.at);
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, z);
    room.set_fighter(player, there);
    room.finds.searchable_until = room.clock;
    room.keep_finds();
    assert!(room.finds.breakables.list[number].waits, "it waits to stand again with the containers");
    assert!(!room.finds.breakables.list[number].standing, "not round the body standing in its place");
    there.body.x += 6.0;
    room.set_fighter(player, there);
    room.keep_breakables();
    assert!(room.finds.breakables.list[number].standing, "it stands again once its place is clear");
    assert_eq!(room.blocks.all().len(), count, "its blocks back in the course");
    assert_eq!(
        room.blocks.all(),
        room.finds.breakables.course.as_slice(),
        "each where it was laid, as the page lays it"
    );
    assert!(!room_there(&room, each.at), "walling a body again");
}

#[test]
fn a_patrol_with_no_finds_still_stands_its_breakables_again_on_the_containers_turn() {
    let (mut room, player) = patrol();
    room.finds.places.clear();
    room.finds.holders.clear();
    let (number, each) = barrel(&room);
    assert!(room.break_at(player, middle(each.at), 0.15));
    room.finds.searchable_until = room.clock;
    room.keep_finds();
    assert!(room.finds.breakables.list[number].waits, "it waits to stand again, no container drawn");
    room.keep_finds();
    assert!(room.finds.breakables.list[number].standing, "it stands again");
    assert!(room.finds.searchable_until > room.clock, "and the next turn is set");
}

#[test]
fn every_patrol_container_that_smashes_is_known_as_its_holder() {
    let (room, _) = patrol();
    let same =
        |held: &crate::finds::Holder, at: [f64; 6]| held.iter().zip(at).all(|(one, other)| (one - other).abs() < 1e-6);
    let smashing: Vec<[f64; 6]> =
        room.finds.breakables.list.iter().filter(|each| each.kind == Kind::Wood).map(|each| each.at).collect();
    let near = |held: &crate::finds::Holder, at: [f64; 6]| {
        held.iter().zip(at).take(4).all(|(one, other)| (one - other).abs() < 0.05)
    };
    let holders = room.finds.holders.iter().filter(|held| smashing.iter().any(|&at| near(held, at)));
    for held in holders {
        assert!(smashing.iter().any(|&at| same(held, at)), "a holder that smashes is matched to the bit: {held:?}");
    }
}

#[test]
fn a_smashed_container_drawn_again_keeps_its_number_and_is_searchable_only_once_it_stands() {
    let (mut room, player) = patrol();
    let smashing = |held: &crate::finds::Holder| {
        room.finds.breakables.list.iter().any(|each| {
            each.kind == Kind::Wood && held.iter().zip(each.at).all(|(one, other)| (one - other).abs() < 1e-6)
        })
    };
    let held = *room.finds.holders.iter().find(|held| smashing(held)).expect("a container that smashes");
    // It alone, so it is drawn again on every turn.
    room.finds.holders = vec![held];
    room.finds.searchable = vec![(0, 9_999)];
    let other = room.join().expect("space");
    let searchable = |room: &Room, who: PlayerId| room.searchables_for(who).iter().any(|&(_, box_of)| box_of == held);
    let [x, y, z] = middle(held[..6].try_into().expect("a box"));
    assert!(room.break_at(player, [x, y, z + 0.3], 0.15));
    assert!(room.opened_by(player).contains(&9_999), "its search paid");
    // Drawn again while it lies smashed: someone stands in its place.
    let mut there = *room.fighter(other).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, z);
    room.set_fighter(other, there);
    room.finds.searchable_until = room.clock;
    room.keep_finds();
    assert_eq!(room.finds.searchable, vec![(0, 9_999)], "drawn again, it keeps its number");
    assert!(!searchable(&room, other), "not searchable while it lies smashed");
    assert!(room.finds.standing(9_999).is_none(), "nor searched");
    there.body.x += 6.0;
    room.set_fighter(other, there);
    room.keep_breakables();
    assert!(searchable(&room, other), "searchable once it stands");
    assert!(!searchable(&room, player), "but not again by whoever smashed it");
}

#[test]
fn a_block_stood_since_the_course_was_laid_survives_a_breakable_broken_and_stood_again() {
    let (mut room, player) = patrol();
    // A fissure's spire, stood on the course after it was laid.
    let spire = Block::from_floats(&[10.0, 10.0, 11.0, 11.0, 4.0, 0.0]);
    room.stand_block(spire);
    let (number, each) = barrel(&room);
    assert!(room.break_at(player, middle(each.at), 0.15));
    assert!(room.blocks.all().contains(&spire), "the spire stands as the barrel breaks");
    room.finds.searchable_until = room.clock;
    room.keep_finds();
    room.keep_breakables();
    assert!(room.finds.breakables.list[number].standing, "the barrel stands again");
    assert!(room.blocks.all().contains(&spire), "and the spire with it");
    let course = room.finds.breakables.course.len();
    assert_eq!(room.blocks.all().len(), course + 1, "the course as laid, and the spire");
}
