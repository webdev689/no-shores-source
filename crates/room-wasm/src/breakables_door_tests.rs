//! The page's prediction keeps a dungeon's breakables as its room does: the hidden vault's walls standing as it is set,
//! walling a body at each doorway, and gone from it once the snapshot's bits say they broke.

use super::{FLOOR, set_broken, set_dungeon};
use dungeon::{CELL_M, Dungeon, JAMB_DEPTH_M};
use movement::Terrain;
use room::Floor;

/// A move from one point to another with the feet at a height.
type Move = ((f64, f64), (f64, f64), f64);

#[test]
fn the_prediction_walls_the_hidden_vaults_doorways_as_the_room_does_until_the_bits_say_they_broke() {
    assert!(set_dungeon(br#"{"seed":1626091779,"style":"sanctum","name":"The Sanctum"}"#));
    let (seed, style) = (1_626_091_779, dungeon::style_of("sanctum").expect("a style"));
    let laid = Dungeon::forge(seed, style);
    let Some(Floor::Dungeon(mut room)) = Floor::of_dungeon_room(&laid, &[]) else { panic!("a dungeon's floor") };
    let hidden = laid.hidden.expect("a hidden vault");
    let doorways: Vec<_> = laid.frames.iter().filter(|frame| laid.room_at(frame.cell) == Some(hidden)).collect();
    // From 1.2 m out in the corridor to the wall's middle, at each doorway.
    let moves: Vec<Move> = doorways
        .iter()
        .map(|frame| {
            let [x, y] = laid.centre(frame.cell);
            let [dx, dy] = frame.side.unit();
            let at = |out: f64| (x + dx * (CELL_M / 2.0 + out), y + dy * (CELL_M / 2.0 + out));
            (at(JAMB_DEPTH_M + 1.2), at(JAMB_DEPTH_M / 2.0), laid.floor_of(frame.cell))
        })
        .collect();
    let predicted =
        |from: (f64, f64), to: (f64, f64), z: f64| FLOOR.with(|floor| floor.borrow().walled_at(from, to, z));
    for broken in [Vec::new(), vec![0xFF_u8; doorways.len().div_ceil(8)]] {
        assert!(set_broken(&broken), "a dungeon's ground");
        room.set_broken(&broken);
        for &(from, to, z) in &moves {
            let walled = room.walled_at(from, to, z);
            assert_eq!(predicted(from, to, z), walled, "as the room walls it");
            assert_eq!(walled, broken.is_empty(), "walled while it stands");
        }
    }
}
