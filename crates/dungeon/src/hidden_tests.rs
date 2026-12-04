//! The hidden vault over the 2000 test dungeons: one in each, its walls filling every doorway it has, and walling it
//! off leaving every other room reached from the way in; where no room could be walled off, a small vault carved.

use crate::descent_tests::DUNGEONS;
use crate::{CELL_M, Cell, DOORWAY_HALF_M, Dungeon, JAMB_DEPTH_M, SIDES, STYLES};
use std::sync::LazyLock;

/// Dungeons of two blocks, which a vault must most often be carved into: from three blocks every dungeon has a room
/// off its way to wall off.
static PAIRS: LazyLock<Vec<Dungeon>> = LazyLock::new(|| {
    (0..1000_u32)
        .map(|seed| {
            Dungeon::forge_within(seed.wrapping_mul(2_654_435_761), STYLES[seed as usize % STYLES.len()], (2, 2))
        })
        .collect()
});

/// The cells a walk from the way in reaches with a room's cells shut, walked here apart from the forge's own check.
fn reached_without(dungeon: &Dungeon, room: usize) -> Vec<bool> {
    let mut reached = vec![false; dungeon.cells.len()];
    let mut todo = std::collections::VecDeque::from([dungeon.way_in.cell]);
    reached[dungeon.way_in.cell] = true;
    while let Some(cell) = todo.pop_front() {
        for next in dungeon.walk_from(cell) {
            if !reached[next] && dungeon.room_at(next) != Some(room) {
                reached[next] = true;
                todo.push_back(next);
            }
        }
    }
    reached
}

#[test]
fn every_dungeon_hides_a_vault_whose_walls_fill_its_doorways_and_whose_walling_leaves_every_other_room_reached() {
    for (seed, dungeon) in DUNGEONS.iter().enumerate() {
        let hidden = dungeon.hidden.unwrap_or_else(|| panic!("dungeon {seed} hides a vault"));
        assert!(dungeon.vaults.contains(&hidden), "{seed}: the hidden room is one of the vaults");
        assert!(hidden != dungeon.way_in.room && hidden != dungeon.end(), "{seed}: never the way in's or the end");
        let reached = reached_without(dungeon, hidden);
        // A Chasm's floor is reached by a fall alone, walled or not.
        let walked = |(number, room): &(usize, &crate::Room)| *number != hidden && room.walk != u32::MAX;
        for (number, room) in dungeon.rooms.iter().enumerate().filter(walked) {
            assert!(room.cells.iter().any(|&cell| reached[cell]), "{seed}: room {number} reached with it walled");
        }
        let doorways: Vec<_> =
            dungeon.frames.iter().filter(|frame| dungeon.room_at(frame.cell) == Some(hidden)).collect();
        let walls = dungeon.hidden_walls();
        assert!(!walls.is_empty(), "{seed}: a wall at least");
        assert_eq!(walls.len(), doorways.len(), "{seed}: a wall in each doorway");
        for (wall, frame) in walls.iter().zip(&doorways) {
            let [min_x, min_y, max_x, max_y, bottom, top] = *wall;
            let (across, deep) = if frame.side.unit()[0] == 0.0 {
                (max_x - min_x, max_y - min_y)
            } else {
                (max_y - min_y, max_x - min_x)
            };
            assert!((across - 2.0 * DOORWAY_HALF_M).abs() < 1e-9, "{seed}: from jamb to jamb");
            assert!((deep - JAMB_DEPTH_M).abs() < 1e-9, "{seed}: as deep as the jambs");
            assert!((bottom - dungeon.floor_of(frame.cell)).abs() < 1e-9 && (top - bottom - frame.height).abs() < 1e-9);
            // It stands past the room's edge, in the corridor, where the jambs stand.
            let [x, y] = dungeon.centre(frame.cell);
            let [dx, dy] = frame.side.unit();
            let (edge_x, edge_y) = (x + dx * CELL_M / 2.0, y + dy * CELL_M / 2.0);
            let middle = [(min_x + max_x) / 2.0, (min_y + max_y) / 2.0];
            let past = (middle[0] - edge_x) * dx + (middle[1] - edge_y) * dy;
            assert!((past - JAMB_DEPTH_M / 2.0).abs() < 1e-9, "{seed}: on the corridor's side");
        }
    }
}

#[test]
fn where_no_room_can_be_walled_off_a_small_vault_is_carved_one_cell_from_a_room_in_a_ring_of_rock() {
    let mut carved = 0;
    for dungeon in PAIRS.iter() {
        let Some(hidden) = dungeon.hidden else { continue };
        let room = &dungeon.rooms[hidden];
        // A carved vault's one doorway opens onto one cell of corridor whose far side is another room.
        let doorways: Vec<_> =
            dungeon.frames.iter().filter(|frame| dungeon.room_at(frame.cell) == Some(hidden)).collect();
        let [frame] = doorways[..] else { continue };
        let Some(corridor) = dungeon.beside(frame.cell, frame.side) else { continue };
        let Some(host) = dungeon.beside(corridor, frame.side).and_then(|next| dungeon.room_at(next)) else { continue };
        carved += 1;
        // Beside a room but the way in's and the end, or one of those two where no other room has room for it.
        assert!(host != hidden);
        let last_resort = host == dungeon.way_in.room || host == dungeon.end();
        let rooms = dungeon.rooms.len() - dungeon.alcoves.len();
        assert!(!last_resort || rooms <= 4, "the way in's or the end's in a dungeon of few rooms alone");
        assert!(room.width * room.depth <= 4 && room.cells.len() == room.width * room.depth);
        // Rock all round it but the corridor.
        for &cell in &room.cells {
            for side in SIDES {
                let next = dungeon.beside(cell, side).expect("inside the grid");
                let own = dungeon.room_at(next) == Some(hidden);
                assert!(own || next == corridor || dungeon.cells[next] == Cell::Rock, "a rock cell round it");
            }
        }
    }
    assert!((20..=60).contains(&carved), "{carved} dungeons carve their hidden vault");
}

#[test]
fn every_way_out_of_the_hidden_vault_is_a_framed_doorway_its_walls_fill() {
    for (seed, dungeon) in DUNGEONS.iter().enumerate() {
        let hidden = dungeon.hidden.expect("hidden");
        for &cell in &dungeon.rooms[hidden].cells {
            for next in dungeon.walk_from(cell).filter(|&next| dungeon.room_at(next) != Some(hidden)) {
                let framed = dungeon
                    .frames
                    .iter()
                    .any(|frame| frame.cell == cell && dungeon.beside(cell, frame.side) == Some(next));
                assert!(framed, "{seed}: a way out of the vault at {cell} to {next} with no doorway");
            }
        }
    }
}
