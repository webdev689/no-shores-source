//! Every line out or just ended crosses in each snapshot whole: its angler, the act's numbers, where they cast from and
//! the node it went into, -1 for the sea, and once landed what came up, its size, whether a trophy and a record, and
//! the rod's skin; with none, none is sent. At sea the lines off decks and the schools cross in the sea's snapshot.

use crate::protocol_tests::snapshot;
use crate::public_wire_tests::public;
use crate::wire::overlook::wire as messages;
use crate::{Snapshot, snapshot_bytes};
use room::gather::fishing::AnglerSeen;

#[test]
fn every_line_crosses_whole_with_its_node_or_the_sea_and_none_is_sent_with_none() {
    let none = public();
    let plain = Snapshot { public: None, ..snapshot(&[], &[], (&[], &[], &[]), &none) };
    let act: Vec<f64> = (0..47).map(|at| f64::from(at) * 0.5).collect();
    let line = |player, from, node| AnglerSeen {
        player,
        act: act.clone(),
        from,
        node,
        caught: -1,
        size_cm: 0,
        trophy: false,
        record: false,
        skin: 0,
    };
    let landed =
        AnglerSeen { caught: 18, size_cm: 412, trophy: true, record: true, skin: 3, ..line(9, [1.0; 3], None) };
    let anglers = [line(3, [4.5, -2.25, 1.0], None), line(7, [10.0, 12.0, 0.5], Some(2)), landed];
    let bytes = snapshot_bytes(&Snapshot { anglers: &anglers, ..plain });
    // The client's test reads these bytes back (`anglerMessages.test.ts`).
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).unwrap();
    std::fs::write(format!("{folder}/anglers.bin"), &bytes).unwrap();
    let seen = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").snapshot().expect("a snapshot");
    let read: Vec<AnglerSeen> = (seen.anglers().expect("anglers").iter())
        .map(|angler| AnglerSeen {
            player: angler.player(),
            act: angler.act().iter().flatten().collect(),
            from: angler.from().map(|from| [from.get(0), from.get(1), from.get(2)]).unwrap_or_default(),
            node: u8::try_from(angler.node()).ok(),
            caught: angler.caught(),
            size_cm: angler.size_cm(),
            trophy: angler.trophy(),
            record: angler.record(),
            skin: angler.skin(),
        })
        .collect();
    assert_eq!(read, anglers);
    let bare = snapshot_bytes(&plain);
    let seen = flatbuffers::root::<messages::FromRoom>(&bare).expect("a message").snapshot().expect("a snapshot");
    assert!(seen.anglers().is_none(), "none sent");
}

#[test]
fn the_seas_snapshot_carries_the_lines_off_decks_and_the_schools_told() {
    let line = AnglerSeen {
        player: 4,
        act: vec![0.5; 47],
        from: [0.9, 1.5, 0.8],
        node: None,
        caught: 255,
        size_cm: 0,
        trophy: false,
        record: false,
        skin: 2,
    };
    let harbour = crate::SeaHarbour {
        anglers: vec![line.clone()],
        schools: vec![[1_500.5, 2_250.25], [9_000.0, 4_000.0]],
        ..crate::SeaHarbour::default()
    };
    let bytes = crate::sea_snapshot::sea_snapshot_bytes(1, &[], &[], &[], &[], &harbour);
    // The client's test reads these bytes back (`anglerMessages.test.ts`).
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).unwrap();
    std::fs::write(format!("{folder}/sea_anglers.bin"), &bytes).unwrap();
    let seen = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").snapshot().expect("a snapshot");
    let angler = seen.anglers().expect("the line off the deck").get(0);
    assert_eq!((angler.player(), angler.caught(), angler.skin(), angler.node()), (4, 255, 2, -1));
    let schools: Vec<f64> = seen.schools().expect("the schools").iter().collect();
    assert_eq!(schools, [1_500.5, 2_250.25, 9_000.0, 4_000.0]);
    let bare = crate::sea_snapshot::sea_snapshot_bytes(1, &[], &[], &[], &[], &crate::SeaHarbour::default());
    let seen = flatbuffers::root::<messages::FromRoom>(&bare).expect("a message").snapshot().expect("a snapshot");
    assert!(seen.anglers().is_none() && seen.schools().is_none(), "none sent with none");
}

#[test]
fn a_characters_fish_their_biggest_and_rod_skins_cross_in_the_gear() {
    let mut room = room::Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let mut character = gear::Character::from_json(&room.kept_character(player).expect("in")).expect("a character");
    character.catches.counts = vec![30; 19];
    character.catches.biggest = vec![0; 19];
    character.catches.biggest[18] = 412;
    character.catches.skins = vec!["gilded".to_owned()];
    let gilded = gear::angler::skin_number("gilded").expect("a skin");
    character.catches.rod_skin = gilded;
    assert!(room.restore_character(player, &character.to_json()), "kept again");
    let bytes = crate::gear_state_wire::gear_bytes(&room, player).expect("a player of the room");
    let gear = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").gear().expect("the gear");
    assert_eq!(gear.fish().map(|fish| fish.iter().collect::<Vec<u16>>()), Some(vec![30; 19]));
    assert_eq!(gear.fish_biggest().map(|biggest| biggest.get(18)), Some(412));
    assert_eq!(gear.rod_skin(), gilded);
    assert_eq!(gear.rod_skins().map(|skins| skins.iter().collect::<Vec<u16>>()), Some(vec![gilded]));
}
