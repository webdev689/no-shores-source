//! A story mission's run: its way down five blocks one after another, each fight a storey deeper than the last and
//! its boss in the mines' look at the end; nothing standing until a living player comes into a fight's room, then as
//! many foes as the company calls for, and each later stage up the way from deeper in as the one before falls; each
//! fight cleared told to every player there and again, in order, to one who comes late; Bailiff Hask matched to the
//! company and fighting in Corvane's phases; and its mouth laid in its patrol zone as one more entrance, its door a
//! quest place. The story quest is one of the test's own (`quests_with`).

use super::{fight_rooms, mission_laid};
use crate::checkpoints::Won;
use crate::quests::quests_tests::joined;
use crate::{Floor, PlayerId, Room, RunOf, Section};
use ::foes::roster::{BAILIFF, COLLECTOR, CROSSBOWMAN, REEVE};
use combat::fighter::Action;
use gear::Character;
use gear::missions::mission;
use gear::quests::{Lane, QuestsDef, quests_with};

/// The Unix minute the runs open at.
const MINUTE: u64 = 29_000_000;

fn run() -> Room {
    Room::dungeon_run(&RunOf::Mission { id: "mission-1".to_owned() }, gear::Difficulty::Normal, MINUTE)
        .expect("the first mission's run opens")
}

/// A story quest of the test's own: a task for each of the first mission's places, each its clear.
fn story_defs() -> &'static QuestsDef {
    let def = mission("mission-1").expect("the first mission");
    let tasks: Vec<serde_json::Value> = def
        .places()
        .enumerate()
        .map(|(nth, place)| {
            serde_json::json!({ "id": format!("fight-{nth}"), "task": "Fixture fight", "goals": [{ "kind": "clear",
                "text": "Fixture clear", "node": def.run_node(), "place": place }] })
        })
        .collect();
    let quest = serde_json::json!({ "id": "fixture-mission", "name": "Fixture mission", "faction": 0, "story": true,
        "begin": "fixtureBegin", "tasks": tasks });
    quests_with(&[quest.to_string()])
}

/// A character pledged with every road done, so the test's story alone is walked; walked as the test character walks
/// it, as the first mission is not yet live.
fn on_the_story(defs: &QuestsDef) -> Character {
    let mut character = Character::starting();
    character.testing = true;
    character.story.prologue = true;
    character.allegiance.pledge = 1;
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, road) in &mut character.quests.roads {
        road.done = id != "fixture-mission";
    }
    character
}

/// Stands a player in the middle of the run's fight `nth`, on its storey.
fn into_fight(room: &mut Room, player: PlayerId, nth: usize) {
    let place = room.quests.places[nth].clone();
    let floor = room.mission().expect("a mission").fights[nth].floor;
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (place.at[0], place.at[1], floor);
    room.set_fighter(player, there);
}

/// Fells every foe standing at fight `nth`'s stage standing now and ticks once.
fn fell_stage(room: &mut Room, nth: usize) {
    for id in room.fight_standing(nth) {
        let foe = room.foes.get_mut(&id).expect("standing");
        (foe.fighter.health, foe.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
    }
    room.tick();
}

/// Fells fight `nth` stage by stage until it is cleared, or as long as a fight's stages could take.
fn fell_fight(room: &mut Room, nth: usize) {
    for _ in 0..8 {
        fell_stage(room, nth);
        if room.mission().is_some_and(|mission| mission.cleared.contains(&nth)) {
            return;
        }
    }
}

#[test]
fn the_way_down_is_five_blocks_one_after_another_each_fight_deeper_and_the_boss_in_the_mines_at_its_end() {
    let def = mission("mission-1").expect("the first mission");
    let laid = mission_laid(def).expect("its style is the generator's");
    assert_eq!((laid.squares.len(), laid.storeys), (5, 5), "five blocks over five storeys");
    let rooms = fight_rooms(&laid);
    assert_eq!(rooms.len(), 5, "four fights and the boss");
    assert_eq!(rooms.last(), Some(&laid.end()), "the boss in the end room");
    let block = |room: usize| {
        let found = &laid.rooms[room];
        let square = (found.x / dungeon::BLOCK_CELLS, found.y / dungeon::BLOCK_CELLS);
        laid.squares.iter().position(|&each| each == square)
    };
    assert_eq!(rooms.iter().map(|&room| block(room)).collect::<Vec<_>>(), [0, 1, 2, 3, 4].map(Some));
    for pair in rooms.windows(2) {
        let (before, after) = (&laid.rooms[pair[0]], &laid.rooms[pair[1]]);
        assert!(after.walk > before.walk, "each fight farther down the way");
    }
    assert!(rooms.iter().all(|room| laid.rooms[*room].cells.iter().any(|cell| laid.main_way.contains(cell))));
    assert_eq!(laid.rooms[laid.end()].look, 1, "the boss in the last block's look");
    assert_eq!(laid.looks[1].key, "mines");
    let storeys: Vec<usize> = rooms.iter().map(|&room| laid.rooms[room].storey).collect();
    assert_eq!(storeys, [0, 1, 2, 3, 4], "each fight a storey deeper than the last");
}

#[test]
fn a_run_opens_at_normal_alone_its_fights_its_places_with_nothing_standing_until_a_player_comes_in() {
    let mut room = run();
    let elite = RunOf::Mission { id: "mission-1".to_owned() };
    assert!(Room::dungeon_run(&elite, gear::Difficulty::Elite, MINUTE).is_none(), "a mission is at Normal alone");
    assert!(
        Room::dungeon_run(&RunOf::Mission { id: "mission-9".to_owned() }, gear::Difficulty::Normal, MINUTE).is_none()
    );
    let def = mission("mission-1").unwrap();
    let names: Vec<&str> = room.quests.places.iter().map(|place| place.name.as_str()).collect();
    assert_eq!(names, def.places().collect::<Vec<_>>(), "its quest places, in the way's order");
    assert_eq!(room.quests.node.as_deref(), Some("saltgrass-downs--mission-1"));
    assert!(room.foes.is_empty(), "nothing stands");
    assert_eq!(room.cache().map(|cache| cache[4]), Some(0.0), "its cache by the boss's post, shut");
    let first = room.join().expect("in");
    room.tick();
    assert!(room.foes.is_empty(), "the way in stands nothing");
    into_fight(&mut room, first, 0);
    room.tick();
    let one = room.fight_standing(0);
    assert_eq!(one.len(), def.fights[0].foes.len(), "alone, the fight's own foes");
    assert!(room.fight_standing(1).is_empty(), "the next stands as it is reached");
    // A company of three: one more foe for every two of them.
    let mut company = run();
    let players: Vec<PlayerId> = (0..3).map(|_| company.join().expect("in")).collect();
    for &player in &players {
        into_fight(&mut company, player, 1);
    }
    company.tick();
    assert_eq!(company.fight_standing(1).len(), def.fights[1].foes.len() + 1);
}

/// Fells fight `nth`'s stage standing now and ticks until its next stands, if it has one: the foes of the stage that
/// came.
fn next_stage(room: &mut Room, nth: usize) -> Vec<combat::fighter::FighterId> {
    let was = room.fight_standing(nth);
    fell_stage(room, nth);
    for _ in 0..3 {
        let now = room.fight_standing(nth);
        if now != was {
            return now;
        }
        room.tick();
    }
    Vec::new()
}

#[test]
fn a_fight_is_fought_in_stages_each_later_one_up_the_way_from_deeper_in_on_the_hunt_its_ground_won_at_its_last() {
    let def = mission("mission-1").unwrap();
    let mut room = run();
    let player = room.join().expect("in");
    into_fight(&mut room, player, 3);
    room.tick();
    assert_eq!(room.fight_standing(3).len(), def.fights[3].foes.len(), "its first stage, as the player comes in");
    let doorway = |room: &Room| {
        let post = room.mission().unwrap().fights[3].post.expect("stood");
        let won = room.respawning.checkpoints.iter().filter(|checkpoint| checkpoint.won == Won::Post(post));
        (won.count(), room.garrison[post].cleared_at.is_some())
    };
    assert_eq!(doorway(&room), (1, false), "its doorway's checkpoint waits on the stage standing");
    for (stage, wave) in def.fights[3].waves.iter().enumerate() {
        let came = next_stage(&mut room, 3);
        assert_eq!(came.len(), wave.foes.len(), "stage {} stands as the one before falls", stage + 1);
        let [west, north, east, south] = room.mission().unwrap().fights[3].span;
        for id in &came {
            let body = room.foes[id].fighter.body;
            let inside = (west..=east).contains(&body.x) && (north..=south).contains(&body.y);
            assert!(!inside, "stage {}: up the way on, out of the room", stage + 1);
            assert_eq!(room.foes[id].brain.target(), Some(player), "on the hunt for the player");
            let arrival = room.arrival_of(*id).map(|arrival| (arrival.kind, arrival.from));
            assert_eq!(arrival, Some((crate::Bringer::Way, u32::try_from(stage + 1).unwrap())), "its stage told");
        }
        assert!(!room.mission().unwrap().cleared.contains(&3), "not cleared while a stage stands");
        assert_eq!(doorway(&room), (1, false), "its checkpoint moved on to the stage standing");
    }
    let reeve = room.fight_standing(3).iter().any(|id| room.foes[id].brain.foe_type.number == REEVE);
    assert!(reeve, "the fourth post's Reeve comes last");
    fell_stage(&mut room, 3);
    room.tick();
    assert_eq!(room.mission().unwrap().cleared, [3], "cleared as its last stage falls");
    assert_eq!(doorway(&room), (1, true), "and its ground won with it");
    // None of its stages stands again, however long the run waits with no one in it.
    room.leave(player);
    for _ in 0..(crate::garrison::STAND_AGAIN + 60) {
        room.tick();
    }
    assert_eq!(room.living_foes(), 0, "every stage stays down");
}

#[test]
fn each_fight_cleared_is_told_to_every_player_in_the_run_and_again_in_order_to_one_who_comes_late() {
    let defs = story_defs();
    let story = defs.quests.len() - 1;
    let mut room = run();
    room.set_quest_defs(defs);
    let character = on_the_story(defs);
    let (first, second) = (joined(&mut room, &character, [0.0, 0.0]), joined(&mut room, &character, [0.0, 0.0]));
    let task = |room: &Room, player| room.player(player).expect("in").character.now_in(defs, Lane::Story);
    let mark = room.quests.places[0].clone();
    assert_eq!(room.story_at(first), Some([mark.at[0], mark.at[1], mark.radius]), "the first fight marked");
    into_fight(&mut room, first, 0);
    room.tick();
    assert_eq!(task(&room, first), Some((story, 0)), "standing, not yet cleared");
    fell_fight(&mut room, 0);
    room.tick();
    assert_eq!((task(&room, first), task(&room, second)), (Some((story, 1)), Some((story, 1))), "told to both");
    into_fight(&mut room, first, 1);
    room.tick();
    fell_fight(&mut room, 1);
    room.tick();
    assert_eq!(room.mission().unwrap().cleared, [0, 1]);
    assert_eq!(task(&room, second), Some((story, 2)), "the one away from it told too");
    let late = joined(&mut room, &character, [0.0, 0.0]);
    assert_eq!(task(&room, late), Some((story, 2)), "one who comes late caught up, in order");
    // A fight cleared never stands again, however long the run waits, even with no one in it to hold its ground.
    for player in [first, second, late] {
        room.leave(player);
    }
    for _ in 0..(crate::garrison::STAND_AGAIN + 60) {
        room.tick();
    }
    assert!(room.fight_standing(0).iter().all(|id| room.foes.get(id).is_none_or(|foe| foe.fighter.dead())));
}

/// A story quest of the test's own whose way runs as the file's does: a word, the mouth reached, its guards felled
/// there, then a task for each of the run's places.
fn story_from_the_mouth() -> &'static QuestsDef {
    let def = mission("mission-1").expect("the first mission");
    let (node, mouth) = (def.node.clone(), def.mouth.clone());
    let mut tasks = vec![
        serde_json::json!({ "id": "word", "task": "Fixture word", "goals": [{ "kind": "talk", "text": "Fixture word",
            "to": "fixture-teller" }] }),
        serde_json::json!({ "id": "down", "task": "Fixture way down", "goals": [{ "kind": "reach",
            "text": "Fixture mouth", "node": node, "place": mouth }] }),
        serde_json::json!({ "id": "guards", "task": "Fixture guards", "goals": [{ "kind": "kill", "text": "Fixture guards",
            "node": node, "place": mouth, "count": 3, "spawn": [["Collector", "Minor"], ["Crossbowman", "Minor"],
            ["Enforcer", "Major"]] }] }),
    ];
    tasks.extend(def.places().enumerate().map(|(nth, place)| {
        serde_json::json!({ "id": format!("fight-{nth}"), "task": "Fixture fight", "goals": [{ "kind": "clear",
            "text": "Fixture clear", "node": def.run_node(), "place": place }] })
    }));
    let quest = serde_json::json!({ "id": "fixture-mission", "name": "Fixture mission", "faction": 0, "story": true,
        "begin": "fixtureBegin", "tasks": tasks });
    quests_with(&[quest.to_string()])
}

#[test]
fn one_who_comes_into_the_run_still_on_the_way_down_or_its_guards_is_past_them_and_caught_up_on_the_fights() {
    let defs = story_from_the_mouth();
    let story = defs.quests.len() - 1;
    let at = |defs: &QuestsDef, task: usize, counts: Vec<u16>| {
        let mut character = on_the_story(defs);
        let road = character.quests.roads.get_mut("fixture-mission").expect("the story walked");
        (road.task, road.counts) = (["word", "down", "guards"][task].to_owned(), counts);
        character
    };
    let mut room = run();
    room.set_quest_defs(defs);
    let first = joined(&mut room, &at(defs, 1, vec![0]), [0.0, 0.0]);
    into_fight(&mut room, first, 0);
    room.tick();
    fell_fight(&mut room, 0);
    room.tick();
    let task = |room: &Room, player| room.player(player).expect("in").character.now_in(defs, Lane::Story);
    assert_eq!(
        task(&room, first),
        Some((story, 4)),
        "come in from the way down: past its guards, the first fight told"
    );
    // A companion felled the guards before this one reached the mouth, or this one struck only two of them.
    let struck_two = joined(&mut room, &at(defs, 2, vec![2]), [0.0, 0.0]);
    assert_eq!(task(&room, struck_two), Some((story, 4)), "past the guards and caught up");
    let unheard = joined(&mut room, &at(defs, 0, vec![0]), [0.0, 0.0]);
    assert_eq!(task(&room, unheard), Some((story, 0)), "one who has not yet had the word walks nothing down here");
}

#[test]
fn fights_cleared_out_of_the_ways_order_still_walk_a_story_through_each_and_a_latecomer_too() {
    let defs = story_defs();
    let story = defs.quests.len() - 1;
    let mut room = run();
    room.set_quest_defs(defs);
    let character = on_the_story(defs);
    let first = joined(&mut room, &character, [0.0, 0.0]);
    let task = |room: &Room, player| room.player(player).expect("in").character.now_in(defs, Lane::Story);
    // The company runs through the first fight's room, standing it, and fells the second's foes first.
    into_fight(&mut room, first, 0);
    room.tick();
    into_fight(&mut room, first, 1);
    room.tick();
    assert!(!room.fight_standing(0).is_empty() && !room.fight_standing(1).is_empty(), "both stand");
    fell_fight(&mut room, 1);
    room.tick();
    assert_eq!(task(&room, first), Some((story, 0)), "the second's clear waits on the first");
    fell_fight(&mut room, 0);
    room.tick();
    assert_eq!(room.mission().unwrap().cleared, [0, 1], "kept in the way's order");
    assert_eq!(task(&room, first), Some((story, 2)), "the first's clear walks the story on through the second's");
    let late = joined(&mut room, &character, [0.0, 0.0]);
    assert_eq!(task(&room, late), Some((story, 2)), "a latecomer walked through both in the way's order");
}

#[test]
fn a_player_counted_by_number_before_their_account_answers_is_one_of_hasks_company_not_two() {
    let boss = mission("mission-1").unwrap().fights.len();
    let alone = |room: &mut Room, player: PlayerId| {
        into_fight(room, player, boss);
        room.tick();
        room.tick();
        let hask = room.fight_standing(boss)[0];
        (hask, room.foes[&hask].fighter.health_max)
    };
    // The room ticks while the first socket's account is still asked, then keeps it.
    let mut room = run();
    let first = room.join().expect("in");
    room.tick();
    assert!(room.own(first, "fixture-account"));
    room.tick();
    let (hask, signed_late) = alone(&mut room, first);
    let mut fresh = run();
    let kept = fresh.join().expect("in");
    assert!(fresh.own(kept, "fixture-account"));
    let (_, signed_first) = alone(&mut fresh, kept);
    assert!((signed_late / signed_first - 1.0).abs() < 1e-9, "one player: {signed_late} against {signed_first}");
    // Back on a new socket while the room is empty: still one of the company while its account is asked again.
    room.leave(first);
    let again = room.join().expect("in");
    room.tick();
    assert!(room.own(again, "fixture-account"));
    room.tick();
    assert!((room.foes[&hask].fighter.health_max / signed_first - 1.0).abs() < 1e-9, "the same player come back");
}

#[test]
fn hasks_company_is_each_player_who_has_been_in_the_run_not_only_those_there_at_once() {
    let boss = mission("mission-1").unwrap().fights.len();
    let mut room = run();
    let (first, second) = (room.join().expect("in"), room.join().expect("in"));
    for player in [first, second] {
        into_fight(&mut room, player, boss);
    }
    room.tick();
    room.tick();
    let hask = room.fight_standing(boss)[0];
    let pair = room.foes[&hask].fighter.health_max;
    room.leave(second);
    let third = room.join().expect("in");
    into_fight(&mut room, third, boss);
    room.tick();
    assert!((room.foes[&hask].fighter.health_max / pair - 1.9 / 1.45).abs() < 1e-9, "three have stood him");
}

#[test]
fn bailiff_hask_stands_alone_matched_to_the_company_and_fights_in_corvanes_three_phases_and_calls() {
    let boss = mission("mission-1").unwrap().fights.len();
    let hask_in = |players: usize| {
        let mut room = run();
        let joined: Vec<PlayerId> = (0..players).map(|_| room.join().expect("in")).collect();
        for &player in &joined {
            into_fight(&mut room, player, boss);
        }
        room.tick();
        room.tick();
        let standing = room.fight_standing(boss);
        assert_eq!(standing.len(), 1, "Hask alone");
        (room, standing[0])
    };
    let (mut alone, hask) = hask_in(1);
    let (mut pair, paired) = hask_in(2);
    let most = |room: &Room, id| room.foes[&id].fighter.health_max;
    assert_eq!((alone.foes[&hask].brain.foe_type.number, alone.foes[&hask].brain.rank), (BAILIFF, ::foes::Rank::Boss));
    assert!((most(&pair, paired) / most(&alone, hask) - 1.45).abs() < 1e-9, "0.45 more for the second player");
    let third = pair.join().expect("in");
    pair.tick();
    assert!(pair.player(third).is_some());
    assert!((most(&pair, paired) / most(&alone, hask) - 1.9).abs() < 1e-9, "grown as the company grows");
    // His phases: two Minor Crossbowmen called at two thirds, two Major Collectors at one third.
    let called = |room: &Room, number: u8| {
        room.foes.values().filter(|foe| foe.caller == Some(hask) && foe.brain.foe_type.number == number).count()
    };
    let wound = |room: &mut Room, share: f64| {
        let foe = room.foes.get_mut(&hask).expect("Hask");
        foe.fighter.health = share * foe.fighter.health_max;
        for _ in 0..240 {
            room.tick();
        }
    };
    wound(&mut alone, 0.6);
    assert_eq!((alone.foes[&hask].brain.phase(), called(&alone, CROSSBOWMAN)), (2, 2), "the summons");
    wound(&mut alone, 0.3);
    assert_eq!((alone.foes[&hask].brain.phase(), called(&alone, COLLECTOR)), (3, 2), "the seizure");
    assert_eq!(alone.cache().map(|cache| cache[4]), Some(0.0), "the cache shut while he stands");
    fell_fight(&mut alone, boss);
    alone.tick();
    assert_eq!(alone.cache().map(|cache| cache[4]), Some(1.0), "and open, its portal home with it, as he falls");
    assert!(alone.run.as_ref().is_some_and(|run| run.won) && alone.mission().unwrap().cleared == [boss]);
}

#[test]
fn a_patrol_zone_lays_its_missions_mouth_as_one_more_entrance_a_cave_mouth_whose_door_is_a_quest_place_held_back_from_players_until_live()
 {
    let ring = vec![[-800.0, -800.0], [800.0, -800.0], [800.0, 800.0], [-800.0, 800.0]];
    let section =
        Section { ring, spawns: vec![[-700.0, 700.0], [700.0, -700.0]], falls_kill: false, fall_zones: Vec::new() };
    let mut room = Room::node(Floor::Flat, Vec::new(), section);
    room.start_patrol("saltgrass-downs", 2, &[]);
    let def = mission("mission-1").unwrap();
    assert!(!def.live, "the first mission is not yet live");
    assert_eq!(room.entrances().len(), dungeon::PER_PATROL, "its mouth held back from players");
    assert!(room.quests.places.iter().all(|place| place.name != def.mouth), "and its door is no place of theirs");
    room.make_test();
    assert_eq!(room.entrances().len(), dungeon::PER_PATROL + 2, "each dungeon's entrance, then each mission's mouth");
    let mouth = room.entrances()[dungeon::PER_PATROL];
    let caverns = dungeon::style_of("caverns").unwrap();
    assert_eq!(mouth.model, crate::entrances::model_of(&caverns, def.seed), "a cave mouth");
    let place = room.quests.places.iter().find(|place| place.name == def.mouth).expect("its door a quest place");
    assert_eq!(place.at, mouth.door().0);
    for other in &room.entrances()[..dungeon::PER_PATROL] {
        assert!(combat::sight::apart([other.at[0], other.at[1]], [mouth.at[0], mouth.at[1]]) >= 100.0);
    }
    // The second mission's, the way over into the Weirlands, cut in the chalk.
    let (over, second) = (room.entrances()[dungeon::PER_PATROL + 1], mission("mission-2").unwrap());
    let chalk = dungeon::style_of("chalk").unwrap();
    assert_eq!(over.model, crate::entrances::model_of(&chalk, second.seed), "a way cut in the chalk");
    let place = room.quests.places.iter().find(|place| place.name == second.mouth).expect("its door a quest place");
    assert_eq!(place.at, over.door().0);
    let mut elsewhere = Room::node(Floor::Flat, Vec::new(), room.section.clone().unwrap());
    elsewhere.start_patrol("highwater-fells", 2, &[]);
    elsewhere.make_test();
    assert_eq!(elsewhere.entrances().len(), dungeon::PER_PATROL, "a zone with no mission lays no mouth");
}

#[test]
fn every_mission_in_the_file_opens_its_run_with_a_fight_for_each_place_and_every_foe_the_rosters() {
    // One laid on land opens on its land node's file (`land_mission_tests`).
    for def in gear::missions::missions().missions.iter().filter(|def| def.land.is_none()) {
        let room = Room::dungeon_run(&RunOf::Mission { id: def.id.clone() }, gear::Difficulty::Normal, MINUTE);
        let room = room.unwrap_or_else(|| panic!("{} opens", def.id));
        assert_eq!(room.mission().unwrap().places().count(), def.places().count(), "{}", def.id);
        for fight in &def.fights {
            assert_eq!(crate::quests::foes_of(fight.foes.iter()).len(), fight.foes.len(), "{}: {fight:?}", def.id);
        }
        let boss = [(def.boss.foe.clone(), "Boss".to_owned())];
        assert_eq!(crate::quests::foes_of(boss.iter()).len(), 1, "{}: its boss is the roster's", def.id);
    }
}

#[test]
fn the_files_story_walks_down_the_run_to_hasks_fall_which_pours_no_cache_and_leaves_his_orders_to_take_home() {
    let defs = gear::quests::quests();
    let story = defs.quests.iter().position(|quest| quest.id == "under-the-downs").expect("the file's story");
    let mut character = Character::starting();
    // The first mission is not yet live: its story is walked as the test character walks it.
    character.testing = true;
    character.story.prologue = true;
    character.allegiance.pledge = 1;
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, road) in &mut character.quests.roads {
        road.done = id != "under-the-downs";
    }
    let road = character.quests.roads.get_mut("under-the-downs").expect("the story kept");
    (road.task, road.counts) = ("the-first-post".to_owned(), vec![0]);
    let mut room = run();
    let player = joined(&mut room, &character, [0.0, 0.0]);
    let task = |room: &Room| room.player(player).expect("in").character.now_in(defs, Lane::Story);
    assert_eq!(task(&room), Some((story, 3)), "at the first post");
    let boss = mission("mission-1").unwrap().fights.len();
    for nth in 0..=boss {
        into_fight(&mut room, player, nth);
        room.tick();
        room.tick();
        fell_fight(&mut room, nth);
        room.tick();
        assert_eq!(task(&room), Some((story, 4 + nth)), "fight {nth} cleared moves the story on");
    }
    let cache = room.cache().expect("the portal home's cache");
    assert_eq!(cache[4], 1.0, "open, its portal home with it");
    let poured = room.drops.iter().any(|drop| drop.poured && (drop.from[0], drop.from[1]) == (cache[0], cache[1]));
    assert!(!poured, "nothing poured from a cache: Kerra pays the mission");
}

#[test]
fn the_dig_s_pit_is_solid_no_foe_stands_no_checkpoint_lies_and_no_path_or_body_crosses_inside_it() {
    use movement::{Body, Controls, TICK_SECONDS, TUNING, standing, step_body};
    let room = run();
    let laid = mission_laid(mission("mission-1").expect("the first mission")).expect("laid");
    let pit = laid.pit.clone().expect("the dig's pit");
    let [west, north, east, south] = pit.span;
    // Within `reach` of the pit's span on its floor.
    let near = |[x, y, z]: [f64; 3], reach: f64| {
        let apart = libm::hypot(x - x.clamp(west, east), y - y.clamp(north, south));
        (z - pit.floor).abs() < 1.0 && apart < reach
    };
    let inside = |point: [f64; 3]| near(point, TUNING.radius - 1e-6);
    let fights = &room.mission().expect("a mission").fights;
    for fight in fights {
        assert!(fight.spots.iter().all(|&[x, y, _]| !inside([x, y, fight.floor])), "a foe stands in the pit");
        if let Some((at, _, _)) = fight.checkpoint {
            assert!(!inside(at), "a checkpoint in the pit");
        }
    }
    // Paths from each side of the pit to the side across it run round it.
    let middle = [(west + east) / 2.0, (north + south) / 2.0];
    let out = [east - west, south - north].map(|wide| wide / 2.0 + 1.2);
    let sides = [[-1.0, 0.0], [1.0, 0.0], [0.0, -1.0], [0.0, 1.0]]
        .map(|[dx, dy]: [f64; 2]| [middle[0] + dx * out[0], middle[1] + dy * out[1], pit.floor]);
    let mut walked = 0;
    for (from, to) in [(sides[0], sides[1]), (sides[2], sides[3])] {
        let (Some(from), Some(to)) = (room.nav.nearest_point(from), room.nav.nearest_point(to)) else { continue };
        let path = room.nav.find_path(from, to).expect("a way round the pit");
        for pair in path.windows(2) {
            for step in 0..=20 {
                let share = f64::from(step) / 20.0;
                let point = [0, 1, 2].map(|axis| pair[0][axis] + (pair[1][axis] - pair[0][axis]) * share);
                assert!(!near(point, 1e-6), "a path cell in the pit at {point:?}, the pit {:?}", pit.span);
            }
        }
        walked += 1;
    }
    assert_eq!(walked, 2, "both ways round the pit were walked");
    // A body run straight at it from beside it stops its half-width off its edge, never on it.
    let crate::Floor::Dungeon(ground) = &room.floor else { panic!("a dungeon's ground") };
    for (start, yaw) in [(sides[0], core::f64::consts::FRAC_PI_2), (sides[2], core::f64::consts::PI)] {
        let controls = Controls { forward: 1.0, yaw, run: true, ..Controls::default() };
        let body = Body { z: pit.floor, ..standing(start[0], start[1]) };
        let body = (0..120).fold(body, |body, _| step_body(&body, &controls, &[], &**ground, TICK_SECONDS));
        assert!(!inside([body.x, body.y, body.z]), "a body ran onto the pit to ({}, {})", body.x, body.y);
    }
}

#[test]
fn hask_stands_facing_the_player_who_wakes_him_wherever_they_come_onto_the_floor() {
    let boss = mission("mission-1").unwrap().fights.len();
    for corner in [[1.5, 1.5], [-1.5, -1.5], [1.5, -1.5]] {
        let mut room = run();
        let player = room.join().expect("in");
        let fight = &room.mission().expect("a mission").fights[boss];
        let [west, north, east, south] = fight.span;
        let x = if corner[0] > 0.0 { west + corner[0] } else { east + corner[0] };
        let y = if corner[1] > 0.0 { north + corner[1] } else { south + corner[1] };
        let at = room.nav.nearest_point([x, y, fight.floor]).expect("open floor by the corner");
        let mut there = *room.fighter(player).expect("in");
        (there.body.x, there.body.y, there.body.z) = (at[0], at[1], at[2]);
        room.set_fighter(player, there);
        room.tick();
        let hask = room.fight_standing(boss)[0];
        let body = room.foes[&hask].fighter.body;
        let toward = combat::sight::bearing([body.x, body.y], [at[0], at[1]]);
        let off = libm::remainder(body.facing - toward, core::f64::consts::TAU).abs();
        assert!(off < 0.05, "he stands facing {} but the player is at {toward} from him", body.facing);
    }
}

#[test]
fn hask_is_posted_at_the_pits_kerb_across_it_from_the_chambers_way_in() {
    let room = run();
    let laid = mission_laid(mission("mission-1").expect("the first mission")).expect("laid");
    let pit = laid.pit.clone().expect("the dig's pit");
    let [west, north, east, south] = pit.span;
    let middle = [(west + east) / 2.0, (north + south) / 2.0];
    let fight = room.mission().expect("a mission").fights.last().expect("his fight");
    let (doorway, _, _) = fight.checkpoint.expect("the chamber's doorway");
    let [x, y, _] = fight.spots[0];
    let [room_west, room_north, room_east, room_south] = fight.span;
    assert!((room_west..=room_east).contains(&x) && (room_north..=room_south).contains(&y), "in his own chamber");
    let off = libm::hypot(x - x.clamp(west, east), y - y.clamp(north, south));
    assert!(off > 0.3 && off < 1.6, "beside the kerb, {off} m off it");
    let across = (x - middle[0]) * (doorway[0] - middle[0]) + (y - middle[1]) * (doorway[1] - middle[1]);
    assert!(across < 0.0, "across the pit from the way in: at ({x}, {y}), the doorway {doorway:?}");
}

#[test]
fn a_test_room_s_test_character_begins_at_its_story_task_pledged_whatever_the_mission_s_launch() {
    let defs = gear::quests::quests();
    let story = defs.quests.iter().position(|quest| quest.story).expect("the file's story");
    let ring = vec![[-800.0, -800.0], [800.0, -800.0], [800.0, 800.0], [-800.0, 800.0]];
    let section =
        Section { ring, spawns: vec![[-700.0, 700.0], [700.0, -700.0]], falls_kill: false, fall_zones: Vec::new() };
    let mut room = Room::node(Floor::Flat, Vec::new(), section);
    room.start_patrol("saltgrass-downs", 2, &[]);
    room.make_test();
    room.set_test_story(1);
    let tester = room.join().expect("in");
    let character = &room.player(tester).expect("in").character;
    assert_ne!(character.allegiance.pledge, 0, "pledged, so the story is walked");
    assert_eq!(character.now_in(defs, Lane::Story), Some((story, 1)), "at the way down");
    let mut plain = run();
    plain.make_test();
    let unstoried = plain.join().expect("in");
    let walked = plain.player(unstoried).expect("in").character.now_in(defs, Lane::Story);
    assert!(walked.is_none_or(|(_, task)| task == 0), "a test room with no story task leaves the story at its start");
}

#[test]
fn a_missions_run_is_gated_as_its_patrol_zones_dungeons_are_the_prologue_played_first() {
    let room = run();
    assert_eq!(room.shut(&Character::starting()), Some(gear::gate::Shut::Prologue), "not before the prologue");
    let mut played = Character::starting();
    played.story.prologue = true;
    assert_eq!(room.shut(&played), None, "open once it is played");
}
