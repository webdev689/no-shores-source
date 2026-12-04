//! What each hand-built chamber stands (`chamber.rs`), in its frame: along from its near end to its far one, across
//! from its left. Each solid and climbed piece stands only where the chamber's free cells stay one walk joining its
//! doorways (`ChamberBuild`); a piece drawn alone stands anywhere in the room.

use crate::chamber::{ChamberAsk, ChamberBuild, ChamberKind, ChamberStands};
use crate::lane::Lane;
use crate::{CELL_M, Side};

use ChamberStands::{Climbed, Drawn, Solid};

/// A landmark's glows' kinds the chambers burn: candles, a lantern, fungus and daylight.
const CHAMBER_CANDLES: f64 = 1.0;
const CHAMBER_LANTERN: f64 = 3.0;
const CHAMBER_FUNGUS: f64 = 5.0;
const CHAMBER_DAYLIGHT: f64 = 7.0;
/// The chapel's dais: each step's rise (m), within a body's step, and the lower step's tread along.
pub const CHAMBER_STEP_M: f64 = 0.3;
const CHAMBER_TREAD_M: f64 = 0.8;
/// Its pews: their depth along and their height, over a body's step so the page and the room agree they are walls.
/// Each lies within one cell of a foe's navmesh (an eighth of a cell, 0.4 m), so its way runs between every two rows.
const CHAMBER_PEW_DEEP_M: f64 = 0.4;
const CHAMBER_PEW_M: f64 = 0.55;
/// How far inside its navmesh cell a pew's faces stand (m), so the turn into the world's frame never carries one a
/// rounding past the cell's edge, where the bake would wall the next cell too and close the way between two rows.
const CHAMBER_PEW_INSIDE_M: f64 = 1e-6;

/// Builds a chamber of `kind`; whether all it must stand stood.
pub(crate) fn build(kind: ChamberKind, build: &mut ChamberBuild, lane: &mut Lane) -> bool {
    match kind {
        ChamberKind::Chapel => chapel(build, lane),
        ChamberKind::Pit => pit(build, lane),
        ChamberKind::Ship => ship(build, lane),
        ChamberKind::Gaol => gaol(build, lane),
    }
}

/// The `count` numbers from 0 drawn round from one drawn: every one of them, in a drawn order.
fn round_from(lane: &mut Lane, count: usize) -> Vec<usize> {
    let start = lane.below(count.max(1));
    (0..count).map(|nth| (start + nth) % count).collect()
}

/// The columns from 1 to `across - 2`, the middle first.
fn middle_out(across: usize) -> Vec<usize> {
    let mut columns: Vec<usize> = (1..across - 1).collect();
    columns.sort_by_key(|&column| ((2 * column + 1).abs_diff(across), column));
    columns
}

fn chapel(build: &mut ChamberBuild, lane: &mut Lane) -> bool {
    let frame = build.frame;
    let (long, along, across) = (frame.long(), frame.along, frame.across);
    // The dais spans the far end but its side aisles, or, where a doorway opens onto it, the longest run of it
    // clear of every doorway, two cells at least, the middle's first.
    let open = |column: &usize| !build.doorway_at(along - 1, *column) && !build.doorway_at(along - 2, *column);
    let runs = (1..across - 1).flat_map(|first| (first + 1..across - 1).map(move |last| (first, last)));
    let clear = runs.filter(|&(first, last)| (first..=last).all(|column| open(&column)));
    let Some((first, last)) =
        clear.max_by_key(|&(first, last)| (last - first, core::cmp::Reverse((first + last + 1).abs_diff(across))))
    else {
        return false;
    };
    let (near, far) = (first as f64 * CELL_M, (last + 1) as f64 * CELL_M);
    let (dais, middle, step) = ((along - 2) as f64 * CELL_M, (near + far) / 2.0, CHAMBER_STEP_M);
    let raised = build.stand_all(&[
        ("dais", [dais, near, long, far], [0.0, step], Side::West, Climbed),
        ("dais", [dais + CHAMBER_TREAD_M, near, long, far], [0.0, 2.0 * step], Side::West, Climbed),
        (
            "altar",
            [long - 2.4, middle - 0.9, long - 1.5, middle + 0.9],
            [2.0 * step, 2.0 * step + 1.0],
            Side::West,
            Solid,
        ),
    ]);
    if !raised {
        return false;
    }
    for beam in [middle - 0.7, middle + 0.7] {
        build.glow(long - 1.95, beam, 2.0 * step + 1.15, CHAMBER_CANDLES);
    }
    build.stand((
        "shaft",
        [dais + 0.6, middle - 1.2, long - 0.6, middle + 1.2],
        [2.0 * step, frame.height],
        Side::West,
        Drawn,
    ));
    build.glow(dais + CELL_M, middle, frame.height - 0.8, CHAMBER_DAYLIGHT);
    let (low, high) = ((across - 1) / 2, across / 2);
    for row in 1..=along - 4 {
        for (first, last) in [(1, low - 1), (high + 1, across - 2)] {
            for fore in [0.4, 2.0].map(|at| row as f64 * CELL_M + at) {
                let (fore, aft) = (fore + CHAMBER_PEW_INSIDE_M, fore + CHAMBER_PEW_DEEP_M - CHAMBER_PEW_INSIDE_M);
                let rect = [fore, first as f64 * CELL_M + 0.2, aft, (last + 1) as f64 * CELL_M - 0.2];
                build.stand(("pew", rect, [0.0, CHAMBER_PEW_M], Side::East, Solid));
            }
        }
    }
    // A fallen column lies across each side aisle, its foot by the wall, on a nave's row a body walks round, where
    // one is clear of the doorways.
    let rows = along - 4;
    for (aisle, foot) in [(0, Side::North), (across - 1, Side::South)] {
        let beam = aisle as f64 * CELL_M;
        round_from(lane, rows).into_iter().any(|nth| {
            let fore = (nth + 1) as f64 * CELL_M + 1.2;
            build.stand(("column", [fore, beam + 0.1, fore + 0.8, beam + CELL_M - 0.1], [0.0, 0.8], foot, Solid))
        });
    }
    true
}

fn pit(build: &mut ChamberBuild, lane: &mut Lane) -> bool {
    let (frame, dungeon) = (build.frame, build.dungeon);
    let found = &dungeon.rooms[build.room];
    let (first, last) = crate::chamber_pit_cells(found.width);
    let (west, north) = ((found.x + first) as f64 * CELL_M, (found.y + first) as f64 * CELL_M);
    let span = (last + 1 - first) as f64 * CELL_M;
    let [near, left, far, right] = frame.local_rect([west, north, west + span, north + span]);
    let (deep, middle) = (crate::CHAMBER_PIT_DEEP_M, (left + right) / 2.0);
    let leg = |fore: f64, beam: f64| -> ChamberAsk {
        ("leg", [fore - 0.2, beam - 0.2, fore + 0.2, beam + 0.2], [0.0, 6.4], Side::East, Solid)
    };
    // The pit's solid stands to the headframe's top: a body climbs any wall, and on a lower one would stand over the
    // drawn hollow; under the ceiling there is no room for one on it.
    let framed = build.stand_all(&[
        ("pit", [near, left, far, right], [0.0, 6.4], Side::East, Solid),
        leg(near + 0.25, left + 0.25),
        leg(near + 0.25, right - 0.25),
        leg(far - 0.25, left + 0.25),
        leg(far - 0.25, right - 0.25),
        ("hollow", [near, left, far, right], [-deep, 0.0], Side::East, Drawn),
        ("headframe", [near, left, far, right], [0.0, 6.4], Side::East, Drawn),
        ("ladder", [near + 0.05, middle - 0.3, near + 0.2, middle + 0.3], [-deep, 1.0], Side::East, Drawn),
        (
            "cage",
            [(near + far) / 2.0 - 0.7, middle - 0.7, (near + far) / 2.0 + 0.7, middle + 0.7],
            [0.6, 2.8],
            Side::East,
            Drawn,
        ),
        ("rails", [near - 1.6, left - 1.6, far + 1.6, right + 1.6], [0.0, 0.12], Side::East, Drawn),
    ]);
    if !framed {
        return false;
    }
    // The cart stands on the rails beside a cell of the pit's side, the four sides round from a drawn one.
    let cells = |from: f64, to: f64| {
        let first = (from / CELL_M).round() as usize;
        (first..(to / CELL_M).round() as usize).map(|cell| (cell as f64 + 0.5) * CELL_M).collect::<Vec<f64>>()
    };
    let mut carts: Vec<ChamberAsk> = Vec::new();
    for at in cells(left, right) {
        for line in [near - 1.6, far + 1.6] {
            carts.push(("cart", [line - 0.5, at - 0.7, line + 0.5, at + 0.7], [0.0, 1.1], Side::South, Solid));
        }
    }
    for at in cells(near, far) {
        for line in [left - 1.6, right + 1.6] {
            carts.push(("cart", [at - 0.7, line - 0.5, at + 0.7, line + 0.5], [0.0, 1.1], Side::East, Solid));
        }
    }
    let carted = round_from(lane, carts.len()).into_iter().any(|nth| build.stand(carts[nth]));
    // The winch stands past the rails at the far end, where they leave it room.
    let long = frame.long();
    let winched = far + 2.1 <= long - 2.8
        && middle_out(frame.across).into_iter().any(|column| {
            let beam = (column as f64 + 0.5) * CELL_M;
            build.stand(("winch", [long - 2.8, beam - 0.8, long - 1.4, beam + 0.8], [0.0, 1.4], Side::West, Solid))
        });
    for (fore, beam) in
        [(near - 0.5, left - 0.5), (near - 0.5, right + 0.5), (far + 0.5, left - 0.5), (far + 0.5, right + 0.5)]
    {
        let post = [fore - 0.125, beam - 0.125, fore + 0.125, beam + 0.125];
        if build.stand(("post", post, [0.0, 2.4], Side::East, Solid)) {
            build.glow(fore, beam, 2.25, CHAMBER_LANTERN);
        }
    }
    carted && winched
}

fn ship(build: &mut ChamberBuild, lane: &mut Lane) -> bool {
    let frame = build.frame;
    let (long, wide, along, across) = (frame.long(), frame.wide(), frame.along, frame.across);
    // The hull's two cells across, as the cave was cut for them (`chamber_hull_cleared`), from the frame's left.
    let low = (across - 2) / 2;
    let left = if matches!(frame.far, Side::West | Side::South) { across - 2 - low } else { low };
    // Laid with its breach on its wider side, `aside` across from that side's far wall in the frame's own terms.
    let open_right = across - 2 - left >= left;
    let aside = |beam: f64| if open_right { beam } else { wide - beam };
    let open = if open_right { Side::South } else { Side::North };
    let turned = |(kind, [fore0, beam0, fore1, beam1], heights, facing, stands): ChamberAsk| -> ChamberAsk {
        let (one, two) = (aside(beam0), aside(beam1));
        let facing = if facing == Side::South {
            open
        } else if facing == Side::North {
            open.opposite()
        } else {
            facing
        };
        (kind, [fore0, one.min(two), fore1, one.max(two)], heights, facing, stands)
    };
    let band_cells = left.min(across - 2 - left);
    let band = band_cells as f64 * CELL_M;
    let (stern, bow, middle) = (CELL_M, long - CELL_M, long / 2.0);
    let (inner, outer) = (band + 0.45, band + 2.0 * CELL_M - 0.45);
    let hull = [
        ("hull", [stern + 0.2, inner, bow - 0.2, outer], [-1.2, 3.4], Side::South, Drawn),
        ("side", [stern + 0.3, inner, bow - 0.3, inner + 0.3], [0.0, 1.6], Side::North, Solid),
        ("side", [stern + 0.3, outer - 0.3, middle - 0.9, outer], [0.0, 3.0], Side::South, Solid),
        ("side", [middle + 0.9, outer - 0.3, bow - 0.3, outer], [0.0, 3.0], Side::South, Solid),
        ("bow", [bow - 0.6, inner, bow - 0.2, outer], [0.0, 3.4], Side::East, Solid),
        ("stern", [stern + 0.2, inner, stern + 0.6, outer], [0.0, 1.2], Side::West, Solid),
        ("keel", [stern + 1.0, outer, middle - 1.2, outer + 0.3], [0.0, 0.6], Side::South, Solid),
        ("keel", [middle + 1.2, outer, bow - 1.0, outer + 0.3], [0.0, 0.6], Side::South, Solid),
        ("breach", [middle - 0.9, outer - 0.3, middle + 0.9, outer], [0.0, 3.0], Side::South, Drawn),
        (
            "mast",
            [middle + 1.8, band + CELL_M - 0.25, middle + 2.3, band + CELL_M + 0.25],
            [0.0, 2.2],
            Side::East,
            Solid,
        ),
    ];
    if !build.stand_all(&hull.map(turned)) {
        return false;
    }
    // Its spar lies across the open side on a row clear of the breach, out to the cave's wall.
    let open_cell = |row: usize, cell: usize| if open_right { (row, cell) } else { (row, across - 1 - cell) };
    let rows: Vec<usize> = (1..along - 1).filter(|row| (*row as f64 * CELL_M + 1.6 - middle).abs() > 2.4).collect();
    let spar = round_from(lane, rows.len()).into_iter().any(|nth| {
        let row = rows[nth];
        let reach = (band_cells + 2..across).take_while(|&cell| {
            let (i, j) = open_cell(row, cell);
            build.own_at(i, j)
        });
        let Some(last) = reach.last() else { return false };
        let fore = row as f64 * CELL_M + 1.3;
        let rect = [fore, outer + 0.3, fore + 0.6, (last + 1) as f64 * CELL_M - 0.3];
        build.stand(turned(("spar", rect, [0.0, 0.6], Side::South, Solid)))
    });
    let barrels = [
        ("barrel", [bow - 1.6, band + 1.1, bow - 1.0, band + 1.7], [0.0, 0.9], Side::East, Solid),
        ("barrel", [bow - 1.6, band + 1.85, bow - 1.0, band + 2.45], [0.0, 0.9], Side::East, Solid),
        ("barrel", [bow - 2.5, band + 1.2, bow - 1.6, band + 1.8], [0.0, 0.6], Side::West, Solid),
    ];
    build.stand_all(&barrels.map(turned));
    let lantern = middle - 1.4;
    let hung = (
        "lantern",
        [lantern - 0.15, band + CELL_M - 0.15, lantern + 0.15, band + CELL_M + 0.15],
        [2.0, 3.4],
        Side::East,
        Drawn,
    );
    build.stand(turned(hung));
    let [fore, beam] = [lantern, aside(band + CELL_M)];
    build.glow(fore, beam, 2.2, CHAMBER_LANTERN);
    for (fore, beam) in [(stern + 1.0, inner - 0.25), (middle, inner - 0.25), (bow + 0.4, band + CELL_M)] {
        let rect = [fore - 0.4, beam - 0.4, fore + 0.4, beam + 0.4];
        if build.stand(turned(("fungus", rect, [0.0, 0.4], Side::East, Drawn))) {
            build.glow(fore, aside(beam), 0.3, CHAMBER_FUNGUS);
        }
    }
    spar
}

fn gaol(build: &mut ChamberBuild, lane: &mut Lane) -> bool {
    let frame = build.frame;
    let (wide, along, across, height) = (frame.wide(), frame.along, frame.across, frame.height);
    let head = (along - 1) as f64 * CELL_M;
    // The gaoler's table and chair first: the cells stand round them.
    let seated = middle_out(across).into_iter().any(|column| {
        let beam = column as f64 * CELL_M;
        build.stand_all(&[
            ("table", [head + 0.5, beam + 0.8, head + 1.3, beam + 2.4], [0.0, 0.8], Side::West, Solid),
            ("chair", [head + 1.6, beam + 1.35, head + 2.1, beam + 1.85], [0.0, 1.0], Side::West, Solid),
        ])
    });
    if !seated {
        return false;
    }
    let edge = (across - 1) as f64 * CELL_M;
    // Each wall's cells: its front's bars, its inside from wall to bars, where its door swings in, and the hall's side.
    let walls = [
        (0, [CELL_M - 0.16, CELL_M - 0.04], [0.05, CELL_M - 0.16], [CELL_M - 1.3, CELL_M - 0.16], Side::South),
        (across - 1, [edge + 0.04, edge + 0.16], [edge + 0.16, wide - 0.05], [edge + 0.16, edge + 1.3], Side::North),
    ];
    for (column, [front, back], [inside, wall], [swung, hinge], hall) in walls {
        for row in 1..along - 1 {
            if build.doorway_at(row, column) || !build.own_at(row, column) {
                continue;
            }
            let at = row as f64 * CELL_M;
            build.stand_all(&[
                ("bars", [at + 0.04, front, at + 1.0, back], [0.0, 2.8], hall, Solid),
                ("bars", [at + 2.2, front, at + CELL_M - 0.04, back], [0.0, 2.8], hall, Solid),
                ("divider", [at + 0.04, inside, at + 0.12, wall], [0.0, 2.8], Side::East, Solid),
                ("divider", [at + CELL_M - 0.12, inside, at + CELL_M - 0.04, wall], [0.0, 2.8], Side::West, Solid),
                ("door", [at + 1.0, swung, at + 1.08, hinge], [0.05, 2.4], hall, Solid),
            ]);
        }
    }
    for row in (1..along - 1).step_by(2) {
        let (fore, beam) = (row as f64 * CELL_M + 1.6, wide / 2.0 + (lane.draw() - 0.5) * 1.2);
        let hang = 1.6 + lane.draw() * 1.6;
        build.stand((
            "chains",
            [fore - 0.06, beam - 0.06, fore + 0.06, beam + 0.06],
            [height - hang, height],
            Side::East,
            Drawn,
        ));
    }
    true
}
