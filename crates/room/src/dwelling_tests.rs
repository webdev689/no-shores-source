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
