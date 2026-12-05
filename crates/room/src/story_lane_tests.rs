//! The story beside the house's quest in a room: a story task's group stands for a pledged player on it as a house's
//! quest's does, its kills count for the story, its place is reached, and the room marks where the story's next goal
//! stands apart from the quest's, on a story quest of the test's own (`gear::quests::quests_with`).

use super::quests_tests::{group_goal, joined, living, node_room, run, shoot_dead, stand_at};
use crate::garrison::garrison_tests::run_baked;
use gear::Character;
use gear::quests::{Lane, QuestsDef, quests_with};

/// A story quest of the test's own: a group felled at a post, then a gate reached, in a node of its own; the group
/// the file's first quest group's foes, which the roster holds.
fn story_defs() -> &'static QuestsDef {
    let (_, goal) = group_goal();
    let spawn: Vec<[&str; 2]> = goal.goal.foes().map(|(name, rank)| [name.as_str(), rank.as_str()]).collect();
    quests_with(&[serde_json::json!({
        "id": "fixture-story", "name": "Fixture story", "faction": 0, "story": true, "begin": "fixtureBegin",
        "tasks": [
            { "id": "post", "task": "Fixture post", "goals": [{ "kind": "kill", "text": "Fixture foes",
              "count": spawn.len(), "node": "fixture-node", "place": "fixture-post", "spawn": spawn }] },
            { "id": "gate", "task": "Fixture gate", "goals": [{ "kind": "reach", "text": "Fixture gate",
              "node": "fixture-node", "place": "fixture-gate" }] }
        ]
    })
    .to_string()])
}

#[test]
fn a_story_tasks_group_stands_and_counts_its_place_is_reached_and_its_mark_is_its_own() {
    let defs = story_defs();
    let story = defs.quests.len() - 1;
    let mut room =
        node_room("fixture-node", &[("fixture-post", [0.0, 0.0], 30.0), ("fixture-gate", [80.0, 80.0], 10.0)]);
    room.set_quest_defs(defs);
    let mut character = Character::starting();
    character.story.prologue = true;
    character.allegiance.pledge = 1;
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, place) in &mut character.quests.places {
        place.done = id != "fixture-story";
    }
    let player = joined(&mut room, &character, [0.0, 160.0]);
    let lane = |room: &crate::Room| room.player(player).expect("in").character.now_in(defs, Lane::Story);
    assert_eq!(lane(&room), Some((story, 0)));
    assert_eq!(room.story_at(player), Some([0.0, 0.0, 30.0]), "the story's post");
    assert_eq!(room.quest_at(player), None, "the quests done, none of theirs");
    run(&mut room, 2);
    assert!(room.foes.is_empty(), "160 m off");
    stand_at(&mut room, player, [0.0, 149.0]);
    run_baked(&mut room, 1);
    let group = living(&room);
    assert!(!group.is_empty(), "the story's group stands");
    for id in group {
        shoot_dead(&mut room, player, id);
    }
    assert_eq!(lane(&room), Some((story, 1)), "each kill counted for the story");
    assert_eq!(room.story_at(player), Some([80.0, 80.0, 10.0]), "the gate next");
    stand_at(&mut room, player, [80.0, 80.0]);
    run(&mut room, 1);
    assert_eq!(lane(&room), None, "the gate reached, the story done");
    assert!(room.player(player).expect("in").character.quests.places["fixture-story"].done);
}
