//! Every line out or just ended crosses in each snapshot whole: its angler, the act's numbers, where they cast from and
//! the node it went into, -1 for the sea; with none, none is sent.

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
    let anglers = [
        AnglerSeen { player: 3, act: act.clone(), from: [4.5, -2.25, 1.0], node: None },
        AnglerSeen { player: 7, act, from: [10.0, 12.0, 0.5], node: Some(2) },
    ];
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
        })
        .collect();
    assert_eq!(read, anglers);
    let bare = snapshot_bytes(&plain);
    let seen = flatbuffers::root::<messages::FromRoom>(&bare).expect("a message").snapshot().expect("a snapshot");
    assert!(seen.anglers().is_none(), "none sent");
}
