use super::*;
use crate::hostiles::Hostile;
use crate::sea::Ship;
use gear::Character;
use naval::ranks::{Commission, GREY_TITHE, Rank};

/// Two square continents 100 km a side: Overlook's (the first, its waters home) to the west and the fourth, the Grey
/// Tithe's, to the east, its waters reaching west to the middle between them.
fn sea() -> Sea {
    let text = r#"{ "continents": [
        { "id": "continent-1", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] },
        { "id": "continent-4", "outline": [[500000, 100000], [600000, 100000], [600000, 200000], [500000, 200000]] }
    ], "isles": [] }"#;
    Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[])
}

/// Out in the Tithe's waters, and a point of Overlook's home waters.
const OUT: [f64; 2] = [420_000.0, 150_000.0];
const HOME: [f64; 2] = [205_000.0, 150_000.0];

/// A character carrying 1234 Aurem, 47 Timber, 58 of the third fish and an item.
fn laden() -> Character {
    let mut character = Character::starting();
    assert!(character.give_first_ship());
    character.materials.aurem = 1_234;
    character.materials.ship.timber = 47;
    character.catches.counts = vec![0, 0, 58];
    let item =
        gear::item::Item::new(9, gear::kinds::Kind::Crossbow, gear::rarity::Rarity::Rare, 3, gear::kinds::Slot::Ranged);
    character.items.insert(9, (item, gear::character::At::Carried));
    character
}

/// A moment of full daylight out at sea, Unix seconds: a ship sights the player from its whole sight.
fn by_day() -> f64 {
    (0..72)
        .map(|step| 1_790_000_000.0 + f64::from(step) * 100.0)
        .find(|&unix_s| crate::sighting::daylight_at(OUT[1], unix_s) >= 1.0)
        .expect("a day")
}

/// A sea by day with a laden player of account "a" at rest out at sea, and a bold ship of `rank` `out` metres north
/// of them.
fn hunted(rank: Rank, out: f64) -> (Sea, PlayerId) {
    let mut sea = sea();
    sea.set_world_start(by_day());
    let player = sea.join();
    assert!(sea.own(player, "a"));
    sea.harbour.characters.insert(player, laden());
    sea.course(player, &[OUT], 10).unwrap();
    let commission = Commission { faction: GREY_TITHE, rank };
    sea.hostiles.sailing.push(levying(PLACED, 7, commission, [OUT[0], OUT[1] - out], std::f64::consts::PI, true));
    (sea, player)
}

/// A ship the sea's rolls would send, levying the tenth, stood by hand.
fn levying(id: u32, seed: u32, commission: Commission, at: [f64; 2], heading: f64, bold: bool) -> Hostile {
    Hostile { levies: true, ..Hostile::standing(id, seed, commission, at, heading, bold) }
}

fn ship(sea: &Sea, player: PlayerId) -> Ship {
    sea.ships().find(|(each, _)| *each == player).map(|(_, ship)| ship).unwrap()
}

fn told(sea: &Sea, player: PlayerId, code: f64) -> Option<Vec<f64>> {
    sea.harbour
        .told
        .iter()
        .find(|(to, numbers)| *to == player && numbers[0] == code)
        .map(|(_, numbers)| numbers.clone())
}

/// The numbers of the ships the tests place, past any the sea's rolls give.
const PLACED: u32 = 1_000;

/// A tick with no ship but those the test placed: the rolls' ships are taken off the sea.
fn tick(sea: &mut Sea) {
    sea.tick();
    sea.hostiles.sailing.retain(|hostile| hostile.id >= PLACED);
}

fn ticks(sea: &mut Sea, count: usize) {
    for _ in 0..count {
        tick(sea);
    }
}

/// Ticks until `done`, at most `most`: whether it came.
fn until(sea: &mut Sea, most: usize, done: impl Fn(&Sea) -> bool) -> bool {
    (0..most).any(|_| {
        tick(sea);
        done(sea)
    })
}

#[test]
fn a_major_tithe_ship_coming_for_a_player_heaves_to_at_hailing_range_and_names_its_tenth() {
    let (mut sea, player) = hunted(Rank::Major, 1_300.0);
    assert!(until(&mut sea, 60 * 60, |sea| sea.hailed(player)), "it hails");
    let hostile = sea.hostiles()[0];
    let at = ship(&sea, player);
    assert!((libm::hypot(hostile.x - at.x, hostile.y - at.y) - HAIL_M).abs() < 1e-6, "at hailing range");
    assert_eq!((at.pace, at.rate), (0, 0), "the player's ship hove to");
    assert!(at.heading.abs() < 1e-9 || (at.heading - TAU).abs() < 1e-9, "facing it, to the north: {}", at.heading);
    assert_eq!(told(&sea, player, HAILED), Some(vec![HAILED, sea.clock() as f64, f64::from(PLACED)]));
    let seen = sea.hail_seen(player).unwrap();
    assert_eq!((seen.ship, seen.takes.clone()), (PLACED, vec![(0, 0, 123), (6, 0, 4), (7, 2, 5)]));
    assert!((seen.left_s - 30.0).abs() < 0.02, "{}", seen.left_s);
    tick(&mut sea);
    let still = sea.hostiles()[0];
    assert_eq!((still.x, still.y), (hostile.x, hostile.y), "hove to, it lies still");
    assert!(!sea.fights.fighting(player));
}

#[test]
fn an_elite_meets_the_player_as_any_hostile_does() {
    let (mut sea, player) = hunted(Rank::Elite, 2_000.0);
    assert!(until(&mut sea, 60 * 600, |sea| sea.fights.fighting(player)));
    assert!(told(&sea, player, HAILED).is_none());
}

#[test]
fn a_ship_bound_for_overlook_gets_no_mercy() {
    let (mut sea, player) = hunted(Rank::Minor, 2_000.0);
    // The voyage ends in Overlook's home waters: never hailed, met as before.
    sea.berths.get_mut(&player).unwrap().sailing.as_mut().unwrap().course.push_back(HOME);
    sea.berths.get_mut(&player).unwrap().sailing.as_mut().unwrap().ship.pace = 0;
    assert!(sea.chart.home(HOME) && !sea.chart.home(OUT));
    assert!(until(&mut sea, 60 * 600, |sea| sea.fights.fighting(player)));
    assert!(told(&sea, player, HAILED).is_none());
}

#[test]
fn paying_takes_a_tenth_of_each_count_and_no_item_and_the_ship_sails_off() {
    let (mut sea, player) = hunted(Rank::Major, 1_300.0);
    assert!(until(&mut sea, 60 * 60, |sea| sea.hailed(player)));
    assert_eq!(sea.pay_tenth(player), Ok(()));
    let character = &sea.harbour.characters[&player];
    assert_eq!((character.materials.aurem, character.materials.ship.timber), (1_111, 43));
    assert_eq!(character.catches.counts, vec![0, 0, 53]);
    assert!(character.items.contains_key(&9), "items are never taken");
    assert!(sea.harbour.changed.contains(&player), "saved and sent");
    let paid = told(&sea, player, PAID).unwrap();
    assert_eq!(paid[2..], [0.0, 0.0, 123.0, 6.0, 0.0, 4.0, 7.0, 2.0, 5.0]);
    assert_eq!(sea.pay_tenth(player), Err(NotHailed), "paid once");
    let start = sea.hostiles()[0];
    ticks(&mut sea, 600);
    let gone = sea.hostiles().first().copied();
    let at = ship(&sea, player);
    let away = |hostile: Hostile| libm::hypot(hostile.x - at.x, hostile.y - at.y);
    assert!(gone.is_none_or(|hostile| away(hostile) > away(start)), "it sails off");
    assert!(!sea.fights.fighting(player) && !sea.hailed(player));
}

#[test]
fn no_tithe_ship_hails_or_meets_a_player_for_ten_minutes_after_they_paid_and_after_a_rejoin_neither() {
    let (mut sea, player) = hunted(Rank::Minor, 1_300.0);
    assert!(until(&mut sea, 60 * 60, |sea| sea.hailed(player)));
    sea.pay_tenth(player).unwrap();
    // They leave and come back under a new number: their account paid.
    sea.leave(player);
    let back = sea.join();
    assert!(sea.own(back, "a"));
    sea.harbour.characters.insert(back, laden());
    sea.course(back, &[OUT], 10).unwrap();
    let commission = Commission { faction: GREY_TITHE, rank: Rank::Major };
    sea.hostiles.sailing.push(levying(PLACED + 1, 9, commission, [OUT[0], OUT[1] + 900.0], 0.0, true));
    assert!(!until(&mut sea, 60 * 60, |sea| sea.hailed(back) || sea.fights.fighting(back)), "let be");
    let ten_minutes = PAID_TICKS as usize - 60 * 60;
    ticks(&mut sea, ten_minutes);
    sea.hostiles.sailing.retain(|hostile| hostile.id == 0);
    sea.hostiles.sailing.push(levying(PLACED + 2, 11, commission, [OUT[0], OUT[1] - 2_000.0], 0.0, true));
    assert!(until(&mut sea, 60 * 600, |sea| sea.hailed(back)), "hailed again once ten minutes have passed");
}

#[test]
fn refusing_begins_the_fight_at_once() {
    let (mut sea, player) = hunted(Rank::Major, 1_300.0);
    assert!(until(&mut sea, 60 * 60, |sea| sea.hailed(player)));
    assert_eq!(sea.refuse_tenth(player), Ok(()));
    tick(&mut sea);
    assert!(sea.fights.fighting(player) && !sea.hailed(player));
    assert_eq!(sea.harbour.characters[&player].materials.aurem, 1_234, "nothing taken");
}

#[test]
fn a_hail_left_unanswered_thirty_seconds_begins_the_fight() {
    let (mut sea, player) = hunted(Rank::Minor, 1_300.0);
    assert!(until(&mut sea, 60 * 60, |sea| sea.hailed(player)));
    ticks(&mut sea, ANSWER_TICKS as usize - 1);
    assert!(sea.hailed(player) && !sea.fights.fighting(player), "29.98 s on, still hailed");
    tick(&mut sea);
    assert!(sea.fights.fighting(player));
}

#[test]
fn running_ends_the_hail_and_a_chase_that_closes_meets_the_player() {
    let (mut sea, player) = hunted(Rank::Major, 1_300.0);
    assert!(until(&mut sea, 60 * 60, |sea| sea.hailed(player)));
    ticks(&mut sea, RUN_GRACE_TICKS as usize);
    // Running toward it, slowly: it closes and meets them, never hailing them again.
    sea.course(player, &[[OUT[0], OUT[1] - 5_000.0]], 5).unwrap();
    assert!(!sea.hailed(player));
    assert_eq!(told(&sea, player, CHASED), Some(vec![CHASED, sea.clock() as f64, f64::from(PLACED)]));
    assert!(until(&mut sea, 60 * 60, |sea| sea.fights.fighting(player) || sea.hailed(player)));
    assert!(sea.fights.fighting(player), "the chase meets them");
    let hails = sea.harbour.told.iter().filter(|(to, numbers)| *to == player && numbers[0] == HAILED).count();
    assert_eq!(hails, 1, "hailed once");
}

#[test]
fn a_course_the_page_sent_before_it_knew_of_the_hail_is_held_back_not_taken_for_running() {
    let (mut sea, player) = hunted(Rank::Major, 1_300.0);
    assert!(until(&mut sea, 60 * 60, |sea| sea.hailed(player)));
    ticks(&mut sea, crate::sea::COURSE_EVERY_TICKS as usize);
    assert_eq!(sea.course(player, &[[OUT[0], OUT[1] + 5_000.0]], 10), Err(crate::sea::CourseRefused::Hailed));
    assert!(sea.hailed(player) && told(&sea, player, CHASED).is_none());
    assert_eq!(sea.course(player, &[], 10), Ok(()), "the page's stop is taken");
    ticks(&mut sea, RUN_GRACE_TICKS as usize);
    sea.course(player, &[[OUT[0], OUT[1] + 5_000.0]], 10).unwrap();
    assert!(!sea.hailed(player), "a course set after is running");
}

#[test]
fn running_past_its_sight_the_ship_gives_up_and_says_so() {
    let (mut sea, player) = hunted(Rank::Minor, 1_300.0);
    assert!(until(&mut sea, 60 * 60, |sea| sea.hailed(player)));
    ticks(&mut sea, RUN_GRACE_TICKS as usize);
    sea.course(player, &[[OUT[0], OUT[1] + 200_000.0]], 100).unwrap();
    assert!(until(&mut sea, 60 * 600, |sea| told(sea, player, GAVE_UP).is_some()), "it gives up");
    assert!(!sea.fights.fighting(player));
    let hostile = sea.hostiles().first().copied();
    assert!(hostile.is_none_or(|hostile| sea.hostiles.held.get(&hostile.id) == Some(&Hold::SailingOff)));
}

#[test]
fn by_night_a_tithe_ship_that_meets_a_player_hails_them_from_hailing_range_instead() {
    let (mut sea, player) = hunted(Rank::Minor, 800.0);
    let night = (0..72)
        .map(|step| 1_790_000_000.0 + f64::from(step) * 100.0)
        .find(|&unix_s| crate::sighting::daylight_at(OUT[1], unix_s) <= 0.0)
        .expect("a night");
    sea.set_world_start(night);
    assert!(until(&mut sea, 60 * 120, |sea| sea.hailed(player) || sea.fights.fighting(player)));
    assert!(sea.hailed(player), "hailed, never met");
    let (hostile, at) = (sea.hostiles()[0], ship(&sea, player));
    assert!((libm::hypot(hostile.x - at.x, hostile.y - at.y) - HAIL_M).abs() < 1e-6);
}
