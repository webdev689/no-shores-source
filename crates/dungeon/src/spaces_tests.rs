//! The great spaces' laws over the 2000 test dungeons: where they stand, how deep, their cells and open air, their
//! landings, their ledges, the walk over them, and the lights kept out of their ledges. That a body crosses each one is
//! shown in the room's own tests, by a body run over its ledges.

use crate::descent_tests::DUNGEONS;
use crate::{
    BLOCK_CELLS, BLOCK_M, CELL_M, Cell, Dungeon, Kind, LEDGE_THICK_M, LINTEL_M, Lit, PASSAGE_STYLES, SPACE_ROOF_M,
    SPACE_STOREYS_LEAST, STYLES, Space, SpaceKind, storey_floor,
};

/// A space's block's west and north edges (m).
fn origin(dungeon: &Dungeon, space: &Space) -> (f64, f64) {
    let (column, row) = dungeon.squares[space.block];
    (column as f64 * BLOCK_M, row as f64 * BLOCK_M)
}

/// The storey a space's block holds at its bottom, where its floor room stands.
fn bottom(dungeon: &Dungeon, space: &Space) -> usize {
    dungeon.block_storeys[space.block] - 1
}

#[test]
fn the_block_before_the_last_is_a_space_as_deep_as_the_dungeon_and_in_five_the_one_after_the_way_ins_too() {
    let mut kinds = [0; 4];
    for dungeon in DUNGEONS.iter() {
        let blocks: Vec<usize> = dungeon.spaces.iter().map(|space| space.block).collect();
        let count = dungeon.squares.len();
        let want = if count == 5 { vec![1, 3] } else { vec![count - 2] };
        assert_eq!(blocks, want, "the block before the last, and in five the one after the way in's");
        let deepest = dungeon.block_storeys.iter().copied().max().unwrap();
        assert!(deepest >= SPACE_STOREYS_LEAST);
        for space in &dungeon.spaces {
            assert_eq!(dungeon.block_storeys[space.block], deepest, "as deep as the dungeon");
            kinds[space.kind as usize] += 1;
            assert!(space.kind != SpaceKind::Shaft || space.block > 1, "never a Shaft from the way in's block");
            let square = dungeon.squares[space.block];
            assert!(
                dungeon.stairs.iter().all(|stair| crate::dungeon_tests::square_of(dungeon, stair.top) != square),
                "no flight"
            );
        }
    }
    let total: usize = kinds.iter().sum();
    // A Shaft is never after the way in's block, the one space of a dungeon of three.
    assert!(kinds.iter().all(|&count| count * 10 > total), "each kind often: {kinds:?}");
}

#[test]
fn a_passage_and_a_missions_way_lay_none() {
    for seed in 0..40 {
        let passage = Dungeon::forge_storeys(seed, PASSAGE_STYLES[seed as usize % 2], (3, 5), 1);
        assert!(passage.spaces.is_empty());
        let mission = Dungeon::forge_linear(seed, STYLES[0], STYLES[1], &[2, 5, 5, 3]);
        assert!(mission.spaces.is_empty());
    }
}

#[test]
fn a_space_is_its_floor_room_under_open_air_to_its_roof_in_a_rim_of_rock_opened_at_its_two_landings() {
    for dungeon in DUNGEONS.iter() {
        let plane = dungeon.plane();
        for space in &dungeon.spaces {
            let (column, row) = dungeon.squares[space.block];
            let (bottom, floor) = (bottom(dungeon, space), &dungeon.rooms[space.floor]);
            assert_eq!(floor.storey, bottom);
            assert_eq!((floor.width, floor.depth), (BLOCK_CELLS - 2, BLOCK_CELLS - 2));
            assert!(dungeon.in_space(space.floor));
            let (entry_storey, exit_storey) = match space.kind {
                SpaceKind::Chasm | SpaceKind::Crossing => (0, 0),
                SpaceKind::Descent => (0, bottom),
                SpaceKind::Shaft => (bottom, 0),
            };
            assert_eq!(dungeon.storey_of(space.entry), entry_storey, "{:?} entered", space.kind);
            assert_eq!(dungeon.storey_of(space.exit), exit_storey, "{:?} left", space.kind);
            for storey in 0..=bottom {
                for y in 0..BLOCK_CELLS {
                    for x in 0..BLOCK_CELLS {
                        let flat = (row * BLOCK_CELLS + y) * dungeon.columns + column * BLOCK_CELLS + x;
                        let cell = storey * plane + flat;
                        let rim = x == 0 || y == 0 || x == BLOCK_CELLS - 1 || y == BLOCK_CELLS - 1;
                        let want = if cell == space.entry || cell == space.exit {
                            Cell::Corridor
                        } else if rim {
                            Cell::Rock
                        } else if storey == bottom {
                            Cell::Room(u16::try_from(space.floor).unwrap())
                        } else {
                            Cell::Void
                        };
                        assert_eq!(dungeon.cells[cell], want, "storey {storey} cell ({x}, {y})");
                        if !rim {
                            // One span from the floor to the roof over the top storey.
                            let spans = dungeon.spans(flat);
                            let own = spans.iter().find(|span| span.storey == bottom).expect("its floor's span");
                            assert_eq!(own.floor, storey_floor(bottom));
                            assert!((own.ceiling - (storey_floor(0) + SPACE_ROOF_M)).abs() < 1e-9);
                        }
                    }
                }
            }
        }
    }
}

#[test]
fn the_walk_crosses_a_space_from_landing_to_landing_and_the_main_way_goes_over_each() {
    for dungeon in DUNGEONS.iter() {
        for space in &dungeon.spaces {
            assert!(dungeon.walk_from(space.entry).any(|next| next == space.exit));
            assert!(dungeon.walk_from(space.exit).any(|next| next == space.entry));
            let at = |cell: usize| dungeon.main_way.iter().position(|&way| way == cell);
            let (entry, exit) = (at(space.entry).expect("the way in"), at(space.exit).expect("the way out"));
            assert!(entry < exit, "in before out");
        }
    }
}

/// Whether two boxes overlap with any room inside both.
fn overlap(one: &[f64; 6], two: &[f64; 6]) -> bool {
    let apart = 1e-9;
    one[0] < two[2] - apart
        && two[0] < one[2] - apart
        && one[1] < two[3] - apart
        && two[1] < one[3] - apart
        && one[4] < two[5] - apart
        && two[4] < one[5] - apart
}

/// The gap between two ledges on the plane, edge to edge, 0 where they meet or overlap.
fn gap(one: &[f64; 6], two: &[f64; 6]) -> f64 {
    let across = (two[0] - one[2]).max(one[0] - two[2]).max(0.0);
    let down = (two[1] - one[3]).max(one[1] - two[3]).max(0.0);
    (across * across + down * down).sqrt()
}

#[test]
fn a_spaces_ledges_stand_inside_it_from_porch_to_porch_or_floor_none_in_another_each_a_leap_a_drop_or_a_climb_on() {
    let (mut leaps, mut drops) = (0, 0);
    for dungeon in DUNGEONS.iter() {
        for space in &dungeon.spaces {
            let (west, north) = origin(dungeon, space);
            // A Crossing's ledges as it stands open, its sections or floats among them.
            let ledges = &space.crossing_walk();
            assert!(ledges.len() >= 4, "{:?} of {} ledges", space.kind, ledges.len());
            let (top, floor) = (storey_floor(0), storey_floor(bottom(dungeon, space)));
            for ledge in ledges {
                assert!(ledge[0] >= west + CELL_M - 1e-9 && ledge[2] <= west + BLOCK_M - CELL_M + 1e-9, "inside");
                assert!(ledge[1] >= north + CELL_M - 1e-9 && ledge[3] <= north + BLOCK_M - CELL_M + 1e-9, "inside");
                // A Chasm's stones stand a little over or under its doorways' floor.
                let over = ledge[5] <= top + 0.4 + 1e-9;
                assert!(ledge[4] >= floor - 1e-9 && over && ledge[5] - ledge[4] >= LEDGE_THICK_M - 1e-9);
            }
            for (at, one) in ledges.iter().enumerate() {
                for two in &ledges[at + 1..] {
                    assert!(!overlap(one, two), "ledges apart");
                }
            }
            // The porches before the upper landings stand level with them, and a Descent's lowest and a Shaft's first
            // stand from the floor, within a drop or a climb of it.
            let [first, last] = [ledges[0], ledges[ledges.len() - 1]];
            match space.kind {
                SpaceKind::Chasm | SpaceKind::Crossing => assert!(first[5] == top && last[5] == top),
                SpaceKind::Descent => assert!(first[5] == top && last[4] == floor && last[5] - floor <= 3.0 + 1e-9),
                SpaceKind::Shaft => assert!(last[5] == top && first[4] == floor && first[5] - floor <= 3.0 + 1e-9),
            }
            for (at, pair) in ledges.windows(2).enumerate() {
                let (rise, apart) = (pair[1][5] - pair[0][5], gap(&pair[0], &pair[1]));
                // A Chasm's platform carries a body across its one gap (`platform_tests`).
                if space.platform.is_some_and(|platform| platform.after == at) {
                    continue;
                }
                if apart > 1e-9 {
                    leaps += 1;
                    assert!((0.8..=2.6).contains(&apart), "a leap of {apart} m");
                    assert!(rise.abs() <= 0.81, "a leap {rise} m up");
                } else {
                    drops += 1;
                    assert!(rise.abs() <= 3.0 + 1e-9, "a drop or a climb of {rise} m");
                    // The higher's face reaches under the lower's top, so it is climbed from there.
                    let (high, low) = if rise < 0.0 { (pair[0], pair[1]) } else { (pair[1], pair[0]) };
                    assert!(rise.abs() < 0.5 || high[4] <= low[5] - LEDGE_THICK_M + 1e-9, "a face to climb");
                }
            }
            // Nothing that comes down near the floor stands before a doorway there.
            let floor_door = match space.kind {
                SpaceKind::Chasm | SpaceKind::Crossing => None,
                SpaceKind::Descent => Some(space.exit),
                SpaceKind::Shaft => Some(space.entry),
            };
            if let Some(door) = floor_door {
                let beside = crate::SIDES.into_iter().filter_map(|side| dungeon.beside(door, side));
                let inner =
                    beside.into_iter().find(|&next| dungeon.room_at(next) == Some(space.floor)).expect("inside");
                let [x, y] = dungeon.centre(inner);
                let half = CELL_M / 2.0;
                let inside = [x - half, y - half, x + half, y + half, floor, floor + LINTEL_M];
                assert!(ledges.iter().all(|ledge| !overlap(ledge, &inside)), "a clear way in from the floor's doorway");
            }
        }
    }
    assert!(leaps > 1000 && drops > 1000, "{leaps} leaps, {drops} drops or climbs");
}

#[test]
fn no_light_stands_in_a_spaces_ledges_and_most_spaces_floors_keep_lights_on_their_walls() {
    let elite: Vec<Dungeon> =
        (0..300_u32).map(|seed| Dungeon::forge_elite(seed, STYLES[seed as usize % STYLES.len()])).collect();
    let (mut spaces, mut lit) = (0, 0);
    for dungeon in DUNGEONS.iter().chain(&elite) {
        for space in &dungeon.spaces {
            // The floors whose purpose lights its walls: crystals, fungus or lanterns.
            let lights = dungeon.rooms[space.floor].purpose.lights;
            if lights.iter().any(|light| matches!(light.lit, Lit::Walls { .. })) {
                spaces += 1;
                let on_floor = |at: [f64; 3]| dungeon.room_at(dungeon.cell_at(at)) == Some(space.floor);
                let on_walls = |kind: Kind| matches!(kind, Kind::Crystals | Kind::Fungus | Kind::Lantern);
                lit +=
                    usize::from(dungeon.fixtures.iter().any(|fixture| on_floor(fixture.at) && on_walls(fixture.kind)));
            }
            for fixture in &dungeon.fixtures {
                // A solid stands up from its storey's floor; a light with none is its flame alone.
                let body = match fixture.solid {
                    Some([min_x, min_y, max_x, max_y, top]) => {
                        [min_x, min_y, max_x, max_y, storey_floor(dungeon.storey_under(top)), top]
                    }
                    None => {
                        let [x, y, z] = fixture.at;
                        [x, y, x, y, z, z]
                    }
                };
                let meets = |ledge: &[f64; 6]| {
                    let across =
                        ledge[0] <= body[2] && body[0] <= ledge[2] && ledge[1] <= body[3] && body[1] <= ledge[3];
                    across && ledge[4] < body[5] && body[4] < ledge[5]
                };
                assert!(!space.ledges.iter().any(meets), "{:?} {body:?} in a ledge of {:?}", fixture.kind, space.kind);
            }
            for torch in &dungeon.torches {
                let [x, y, z] = torch.at;
                let inside = |ledge: &[f64; 6]| {
                    ledge[0] <= x && x <= ledge[2] && ledge[1] <= y && y <= ledge[3] && ledge[4] < z && z < ledge[5]
                };
                assert!(
                    !space.ledges.iter().any(inside),
                    "a torch's flame {:?} in a ledge of {:?}",
                    torch.at,
                    space.kind
                );
            }
        }
    }
    // Over 2000 dungeons and 300 Elite Dungeons, each of 846 such floors keeps a light on its walls.
    assert!(spaces > 500 && lit * 10 > spaces * 9, "{lit} of {spaces} spaces' floors lit on their walls");
}
