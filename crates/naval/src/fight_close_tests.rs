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

fn met(captain: Ship, waters: &Bank) -> Fight {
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

#[test]
fn a_ship_is_brought_no_nearer_than_water_clear_of_shoals_all_the_way_in() {
    let bank = Bank { shoal: true };
    let mut fight = met(at(0.0, -900.0, 0.0), &bank);
    fight.bring_in(CAPTAIN, [0.0, 0.0], &bank, 0.0);
    assert_eq!(lies(&fight, CAPTAIN).y, -900.0, "the bank lies across every way in: it stays");
    let mut fight = met(at(0.0, 900.0, 0.0), &bank);
    fight.bring_in(CAPTAIN, [0.0, 0.0], &bank, 0.0);
    assert_eq!(lies(&fight, CAPTAIN).y, 250.0, "from the south the water is clear");
}

#[test]
fn the_player_may_be_brought_in_as_well_as_a_captain() {
    let open = Bank { shoal: false };
    let mut fight = met(at(0.0, -100.0, 0.0), &open);
    fight.ships.get_mut(&PLAYER).unwrap().ship = at(0.0, 2_000.0, 0.0);
    fight.bring_in(PLAYER, [0.0, -100.0], &open, 0.0);
    assert_eq!(lies(&fight, PLAYER).y, 150.0);
}
