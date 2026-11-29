//! The pots, urns and barrels a dungeon's rooms stand, as Zelda's and Diablo's do: a few in a cluster in a corner of
//! a room, clay in the crypts, the sanctums and the barrows, barrels in the mines, and each other style a mix, never on
//! a doorway's cell or the way's, nor in the way in's, the end's (the Court's), a seal's or a vault's room. Each is a
//! solid of the room's ground and breaks as a light prop does (`breakables.rs`).

use crate::dungeon_ground::DungeonGround;
use crate::dungeon_ground::breakables::Kind;
use dungeon::{CELL_M, Cell, Dungeon, SIDES, Side};

/// A pot's, an urn's and a barrel's half-width and height (m).
pub const POT: [f64; 2] = [0.2, 0.5];
pub const URN: [f64; 2] = [0.26, 0.78];
pub const BARREL: [f64; 2] = [0.3, 0.9];
/// How far a cluster's first piece stands off each of its corner's walls, and the gap between two pieces (m).
const OFF_WALL_M: f64 = 0.12;
const GAP_M: f64 = 0.06;
/// A room stands a cluster for each so many of its cells, at least one and at most `MOST_CLUSTERS`; a cluster holds
/// one to three.
const CELLS_A_CLUSTER: usize = 9;
const MOST_CLUSTERS: usize = 3;
/// How far a piece keeps clear of every rock and solid but its own cluster's, so a body passes round it (m).
const CLEAR_M: f64 = 0.1;

/// What a style's rooms stand, by its key: its pieces drawn in turn by a cell's hash.
fn kinds_of(style: &str) -> &'static [(Kind, [f64; 2])] {
    match style {
        "crypt" | "sanctum" | "barrow" => &[(Kind::Clay, POT), (Kind::Clay, URN), (Kind::Clay, POT)],
        "mines" => &[(Kind::Barrel, BARREL), (Kind::Barrel, BARREL), (Kind::Clay, POT)],
        "halls" | "cells" => &[(Kind::Barrel, BARREL), (Kind::Clay, POT), (Kind::Barrel, BARREL)],
        _ => &[(Kind::Clay, POT), (Kind::Clay, URN), (Kind::Barrel, BARREL)],
    }
}

/// A cell's hash below `count`, the same on every machine: taken whole in 64 bits before it is cut to a `usize`, which
/// the page's WebAssembly holds in 32.
fn hash(cell: usize, nth: usize, count: usize) -> usize {
    let whole = (cell as u64).wrapping_mul(2_654_435_761).wrapping_add(nth as u64 * 40_503) >> 7;
    (whole % count.max(1) as u64) as usize
}

/// The pieces a dungeon's rooms stand, each its kind and its box (min x, min y, max x, max y, bottom, top), clear of
/// the ground's rock and solids, of each other and of `kept` rooms.
pub(crate) fn pots_of(dungeon: &Dungeon, ground: &DungeonGround, kept: &[usize]) -> Vec<(Kind, [f64; 6])> {
    let mut laid: Vec<(Kind, [f64; 6])> = Vec::new();
    for (number, room) in dungeon.rooms.iter().enumerate() {
        let shut = number == dungeon.way_in.room || number == dungeon.end() || dungeon.vaults.contains(&number);
        if shut || kept.contains(&number) {
            continue;
        }
        let kinds = kinds_of(dungeon.looks[room.look].key);
        let wanted = (room.cells.len() / CELLS_A_CLUSTER).clamp(1, MOST_CLUSTERS);
        let mut clusters = 0;
        for &cell in &room.cells {
            if clusters == wanted {
                break;
            }
            let Some((one, other)) = corner_of(dungeon, cell) else { continue };
            let count = 1 + hash(cell, 0, 3);
            let pieces = cluster(dungeon, cell, (one, other), count, kinds);
            let storey = dungeon.storey_of(cell);
            let clear = |at: &[f64; 6], so_far: &[(Kind, [f64; 6])]| {
                let middle = [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3])];
                let half = (at[2] - at[0]) / 2.0;
                ground.clear_between(middle, middle, half + CLEAR_M, storey)
                    && so_far.iter().all(|(_, other)| apart(at, other) >= CLEAR_M)
            };
            let fits: Vec<(Kind, [f64; 6])> = pieces.into_iter().filter(|(_, at)| clear(at, &laid)).collect();
            if !fits.is_empty() {
                laid.extend(fits);
                clusters += 1;
            }
        }
    }
    laid
}

/// How far apart two boxes lie across, 0 where they meet.
fn apart(one: &[f64; 6], other: &[f64; 6]) -> f64 {
    let gap = |low: f64, high: f64, low_other: f64, high_other: f64| (low_other - high).max(low - high_other).max(0.0);
    libm::hypot(gap(one[0], one[2], other[0], other[2]), gap(one[1], one[3], other[1], other[3]))
}

/// A room's cell that is a corner: rock on two sides that meet, no doorway on it, not the way in's, the portal's nor
/// the main way's; the two sides.
fn corner_of(dungeon: &Dungeon, cell: usize) -> Option<(Side, Side)> {
    let busy = dungeon.frames.iter().any(|frame| frame.cell == cell)
        || cell == dungeon.way_in.cell
        || cell == dungeon.portal.cell
        || dungeon.main_way.contains(&cell)
        || dungeon.holds_solid(cell);
    if busy {
        return None;
    }
    let rock = |side: Side| dungeon.beside(cell, side).is_none_or(|next| dungeon.cells[next] == Cell::Rock);
    SIDES.into_iter().find_map(|side| (rock(side) && rock(side.clockwise())).then_some((side, side.clockwise())))
}

/// A cluster of `count` in a cell's corner between sides `one` and `other`: the first off both walls, the next along
/// `one`'s wall, the third along `other`'s, each its kind drawn from `kinds` by the cell's hash.
fn cluster(
    dungeon: &Dungeon,
    cell: usize,
    (one, other): (Side, Side),
    count: usize,
    kinds: &[(Kind, [f64; 2])],
) -> Vec<(Kind, [f64; 6])> {
    let [middle_x, middle_y] = dungeon.centre(cell);
    let floor = dungeon.floor_of(cell);
    let [one_x, one_y] = one.unit();
    let [other_x, other_y] = other.unit();
    let corner = [middle_x + (one_x + other_x) * CELL_M / 2.0, middle_y + (one_y + other_y) * CELL_M / 2.0];
    (0..count)
        .map(|nth| {
            let (kind, [half, tall]) = kinds[hash(cell, nth + 1, kinds.len())];
            let off = OFF_WALL_M + half;
            // Along the wall away from the corner, the second along `other`'s wall, the third along `one`'s.
            let further = if nth == 0 { 0.0 } else { 2.0 * half + GAP_M + 0.2 };
            let (along_one, along_other) = match nth {
                1 => (off + further, off),
                2 => (off, off + further),
                _ => (off, off),
            };
            let x = corner[0] - one_x * along_one - other_x * along_other;
            let y = corner[1] - one_y * along_one - other_y * along_other;
            (kind, [x - half, y - half, x + half, y + half, floor, floor + tall])
        })
        .collect()
}

#[cfg(test)]
#[test]
fn a_cells_hash_is_cut_below_its_count_before_it_is_a_usize_so_32_bits_draw_alike() {
    // A cell past 207 hashes past 2^32 before the cut: on 32 bits a `usize` would wrap first and draw another.
    for cell in [208, 5_000, 40_000] {
        for count in [2, 3] {
            let whole = (cell as u64).wrapping_mul(2_654_435_761) >> 7;
            assert!(whole > u64::from(u32::MAX), "{cell} hashes past 32 bits");
            assert_eq!(hash(cell, 0, count) as u64, whole % count as u64);
        }
    }
}
