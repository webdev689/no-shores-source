//! A public round begun again: its guards and targets stand again only once no player is near where they stand, and
//! meanwhile a diver whose fight there is done may still light its lamp.

use super::passage_deal::AGAIN_TICKS;
use super::passages_tests::{diver, kill_all, refusal, run, stand_at, zone_room};
use crate::forest_waves::forest_foes::CLEAR_M;
use crate::{PassageAsk, PlayerId, Room};
use combat::sight::apart;
use gear::dive::Route;
use passage::{Deal, Mission, PieceKind};

/// How far the nearest living foe stands from the player (m).
fn nearest_foe(room: &Room, player: PlayerId) -> f64 {
    let body = room.players[&player].fighter.body;
    let living = room.foes.values().filter(|foe| !foe.fighter.dead());
    living.map(|foe| apart([foe.fighter.body.x, foe.fighter.body.y], [body.x, body.y])).fold(f64::INFINITY, f64::min)
}

/// Whether the band at the round's first guard post stands, a foe of it alive.
fn first_guard_stands(room: &Room) -> bool {
    let post = room.zone().and_then(|zone| zone.round.guards.first().copied()).expect("a guard");
    room.garrison[post].standing.iter().any(|id| room.foes.get(id).is_some_and(|foe| !foe.fighter.dead()))
}

/// Where the round's first guard post stands.
fn first_guard_post(room: &Room) -> [f64; 2] {
    let post = room.zone().and_then(|zone| zone.round.guards.first().copied()).expect("a guard");
    [room.garrison[post].at[0], room.garrison[post].at[1]]
}

fn done(room: &Room) -> bool {
    room.zone().is_some_and(|zone| zone.round.done_at.is_some())
}

#[test]
fn a_lamps_guard_in_a_round_begun_again_stands_only_once_no_player_is_near_its_post() {
    let (week, plan, mut room) = zone_room(Deal::Lamp, None, Route::Public);
    let player = diver(&mut room, week, &plan);
    let lamp = plan.sites.lamp.expect("a lamp");
    stand_at(&mut room, player, [lamp[0] + 2.0, lamp[1]]);
    kill_all(&mut room);
    run(&mut room, 2 + AGAIN_TICKS);
    assert!(!done(&room), "begun again, its guard waiting is not down");
    assert!(nearest_foe(&room, player) >= CLEAR_M, "a foe beside them, {} m off", nearest_foe(&room, player));
    let away = plan.sites.arrive;
    assert!(apart(away, first_guard_post(&room)) >= CLEAR_M, "the way in stands clear of the lamp's guard");
    stand_at(&mut room, player, away);
    run(&mut room, 1);
    assert!(first_guard_stands(&room) && !done(&room), "the player gone from it, its guard stands again");
}

#[test]
fn a_tally_post_in_a_round_begun_again_stands_only_once_no_player_is_near_its_place() {
    let (week, plan, mut room) = zone_room(Deal::Mission(Mission::Sever), None, Route::Public);
    let player = diver(&mut room, week, &plan);
    let post = plan.pieces.iter().find(|piece| matches!(piece.kind, PieceKind::Post(_))).expect("a tally post").at;
    kill_all(&mut room);
    run(&mut room, 2);
    stand_at(&mut room, player, [post[0] + 2.0, post[1]]);
    run(&mut room, AGAIN_TICKS);
    let round = &room.zone().expect("a zone").round;
    assert!(!done(&room) && round.targets.len() < 3, "begun again, the post beside them waiting: {round:?}");
    assert!(nearest_foe(&room, player) >= CLEAR_M, "a foe beside them, {} m off", nearest_foe(&room, player));
    assert_eq!(room.passage_seen(player).map(|seen| seen.broken), Some(0), "every post whole, the waiting one too");
    stand_at(&mut room, player, plan.sites.arrive);
    run(&mut room, 1);
    let round = &room.zone().expect("a zone").round;
    assert_eq!(round.targets.len(), 3, "the player gone from it, the post stands again");
    assert_eq!(room.passage_seen(player).map(|seen| seen.broken), Some(0));
    assert!(!done(&room), "its posts to break again");
}

#[test]
fn a_diver_who_downed_a_lamps_guard_may_light_it_until_its_guard_stands_again() {
    let (week, plan, mut room) = zone_room(Deal::Lamp, None, Route::Public);
    let player = diver(&mut room, week, &plan);
    let lamp = plan.sites.lamp.expect("a lamp");
    let at_lamp = [lamp[0] + 2.0, lamp[1]];
    stand_at(&mut room, player, at_lamp);
    kill_all(&mut room);
    run(&mut room, 2 + AGAIN_TICKS);
    assert!(!done(&room), "begun again");
    assert_eq!(room.ask_passage(player, PassageAsk::LightLamp), 0, "their fight done, its guard not back");
    run(&mut room, super::passage_holds::LAMP_TICKS + 1);
    assert!(room.passage_seen(player).is_some_and(|seen| seen.lamp_lit), "lit");

    let (week, plan, mut room) = zone_room(Deal::Lamp, None, Route::Public);
    let player = diver(&mut room, week, &plan);
    kill_all(&mut room);
    run(&mut room, 2 + AGAIN_TICKS);
    assert!(first_guard_stands(&room), "no one near it, its guard stands again");
    stand_at(&mut room, player, at_lamp);
    assert_eq!(room.ask_passage(player, PassageAsk::LightLamp), refusal(gear::Refusal::LampGuarded));
    kill_all(&mut room);
    run(&mut room, 2);
    assert_eq!(room.ask_passage(player, PassageAsk::LightLamp), 0, "its guard downed again");
}
