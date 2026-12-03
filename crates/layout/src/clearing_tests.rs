//! The clearing's tests: ways stopped at what stands at a place's middle, bent round rooms, and what a way runs
//! over left out with what is its own.

use super::*;

fn way(points: Vec<[f64; 2]>) -> Path {
    Path { tier: Tier::Track, points, crossings: Vec::new(), heights: Vec::new() }
}

#[test]
fn a_ways_point_by_a_room_is_pushed_out_past_the_ways_half_width() {
    // A track bending at a point a metre south of a house walked into.
    let house = crate::seat::Seated {
        model: 1,
        at: [0.0; 3],
        yaw: 0.0,
        building: true,
        footprint: [-5.0, -10.0, 5.0, 0.0],
        kind: "house".to_owned(),
        open: true,
        grounded: true,
    };
    let seating = Seating { buildings: vec![house], ..Seating::default() };
    // The bend a metre south of its wall, and a metre inside it.
    for bend in [[0.0, 1.0], [0.0, -1.0]] {
        let mut ways = vec![way(vec![[-40.0, 10.0], bend, [40.0, 10.0]])];
        round_rooms(&mut ways, &seating);
        let reach = Tier::Track.width() / 2.0 + 0.3;
        for pair in ways[0].points.windows(2) {
            for tenth in 0..=10 {
                let share = f64::from(tenth) / 10.0;
                let at =
                    [pair[0][0] + (pair[1][0] - pair[0][0]) * share, pair[0][1] + (pair[1][1] - pair[0][1]) * share];
                assert!(at[0].abs() > 5.0 + reach || at[1] >= reach - 1e-9, "{at:?} grazes the house: {ways:?}");
            }
        }
    }
}

#[test]
fn a_way_ending_outside_the_rim_near_the_middle_is_left_as_it_is() {
    // Its end within a cell of the middle, but past the rim: nothing of it stands in the piece.
    let keep = 3.0 + Tier::Track.width() / 2.0 + 1.2;
    let end = [keep + 0.5, 0.0];
    assert!(distance(end, [0.0, 0.0]) < CELL_M, "the end is within a cell of the middle");
    let mut ways = vec![way(vec![[100.0, 0.0], end])];
    end_at_rim(&mut ways, [0.0, 0.0], ([0.0, 0.0], 3.0));
    assert_eq!(ways[0].points, vec![[100.0, 0.0], end]);
}

#[test]
fn a_way_of_one_straight_segment_stops_at_the_rim_too() {
    // A gate at the middle, a way straight to it from 100 m east, either way round.
    let mut ways = vec![way(vec![[100.0, 0.0], [0.0, 0.0]]), way(vec![[0.0, 0.0], [0.0, 100.0]])];
    end_at_rim(&mut ways, [0.0, 0.0], ([0.0, 0.0], 5.0));
    let keep = 5.0 + Tier::Track.width() / 2.0 + 1.2;
    for way in &ways {
        assert_eq!(way.points.len(), 2, "{way:?}");
        let nearest = way.points.iter().map(|&point| distance(point, [0.0, 0.0])).fold(f64::INFINITY, f64::min);
        assert!(nearest >= keep && nearest < keep + 0.3, "stopped at the rim: {way:?}");
    }
}

#[test]
fn the_ways_stopped_at_a_pieces_rim_are_joined_round_it_and_never_through_it() {
    // Three ways come to a tower at the middle from the east, the north and the west, each stopped at its rim.
    let mut ways = vec![
        way(vec![[100.0, 0.0], [50.0, 0.0], [0.0, 0.0]]),
        way(vec![[0.0, -100.0], [0.0, -50.0], [0.0, 0.0]]),
        way(vec![[-100.0, 0.0], [-50.0, 0.0], [0.0, 0.0]]),
    ];
    end_at_rim(&mut ways, [0.0, 0.0], ([0.0, 0.0], 8.0));
    let field = Field::level(-160.0, -160.0, 40, 40);
    let round = round_rim(&ways, [0.0, 0.0], 8.0, &field, &Seating::default());
    assert_eq!(round.len(), 2, "three ends joined by two, the widest gap (the south) left open");
    for path in &round {
        assert!(path.points.iter().all(|&point| distance(point, [0.0, 0.0]) > 8.0), "round the rim, not through it");
        let ends = [path.points[0], path.points[path.points.len() - 1]];
        for end in ends {
            assert!(ways.iter().any(|way| way.points.last() == Some(&end)), "each joins a way's end: {end:?}");
        }
        assert!(path.points.iter().all(|point| point[1] <= 1e-9), "by the north, the way round the closed side");
    }
    assert!(round_rim(&ways[..1], [0.0, 0.0], 8.0, &field, &Seating::default()).is_empty(), "one alone joins nothing");
    let hut = |footprint: [f64; 4]| crate::seat::Seated {
        model: 0,
        at: [0.0, 0.0, 0.0],
        yaw: 0.0,
        building: false,
        footprint,
        kind: String::new(),
        open: false,
        grounded: false,
    };
    // A hut between the north and the east ways: the way round goes out past it.
    let mut seating = Seating { props: vec![hut([6.0, -12.0, 10.0, -6.0])], ..Seating::default() };
    let round = round_rim(&ways, [0.0, 0.0], 8.0, &field, &seating);
    let past =
        |path: &Path| path.points[1..path.points.len() - 1].iter().all(|&point| distance(point, [0.0; 2]) > 18.0);
    assert_eq!(round.len(), 2, "both joins still laid: {round:?}");
    assert!(round.iter().any(past), "the one by the hut runs out past it: {round:?}");
    seating.props.push(hut([-30.0, -30.0, 30.0, -8.6]));
    let round = round_rim(&ways, [0.0, 0.0], 8.0, &field, &seating);
    assert!(round.iter().all(|path| path.points.iter().all(|point| point[1] > -8.0)), "none north: {round:?}");
}

#[test]
fn a_building_a_way_runs_by_goes_with_its_pads_plinth_and_stairs() {
    use crate::seat::{Seating, seat};
    let field = Field::level(-96.0, -96.0, 24, 24);
    let section = vec![true; field.columns * field.rows];
    let land = land::grid::Grid::new(40, 40, -1000.0, -1000.0, 50.0).like(5.0);
    let coast = land.like(land::relief::COAST_REACH_M);
    let ground = land::ground::Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &Default::default(), 1);
    // A barn of the plan library turned 30 degrees at the origin, and a way in to its door.
    let barn =
        town::plans_library().entries.iter().find(|entry| entry.kind == town::kinds::Kind::Barn).expect("a barn");
    let anchor = town::grown::Anchor { district: town::districts::District::Residential, way: 0, sample: 0, side: 1 };
    let building = town::grown::Building {
        anchor,
        plan: barn.id,
        kind: "barn".to_owned(),
        at: [0.0, 0.0, 5.0],
        yaw: 30.0,
        corners: [[0.0; 2]; 4],
        door: [0.0; 3],
        front: town::grown::Front::Clearing,
        district: town::districts::District::Residential,
        footing: town::grown::Footing::Plinth { low: 4.0 },
    };
    let stands = vec![
        town::grown::Stand::new(town::grown::StandKind::Plinth, [0.0, 0.0, 4.0], [8.0, 8.0, 0.6], 30.0),
        town::grown::Stand::new(town::grown::StandKind::Stairs, [4.0, 9.0, 4.4], [1.2, 2.0, 0.6], 30.0),
    ];
    let town = town::grown::Town { buildings: vec![building], stands, ..Default::default() };
    let mut seating = Seating::default();
    seat(&mut seating, (&crate::book::Book::default(), &town), &ground, (&field, &section), &|_| true);
    assert!(!seating.pads.is_empty() && seating.solids.iter().any(|solid| solid.lean != 0.0), "seated with its stairs");
    // A house walked into beside it, and a flight leaning out from its door, turned as the barn is but nearer the
    // house: they stay.
    // 2 m past the barn's +z wall, half a metre short of the house's.
    let barn = seating.buildings[0].clone();
    let (middle, _, half) = barn.frame();
    let theirs = barn.world([0.0, half[1] + 2.0]);
    let out = [(theirs[0] - middle[0]) / (half[1] + 2.0), (theirs[1] - middle[1]) / (half[1] + 2.0)];
    let plan = &crate::book::plans()[&town::plan_library::FIRST_PLAN_ID];
    let house_half = (plan.max[2] - plan.min[2]) / 2.0 + 0.5;
    let house = crate::seat::Seated {
        model: town::plan_library::FIRST_PLAN_ID,
        at: [theirs[0] + out[0] * house_half, theirs[1] + out[1] * house_half, 5.0],
        yaw: 210.0,
        building: true,
        footprint: [0.0; 4],
        kind: "house".to_owned(),
        open: true,
        grounded: false,
    };
    let flight = city::solids::Solid::upright(
        city::solids::Shape::Block,
        [theirs[0], theirs[1], 5.0],
        [1.2, 2.0, 0.6],
        city::solids::Material::Stone,
    );
    seating.solids.push(city::solids::Solid { lean: 0.3, ..flight.turned(30_f64.to_radians()) });
    assert!(seating.buildings[0].gap(theirs) <= town::standing::DOOR_STREET_M, "within the barn's stairs' reach");
    seating.buildings.push(house);
    keep_off_paths(&mut seating, &[way(vec![[-40.0, 0.0], [40.0, 0.0]])], &|_, _| 5.0);
    assert!(seating.buildings.len() == 1 && seating.pads.is_empty(), "{:?}", seating.pads);
    assert_eq!(seating.solids.len(), 1, "its plinth and stairs go with it, its neighbour's stay: {:?}", seating.solids);
}

#[test]
fn a_ring_of_huts_past_a_places_middle_holds_the_ways_at_its_own_edge() {
    // Six huts of the plan library ringing a clearing 30 m east of the middle, their doors facing in.
    let ring = [30.0, 0.0];
    let huts: Vec<crate::seat::Seated> = (0..6)
        .map(|nth| {
            let turn = f64::from(nth) * TAU / 6.0;
            let at = [ring[0] + 14.0 * libm::cos(turn), ring[1] + 14.0 * libm::sin(turn)];
            crate::seat::Seated {
                model: town::plan_library::FIRST_PLAN_ID,
                at: [at[0], at[1], 5.0],
                yaw: 0.0,
                building: true,
                footprint: [at[0] - 4.0, at[1] - 4.4, at[0] + 4.0, at[1] + 4.4],
                kind: "hut".to_owned(),
                open: true,
                grounded: false,
            }
        })
        .collect();
    let seating = Seating { buildings: huts, ..Seating::default() };
    let (middle, rim) = rim_of(&seating, [0.0, 0.0]);
    assert!(distance(middle, ring) < 1e-6, "round the ring's own middle: {middle:?}");
    assert!(rim > 14.0 && rim < 21.0, "to its farthest corner: {rim}");
    // A way in from the far side stops at the ring's edge, not 30 m short of it.
    let mut ways = vec![way(vec![[100.0, 0.0], [60.0, 0.0], [0.0, 0.0]])];
    end_at_rim(&mut ways, [0.0, 0.0], (middle, rim));
    let end = *ways[0].points.last().expect("an end");
    let off = distance(end, ring);
    assert!(off > rim && off < rim + Tier::Track.width() / 2.0 + 1.5, "{end:?} {off} {rim}");
}

#[test]
fn a_building_s_turned_plinth_stands_over_a_point_only_where_its_own_box_holds_it_and_reaches_to_its_corners() {
    use city::solids::{Material, Shape, Solid};
    // A plinth 10 m square turned 45 degrees: its square box reaches 7.07 m each way, its walls only 5 m.
    let plinth = Solid::upright(Shape::Block, [0.0, 0.0, 0.0], [10.0, 10.0, 1.0], Material::Stone).turned(PI / 4.0);
    // Its building, so the plinth is a building's and not a set piece's.
    let building = crate::seat::Seated {
        model: 1,
        at: [0.0, 0.0, 1.0],
        yaw: 0.0,
        building: true,
        footprint: [-3.0, -3.0, 3.0, 3.0],
        kind: String::new(),
        open: false,
        grounded: false,
    };
    let seating = Seating { solids: vec![plinth], buildings: vec![building], ..Seating::default() };
    // In its square box's corner, outside the plinth: nothing stands over it.
    assert_eq!(rim_of(&seating, [6.0, 6.0]).1, 0.0);
    // Over it: its rim is its farthest turned corner, 7.07 m from its middle.
    let (middle, rim) = rim_of(&seating, [0.0, 0.0]);
    assert_eq!(middle, [0.0, 0.0]);
    assert!((rim - 50.0_f64.sqrt()).abs() < 1e-9, "{rim}");
    // A set piece's solid, with no building, stands over all its box square to the world.
    let piece = Seating { solids: seating.solids.clone(), ..Seating::default() };
    assert!(rim_of(&piece, [6.0, 6.0]).1 > 0.0);
}
