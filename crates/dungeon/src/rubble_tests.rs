//! The rubble's laws over the 2000 dungeons: where it lies, that every room stays reached, and that each heap is the
//! block's longest shortcut, weighed against every cell the rules allow by a walk of its own.

use crate::descent_tests::DUNGEONS;
use crate::dungeon_tests::square_of;
use crate::{CELL_M, Cell, Dungeon, RUBBLE_HIGH_M, SIDES};

/// Each cell's walk from the way in, the rooms `shut` and the cells `closed` walked round.
fn steps(dungeon: &Dungeon, shut: &[usize], closed: &[usize]) -> Vec<u32> {
    let mut steps = vec![u32::MAX; dungeon.cells.len()];
    let mut todo = std::collections::VecDeque::from([dungeon.way_in.cell]);
    steps[dungeon.way_in.cell] = 0;
    while let Some(cell) = todo.pop_front() {
        for next in dungeon.walk_from(cell) {
            let blocked = closed.contains(&next) || dungeon.room_at(next).is_some_and(|room| shut.contains(&room));
            if steps[next] == u32::MAX && !blocked {
                steps[next] = steps[cell] + 1;
                todo.push_back(next);
            }
        }
    }
    steps
}

/// Each room's walk by `steps`.
fn walks(dungeon: &Dungeon, steps: &[u32]) -> Vec<u32> {
    dungeon.rooms.iter().map(|room| room.cells.iter().map(|&cell| steps[cell]).min().unwrap_or(u32::MAX)).collect()
}

/// The most closing `cell` lengthens a room's walk by, none where a room is lost: the rooms `shut` and `closed`, whose
/// walks are `before`.
fn lengthened(dungeon: &Dungeon, (shut, closed): (&[usize], &[usize]), before: &[u32], cell: usize) -> Option<u32> {
    let mut more = closed.to_vec();
    more.push(cell);
    let after = walks(dungeon, &steps(dungeon, shut, &more));
    let rooms = (0..dungeon.rooms.len()).filter(|room| !shut.contains(room) && before[*room] != u32::MAX);
    rooms
        .map(|room| (after[room] != u32::MAX).then(|| after[room] - before[room]))
        .try_fold(0, |most, each| Some(most.max(each?)))
}

/// Whether rubble may lie in a cell by the rules: a corridor's off the main way, no flight's or space's landing, no
/// warren's, walled by rock and corridor alone, no torch's or fixture's.
fn allowed(dungeon: &Dungeon, cell: usize) -> bool {
    let plane = dungeon.plane();
    let landing = |at: usize| {
        dungeon
            .stairs
            .iter()
            .any(|stair| at == stair.upper * plane + stair.top || at == (stair.upper + 1) * plane + stair.bottom)
            || dungeon.spaces.iter().any(|space| at == space.entry || at == space.exit)
    };
    let block = dungeon.squares.iter().position(|&square| square == square_of(dungeon, cell)).expect("a block");
    let walled = SIDES
        .into_iter()
        .filter_map(|side| dungeon.beside(cell, side))
        .all(|next| matches!(dungeon.cells[next], Cell::Rock | Cell::Corridor) && !landing(next));
    dungeon.cells[cell] == Cell::Corridor
        && !dungeon.main_way.contains(&cell)
        && !landing(cell)
        && !dungeon.warrens.contains(&(block, dungeon.storey_of(cell)))
        && walled
        && dungeon.torches.iter().all(|torch| dungeon.cell_at(torch.at) != cell)
        && dungeon.fixtures.iter().all(|fixture| dungeon.cell_at(fixture.at) != cell)
}

#[test]
fn rubble_fills_a_corridor_cell_the_rules_allow_one_a_block_at_most_to_two_point_four_metres() {
    let (mut heaps, mut blocks) = (0, 0);
    for dungeon in DUNGEONS.iter() {
        blocks += dungeon.squares.len();
        for (number, &cell) in dungeon.rubble.iter().enumerate() {
            assert!(allowed(dungeon, cell), "a cell the rules allow");
            let square = square_of(dungeon, cell);
            assert!(dungeon.rubble[..number].iter().all(|&other| square_of(dungeon, other) != square), "one a block");
            let [x, y] = dungeon.centre(cell);
            let floor = dungeon.floor_of(cell);
            let half = CELL_M / 2.0;
            assert_eq!(
                dungeon.rubble_box(cell),
                [x - half, y - half, x + half, y + half, floor, floor + RUBBLE_HIGH_M]
            );
            heaps += 1;
        }
    }
    let share = heaps as f64 / blocks as f64;
    assert!((0.12..0.3).contains(&share), "{heaps} heaps in {blocks} blocks: {share}");
}

#[test]
fn all_the_rubble_standing_every_room_is_still_reached_and_each_heap_lengthens_a_walk() {
    for dungeon in DUNGEONS.iter() {
        let shut: Vec<usize> = dungeon.hidden.iter().chain(&dungeon.alcoves).copied().collect();
        for (number, &cell) in dungeon.rubble.iter().enumerate() {
            let closed = &dungeon.rubble[..number];
            let before = walks(dungeon, &steps(dungeon, &shut, closed));
            let longer = lengthened(dungeon, (&shut, closed), &before, cell);
            assert!(longer.is_some_and(|longer| longer > 0), "a shortcut that loses no room: {longer:?}");
        }
        let open = walks(dungeon, &steps(dungeon, &shut, &[]));
        let blocked = walks(dungeon, &steps(dungeon, &shut, &dungeon.rubble));
        for room in (0..dungeon.rooms.len()).filter(|room| !shut.contains(room) && open[*room] != u32::MAX) {
            assert!(blocked[room] != u32::MAX, "room {room} still reached");
        }
    }
}

#[test]
fn each_heap_is_its_blocks_longest_shortcut_the_lowest_cell_of_those_as_long() {
    for dungeon in DUNGEONS.iter().take(60) {
        let shut: Vec<usize> = dungeon.hidden.iter().chain(&dungeon.alcoves).copied().collect();
        let mut closed: Vec<usize> = Vec::new();
        for &square in &dungeon.squares {
            let before = walks(dungeon, &steps(dungeon, &shut, &closed));
            let cells =
                (0..dungeon.cells.len()).filter(|&cell| square_of(dungeon, cell) == square && allowed(dungeon, cell));
            let mut best: Option<(u32, usize)> = None;
            for cell in cells {
                let longer = lengthened(dungeon, (&shut, &closed), &before, cell);
                let Some(longer) = longer.filter(|&longer| longer > 0) else { continue };
                if best.is_none_or(|(most, _)| longer > most) {
                    best = Some((longer, cell));
                }
            }
            let laid = dungeon.rubble.iter().copied().find(|&cell| square_of(dungeon, cell) == square);
            assert_eq!(laid, best.map(|(_, cell)| cell), "the block's longest, the lowest of those as long");
            closed.extend(laid);
        }
    }
}
