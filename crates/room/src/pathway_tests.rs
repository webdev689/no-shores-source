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
    let out = room.join_at(1).expect("out of the second mission's run");
    let body = room.fighter(out).expect("in").body;
    let inside = crate::entrances::BEFORE_DOOR_M;
    assert!((body.x - (GATE[0] - inside)).abs() < 1e-9 && (body.y - GATE[1]).abs() < 1e-9, "under the arch");
    assert!((body.facing - GATE[2]).abs() < 1e-9, "facing into the town");
    assert!(room.join_at(missions.len()).is_none(), "no mission's mouth past the last");
    let mut gateless = town();
    gateless.pathway = None;
    assert!(gateless.join_at(0).is_none(), "a town with no gate has no mouth");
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

/// A character pledged with every quest but the test's done, on the test's story.
fn on_it(defs: &QuestsDef) -> Character {
    let mut character = Character::starting();
    (character.story.prologue, character.allegiance.pledge) = (true, 1);
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, place) in &mut character.quests.places {
        place.done = id != "fixture-gate";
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

/// How far past the gate's line its towers reach toward the ride: half their depth along the lane (`city::gate`).
const CLEAR_OF_ARCH_M: f64 = 3.5;

/// A town with a player on the file's story `story` at its step `way`, a reach of the gate come up to from 15 m inside
/// the town, every other road done; the town once the step's foes stand.
fn come_up_to_the_gate(story: &str, way: &str) -> Room {
    let defs = gear::quests::quests();
    let at = defs.quests.iter().position(|quest| quest.id == story).expect("the file's story");
    let step = defs.quests[at].tasks.iter().position(|task| task.id == way).expect("its step");
    let mut character = Character::starting();
    (character.story.prologue, character.allegiance.pledge) = (true, 1);
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, place) in &mut character.quests.places {
        place.done = id != story;
    }
    let place = character.quests.places.get_mut(story).expect("the story kept");
    (place.task, place.counts) = (way.to_owned(), vec![0]);
    let mut room = town();
    let player = joined(&mut room, &character, [GATE[0] - 15.0, GATE[1]]);
    let task = |room: &Room| room.player(player).expect("in").character.now_in(defs, Lane::Story);
    assert_eq!(task(&room), Some((at, step)), "{way}: every player walks it");
    room.tick();
    assert_eq!(task(&room), Some((at, step + 1)), "{way}: found coming up to the gate, its foes next");
    // The mesh round the mouth is baked a step a tick before they stand.
    for _ in 0..600 {
        if room.living_foes() > 0 {
            break;
        }
        room.tick();
    }
    room
}

#[test]
fn each_missions_foes_at_the_gate_stand_past_its_arch_on_the_rides_side_none_inside_the_town() {
    for (story, way) in [("under-the-downs", "the-way-down"), ("tollhaven", "the-way-over")] {
        let room = come_up_to_the_gate(story, way);
        assert_eq!(room.living_foes(), 3, "{story}: its foes stand at the gate");
        for foe in room.foes.values() {
            let past = foe.fighter.body.x - GATE[0];
            assert!(past > CLEAR_OF_ARCH_M, "{story}: one {past} m past the gate's line, toward the ride");
        }
    }
}

#[test]
fn one_who_declines_the_gates_question_is_turned_back_under_its_arch_and_one_who_takes_it_sets_out_from_there() {
    use crate::ForestAsk;
    let mut room = town();
    assert!(room.open_ride("underbough", [390.0, GATE[1]]), "Underbough's ride");
    let not_at_way = gear::Refusal::NotAtWay as u8 + 1;
    let out = joined(&mut room, &Character::starting(), [GATE[0] + 6.0, GATE[1] + 2.0]);
    assert_eq!(room.ask_forest(out, ForestAsk::TurnBack), 0);
    let body = room.fighter(out).expect("in").body;
    let inside = crate::entrances::BEFORE_DOOR_M;
    assert!((body.x - (GATE[0] - inside)).abs() < 1e-9 && (body.y - GATE[1]).abs() < 1e-9, "under the arch");
    assert!((body.facing - GATE[2]).abs() < 1e-9, "facing into the town");
    let far = joined(&mut room, &Character::starting(), [GATE[0] + 60.0, GATE[1]]);
    assert_eq!(room.ask_forest(far, ForestAsk::TurnBack), not_at_way, "out on the ride, past the gate's reach");
    assert_eq!(room.ask_forest(far, ForestAsk::SetOut), not_at_way, "nor set out there, short of the ride's end");
    let going = joined(&mut room, &Character::starting(), [GATE[0] + 6.0, GATE[1]]);
    assert_eq!(room.ask_forest(going, ForestAsk::SetOut), 0, "set out from the gate");
    let trip = room.player(going).expect("in").character.trek.clone().expect("under way");
    assert_eq!((trip.hub.as_str(), trip.depth), ("underbough", 1), "into the forest's first block");
    let mut gateless = town();
    gateless.pathway = None;
    let lost = joined(&mut gateless, &Character::starting(), [GATE[0] + 6.0, GATE[1]]);
    assert_eq!(gateless.ask_forest(lost, ForestAsk::TurnBack), not_at_way, "no gate to turn back at");
}
