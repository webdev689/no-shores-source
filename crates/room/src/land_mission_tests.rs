//! A story mission's run laid on land: the second mission's harbour, Greyhythe, as the bake lays it on Saltmere. Its
//! fights stand at the node's places of their names, one at a time in the way's order, each with a checkpoint back
//! toward the last; Portreeve Calder stands alone on the quay once the four before him are cleared, and duels, calling
//! no one.

use crate::{Floor, PlayerId, Room, Section};
use ::foes::Rank;
use ::foes::roster::PORTREEVE;
use combat::fighter::Action;
use gear::missions::mission;
use gear::quests::Place;
use std::sync::OnceLock;

/// The Unix minute the runs open at.
const MINUTE: u64 = 29_000_000;

/// Greyhythe's node file as the bake writes it, its continent baked once for every test.
fn greyhythe() -> &'static serde_json::Value {
    static FILE: OnceLock<serde_json::Value> = OnceLock::new();
    FILE.get_or_init(|| {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let read =
            |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository");
        let world = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
        let continent = world.continents.into_iter().find(|each| each.id == "continent-1").expect("continent-1");
        let edits = land::edits::parse(&read("content/world/land/continent-1.json")).expect("the edits parse");
        let builders = bake::builders(&root).expect("the builders read");
        let blocks = city::rmb::Blocks::from_index(&read("content/world/rmb/index.json")).expect("the RMB index reads");
        let nodes = bake::nodes_of(&continent, edits, &blocks, &builders).expect("continent-1 bakes");
        let node = nodes.into_iter().find(|node| node.id == "greyhythe").expect("Greyhythe is laid");
        serde_json::to_value(node).expect("its file writes")
    })
}

/// The harbour's run, opened from its node's file.
fn run() -> Room {
    let file = greyhythe();
    let read = |key: &str| file[key].clone();
    let ground = serde_json::from_value(read("ground")).expect("its ground reads");
    let boxes: Vec<[f64; movement::floats::BLOCK_FLOATS]> = serde_json::from_value(read("boxes")).expect("its boxes");
    let blocks = boxes.iter().map(movement::Block::from_floats).collect();
    let ring = serde_json::from_value(read("ring")).expect("its ring");
    let spawns = serde_json::from_value(read("spawns")).expect("its spawns");
    let places: Vec<Place> = serde_json::from_value(read("places")).expect("its places");
    let section = Section { ring, spawns, falls_kill: false };
    Room::land_mission_run("mission-2", (Floor::land(ground), blocks, section), &places, MINUTE)
        .expect("the harbour's run opens")
}

/// Stands a player in the middle of the run's fight `nth`.
fn into_fight(room: &mut Room, player: PlayerId, nth: usize) {
    let at = room.quests.places[nth].at;
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y) = (at[0], at[1]);
    there.body.z = crate::standing_on(&room.floor, &room.blocks, at[0], at[1]).z;
    room.set_fighter(player, there);
}

/// Fells fight `nth` stage by stage until it is cleared, or as long as a fight's stages could take.
fn fell_fight(room: &mut Room, nth: usize) {
    for _ in 0..8 {
        for id in room.fight_standing(nth) {
            let foe = room.foes.get_mut(&id).expect("standing");
            (foe.fighter.health, foe.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
        }
        for _ in 0..3 {
            room.tick();
        }
        if room.mission().is_some_and(|mission| mission.cleared.contains(&nth)) {
            return;
        }
    }
    panic!("fight {nth} is never cleared");
}

#[test]
fn the_harbours_run_opens_on_greyhythe_its_fights_at_its_places_in_the_ways_order_with_nothing_standing() {
    let room = run();
    let def = mission("mission-2").expect("the second mission");
    let names: Vec<&str> = room.quests.places.iter().map(|place| place.name.as_str()).collect();
    assert_eq!(names, def.places().collect::<Vec<_>>(), "its quest places, in the way's order");
    assert_eq!(names.last(), Some(&"The Long Quay"), "the duel on the quay");
    assert_eq!(room.quests.node.as_deref(), Some("saltgrass-downs--mission-2"));
    assert!(room.foes.is_empty(), "nothing stands");
    let fights = &room.mission().expect("a mission").fights;
    for fight in fights {
        assert!(
            !fight.spots.is_empty() && fight.checkpoint.is_some(),
            "{}: its foes' spots and its checkpoint",
            fight.place.name
        );
        for spot in &fight.spots {
            let apart = libm::hypot(spot[0] - fight.place.at[0], spot[1] - fight.place.at[1]);
            assert!(apart < fight.place.radius, "{}: its foes stand at it", fight.place.name);
        }
    }
    let boss = fights.last().unwrap();
    assert_eq!((boss.boss, boss.spots.len()), (true, 1), "Calder alone");
    assert!(room.quests.grounds.len() >= def.places().count(), "a mesh round every place");
}

#[test]
fn on_land_the_fights_stand_one_at_a_time_in_the_ways_order_and_calder_last_alone_calling_no_one() {
    let def = mission("mission-2").unwrap();
    let mut room = run();
    let player = room.join().expect("in");
    let last = def.fights.len();
    into_fight(&mut room, player, last);
    room.tick();
    assert!(room.foes.is_empty(), "the quay stands no one while the fights before it are not cleared");
    into_fight(&mut room, player, 1);
    room.tick();
    assert!(room.foes.is_empty(), "nor the stores before the yard");
    for nth in 0..last {
        into_fight(&mut room, player, nth);
        room.tick();
        let standing = room.fight_standing(nth);
        assert_eq!(standing.len(), def.fights[nth].foes.len(), "{}: its own foes, for one", def.fights[nth].place);
        let checkpoints = room.respawning.checkpoints.len();
        fell_fight(&mut room, nth);
        assert!(room.respawning.checkpoints.len() >= checkpoints, "its checkpoint laid");
    }
    into_fight(&mut room, player, last);
    room.tick();
    let calder = room.fight_standing(last);
    assert_eq!(calder.len(), 1, "Calder alone on the quay");
    let brain = &room.foes[&calder[0]].brain;
    assert_eq!((brain.foe_type.number, brain.rank), (PORTREEVE, Rank::Boss));
    assert!(brain.foe_type.boss_phases.iter().all(|phase| phase.calls.is_none()), "a duel: he calls no one");
    fell_fight(&mut room, last);
    assert!(room.run.as_ref().is_some_and(|run| run.won), "the run won as he is beaten");
}
