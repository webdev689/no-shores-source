use super::*;
use crate::ranks::Commission;
use sailing::ship::Ship;
use sailing::waters::{Spot, Waters};

/// Deep, still water everywhere.
struct Open;

impl Waters for Open {
    fn at(&self, _x: f64, _y: f64, _time: f64) -> Spot {
        Spot { bed: -50.0, surface: Some(0.0) }
    }
}

fn sloop_at(x: f64, y: f64, heading: f64) -> Ship {
    Ship { x, y, heading, ahead: 0.0, abeam: 0.0, turn: 0.0, sail_way: 0.0, rung: sailing::ship::FULL_SAIL }
}

#[test]
fn orders_cross_as_their_numbers_and_back() {
    let orders = Orders {
        helm: Helm { steer: -0.5, climb: 1 },
        aim: Some(Aim { bearing_deg: 85.0, range_m: 120.0, ray: Some([[4.0, 2.5, 6.0], [0.2, 1.0, -0.1]]) }),
        fire: true,
        brace: false,
        load: Some(Shot::Chain),
        boost: true,
    };
    assert_eq!(orders_numbers(&orders).len(), ORDERS);
    assert_eq!(orders_from(&orders_numbers(&orders)), Ok(orders));
    let quiet =
        Orders { helm: Helm { steer: 0.0, climb: 0 }, aim: None, fire: false, brace: true, load: None, boost: false };
    assert_eq!(orders_from(&orders_numbers(&quiet)), Ok(quiet));
    let rayless = Orders { aim: Some(Aim { bearing_deg: -90.0, range_m: 60.0, ray: None }), ..quiet };
    assert_eq!(orders_from(&orders_numbers(&rayless)), Ok(rayless));
}

#[test]
fn numbers_that_are_not_orders_are_refused() {
    let good = [0.0, 0.0, 0.0, 1.0, 90.0, 100.0, 1.0, 4.0, 2.5, 6.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0];
    assert!(orders_from(&good).is_ok());
    let spoilt = |at: usize, value: f64| {
        let mut numbers = good;
        numbers[at] = value;
        orders_from(&numbers)
    };
    assert!(orders_from(&good[1..]).is_err(), "too few");
    assert!(spoilt(0, 2.0).is_err(), "a helm past hard over");
    assert!(spoilt(2, 0.5).is_err(), "half a climb");
    assert!(spoilt(4, 270.0).is_err(), "a bearing past its stern");
    assert!(spoilt(5, f64::NAN).is_err(), "not a number");
    assert!(spoilt(6, 0.5).is_err(), "a ray that is neither");
    assert!(spoilt(9, f64::INFINITY).is_err(), "a ray's eye past the world");
    assert!(spoilt(1, 0.5).is_err(), "a boost that is neither");
    assert!(spoilt(13, 2.0).is_err(), "a fire that is neither");
    assert!(spoilt(15, 5.0).is_err(), "a fifth shot");
}

#[test]
fn a_fights_view_holds_its_clock_both_ships_its_captain_and_counts_for_the_rest() {
    let fight = Fight::meet(sloop_at(0.0, 0.0, 0.0), sloop_at(0.0, -700.0, 3.0), Commission::default(), 7, &Open, 0.0);
    let numbers = view_numbers(&fight, PLAYER, &[], None, &Open, 0.0);
    assert_eq!(
        numbers.len(),
        2 + 2 * VESSEL_NUMBERS + MIND_NUMBERS + 5,
        "no other captains, no balls, no barrels, no lay, no events"
    );
    assert_eq!(numbers[..2], [0.0, 0.0]);
    let ship_of = |id| fight.vessel(id).map(|vessel| vessel.ship.to_floats()).unwrap_or_default();
    assert_eq!(numbers[2..10], ship_of(PLAYER));
    assert_eq!(numbers[2 + VESSEL_NUMBERS..10 + VESSEL_NUMBERS], ship_of(CAPTAIN));
    let boost_at = 2 + VESSEL_NUMBERS - 3;
    assert_eq!(numbers[boost_at..boost_at + 3], [0.0, 1.0, 0.0], "its burst unspent, wholly charged, then its hull");
    let mut tapped = fight.clone();
    let tap = Orders { boost: true, ..orders_from(&[0.0; ORDERS]).unwrap_or_else(|error| panic!("{error}")) };
    tapped.step(&[(PLAYER, tap)], &Open, &|_| [1.5, 0.0], 0.0);
    let numbers = view_numbers(&tapped, PLAYER, &[], None, &Open, 0.0);
    assert!(numbers[boost_at] > 0.99 && numbers[boost_at + 1] == 0.0, "bursting: {:?}", &numbers[boost_at..]);
    let aim = Aim { bearing_deg: 90.0, range_m: 80.0, ray: None };
    let laid =
        view_numbers(&fight, PLAYER, &[Event::RunOut { ship: CAPTAIN, side: Side::Port }], Some(&aim), &Open, 0.0);
    let lay_at = 2 + 2 * VESSEL_NUMBERS + MIND_NUMBERS + 3;
    assert_eq!(laid[lay_at..lay_at + 2], [1.0, 1.0], "a lay on its starboard side");
    assert_eq!(laid[lay_at + 6], 3.0, "three guns a side");
    assert_eq!(laid.len(), lay_at + 7 + 3 * (6 + STOP_NUMBERS) + 3);
    assert_eq!(laid[laid.len() - 3..], [1.0, 5.0, 0.0], "one event: its port guns run out");
}

#[test]
fn a_lay_crosses_as_the_fight_shows_it_each_gun_with_its_launch_and_its_stop() {
    // Its starboard guns laid on the captain close abeam: their balls strike it.
    let fight = Fight::meet(sloop_at(0.0, 0.0, 0.0), sloop_at(50.0, 0.0, 0.0), Commission::default(), 7, &Open, 0.0);
    let aim = Aim { bearing_deg: 90.0, range_m: 50.0, ray: None };
    let shown = fight.preview(PLAYER, &aim, &Open, 0.0).expect("a side bears");
    assert!(shown.on_target, "laid on it, close abeam");
    let numbers = view_numbers(&fight, PLAYER, &[], Some(&aim), &Open, 0.0);
    let lay_at = 2 + 2 * VESSEL_NUMBERS + MIND_NUMBERS + 3;
    let head = [1.0, 1.0, shown.lay.elevation, shown.lay.reach, shown.radius, 1.0, 3.0];
    assert_eq!(numbers[lay_at..lay_at + 7], head);
    for (index, (launch, stop)) in shown.launches.iter().zip(&shown.ends).enumerate() {
        let at = lay_at + 7 + index * (6 + STOP_NUMBERS);
        assert_eq!(numbers[at..at + 6], *launch);
        let stop = stop.expect("each ball stops");
        let strike = stop.strike.map_or([0.0; 4], |[x, y, z]| [1.0, x, y, z]);
        let [x, y, z] = stop.point;
        let water = f64::from(u8::from(stop.water));
        assert_eq!(
            numbers[at + 6..at + 6 + STOP_NUMBERS],
            [[1.0, stop.time, x, y, z, water].as_slice(), &strike].concat()
        );
    }
}

#[test]
fn a_ram_crosses_as_its_own_kind_with_whom_it_struck_and_what_it_dealt() {
    let fight = Fight::meet(sloop_at(0.0, 0.0, 0.0), sloop_at(0.0, -700.0, 3.0), Commission::default(), 7, &Open, 0.0);
    let ram = Event::Ram { ship: CAPTAIN, by: PLAYER, point: [1.0, 2.0, 3.0], dealt: 4.0 };
    let numbers = view_numbers(&fight, PLAYER, &[ram], None, &Open, 0.0);
    assert_eq!(numbers[numbers.len() - 8..], [1.0, 10.0, 1.0, 0.0, 1.0, 2.0, 3.0, 4.0]);
}

#[test]
fn a_fight_with_more_captains_shows_each_other_one_with_its_faction_and_rank() {
    let tithe = Commission { faction: crate::ranks::GREY_TITHE, rank: crate::ranks::Rank::Elite };
    let captains = [(sloop_at(0.0, -700.0, 3.0), Commission::default(), 7), (sloop_at(400.0, -700.0, 0.0), tithe, 8)];
    let mut fight = Fight::among(&captains, &Open, 0.0);
    fight.put_to_sea(PLAYER, sloop_at(0.0, 0.0, 0.0), &Open, 0.0);
    let numbers = view_numbers(&fight, PLAYER, &[], None, &Open, 0.0);
    let others_at = 2 + 2 * VESSEL_NUMBERS + MIND_NUMBERS;
    assert_eq!(
        numbers[others_at..others_at + 4],
        [1.0, 2.0, 1.0, 3.0],
        "one other: ship 2, an Elite of the Grey Tithe"
    );
    let second = fight.vessel(CAPTAIN + 1).map(|vessel| vessel.ship.to_floats()).unwrap_or_default();
    assert_eq!(numbers[others_at + 4..others_at + 12], second);
    assert_eq!(numbers.len(), others_at + 4 + VESSEL_NUMBERS + MIND_NUMBERS + 4);
    // Parted for the messages, the others go whole and the view is as a page that knows one captain reads it.
    let (view, others) = parted(&numbers);
    assert_eq!(others, numbers[others_at..others_at + 4 + VESSEL_NUMBERS + MIND_NUMBERS]);
    assert_eq!(view, [&numbers[..others_at], &numbers[others_at + others.len()..]].concat());
    assert!(view_numbers(&Fight::among(&captains, &Open, 0.0), PLAYER, &[], None, &Open, 0.0).is_empty(), "no player");
}

#[test]
fn a_hit_part_and_a_floating_piece_carry_one_number_each_wherever_they_are_sent() {
    use crate::fight::{Part, Piece};
    assert_eq!([Part::Hull, Part::Sail, Part::Rig].map(Part::number), [0, 1, 2]);
    assert_eq!([Piece::Crate, Piece::Barrel, Piece::Chest].map(Piece::number), [0, 1, 2]);
}

#[test]
fn a_first_captain_that_has_left_the_fight_is_no_longer_shown_hostile() {
    let captains = [
        (sloop_at(0.0, -150.0, 3.0), Commission::default(), 7),
        (sloop_at(150.0, -150.0, 0.0), Commission::default(), 8),
    ];
    let mut fight = Fight::among(&captains, &Open, 0.0);
    fight.put_to_sea(PLAYER, sloop_at(0.0, 0.0, 0.0), &Open, 0.0);
    for vessel in fight.ships.values_mut() {
        if let Sailor::Captain(command) = &mut vessel.sailor {
            (command.mind.temper, command.mind.cruise) = (crate::captain::Temper::Bold, 0.0);
        }
    }
    let idle = Orders {
        helm: sailing::ship::Helm { steer: 0.0, climb: 0 },
        aim: None,
        fire: false,
        brace: false,
        load: None,
        boost: false,
    };
    for _ in 0..2 {
        fight.step(&[(PLAYER, idle)], &Open, &|_| [1.5, 0.0], 0.0);
    }
    let hostile_at = 2 + 2 * VESSEL_NUMBERS + 1;
    assert_eq!(view_numbers(&fight, PLAYER, &[], None, &Open, 0.0)[hostile_at], 1.0, "in the fight, it is hostile");
    if let Some(Sailor::Captain(command)) = fight.ships.get_mut(&CAPTAIN).map(|vessel| &mut vessel.sailor) {
        command.gone = Some(End::Gone);
    }
    let numbers = view_numbers(&fight, PLAYER, &[], None, &Open, 0.0);
    assert_eq!(numbers[hostile_at], 0.0, "gone, it is no foe the player has left to beat");
    assert_eq!(numbers[2 + 2 * VESSEL_NUMBERS + MIND_NUMBERS..][..2], [1.0, 2.0], "the other keeps its number");
}

#[test]
fn a_tithe_captain_is_hostile_to_the_player_whichever_ship_it_marks_and_a_friendly_one_never() {
    let friendly = Commission { faction: crate::ranks::PLAYERS, rank: crate::ranks::Rank::Major };
    // The Tithe's captain first, 300 m from the friendly ship and 3 km from the player: it marks the friendly one.
    let captains =
        [(sloop_at(0.0, -3_000.0, 3.0), Commission::default(), 7), (sloop_at(300.0, -3_000.0, 0.0), friendly, 8)];
    let mut fight = Fight::among(&captains, &Open, 0.0);
    fight.put_to_sea(PLAYER, sloop_at(0.0, 0.0, 0.0), &Open, 0.0);
    let idle = Orders {
        helm: sailing::ship::Helm { steer: 0.0, climb: 0 },
        aim: None,
        fire: false,
        brace: false,
        load: None,
        boost: false,
    };
    for _ in 0..2 {
        fight.step(&[(PLAYER, idle)], &Open, &|_| [1.5, 0.0], 0.0);
    }
    let numbers = view_numbers(&fight, PLAYER, &[], None, &Open, 0.0);
    let hostile_at = 2 + 2 * VESSEL_NUMBERS + 1;
    assert_eq!(numbers[hostile_at], 1.0, "the Tithe's captain, though it marks the friendly ship");
    let other = &numbers[2 + 2 * VESSEL_NUMBERS + MIND_NUMBERS..];
    let mind_at = 1 + 3 + VESSEL_NUMBERS;
    assert_eq!((other[2], other[mind_at + 1]), (0.0, 0.0), "the friendly captain, of the players' side, is no foe");
}

#[test]
fn a_view_names_its_player_its_first_captain_and_every_other_ship_one_number_each() {
    use crate::fight::{CAPTAIN, PLAYER};
    // The player sails ship 5, the fight's first captain is ship 3, and ships 0, 1 and 7 sail too.
    let seen = |id| seen_in(5, 3, id);
    assert_eq!([seen(5), seen(3)], [PLAYER, CAPTAIN], "their own and the first captain's");
    let all: std::collections::BTreeSet<_> = [0, 1, 3, 5, 7].map(seen).into_iter().collect();
    assert_eq!(all.len(), 5, "no two ships share a number");
    assert_eq!(seen(7), 7, "a ship none was swapped with keeps its own");
    assert_eq!([seen_in(PLAYER, CAPTAIN, CAPTAIN), seen_in(PLAYER, CAPTAIN, 4)], [CAPTAIN, 4], "nothing to swap");
}

#[test]
fn a_ships_four_batteries_its_barrels_and_a_stern_lay_cross_in_the_view() {
    let mut fight =
        Fight::meet(sloop_at(0.0, 0.0, 0.0), sloop_at(0.0, -700.0, 3.0), Commission::default(), 7, &Open, 0.0);
    let guns_at = 2 + 8 + 4 + 8;
    let numbers = view_numbers(&fight, PLAYER, &[], None, &Open, 0.0);
    assert_eq!(numbers[guns_at..guns_at + 8], [0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, 1.0], "four batteries loaded");
    assert_eq!(numbers[guns_at + 10], f64::from(crate::guns::BARREL.stock), "the barrels left");
    let astern = Aim { bearing_deg: 180.0, range_m: 30.0, ray: None };
    let rolled = Orders { aim: Some(astern), fire: true, ..orders_from(&[0.0; ORDERS]).expect("idle orders") };
    let events = fight.step(&[(PLAYER, rolled)], &Open, &|_| [1.5, 0.0], 0.0);
    let numbers = view_numbers(&fight, PLAYER, &events, Some(&astern), &Open, 0.0);
    assert_eq!(numbers[guns_at + 10], f64::from(crate::guns::BARREL.stock - 1));
    let barrels_at = 2 + 2 * VESSEL_NUMBERS + MIND_NUMBERS + 2;
    let barrel = fight.barrels[0];
    assert_eq!(
        numbers[barrels_at..barrels_at + 5],
        [1.0, f64::from(barrel.id), barrel.at[0], barrel.at[1], barrel.at[2]]
    );
    let lay_at = barrels_at + 5;
    let shown = fight.preview(PLAYER, &astern, &Open, 0.0).expect("the stern bears");
    let head = [1.0, 3.0, 0.0, crate::guns::BARREL.drop_m, crate::laying::BARREL_MARK_M, 0.0, 1.0];
    assert_eq!(numbers[lay_at..lay_at + 7], head, "a stern lay: one barrel, never on a ship");
    let [mouth_x, mouth_y, mouth_z, x, y, z] = shown.launches[0];
    assert_eq!(numbers[lay_at + 7..lay_at + 13], [mouth_x, mouth_y, mouth_z, x, y, z], "its mouth, then its landing");
    assert_eq!(numbers[lay_at + 13..lay_at + 23], [1.0, 0.0, x, y, z, 1.0, 0.0, 0.0, 0.0, 0.0], "it ends there");
    let told = |event: Event| view_numbers(&fight, PLAYER, &[event], None, &Open, 0.0);
    let tail = |numbers: Vec<f64>, count: usize| numbers[numbers.len() - count..].to_vec();
    let barrel_event = Event::Barrel { ship: PLAYER, point: [1.0, 2.0, 3.0] };
    assert_eq!(tail(told(barrel_event), 6), [1.0, 20.0, 0.0, 1.0, 2.0, 3.0]);
    let blast = Event::Blast { ship: CAPTAIN, by: PLAYER, point: [1.0, 2.0, 3.0] };
    assert_eq!(tail(told(blast), 7), [1.0, 21.0, 1.0, 0.0, 1.0, 2.0, 3.0]);
    let refused = Event::Refused { ship: PLAYER, refusal: Refusal::NoBarrels };
    assert_eq!(tail(told(refused), 5), [1.0, 7.0, 4.0, 3.0, 0.0]);
}

#[test]
fn a_ball_aloft_and_its_shots_events_carry_its_load() {
    use crate::ballistics::Ball;
    use crate::damage::Zone;
    use crate::guns::{SWIVEL, loaded};
    use crate::shots::Flag;
    let mut fight =
        Fight::meet(sloop_at(0.0, 0.0, 0.0), sloop_at(0.0, -700.0, 3.0), Commission::default(), 7, &Open, 0.0);
    let grape = loaded(&SWIVEL, Shot::Grape);
    let (start, launch) = ([0.0, -5.0, 2.0], [0.0, -45.0, 4.0]);
    let born = fight.clock - 0.5;
    let rigged = Vec::new();
    let (shooter, flag, shot) = (PLAYER, Flag::Player, Shot::Grape);
    fight.balls.push(Ball { start, launch, born, shooter, flag, gun: grape, shot, flown: 0.5, fired: true, rigged });
    let numbers = view_numbers(&fight, PLAYER, &[], None, &Open, 0.0);
    let balls_at = 2 + 2 * VESSEL_NUMBERS + MIND_NUMBERS + 1;
    let at = flight(start, launch, 0.5);
    let aloft = [1.0, at[0], at[1], at[2], SWIVEL.radius_m, 1.0, 0.5, 0.0, -45.0, 4.0];
    assert_eq!(
        numbers[balls_at..=balls_at + ALOFT_NUMBERS],
        aloft,
        "one ball: where, its own size, grape, half a second"
    );
    let told = |event: ShotEvent, count: usize| {
        let numbers = view_numbers(&fight, PLAYER, &[Event::Shot(event)], None, &Open, 0.0);
        numbers[numbers.len() - count..].to_vec()
    };
    let (point, heated, chain) = ([1.0, 2.0, 3.0], Shot::Heated, Shot::Chain);
    let muzzle = ShotEvent::Muzzle { shooter: PLAYER, point, launch, shot: heated };
    assert_eq!(told(muzzle, 10), [1.0, 1.0, 0.0, 1.0, 2.0, 3.0, 0.0, -45.0, 4.0, 3.0], "a gun fired heated shot");
    let splash = ShotEvent::Splash { shooter: PLAYER, point, shot };
    assert_eq!(told(splash, 6), [1.0, 3.0, 1.0, 2.0, 3.0, 1.0], "grape fell in the water");
    let (target, zone, flight, sail, rigged) = (CAPTAIN, Zone::Rig, 1.0, Some(0), false);
    let hit = ShotEvent::Hit { shooter, target, zone, point, flight, gun: SWIVEL, shot: chain, sail, rigged };
    assert_eq!(told(hit, 9), [1.0, 2.0, 1.0, 0.0, 2.0, 1.0, 2.0, 3.0, 2.0], "chain struck its rig");
}
