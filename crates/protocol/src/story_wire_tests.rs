//! The story walked beside the house's quest on the wire: the gear message carries the story quest, its task, its
//! counts and where its next goal stands, apart from the house's quest's; and the bytes and the test's own story quest
//! are written for the client's test (`gear_story.bin`, `story_quest.json`), so the page reads what the room sends.

use crate::gear_wire::gear_bytes;
use crate::wire::overlook::wire as messages;
use gear::Character;
use gear::quests::quests_with;
use room::Room;

/// A story quest of the test's own: two foes felled anywhere, then a place reached in the room's node.
const STORY: &str = r#"{
    "id": "fixture-story", "name": "Fixture story", "faction": 0, "story": true, "begin": "fixtureBegin",
    "tasks": [
        { "id": "fell", "task": "Fixture fell", "goals": [{ "kind": "kill", "text": "Fixture foes", "count": 2 }] },
        { "id": "go", "task": "Fixture go", "goals": [{ "kind": "reach", "text": "Fixture gate",
          "node": "saltgrass-downs", "place": "Fixture gate" }] }
    ]
}"#;

#[test]
fn the_story_walked_beside_the_house_quest_goes_out_with_its_task_counts_and_mark_and_is_written_for_the_page() {
    let defs = quests_with(&[STORY.to_owned()]);
    let ring = vec![[-200.0, -200.0], [200.0, -200.0], [200.0, 200.0], [-200.0, 200.0]];
    let section = room::Section { ring, spawns: vec![[0.0, 180.0]], falls_kill: false, fall_zones: Vec::new() };
    let mut room =
        Room::garrisoned(room::Floor::Flat, Vec::new(), section, room::NodeKind::Social, ("saltgrass-downs", None));
    room.set_quest_defs(defs);
    room.set_places(vec![gear::quests::Place { name: "Fixture gate".to_owned(), at: [50.0, -20.0], radius: 30.0 }]);
    let mut character = Character::starting();
    character.allegiance.pledge = 1;
    let place = gear::quests::QuestPlace { task: "go".to_owned(), counts: vec![0], ..Default::default() };
    character.quests.places.insert("fixture-story".to_owned(), place);
    // The file's own story done, so the test's is the one walked.
    for id in ["under-the-downs", "tollhaven"] {
        character.quests.places.insert(id.to_owned(), gear::quests::QuestPlace { done: true, ..Default::default() });
    }
    let player = room.join().expect("a room with space");
    assert!(room.restore_character(player, &character.to_json()));
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").gear().expect("the gear");
    let story = u8::try_from(defs.quests.len()).expect("few quests");
    assert_eq!((gear.story(), gear.story_task()), (story, 1), "the story's place, counted from 1, and its task");
    assert_eq!(gear.story_counts().map(|counts| counts.iter().collect::<Vec<u16>>()), Some(vec![0]));
    assert_eq!(gear.story_at().map(|at| at.iter().collect::<Vec<f64>>()), Some(vec![50.0, -20.0, 30.0]));
    assert!(gear.quest() > 0 && gear.quest() < story, "the house's quest beside it");
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/gear_story.bin"), &bytes).expect("written");
    std::fs::write(format!("{folder}/story_quest.json"), STORY).expect("written");
}
