//! The Saltworm Warrens' hollow wall crosses in each snapshot once it has given way, and none is sent in any other
//! room.

use crate::protocol_tests::snapshot;
use crate::public_wire_tests::public;
use crate::wire::overlook::wire as messages;
use crate::{Snapshot, snapshot_bytes};

#[test]
fn the_warrens_hollow_wall_crosses_in_its_snapshot_and_none_is_sent_in_any_other_room() {
    let none = public();
    let plain = Snapshot { public: None, ..snapshot(&[], &[], (&[], &[], &[]), &none) };
    let bytes = snapshot_bytes(&Snapshot { hollow: Some([12.5, 40.25, -8.0, 1.5, 1.0]), ..plain });
    // The client's test reads these bytes back (`messages.test.ts`).
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).unwrap();
    std::fs::write(format!("{folder}/hollow.bin"), &bytes).unwrap();
    let seen = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").snapshot().expect("a snapshot");
    let hollow: Vec<f64> = seen.hollow().iter().flatten().collect();
    assert_eq!(hollow, [12.5, 40.25, -8.0, 1.5, 1.0]);
    let bare = snapshot_bytes(&plain);
    let seen = flatbuffers::root::<messages::FromRoom>(&bare).expect("a message").snapshot().expect("a snapshot");
    assert!(seen.hollow().is_none(), "none sent");
}
