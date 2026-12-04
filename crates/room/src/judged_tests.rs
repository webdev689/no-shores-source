//! The mark of what a player's next arrival is judged by: it moves for a trip, its block and its end, and not for a
//! find.

use crate::Room;
use gear::trek::Trek;

/// Changes a player's character as `change` does, and whether the mark moved once their gear goes out.
fn moved(room: &mut Room, player: crate::PlayerId, change: impl FnOnce(&mut gear::Character)) -> bool {
    let found = room.players.get_mut(&player).expect("in the room");
    change(&mut found.character);
    found.gear_changed = true;
    room.take_gear_change(player);
    room.take_judged_move(player)
}

#[test]
fn the_mark_moves_for_a_trip_its_block_and_its_end_and_not_for_a_find() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("joined");
    let mut character = gear::Character::starting();
    character.story.prologue = true;
    assert!(room.restore_character(player, &character.to_json()), "the gate lets them in");
    assert!(!moved(&mut room, player, |_| {}), "a join moves nothing");
    assert!(!moved(&mut room, player, |character| character.materials.add_aurem(5)), "a find");
    let trek =
        Trek { hub: "hub".to_owned(), week: 2_900, depth: 1, from: 0, dungeon: false, unknown: Default::default() };
    assert!(moved(&mut room, player, |character| character.trek = Some(trek)), "a trip begun");
    assert!(!room.take_judged_move(player), "asking clears it");
    let deeper = |character: &mut gear::Character| character.trek.as_mut().expect("on a trip").depth = 2;
    assert!(moved(&mut room, player, deeper), "the next block");
    assert!(moved(&mut room, player, |character| character.trek = None), "the trip ended");
}
