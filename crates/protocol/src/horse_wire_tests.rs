//! A player's horse standing or galloping crosses in each snapshot on land, whole, and none is sent while every horse
//! is ridden or away; a whistle for it crosses as its own ask.

use crate::gear_wire::asked_of;
use crate::wire::overlook::wire as messages;
use crate::{Snapshot, snapshot_bytes};
use flatbuffers::FlatBufferBuilder;
use room::Asked;
use room::horses::HorseSeen;

#[test]
fn horses_cross_in_their_snapshot_whole_and_none_is_sent_while_none_stands() {
    let none = crate::public_wire_tests::public();
    let plain = Snapshot { public: None, ..crate::protocol_tests::snapshot(&[], &[], (&[], &[], &[]), &none) };
    let standing =
        HorseSeen { player: 7, at: [2_332_758.5, 1_815_885.25, 28.5], facing: 1.25, galloping: false, called: true };
    let coming =
        HorseSeen { player: 9, at: [2_332_700.0, 1_815_890.0, 27.0], facing: -2.5, galloping: true, called: false };
    let bytes = snapshot_bytes(&Snapshot { horses: &[standing, coming], ..plain });
    // The client's test reads these bytes back (`horseMessages.test.ts`).
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).unwrap();
    std::fs::write(format!("{folder}/horses.bin"), &bytes).unwrap();
    let seen = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").snapshot().expect("a snapshot");
    let read: Vec<_> = (seen.horses().iter().flatten())
        .map(|horse| {
            (horse.player(), [horse.x(), horse.y(), horse.z()], horse.facing(), horse.galloping(), horse.called())
        })
        .collect();
    assert_eq!(
        read,
        [(7, standing.at, 1.25, false, true), (9, coming.at, -2.5, true, false)],
        "every number exact, as the page stands them"
    );
    let bare = snapshot_bytes(&plain);
    let seen = flatbuffers::root::<messages::FromRoom>(&bare).expect("a message").snapshot().expect("a snapshot");
    assert!(seen.horses().is_none(), "none sent");
}

#[test]
fn a_whistle_crosses_as_ask_102() {
    let mut builder = FlatBufferBuilder::new();
    let ask = messages::Ask::create(&mut builder, &messages::AskArgs { kind: 102, ..Default::default() });
    builder.finish(ask, None);
    let read = flatbuffers::root::<messages::Ask>(builder.finished_data()).expect("an ask");
    assert_eq!(asked_of(&read), Some(Asked::Whistle));
}
