//! The sea strike: where it stands by the day, its fleet of four, its escorts first and its call at half hull, and its
//! chest once a day for each who fought it.

use super::*;
use crate::sea::musters::Stand;
use crate::sea::{COURSE_EVERY_TICKS, Sea, Ship};

/// 09:00 UTC as day 20 000 begins, a day the strike stands in the Sunscorch Coves (an even day).
const EVEN_DAY_MINUTE: u64 = 19_999 * 1_440 + 9 * 60;

/// The Sunscorch Coves' island, a square 100 km a side, and the sea round it its water, at `minute`.
fn sea_at(minute: u64) -> Sea {
    let text = r#"{ "continents": [{ "id": "continent-4", "outline": [[300000, 300000], [400000, 300000], [400000, 400000], [300000, 400000]] }], "isles": [] }"#;
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[]);
    sea.minute = minute;
    sea
}

/// A character with their first ship.
fn sailor() -> gear::Character {
    let mut character = gear::Character::starting();
    assert!(character.give_first_ship());
    character
}

fn ticks(sea: &mut Sea, count: usize) {
    for _ in 0..count {
        sea.tick();
    }
}

/// A player whose ship lies at rest `off` metres north of `at`.
fn player_by(sea: &mut Sea, at: [f64; 2], off: f64) -> PlayerId {
    let player = sea.join();
    sea.harbour.characters.insert(player, sailor());
    sea.course(player, &[[at[0], at[1] - off]], 10).unwrap();
    player
}

fn ship_of(sea: &Sea, player: PlayerId) -> Ship {
    sea.ships().find(|(each, _)| *each == player).map(|(_, ship)| ship).unwrap()
}

/// The strike's fight's hostile ships' places in the strike's list, in the fight's order.
fn in_fight(sea: &Sea) -> Vec<usize> {
    let Some(index) = sea.strike_fight() else { return Vec::new() };
    let ids: Vec<u32> = sea.fights.list[index].hostiles.values().map(|hostile| hostile.id).collect();
    ids.iter().filter_map(|id| sea.strike.ships.iter().position(|ship| ship.hostile.id == *id)).collect()
}

/// Sinks the strike's ship at `nth` in its fight.
fn sink(sea: &mut Sea, nth: usize) {
    let id = sea.strike.ships[nth].hostile.id;
    let index = sea.fight_of(id).expect("in the fight");
    let fought = &mut sea.fights.list[index];
    let number = *fought.hostiles.iter().find(|(_, hostile)| hostile.id == id).unwrap().0;
    let vessel = fought.fight.ships.get_mut(&number).unwrap();
    vessel.damage.hull = 0.0;
    vessel.damage.scuttle();
}

#[test]
fn the_strike_stands_by_the_day_in_the_tithes_waters_clear_of_the_coast_and_moves_as_the_day_turns() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let today = sea.strike_seen().expect("the coves hold it on an even day");
    assert_eq!(today.state, 1);
    assert!(sea.chart.clearance(today.at) >= CLEAR_OF_COAST_M);
    assert_eq!(sea.strike.ships.len(), 3, "the flagship and two escorts");
    let ranks: Vec<Rank> = sea.strike.ships.iter().map(|ship| ship.hostile.commission.rank).collect();
    assert_eq!(ranks, [Rank::Boss, Rank::Miniboss, Rank::Elite], "a Frigate, a Brig and a Schooner");
    // An hour on, the same place; a whole day on (an even day again), another.
    sea.minute += 60;
    sea.tick();
    assert_eq!(sea.strike_seen().map(|seen| seen.at), Some(today.at));
    sea.minute = EVEN_DAY_MINUTE + 2 * 1_440;
    sea.tick();
    let later = sea.strike_seen().expect("an even day");
    assert_ne!(later.at, today.at, "it moves as the day turns");
    // The odd day's water is the Rimeholt Deep, which this sea does not hold.
    sea.minute = EVEN_DAY_MINUTE + 1_440;
    sea.tick();
    assert_eq!(sea.strike_seen(), None);
    assert_eq!(strike_water(20_000), "continent-4");
    assert_eq!(strike_water(20_001), "continent-9");
    // Two seas built alike agree on the place: it is the day's, never the room's.
    let mut other = sea_at(EVEN_DAY_MINUTE);
    other.tick();
    assert_eq!(other.strike_seen().map(|seen| seen.at), Some(today.at));
}

#[test]
fn the_tithe_waters_are_the_worlds_grey_tithe_waters() {
    let tithe: Vec<&str> = world::waters::WATERS
        .iter()
        .filter(|(_, holder, _)| *holder == Holder::GreyTithe)
        .map(|(id, ..)| *id)
        .collect();
    assert_eq!(tithe, TITHE_WATERS);
}

#[test]
fn an_escort_met_begins_the_fight_the_flagship_holding_off_until_both_are_beaten() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let player = player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.tick();
    assert!(sea.fights.fighting(player), "within reach of the Brig");
    let mut fought = in_fight(&sea);
    fought.sort_unstable();
    assert_eq!(fought, [1, 2], "both escorts, never the flagship");
    let told = sea.take_told();
    assert!(told.iter().any(|(to, numbers)| *to == player && numbers[..1] == [STRIKE_TOLD] && numbers[2] == BEGUN));
    sink(&mut sea, 1);
    ticks(&mut sea, 60);
    assert!(!in_fight(&sea).contains(&FLAGSHIP), "one escort still fights");
    sink(&mut sea, 2);
    let mut came = false;
    for _ in 0..30 * 60 {
        sea.tick();
        came |= sea.take_told().iter().any(|(_, numbers)| numbers[0] == STRIKE_TOLD && numbers[2] == FLAGSHIP_IN);
        if came {
            break;
        }
    }
    assert!(came, "told as the flagship comes in");
    assert!(in_fight(&sea).contains(&FLAGSHIP));
    let flagship = sea.strike.ships[FLAGSHIP].hostile;
    let own = ship_of(&sea, player);
    assert!(libm::hypot(flagship.x - own.x, flagship.y - own.y) <= 700.0, "it comes in within its guns' reach");
}

#[test]
fn at_half_its_hull_the_flagship_calls_a_brig_and_a_schooner_once() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let player = player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.tick();
    sink(&mut sea, 1);
    sink(&mut sea, 2);
    ticks(&mut sea, 2);
    assert!(in_fight(&sea).contains(&FLAGSHIP));
    let id = sea.strike.ships[FLAGSHIP].hostile.id;
    let index = sea.fight_of(id).unwrap();
    let number = *sea.fights.list[index].hostiles.iter().find(|(_, hostile)| hostile.id == id).unwrap().0;
    let vessel = sea.fights.list[index].fight.ships.get_mut(&number).unwrap();
    vessel.damage.hull = vessel.damage.max_hull * 0.49;
    sea.tick();
    let told = sea.take_told();
    assert!(told.iter().any(|(to, numbers)| *to == player && numbers[0] == STRIKE_TOLD && numbers[2] == CALLED));
    let called: Vec<Rank> = sea.strike.ships[3..].iter().map(|ship| ship.hostile.commission.rank).collect();
    assert_eq!(called, [Rank::Miniboss, Rank::Elite]);
    assert_eq!(in_fight(&sea).len(), 5, "the escorts going down, the flagship and the two called");
    ticks(&mut sea, 10);
    assert_eq!(sea.strike.ships.len(), 5, "called once");
}

#[test]
fn four_ships_fight_it_and_a_fifth_is_told_the_fight_is_full() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let first = player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.tick();
    let index = sea.strike_fight().unwrap();
    let three: Vec<PlayerId> =
        (0..3).map(|nth| player_by(&mut sea, [escort.x, escort.y], 450.0 + 20.0 * f64::from(nth))).collect();
    ticks(&mut sea, 2);
    assert!(three.iter().all(|player| sea.fights.fighting(*player)), "three more join: four ships");
    assert_eq!(sea.fights.list[index].crews.len(), 4);
    sea.take_told();
    let fifth = player_by(&mut sea, [escort.x, escort.y], 480.0);
    ticks(&mut sea, COURSE_EVERY_TICKS as usize);
    assert!(!sea.fights.fighting(fifth), "a fifth is not let in");
    let told: Vec<_> =
        sea.take_told().into_iter().filter(|(to, numbers)| *to == fifth && numbers[0] == STRIKE_TOLD).collect();
    assert_eq!(told.len(), 1, "told once while near: {told:?}");
    assert_eq!(told[0].1[2], FULL);
    assert!(sea.fights.fighting(first));
}

#[test]
fn two_coming_on_together_where_one_would_fit_neither_joins() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.tick();
    let two: Vec<PlayerId> =
        (0..2).map(|nth| player_by(&mut sea, [escort.x, escort.y], 460.0 + 20.0 * f64::from(nth))).collect();
    ticks(&mut sea, 2);
    assert!(two.iter().all(|player| sea.fights.fighting(*player)), "three ships");
    let pair: Vec<PlayerId> =
        (0..2).map(|nth| player_by(&mut sea, [escort.x, escort.y], 440.0 + 10.0 * f64::from(nth))).collect();
    ticks(&mut sea, 2);
    assert!(pair.iter().all(|player| !sea.fights.fighting(*player)), "together or not at all");
}

#[test]
fn the_flagship_sunk_lays_its_chest_for_each_who_fought_it_once_a_day() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let player = player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.tick();
    sink(&mut sea, 1);
    sink(&mut sea, 2);
    ticks(&mut sea, 2);
    sink(&mut sea, FLAGSHIP);
    let mut chests = Vec::new();
    for _ in 0..30 * 60 {
        sea.tick();
        chests.extend(
            sea.harbour
                .flotsam
                .pieces
                .iter()
                .filter(|piece| matches!(piece.chest, Some(SeaChest::Strike { .. })))
                .map(|piece| piece.id),
        );
        if sea.strike.won {
            break;
        }
    }
    assert!(sea.strike.won, "won once the flagship sank");
    assert_eq!(sea.strike_seen().map(|seen| seen.state), Some(3));
    let chest = *sea
        .harbour
        .flotsam
        .pieces
        .iter()
        .find(|piece| matches!(piece.chest, Some(SeaChest::Strike { .. })))
        .expect("its chest");
    assert_eq!(chest.player, player);
    // Its ship brought onto it gathers it: paid, and told what it held.
    let ship = &mut sea.berths.get_mut(&player).unwrap().sailing.as_mut().unwrap().ship;
    [ship.x, ship.y] = chest.at;
    let mut told = Vec::new();
    for _ in 0..30 * 60 {
        sea.tick();
        told.extend(
            sea.take_told()
                .into_iter()
                .filter(|(to, numbers)| *to == player && numbers[0] == crate::flotsam::chests::STRIKE_CHEST),
        );
        if !told.is_empty() {
            break;
        }
    }
    let numbers = &told.first().expect("the chest told").1;
    assert_eq!(numbers[5], 2.0, "the week's first: two modules");
    assert_eq!((numbers[7], numbers[8]), (1.0, 1.0), "the stern lantern, the week's first");
    let character = &sea.harbour.characters[&player];
    assert!(character.activity.today.sea_strike);
    // A second flagship sunk the same day lays nothing for them: paid today.
    let down = Sank { players: vec![player], ..dummy_sank(&sea) };
    let before = sea.harbour.flotsam.pieces.len();
    sea.lay_strike_chests(&down);
    assert_eq!(sea.harbour.flotsam.pieces.len(), before);
}

fn dummy_sank(sea: &Sea) -> Sank {
    Sank {
        hostile: sea.strike.ships[FLAGSHIP].hostile,
        at: [0.0, 0.0],
        players: Vec::new(),
        wind: [0.0, 0.0],
        struck: false,
    }
}

#[test]
fn with_the_days_tithe_water_locked_the_strike_stands_in_the_tithes_sea_off_overlook() {
    let text = r#"{ "continents": [{ "id": "continent-1", "outline": [[100000, 100000], [150000, 100000], [150000, 150000], [100000, 150000]] }, { "id": "continent-4", "outline": [[400000, 300000], [500000, 300000], [500000, 400000], [400000, 400000]] }], "isles": [] }"#;
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[]);
    sea.minute = EVEN_DAY_MINUTE;
    sea.tick();
    let open = sea.strike_seen().expect("the coves open: there");
    assert_eq!(sea.chart.water_id(open.at), Some("continent-4"));
    let mut locked = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[]);
    locked.lock_unnamed(|id| id == HOME_WATER);
    locked.minute = EVEN_DAY_MINUTE;
    locked.tick();
    let off_home = locked.strike_seen().expect("off Overlook instead");
    assert_eq!(locked.chart.water_id(off_home.at), Some(HOME_WATER));
    assert!(!locked.chart.home(off_home.at) && !locked.chart.locked(off_home.at));
    assert_eq!(strike_water_in(20_000, |id| id == HOME_WATER), HOME_WATER);
    assert_eq!(strike_water_in(20_000, |_| true), "continent-4");
}

#[test]
fn a_flagship_left_afloat_by_a_fleet_that_sailed_off_keeps_its_hull_and_those_it_called_come_back_with_it() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let first = player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.tick();
    sink(&mut sea, 1);
    sink(&mut sea, 2);
    ticks(&mut sea, 2);
    let id = sea.strike.ships[FLAGSHIP].hostile.id;
    let index = sea.fight_of(id).unwrap();
    let number = *sea.fights.list[index].hostiles.iter().find(|(_, hostile)| hostile.id == id).unwrap().0;
    let vessel = sea.fights.list[index].fight.ships.get_mut(&number).unwrap();
    vessel.damage.hull = vessel.damage.max_hull * 0.45;
    sea.tick();
    assert!(sea.strike.called);
    // The fleet sails off: the fight ends, the flagship and the two it called stand at sea where it left them.
    sea.leave(first);
    ticks(&mut sea, 30 * 60);
    assert!(sea.strike.ships.iter().filter(|ship| ship.fights_on()).all(|ship| ship.stand == Stand::AtSea));
    let flagship = sea.strike.ships[FLAGSHIP];
    assert!((flagship.hull - 0.45).abs() < 0.05, "its hull kept: {}", flagship.hull);
    let second = player_by(&mut sea, [flagship.hostile.x, flagship.hostile.y], 500.0);
    sea.tick();
    assert!(sea.fights.fighting(second));
    let index = sea.fight_of(id).expect("the flagship fought again");
    let number = *sea.fights.list[index].hostiles.iter().find(|(_, hostile)| hostile.id == id).unwrap().0;
    let damage = &sea.fights.list[index].fight.ships[&number].damage;
    assert!((damage.hull / damage.max_hull - 0.45).abs() < 0.05, "met again as it was left");
    let fought: Vec<u32> = sea.fights.list[index].hostiles.values().map(|hostile| hostile.id).collect();
    assert!(sea.strike.ships[3..].iter().all(|called| fought.contains(&called.hostile.id)), "those it called with it");
}

#[test]
fn the_strikes_chest_opened_after_the_day_turns_pays_for_the_day_it_was_won() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let player = player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.tick();
    sink(&mut sea, 1);
    sink(&mut sea, 2);
    ticks(&mut sea, 2);
    sink(&mut sea, FLAGSHIP);
    while !sea.strike.won {
        sea.tick();
    }
    let chest = *sea.harbour.flotsam.pieces.iter().find(|piece| piece.chest.is_some()).expect("its chest");
    let won_on = gear::clock::day_of(sea.minute);
    sea.minute += 1_440;
    let ship = &mut sea.berths.get_mut(&player).unwrap().sailing.as_mut().unwrap().ship;
    [ship.x, ship.y] = chest.at;
    ticks(&mut sea, 3);
    let character = &sea.harbour.characters[&player];
    assert_eq!(character.activity.today.day, won_on, "paid for the day it was won, the new day's still open");
    assert!(character.activity.today.sea_strike);
}

#[test]
fn players_near_another_fight_begun_first_join_it_and_never_count_against_the_strikes_four() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    // A rolled Tithe ship meets a player 1.3 km east of the Brig first: their fight comes before the strike's.
    let east = [escort.x + 1_300.0, escort.y];
    let other = player_by(&mut sea, [east[0], east[1]], 60.0);
    let bold = Hostile::standing(7, 7, Commission { faction: GREY_TITHE, rank: Rank::Minor }, east, 0.0, true);
    sea.hostiles.sailing.push(bold);
    sea.tick();
    assert!(sea.fights.fighting(other));
    let first = player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.tick();
    let three: Vec<PlayerId> =
        (0..3).map(|nth| player_by(&mut sea, [escort.x, escort.y], 450.0 + 20.0 * f64::from(nth))).collect();
    ticks(&mut sea, 2);
    assert!(sea.fights.fighting(first) && three.iter().all(|player| sea.fights.fighting(*player)), "four ships");
    // Two come on between the fights, within reach of both: the first fight takes them, the strike's four stand.
    let between: Vec<PlayerId> =
        (0..2).map(|nth| player_by(&mut sea, [escort.x + 650.0, escort.y + 20.0 * f64::from(nth)], 0.0)).collect();
    ticks(&mut sea, 2);
    assert!(between.iter().all(|player| sea.fights.fighting(*player)), "joined the fight begun first");
    let index = sea.strike_fight().unwrap();
    assert_eq!(sea.fights.list[index].crews.len(), 4);
}

#[test]
fn a_player_whose_character_the_sea_does_not_hold_still_sees_the_strikes_chest_float() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let player = player_by(&mut sea, [escort.x, escort.y], 500.0);
    sea.harbour.characters.remove(&player);
    sea.tick();
    sink(&mut sea, 1);
    sink(&mut sea, 2);
    ticks(&mut sea, 2);
    sink(&mut sea, FLAGSHIP);
    while !sea.strike.won {
        sea.tick();
    }
    assert!(sea.harbour.flotsam.pieces.iter().any(|piece| piece.player == player && piece.chest.is_some()));
}

/// The strike won by `player`, their ship in its fight from the start.
fn won_by(sea: &mut Sea, player: PlayerId) {
    sea.tick();
    sink(sea, 1);
    sink(sea, 2);
    ticks(sea, 2);
    sink(sea, FLAGSHIP);
    while !sea.strike.won {
        sea.tick();
    }
    assert!(sea.fights.list.iter().all(|fought| !fought.crews.contains_key(&player)) || sea.strike.won);
}

#[test]
fn another_character_of_the_account_never_takes_the_strikes_chest_nor_a_place_in_its_fight() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let ann = player_by(&mut sea, [escort.x, escort.y], 500.0);
    assert!(sea.own(ann, "acct"));
    won_by(&mut sea, ann);
    assert!(sea.harbour.flotsam.pieces.iter().any(|piece| piece.player == ann && piece.chest.is_some()));
    // Ann leaves the sea; Bea, another character of the account, comes: the chest is never hers.
    sea.leave(ann);
    let bea = player_by(&mut sea, [escort.x - 5_000.0, escort.y], 0.0);
    assert!(sea.own(bea, "acct"));
    assert!(sea.harbour.flotsam.pieces.iter().all(|piece| piece.player != bea), "nothing of Ann's is Bea's");
    // Its time run out: its ten minutes brought to their end.
    let now = sea.clock;
    sea.harbour.flotsam.pieces.iter_mut().filter(|piece| piece.chest.is_some()).for_each(|piece| piece.until = now + 1);
    ticks(&mut sea, 3);
    assert!(sea.harbour.flotsam.pieces.iter().all(|piece| piece.chest.is_none()), "dropped as its time ran out");
    assert!(!sea.harbour.characters[&bea].activity.today.sea_strike, "Bea's day not spent");
}

#[test]
fn one_given_a_leavers_place_in_the_strikes_fight_without_sailing_in_is_paid_nothing() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let ann = player_by(&mut sea, [escort.x, escort.y], 500.0);
    let cal = player_by(&mut sea, [escort.x, escort.y], 450.0);
    assert!(sea.own(ann, "acct"));
    ticks(&mut sea, 3);
    sea.leave(ann);
    let bea = player_by(&mut sea, [escort.x - 9_000.0, escort.y], 0.0);
    assert!(sea.own(bea, "acct"));
    won_by(&mut sea, cal);
    let owners: Vec<PlayerId> =
        sea.harbour.flotsam.pieces.iter().filter(|piece| piece.chest.is_some()).map(|piece| piece.player).collect();
    assert_eq!(owners, [cal], "only Cal, who sailed in");
    let told: Vec<_> =
        sea.take_told().into_iter().filter(|(_, numbers)| numbers[0] == STRIKE_TOLD && numbers[2] == WON).collect();
    assert!(told.iter().any(|(to, numbers)| *to == cal && numbers[3] == 1.0), "Cal told a chest floats");
    assert!(told.iter().all(|(to, numbers)| *to != bea || numbers[3] == 0.0), "Bea told of no chest");
}

#[test]
fn every_player_who_sails_into_the_strikes_fight_is_told_it_began() {
    let mut sea = sea_at(EVEN_DAY_MINUTE);
    sea.tick();
    let escort = sea.strike.ships[1].hostile;
    let first = player_by(&mut sea, [escort.x, escort.y], 500.0);
    ticks(&mut sea, 2);
    let second = player_by(&mut sea, [escort.x, escort.y], 450.0);
    let mut begun = Vec::new();
    for _ in 0..4 {
        sea.tick();
        begun.extend(
            sea.take_told()
                .into_iter()
                .filter(|(_, numbers)| numbers[0] == STRIKE_TOLD && numbers[2] == BEGUN)
                .map(|(to, _)| to),
        );
    }
    assert!(begun.contains(&second), "the second told too: {begun:?}");
    assert!(!begun.contains(&first) || begun.iter().filter(|to| **to == first).count() == 1);
}
