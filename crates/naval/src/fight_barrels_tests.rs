use super::FireBarrel;
use crate::arms::{Side, arms_of};
use crate::captain::{Captain, Temper};
use crate::fight::{Aim, CAPTAIN, Event, Fight, Orders, PLAYER, Refusal, Sailor, Vessel};
use crate::gunnery::lay;
use crate::guns::BARREL;
use crate::ranks::Commission;
use crate::shots::Flag;
use sailing::TICK_SECONDS;
use sailing::ship::{Helm, Ship};
use sailing::waters::{Spot, Waters};

struct Open;
impl Waters for Open {
    fn at(&self, _x: f64, _y: f64, _time: f64) -> Spot {
        Spot { bed: -50.0, surface: Some(0.0) }
    }
}

const WIND: [f64; 2] = [1.5, 0.0];
const IDLE: Orders =
    Orders { helm: Helm { steer: 0.0, climb: 0 }, aim: None, fire: false, brace: false, load: None, boost: false };
/// A look dead astern, its release.
const ASTERN: Orders = Orders { aim: Some(Aim { bearing_deg: 180.0, range_m: 30.0, ray: None }), fire: true, ..IDLE };

fn ship_at(x: f64, y: f64) -> Ship {
    Ship { x, y, heading: 0.0, ahead: 0.0, abeam: 0.0, turn: 0.0, sail_way: 0.0, rung: 0 }
}

fn vessel(fight: &Fight, id: u32) -> &Vessel {
    fight.vessel(id).unwrap_or_else(|| panic!("ship {id} is in the fight"))
}

fn mind_mut(fight: &mut Fight) -> &mut Captain {
    let captain = fight.ships.get_mut(&CAPTAIN).unwrap_or_else(|| panic!("the captain is in the fight"));
    let Sailor::Captain(command) = &mut captain.sailor else { panic!("a captain sails it") };
    &mut command.mind
}

/// A fight with the player still at the origin, bow to the north, and the captain at `captain`, wary and not
/// cruising off.
fn fight(captain: [f64; 2]) -> Fight {
    let mut fight =
        Fight::begin(ship_at(0.0, 0.0), Commission::default(), 3, &Open, 0.0).unwrap_or_else(|error| panic!("{error}"));
    if let Some(vessel) = fight.ships.get_mut(&CAPTAIN) {
        vessel.ship = ship_at(captain[0], captain[1]);
    }
    mind_mut(&mut fight).temper = Temper::Wary;
    mind_mut(&mut fight).cruise = 0.0;
    fight
}

fn step(fight: &mut Fight, orders: Orders) -> Vec<Event> {
    let time = fight.clock;
    fight.step(&[(PLAYER, orders)], &Open, &|_| WIND, time)
}

/// A barrel of the player's afloat at `at`, rolled now.
fn afloat(fight: &mut Fight, at: [f64; 3], flag: Flag) {
    let born = fight.clock;
    fight.barrels.push(FireBarrel { id: 99, shooter: PLAYER, flag, at, born, gun: BARREL.blast });
}

#[test]
fn a_look_astern_rolls_a_barrel_over_the_stern_onto_the_sea_and_takes_one_from_the_stock() {
    let mut fight = fight([400.0, 0.0]);
    let player = vessel(&fight, PLAYER);
    let stern = lay(&player.ship, &player.pose, arms_of(player.hull), Side::Stern, player.guns.load, 0.0, None);
    let events = step(&mut fight, ASTERN);
    let rolled: Vec<[f64; 3]> = events
        .iter()
        .filter_map(|event| match *event {
            Event::Barrel { ship: PLAYER, point } => Some(point),
            _ => None,
        })
        .collect();
    assert_eq!(rolled.len(), 1, "{events:?}");
    let [mouth] = stern.mouths[..] else { panic!("one barrel mouth") };
    let player = vessel(&fight, PLAYER);
    let off = [rolled[0][0] - mouth[0], rolled[0][1] - mouth[1]];
    assert!((libm::hypot(off[0], off[1]) - BARREL.drop_m).abs() < 0.05, "{off:?}");
    assert!(off[1] > 0.0, "astern of a ship bowed north is to the south: {off:?}");
    assert!((rolled[0][2] - player.pose.heave).abs() < 1e-9, "on the sea");
    assert_eq!(fight.barrels.len(), 1);
    assert_eq!(player.guns.barrels, BARREL.stock - 1);
    assert!((player.guns.left(Side::Stern) - BARREL.drop_s).abs() < 1e-9, "the next waits DFO's pause");
    assert!(player.guns.ready(Side::Port) && player.guns.ready(Side::Bow), "the guns are untouched");
}

#[test]
fn the_stern_waits_its_pause_between_barrels_and_once_the_stock_is_rolled_refuses() {
    let mut fight = fight([400.0, 0.0]);
    let mut rolled = 0;
    let mut refusals = Vec::new();
    for _ in 0..(f64::from(BARREL.stock + 1) * BARREL.drop_s / TICK_SECONDS) as u32 + 2 {
        for event in step(&mut fight, ASTERN) {
            match event {
                Event::Barrel { .. } => rolled += 1,
                Event::Refused { ship: PLAYER, refusal } => refusals.push(refusal),
                _ => {}
            }
        }
    }
    assert_eq!(rolled, u32::from(BARREL.stock));
    assert!(matches!(refusals.first(), Some(Refusal::Reloading { side: Side::Stern, .. })), "{refusals:?}");
    assert_eq!(refusals.last(), Some(&Refusal::NoBarrels));
    assert_eq!(vessel(&fight, PLAYER).guns.barrels, 0);
    assert!(!vessel(&fight, PLAYER).guns.ready(Side::Stern));
}

#[test]
fn a_barrel_is_armed_after_its_fuse_and_its_blast_holes_the_hull_and_sets_a_fire_of_its_own_while() {
    let mut fight = fight([300.0, 0.0]);
    let before = vessel(&fight, CAPTAIN).damage.hull;
    let at = |fight: &Fight| {
        let captain = vessel(fight, CAPTAIN);
        [captain.ship.x, captain.ship.y, captain.pose.heave]
    };
    let place = at(&fight);
    afloat(&mut fight, place, Flag::Player);
    let born = fight.clock;
    let mut blast = None;
    for _ in 0..200 {
        // Kept under the captain's hull as it sails, so only its fuse holds it back.
        let place = at(&fight);
        fight.barrels[0].at = place;
        let events = step(&mut fight, IDLE);
        if let Some(event) = events.iter().find(|event| matches!(event, Event::Blast { .. })) {
            blast = Some((*event, fight.clock, events));
            break;
        }
    }
    let Some((event, when, events)) = blast else { panic!("the barrel burst") };
    assert!(matches!(event, Event::Blast { ship: CAPTAIN, by: PLAYER, .. }), "{event:?}");
    assert!((when - born - BARREL.arm_s).abs() < TICK_SECONDS + 1e-9, "armed after {}", when - born);
    assert!(events.iter().any(|event| matches!(event, Event::Hit { ship: CAPTAIN, .. })));
    assert!(fight.barrels.is_empty(), "it burst");
    let captain = vessel(&fight, CAPTAIN);
    assert!(captain.damage.hull < before, "{} of {before}", captain.damage.hull);
    assert_eq!(captain.damage.fires(), 1, "its fire is always set");
    let burning = (BARREL.burn_s / TICK_SECONDS).round() as u32;
    for _ in 0..burning - 2 {
        step(&mut fight, IDLE);
    }
    assert_eq!(vessel(&fight, CAPTAIN).damage.fires(), 1, "it burns its own while");
    for _ in 0..4 {
        step(&mut fight, IDLE);
    }
    assert_eq!(vessel(&fight, CAPTAIN).damage.fires(), 0, "and goes out after it");
}

#[test]
fn a_barrel_never_bursts_on_the_ship_that_rolled_it_nor_on_one_of_its_own_flag() {
    let mut fight = fight([300.0, 0.0]);
    let player = vessel(&fight, PLAYER);
    let under = [player.ship.x, player.ship.y, player.pose.heave];
    afloat(&mut fight, under, Flag::Player);
    let captain = vessel(&fight, CAPTAIN);
    let (under_captain, flag) = ([captain.ship.x, captain.ship.y, captain.pose.heave], captain.flag());
    let born = fight.clock;
    fight.barrels.push(FireBarrel { id: 100, shooter: CAPTAIN, flag, at: under_captain, born, gun: BARREL.blast });
    for _ in 0..(BARREL.arm_s / TICK_SECONDS) as u32 + 30 {
        let events = step(&mut fight, IDLE);
        assert!(!events.iter().any(|event| matches!(event, Event::Blast { .. })), "{events:?}");
    }
    assert_eq!(fight.barrels.len(), 2, "both float on");
}

#[test]
fn a_barrel_drifts_down_the_wind_and_sinks_at_the_end_of_its_life() {
    let mut fight = fight([300.0, 0.0]);
    afloat(&mut fight, [-2000.0, 2000.0, 0.0], Flag::Player);
    for _ in 0..60 {
        step(&mut fight, IDLE);
    }
    let [x, y, _] = fight.barrels[0].at;
    assert!((x - (-2000.0 + WIND[0] * BARREL.drift)).abs() < 1e-6 && (y - 2000.0).abs() < 1e-9, "{x} {y}");
    fight.barrels[0].born = fight.clock - BARREL.life_s + TICK_SECONDS / 2.0;
    step(&mut fight, IDLE);
    assert!(fight.barrels.is_empty(), "sunk");
}

#[test]
fn a_captain_with_its_enemy_close_under_its_stern_rolls_a_barrel_at_it() {
    // The captain bowed north, the player 25 m under its stern.
    let mut fight = fight([0.0, -25.0]);
    mind_mut(&mut fight).temper = Temper::Bold;
    let mut rolled = false;
    for _ in 0..60 {
        let events = step(&mut fight, IDLE);
        rolled |= events.iter().any(|event| matches!(event, Event::Barrel { ship: CAPTAIN, .. }));
        if rolled {
            break;
        }
    }
    assert!(rolled, "it rolled one");
    assert_eq!(vessel(&fight, CAPTAIN).guns.barrels, BARREL.stock - 1);
    assert!(fight.barrels.iter().all(|barrel| barrel.shooter == CAPTAIN && barrel.flag != Flag::Player));
}
