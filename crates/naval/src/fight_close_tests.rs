use super::*;
use crate::fight::{CAPTAIN, PLAYER};
use crate::ranks::Commission;
use sailing::ship::Ship;
use sailing::waters::Spot;

/// Deep water everywhere but a bank too shallow for a Sloop from 150 m to 300 m north of the origin.
struct Bank {
    shoal: bool,
}

impl Waters for Bank {
    fn at(&self, _x: f64, y: f64, _time: f64) -> Spot {
        let bed = if self.shoal && (-300.0..=-150.0).contains(&y) { -0.5 } else { -50.0 };
        Spot { bed, surface: Some(0.0) }
    }
}

fn at(x: f64, y: f64, heading: f64) -> Ship {
    Ship { x, y, heading, ahead: 2.0, abeam: 0.0, turn: 0.0, sail_way: 2.0, rung: 0 }
}

fn met(captain: Ship, waters: &impl Waters) -> Fight {
    Fight::meet(at(0.0, 0.0, 0.0), captain, Commission::default(), 3, waters, 0.0)
}

fn lies(fight: &Fight, id: ShipId) -> Ship {
    fight.vessel(id).map(|vessel| vessel.ship).unwrap_or_else(|| panic!("ship {id} is in the fight"))
}

#[test]
fn a_ship_met_far_off_is_brought_in_to_250_m_on_its_bearing_keeping_its_heading_and_way() {
    let open = Bank { shoal: false };
    let mut fight = met(at(600.0, -800.0, 1.0), &open);
    fight.bring_in(CAPTAIN, [0.0, 0.0], &open, 0.0);
    let brought = lies(&fight, CAPTAIN);
    assert!((brought.x - 150.0).abs() < 1e-9 && (brought.y + 200.0).abs() < 1e-9, "{brought:?}");
    assert_eq!((brought.heading, brought.ahead, brought.sail_way), (1.0, 2.0, 2.0));
}

#[test]
fn a_ship_already_within_250_m_stays_where_it_lies() {
    let open = Bank { shoal: false };
    let mut fight = met(at(0.0, -240.0, 0.0), &open);
    fight.bring_in(CAPTAIN, [0.0, 0.0], &open, 0.0);
    assert_eq!(lies(&fight, CAPTAIN).y, -240.0);
}

/// Deep water everywhere but a ring of shoals from 150 m to 300 m round the origin.
struct Moat;

impl Waters for Moat {
    fn at(&self, x: f64, y: f64, _time: f64) -> Spot {
        let bed = if (150.0..=300.0).contains(&libm::hypot(x, y)) { -0.5 } else { -50.0 };
        Spot { bed, surface: Some(0.0) }
    }
}

#[test]
fn a_ship_is_brought_no_nearer_than_water_clear_of_shoals_all_the_way_in() {
    let bank = Bank { shoal: true };
    let mut fight = met(at(0.0, 900.0, 0.0), &bank);
    assert!(fight.bring_in(CAPTAIN, [0.0, 0.0], &bank, 0.0));
    assert_eq!(lies(&fight, CAPTAIN).y, 250.0, "from the south the water is clear");
    let mut fight = met(at(0.0, -900.0, 0.0), &Moat);
    assert!(!fight.bring_in(CAPTAIN, [0.0, 0.0], &Moat, 0.0), "the shoals lie across every way in");
    assert_eq!(lies(&fight, CAPTAIN).y, -900.0, "it stays");
}

#[test]
fn a_ship_whose_own_bearing_is_barred_is_brought_in_on_the_nearest_one_swung_round_the_bar() {
    let bank = Bank { shoal: true };
    let mut fight = met(at(0.0, -900.0, 0.0), &bank);
    assert!(fight.bring_in(CAPTAIN, [0.0, 0.0], &bank, 0.0));
    let brought = lies(&fight, CAPTAIN);
    let swung = libm::atan2(brought.x, -brought.y).to_degrees();
    assert!((libm::hypot(brought.x, brought.y) - CLOSE_IN_M).abs() < 1e-9, "{brought:?}");
    assert!((swung - 60.0).abs() < 1e-9, "the bank bars it to 45 degrees either side: {swung}");
}

#[test]
fn a_ship_is_brought_in_clear_of_every_other_ship_in_the_fight() {
    let open = Bank { shoal: false };
    let mut fight = met(at(0.0, -900.0, 0.0), &open);
    fight.ships.get_mut(&PLAYER).unwrap().ship = at(0.0, -2_000.0, 0.0);
    fight.ships.get_mut(&CAPTAIN).unwrap().ship = at(0.0, -255.0, 0.0);
    let mut other = fight.vessel(CAPTAIN).unwrap().clone();
    other.ship = at(0.0, -900.0, 0.0);
    fight.ships.insert(CAPTAIN + 1, other);
    assert!(fight.bring_in(CAPTAIN + 1, [0.0, 0.0], &open, 0.0));
    assert_eq!(lies(&fight, CAPTAIN + 1).y, -300.0, "250 m and 275 m lie on the first captain, 255 m out");
}

#[test]
fn a_captain_called_is_brought_in_and_with_no_way_in_stands_off_where_it_was_put() {
    let near = at(0.0, 0.0, 0.0);
    let mut fight = Fight::meet(near, at(0.0, -900.0, 0.0), Commission::default(), 3, &Moat, 0.0);
    fight.call_captain(CAPTAIN + 1, &near, Commission::default(), &Moat, 0.0).unwrap();
    let called = lies(&fight, CAPTAIN + 1);
    assert!(libm::hypot(called.x, called.y) >= 650.0, "within the moat it stands off: {called:?}");
    let open = Bank { shoal: false };
    let mut fight = Fight::meet(near, at(0.0, -900.0, 0.0), Commission::default(), 3, &open, 0.0);
    fight.call_captain(CAPTAIN + 1, &near, Commission::default(), &open, 0.0).unwrap();
    let called = lies(&fight, CAPTAIN + 1);
    assert!((libm::hypot(called.x, called.y) - CLOSE_IN_M).abs() < 1e-9, "{called:?}");
}

#[test]
fn the_player_may_be_brought_in_as_well_as_a_captain() {
    let open = Bank { shoal: false };
    let mut fight = met(at(0.0, -100.0, 0.0), &open);
    fight.ships.get_mut(&PLAYER).unwrap().ship = at(0.0, 2_000.0, 0.0);
    fight.bring_in(PLAYER, [0.0, -100.0], &open, 0.0);
    assert_eq!(lies(&fight, PLAYER).y, 150.0);
}
