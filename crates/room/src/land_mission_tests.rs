//! A story mission's run laid on land: the second mission's harbour, Greyhythe, as the bake lays it on Saltmere. Its
//! fights stand at the node's places of their names, one at a time in the way's order, each with a checkpoint back
//! toward the last; Portreeve Calder stands alone on the quay once the four before him are cleared, and duels, calling
//! no one.

use crate::encounters::court::court_tests::strike;
use crate::quests::quests_tests::{joined, on_road};
use crate::steps::{Figure, HELD, Step, Stepping, WALKING, ahead, along_way};
use crate::{Floor, PlayerId, Room, Section};
use ::foes::Rank;
use ::foes::roster::PORTREEVE;
use combat::fighter::Action;
use core::f64::consts::PI;
use gear::missions::mission;
use gear::quests::{Goal, Lane, Place};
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
    let paths = serde_json::from_value(read("paths")).expect("its paths");
    let moorings: Vec<[f64; 3]> = serde_json::from_value(read("moorings")).expect("its ships' moorings");
    let section = Section { ring, spawns, falls_kill: false };
    Room::land_mission_run("mission-2", (Floor::land(ground), blocks, section), (&places, paths), &moorings, MINUTE)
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

/// The second story's place among the file's quests, and the place of its task `id` in it.
fn greyhythe_task(id: &str) -> (usize, usize) {
    let defs = gear::quests::quests();
    let story = defs.quests.iter().position(|quest| quest.id == "greyhythe").expect("the second story");
    let task = defs.quests[story].tasks.iter().position(|task| task.id == id);
    (story, task.unwrap_or_else(|| panic!("{id} is a task of the story")))
}

/// The story's task now of a player.
fn story_now(room: &Room, player: PlayerId) -> Option<(usize, usize)> {
    room.player(player).expect("in").character.now_in(gear::quests::quests(), Lane::Story)
}

/// The porter a player follows, as he stands; and the failures of the step.
fn porter(room: &Room, player: PlayerId) -> Option<(Figure, u16)> {
    match room.quests.steps.get(&player) {
        Some(Step { kind: Stepping::Figure(figure), fails, .. }) => Some((figure.clone(), *fails)),
        _ => None,
    }
}

/// The point `gap` behind a figure along its way, or back past its start along its first leg.
fn behind(figure: &Figure, gap: f64) -> [f64; 2] {
    let back = figure.along - gap;
    if back >= 0.0 {
        return along_way(&figure.way, back).0;
    }
    let (start, bearing) = along_way(&figure.way, 0.0);
    ahead(start, bearing + PI, -back)
}

/// Follows the porter `gap` behind along his way until the task moves on, as long as his way could take.
fn follow(room: &mut Room, player: PlayerId, gap: f64) {
    let task = greyhythe_task("follow-the-porter");
    for _ in 0..60 * 600 {
        if story_now(room, player) != Some(task) {
            return;
        }
        room.tick();
        if let Some((figure, _)) = porter(room, player) {
            let [x, y] = behind(&figure, gap);
            assert!(room.put_player(player, x, y));
        }
    }
    panic!("the porter never reaches the ship");
}

/// Fights fight `nth` of the run through: into it, its stages felled, and a tick for the story to hear it.
fn fight_through(room: &mut Room, player: PlayerId, nth: usize) {
    into_fight(room, player, nth);
    room.tick();
    room.tick();
    fell_fight(room, nth);
    room.tick();
}

/// The porter's tail: its goal in the story.
fn tail() -> &'static gear::quests::Tail {
    let (story, task) = greyhythe_task("follow-the-porter");
    let Goal::Tail(tail) = &gear::quests::quests().quests[story].tasks[task].goals[0].goal else { panic!("a tail") };
    tail
}

/// Follows the porter until he walks, unseen, then steps in close behind him until he sees the player: the alarm's
/// foes.
fn seen(room: &mut Room, player: PlayerId) -> Vec<combat::fighter::FighterId> {
    let gap = (tail().far + tail().near) / 2.0;
    for _ in 0..60 * 60 {
        room.tick();
        let Some((figure, _)) = porter(room, player) else { continue };
        if figure.state == WALKING && figure.along > gap {
            break;
        }
        let [x, y] = behind(&figure, gap);
        assert!(room.put_player(player, x, y));
    }
    let (figure, fails) = porter(room, player).expect("the porter");
    assert_eq!((figure.state, fails), (WALKING, 0), "he walks, unseen");
    let [x, y] = behind(&figure, tail().far / 3.0);
    assert!(room.put_player(player, x, y));
    for _ in 0..60 {
        room.tick();
        if let Some(ids) = porter(room, player).and_then(|(figure, _)| figure.ambush).filter(|ids| !ids.is_empty()) {
            return ids;
        }
    }
    panic!("the porter never sees the player");
}

/// A run with its first three fights cleared by a player on the story, who is now to follow the porter.
fn past_the_wharf() -> (Room, PlayerId) {
    let (story, yard) = greyhythe_task("the-tally-yard");
    let mut room = run();
    let at = room.quests.places[0].at;
    let player = joined(&mut room, &on_road(story, yard), at);
    for nth in 0..3 {
        fight_through(&mut room, player, nth);
    }
    assert_eq!(story_now(&room, player), Some(greyhythe_task("follow-the-porter")));
    (room, player)
}

#[test]
fn the_story_walks_the_harbour_its_fights_in_order_the_porter_followed_unseen_to_the_quay_then_calder() {
    let (story, yard) = greyhythe_task("the-tally-yard");
    let mut room = run();
    let at = room.quests.places[0].at;
    let player = joined(&mut room, &on_road(story, yard), at);
    for nth in 0..3 {
        fight_through(&mut room, player, nth);
        assert_eq!(story_now(&room, player), Some((story, yard + nth + 1)), "fight {nth} cleared moves the story on");
    }
    assert_eq!(story_now(&room, player), Some(greyhythe_task("follow-the-porter")), "the porter to follow");
    into_fight(&mut room, player, 1);
    let (story_at, task) = greyhythe_task("follow-the-porter");
    let Goal::Tail(tail) = &gear::quests::quests().quests[story_at].tasks[task].goals[0].goal else { panic!("a tail") };
    follow(&mut room, player, (tail.far + tail.near) / 2.0);
    assert_eq!(story_now(&room, player), Some(greyhythe_task("the-battery")), "followed to the ship, unseen");
    assert!(room.foes.values().all(|foe| foe.fighter.dead()), "his way keeps clear of the battery: nothing stood");
    for nth in 3..5 {
        fight_through(&mut room, player, nth);
    }
    assert_eq!(story_now(&room, player), Some(greyhythe_task("set-sail")), "Calder beaten, the ship to board");
    assert!(room.run.as_ref().is_some_and(|run| run.won), "the run won");
}

#[test]
fn seen_by_the_porter_the_tithe_come_at_the_player_he_waits_while_they_stand_then_walks_on_noticing_no_more() {
    let (story, task) = greyhythe_task("follow-the-porter");
    let Goal::Tail(tail) = &gear::quests::quests().quests[story].tasks[task].goals[0].goal else { panic!("a tail") };
    let gap = (tail.far + tail.near) / 2.0;
    let mut room = run();
    let at = room.place(&tail.from).expect("the stores").at;
    let player = joined(&mut room, &on_road(story, task), at);
    let alarm = seen(&mut room, player);
    assert_eq!(alarm.len(), tail.alarm.len(), "the alarm's foes stand");
    let (held, fails) = porter(&room, player).expect("the porter");
    assert_eq!((held.state, fails), (HELD, 1), "seen once, he waits");
    for _ in 0..30 {
        room.tick();
    }
    let (waiting, fails) = porter(&room, player).expect("the porter");
    assert_eq!((waiting.along, fails), (held.along, 1), "he waits while they stand, and notices no more");
    for id in &alarm {
        let foe = room.foes.get_mut(id).expect("standing");
        (foe.fighter.health, foe.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
    }
    follow(&mut room, player, gap);
    assert_eq!(story_now(&room, player), Some((story, task + 1)), "the player carries on after, to the ship");
    room.tick();
    assert_eq!(porter(&room, player).map(|(_, fails)| fails), None, "the step over");
}

#[test]
fn a_test_copy_of_the_harbour_puts_its_tester_on_the_second_story_its_task_counted_after_the_first_storys() {
    let (story, task) = greyhythe_task("the-crane-wharf");
    let defs = gear::quests::quests();
    let first = defs.quests.iter().find(|quest| quest.story).expect("the first story");
    let mut room = run();
    room.make_test();
    room.set_test_story(first.tasks.len() + task);
    let tester = room.join().expect("in");
    assert_eq!(story_now(&room, tester), Some((story, task)), "at the crane wharf, the first story done");
}

#[test]
fn the_battery_waits_for_the_porter_aboard_and_a_companion_still_behind_him_catches_up_on_what_was_cleared() {
    let (mut room, first) = past_the_wharf();
    let (story, task) = greyhythe_task("follow-the-porter");
    let yard = room.quests.places[0].at;
    let second = joined(&mut room, &on_road(story, task), yard);
    into_fight(&mut room, first, 3);
    room.tick();
    room.tick();
    assert!(room.fight_standing(3).is_empty(), "the battery stands no one while no one has seen the porter aboard");
    follow(&mut room, first, (tail().far + tail().near) / 2.0);
    for nth in 3..5 {
        fight_through(&mut room, first, nth);
    }
    assert_eq!(story_now(&room, first), Some(greyhythe_task("set-sail")), "Calder beaten");
    assert_eq!(story_now(&room, second), Some((story, task)), "the companion still on the porter");
    follow(&mut room, second, (tail().far + tail().near) / 2.0);
    room.tick();
    assert_eq!(story_now(&room, second), Some(greyhythe_task("set-sail")), "told the battery and the quay, cleared");
}

#[test]
fn an_alarm_fallen_in_the_run_leaves_the_fights_stood_after_it_their_own_posts() {
    let (mut room, first) = past_the_wharf();
    let (story, task) = greyhythe_task("follow-the-porter");
    let yard = room.quests.places[0].at;
    let second = joined(&mut room, &on_road(story, task), yard);
    follow(&mut room, first, (tail().far + tail().near) / 2.0);
    let alarm = seen(&mut room, second);
    into_fight(&mut room, first, 3);
    room.tick();
    room.tick();
    assert!(!room.fight_standing(3).is_empty(), "the battery stands after the alarm");
    for id in &alarm {
        let foe = room.foes.get_mut(id).expect("standing");
        (foe.fighter.health, foe.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
    }
    for _ in 0..3 {
        room.tick();
    }
    fell_fight(&mut room, 3);
    assert_eq!(story_now(&room, first), Some(greyhythe_task("portreeve-calder")), "the battery cleared");
}

#[test]
fn beaten_calder_lives_his_kill_paid_once_runs_for_the_ship_at_the_quay_and_is_gone_and_the_run_is_won() {
    let last = mission("mission-2").unwrap().fights.len();
    let mut room = run();
    let player = room.join().expect("in");
    for nth in 0..last {
        into_fight(&mut room, player, nth);
        room.tick();
        fell_fight(&mut room, nth);
    }
    into_fight(&mut room, player, last);
    room.tick();
    let calder = room.fight_standing(last)[0];
    let xp = |room: &Room| room.player(player).expect("in").character.xp;
    let (before, most) = (xp(&room), room.foes[&calder].fighter.health_max);
    strike(&mut room, player, calder, most * 10.0);
    let beaten = room.foes[&calder].fighter;
    assert!(!beaten.dead() && beaten.health > 0.0, "a blow past his health leaves him standing");
    room.tick();
    let paid = xp(&room);
    assert!(paid > before, "his kill paid");
    strike(&mut room, player, calder, most * 10.0);
    room.tick();
    assert_eq!(xp(&room), paid, "and paid once");
    let (_, berth) = room.mission().and_then(|mission| mission.berth).expect("the ship's side at the quay");
    let from = [room.foes[&calder].fighter.body.x, room.foes[&calder].fighter.body.y];
    let mut at = from;
    for _ in 0..super::BEATEN_TICKS {
        let Some(foe) = room.foes.get(&calder) else { break };
        assert!(!foe.fighter.dead(), "he never falls");
        at = [foe.fighter.body.x, foe.fighter.body.y];
        room.tick();
    }
    assert!(!room.foes.contains_key(&calder), "gone");
    let apart = |one: [f64; 2]| libm::hypot(one[0] - berth[0], one[1] - berth[1]);
    assert!(apart(from) > 2.0 && apart(at) < 1.0, "he ran from his post to the ship: {from:?} to {at:?}, {berth:?}");
    for _ in 0..3 {
        room.tick();
    }
    assert!(room.mission().is_some_and(|mission| mission.cleared.contains(&last)), "the quay cleared");
    assert!(room.run.as_ref().is_some_and(|run| run.won), "the run won as he gets away");
}
