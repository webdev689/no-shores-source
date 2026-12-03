//! A dive as the rooms play it: begun at a lamp, its depth counted only for the zones gone through, the passages'
//! bounties counted once a zone, the fourth lamp standing cold for Lanternfall's last step, and a diver left be as
//! they arrive.

use crate::{Input, PassageAsk, PlayerId, Room, standing_on};
use combat::fighter::Action;
use gear::dive::{Route, Start};
use gear::objectives::{Deed, Objective};
use passage::{Deal, Mission, Plan, Web};

const ISLAND: &str = "continent-1";

/// The first zone over the weeks from 2_900 of `deal` at `depth`, any depth for none.
fn plan_of(deal: Deal, depth: Option<u8>) -> (u64, Plan) {
    for week in 2_900..2_960 {
        let web = Web::of(passage::island(ISLAND).expect("Saltmere's passages"), week);
        let fits = |zone: &&passage::Zone| zone.deal == deal && depth.is_none_or(|depth| zone.depth == depth);
        if let Some(plan) = web.zones.iter().filter(fits).find_map(|zone| Plan::of(&web, zone.number)) {
            return (week, plan);
        }
    }
    panic!("no zone of {deal:?} at {depth:?}");
}

fn zone_room(deal: Deal, depth: Option<u8>, route: Route) -> (u64, Plan, Room) {
    let (week, plan) = plan_of(deal, depth);
    let band = gear::world::island_levels(ISLAND).expect("Saltmere's band");
    let modifiers = gear::passages::week_modifiers(ISLAND, week);
    (week, plan.clone(), Room::passage(&plan, band, modifiers, (ISLAND, week, route)).expect("a zone's room"))
}

/// A character past the prologue on a dive begun at the plan's zone, at its lamp if one is named (lit this week).
fn diving(week: u64, plan: &Plan, route: Route, lamp: Option<u8>) -> gear::Character {
    let mut character = gear::Character::starting();
    character.story.prologue = true;
    if let Some(lamp) = lamp {
        character.activity.this_week(week).passage_lamps.entry(ISLAND.to_owned()).or_default().insert(lamp);
    }
    let (zone, depth) = (plan.zone.number, plan.zone.depth);
    let start = Start { island: ISLAND, week, route, mouth: 0, zone, depth, lamp, seas: gear::Difficulty::Normal };
    character.begin_dive(&start).expect("begun");
    character
}

fn joined(room: &mut Room, character: &gear::Character) -> PlayerId {
    let player = room.join().expect("joined");
    assert!(room.restore_character(player, &character.to_json()), "the gate lets them in");
    player
}

fn run(room: &mut Room, ticks: u64) {
    for _ in 0..ticks {
        room.tick();
    }
}

fn kill_all(room: &mut Room) {
    for foe in room.foes.values_mut() {
        foe.fighter.health = 0.0;
        foe.fighter.action = Action::Dead { elapsed: 0 };
    }
}

fn stand_at(room: &mut Room, player: PlayerId, at: [f64; 2]) {
    let body = standing_on(&room.floor, &room.blocks, at[0], at[1]);
    room.players.get_mut(&player).expect("in the room").fighter.body = body;
}

#[test]
fn a_lamp_begun_at_is_lit_and_open_and_a_companys_stands_no_guard() {
    for (route, guarded) in [(Route::Company, false), (Route::Public, true)] {
        let (week, plan, mut room) = zone_room(Deal::Lamp, Some(10), route);
        assert!(room.living_foes() > 0, "its guard stands as the room opens");
        let player = joined(&mut room, &diving(week, &plan, route, Some(2)));
        run(&mut room, 2);
        let seen = room.passage_seen(player).expect("a zone");
        assert!(seen.open && seen.lamp_lit, "{route:?}: {seen:?}");
        assert_eq!(room.living_foes() > 0, guarded, "{route:?}");
        let dive = room.players[&player].character.passage.clone().expect("diving");
        assert_eq!(dive.paid, vec![plan.zone.number], "{route:?}: no cache paid for it");
        let lamp = plan.sites.lamp.expect("a lamp");
        stand_at(&mut room, player, [lamp[0] + 2.0, lamp[1]]);
        let why = if guarded { gear::Refusal::LampGuarded } else { gear::Refusal::AlreadyLit };
        assert_eq!(room.ask_passage(player, PassageAsk::LightLamp), why as u8 + 1, "{route:?}: lit for them already");
    }
}

/// The first day from 20_000 whose board posts "Go 8 zones deep", its place on the board, and a minute of it.
fn deep_day() -> (u64, u8, u64) {
    let deep = Objective::Passage(Deed::Deep(8));
    for day in 20_000.. {
        let Some(index) = gear::bounties::board(day).iter().position(|bounty| bounty.objective == deep) else {
            continue;
        };
        let mut minute = day * gear::clock::DAY_MINUTES;
        while gear::clock::day_of(minute) < day {
            minute += gear::clock::minutes_to_next_day(minute).max(1);
        }
        return (day, gear::bounties::town_places().nth(index).expect("a town place"), minute);
    }
    unreachable!("the days run on")
}

#[test]
fn going_on_counts_the_zones_gone_through_from_where_the_dive_began_and_arriving_counts_none() {
    let (day, place, minute) = deep_day();
    let deep_after = |deal: Deal, depth: u8, lamp: Option<u8>, began: u8| {
        let (week, plan, mut room) = zone_room(deal, Some(depth), Route::Public);
        room.set_minute(minute);
        let mut character = diving(week, &plan, Route::Public, lamp);
        character.activity.today(day).bounties.insert(place, 0);
        character.passage.as_mut().expect("diving").began = began;
        let player = joined(&mut room, &character);
        let held = |room: &Room| room.players[&player].character.activity.today.bounties[&place];
        assert_eq!(held(&room), 0, "arriving counts nothing");
        room.players.get_mut(&player).expect("in").character.dive_deal_done(plan.zone.number);
        stand_at(&mut room, player, plan.sites.onward.first().expect("a way on").at);
        assert_eq!(room.ask_passage(player, PassageAsk::GoOn { mouth: 0 }), 0);
        held(&room)
    };
    assert_eq!(deep_after(Deal::Skirmish, 7, None, 1), 1, "a dive from the first depth gone on to the eighth");
    assert_eq!(deep_after(Deal::Lamp, 10, Some(2), 10), 0, "begun at the second lamp, two zones in");
}

#[test]
fn a_public_kindle_camped_counts_toward_lanternfall_once_a_dive() {
    let (week, plan, mut room) = zone_room(Deal::Mission(Mission::Kindle), None, Route::Public);
    let mut character = diving(week, &plan, Route::Public, None);
    character.atheric_bounties.held.insert("lanternfall".to_owned(), (1, 0));
    let player = joined(&mut room, &character);
    for _ in 0..3 {
        let zone = room.zone_mut().expect("a zone");
        zone.round.took_part.insert(player);
        zone.round.lit.iter_mut().for_each(|lit| *lit = true);
        run(&mut room, 2);
        assert!(room.passage_seen(player).is_some_and(|seen| seen.done));
        kill_all(&mut room);
        run(&mut room, crate::passages::passage_deal::AGAIN_TICKS + 1);
    }
    let held = room.players[&player].character.atheric_bounties.held.get("lanternfall").copied();
    assert_eq!(held, Some((1, 1)), "three rounds, one Kindle");
}

#[test]
fn the_fourth_lamp_stands_cold_for_lanternfalls_last_step_and_is_kindled_under_waves() {
    let (week, plan, mut room) = zone_room(Deal::Lamp, Some(20), Route::Company);
    let mut character = diving(week, &plan, Route::Company, None);
    character.atheric_bounties.held.insert("lanternfall".to_owned(), (3, 0));
    let holder = joined(&mut room, &character);
    let lamp = plan.sites.lamp.expect("a lamp");
    stand_at(&mut room, holder, [lamp[0] + 2.0, lamp[1]]);
    kill_all(&mut room);
    run(&mut room, 2);
    assert!(room.living_foes() > 0, "the Tithe come as its guard falls");
    kill_all(&mut room);
    run(&mut room, 1);
    assert_eq!(room.ask_passage(holder, PassageAsk::LightLamp), 0);
    let hold = |room: &mut Room, ticks: u64| {
        for _ in 0..ticks {
            room.players.get_mut(&holder).expect("in").fighter.health = 1e9;
            room.tick();
        }
    };
    hold(&mut room, crate::passages::passage_holds::LAMP_TICKS + 1);
    assert!(room.passage_seen(holder).is_some_and(|seen| !seen.lamp_lit), "no routine light");
    hold(&mut room, crate::passages::passage_holds::KINDLE_TICKS - crate::passages::passage_holds::LAMP_TICKS);
    assert!(room.passage_seen(holder).is_some_and(|seen| seen.lamp_lit), "kindled as a dead lamp is");
    assert!(room.players[&holder].character.atheric_bounties.finished.contains("lanternfall"));

    let (week, plan, mut room) = zone_room(Deal::Lamp, Some(20), Route::Company);
    joined(&mut room, &diving(week, &plan, Route::Company, None));
    kill_all(&mut room);
    run(&mut room, crate::passages::passage_deal::WAVE_EVERY_TICKS + 2);
    assert_eq!(room.living_foes(), 0, "for any other it is a lamp like the rest");
}

#[test]
fn the_fourth_lamp_cold_for_a_diver_brings_its_waves_while_its_guard_waits_to_stand_again() {
    let (week, plan, mut room) = zone_room(Deal::Lamp, Some(20), Route::Public);
    let mut character = diving(week, &plan, Route::Public, None);
    character.atheric_bounties.held.insert("lanternfall".to_owned(), (3, 0));
    let holder = joined(&mut room, &character);
    let lamp = plan.sites.lamp.expect("a lamp");
    stand_at(&mut room, holder, [lamp[0] + 2.0, lamp[1]]);
    for _ in 0..crate::passages::passage_deal::AGAIN_TICKS + 2 {
        kill_all(&mut room);
        room.players.get_mut(&holder).expect("in").fighter.health = 1e9;
        room.tick();
    }
    let round = &room.zone().expect("a zone").round;
    assert!(round.done_at.is_none() && round.number == 1, "begun again, its guard waiting beside them: {round:?}");
    assert!(round.waves > 0, "the Tithe come while they have not lit it");
}

#[test]
fn a_company_member_already_at_the_lamp_has_its_deal_done_as_another_begins_there() {
    let (week, plan, mut room) = zone_room(Deal::Lamp, Some(10), Route::Company);
    let walker = joined(&mut room, &diving(week, &plan, Route::Company, None));
    assert!(!room.mouths_open(walker), "the guard stands before them");
    joined(&mut room, &diving(week, &plan, Route::Company, Some(2)));
    assert!(room.mouths_open(walker), "the guard gone, the ways on are open for them too");
}

#[test]
fn a_company_member_who_fought_a_lamps_guard_is_paid_as_it_stands_down_for_one_begun_there() {
    let (week, plan, mut room) = zone_room(Deal::Lamp, Some(10), Route::Company);
    let (fought, watched) = (
        joined(&mut room, &diving(week, &plan, Route::Company, None)),
        joined(&mut room, &diving(week, &plan, Route::Company, None)),
    );
    room.zone_mut().expect("a zone").round.took_part.insert(fought);
    let lighter = joined(&mut room, &diving(week, &plan, Route::Company, Some(2)));
    let dive = |room: &Room, player: PlayerId| {
        room.players[&player].character.passage.as_ref().map(|dive| (dive.done, dive.paid.clone()))
    };
    let number = plan.zone.number;
    assert_eq!(dive(&room, fought), Some((true, vec![number])), "paid for their part, as if back from away");
    assert_eq!(dive(&room, watched), Some((true, Vec::new())), "its ways on open, no cache");
    assert_eq!(dive(&room, lighter), Some((true, vec![number])), "the dive that lit it paid nothing more");
}

#[test]
fn a_way_on_that_fails_takes_the_dive_back_into_the_zone_it_went_on_from_as_it_was_there() {
    let (week, plan, mut room) = zone_room(Deal::Skirmish, None, Route::Public);
    let character = diving(week, &plan, Route::Public, None);
    let player = joined(&mut room, &character);
    room.players.get_mut(&player).expect("in").character.dive_deal_done(plan.zone.number);
    stand_at(&mut room, player, plan.sites.onward.first().expect("a way on").at);
    assert_eq!(room.ask_passage(player, PassageAsk::GoOn { mouth: 0 }), 0);
    let gone = room.players[&player].character.to_json();
    room.leave(player);
    // The zone gone on to turned them away: they come back.
    let back = joined(&mut room, &gear::Character::from_json(&gone).expect("reads"));
    let dive = room.players[&back].character.passage.clone().expect("the dive kept");
    assert_eq!((dive.zone, dive.done, dive.from), (plan.zone.number, true, None), "here again, its deal done");
    assert!(room.mouths_open(back), "its ways on open again");
}

/// Zone `number` of the web of `week`, its plan and its public room.
fn zone_of(week: u64, number: u16) -> (Plan, Room) {
    let web = Web::of(passage::island(ISLAND).expect("Saltmere's passages"), week);
    let plan = Plan::of(&web, number).expect("the zone lays");
    let band = gear::world::island_levels(ISLAND).expect("Saltmere's band");
    let modifiers = gear::passages::week_modifiers(ISLAND, week);
    let room = Room::passage(&plan, band, modifiers, (ISLAND, week, Route::Public)).expect("a zone's room");
    (plan, room)
}

/// A character diving the plan's zone at the highest level of its foes.
fn leveled(week: u64, plan: &Plan) -> gear::Character {
    let mut character = diving(week, plan, Route::Public, None);
    let band = gear::world::island_levels(ISLAND).expect("Saltmere's band");
    let level = passage::levels(band, plan.zone.depth).1;
    character.earn_xp(u32::try_from(gear::power::xp_for_level(level)).expect("small"), None);
    character
}

/// A diver at the highest level of zone `number`'s foes, come into it on a dive as a way on brings them, their page
/// yet to play a frame there.
fn arrived_in(week: u64, number: u16) -> (Room, PlayerId) {
    let (plan, mut room) = zone_of(week, number);
    let player = joined(&mut room, &leveled(week, &plan));
    (room, player)
}

fn hurt(room: &Room, player: PlayerId) -> bool {
    let fighter = room.players[&player].fighter;
    fighter.health < fighter.health_max
}

fn first_input(room: &mut Room, player: PlayerId) {
    room.input(player, Input { sequence: 1, seen: room.clock(), ..Input::default() }).expect("in order");
}

/// Zones whose foes strike a body standing still at the arrival within three seconds: a hollow and a dungeon.
const STRUCK_SOON: [(u64, u16); 2] = [(2_900, 12), (2_901, 24)];

#[test]
fn the_foes_leave_a_diver_be_while_the_way_between_zones_plays_and_for_a_grace_once_their_page_plays() {
    for (week, number) in STRUCK_SOON {
        let (mut room, player) = arrived_in(week, number);
        run(&mut room, 15 * 60);
        assert!(!hurt(&room, player), "week {week} zone {number}: struck before their page played the zone");
        first_input(&mut room, player);
        run(&mut room, crate::landing::ARRIVAL_GRACE - 1);
        assert!(!hurt(&room, player), "week {week} zone {number}: struck in the arrival's grace");
        run(&mut room, 2);
        assert!(!room.left_be(player), "week {week} zone {number}: fought as anyone once the grace is over");
    }
}

#[test]
fn a_diver_whose_page_played_before_their_dive_was_known_has_only_the_arrivals_grace() {
    let (week, number) = STRUCK_SOON[0];
    let (plan, mut room) = zone_of(week, number);
    let player = room.join().expect("joined");
    first_input(&mut room, player);
    assert!(room.restore_character(player, &diving(week, &plan, Route::Public, None).to_json()));
    run(&mut room, crate::landing::ARRIVAL_GRACE + 10 * 60);
    assert!(hurt(&room, player), "a reload playing already is left be no longer than an arrival's grace");
}

#[test]
fn a_body_stood_at_the_arrival_before_its_character_is_given_back_is_left_be_as_an_arrival() {
    let (week, number) = STRUCK_SOON[0];
    let (plan, mut room) = zone_of(week, number);
    // The server holds a passage zone's joiner still while it claims their character, a second or more.
    let player = room.join().expect("joined");
    assert!(room.hold(player, true));
    run(&mut room, 10 * 60);
    assert!(!hurt(&room, player), "struck before their character was given back");
    assert!(room.restore_character(player, &leveled(week, &plan).to_json()));
    assert!(room.hold(player, false));
    run(&mut room, 15 * 60);
    assert!(!hurt(&room, player), "nor after it, while their page shows the way");
}

/// Stands the player `metres` from where they stand along the way they face, on the room's floor.
fn walked(room: &mut Room, player: PlayerId, from: [f64; 2], metres: f64) {
    let facing = room.players[&player].fighter.body.facing;
    let [x, y] = [from[0] + libm::sin(facing) * metres, from[1] - libm::cos(facing) * metres];
    let body = movement::Body { facing, ..standing_on(&room.floor, &room.blocks, x, y) };
    room.players.get_mut(&player).expect("in").fighter.body = body;
}

#[test]
fn the_arrivals_grace_holds_through_the_walk_in_and_ends_once_the_diver_goes_from_where_they_were_stood() {
    let (week, number) = STRUCK_SOON[0];
    let (mut room, player) = arrived_in(week, number);
    first_input(&mut room, player);
    run(&mut room, 1);
    let body = room.players[&player].fighter.body;
    let stood = [body.x, body.y];
    // The way walks them in 1.5 s at a walk, some 6.6 m: still in the grace there.
    walked(&mut room, player, stood, 6.6);
    run(&mut room, 1);
    assert!(room.left_be(player), "the walk in keeps the grace");
    // Run on past it, they are fought at once, however much of its 6 s is left: no runner is carried untouched.
    walked(&mut room, player, stood, 12.0);
    run(&mut room, 1);
    assert!(!room.left_be(player), "gone from the arrival, the grace is over");
    walked(&mut room, player, stood, 0.0);
    run(&mut room, 1);
    assert!(!room.left_be(player), "coming back to it does not give it again");
}

#[test]
fn a_divers_time_in_the_zone_runs_from_their_first_input_there_not_from_when_the_room_stood_them() {
    let (week, number) = STRUCK_SOON[0];
    let (mut room, player) = arrived_in(week, number);
    let stood = room.clock();
    run(&mut room, 12 * 60);
    let seen = room.clock();
    first_input(&mut room, player);
    let arrived = room.zone().expect("a zone").arrived.get(&player).copied();
    assert_eq!(arrived, Some(seen), "a Gauntlet's 90 s begin as the player sees the zone, not {stood}");
    room.input(player, Input { sequence: 2, seen: room.clock(), ..Input::default() }).expect("in order");
    assert_eq!(room.zone().expect("a zone").arrived.get(&player).copied(), Some(seen), "only the first input");
}
