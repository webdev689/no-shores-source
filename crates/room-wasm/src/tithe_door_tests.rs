//! The Grey Tithe's tenth through the room's door: a ship that levies hails a laden player, the snapshot carries the
//! hail with what its tenth would take, and the asks pay it. The snapshot is written for the page's test to read
//! (`seaTithe.test.ts`).
use crate::gear_door::restore_joined;
use crate::{TAKEN, input, open_sea, room_join, room_tick, snapshot_door, with_open};
use protocol::wire::overlook::wire as messages;
use serde_json::json;

/// The hailing ship's number, past any the sea's rolls give.
const PLACED: u32 = 1_000;

/// A sea whose one island is the fourth's, the Grey Tithe's waters round it, a laden player at rest out at sea, and a
/// Major ship of the Tithe levying 1300 m north of them, by day.
fn hailed() -> u32 {
    let layout = r#"{ "continents": [{ "id": "continent-4", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    assert!(open_sea(layout.as_bytes(), 31));
    let day = (0..72)
        .map(|step| 1_790_000_000.0 + f64::from(step) * 100.0)
        .find(|&unix_s| {
            sky::heavens::heavens_at(50_000.0, sky::clock::world_seconds(unix_s * 1000.0)).daylight() >= 1.0
        })
        .expect("a day");
    crate::room_world_start(day);
    let player = room_join();
    let mut body = gear::Character::starting();
    assert!(body.give_first_ship());
    body.materials.aurem = 1_234;
    body.materials.ship.timber = 47;
    body.catches.counts = vec![0, 0, 58];
    assert!(restore_joined(player, json!({ "body": body.to_json(), "vault": null }).to_string().as_bytes()));
    assert_eq!(input(player, &protocol::course_bytes(&[[50_000.0, 50_000.0]], 10)), TAKEN);
    let commission = naval::ranks::Commission { faction: naval::ranks::GREY_TITHE, rank: naval::ranks::Rank::Major };
    let standing =
        room::hostiles::Hostile::standing(PLACED, 7, commission, [50_000.0, 48_700.0], std::f64::consts::PI, true);
    let levying = room::hostiles::Hostile { levies: true, ..standing };
    with_open(|opened| {
        if let crate::Opened::Sea(sea) = opened {
            sea.put_to_sea(levying);
        }
    });
    player
}

/// The snapshot the player is sent now.
fn sent(player: u32) -> Vec<u8> {
    snapshot_door::prepare();
    snapshot_door::snapshot_for(player)
}

#[test]
fn a_hail_and_its_tenth_are_written_for_the_page_and_paying_through_the_door_ends_it() {
    let player = hailed();
    let mut bytes = Vec::new();
    for _ in 0..60 * 60 {
        room_tick();
        bytes = sent(player);
        let snapshot = messages::root_as_from_room(&bytes).unwrap().snapshot().unwrap();
        if snapshot.tithe_hail().is_some() {
            break;
        }
    }
    let snapshot = messages::root_as_from_room(&bytes).unwrap().snapshot().unwrap();
    let hail = snapshot.tithe_hail().expect("hailed within a minute");
    assert_eq!(hail.ship(), PLACED);
    let groups: Vec<u8> = hail.groups().unwrap().iter().collect();
    let counts: Vec<u32> = hail.counts().unwrap().iter().collect();
    assert_eq!((groups, counts), (vec![0, 6, 7], vec![123, 4, 5]), "a tenth of the Aurem, the Timber and the fish");
    assert!(hail.left() > 29.9 && hail.left() <= 30.0);
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/tithe");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/hailed_snapshot.bin"), &bytes).expect("written");
    assert_eq!(input(player, &protocol::ask_bytes(9)), TAKEN, "paid");
    room_tick();
    let after = sent(player);
    let snapshot = messages::root_as_from_room(&after).unwrap().snapshot().unwrap();
    assert!(snapshot.tithe_hail().is_none(), "the hail is over");
    assert_eq!(input(player, &protocol::ask_bytes(9)), crate::REFUSED, "nothing to pay");
}
