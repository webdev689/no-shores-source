//! The hand-built chambers' laws over the 2000 dungeons, 300 Elite Dungeons, and the passages', missions' and two
//! blocks' ways down, which lay none.

use crate::descent_tests::DUNGEONS;
use crate::dungeon_tests::square_of;
use crate::{
    ARENA_HEIGHT_M, BLOCKS, CELL_M, CHAMBER_PIT_DEEP_M, CHAMBER_STEP_M, CHAMBER_WATER_M, Ceiling, Cell, Chamber,
    ChamberKind, ChamberPiece, ChamberStands, Dungeon, PASSAGE_STYLES, SIDES, STYLES, Shape, storey_floor,
};
use std::sync::LazyLock;

static ELITE: LazyLock<Vec<Dungeon>> = LazyLock::new(|| {
    (0..300_u32).map(|seed| Dungeon::forge_elite(seed, STYLES[seed as usize % STYLES.len()])).collect()
});

/// A body's step up (m), `movement::TUNING.step`: a climbed piece rises no more at once.
const BODY_STEP_M: f64 = 0.5;
/// A body's height (m), `movement::TUNING.height`: no top with less room over it is stood on.
const BODY_HEIGHT_M: f64 = 1.8;

/// Every dungeon laid with a chamber, and its chamber.
fn chambered() -> impl Iterator<Item = (&'static Dungeon, &'static Chamber)> {
    DUNGEONS.iter().chain(ELITE.iter()).filter_map(|dungeon| Some(dungeon).zip(dungeon.chamber.as_ref()))
}

/// A chamber's pieces of a kind.
fn pieces<'a>(chamber: &'a Chamber, kind: &'a str) -> impl Iterator<Item = &'a ChamberPiece> + 'a {
    chamber.pieces.iter().filter(move |piece| piece.kind == kind)
}

/// The room's cells a box's plan meets.
fn cells_under(dungeon: &Dungeon, room: usize, bounds: &[f64; 6]) -> Vec<usize> {
    let meets = |cell: &&usize| {
        let [x, y] = dungeon.centre(**cell);
        let half = CELL_M / 2.0 - 1e-6;
        bounds[0] < x + half && bounds[2] > x - half && bounds[1] < y + half && bounds[3] > y - half
    };
    dungeon.rooms[room].cells.iter().filter(meets).copied().collect()
}

/// A room's doorways' cells: those with a corridor beside.
fn doorways(dungeon: &Dungeon, room: usize) -> Vec<usize> {
    let corridor = |cell: usize| {
        SIDES
            .into_iter()
            .any(|side| dungeon.beside(cell, side).is_some_and(|next| dungeon.cells[next] == Cell::Corridor))
    };
    dungeon.rooms[room].cells.iter().copied().filter(|&cell| corridor(cell)).collect()
}

/// The block a room lies in.
fn block_of(dungeon: &Dungeon, room: usize) -> usize {
    let square = square_of(dungeon, dungeon.rooms[room].cells[0]);
    dungeon.squares.iter().position(|&each| each == square).expect("its block")
}

#[test]
fn one_chamber_stands_in_nearly_every_patrols_and_elite_dungeon_and_none_in_a_passages_a_missions_or_two_blocks() {
    let laid = DUNGEONS.iter().filter(|dungeon| dungeon.chamber.is_some()).count();
    assert!(laid * 100 >= DUNGEONS.len() * 99, "{laid} of {} dungeons", DUNGEONS.len());
    let elite = ELITE.iter().filter(|dungeon| dungeon.chamber.is_some()).count();
    assert!(elite * 100 >= ELITE.len() * 99, "{elite} of {} Elite Dungeons", ELITE.len());
    assert!(chambered().all(|(_, chamber)| !chamber.pieces.is_empty()), "every one built");
    for seed in 0..100_u32 {
        let style = STYLES[seed as usize % STYLES.len()];
        let passage = Dungeon::forge_storeys(seed, PASSAGE_STYLES[seed as usize % 2], BLOCKS, 1);
        let mission = Dungeon::forge_linear(seed, style, style, &[3, 3, 3]);
        let pair = Dungeon::forge_within(seed, style, (2, 2));
        assert!(passage.chamber.is_none() && mission.chamber.is_none() && pair.chamber.is_none());
    }
}

#[test]
fn a_chamber_is_its_block_storeys_sole_room_of_its_styles_kind_and_size_nearest_the_middle_where_it_fits() {
    let (mut nearest, mut count) = (0, 0);
    let mut kinds = [0; 4];
    for (dungeon, chamber) in chambered() {
        let found = &dungeon.rooms[chamber.room];
        let block = block_of(dungeon, chamber.room);
        assert_eq!(Some(chamber.kind), ChamberKind::of_style(dungeon.looks[dungeon.block_looks[block]].key));
        kinds[chamber.kind as usize] += 1;
        let sizes = chamber.kind.sizes();
        assert!(sizes.iter().any(|&(one, two)| (found.width, found.depth) == (one, two) || (found.depth, found.width) == (one, two)));
        let shape = if chamber.kind == ChamberKind::Ship { Shape::Cave } else { Shape::Rectangle };
        assert_eq!(found.shape, shape);
        assert!(shape == Shape::Cave || found.cells.len() == found.width * found.depth, "a whole rectangle");
        assert!(found.cells.iter().all(|&cell| dungeon.ceilings[cell] == ARENA_HEIGHT_M), "an arena's height");
        // The sole room of its block storey: no other, nor the way in's, the end's, a space's or an arena's.
        let storey = (block, found.storey);
        let others = (0..dungeon.rooms.len()).filter(|&room| room != chamber.room);
        assert!(others.into_iter().all(|room| (block_of(dungeon, room), dungeon.rooms[room].storey) != storey));
        assert!(storey != (0, 0), "not the way in's storey");
        let end = dungeon.end();
        assert!(storey != (block_of(dungeon, end), dungeon.rooms[end].storey), "not the end's");
        assert!(dungeon.spaces.iter().all(|space| space.block != block), "no space's block");
        // In the block nearest the middle of the chain, as nearly always it fits there.
        let last = dungeon.squares.len() - 1;
        let builds = |number: &usize| {
            ChamberKind::of_style(dungeon.looks[dungeon.block_looks[*number]].key).is_some()
                && dungeon.spaces.iter().all(|space| space.block != *number)
        };
        let best = (0..=last).filter(builds).map(|number| (2 * number).abs_diff(last)).min();
        nearest += usize::from(best == Some((2 * block).abs_diff(last)));
        count += 1;
    }
    assert!(kinds.iter().all(|&each| each >= 100), "every kind laid often: {kinds:?}");
    assert!(nearest * 10 >= count * 9, "{nearest} of {count} in the block nearest the middle");
}

#[test]
fn a_chambers_pieces_stand_in_its_room_none_on_a_doorway_its_free_cells_one_walk_joining_every_doorway() {
    for (dungeon, chamber) in chambered() {
        let found = &dungeon.rooms[chamber.room];
        let floor = storey_floor(found.storey);
        let (west, north) = (found.x as f64 * CELL_M, found.y as f64 * CELL_M);
        let (east, south) = (west + found.width as f64 * CELL_M, north + found.depth as f64 * CELL_M);
        let inside = |x: f64, y: f64| x >= west - 1e-9 && x <= east + 1e-9 && y >= north - 1e-9 && y <= south + 1e-9;
        for piece in &chamber.pieces {
            let [min_x, min_y, max_x, max_y, bottom, top] = piece.bounds;
            assert!(inside(min_x, min_y) && inside(max_x, max_y) && bottom < top, "{} in its room", piece.kind);
            assert!(top <= floor + found.height + 1e-9, "{} under its ceiling", piece.kind);
        }
        for &[x, y, z, _] in &chamber.glows {
            assert!(inside(x, y) && z > floor && z < floor + found.height, "a glow in its room");
        }
        // What stands covers its cells, none a doorway's.
        let doorways = doorways(dungeon, chamber.room);
        let standing = chamber.pieces.iter().filter(|piece| piece.stands != ChamberStands::Drawn);
        for piece in standing {
            let under = cells_under(dungeon, chamber.room, &piece.bounds);
            assert!(under.iter().all(|cell| chamber.cells.contains(cell)), "{}'s cells covered", piece.kind);
        }
        assert!(chamber.cells.iter().all(|cell| found.cells.contains(cell) && !doorways.contains(cell)));
        // Its free cells one walk, reaching every doorway.
        let free: Vec<usize> = found.cells.iter().copied().filter(|cell| !chamber.cells.contains(cell)).collect();
        let mut reached = vec![doorways[0]];
        let mut next = 0;
        while let Some(&cell) = reached.get(next) {
            next += 1;
            for side in SIDES {
                if let Some(step) =
                    dungeon.beside(cell, side).filter(|step| free.contains(step) && !reached.contains(step))
                {
                    reached.push(step);
                }
            }
        }
        assert_eq!(reached.len(), free.len(), "its free cells one walk");
        assert!(doorways.iter().all(|cell| reached.contains(cell)), "joining every doorway");
    }
}

#[test]
fn nothing_else_is_laid_in_a_chamber_but_a_last_relic_no_prop_light_pillar_landmark_vault_arena_collapse_or_dress() {
    for (dungeon, chamber) in chambered() {
        let room = chamber.room;
        let found = &dungeon.rooms[room];
        let own = |at: [f64; 3]| dungeon.room_at(dungeon.cell_at(at)) == Some(room);
        assert!(dungeon.props.iter().all(|prop| !own(prop.at) && !own(prop.middle())), "no prop");
        assert!(dungeon.fixtures.iter().all(|fixture| !own(fixture.at)), "no fixture");
        assert!(
            dungeon.pillars.iter().all(|&[x, y, top]| !own([x - CELL_M / 2.0, y - CELL_M / 2.0, top])),
            "no pillar"
        );
        assert!(dungeon.landmarks.iter().all(|placed| placed.room != room), "no landmark");
        assert!(!dungeon.vaults.contains(&room) && dungeon.hidden != Some(room) && !dungeon.arenas.contains(&room));
        assert!(dungeon.collapses.iter().all(|collapse| collapse.room != room), "no collapse");
        assert!(dungeon.murals.iter().all(|mural| mural.room != room), "no mural");
        assert!(dungeon.statues.iter().all(|statue| statue.room != room), "no statue");
        assert!(dungeon.relics.iter().rev().skip(1).all(|relic| relic.room != room), "a relic only as the last");
        for &alcove in &dungeon.alcoves {
            let frame =
                dungeon.frames.iter().find(|frame| dungeon.room_at(frame.cell) == Some(alcove)).expect("its door");
            let host = dungeon.beside(frame.cell, frame.side).and_then(|corridor| dungeon.beside(corridor, frame.side));
            assert!(host.is_none_or(|cell| !found.cells.contains(&cell)), "no alcove off it");
        }
        assert!(found.name.ends_with(chamber.kind.purpose().name), "{}", found.name);
        assert_eq!(found.role, chamber.kind.purpose().role);
    }
}

#[test]
fn a_chambers_solids_are_the_rooms_its_climbed_pieces_and_its_drawn_ones_are_not() {
    for dungeon in DUNGEONS.iter().take(400) {
        let Some(chamber) = &dungeon.chamber else { continue };
        let boxes = dungeon.boxes();
        let solid = |bounds: &[f64; 6]| {
            chamber.pieces.iter().any(|piece| piece.stands == ChamberStands::Solid && piece.bounds == *bounds)
        };
        for piece in &chamber.pieces {
            // The pit's guard stands in the headframe's box, so a drawn piece may share a solid's.
            assert_eq!(boxes.contains(&piece.bounds), solid(&piece.bounds), "{} as it stands", piece.kind);
        }
    }
}

#[test]
fn a_flooded_chapel_rises_to_its_dais_in_two_steps_a_body_climbs_its_altar_lit_under_daylight_its_pews_half_sunk() {
    let mut chapels = 0;
    for (dungeon, chamber) in chambered().filter(|(_, chamber)| chamber.kind == ChamberKind::Chapel) {
        chapels += 1;
        let found = &dungeon.rooms[chamber.room];
        let floor = storey_floor(found.storey);
        assert_eq!((chamber.water, found.ceiling), (CHAMBER_WATER_M, Ceiling::Vault));
        let mut steps: Vec<[f64; 6]> = pieces(chamber, "dais").map(|piece| piece.bounds).collect();
        steps.sort_by(|one, two| one[5].total_cmp(&two[5]));
        let [lower, upper] = steps[..] else { panic!("two steps, not {}", steps.len()) };
        assert!(pieces(chamber, "dais").all(|piece| piece.stands == ChamberStands::Climbed));
        const { assert!(CHAMBER_STEP_M < BODY_STEP_M) };
        assert!(
            (lower[5] - floor - CHAMBER_STEP_M).abs() < 1e-9 && (upper[5] - lower[5] - CHAMBER_STEP_M).abs() < 1e-9
        );
        let within = |inner: &[f64; 6], outer: &[f64; 6]| {
            inner[0] >= outer[0] - 1e-9
                && inner[1] >= outer[1] - 1e-9
                && inner[2] <= outer[2] + 1e-9
                && inner[3] <= outer[3] + 1e-9
        };
        assert!(within(&upper, &lower), "the upper step on the lower");
        // The water's face and the lower tread's top drawn at one height would flicker through each other.
        assert!(floor + chamber.water < lower[5] - 0.04, "the water under the lower tread");
        // Its far end: the dais meets the room's wall that way.
        let edge = [
            found.x as f64 * CELL_M,
            found.y as f64 * CELL_M,
            (found.x + found.width) as f64 * CELL_M,
            (found.y + found.depth) as f64 * CELL_M,
        ];
        let wall = match chamber.far {
            crate::Side::West => (lower[0] - edge[0]).abs(),
            crate::Side::North => (lower[1] - edge[1]).abs(),
            crate::Side::East => (lower[2] - edge[2]).abs(),
            crate::Side::South => (lower[3] - edge[3]).abs(),
        };
        assert!(wall < 1e-9, "the dais at its far end");
        let altar: Vec<&ChamberPiece> = pieces(chamber, "altar").collect();
        let [altar] = altar[..] else { panic!("one altar") };
        assert!(
            altar.stands == ChamberStands::Solid && within(&altar.bounds, &upper) && altar.bounds[5] > upper[5] + 0.5
        );
        let glows = |kind: f64| chamber.glows.iter().filter(|glow| glow[3] == kind).count();
        assert_eq!((glows(1.0), glows(7.0)), (2, 1), "candles on the altar, daylight through the vault");
        assert_eq!(pieces(chamber, "shaft").count(), 1);
        let pews: Vec<&ChamberPiece> = pieces(chamber, "pew").collect();
        assert!(pews.len() >= 2, "rows of pews");
        assert!(pews.iter().all(|pew| pew.stands == ChamberStands::Solid && pew.bounds[5] - floor < 0.6), "half sunk");
        assert!(pews.iter().all(|pew| pew.bounds[5] - floor > BODY_STEP_M), "walls a body runs into");
        assert!(pieces(chamber, "column").count() <= 2);
    }
    assert!(chapels > 100, "{chapels} chapels");
}

#[test]
fn a_great_pits_hollow_falls_through_rock_under_its_railed_solid_a_headframe_over_it_a_cart_a_winch_lanterns() {
    let mut pits = 0;
    for (dungeon, chamber) in chambered().filter(|(_, chamber)| chamber.kind == ChamberKind::Pit) {
        pits += 1;
        let found = &dungeon.rooms[chamber.room];
        let floor = storey_floor(found.storey);
        assert_eq!((found.width, chamber.water), (found.depth, 0.0), "a square, dry");
        let open = dungeon.chamber_pit_floor();
        let solid: Vec<&ChamberPiece> = pieces(chamber, "pit").collect();
        let [pit] = solid[..] else { panic!("one pit") };
        let mut under = cells_under(dungeon, chamber.room, &pit.bounds);
        under.sort_unstable();
        assert_eq!(under, open, "a solid edge to edge over its open floor");
        // Climbed or mantled, its top leaves no body room to stand over the drawn hollow.
        let ceiling = open.iter().map(|&cell| floor + dungeon.ceilings[cell]).fold(f64::MAX, f64::min);
        assert!(pit.bounds[5] + BODY_HEIGHT_M > ceiling, "{} under a ceiling at {ceiling}", pit.bounds[5]);
        assert!(open.len() == 9 || (found.width < 7 && open.len() == 4));
        let hollow: Vec<&ChamberPiece> = pieces(chamber, "hollow").collect();
        assert!(hollow.len() == 1 && hollow[0].bounds[4] <= floor - 12.0 && CHAMBER_PIT_DEEP_M >= 12.0);
        // The storeys under it keep its hollow rock.
        let plane = dungeon.plane();
        let block = block_of(dungeon, chamber.room);
        for storey in found.storey + 1..(found.storey + 3).min(dungeon.block_storeys[block]) {
            for cell in &open {
                let below = storey * plane + cell % plane;
                assert!(dungeon.cells[below] == Cell::Rock && dungeon.in_chamber_shaft(below), "rock under it");
            }
        }
        let count = |kind: &str| pieces(chamber, kind).count();
        assert_eq!([count("leg"), count("headframe"), count("cage"), count("ladder"), count("rails")], [4, 1, 1, 1, 1]);
        assert_eq!((count("cart"), count("winch")), (1, 1));
        let lanterns = chamber.glows.iter().filter(|glow| glow[3] == 3.0).count();
        assert_eq!(lanterns, count("post"), "a lantern on each post");
    }
    assert!(pits > 100, "{pits} pits");
}

#[test]
fn a_sunken_ships_hull_lies_along_its_cave_a_breach_into_its_hold_its_mast_broken_across_lit_by_lantern_and_fungus() {
    let mut ships = 0;
    for (dungeon, chamber) in chambered().filter(|(_, chamber)| chamber.kind == ChamberKind::Ship) {
        ships += 1;
        let count = |kind: &str| pieces(chamber, kind).count();
        assert_eq!([count("hull"), count("bow"), count("stern"), count("keel"), count("breach")], [1, 1, 1, 2, 1]);
        assert_eq!([count("side"), count("mast"), count("spar"), count("lantern")], [3, 1, 1, 1]);
        assert!(count("barrel") <= 3);
        // The breach is a gap in the upturned side a body walks through: no side nor keel across it.
        let breach = pieces(chamber, "breach").next().expect("a breach").bounds;
        let alongside = |piece: &&ChamberPiece| piece.kind == "side" || piece.kind == "keel";
        for piece in chamber.pieces.iter().filter(alongside) {
            let meets = piece.bounds[0] < breach[2] - 1e-9
                && piece.bounds[2] > breach[0] + 1e-9
                && piece.bounds[1] < breach[3] - 1e-9
                && piece.bounds[3] > breach[1] + 1e-9;
            assert!(!meets, "the breach open");
        }
        assert!((breach[2] - breach[0]).max(breach[3] - breach[1]) >= 1.5, "a body's way through");
        let glows = |kind: f64| chamber.glows.iter().filter(|glow| glow[3] == kind).count();
        assert!(glows(3.0) == 1 && glows(5.0) >= 1, "a lantern and fungus glowing");
        assert_eq!(chamber.water, 0.0);
        assert!(dungeon.chamber_pit_floor().is_empty());
    }
    assert!(ships > 100, "{ships} ships");
}

#[test]
fn a_drowned_gaols_barred_cells_line_its_long_walls_doors_open_its_gaolers_table_at_its_head_chains_from_the_vault() {
    let (mut gaols, mut lengthwise) = (0, 0);
    for (dungeon, chamber) in chambered().filter(|(_, chamber)| chamber.kind == ChamberKind::Gaol) {
        gaols += 1;
        let found = &dungeon.rooms[chamber.room];
        assert_eq!(chamber.water, CHAMBER_WATER_M);
        let count = |kind: &str| pieces(chamber, kind).count();
        assert_eq!((count("table"), count("chair")), (1, 1));
        assert!(count("bars") >= 2 && count("door") * 2 == count("bars") && count("divider") == count("bars"));
        assert!(count("chains") >= 1);
        // Its cells along the walls either side of its length, toward its head: every bar runs that way.
        let east_west = matches!(chamber.far, crate::Side::East | crate::Side::West);
        for bar in pieces(chamber, "bars") {
            assert_eq!(bar.bounds[2] - bar.bounds[0] > bar.bounds[3] - bar.bounds[1], east_west, "along its length");
        }
        lengthwise += usize::from(east_west == (found.width >= found.depth));
        // The table at its head: its far end's row.
        let table = pieces(chamber, "table").next().expect("a table").bounds;
        let [x, y] = [(table[0] + table[2]) / 2.0, (table[1] + table[3]) / 2.0];
        let far = dungeon.beside(dungeon.cell_at([x, y, table[4]]), chamber.far).and_then(|next| dungeon.room_at(next));
        assert_ne!(far, Some(chamber.room), "at the head of the room");
    }
    assert!(gaols > 100, "{gaols} gaols");
    // Its length the room's longer side, but where no end of it is clear of doorways.
    assert!(lengthwise * 10 >= gaols * 9, "{lengthwise} of {gaols} along the longer side");
}

#[test]
fn a_relic_laid_in_a_chamber_stands_clear_of_every_piece_it_would_meet_drawn_ones_too() {
    let mut laid = 0;
    for (dungeon, chamber) in chambered() {
        for relic in dungeon.relics.iter().filter(|relic| relic.room == chamber.room) {
            laid += 1;
            let [min_x, min_y, max_x, max_y, _] = relic.solid;
            let reach = relic.glow[2];
            for piece in &chamber.pieces {
                let [west, north, east, south, bottom, _] = piece.bounds;
                let meets = min_x < east && max_x > west && min_y < south && max_y > north && bottom < reach;
                assert!(!meets, "a relic in a {:?} stands in its {}", chamber.kind, piece.kind);
            }
        }
    }
    assert!(laid > 0, "{laid} relics in chambers");
}
