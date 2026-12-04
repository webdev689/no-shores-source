//! A hub town's Pathway Gate: each mission begun from its node has its mouth laid at the gate's arch, a quest place
//! of its own name, none the town's own gate; one out of a mission's run stands under the arch facing into the town;
//! and coming into a house's run meets no goal at the town's own Pathway Gate, as it meets one at its own mouth.

use crate::quests::quests_tests::joined;
use crate::{Floor, NodeKind, Room, RunOf, Section};
use gear::Character;
use gear::missions::{mission, of_node};
use gear::quests::{Lane, QuestsDef, quests_with};

/// The gate's arch's middle, and the bearing into the town, due west (radians clockwise from north).
const GATE: [f64; 3] = [150.0, 12.0, -core::f64::consts::FRAC_PI_2];

fn town() -> Room {
    let ring = vec![[-400.0, -400.0], [400.0, -400.0], [400.0, 400.0], [-400.0, 400.0]];
    let section = Section { ring, spawns: vec![[0.0, 0.0]], falls_kill: true, fall_zones: Vec::new() };
    let mut room =
        Room::garrisoned_round(Floor::Flat, Vec::new(), section, NodeKind::Social, ("underbough", None), None);
    room.open_pathway(GATE);
    room
}

#[test]
fn each_mission_begun_from_underbough_has_its_own_mouth_at_the_gate_and_comes_out_under_its_arch_facing_in() {
    let mut room = town();
    let missions: Vec<_> = of_node("underbough").collect();
    assert_eq!(missions.len(), 11, "the story's first two and the houses' nine");
    for def in &missions {
        let mouths: Vec<_> = room.quests.places.iter().filter(|place| place.name == def.mouth).collect();
        assert_eq!(mouths.len(), 1, "{}: one mouth of its name", def.id);
        assert_eq!(mouths[0].at, [GATE[0], GATE[1]], "{}: at the gate's arch", def.id);
        assert_ne!(def.mouth, "Pathway Gate", "{}: never the town's own gate", def.id);
    }
    let out = room.join_at(dungeon::PER_PATROL + 1).expect("out of the second mission's run");
    let body = room.fighter(out).expect("in").body;
    let inside = crate::entrances::BEFORE_DOOR_M;
    assert!((body.x - (GATE[0] - inside)).abs() < 1e-9 && (body.y - GATE[1]).abs() < 1e-9, "under the arch");
    assert!((body.facing - GATE[2]).abs() < 1e-9, "facing into the town");
    assert!(room.join_at(dungeon::PER_PATROL + missions.len()).is_none(), "no mission's mouth past the last");
    assert!(room.join_at(0).is_none(), "a patrol's dungeon's number is no mouth here");
    let mut gateless = town();
    gateless.pathway = None;
    assert!(gateless.join_at(dungeon::PER_PATROL).is_none(), "a town with no gate has no mouth");
}

/// A story of the test's own whose first task waits at `place` in Underbough, and a second elsewhere after it.
fn waiting_at(place: &str) -> &'static QuestsDef {
    let task = serde_json::json!({ "id": "there", "task": "Fixture way", "goals": [{ "kind": "reach",
        "text": "Fixture place", "node": "underbough", "place": place }] });
    let word = serde_json::json!({ "id": "word", "task": "Fixture word", "goals": [{ "kind": "reach",
        "text": "Fixture word", "node": "overlook", "place": "Fixture square" }] });
    let quest = serde_json::json!({ "id": "fixture-gate", "name": "Fixture gate", "faction": 0, "story": true,
        "begin": "fixtureBegin", "tasks": [task, word] });
    quests_with(&[quest.to_string()])
}

/// A character pledged with every road but the test's done, on the test's story; walked as the test character walks
/// it, as the houses' missions are not yet live.
fn on_it(defs: &QuestsDef) -> Character {
    let mut character = Character::starting();
    character.testing = true;
    (character.story.prologue, character.allegiance.pledge) = (true, 1);
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, road) in &mut character.quests.roads {
        road.done = id != "fixture-gate";
    }
    character
}

#[test]
fn coming_into_a_houses_run_meets_its_own_mouths_goal_and_never_one_at_the_towns_pathway_gate() {
    let def = mission("stormcallers-1").expect("the Stormcallers' first");
    let walked = |defs: &'static QuestsDef| {
        let mut room = Room::dungeon_run(&RunOf::Mission { id: def.id.clone() }, gear::Difficulty::Normal, 29_000_000)
            .expect("its run opens");
        room.set_quest_defs(defs);
        let player = joined(&mut room, &on_it(defs), [0.0, 0.0]);
        room.player(player).expect("in").character.now_in(defs, Lane::Story).map(|(_, task)| task)
    };
    assert_eq!(walked(waiting_at("Pathway Gate")), Some(0), "the town's gate still waits");
    assert_eq!(walked(waiting_at(&def.mouth)), Some(1), "past its own mouth by being in its run");
}

#[test]
fn the_files_story_finds_its_way_down_coming_up_to_the_gate_and_the_mouths_guards_stand_there() {
    let defs = gear::quests::quests();
    let story = defs.quests.iter().position(|quest| quest.id == "under-the-downs").expect("the file's story");
    let mut character = Character::starting();
    (character.story.prologue, character.allegiance.pledge) = (true, 1);
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, road) in &mut character.quests.roads {
        road.done = id != "under-the-downs";
    }
    let road = character.quests.roads.get_mut("under-the-downs").expect("the story kept");
    (road.task, road.counts) = ("the-way-down".to_owned(), vec![0]);
    let mut room = town();
    let player = joined(&mut room, &character, [GATE[0] - 15.0, GATE[1]]);
    let task = |room: &Room| room.player(player).expect("in").character.now_in(defs, Lane::Story);
    assert_eq!(task(&room), Some((story, 1)), "on the way down, every player walks it");
    room.tick();
    assert_eq!(task(&room), Some((story, 2)), "found coming up to the gate: the guards next");
    // The mesh round the mouth is baked a step a tick before they stand.
    for _ in 0..600 {
        if room.living_foes() > 0 {
            break;
        }
        room.tick();
    }
    assert_eq!(room.living_foes(), 3, "its guards stand at the gate");
}
