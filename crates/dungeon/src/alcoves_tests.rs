//! The secret alcoves' laws over the 2000 dungeons and 300 Elite Dungeons, and none in 600 passages' zones.

use crate::descent_tests::DUNGEONS;
use crate::{Cell, Dungeon, PASSAGE_STYLES, SIDES, STYLES};
use std::sync::LazyLock;

static OTHERS: LazyLock<Vec<Dungeon>> = LazyLock::new(|| {
    (0..300_u32).map(|seed| Dungeon::forge_elite(seed, STYLES[seed as usize % STYLES.len()])).collect()
});

#[test]
fn a_passages_zone_lays_no_alcove_collapse_or_rubble_as_its_room_stands_none() {
    let (mut rooms, mut corridors) = (0, 0);
    for seed in 0..600_u32 {
        let style = PASSAGE_STYLES[seed as usize % 2];
        let passage = Dungeon::forge_storeys(seed.wrapping_mul(2_654_435_761), style, crate::BLOCKS, 1);
        assert!(passage.alcoves.is_empty() && passage.collapses.is_empty() && passage.rubble.is_empty(), "{seed}");
        rooms += passage.rooms.len();
        corridors += passage.cells.iter().filter(|cell| matches!(cell, Cell::Corridor)).count();
    }
    assert!(rooms > 3000 && corridors > 3000, "{rooms} rooms, {corridors} corridor cells that could hold them");
}

/// How many alcoves a dungeon of so many blocks holds.
const fn wanted(blocks: usize) -> usize {
    if blocks > 3 { 2 } else { 1 }
}

/// An alcove's one doorway: its frame, the corridor cell past it and the host room's cell past that.
fn doorway(dungeon: &Dungeon, alcove: usize) -> (crate::Frame, usize, usize) {
    let frames: Vec<&crate::Frame> =
        dungeon.frames.iter().filter(|frame| dungeon.room_at(frame.cell) == Some(alcove)).collect();
    let [frame] = frames[..] else { panic!("one doorway, not {}", frames.len()) };
    let corridor = dungeon.beside(frame.cell, frame.side).expect("its corridor");
    let host = dungeon.beside(corridor, frame.side).expect("its room's cell");
    (*frame, corridor, host)
}

#[test]
fn a_dungeon_of_up_to_three_blocks_holds_one_alcove_a_longer_one_two_off_rooms_of_their_own() {
    let (mut laid, mut wants) = (0, 0);
    for dungeon in DUNGEONS.iter().chain(OTHERS.iter()) {
        let want = wanted(dungeon.squares.len());
        assert!(dungeon.alcoves.len() <= want);
        laid += dungeon.alcoves.len();
        wants += want;
        let hosts: Vec<usize> = dungeon.alcoves.iter().map(|&alcove| doorway(dungeon, alcove).2).collect();
        let rooms: Vec<Option<usize>> = hosts.iter().map(|&cell| dungeon.room_at(cell)).collect();
        assert!(rooms.windows(2).all(|pair| pair[0] != pair[1]), "each off a room of its own");
    }
    let share = laid as f64 / wants as f64;
    assert!(share > 0.96, "{laid} of {wants} alcoves carved: {share}");
}

#[test]
fn an_alcove_is_carved_off_a_cell_a_doorway_is_in_already_where_one_may_be_so_its_room_keeps_its_chests_places() {
    let (mut kept, mut carved) = (0, 0);
    for dungeon in DUNGEONS.iter().chain(OTHERS.iter()) {
        for &alcove in &dungeon.alcoves {
            let (frame, _, host_cell) = doorway(dungeon, alcove);
            let before = SIDES.into_iter().filter(|&side| side != frame.side.opposite());
            let framed = |side| dungeon.frames.iter().any(|other| other.cell == host_cell && other.side == side);
            kept += usize::from(before.into_iter().any(framed));
            carved += 1;
        }
    }
    // A hand-built chamber takes a storey of rooms whole, so a little more often no doorway's cell is left to it.
    let share = kept as f64 / carved as f64;
    assert!(share > 0.85, "{kept} of {carved} alcoves off a doorway's cell: {share}");
}

#[test]
fn an_alcove_is_one_cell_in_rock_one_cell_of_corridor_off_a_room_shut_by_a_cracked_wall_and_lit_by_a_torch() {
    for dungeon in DUNGEONS.iter().chain(OTHERS.iter()) {
        for &alcove in &dungeon.alcoves {
            let found = &dungeon.rooms[alcove];
            assert_eq!((found.width, found.depth, found.cells.len()), (1, 1, 1), "one cell");
            let cell = found.cells[0];
            let (frame, corridor, host_cell) = doorway(dungeon, alcove);
            assert_eq!(dungeon.cells[corridor], Cell::Corridor);
            for side in SIDES.into_iter().filter(|&side| side != frame.side) {
                assert!(
                    dungeon.beside(cell, side).is_none_or(|next| dungeon.cells[next] == Cell::Rock),
                    "rock round it"
                );
            }
            let host = dungeon.room_at(host_cell).expect("a room's cell");
            assert!(host != dungeon.way_in.room && host != dungeon.end(), "never off the way in's or the end");
            assert!(!dungeon.vaults.contains(&host) && dungeon.hidden != Some(host), "never off a vault");
            assert!(
                !dungeon.chest_rooms.contains(&host) && !dungeon.set_apart(host) && !dungeon.alcoves.contains(&host)
            );
            assert_eq!((found.purpose, &found.name), (dungeon.rooms[host].purpose, &dungeon.rooms[host].name));
            assert_eq!(dungeon.walls_of(alcove).len(), 1, "a cracked wall in its doorway");
            assert!(dungeon.alcove_walls().iter().any(|&(_, shut)| shut == alcove));
            assert!(dungeon.torches.iter().any(|torch| dungeon.cell_at(torch.at) == cell), "a torch of its own");
            assert!(found.walk == dungeon.rooms[host].walk + 2, "two cells past its room");
            // Its room's cell stands nothing, its wall no torch, and no set piece beside it.
            assert!(dungeon.props.iter().all(|prop| dungeon.cell_at(prop.middle()) != host_cell));
            let back = frame.side.opposite();
            assert!(dungeon.torches.iter().all(|torch| torch.wall != back || dungeon.cell_at(torch.at) != host_cell));
            // No flight runs over or under it.
            let plane = dungeon.plane();
            for stair in &dungeon.stairs {
                let line: Vec<usize> = [stair.top, stair.bottom].into_iter().chain(stair.cells).collect();
                assert!(!line.contains(&(cell % plane)) && !line.contains(&(corridor % plane)));
            }
        }
    }
}
