//! The paths' tests: the network joining a layout's areas, and the distances its ways keep.

use super::*;

#[test]
fn a_square_of_points_is_joined_by_a_tree_and_one_loop() {
    let points = [[0.0, 0.0], [100.0, 0.0], [100.0, 100.0], [0.0, 100.0]];
    let (tree, closing) = network(&points, 1);
    assert_eq!(tree.len(), 3);
    assert_eq!(closing.len(), 1);
    let (none_tree, none_closing) = network(&points, 0);
    assert_eq!((none_tree.len(), none_closing.len()), (3, 0));
}

#[test]
fn a_way_over_a_river_a_cell_wide_sets_foot_in_it_so_its_crossing_is_found() {
    // Level dry land 400 m across, all claimed, a river a cell wide running north and south through its middle.
    let (columns, west) = (50, -200.0);
    let count = columns * columns;
    let centre = |at: usize| west + ((at % columns) as f64 + 0.5) * CELL_M;
    let field = Field {
        west,
        north: west,
        columns,
        rows: columns,
        height: vec![5.0; count],
        water: (0..count).map(|at| if (centre(at) - 4.0).abs() < 1.0 { Water::River } else { Water::Dry }).collect(),
        slope: vec![0.0; count],
        claimed: vec![true; count],
        to_sea: vec![1e6; count],
        to_fresh: vec![1e6; count],
        inside: vec![1e6; count],
        seaward: [0.0, -1.0],
    };
    let cells = find(
        &field,
        [[-120.0, 30.0], [120.0, -30.0]],
        0.3,
        &vec![false; count],
        &Blocked(vec![false; count], vec![false; count], Vec::new()),
        7,
    )
    .expect("a way is found");
    assert!(cells.iter().any(|&at| field.water[at] == Water::River), "it steps into the river");
    assert_eq!(crossings(&field, &cells).len(), 1, "and its one crossing is found");
}

#[test]
fn crossing_segments_are_found_and_touching_ones_are_not() {
    assert!(segments_cross([0.0, 0.0], [10.0, 10.0], [0.0, 10.0], [10.0, 0.0]));
    assert!(!segments_cross([0.0, 0.0], [10.0, 0.0], [10.0, 0.0], [10.0, 10.0]));
}

#[test]
fn two_segments_are_as_far_apart_as_their_nearest_points() {
    assert!(segments_apart([[0.0, 0.0], [10.0, 0.0]], [[5.0, -5.0], [5.0, 5.0]]) == 0.0, "crossing");
    assert!((segments_apart([[0.0, 0.0], [10.0, 0.0]], [[5.0, 3.0], [20.0, 9.0]]) - 3.0).abs() < 1e-9);
    assert!((segments_apart([[0.0, 0.0], [0.0, 0.0]], [[3.0, 4.0], [3.0, 4.0]]) - 5.0).abs() < 1e-9, "points");
}

#[test]
fn a_footprint_is_as_far_from_a_segment_as_their_nearest_points() {
    let print = [0.0, 0.0, 4.0, 2.0];
    assert_eq!(rect_off_line(print, [-5.0, 1.0], [10.0, 1.0]), 0.0, "through it");
    assert!((rect_off_line(print, [-5.0, 5.0], [10.0, 5.0]) - 3.0).abs() < 1e-12, "past its south side");
    // Passing its corner at a slant: nearest at the corner, not at either end.
    let slant = rect_off_line(print, [6.0, 0.0], [4.0, -2.0]);
    assert!((slant - 2.0_f64.sqrt()).abs() < 1e-12, "{slant}");
}

/// Level dry land 400 m across, all claimed.
fn level_field() -> Field {
    let (columns, west) = (50, -200.0);
    let count = columns * columns;
    Field {
        west,
        north: west,
        columns,
        rows: columns,
        height: vec![5.0; count],
        water: vec![Water::Dry; count],
        slope: vec![0.0; count],
        claimed: vec![true; count],
        to_sea: vec![1e6; count],
        to_fresh: vec![1e6; count],
        inside: vec![1e6; count],
        seaward: [0.0, -1.0],
    }
}

#[test]
fn a_way_keeps_off_a_terrace_and_its_ramp_along_its_whole_laid_line() {
    // A strip across the straight way between two hubs, a ramp off its end beside the way's line, as a hamlet's lane
    // terrace stands; and strips from either side in turn, which a way winds between: each line, its half and its
    // edge's fall.
    let crossed = vec![[-3.0, -100.0, -3.0, 2.0, 5.0], [-3.0, 2.0, 9.0, 5.0, 4.0], [40.0, 30.0, 70.0, 10.0, 5.0]];
    let winding = vec![[-40.0, -200.0, -40.0, 4.0, 5.0], [0.0, 200.0, 0.0, -4.0, 5.0], [40.0, -200.0, 40.0, 4.0, 5.0]];
    let cases = [
        (&crossed, [[-100.0, -4.0], [100.0, -2.0]], 7),
        (&crossed, [[-90.0, 30.0], [110.0, 8.0]], 3),
        (&winding, [[-100.0, 0.0], [100.0, 0.0]], 5),
    ];
    for (capsules, hubs, seed) in cases {
        let paths = laid_by(capsules, hubs, seed);
        for path in &paths {
            for pair in path.points.windows(2) {
                for &[x1, y1, x2, y2, reach] in capsules {
                    let apart = segments_apart([pair[0], pair[1]], [[x1, y1], [x2, y2]]);
                    assert!(apart > reach + path.tier.width() / 2.0, "{pair:?} {apart} m from {x1}, {y1} - {x2}, {y2}");
                }
            }
        }
    }
}

/// The track laid between two hubs on level ground, round capsules walled as a hamlet's terraces are.
fn laid_by(capsules: &[[f64; 5]], hubs: [[f64; 2]; 2], seed: u32) -> Vec<Path> {
    let field = level_field();
    let count = field.columns * field.rows;
    let walled: Vec<bool> = (0..count)
        .map(|at| {
            let centre = field.centre(at % field.columns, at / field.columns);
            capsules.iter().any(|&[x1, y1, x2, y2, reach]| off_line(centre, [x1, y1], [x2, y2]) <= reach)
        })
        .collect();
    let blocked = Blocked(vec![false; count], walled, capsules.to_vec());
    let area = |at: [f64; 2]| Area {
        kind: AreaKind::Hamlet,
        name: String::new(),
        at,
        radius: 20.0,
        leads_to: None,
        crosses: false,
    };
    let areas = [area(hubs[0]), area(hubs[1])];
    let (paths, joined) =
        lay(&field, (&areas, &hubs), &[(0, 1, Tier::Track)], &blocked, &[Vec::new(), Vec::new()], seed);
    assert_eq!(joined.len(), 1, "the hubs are joined");
    paths
}
