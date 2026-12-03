//! The dressing's tests: what stands beside a way keeps off a village's streets as off the layout's own ways.

use super::*;
use crate::book::Book;
use crate::seat::Seating;
use land::ground::Ground;

/// Ground standing level at 100 m, as `plan_tests` lays it.
fn level_ground() -> Ground {
    let land = land::grid::Grid::new(40, 40, -1000.0, -1000.0, 50.0).like(100.0);
    let coast = land.like(land::relief::COAST_REACH_M);
    let edits = land::edits::Edits::default();
    Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &edits, 1)
}

#[test]
fn lanterns_and_signposts_keep_off_a_village_s_street_a_track_runs_along() {
    let ground = level_ground();
    let book = Book::default();
    let hamlet = Area {
        kind: AreaKind::Hamlet,
        name: "Hamlet".into(),
        at: [0.0, 0.0],
        radius: 60.0,
        leads_to: None,
        crosses: false,
    };
    // The village's street runs from its middle west along the track that comes in to it.
    let street = town::grown::Way {
        kind: town::grown::WayKind::Street,
        width: town::grown::WayKind::Street.width(),
        points: vec![[-200.0, 0.0, 100.0], [0.0, 0.0, 100.0]],
    };
    let track =
        Path { tier: Tier::Track, points: vec![[-500.0, 0.0], [0.0, 0.0]], crossings: Vec::new(), heights: Vec::new() };
    let mut seating = Seating { ways: vec![street.clone()], ..Seating::default() };
    let mut kit = Kit { ground: &ground, book: &book, seed: 3, draws: 0, into: &mut seating };
    dress(&mut kit, &[hamlet], (&[track], 1), &[]);
    let standing: Vec<[f64; 2]> = seating
        .props
        .iter()
        .map(|prop| [prop.at[0], prop.at[1]])
        .chain(seating.solids.iter().map(|solid| [solid.at[0], solid.at[1]]))
        .collect();
    assert!(!standing.is_empty(), "the track is dressed");
    for at in standing.into_iter().filter(|at| at[0] > -200.0) {
        let off = off_line(at, [-200.0, 0.0], [0.0, 0.0]);
        assert!(off > street.width / 2.0 + 1.0 - 1e-9, "something {off} m off the street's middle at {at:?}");
    }
}
