//! The story walked beside the house's road, from the pledge: both lanes told of what the player does, a story quest
//! paying one mission's clear at its end and its piece once, a save already pledged given the story's first task, and
//! what a story quest may not hold, each on a story quest of the test's own (`quests_with`).

use crate::asks::{Here, Refusal};
use crate::character::Character;
use crate::kinds::Kind;
use crate::quests::{Event, Kill, LANES, Lane, Place, QuestsDef, STRANGER, quests_with};
use crate::rarity::Rarity;

const SOCIAL: Here = Here { social: true, day: 0, pledge: 0, rank: 0, week: 0 };

/// A story quest of the test's own: a word with the stranger, then two foes felled, which gives a Rare sword.
fn story() -> serde_json::Value {
    serde_json::json!({
        "id": "fixture-story", "name": "Fixture story", "faction": 0, "story": true, "begin": "fixtureBegin",
        "tasks": [
            { "id": "hear", "task": "Fixture hear",
              "goals": [{ "kind": "talk", "to": "stranger", "text": "Fixture talk" }] },
            { "id": "fight", "task": "Fixture fight", "goals": [{ "kind": "kill", "text": "Fixture foes", "count": 2 }],
              "reward": { "aurem": 5, "piece": { "kind": "sword", "rarity": "rare" } } }
        ]
    })
}

/// The file's quests but its own story, and the test's story, its place among them: the lane's rules seen on the
/// test's story alone.
fn defs() -> (&'static QuestsDef, usize) {
    let mut defs = quests_with(&[story().to_string()]).clone();
    defs.quests.retain(|quest| !quest.story || quest.id == "fixture-story");
    let defs: &'static QuestsDef = Box::leak(Box::new(defs));
    (defs, defs.quests.len() - 1)
}

/// A foe's fall anywhere.
const FELLED: Event<'static> =
    Event::Kill(Kill { node: None, at: [0.0, 0.0], places: &[], foe: "Collector", rank: 1, island: None, art: None });

/// A character pledged to the first house with every road done, so only the story counts.
fn pledged_past_the_roads(defs: &QuestsDef) -> Character {
    let mut character = Character::starting();
    character.allegiance.pledge = 1;
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, road) in &mut character.quests.roads {
        road.done = id != "fixture-story";
    }
    character
}

#[test]
fn the_story_is_walked_beside_the_road_from_the_pledge_and_both_lanes_count_what_is_done() {
    let (defs, story) = defs();
    assert_eq!(defs.problems(), Vec::<String>::new(), "the story reads whole");
    let mut character = Character::starting();
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    assert_eq!(character.walked_in(defs, Lane::Story), None, "no story before the pledge");
    assert_eq!(character.walked_in(defs, Lane::Road), character.quest_walked(), "the opening, never the story");
    let opening = defs.quests[0].id.clone();
    character.quests.roads.get_mut(&opening).expect("the opening").done = true;
    assert_eq!(character.walked_in(defs, Lane::Road), None, "the opening done unpledged: the story is no road");
    character.quests.roads.get_mut(&opening).expect("the opening").done = false;
    character.allegiance.pledge = 1;
    let road = character.walked_in(defs, Lane::Road);
    assert!(road.is_some_and(|road| road != story), "the house's road walked still");
    assert_eq!(character.now_in(defs, Lane::Story), Some((story, 0)), "and the story beside it, at its first");
    assert!(character.speak_in(defs, STRANGER, SOCIAL).is_ok(), "the story's word is asked");
    assert_eq!(character.now_in(defs, Lane::Story), Some((story, 1)));
    assert!(character.tell_in(defs, &FELLED), "a fall counts");
    assert_eq!(character.counts_in(defs, Lane::Story), [1]);
    assert_eq!(character.walked_in(defs, Lane::Road), road, "the road keeps its own place");
}

#[test]
fn a_story_quest_pays_one_clear_at_its_end_and_its_piece_once() {
    let (defs, story) = defs();
    let mut character = pledged_past_the_roads(defs);
    let swords = |character: &Character| {
        character.items.values().filter(|(item, _)| item.kind == Kind::Sword && item.rarity == Rarity::Rare).count()
    };
    let xp = character.xp;
    character.speak_in(defs, STRANGER, SOCIAL).expect("heard");
    assert_eq!(character.xp, xp, "a task before its end pays no clear");
    character.tell_in(defs, &FELLED);
    assert_eq!((character.xp, swords(&character)), (xp, 0), "nothing until the last goal is met");
    let aurem = character.materials.aurem;
    assert!(character.tell_in(defs, &FELLED));
    assert!(character.xp > xp, "the mission's clear");
    assert!(character.materials.aurem >= aurem + 5, "its Aurem, beside the clear's");
    assert_eq!(swords(&character), 1, "its piece");
    assert!(character.quests.gifts.contains(&"fixture-story/fight".to_owned()), "kept given");
    assert!(character.quests.roads["fixture-story"].done);
    assert_eq!(character.walked_in(defs, Lane::Story), None, "the story done");
    assert!(!character.tell_in(defs, &FELLED), "nothing more counts");
    character.give_quest_piece("fixture-story/fight".to_owned(), defs.quests[story].tasks[1].reward.piece.unwrap());
    assert_eq!(swords(&character), 1, "never given twice");
}

#[test]
fn a_player_pledged_before_the_story_reads_at_its_first_task_and_keeps_its_place_by_id() {
    let (defs, story) = defs();
    let mut kept: serde_json::Value = serde_json::from_str(&Character::starting().to_json()).unwrap();
    kept["allegiance"]["pledge"] = 2.into();
    let mut character = Character::from_json(&kept.to_string()).expect("a character");
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    assert_eq!(character.now_in(defs, Lane::Story), Some((story, 0)), "the story's first task");
    kept["quests"]["roads"]["fixture-story"] = serde_json::json!({ "task": "fight", "counts": [1] });
    let mut character = Character::from_json(&kept.to_string()).expect("a character");
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    assert_eq!(
        (character.now_in(defs, Lane::Story), character.counts_in(defs, Lane::Story)),
        (Some((story, 1)), vec![1])
    );
}

#[test]
fn a_word_neither_lane_asks_is_refused_and_a_story_goal_is_never_the_roads() {
    let (defs, _) = defs();
    let mut character = pledged_past_the_roads(defs);
    character.speak_in(defs, STRANGER, SOCIAL).expect("heard");
    assert_eq!(character.speak_in(defs, STRANGER, SOCIAL), Err(Refusal::NothingToSay));
    assert!(LANES.iter().all(|lane| character.unmet_in(defs, *lane).all(|(_, goal)| goal.text != "Fixture talk")));
    assert_eq!(character.quest_walked_in(defs), None, "the roads done, the story is no road");
}

#[test]
fn a_story_quest_is_every_houses_offered_by_none_with_no_lesson_of_riding_gift_or_wrong_piece() {
    let wrong = |change: &dyn Fn(&mut serde_json::Value)| {
        let mut quest = story();
        change(&mut quest);
        quests_with(&[quest.to_string()]).problems()
    };
    assert_eq!(wrong(&|_| {}), Vec::<String>::new());
    let step = serde_json::json!({ "kind": "tail", "text": "t", "node": "saltgrass-downs", "from": "a", "to": "b",
        "foe": "Runner", "far": 10, "near": 40 });
    let ride = serde_json::json!({ "kind": "ride", "act": "mount", "text": "t" });
    let sail = serde_json::json!({ "kind": "sail", "act": "sail", "text": "t" });
    assert_eq!(wrong(&|quest| quest["tasks"][1]["goals"][0] = step.clone()), Vec::<String>::new(), "a varied step");
    assert_eq!(wrong(&|quest| quest["tasks"][1]["goals"][0] = sail.clone()), Vec::<String>::new(), "setting sail");
    let gift = serde_json::json!({ "kind": "gather", "text": "t", "reward": { "gift": "dye" } });
    let offer =
        serde_json::json!({ "keeper": "mage", "kind": "k", "rarity": 1, "words": "w", "quote": "q", "story": "s" });
    let changes: [&dyn Fn(&mut serde_json::Value); 7] = [
        &|quest| quest["faction"] = 1.into(),
        &|quest| quest["offer"] = offer.clone(),
        &|quest| quest["tasks"][1]["goals"][0] = ride.clone(),
        &|quest| quest["tasks"][1]["goals"][0] = gift.clone(),
        &|quest| quest["tasks"][0]["reward"] = serde_json::json!({ "horse": true }),
        &|quest| quest["tasks"][1]["reward"]["piece"]["kind"] = "cloak".into(),
        &|quest| quest["tasks"][1]["reward"]["piece"]["rarity"] = "atheric".into(),
    ];
    for (nth, change) in changes.iter().enumerate() {
        assert!(!wrong(change).is_empty(), "change {nth} is a problem");
    }
    let piece = serde_json::json!({ "piece": { "kind": "sword", "rarity": "rare" } });
    assert!(!wrong(&|quest| quest["tasks"][1]["goals"][0]["reward"] = piece.clone()).is_empty(), "a goal's piece");
}

#[test]
fn a_piece_worn_before_a_story_task_asks_it_counts_as_the_task_begins() {
    let mut quest = story();
    quest["tasks"][1] = serde_json::json!({ "id": "dress", "task": "Fixture dress",
        "goals": [{ "kind": "wear", "text": "Fixture torso", "slot": "torso" }] });
    let defs = quests_with(&[quest.to_string()]);
    let mut character = pledged_past_the_roads(defs);
    let torso = crate::item::Item::new(0, Kind::Torso, Rarity::Magic, 1, crate::kinds::Slot::Torso);
    let id = character.take_id();
    character
        .items
        .insert(id, (crate::item::Item { id, ..torso }, crate::character::At::Worn(crate::kinds::Slot::Torso)));
    character.speak_in(defs, STRANGER, SOCIAL).expect("heard");
    assert!(character.quests.roads["fixture-story"].done, "the torso worn met the next task as it began");
}

#[test]
fn a_mission_fight_cleared_in_its_run_meets_its_clear_goal_and_no_other_place_does() {
    let mut quest = story();
    let clear = serde_json::json!({ "kind": "clear", "text": "Fixture post", "node": "underbough--mission-1",
        "place": "The first post" });
    quest["tasks"][1]["goals"][0] = clear.clone();
    let defs = quests_with(&[quest.to_string()]);
    assert_eq!(defs.problems(), Vec::<String>::new(), "a clear of a mission's own place reads");
    let mut character = pledged_past_the_roads(defs);
    character.speak_in(defs, STRANGER, SOCIAL).expect("heard");
    let elsewhere = Event::Cleared { node: "underbough--mission-1", place: "The second post" };
    assert!(!character.tell_in(defs, &elsewhere), "another fight's clear counts for nothing");
    assert!(!character.tell_in(defs, &Event::Reach { node: "underbough--mission-1", place: "The first post" }));
    let cleared = Event::Cleared { node: "underbough--mission-1", place: "The first post" };
    assert!(character.tell_in(defs, &cleared), "its own fight's clear meets it");
    assert!(character.quests.roads["fixture-story"].done);
    let wrongs = [("node", "underbough--mission-9".into()), ("place", "The fifth post".into()), ("count", 2.into())];
    for (field, wrong) in wrongs {
        let mut quest = story();
        quest["tasks"][1]["goals"][0] = clear.clone();
        quest["tasks"][1]["goals"][0][field] = wrong;
        assert!(!quests_with(&[quest.to_string()]).problems().is_empty(), "a clear's wrong {field}");
    }
}

#[test]
fn the_files_story_is_walked_from_the_strangers_word_down_the_caves_to_her_orders_which_pay_its_reward() {
    let defs = crate::quests::quests();
    let story = defs.quests.iter().position(|quest| quest.story).expect("the file's story");
    let mut character = Character::starting();
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    character.allegiance.pledge = 1;
    assert_eq!(character.now_in(defs, Lane::Story), Some((story, 0)), "the story's first task from the pledge");
    character.speak_in(defs, STRANGER, SOCIAL).expect("the stranger heard");
    let town = "underbough";
    assert!(character.tell_in(defs, &Event::Reach { node: town, place: "The cave mouth" }), "the way down found");
    let mouth = [Place { name: "The cave mouth".to_owned(), at: [10.0, 10.0], radius: 20.0 }];
    let guard = Event::Kill(Kill {
        node: Some(town),
        at: [12.0, 9.0],
        places: &mouth,
        foe: "Collector",
        rank: 1,
        island: None,
        art: None,
    });
    for _ in 0..3 {
        assert!(character.tell_in(defs, &guard), "a guard felled at the mouth");
    }
    let run = "underbough--mission-1";
    for place in ["The first post", "The second post", "The third post", "The fourth post"] {
        assert!(character.tell_in(defs, &Event::Cleared { node: run, place }), "{place} cleared");
    }
    assert!(character.tell_in(defs, &Event::Cleared { node: run, place: "The Bailiff's dig" }), "Hask down");
    assert_eq!(character.now_in(defs, Lane::Story), Some((story, 8)), "his orders to take home");
    let (aurem, xp) = (character.materials.aurem, character.xp);
    character.speak_in(defs, STRANGER, SOCIAL).expect("her orders read");
    assert!(character.quests.roads["under-the-downs"].done, "the story's first mission done");
    assert!(character.xp > xp && character.materials.aurem >= aurem + 90, "its clear and its Aurem");
    let torso = |item: &crate::item::Item| item.kind == Kind::Torso && item.rarity == Rarity::Rare;
    assert_eq!(character.items.values().filter(|(item, _)| torso(item)).count(), 1, "its Rare torso");
}

#[test]
fn a_story_whose_mission_is_not_live_is_walked_by_the_test_character_alone() {
    // A story of the test's own down a house's mission's run, which is not yet live, in the file's story's place.
    let mut quest = story();
    quest["tasks"][1]["goals"][0] = serde_json::json!({ "kind": "clear", "text": "Fixture post",
        "node": "underbough--stormcallers-1", "place": "The diggers' camp" });
    let mut defs = quests_with(&[quest.to_string()]).clone();
    defs.quests.retain(|quest| !quest.story || quest.id == "fixture-story");
    let defs: &'static QuestsDef = Box::leak(Box::new(defs));
    let story = defs.quests.len() - 1;
    assert!(!crate::missions::mission("stormcallers-1").expect("the Stormcallers' first").live, "not yet shipped");
    let mut player = Character::starting();
    player.quests = std::mem::take(&mut player.quests).kept_in(defs);
    player.allegiance.pledge = 1;
    assert_eq!(player.now_in(defs, Lane::Story), None, "a player walks no story whose mission is not live");
    let camp = Event::Cleared { node: "underbough--stormcallers-1", place: "The diggers' camp" };
    assert!(!player.tell_in(defs, &camp), "nor counts it");
    let mut tester = Character::max_test();
    tester.quests = std::mem::take(&mut tester.quests).kept_in(defs);
    tester.allegiance.pledge = 1;
    assert_eq!(tester.now_in(defs, Lane::Story), Some((story, 0)), "the test character walks it");
    assert!(!serde_json::to_string(&player).expect("kept").contains("testing"), "a player's save never says testing");
}
