//! The dressing's laws over hundreds of dungeons: the murals, statues and relics, where each stands and what it keeps
//! clear of, and each arena's great braziers.

use crate::dress::apart;
use crate::furnish::POST_CLEAR_M;
use crate::{
    ARENA_BRAZIER_HALF_M, ARENA_BRAZIER_TOP_M, BLOCK_CELLS, CELL_M, Cell, Dungeon, EVERY_STYLE, Kind, MURAL_FOOT_M,
    MURAL_HIGH_M, MURAL_PROUD_M, MURAL_ROOM_CELLS, MURAL_WIDE_M, RELIC_HALF_M, RELIC_LIGHT_M, RELIC_PLINTH_M, SCONCE_M,
    SIDES, STATUE_ROOM_CELLS, STATUE_TOP_M, STYLES, posts_for, storey_floor,
};

const SEEDS: u32 = 400;

fn every_dungeon() -> impl Iterator<Item = (u32, Dungeon)> {
    (0..SEEDS).map(|seed| {
        let style = EVERY_STYLE[seed as usize % EVERY_STYLE.len()];
        (seed, Dungeon::forge(seed.wrapping_mul(2_654_435_761), style))
    })
}

/// How far two boxes (min x, min y, max x, max y) lie apart across the floor, below zero where they overlap.
fn gap(one: &[f64], other: &[f64]) -> f64 {
    let gap_x = (other[0] - one[2]).max(one[0] - other[2]);
    let gap_y = (other[1] - one[3]).max(one[1] - other[3]);
    gap_x.max(gap_y)
}

/// A cell's square across the floor.
fn square(laid: &Dungeon, cell: usize) -> [f64; 4] {
    let [x, y] = laid.centre(cell);
    let half = CELL_M / 2.0;
    [x - half, y - half, x + half, y + half]
}

#[test]
fn a_mural_stands_on_two_bare_cells_of_a_straight_rock_wall_lit_by_a_sconce_at_each_end() {
    let (mut murals, mut two) = (0, 0);
    for (seed, laid) in every_dungeon() {
        two += usize::from(laid.murals.len() >= 2);
        let mut storeys: Vec<(usize, usize, usize)> = Vec::new();
        for mural in &laid.murals {
            murals += 1;
            let found = &laid.rooms[mural.room];
            let floor = storey_floor(found.storey);
            assert!(found.width >= MURAL_ROOM_CELLS && found.depth >= MURAL_ROOM_CELLS, "seed {seed}: a big room");
            assert!(laid.dressable(mural.room) && mural.room != laid.way_in.room, "seed {seed}: a room open to it");
            assert!(laid.statues.iter().all(|statue| statue.room != mural.room), "seed {seed}: no statue's room");
            let [first, next] = mural.cells;
            assert_eq!(laid.beside(first, mural.wall.clockwise()), Some(next), "seed {seed}: two cells along");
            for cell in mural.cells {
                assert!(found.quiet.contains(&cell), "seed {seed}: no doorway's cell");
                assert!(laid.rock_beside(cell, mural.wall), "seed {seed}: rock behind it");
                assert!(cell != laid.way_in.cell && cell != laid.portal.cell, "seed {seed}: not the way in or portal");
                assert!(!laid.under_landmark(cell), "seed {seed}: no landmark's cell");
            }
            let [min_x, min_y, max_x, max_y, top] = mural.solid;
            let (wide, deep) = (max_x - min_x, max_y - min_y);
            let (along, proud) = if mural.wall.unit()[0] == 0.0 { (wide, deep) } else { (deep, wide) };
            assert!((along - MURAL_WIDE_M).abs() < 1e-9 && (proud - MURAL_PROUD_M).abs() < 1e-9, "seed {seed}");
            assert!((top - floor - MURAL_FOOT_M - MURAL_HIGH_M).abs() < 1e-9, "seed {seed}: its top");
            assert!(top < floor + found.height, "seed {seed}: under the ceiling");
            // Its back on the wall's face, within its two cells.
            let [one, other] = [square(&laid, first), square(&laid, next)];
            let span = [one[0].min(other[0]), one[1].min(other[1]), one[2].max(other[2]), one[3].max(other[3])];
            assert!(gap(&mural.solid, &span) <= -MURAL_PROUD_M + 1e-9, "seed {seed}: within its cells");
            let lit = laid.fixtures.iter().filter(|fixture| {
                fixture.kind == Kind::Candles
                    && (fixture.at[2] - floor - SCONCE_M).abs() < 1e-9
                    && mural.cells.contains(&laid.cell_at(fixture.at))
            });
            assert_eq!(lit.count(), 2, "seed {seed}: a sconce at each end");
            storeys.push((found.x / BLOCK_CELLS, found.y / BLOCK_CELLS, found.storey));
        }
        storeys.sort_unstable();
        let shared = storeys.windows(2).any(|pair| pair[0] == pair[1]);
        assert!(!shared || laid.murals.len() == 2, "seed {seed}: one a block storey, more only to reach two");
    }
    assert!(murals > 0, "no mural laid");
    // Nearly half: 192 of these 400, a chamber's storey of rooms being one room no mural takes.
    assert!(two * 100 > SEEDS as usize * 45, "{two} of {SEEDS} dungeons hold two murals");
}

#[test]
fn a_statue_stands_in_a_corner_of_about_one_big_room_in_three_facing_its_middle() {
    let (mut statues, mut rooms) = (0, 0);
    for (seed, laid) in every_dungeon() {
        for statue in &laid.statues {
            statues += 1;
            let found = &laid.rooms[statue.room];
            assert!(found.width >= STATUE_ROOM_CELLS && found.depth >= STATUE_ROOM_CELLS, "seed {seed}: big room");
            assert!(laid.dressable(statue.room) && statue.room != laid.end, "seed {seed}: a room open to it");
            assert!(laid.landmarks.iter().all(|placed| placed.room != statue.room), "seed {seed}: no landmark");
            assert!(found.quiet.contains(&statue.cell) && !laid.main_way.contains(&statue.cell), "seed {seed}");
            let corner = SIDES
                .into_iter()
                .any(|side| laid.rock_beside(statue.cell, side) && laid.rock_beside(statue.cell, side.clockwise()));
            assert!(corner, "seed {seed}: a corner");
            assert_eq!(laid.cell_at(statue.at), statue.cell, "seed {seed}: on its cell");
            assert!((statue.solid[4] - statue.at[2] - STATUE_TOP_M).abs() < 1e-9, "seed {seed}: its top");
            let [x, y] = statue.facing;
            assert!((x * x + y * y - 1.0).abs() < 1e-9, "seed {seed}: a unit step");
            let middle = laid.middle_of(statue.room);
            let toward = (middle[0] - statue.at[0]) * x + (middle[1] - statue.at[1]) * y;
            assert!(toward > 0.0, "seed {seed}: facing the middle");
        }
        rooms += (0..laid.rooms.len())
            .filter(|&room| {
                let found = &laid.rooms[room];
                let big = found.width >= STATUE_ROOM_CELLS && found.depth >= STATUE_ROOM_CELLS;
                big && laid.dressable(room) && room != laid.end && found.height >= STATUE_TOP_M + 0.3
            })
            .filter(|&room| laid.landmarks.iter().all(|placed| placed.room != room))
            .count();
    }
    // About one in three of the rooms with a free corner, and most big rooms' corners hold a torch, a prop or a light.
    assert!(statues * 12 > rooms && statues * 2 < rooms, "{statues} statues in {rooms} big rooms");
}

#[test]
fn every_dungeon_holds_its_relics_on_plinths_in_dead_ends_off_the_main_way_where_it_can() {
    let (mut relics, mut off) = (0, 0);
    for (seed, laid) in every_dungeon() {
        let want = if laid.squares.len() > 3 { 2 } else { 1 };
        assert_eq!(laid.relics.len(), want, "seed {seed}: {} blocks", laid.squares.len());
        for (index, relic) in laid.relics.iter().enumerate() {
            relics += 1;
            let found = &laid.rooms[relic.room];
            let floor = storey_floor(found.storey);
            assert!(relic.room != laid.end && laid.hidden != Some(relic.room), "seed {seed}: not the end or hidden");
            // A chamber takes a relic last of all, on a cell none of its pieces stands on.
            let last = index + 1 == laid.relics.len();
            let chamber = laid.chamber.as_ref().filter(|chamber| chamber.room == relic.room);
            assert!(chamber.is_none_or(|chamber| last && !chamber.cells.contains(&relic.cell)), "seed {seed}");
            assert!(!laid.set_apart(relic.room) || chamber.is_some(), "seed {seed}: no space or arena");
            assert!(found.quiet.contains(&relic.cell), "seed {seed}: no doorway's cell");
            assert!(relic.cell != laid.way_in.cell && relic.cell != laid.portal.cell, "seed {seed}");
            let [x, y] = laid.centre(relic.cell);
            let half = RELIC_HALF_M;
            assert_eq!(relic.solid, [x - half, y - half, x + half, y + half, floor + RELIC_PLINTH_M], "seed {seed}");
            assert_eq!(relic.at, [x, y, floor + RELIC_PLINTH_M], "seed {seed}: on its plinth");
            assert_eq!(relic.glow, [x, y, floor + RELIC_PLINTH_M + RELIC_LIGHT_M], "seed {seed}: its light");
            let on_way = found.cells.iter().any(|cell| laid.main_way.contains(cell));
            off += usize::from(!on_way && laid.dead_end(relic.room));
        }
        let rooms: Vec<usize> = laid.relics.iter().map(|relic| relic.room).collect();
        assert!(rooms.len() < 2 || rooms[0] != rooms[1], "seed {seed}: one a room");
    }
    // About seven in ten: 460 of these 662, a chamber taking a storey's dead ends with its rooms.
    assert!(off * 100 > relics * 65, "{off} of {relics} relics in dead ends off the main way");
}

#[test]
fn the_dressing_blocks_no_doorway_walk_post_portal_or_way_in_and_keeps_clear_of_every_other_solid() {
    let (mut dressed, mut by_post) = (0, 0);
    for (seed, laid) in every_dungeon() {
        let boxes = laid.boxes();
        let plane = laid.plane();
        let post = laid.nearest_middle(laid.end, 1)[0];
        for solid in laid.dress_solids() {
            dressed += 1;
            let storey = laid.storey_under(solid[4] - 0.1);
            // The floor round the Reeve's post stays open, as every piece and fixture with a solid leaves it.
            if storey == laid.storey_of(post) {
                by_post += 1;
                let near = apart(laid.centre(post), &solid);
                assert!(near >= POST_CLEAR_M, "seed {seed}: {solid:?} {near} m from the Reeve's post");
            }
            // Every other solid on its storey stands clear of it: the one box it meets is its own.
            let others = boxes.iter().filter(|held| laid.storey_under(held[5]) == storey);
            let near = others.filter(|held| gap(&held[..4], &solid) < 0.05).count();
            assert_eq!(near, 1, "seed {seed}: {solid:?} clear of every other solid");
            let under =
                (storey * plane..(storey + 1) * plane).filter(|&cell| gap(&square(&laid, cell), &solid) < -1e-9);
            for cell in under {
                let quiet = laid.room_at(cell).is_some_and(|room| laid.rooms[room].quiet.contains(&cell));
                assert!(quiet, "seed {seed}: a dressing solid over a doorway, a corridor or rock");
                assert!(cell != laid.way_in.cell && cell != laid.portal.cell, "seed {seed}: way in or portal");
                assert!(laid.cells[cell] != Cell::Rock, "seed {seed}");
            }
        }
        let rooms = laid.statues.iter().map(|statue| statue.room).chain(laid.relics.iter().map(|relic| relic.room));
        for room in rooms {
            assert!(laid.walk_holds_without(room, usize::MAX), "seed {seed}: room {room} still one walk");
            let free = laid.rooms[room].cells.iter().filter(|&&cell| !laid.holds_solid(cell)).count();
            assert!(free >= posts_for(laid.rooms[room].cells.len()), "seed {seed}: its band's posts");
        }
    }
    assert!(dressed > 0 && by_post > 100, "{dressed} dressed, {by_post} on the Reeve's storey");
}

#[test]
fn each_arena_stands_a_great_brazier_before_each_cut_corner_and_no_purpose_light() {
    let mut braziers = 0;
    for seed in 0..200_u32 {
        let laid = Dungeon::forge_elite(seed, STYLES[seed as usize % STYLES.len()]);
        for &room in &laid.arenas {
            let floor = storey_floor(laid.rooms[room].storey);
            let within = |at: [f64; 3]| laid.room_at(laid.cell_at(at)) == Some(room);
            let lit: Vec<_> = laid.fixtures.iter().filter(|fixture| within(fixture.at)).collect();
            let (great, other): (Vec<&crate::Fixture>, Vec<&crate::Fixture>) =
                lit.into_iter().partition(|fixture| fixture.kind == Kind::GreatBrazier);
            assert_eq!(great.len(), 4, "seed {seed}: four great braziers");
            // No purpose's light: only the braziers flanking the way on, as in every room.
            let flanks = laid.way_on(room).is_some() && other.iter().all(|fixture| fixture.kind == Kind::Brazier);
            assert!(other.len() <= 2 && (other.is_empty() || flanks), "seed {seed}: no other light");
            let boxes = laid.boxes();
            for fixture in great {
                braziers += 1;
                let solid = fixture.solid.expect("a great brazier's bowl");
                let near = boxes.iter().filter(|held| (held[4] - floor).abs() < 1.0 && gap(&held[..4], &solid) < 0.05);
                assert_eq!(near.count(), 1, "seed {seed}: clear of every other solid");
                assert!((solid[2] - solid[0] - 2.0 * ARENA_BRAZIER_HALF_M).abs() < 1e-9, "seed {seed}");
                assert!((solid[4] - floor - ARENA_BRAZIER_TOP_M).abs() < 1e-9, "seed {seed}");
                let [x, y] = [(solid[0] + solid[2]) / 2.0, (solid[1] + solid[3]) / 2.0];
                let [middle_x, middle_y] = laid.middle_of(room);
                let (east, south) = (x - middle_x, y - middle_y);
                assert!((east.abs() - south.abs()).abs() < 1e-9, "seed {seed}: on a diagonal from its middle");
                // Before a cut corner: the cell diagonally out from it toward the corner is rock.
                let cell = laid.cell_at(fixture.at);
                let (step_x, step_y) = (east.signum(), south.signum());
                let side_x = SIDES.into_iter().find(|side| side.unit() == [step_x, 0.0]).expect("east or west");
                let side_y = SIDES.into_iter().find(|side| side.unit() == [0.0, step_y]).expect("north or south");
                let out = laid.beside(cell, side_x).and_then(|next| laid.beside(next, side_y));
                assert!(out.is_none_or(|out| laid.room_at(out) != Some(room)), "seed {seed}: before a cut corner");
            }
        }
    }
    assert!(braziers > 0, "no arena laid");
}

#[test]
fn a_passage_and_a_mission_way_hold_no_dressing() {
    for seed in 0..100_u32 {
        let style = STYLES[seed as usize % STYLES.len()];
        let passage = Dungeon::forge_storeys(seed, style, (2, 4), 1);
        let way = Dungeon::forge_linear(seed, style, style, &[1, 2, 2]);
        for laid in [passage, way] {
            assert!(laid.murals.is_empty() && laid.statues.is_empty() && laid.relics.is_empty(), "seed {seed}");
        }
    }
}

#[test]
fn nothing_dressed_stands_where_a_collapse_is_struck_or_falls() {
    let (mut dressed, mut beside) = (0, 0);
    for (seed, laid) in every_dungeon() {
        let fallen: Vec<[f64; 6]> =
            laid.collapses.iter().flat_map(|collapse| [collapse.struck, collapse.crushed]).collect();
        beside += usize::from(!fallen.is_empty() && !laid.murals.is_empty());
        for solid in laid.dress_solids() {
            dressed += 1;
            let storey = laid.storey_under(solid[4]);
            for held in fallen.iter().filter(|held| laid.storey_under(held[4]) == storey) {
                assert!(gap(&solid, held) >= 0.0, "seed {seed}: {solid:?} stands in a collapse's {held:?}");
            }
        }
    }
    assert!(dressed > 1000 && beside > 300, "{dressed} dressed, {beside} beside collapses");
}

#[test]
fn nothing_dressed_or_brought_down_stands_where_a_crossing_opens_or_is_worked() {
    let (mut crossings, mut checked) = (0, 0);
    for (seed, laid) in every_dungeon() {
        let worked: Vec<[f64; 6]> = laid
            .spaces
            .iter()
            .filter_map(|space| space.crossing.as_ref())
            .flat_map(|crossing| crossing.opens.iter().chain(&crossing.levers).copied())
            .collect();
        crossings += laid.spaces.iter().filter(|space| space.crossing.is_some()).count();
        let fallen = laid.collapses.iter().flat_map(|collapse| [collapse.struck, collapse.crushed]);
        let solids =
            laid.dress_solids().map(|[min_x, min_y, max_x, max_y, top]| [min_x, min_y, max_x, max_y, top, top]);
        for solid in solids.chain(fallen) {
            let storey = laid.storey_under(solid[4]);
            for held in worked.iter().filter(|held| laid.storey_under(held[4]) == storey) {
                checked += 1;
                assert!(gap(&solid, held) >= 0.0, "seed {seed}: {solid:?} stands in a crossing's {held:?}");
            }
        }
    }
    assert!(crossings > 50 && checked > 1000, "{crossings} crossings, {checked} pairs checked");
}
