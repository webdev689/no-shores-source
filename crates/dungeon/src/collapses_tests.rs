//! The collapses' laws over the 2000 dungeons, 600 passages' and 300 Elite Dungeons: where each stands, what it
//! strikes, the way it falls and the floor it crushes. Each share's bounds were set from what they measured.

use crate::descent_tests::DUNGEONS;
use crate::{
    CELL_M, Collapse, Dungeon, Falls, PASSAGE_STYLES, PILLAR_CRUSH_HALF_M, PILLAR_HALF_M, RING_HALF_M, RING_OVER_M,
    RING_TALL_M, SIDES, SLAB_DEEP_M, SLAB_HIGH_M, STYLES, Shape, Side, storey_floor,
};
use std::sync::LazyLock;

/// The passages' dungeons, one storey deep, and the Elite Dungeons, with their arenas.
static OTHERS: LazyLock<Vec<Dungeon>> = LazyLock::new(|| {
    let passages = (0..600_u32).map(|seed| {
        Dungeon::forge_storeys(seed.wrapping_mul(2_654_435_761), PASSAGE_STYLES[seed as usize % 2], crate::BLOCKS, 1)
    });
    let elite = (0..300_u32).map(|seed| Dungeon::forge_elite(seed, STYLES[seed as usize % STYLES.len()]));
    passages.chain(elite).collect()
});

fn every() -> impl Iterator<Item = &'static Dungeon> {
    DUNGEONS.iter().chain(OTHERS.iter())
}

/// Whether two boxes meet across, more than touching.
fn meet(one: &[f64; 6], other: &[f64; 6]) -> bool {
    let gap = 1e-6;
    one[0] < other[2] - gap && other[0] < one[2] - gap && one[1] < other[3] - gap && other[1] < one[3] - gap
}

/// The cells a box covers across, on a storey.
fn cells_under(dungeon: &Dungeon, at: &[f64; 6], storey: usize) -> Vec<usize> {
    let span = |low: f64, high: f64| ((low + 1e-6) / CELL_M) as usize..=((high - 1e-6) / CELL_M) as usize;
    let mut cells = Vec::new();
    for y in span(at[1], at[3]) {
        for x in span(at[0], at[2]) {
            cells.push(storey * dungeon.plane() + y * dungeon.columns + x);
        }
    }
    cells
}

/// Whether a room's cell opens onto anything but its own room and rock.
fn opens(dungeon: &Dungeon, cell: usize) -> bool {
    let room = dungeon.room_at(cell);
    SIDES.into_iter().any(|side| {
        dungeon
            .beside(cell, side)
            .is_some_and(|next| dungeon.cells[next] != crate::Cell::Rock && dungeon.room_at(next) != room)
    })
}

#[test]
fn a_collapse_stands_in_a_room_the_walk_reaches_never_the_way_ins_the_ends_a_vaults_an_alcoves_a_spaces_or_an_arenas() {
    for dungeon in every() {
        for collapse in &dungeon.collapses {
            let room = collapse.room;
            assert!(room != dungeon.way_in.room && room != dungeon.end(), "never the way in's or the end");
            assert!(!dungeon.vaults.contains(&room) && dungeon.hidden != Some(room), "never a vault");
            assert!(!dungeon.alcoves.contains(&room) && !dungeon.set_apart(room), "never an alcove, space or arena");
            assert!(dungeon.rooms[room].walk != u32::MAX, "walked to");
        }
    }
}

#[test]
fn its_crushed_floor_is_its_rooms_own_reaches_no_doorway_and_meets_nothing_that_does_not_smash() {
    let mut crushed = 0;
    for dungeon in every() {
        let post = dungeon.nearest_middle(dungeon.end(), 1).first().copied();
        for (number, collapse) in dungeon.collapses.iter().enumerate() {
            let storey = dungeon.rooms[collapse.room].storey;
            let floor = storey_floor(storey);
            assert!((collapse.crushed[4] - floor).abs() < 1e-9, "on its storey's floor");
            for cell in cells_under(dungeon, &collapse.crushed, storey) {
                assert_eq!(dungeon.room_at(cell), Some(collapse.room), "its room's own floor");
                assert!(!opens(dungeon, cell), "no doorway's cell");
                assert!(cell != dungeon.way_in.cell && cell != dungeon.portal.cell && Some(cell) != post);
            }
            for prop in dungeon.props.iter().filter(|prop| !dungeon.smashes(prop)) {
                let Some([west, north, east, south, top]) = prop.solid else { continue };
                let same = dungeon.storey_under(top) == storey;
                assert!(
                    !same || !meet(&collapse.crushed, &[west, north, east, south, 0.0, 0.0]),
                    "a piece never smashed"
                );
            }
            let built = dungeon.fixtures.iter().filter_map(|fixture| fixture.solid);
            let landmarks = dungeon.landmarks.iter().flat_map(|placed| placed.solids.iter().copied());
            for [west, north, east, south, top] in built.chain(landmarks) {
                let same = dungeon.storey_under(top) == storey;
                assert!(
                    !same || !meet(&collapse.crushed, &[west, north, east, south, 0.0, 0.0]),
                    "a fixture's or set piece's"
                );
            }
            for (other, &[x, y, _]) in dungeon.pillars.iter().enumerate() {
                let half = PILLAR_HALF_M;
                let pillar = [x - half, y - half, x + half, y + half, 0.0, 0.0];
                assert!(collapse.pillar == Some(other) || !meet(&collapse.crushed, &pillar), "another pillar");
            }
            for later in &dungeon.collapses[number + 1..] {
                assert!(!meet(&collapse.crushed, &later.crushed), "two crushed floors apart");
            }
            crushed += 1;
        }
    }
    assert!(crushed > 0);
}

#[test]
fn a_pillar_falls_toward_its_rooms_middle_crushing_a_floor_as_long_as_it_is_tall_and_a_third_of_a_rooms_come_down() {
    let (mut fallen, mut inward) = (0, 0);
    for dungeon in every() {
        let pillars: Vec<&Collapse> = dungeon.collapses.iter().filter(|each| each.falls == Falls::Pillar).collect();
        for collapse in &pillars {
            let number = collapse.pillar.expect("its pillar");
            let [x, y, top] = dungeon.pillars[number];
            let floor = storey_floor(dungeon.rooms[collapse.room].storey);
            let half = PILLAR_HALF_M;
            assert_eq!(collapse.struck, [x - half, y - half, x + half, y + half, floor, top], "the pillar's box");
            let side = collapse.fall.expect("a way it falls");
            let [dx, dy] = side.unit();
            let along = if dx == 0.0 {
                collapse.crushed[3] - collapse.crushed[1]
            } else {
                collapse.crushed[2] - collapse.crushed[0]
            };
            let across = if dx == 0.0 {
                collapse.crushed[2] - collapse.crushed[0]
            } else {
                collapse.crushed[3] - collapse.crushed[1]
            };
            assert!((along - (top - floor + 2.0 * half)).abs() < 1e-9, "as long as it is tall, its foot with it");
            assert!((across - 2.0 * PILLAR_CRUSH_HALF_M).abs() < 1e-9);
            // Its far end lies the way it falls.
            let far = [x + dx * (top - floor), y + dy * (top - floor)];
            let inside = |value: f64, low: f64, high: f64| value >= low - 1e-9 && value <= high + 1e-9;
            assert!(
                inside(far[0], collapse.crushed[0], collapse.crushed[2])
                    && inside(far[1], collapse.crushed[1], collapse.crushed[3])
            );
            // Into the room: toward its middle, or along the line through it, as nearly always it can.
            let found = &dungeon.rooms[collapse.room];
            let middle = [
                (found.x as f64 + found.width as f64 / 2.0) * CELL_M,
                (found.y as f64 + found.depth as f64 / 2.0) * CELL_M,
            ];
            let toward = |side: Side| side.unit()[0] * (middle[0] - x) + side.unit()[1] * (middle[1] - y);
            inward += usize::from(toward(side) >= -1e-9);
            fallen += 1;
        }
        for room in 0..dungeon.rooms.len() {
            let own = pillars.iter().filter(|each| each.room == room).count();
            if own == 0 {
                continue;
            }
            let standing = dungeon.pillars.iter().filter(|&&[x, y, top]| {
                dungeon.room_at(dungeon.cell_at([x - CELL_M / 2.0, y - CELL_M / 2.0, top])) == Some(room)
            });
            assert!(own <= (standing.count() / 3).max(1), "a third of its pillars, one at least");
            assert!(
                dungeon.collapses.iter().all(|each| each.room != room || each.falls == Falls::Pillar),
                "one kind a room"
            );
        }
    }
    // About 95 in a hundred over any few thousand dungeons, a share or so either way.
    assert!(fallen > 0 && inward as f64 / fallen as f64 > 0.94, "{inward} of {fallen} toward the middle");
}

#[test]
fn a_chandelier_hangs_over_a_tall_hewn_rooms_middle_cell_its_ring_three_point_two_metres_up_and_falls_straight_down() {
    let mut hung = 0;
    for dungeon in every() {
        for collapse in dungeon.collapses.iter().filter(|each| each.falls == Falls::Chandelier) {
            let found = &dungeon.rooms[collapse.room];
            assert!(["crypt", "halls", "sanctum", "cells", "barrow"].contains(&dungeon.looks[found.look].key));
            assert!(found.width >= 5 && found.depth >= 5 && found.height >= 4.4 && found.shape != Shape::Cave);
            assert_eq!(collapse.fall, None, "straight down");
            let floor = storey_floor(found.storey);
            let [west, north, east, south, bottom, top] = collapse.struck;
            assert!((east - west - 2.0 * RING_HALF_M).abs() < 1e-9 && (south - north - 2.0 * RING_HALF_M).abs() < 1e-9);
            assert!((bottom - floor - RING_OVER_M).abs() < 1e-9 && (top - bottom - RING_TALL_M).abs() < 1e-9);
            let cell = dungeon.cell_at([f64::midpoint(west, east), f64::midpoint(north, south), floor]);
            let [x, y] = dungeon.centre(cell);
            let square = [x - CELL_M / 2.0, y - CELL_M / 2.0, x + CELL_M / 2.0, y + CELL_M / 2.0];
            assert!(
                collapse.crushed[..4].iter().zip(square).all(|(one, other)| (one - other).abs() < 1e-9),
                "its cell"
            );
            assert!((f64::midpoint(west, east) - x).abs() < 1e-9 && (f64::midpoint(north, south) - y).abs() < 1e-9);
            assert!(!dungeon.under_landmark(cell));
            let touched = dungeon.pillars.iter().any(|&[px, py, _]| {
                (px - x).abs() < CELL_M / 2.0 + PILLAR_HALF_M && (py - y).abs() < CELL_M / 2.0 + PILLAR_HALF_M
            });
            assert!(!touched, "no pillar touches its cell");
            assert_eq!(dungeon.collapses.iter().filter(|each| each.room == collapse.room).count(), 1, "one a room");
            hung += 1;
        }
    }
    assert!(hung > 0);
}

#[test]
fn a_leaning_wall_or_a_scaffold_stands_against_a_straight_rock_wall_a_cell_long_and_falls_away_from_it() {
    let (mut masonry, mut scaffolds) = (0, 0);
    for dungeon in every() {
        for collapse in dungeon.collapses.iter().filter(|each| matches!(each.falls, Falls::Masonry | Falls::Scaffold)) {
            let found = &dungeon.rooms[collapse.room];
            let rough = matches!(dungeon.looks[found.look].key, "caverns" | "mines");
            assert_eq!(collapse.falls == Falls::Scaffold, rough, "a scaffold in the caverns and the mines");
            assert!(found.width >= 4 && found.depth >= 4);
            let fall = collapse.fall.expect("away from its wall");
            let wall = fall.opposite();
            let floor = storey_floor(found.storey);
            let cell = dungeon.cell_at(collapse.struck_middle());
            assert_eq!(dungeon.room_at(cell), Some(collapse.room));
            let rock = |at: usize| dungeon.beside(at, wall).is_none_or(|next| dungeon.cells[next] == crate::Cell::Rock);
            assert!(rock(cell), "against rock");
            for along in [wall.clockwise(), wall.clockwise().opposite()] {
                let next = dungeon.beside(cell, along).expect("a cell beside");
                assert!(dungeon.room_at(next) == Some(collapse.room) && rock(next), "a wall running on both ways");
            }
            let [x, y] = dungeon.centre(cell);
            let [dx, dy] = wall.unit();
            let face = [x + dx * CELL_M / 2.0, y + dy * CELL_M / 2.0];
            let [west, north, east, south, bottom, top] = collapse.struck;
            let (deep, long) = if dx == 0.0 { (south - north, east - west) } else { (east - west, south - north) };
            assert!(
                (deep - SLAB_DEEP_M).abs() < 1e-9
                    && (long - CELL_M).abs() < 1e-9
                    && (top - bottom - SLAB_HIGH_M).abs() < 1e-9
            );
            assert!((bottom - floor).abs() < 1e-9);
            let touches_face = if dx == 0.0 {
                [north, south].iter().any(|&edge| (edge - face[1]).abs() < 1e-9)
            } else {
                [west, east].iter().any(|&edge| (edge - face[0]).abs() < 1e-9)
            };
            assert!(touches_face, "against its wall");
            let [low_x, low_y, high_x, high_y, _, _] = collapse.crushed;
            let (out, wide) =
                if dx == 0.0 { (high_y - low_y, high_x - low_x) } else { (high_x - low_x, high_y - low_y) };
            assert!((out - SLAB_HIGH_M).abs() < 1e-9 && (wide - CELL_M).abs() < 1e-9, "out as far as it is high");
            assert!(
                dungeon.torches.iter().all(|torch| torch.wall != wall || dungeon.cell_at(torch.at) != cell),
                "no torch"
            );
            assert!(
                dungeon
                    .props
                    .iter()
                    .all(|prop| dungeon.cell_at(prop.middle()) != cell && dungeon.cell_at(prop.at) != cell)
            );
            assert!(dungeon.fixtures.iter().all(|fixture| dungeon.cell_at(fixture.at) != cell));
            if rough { scaffolds += 1 } else { masonry += 1 }
        }
    }
    assert!(masonry > 0 && scaffolds > 0, "{masonry} walls, {scaffolds} scaffolds");
}

#[test]
fn about_every_room_that_can_hold_a_collapse_holds_one_of_each_kind_now_and_then() {
    let (mut rooms, mut holding) = (0, 0);
    let mut kinds = [0; 4];
    for dungeon in DUNGEONS.iter() {
        for room in 0..dungeon.rooms.len() {
            let off = room == dungeon.way_in.room
                || room == dungeon.end()
                || dungeon.vaults.contains(&room)
                || dungeon.alcoves.contains(&room)
                || dungeon.set_apart(room);
            if off || dungeon.rooms[room].width < 4 || dungeon.rooms[room].depth < 4 {
                continue;
            }
            rooms += 1;
            holding += usize::from(dungeon.collapses.iter().any(|each| each.room == room));
        }
        for collapse in &dungeon.collapses {
            kinds[collapse.falls as usize] += 1;
        }
    }
    let share = holding as f64 / rooms as f64;
    assert!(share > 0.6, "{holding} of {rooms} rooms four cells each way or more hold one: {share}");
    assert!(kinds.iter().all(|&count| count > 100), "{kinds:?}");
}
