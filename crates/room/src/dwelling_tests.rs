//! A dwelling's room's part in its owner's purse: what they hold, and a change settled whole or refused whole.

use super::NO_PLAYER;
use crate::Room;
use gear::furniture::UNREAD;

#[test]
fn a_dwellings_host_reads_its_players_purse_and_settles_a_change_whole_or_not_at_all() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let character = &mut room.players.get_mut(&player).expect("in").character;
    character.materials.aurem = 500;
    character.furniture.insert("bed".to_owned(), 1);
    assert_eq!(room.dwelling_purse(player).as_deref(), Some(r#"{"aurem":500,"furniture":{"bed":1}}"#));
    assert_eq!(room.dwelling_purse(99), None);
    let short = br#"{"pay":600,"takes":{"bed":1}}"#;
    assert_eq!(room.settle_dwelling(player, short), 1, "short of Aurem");
    assert_eq!(room.dwelling_purse(player).as_deref(), Some(r#"{"aurem":500,"furniture":{"bed":1}}"#), "unchanged");
    assert_eq!(room.settle_dwelling(player, br#"{"pay":120,"back":20,"takes":{"bed":1}}"#), 0);
    assert_eq!(room.dwelling_purse(player).as_deref(), Some(r#"{"aurem":400,"furniture":{}}"#));
    assert_eq!(room.settle_dwelling(player, b"not words"), UNREAD);
    assert_eq!(room.settle_dwelling(99, b"{}"), NO_PLAYER);
}
