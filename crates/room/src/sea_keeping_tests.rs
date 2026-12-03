use super::tests::{floating_for, met, sailor, sea, ticks, told, vessel_mut};
use super::*;
use crate::harbour::Repair;
use crate::sea::decks::HOLD_TICKS;
use naval::damage::{Hurt, State};
use naval::fight::{CAPTAIN, PLAYER, Sailor};
use naval::ranks::{Commission, Rank};

fn kept(sea: &Sea, player: PlayerId) -> gear::Character {
    gear::Character::from_json(&sea.kept_character(player).unwrap()).unwrap()
}

/// A Minor alongside the player, struck, and the player aboard its deck.
fn boarded() -> (Sea, PlayerId) {
    let (mut sea, player) = met(20.0, Rank::Minor);
    let clock = sea.fights.of_mut(player).unwrap().0.fight.clock;
    let vessel = vessel_mut(&mut sea, player, CAPTAIN);
    vessel.damage.apply(Hurt { hull: vessel.damage.max_hull * 0.8, sail: 0.0, crew: 0.0, fire: false }, clock, 0.0);
    if let Sailor::Captain(command) = &mut vessel.sailor {
        command.struck_at = Some(clock);
    }
    sea.board(player).unwrap();
    (sea, player)
}

#[test]
fn a_player_who_leaves_mid_fight_is_kept_with_their_hurts_as_the_fight_has_them_at_the_port_they_would_wash_up_at() {
    let (mut sea, player) = met(700.0, Rank::Major);
    vessel_mut(&mut sea, player, PLAYER).damage.hull = 120.0;
    let character = kept(&sea, player);
    assert_eq!(character.ship[0], 5_000, "the fight's hurts, not those they had before it");
    assert_eq!(character.ship_at, Some([60_000, 50_000]), "at the nearest port city's roadstead");
    let damage = &mut vessel_mut(&mut sea, player, PLAYER).damage;
    damage.apply(Hurt { hull: damage.hull, sail: 0.0, crew: 0.0, fire: false }, 0.0, 0.0);
    assert_eq!(damage.state, State::Sinking);
    assert_eq!(kept(&sea, player).ship, [1_000, 2_500, 5_000], "one going down is kept as a sunk ship comes back");
}

#[test]
fn back_at_sea_their_ship_lies_where_the_room_last_kept_it_not_where_the_page_first_put_it() {
    let mut sea = sea();
    let player = sea.join();
    sea.course_anywhere(player, &[[40_000.0, 40_000.0]], 10).unwrap();
    let mut character = sailor();
    character.ship_at = Some([60_000, 50_000]);
    assert!(sea.restore_character(player, &character.to_json()));
    let ship = sea.ships().find(|(each, _)| *each == player).unwrap().1;
    assert_eq!((ship.x, ship.y, ship.pace), (60_000.0, 50_000.0, 0));
    assert_eq!(
        told(&sea, player, crate::harbour::MOORED).map(|numbers| numbers[2..4].to_vec()),
        Some(vec![60_000.0, 50_000.0])
    );
    assert_eq!(kept(&sea, player).ship_at, Some([60_000, 50_000]));
    assert_eq!(kept(&sea, player).last, Some(gear::last::Last::Sea), "and the sea is where they log back in");
}

#[test]
fn a_repair_stops_as_the_ship_heaves_to_for_a_fight_and_the_fight_starts_from_what_it_mended() {
    let mut sea = sea();
    let player = sea.join();
    sea.course(player, &[[60_000.0, 50_000.0]], 10).unwrap();
    sea.tick();
    sea.berths.get_mut(&player).unwrap().kept = [0.5, 1.0, 1.0];
    sea.repair(player).unwrap();
    ticks(&mut sea, 10 * 60);
    let mended = sea.harbour.repairs.under_way[&player].now()[0];
    let bold = crate::hostiles::Hostile::standing(1, 7, Commission::default(), [60_000.0, 49_300.0], 0.0, true);
    sea.hostiles.sailing.push(bold);
    sea.tick();
    assert!(sea.fights.fighting(player));
    assert!(sea.harbour.repairs.under_way.is_empty(), "the repair stopped as the ship hove to");
    let damage = &sea.fights.of_mut(player).unwrap().0.fight.vessel(PLAYER).unwrap().damage;
    assert!((damage.hull - (damage.max_hull * mended).round()).abs() < 1.0 + 1e-9, "{} {mended}", damage.hull);
    ticks(&mut sea, 120);
    assert!(sea.harbour.repairs.under_way.is_empty() && Repair::takes(sea.berths[&player].kept) > 0.0);
}

#[test]
fn a_won_deck_holds_its_boarders_a_minute_then_sends_them_home_and_scuttles_it() {
    let (mut sea, player) = boarded();
    assert_eq!(sea.hold_left(&sea.decks()[0]), None, "its crew still fights");
    for foe in sea.decks.boarded[0].room.foes.values_mut() {
        foe.fighter.action = combat::Action::Dead { elapsed: 0 };
    }
    sea.decks.boarded[0].room.take_deck();
    sea.tick();
    assert!(sea.on_deck(player));
    assert_eq!(sea.hold_left(&sea.decks()[0]), Some(HOLD_TICKS), "the boarders' minute, as the snapshot tells it");
    ticks(&mut sea, 600);
    assert_eq!(sea.hold_left(&sea.decks()[0]), Some(HOLD_TICKS - 600));
    ticks(&mut sea, HOLD_TICKS as usize - 602);
    assert!(sea.on_deck(player), "its hold is theirs for a minute");
    ticks(&mut sea, 2);
    assert!(!sea.on_deck(player) && sea.decks().is_empty());
    let state = sea.fights.of_mut(player).unwrap().0.fight.vessel(CAPTAIN).unwrap().damage.state;
    assert_eq!(state, State::Sinking);
}

#[test]
fn what_floats_is_gathered_only_by_a_player_whose_character_the_room_holds() {
    let (mut sea, player) = met(60.0, Rank::Minor);
    let vessel = vessel_mut(&mut sea, player, CAPTAIN);
    vessel.damage.hull = 0.0;
    vessel.damage.scuttle();
    ticks(&mut sea, 22 * 60);
    assert_eq!(floating_for(&sea, player).count(), 3, "no character: every piece floats on beside it");
    sea.harbour.characters.insert(player, sailor());
    let pieces: Vec<[f64; 2]> = floating_for(&sea, player).map(|piece| piece.at).collect();
    if let Some(sailing) = sea.berths.get_mut(&player).and_then(|berth| berth.sailing.as_mut()) {
        sailing.ship.x = pieces[0][0];
        sailing.ship.y = pieces[0][1];
    }
    sea.tick();
    assert!(floating_for(&sea, player).count() < 3, "with one, their ship gathers them");
}

#[test]
fn on_a_deck_their_own_ship_takes_no_orders_and_a_late_character_reaches_the_deck() {
    let (mut sea, player) = boarded();
    assert_eq!(sea.orders(player, crate::battle::QUIET), Err(crate::sea::CourseRefused::Fighting));
    let mut real = sailor();
    real.materials.add_aurem(777);
    assert!(sea.restore_character(player, &real.to_json()));
    let on_deck = sea.deck_character(player).unwrap();
    assert_eq!(on_deck.materials.aurem, real.materials.aurem, "the deck fights with the real character");
    // Their gear is sent them from the captain's deck room, which holds that character, once it changes.
    let (room, boarder) = sea.deck_gear_change(player).expect("the boarder's gear, first sent");
    assert_eq!(room.kept_character(boarder).and_then(|text| gear::Character::from_json(&text)), Some(on_deck));
    assert!(sea.deck_gear_change(player).is_none(), "sent once until it changes");
}

#[test]
fn a_beaten_boarder_whose_ship_is_going_down_comes_back_as_a_sunk_ship_does() {
    let (mut sea, player) = boarded();
    let damage = &mut vessel_mut(&mut sea, player, PLAYER).damage;
    damage.apply(Hurt { hull: damage.hull, sail: 0.0, crew: 0.0, fire: false }, 0.0, 0.0);
    let boarder = sea.decks.boarded[0].aboard[&player];
    sea.decks.boarded[0].room.players.get_mut(&boarder).unwrap().fighter.action = combat::Action::Dead { elapsed: 0 };
    sea.tick();
    assert_eq!(sea.kept(player).map(|(kept, _)| kept), Some(crate::harbour::SUNK_KEPT));
}

#[test]
fn a_boarder_comes_over_the_captains_rail_on_the_side_their_own_ship_lies() {
    for (aside, side) in [(-12.0, -1.0), (12.0, 1.0)] {
        let (mut sea, player) = met(20.0, Rank::Minor);
        let clock = sea.fights.of_mut(player).unwrap().0.fight.clock;
        let heading = vessel_mut(&mut sea, player, CAPTAIN).ship.heading;
        let other = vessel_mut(&mut sea, player, CAPTAIN).ship;
        // Its starboard lies a quarter turn clockwise of its heading.
        let own = &mut vessel_mut(&mut sea, player, PLAYER).ship;
        (own.x, own.y) = (other.x + aside * libm::cos(heading), other.y + aside * libm::sin(heading));
        let vessel = vessel_mut(&mut sea, player, CAPTAIN);
        vessel.damage.apply(Hurt { hull: vessel.damage.max_hull * 0.8, sail: 0.0, crew: 0.0, fire: false }, clock, 0.0);
        if let Sailor::Captain(command) = &mut vessel.sailor {
            command.struck_at = Some(clock);
        }
        sea.board(player).unwrap();
        let deck = &sea.decks()[0];
        let body = deck.room.player(deck.aboard[&player]).unwrap().fighter.body;
        assert!(body.x * side > 0.4 && body.y.abs() < 1e-9, "{side}: {body:?}");
    }
}

#[test]
fn a_sea_that_keeps_characters_sails_no_course_before_the_keeper_answers_then_the_ship_lies_where_the_keeper_kept_it() {
    let mut sea = sea();
    sea.keep_characters();
    let player = sea.join();
    assert_eq!(sea.course(player, &[[40_000.0, 40_000.0]], 10), Ok(()), "held, not refused");
    sea.tick();
    assert!(sea.ships().all(|(each, _)| each != player), "not at sea before the keeper answered");
    let mut character = sailor();
    character.ship_at = Some([60_000, 50_000]);
    assert!(sea.restore_character(player, &character.to_json()));
    sea.tick();
    let ship = sea.ships().find(|(each, _)| *each == player).unwrap().1;
    assert_eq!(
        (ship.x, ship.y, ship.pace),
        (60_000.0, 50_000.0, 0),
        "where the room kept it, the page's spawn dropped"
    );
}

#[test]
fn a_page_whose_character_is_not_kept_sails_its_held_course_once_the_keeper_says_so() {
    let mut sea = sea();
    sea.keep_characters();
    let player = sea.join();
    sea.course(player, &[[58_000.0, 50_000.0]], 10).unwrap();
    sea.course(player, &[[58_500.0, 50_000.0]], 10).unwrap();
    sea.tick();
    assert!(sea.ships().all(|(each, _)| each != player));
    sea.none_kept(player);
    let ship = sea.ships().find(|(each, _)| *each == player).unwrap().1;
    assert_eq!(
        (ship.x, ship.y),
        (60_000.0, 50_000.0),
        "the latest course held, put to sea at the roadstead it asks by"
    );
    sea.none_kept(player);
    ticks(&mut sea, 31);
    assert_eq!(sea.course(player, &[[40_000.0, 40_000.0]], 10), Ok(()), "and sails as any ship does after");
    let mut character = sailor();
    character.ship_at = Some([60_000, 50_000]);
    let unkept_by_the_page = sea.join();
    sea.none_kept(unkept_by_the_page);
    assert!(sea.restore_character(unkept_by_the_page, &character.to_json()));
}

#[test]
fn a_stop_asked_before_the_keeper_answers_drops_the_course_held() {
    let mut sea = sea();
    sea.keep_characters();
    let player = sea.join();
    sea.course(player, &[[58_000.0, 50_000.0]], 10).unwrap();
    assert_eq!(sea.course(player, &[], 0), Ok(()), "the stop held as the course was");
    sea.none_kept(player);
    assert!(sea.ships().all(|(each, _)| each != player), "stopped, it never put to sea");
    let faced = sea.join();
    sea.course(faced, &[[58_000.0, 50_000.0]], 10).unwrap();
    assert!(sea.face(faced, 1.0).is_err(), "no ship yet to turn");
    sea.none_kept(faced);
    assert!(sea.ships().all(|(each, _)| each != faced), "a Face's turn, the page's ship at rest, stops it as well");
}

#[test]
fn a_ship_puts_to_sea_only_by_a_port_citys_roadstead_and_a_new_character_lies_at_overlooks() {
    let mut sea = sea();
    sea.harbour.harbours.ports.push(("overlook".into(), [10_000.0, 10_000.0]));
    sea.keep_characters();
    let far_out = sea.join();
    sea.course(far_out, &[[40_000.0, 40_000.0], [41_000.0, 40_000.0]], 10).unwrap();
    sea.none_kept(far_out);
    assert!(sea.ships().all(|(each, _)| each != far_out), "the page's word puts no ship to sea far from a port");
    ticks(&mut sea, 31);
    assert_eq!(sea.course(far_out, &[[40_000.0, 40_000.0]], 10), Err(crate::sea::CourseRefused::BadCourse));
    // A new character, kept with no place yet, puts to sea by Overlook alone: at its roadstead, wherever else the page
    // asked, or put it before the keeper answered.
    let new = sea.join();
    sea.course(new, &[[40_000.0, 40_000.0]], 10).unwrap();
    let by_east = sea.join();
    sea.none_kept(by_east);
    sea.course(by_east, &[[58_000.0, 50_000.0]], 10).unwrap();
    for player in [new, by_east] {
        assert!(sea.restore_character(player, &sailor().to_json()));
        let ship = sea.ships().find(|(each, _)| *each == player).unwrap().1;
        assert_eq!((ship.x, ship.y, ship.pace), (10_000.0, 10_000.0, 0));
        let moored =
            sea.harbour.told.iter().rev().find(|(to, numbers)| *to == player && numbers[0] == crate::harbour::MOORED);
        assert_eq!(moored.map(|(_, numbers)| numbers[2..4].to_vec()), Some(vec![10_000.0; 2]), "told last");
    }
    // Nor does the page's own start off Overlook's harbour, within reach of its roadstead, place it: the roadstead
    // does.
    let off_harbour = sea.join();
    sea.course(off_harbour, &[[11_500.0, 11_000.0], [12_000.0, 12_000.0]], 10).unwrap();
    assert!(sea.restore_character(off_harbour, &sailor().to_json()));
    let ship = sea.ships().find(|(each, _)| *each == off_harbour).unwrap().1;
    assert_eq!((ship.x, ship.y), (10_000.0, 10_000.0));
}

#[test]
fn a_ship_no_character_places_puts_to_sea_at_the_roadstead_of_the_port_it_asks_by_never_the_pages_point() {
    let mut sea = sea();
    let player = sea.join();
    sea.none_kept(player);
    sea.course(player, &[[58_000.0, 50_000.0], [57_000.0, 49_000.0]], 10).unwrap();
    let ship = sea.ships().find(|(each, _)| *each == player).unwrap().1;
    assert_eq!((ship.x, ship.y), (60_000.0, 50_000.0), "the east port's roadstead");
    let moored = told(&sea, player, crate::harbour::MOORED).map(|numbers| numbers[2..4].to_vec());
    assert_eq!(moored, Some(vec![60_000.0, 50_000.0]), "and the page is told");
    let far_out = sea.join();
    assert_eq!(sea.course(far_out, &[[40_000.0, 40_000.0]], 10), Err(crate::sea::CourseRefused::BadCourse));
}

#[test]
fn a_ship_its_owner_sailed_comes_back_where_the_sea_last_had_it_wherever_the_page_puts_it() {
    let mut sea = sea();
    let player = sea.join();
    assert!(sea.own(player, "unkept:a"));
    sea.none_kept(player);
    sea.course(player, &[[58_000.0, 50_000.0], [50_000.0, 45_000.0]], 10).unwrap();
    ticks(&mut sea, 120);
    let left = sea.ships().find(|(each, _)| *each == player).unwrap().1;
    sea.leave(player);
    let back = sea.join();
    assert!(sea.own(back, "unkept:a"));
    sea.none_kept(back);
    sea.course(back, &[[58_000.0, 50_000.0]], 10).unwrap();
    let ship = sea.ships().find(|(each, _)| *each == back).unwrap().1;
    assert_eq!((ship.x, ship.y), (left.x, left.y), "not by the east port, where the page put it");
    let moored = told(&sea, back, crate::harbour::MOORED).map(|numbers| numbers[2..4].to_vec());
    assert_eq!(moored, Some(vec![left.x, left.y]));
    // A page that sends a course before its token puts in by a port of its choosing, but its owner known, the ship is
    // moored where the sea last had it.
    sea.leave(back);
    let early = sea.join();
    sea.none_kept(early);
    sea.course(early, &[[58_000.0, 50_000.0]], 10).unwrap();
    assert!(sea.own(early, "unkept:a"));
    let ship = sea.ships().find(|(each, _)| *each == early).unwrap().1;
    assert_eq!((ship.x, ship.y), (left.x, left.y), "moored back once its owner is known");
    let stranger = sea.join();
    assert!(sea.own(stranger, "unkept:b"));
    sea.none_kept(stranger);
    sea.course(stranger, &[[58_000.0, 50_000.0]], 10).unwrap();
    let ship = sea.ships().find(|(each, _)| *each == stranger).unwrap().1;
    assert_eq!((ship.x, ship.y), (60_000.0, 50_000.0), "another owner's ship is its own");
}

#[test]
fn a_character_given_back_mid_fight_ends_that_fight_and_the_ship_lies_where_the_room_last_kept_it() {
    let (mut sea, player) = met(700.0, Rank::Major); // the page put it to sea at (50 km, 50 km)
    let mut character = sailor();
    character.ship_at = Some([5_000, 6_000]);
    assert!(sea.restore_character(player, &character.to_json()));
    assert!(!sea.fights.fighting(player), "their fight from the page's spawn is over for them");
    let ship = sea.ships().find(|(each, _)| *each == player).unwrap().1;
    assert_eq!((ship.x, ship.y), (5_000.0, 6_000.0));
    sea.tick();
    assert_eq!(kept(&sea, player).ship_at, Some([5_000, 6_000]), "and is kept there, not by the page's spawn");
}

/// Takes the change flagged for a player's character at sea, if one is due, as the room's door does for its gear.
fn change(sea: &mut Sea, player: PlayerId) -> bool {
    sea.take_character_change(player).is_some()
}

#[test]
fn a_character_given_back_or_washed_up_or_hurt_or_repaired_at_sea_is_flagged_changed_once_and_not_too_often() {
    let mut sea = sea();
    let player = sea.join();
    sea.course(player, &[[60_000.0, 50_000.0]], 10).unwrap();
    assert!(!change(&mut sea, player), "no character held, nothing to send");
    assert!(sea.restore_character(player, &sailor().to_json()));
    assert!(change(&mut sea, player), "given back");
    assert!(!change(&mut sea, player), "once");
    sea.keep_hurts(player, [0.5, 1.0, 1.0]);
    assert!(!change(&mut sea, player), "not again within GEAR_EVERY_TICKS");
    ticks(&mut sea, crate::players::GEAR_EVERY_TICKS as usize);
    assert!(change(&mut sea, player), "a fight's hurts, once the wait is over");
    sea.repair(player).unwrap();
    ticks(&mut sea, 60);
    assert!(!change(&mut sea, player), "a repair under way changes it every tick but is not sent every tick");
    ticks(&mut sea, 50 * 60);
    assert!(change(&mut sea, player), "a repair done");
    ticks(&mut sea, 20);
    sea.wash_up(player, [50_000.0, 50_000.0], false);
    assert!(change(&mut sea, player), "washed up");
}

#[test]
fn what_their_ship_gathers_at_sea_flags_their_character_changed() {
    let (mut sea, player) = met(60.0, Rank::Minor);
    let vessel = vessel_mut(&mut sea, player, CAPTAIN);
    vessel.damage.hull = 0.0;
    vessel.damage.scuttle();
    ticks(&mut sea, 22 * 60);
    assert!(sea.restore_character(player, &sailor().to_json()));
    ticks(&mut sea, 20);
    assert!(change(&mut sea, player));
    ticks(&mut sea, 20);
    assert!(!change(&mut sea, player));
    let piece = floating_for(&sea, player).next().unwrap().at;
    if let Some(sailing) = sea.berths.get_mut(&player).and_then(|berth| berth.sailing.as_mut()) {
        (sailing.ship.x, sailing.ship.y) = (piece[0], piece[1]);
    }
    sea.tick();
    assert!(floating_for(&sea, player).count() < 3);
    assert!(change(&mut sea, player), "gathered");
}

#[test]
fn a_disconnect_on_a_captains_deck_saves_the_deck_rooms_character_with_their_hurts_at_the_nearest_port() {
    let (mut sea, player) = boarded();
    vessel_mut(&mut sea, player, PLAYER).damage.hull = 120.0;
    sea.tick();
    let last = kept(&sea, player);
    sea.leave(player);
    assert_eq!(last.ship[0], 5_000);
    assert_eq!(last.ship_at, Some([60_000, 50_000]), "nearest port");
}

#[test]
fn a_sea_of_a_harder_tier_shuts_to_a_character_below_its_level_and_keeps_none() {
    let mut sea = sea();
    sea.set_difficulty(gear::Difficulty::Elite);
    let player = sea.join();
    let low = sailor();
    assert_eq!(sea.shut(&low).map(gear::gate::Shut::reason).as_deref(), Some("Elite seas open at level 10."));
    assert!(!sea.restore_character(player, &low.to_json()), "never given");
    assert!(!sea.harbour.characters.contains_key(&player), "nor held");
    sea.set_difficulty(gear::Difficulty::Normal);
    assert_eq!(sea.shut(&low), None, "the Normal sea is open to anyone");
    assert!(sea.restore_character(player, &low.to_json()));
}

#[test]
fn a_returning_ships_first_course_refused_keeps_where_the_sea_had_it_and_its_heading() {
    let mut sea = sea();
    let player = sea.join();
    assert!(sea.own(player, "unkept:a"));
    sea.none_kept(player);
    sea.course(player, &[[60_000.0, 50_000.0], [50_000.0, 45_000.0]], 10).unwrap();
    ticks(&mut sea, 120);
    let left = sea.ships().find(|(each, _)| *each == player).unwrap().1;
    sea.leave(player);
    let back = sea.join();
    assert!(sea.own(back, "unkept:a"));
    sea.none_kept(back);
    let across = sea.course(back, &[[58_000.0, 50_000.0], [150_000.0, 150_000.0]], 10);
    assert_eq!(across, Err(crate::sea::CourseRefused::CrossesLand));
    assert!(told(&sea, back, crate::harbour::MOORED).is_none(), "nothing told of a course refused");
    ticks(&mut sea, 31);
    sea.course(back, &[[58_000.0, 50_000.0]], 10).unwrap();
    let ship = sea.ships().find(|(each, _)| *each == back).unwrap().1;
    let at = (left.x.round(), left.y.round(), left.heading);
    assert_eq!((ship.x, ship.y, ship.heading), at, "still where it was, to the metre a course starts at, as it faced");
}

#[test]
fn the_sea_shuts_to_a_character_who_keeps_no_ship_and_keeps_none() {
    let mut sea = sea();
    let player = sea.join();
    let shipless = gear::Character::starting();
    assert_eq!(sea.shut(&shipless), Some(gear::gate::Shut::NoShip));
    assert_eq!(sea.shut(&shipless).map(gear::gate::Shut::reason).as_deref(), Some(gear::gate::NO_SHIP));
    assert!(!sea.restore_character(player, &shipless.to_json()), "never given");
    assert!(!sea.harbour.characters.contains_key(&player), "nor held");
    assert!(sea.restore_character(player, &sailor().to_json()), "handed the Sloop, it sails");
}

#[test]
fn a_ship_put_back_as_its_player_rejoins_comes_back_turned_as_it_lay() {
    let mut sea = sea();
    let player = sea.join();
    sea.course_anywhere(player, &[[40_000.0, 40_000.0]], 10).unwrap();
    assert!(sea.restore_character(player, &sailor().to_json()));
    ticks(&mut sea, usize::try_from(crate::sea::COURSE_EVERY_TICKS).unwrap());
    sea.face(player, 2.5).unwrap();
    let character = kept(&sea, player);
    assert_eq!(character.ship_heading, Some(2_500), "in thousandths of a radian");
    let mut back = super::tests::sea();
    let again = back.join();
    assert!(back.restore_character(again, &character.to_json()));
    let ship = back.ships().find(|(each, _)| *each == again).unwrap().1;
    assert_eq!((ship.x, ship.y, ship.heading), (40_000.0, 40_000.0, 2.5));
    assert_eq!(told(&back, again, crate::harbour::MOORED).map(|numbers| numbers[4]), Some(2.5), "the page told so");
}

#[test]
fn the_sea_keeps_a_dive_to_be_judged_where_it_lands_marked_as_come_by_sea() {
    let mut sea = sea();
    let player = sea.join();
    let mut character = sailor();
    let start = gear::dive::Start {
        island: "continent-1",
        week: 2_900,
        route: gear::dive::Route::Public,
        mouth: 0,
        zone: 4,
        depth: 5,
        lamp: None,
        seas: gear::Difficulty::Normal,
    };
    character.begin_dive(&start).expect("begun");
    assert!(sea.restore_character(player, &character.to_json()));
    assert_eq!(kept(&sea, player).passage.map(|dive| dive.sailed), Some(true));
}

#[test]
fn a_kept_heading_turns_the_ship_only_where_it_lies_where_it_was_kept() {
    let mut sea = sea();
    sea.harbour.harbours.ports.push(("overlook".into(), [10_000.0, 10_000.0]));
    let restored = |sea: &mut Sea, at: Option<[i64; 2]>, heading: Option<i64>| {
        let player = sea.join();
        let mut character = sailor();
        (character.ship_at, character.ship_heading) = (at, heading);
        assert!(sea.restore_character(player, &character.to_json()));
        sea.ships().find(|(each, _)| *each == player).unwrap().1
    };
    let kept = restored(&mut sea, Some([40_000, 40_000]), Some(2_500));
    assert_eq!((kept.x, kept.y, kept.heading), (40_000.0, 40_000.0, 2.5));
    let off_frame = restored(&mut sea, Some([-5, -5]), Some(2_500));
    assert_eq!(
        (off_frame.x, off_frame.y, off_frame.heading),
        (10_000.0, 10_000.0, 0.0),
        "at the starting port instead"
    );
    let old_save = restored(&mut sea, Some([40_000, 40_000]), None);
    assert_eq!(old_save.heading, 0.0, "a save from before headings were kept faces as a new ship does");
}

#[test]
fn a_ship_left_mid_fight_is_kept_turned_no_way_at_the_port_it_washes_up_at() {
    let (mut sea, player) = met(700.0, Rank::Major);
    let mut character = sailor();
    character.ship_heading = Some(2_500);
    sea.harbour.characters.insert(player, character);
    let character = kept(&sea, player);
    assert_eq!((character.ship_at, character.ship_heading), (Some([60_000, 50_000]), None));
}

#[test]
fn a_second_tab_of_an_account_already_at_sea_is_refused_and_moves_nothing_of_the_first() {
    let mut sea = sea();
    let first = sea.join();
    assert!(sea.own(first, "unkept:a"));
    let second = sea.join();
    assert!(!sea.own(second, "unkept:a"), "one account is one player at sea");
    assert_eq!(sea.harbour.accounts.get(&first).map(String::as_str), Some("unkept:a"));
    assert!(!sea.harbour.accounts.contains_key(&second));
    sea.leave(first);
    assert!(sea.own(second, "unkept:a"), "once the first has left");
}

/// The Beacon Shore's anchorage, off Overlook and the Saltgrass Downs, the Weirlands', off the Shrine of Tides and
/// Kraken's Grotto, and the Cairn Heights', off another island (`content/world/regions.json`).
const BEACON_SHORE: [f64; 2] = [2_805_282.0, 1_196_621.0];
const WEIRLANDS: [f64; 2] = [2_334_343.0, 1_824_977.0];
const CAIRN_HEIGHTS: [f64; 2] = [942_003.0, 183_118.0];

/// The world's own sea, its waters telling which island a ship lies off, with Overlook's roadstead by the Beacon
/// Shore's anchorage.
fn world_sea() -> Sea {
    let layout = world::layout::parse(include_str!("../../../content/world/layout.json")).unwrap();
    let mut sea = Sea::new(&layout, crate::deck::test_deck(), 7, &[]);
    sea.harbour.harbours.ports = vec![("overlook".into(), [BEACON_SHORE[0] + 1_000.0, BEACON_SHORE[1]])];
    sea
}

fn lying(sea: &Sea, player: PlayerId) -> Option<(f64, f64, f64)> {
    sea.ships().find(|(each, _)| *each == player).map(|(_, ship)| (ship.x, ship.y, ship.heading))
}

#[test]
fn a_kept_character_back_from_a_patrol_zone_of_another_region_finds_their_ship_at_its_anchorage_facing_as_kept() {
    let mut sea = world_sea();
    let mut character = sailor();
    // Kept off the Weirlands, as a ship sailed there and left at its anchorage is.
    character.ship_at = Some([2_334_343, 1_824_977]);
    character.ship_heading = Some(1_500);
    for room in ["node-saltgrass-downs", "node-saltgrass-downs--elite", "node-saltgrass-downs--abyss"] {
        let walked = sea.join();
        sea.came_from(walked, room);
        assert!(sea.restore_character(walked, &character.to_json()));
        assert_eq!(lying(&sea, walked), Some((BEACON_SHORE[0], BEACON_SHORE[1], 1.5)), "{room}");
        let told = told(&sea, walked, crate::harbour::MOORED).map(|numbers| numbers[2..4].to_vec());
        assert_eq!(told, Some(BEACON_SHORE.to_vec()));
        assert_eq!(kept(&sea, walked).ship_at, Some([2_805_282, 1_196_621]), "and kept there");
    }
}

#[test]
fn back_from_anything_but_a_patrol_zones_own_room_or_from_its_own_region_the_ship_stays_where_it_was_kept() {
    let mut sea = world_sea();
    let mut character = sailor();
    // Kept off the Weirlands, away from the Beacon Shore its patrol zone would find it off.
    character.ship_at = Some([2_334_343, 1_824_977]);
    for room in [
        // A Playlist's or the sea's run of the Weirlands' Elite Dungeon, the dungeon itself, a mission, a zone's
        // dungeon and the Breach: none is a patrol zone left; nor the sea, a social space or the Beacon Shore's hub.
        "node-krakens-grotto--sea--run-abcd1234",
        "node-krakens-grotto--elite--playlist-12--run-abcd1234",
        "node-krakens-grotto",
        "node-shrine-tides",
        "node-saltgrass-downs--dungeon-0",
        "node-underbough--breach-normal--run-abcd1234",
        "sea",
        "node-overlook-social",
        "node-underbough",
    ] {
        let player = sea.join();
        sea.came_from(player, room);
        assert!(sea.restore_character(player, &character.to_json()));
        assert_eq!(lying(&sea, player).map(|(x, y, _)| (x, y)), Some((WEIRLANDS[0], WEIRLANDS[1])), "{room}");
    }
    // Kept off the Beacon Shore, back from its own zone.
    character.ship_at = Some([2_805_282, 1_196_621]);
    let player = sea.join();
    sea.came_from(player, "node-saltgrass-downs");
    assert!(sea.restore_character(player, &character.to_json()));
    assert_eq!(lying(&sea, player).map(|(x, y, _)| (x, y)), Some((BEACON_SHORE[0], BEACON_SHORE[1])));
}

#[test]
fn a_ship_kept_off_another_island_stays_there_whatever_zone_its_player_left() {
    let mut sea = world_sea();
    let mut character = sailor();
    character.ship_at = Some([942_003, 183_118]);
    let player = sea.join();
    sea.came_from(player, "node-saltgrass-downs");
    assert!(sea.restore_character(player, &character.to_json()));
    assert_eq!(lying(&sea, player).map(|(x, y, _)| (x, y)), Some((CAIRN_HEIGHTS[0], CAIRN_HEIGHTS[1])));
}

#[test]
fn the_room_left_is_used_once_and_a_new_character_from_its_starting_ports_region_stays_at_the_roadstead() {
    let mut sea = world_sea();
    let mut character = sailor();
    character.ship_at = Some([2_334_343, 1_824_977]);
    let player = sea.join();
    sea.came_from(player, "node-saltgrass-downs");
    assert!(sea.restore_character(player, &character.to_json()));
    assert_eq!(lying(&sea, player).map(|(x, y, _)| (x, y)), Some((BEACON_SHORE[0], BEACON_SHORE[1])), "moved once");
    assert!(sea.restore_character(player, &character.to_json()), "given again, as a second claim does");
    assert_eq!(lying(&sea, player).map(|(x, y, _)| (x, y)), Some((WEIRLANDS[0], WEIRLANDS[1])));
    // Refused, the room left is used up all the same.
    sea.came_from(player, "node-saltgrass-downs");
    assert!(!sea.restore_character(player, "not a character"));
    assert!(sea.restore_character(player, &character.to_json()));
    assert_eq!(lying(&sea, player).map(|(x, y, _)| (x, y)), Some((WEIRLANDS[0], WEIRLANDS[1])));
    // A new character, with nowhere kept, back from the Saltgrass Downs: Overlook's roadstead, on the Beacon Shore.
    let new = sea.join();
    sea.came_from(new, "node-saltgrass-downs");
    assert!(sea.restore_character(new, &sailor().to_json()));
    assert_eq!(lying(&sea, new).map(|(x, y, _)| (x, y)), Some((BEACON_SHORE[0] + 1_000.0, BEACON_SHORE[1])));
}

#[test]
fn an_unkept_ship_puts_in_at_a_regions_anchorage_only_as_one_left_off_another_region_of_that_island() {
    let mut sea = world_sea();
    let by = |at: [f64; 2]| world::geometry::Point::new(at[0] as i64 + 500, at[1] as i64);
    let whole = |at: [f64; 2]| world::geometry::Point::new(at[0] as i64, at[1] as i64);
    // With no ship on record, only by a port city: never at an anchorage.
    let first = sea.join();
    assert_eq!(sea.puts_in(first, by(WEIRLANDS)), None, "far from every port city");
    // Left off the Beacon Shore and asked by the Weirlands' anchorage: there.
    for (owner, left) in [("account-1", BEACON_SHORE), ("account-2", CAIRN_HEIGHTS)] {
        sea.harbour.left.insert(owner.into(), [left[0], left[1], 1.0, 0.0]);
    }
    let walked = sea.join();
    assert!(sea.own(walked, "account-1"));
    assert_eq!(sea.puts_in(walked, by(WEIRLANDS)), Some(whole(WEIRLANDS)));
    assert_eq!(sea.puts_in(walked, by(BEACON_SHORE)), Some(whole(BEACON_SHORE)), "its own region's: as left");
    // Left off another island: where it was left.
    let elsewhere = sea.join();
    assert!(sea.own(elsewhere, "account-2"));
    assert_eq!(sea.puts_in(elsewhere, by(WEIRLANDS)), Some(whole(CAIRN_HEIGHTS)));
}

#[test]
fn a_dive_kept_by_the_sea_comes_off_a_captains_deck_with_its_boarder() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    let start = gear::dive::Start {
        island: "continent-1",
        week: 2_900,
        route: gear::dive::Route::Public,
        mouth: 0,
        zone: 0,
        depth: 1,
        lamp: None,
        seas: gear::Difficulty::Normal,
    };
    let mut character = sailor();
    character.story.prologue = true;
    character.begin_dive(&start).unwrap();
    sea.harbour.characters.insert(player, character);
    let clock = sea.fights.of_mut(player).unwrap().0.fight.clock;
    let vessel = vessel_mut(&mut sea, player, CAPTAIN);
    vessel.damage.apply(Hurt { hull: vessel.damage.max_hull * 0.8, sail: 0.0, crew: 0.0, fire: false }, clock, 0.0);
    if let Sailor::Captain(command) = &mut vessel.sailor {
        command.struck_at = Some(clock);
    }
    sea.board(player).unwrap();
    for foe in sea.decks.boarded[0].room.foes.values_mut() {
        foe.fighter.action = combat::Action::Dead { elapsed: 0 };
    }
    ticks(&mut sea, HOLD_TICKS as usize + 2);
    assert!(!sea.on_deck(player), "sent home off the deck");
    assert!(kept(&sea, player).passage.is_some_and(|dive| dive.zone == 0), "the dive kept");
}
