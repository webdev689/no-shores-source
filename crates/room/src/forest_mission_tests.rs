//! The houses' second missions out in Underbough's forest: each house's run laid on one block, the same every week, its
//! three fights along the trail and its boss near the far end, each standing on the block's ground, each house's foes
//! and boss its own; the quest's step met by clearing it, and a company of another house kept out.

use crate::{PlayerId, Room, RunOf};
use combat::fighter::Action;
use gear::missions::mission;
use gear::quests::{Lane, quests};

const HOUSES: [&str; 3] = ["stormcallers-2", "lamplighters-2", "veiled-2"];

/// Unix minutes in two weeks apart.
const MINUTE: u64 = 29_000_000;
const WEEKS_ON: u64 = MINUTE + 2 * gear::clock::WEEK_MINUTES;

fn run(id: &str, minute: u64) -> Room {
    Room::dungeon_run(&RunOf::Mission { id: id.to_owned() }, gear::Difficulty::Normal, minute)
        .unwrap_or_else(|| panic!("{id}'s run opens"))
}

/// Stands a player in the middle of the run's fight `nth`.
fn into_fight(room: &mut Room, player: PlayerId, nth: usize) {
    let at = room.quests.places[nth].at;
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y) = (at[0], at[1]);
    there.body.z = crate::standing_on(&room.floor, &room.blocks, at[0], at[1]).z;
    room.set_fighter(player, there);
}

/// Into fight `nth`, its foes standing as it stands them; then felled stage by stage until it is cleared.
fn fight_through(room: &mut Room, player: PlayerId, nth: usize) -> Vec<(u8, ::foes::Rank)> {
    into_fight(room, player, nth);
    room.tick();
    let standing = room.fight_standing(nth);
    let stood = standing.iter().map(|id| &room.foes[id].brain).map(|it| (it.foe_type.number, it.rank)).collect();
    for _ in 0..8 {
        for id in room.fight_standing(nth) {
            let foe = room.foes.get_mut(&id).expect("standing");
            (foe.fighter.health, foe.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
        }
        for _ in 0..3 {
            room.tick();
        }
        if room.mission().is_some_and(|mission| mission.cleared.contains(&nth)) {
            return stood;
        }
    }
    panic!("fight {nth} is never cleared");
}

/// A character of the file walking its house's quest, at the task of `id`.
fn on_house_quest(house: &str, id: &str) -> gear::Character {
    let defs = quests();
    let quest = defs.quests.iter().position(|quest| quest.id == format!("{house}-quest")).expect("the house's quest");
    let task = defs.quests[quest].tasks.iter().position(|task| task.id == id).expect("its task");
    let mut character = gear::Character::starting();
    (character.story.prologue, character.allegiance.pledge) = (true, defs.quests[quest].faction);
    character.quests.set_task_in(defs, quest, task);
    let character = gear::Character::from_json(&character.to_json()).expect("made whole");
    assert_eq!(character.now_in(defs, Lane::House), Some((quest, task)), "on its task");
    character
}

#[test]
fn each_houses_second_run_lays_its_fights_along_one_forest_block_and_its_boss_at_the_far_end_the_same_every_week() {
    for id in HOUSES {
        let def = mission(id).unwrap();
        let (room, later) = (run(id, MINUTE), run(id, WEEKS_ON));
        assert_eq!(room.quests.node, Some(format!("underbough--{id}")));
        let names: Vec<&str> = room.quests.places.iter().map(|place| place.name.as_str()).collect();
        assert_eq!(names, def.places().collect::<Vec<_>>(), "{id}: its places, in the way's order");
        assert_eq!(room.quests.places, later.quests.places, "{id}: laid the same, weeks on");
        let tract = super::mission_tract(def).expect("its block");
        assert_eq!(super::forest_places(def, &tract), room.quests.places, "{id}: the page's places are the room's");
        let way_on = tract.way_on.at;
        let to_end = |at: [f64; 2]| libm::hypot(at[0] - way_on[0], at[1] - way_on[1]);
        let ends: Vec<f64> = room.quests.places.iter().map(|place| to_end(place.at)).collect();
        assert!(ends.windows(2).all(|pair| pair[1] < pair[0]), "{id}: each place on toward the far end");
        assert!(ends[3] < 40.0, "{id}: the boss near the way on, {} m off", ends[3]);
        assert!(room.quests.grounds.len() >= names.len(), "{id}: a mesh round every place");
        assert!(room.foes.is_empty(), "{id}: nothing stands until a player comes");
    }
}

#[test]
fn each_houses_run_stands_its_own_foes_and_boss_and_its_quests_step_is_met_by_clearing_it() {
    for (house, id) in ["stormcallers", "lamplighters", "veiled"].into_iter().zip(HOUSES) {
        let def = mission(id).unwrap();
        let mut room = run(id, MINUTE);
        room.set_quest_defs(quests());
        let player = room.join().expect("in");
        assert!(room.restore_character(player, &on_house_quest(house, "second-fight-1").to_json()));
        for (nth, fight) in def.fights.iter().enumerate() {
            let stood = fight_through(&mut room, player, nth);
            assert_eq!(stood, crate::quests::foes_of(fight.foes.iter()), "{id}: {}'s own foes", fight.place);
        }
        let boss = fight_through(&mut room, player, def.fights.len());
        let own = crate::quests::foes_of([(def.boss.foe.clone(), "Boss".to_owned())].iter());
        assert_eq!(boss, own, "{id}: its own boss, alone");
        let character = &room.player(player).expect("in").character;
        let after =
            on_house_quest(house, "second-boss").now_in(quests(), Lane::House).map(|(quest, task)| (quest, task + 1));
        assert_eq!(character.now_in(quests(), Lane::House), after, "{id}: the step met, the quest on past its boss");
    }
}

#[test]
fn a_houses_forest_run_keeps_out_one_pledged_to_another_house() {
    let room = run("veiled-2", MINUTE);
    let mut own = gear::Character::starting();
    (own.story.prologue, own.allegiance.pledge) = (true, 3);
    let mut other = own.clone();
    other.allegiance.pledge = 1;
    assert_eq!(room.shut(&own), None, "one of the Veiled goes in");
    assert!(room.shut(&other).is_some(), "a Stormcaller is kept out");
    assert!(Room::forest_mission_run("veiled-1", MINUTE).is_none(), "a mission under the forest lays no block");
}
