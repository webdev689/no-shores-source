//! A player's gear carries the chests and containers standing that they have not opened, and leaves out one once it is
//! opened for them.

use crate::gear_wire::gear_bytes;
use crate::messages;

/// A sea island's sanctum laid by a seed, its run at Normal.
fn sanctum() -> room::Room {
    let of = room::RunOf::Sea { seed: 1_626_091_779, style: "sanctum".into(), continent: "continent-1".into() };
    room::Room::dungeon_run(&of, gear::Difficulty::Normal, 0).expect("a dungeon")
}

/// The sanctum, a player standing at its way in.
fn room_with_finds() -> (room::Room, room::PlayerId) {
    let mut room = sanctum();
    let player = room.join().expect("a room with space");
    room.tick();
    (room, player)
}

fn floats(numbers: Option<flatbuffers::Vector<'_, f64>>) -> Vec<f64> {
    numbers.map(|numbers| numbers.iter().collect()).unwrap_or_default()
}

#[test]
fn the_gear_message_carries_each_chest_in_six_numbers_and_each_container_in_eight() {
    let (room, player) = room_with_finds();
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = messages::root_as_from_room(&bytes).expect("read").gear().expect("gear");
    let chests = floats(gear.chests());
    let standing = room.chests_for(player);
    assert!(!standing.is_empty(), "its chests stand");
    let vault = |number: u32| if room.vault_chest(number) { 1.0 } else { 0.0 };
    let written: Vec<f64> = standing
        .iter()
        .flat_map(|&(number, [x, y, z, facing])| [f64::from(number), x, y, z, facing, vault(number)])
        .collect();
    assert_eq!(chests, written, "each chest's number, place, facing and whether it is a vault's");
    let searchables = floats(gear.searchables());
    let held = room.searchables_for(player);
    assert!(!held.is_empty(), "a share of its containers searchable");
    let written: Vec<f64> = held
        .iter()
        .flat_map(|&(number, [west, north, east, south, foot, top, model])| {
            [f64::from(number), west, north, east, south, foot, top, model]
        })
        .collect();
    assert_eq!(searchables, written);
}

#[test]
fn a_chest_opened_is_left_out_of_its_players_gear() {
    let (mut room, player) = room_with_finds();
    let before = room.chests_for(player).len();
    let (number, [x, y, ..]) = room.chests_for(player)[0];
    assert!(room.put_player(player, x, y), "beside the chest");
    let asked = room::Input { sequence: 1, ask: Some(room::Asked::Find { number }), ..room::Input::default() };
    room.input(player, asked).expect("taken");
    for _ in 0..=room::OPEN_TICKS + 1 {
        room.tick();
    }
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = messages::root_as_from_room(&bytes).expect("read").gear().expect("gear");
    let chests = floats(gear.chests());
    assert_eq!(chests.len(), 6 * (before - 1), "one chest fewer");
    assert!(chests.chunks(6).all(|chest| (chest[0] - f64::from(number)).abs() > 0.5), "the one opened is gone");
    assert_eq!(gear.opened(), number, "and named as the last it paid");
}

#[test]
fn a_dungeons_gear_carries_its_vaults_chest_and_how_many_of_its_chests_the_player_has_opened() {
    let mut room = sanctum();
    let player = room.join().expect("space");
    room.tick();
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = messages::root_as_from_room(&bytes).expect("read").gear().expect("gear");
    let chests = floats(gear.chests());
    assert_eq!(gear.chests_opened(), 0);
    // A vault's chest is 1; the hidden vault's is not sent while its walls stand, though it is counted.
    assert!(chests.chunks(6).all(|chest| [0.0, 1.0].contains(&chest[5])), "a plain chest or a vault's");
    assert_eq!(usize::from(gear.chests_total()), chests.len() / 6 + 1, "the hidden vault's counted, not sent");
}
