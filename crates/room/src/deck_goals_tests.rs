use super::*;
use crate::deck::test_deck;
use crate::deck_fight::rail_spot;
use ::foes::factions::GREY_TITHE;

fn fell(room: &mut Room, id: FighterId) {
    if let Some(foe) = room.foes.get_mut(&id) {
        foe.fighter.health = 0.0;
        foe.fighter.action = combat::Action::Dead { elapsed: 0 };
    }
}

/// No crew aboard and no captain below, for a cut no one interrupts.
fn clear(room: &mut Room) {
    room.foes.clear();
    room.goals.as_mut().expect("a deck").captain = None;
}

fn crew(room: &Room) -> Vec<FighterId> {
    room.goals.as_ref().expect("a deck").crew.clone()
}

#[test]
fn its_captain_waits_below_until_all_but_one_of_its_crew_fall_then_comes_up_behind_its_wheel() {
    let mut room = Room::deck(&test_deck(), GREY_TITHE, Rank::Major, 6);
    let stood = crew(&room);
    assert_eq!((stood.len(), room.goals.as_ref().map(|goals| goals.needed)), (4, Some(3)));
    assert_eq!((room.foes.len(), room.captain_state()), (4, CAPTAIN_BELOW), "not seen at first");
    for id in &stood[..2] {
        fell(&mut room, *id);
    }
    room.tick();
    assert_eq!((room.crew_fallen(), room.captain_state()), (2, CAPTAIN_BELOW));
    fell(&mut room, stood[2]);
    room.tick();
    assert_eq!(room.captain_state(), CAPTAIN_UP, "up once all but one have fallen");
    let Some(Captain::Up(id)) = room.goals.as_ref().and_then(|goals| goals.captain) else { panic!("its captain is up") };
    let captain = &room.foes[&id];
    assert_eq!((captain.brain.rank, captain.level), (Rank::Major, 6), "the Tithe-Mate at a Major's rank");
    let body = captain.fighter.body;
    assert!(libm::hypot(body.x, body.y - 2.7) < 0.2, "behind its wheel: {body:?}");
    fell(&mut room, id);
    room.tick();
    assert_eq!(room.captain_state(), CAPTAIN_FALLEN);
}

#[test]
fn e_held_at_its_mast_three_seconds_cuts_its_colours_and_the_sea_is_told_once() {
    let mut room = Room::deck(&test_deck(), GREY_TITHE, Rank::Minor, 3);
    clear(&mut room);
    let player = room.board_at(rail_spot(&test_deck(), 1.0)).expect("aboard");
    assert_eq!(room.cut_colours(player), 0, "within reach of its mast");
    for _ in 0..CUT_TICKS - 1 {
        room.tick();
    }
    assert!(!room.goals.as_ref().is_some_and(|goals| goals.cut), "not before its time");
    room.tick();
    assert!(room.goals.as_ref().is_some_and(|goals| goals.cut));
    assert!(room.take_colours_cut() && !room.take_colours_cut(), "told once");
    assert_eq!(room.cut_colours(player), OUT_OF_REACH, "cut already");
}

#[test]
fn a_hurt_a_stir_or_letting_go_stops_a_cut_and_none_begins_out_of_reach() {
    let mut room = Room::deck(&test_deck(), GREY_TITHE, Rank::Minor, 3);
    clear(&mut room);
    let player = room.board_at(rail_spot(&test_deck(), 1.0)).expect("aboard");
    let cutting = |room: &Room| room.goals.as_ref().is_some_and(|goals| goals.cutting.contains_key(&player));
    for stop in 0..3 {
        assert_eq!(room.cut_colours(player), 0);
        room.tick();
        match stop {
            0 => room.players.get_mut(&player).unwrap().fighter.health -= 1.0,
            1 => room.players.get_mut(&player).unwrap().fighter.body.y += 0.5,
            _ => room.let_go_colours(player),
        }
        room.tick();
        assert!(!cutting(&room), "stopped");
        let found = room.players.get_mut(&player).unwrap();
        (found.fighter.body.x, found.fighter.body.y) = (rail_spot(&test_deck(), 1.0)[0], 0.0);
    }
    for _ in 0..CUT_TICKS {
        room.tick();
    }
    assert!(!room.goals.as_ref().is_some_and(|goals| goals.cut), "none of them cut it");
    room.players.get_mut(&player).unwrap().fighter.body.y = 2.5;
    assert_eq!(room.cut_colours(player), OUT_OF_REACH, "2.5 m from its mast");
}

#[test]
fn every_goal_met_the_crew_left_give_up_and_its_deck_is_won() {
    let mut room = Room::deck(&test_deck(), GREY_TITHE, Rank::Major, 6);
    let stood = crew(&room);
    for id in &stood[..3] {
        fell(&mut room, *id);
    }
    room.tick();
    let Some(Captain::Up(captain)) = room.goals.as_ref().and_then(|goals| goals.captain) else { panic!("up") };
    fell(&mut room, captain);
    room.tick();
    assert!(!room.goals_met(), "its colours still fly");
    room.goals.as_mut().expect("a deck").cut = true;
    room.foes.get_mut(&stood[3]).expect("the one left").fighter.action = combat::Action::Guard { elapsed: 3, window: 9 };
    room.tick();
    assert!(room.goals_met());
    let left = &room.foes[&stood[3]].fighter;
    assert!(room.inert.contains(&stood[3]) && !left.dead(), "the one left gives up, alive");
    assert_eq!(left.action, combat::Action::Idle, "standing at rest, not held mid-guard");
    assert!(!room.cleared(), "a crewman still stands, but the deck is won");
}

