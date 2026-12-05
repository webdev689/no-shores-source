//! A dwelling's room's part in its owner's purse: what they hold, and a change settled whole or refused whole; and the
//! Cabinetmaker's counter, where furniture is bought into it.

use super::NO_PLAYER;
use crate::asks::{Counter, CounterKind, answer_code};
use crate::{Asked, Input, Room};
use gear::furniture::UNREAD;
use gear::{Ask, Refusal};

#[test]
fn a_dwellings_host_reads_its_players_purse_and_settles_a_change_whole_or_not_at_all() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let character = &mut room.players.get_mut(&player).expect("in").character;
    character.materials.aurem = 500;
    character.furniture.insert("bed".to_owned(), 1);
    assert_eq!(room.dwelling_purse(player).as_deref(), Some(r#"{"aurem":500,"furniture":{"bed":1},"uniques":[]}"#));
    assert_eq!(room.dwelling_purse(99), None);
    let short = br#"{"pay":600,"takes":{"bed":1}}"#;
    assert_eq!(room.settle_dwelling(player, short), 1, "short of Aurem");
    assert_eq!(
        room.dwelling_purse(player).as_deref(),
        Some(r#"{"aurem":500,"furniture":{"bed":1},"uniques":[]}"#),
        "unchanged"
    );
    assert_eq!(room.settle_dwelling(player, br#"{"pay":120,"back":20,"takes":{"bed":1}}"#), 0);
    assert_eq!(room.dwelling_purse(player).as_deref(), Some(r#"{"aurem":400,"furniture":{},"uniques":[]}"#));
    assert_eq!(room.settle_dwelling(player, b"not words"), UNREAD);
    assert_eq!(room.settle_dwelling(99, b"{}"), NO_PLAYER);
}

#[test]
fn furniture_is_bought_at_the_cabinetmakers_counter_alone_into_what_the_player_holds() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.counters = Some(vec![
        Counter { kind: CounterKind::Cabinetmaker, at: [10.0, 0.0] },
        Counter { kind: CounterKind::Tailor, at: [-10.0, 0.0] },
    ]);
    let player = room.join().expect("a room with space");
    room.players.get_mut(&player).expect("in").character.materials.aurem = 1_000;
    let bed = gear::furniture::catalogue().iter().position(|piece| piece.id == "bed").expect("a bed");
    let buy = Asked::Gear(Ask::BuyFurniture { piece: u16::try_from(bed).expect("few") });
    let mut sequence = 0;
    let mut ask_at = |room: &mut Room, x: f64| {
        let mut fighter = *room.fighter(player).expect("in the room");
        (fighter.body.x, fighter.body.y) = (x, 0.0);
        room.set_fighter(player, fighter);
        for _ in 0..=crate::asks::ASK_EVERY_TICKS {
            room.tick();
        }
        sequence += 1;
        room.input(player, Input { sequence, ask: Some(buy.clone()), seen: room.clock(), ..Input::default() }).unwrap();
        room.tick();
        room.player(player).expect("in the room").answer
    };
    assert_eq!(ask_at(&mut room, -10.0), answer_code(Err(Refusal::NotHere)), "not at the Tailor's");
    assert_eq!(ask_at(&mut room, 10.0), 0, "at the Cabinetmaker's");
    let purse = room.dwelling_purse(player).expect("a purse");
    assert!(purse.starts_with(r#"{"aurem":932,"furniture":{"bed":1}"#), "{purse}");
}

#[test]
fn a_dwelling_is_no_test_ground_it_grants_nothing_and_stands_no_foe_asked_for() {
    use crate::asks::Grant;
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    assert!(room.is_test_ground(), "a course's room on open ground is the Test Ground");
    room.make_dwelling();
    assert!(!room.is_test_ground());
    assert!(!room.takes_foe_asks, "no foe stood for a player's ask");
    let player = room.join().expect("a room with space");
    let joined = room.players[&player].character.to_json();
    let mut starting = Room::new(Vec::new(), (0.0, 0.0));
    starting.make_dwelling();
    let fresh = starting.join().expect("a room with space");
    assert_eq!(joined, starting.players[&fresh].character.to_json(), "a newcomer joins as anyone starts");
    assert_ne!(joined, gear::Character::test_grounds().to_json(), "not with the Test Ground's kit");
    let before = room.players[&player].character.to_json();
    room.answer(player, Asked::Grant(Grant::Materials(u16::MAX)));
    room.answer(player, Asked::Grant(Grant::Xp(1_000_000)));
    assert_eq!(room.players[&player].character.to_json(), before, "nothing granted");
}

#[test]
fn one_joining_a_dwelling_stands_on_its_floor_under_any_storey_over_it() {
    use movement::Block;
    let block = |top: f64, bottom: f64| Block { min_x: -4.0, min_y: -4.0, max_x: 4.0, max_y: 4.0, top, bottom };
    // A house's floor, and its upper storey's floor over the way in.
    let course = vec![block(0.0, -1.0), block(2.95, 2.7)];
    let mut ground = Room::new(course.clone(), (0.0, 0.0));
    let player = ground.join().expect("a room with space");
    assert!((ground.players[&player].fighter.body.z - 2.95).abs() < 1e-9, "the Test Ground stands one on the top");
    let mut house = Room::new(course, (0.0, 0.0));
    house.make_dwelling();
    let player = house.join().expect("a room with space");
    assert!(house.players[&player].fighter.body.z.abs() < 1e-9, "a house stands one coming in on its floor");
}
