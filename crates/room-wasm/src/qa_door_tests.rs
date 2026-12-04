use crate::qa_door::qa_hostile;
use crate::{Opened, TAKEN, input, open_sea, room_join, room_tick, with_open};

#[test]
fn a_captain_stood_for_a_picture_meets_the_ship_at_sea_in_a_fight_within_a_second() {
    let layout = r#"{ "continents": [
        { "id": "continent-4", "climate": "desert", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }
    ], "isles": [] }"#;
    assert!(open_sea(layout.as_bytes(), 66));
    assert!(!qa_hostile(300.0), "no ship at sea yet to meet");
    let player = room_join();
    assert_eq!(input(player, &protocol::course_bytes(&[[250_000.0, 150_000.0]], 10)), TAKEN);
    room_tick();
    assert!(qa_hostile(300.0));
    let fighting = || {
        with_open(|opened| match opened {
            Opened::Sea(sea) => sea.fight_mut(player).is_some(),
            _ => false,
        })
    };
    let mut met = false;
    for _ in 0..60 {
        room_tick();
        met = fighting() == Some(true);
        if met {
            break;
        }
    }
    assert!(met, "the ship fights the captain");
}
