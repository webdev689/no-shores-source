//! The lighthouse's stair: a body climbs it from the door at its foot to the gallery, never a step higher than a
//! stair's riser, through the door's opening, and lands where the rail is open.

use super::*;
use crate::book::Book;
use crate::brief::AreaKind;
use crate::collide::{Box3, seated_boxes};
use crate::pieces::Kit;
use crate::seat::Seating;
use land::ground::Ground;

/// Ground standing level at 100 m, as `plan_tests` lays it.
fn level_ground() -> Ground {
    let land = land::grid::Grid::new(40, 40, -1000.0, -1000.0, 50.0).like(100.0);
    let coast = land.like(land::relief::COAST_REACH_M);
    let edits = land::edits::Edits::default();
    Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &edits, 1)
}

/// A lighthouse built at `at` for `seed`, and every box a body meets of it.
fn built(at: [f64; 2], seed: u32) -> (Seating, Vec<Box3>, f64) {
    let ground = level_ground();
    let book = Book::default();
    let area = Area {
        kind: AreaKind::Lighthouse,
        name: "Grey Point Light".into(),
        at,
        radius: 30.0,
        leads_to: None,
        crosses: false,
    };
    let mut seating = Seating::default();
    let mut kit = Kit { ground: &ground, book: &book, seed, draws: 0, into: &mut seating };
    lighthouse(&mut kit, &area);
    widows_light(&mut kit, &area);
    let floor = ground.height_at(at[0], at[1]);
    let ring = vec![
        [at[0] - 60.0, at[1] - 60.0],
        [at[0] + 60.0, at[1] - 60.0],
        [at[0] + 60.0, at[1] + 60.0],
        [at[0] - 60.0, at[1] + 60.0],
    ];
    let boxes = seated_boxes(&seating, &ring, &book);
    (seating, boxes, floor)
}

/// The gallery's floor: the top of what stands over its ring between the lantern room and the rail.
fn gallery_floor(boxes: &[Box3], at: [f64; 2]) -> f64 {
    let (x, y) = (at[0] + 3.0, at[1]);
    boxes
        .iter()
        .filter(|found| found[0] <= x && x <= found[2] && found[1] <= y && y <= found[3])
        .map(|found| found[4])
        .fold(f64::MIN, f64::max)
}

fn near(one: &Box3, two: &Box3, reach: f64) -> bool {
    one[0] - reach <= two[2] && two[0] - reach <= one[2] && one[1] - reach <= two[3] && two[1] - reach <= one[3]
}

/// The boxes a body climbs to from the ground at the door, each no more than a riser over one beside it.
fn climbed(boxes: &[Box3], foot: [f64; 2], ground: f64) -> Vec<usize> {
    let at_door = [foot[0] - 0.3, foot[1] - 0.3, foot[0] + 0.3, foot[1] + 0.3, ground, ground];
    let mut reached: Vec<usize> =
        (0..boxes.len()).filter(|&nth| near(&boxes[nth], &at_door, 1.0) && boxes[nth][4] <= ground + 0.25).collect();
    let mut nth = 0;
    while nth < reached.len() {
        let from = boxes[reached[nth]];
        for (next, found) in boxes.iter().enumerate() {
            let rise = found[4] - from[4];
            if !reached.contains(&next) && (-0.05..=0.25).contains(&rise) && near(&from, found, 0.3) {
                reached.push(next);
            }
        }
        nth += 1;
    }
    reached
}

#[test]
fn a_body_climbs_the_lights_stair_from_its_door_to_its_gallery_a_riser_at_a_time() {
    for seed in [1, 2, 3, 4, 5, 6, 7, 8, 42, 900] {
        let at = [12.0, -30.0];
        let (_, boxes, ground) = built(at, seed);
        let floor = gallery_floor(&boxes, at);
        assert!(floor > ground + 20.0, "the gallery stands over the point: {floor} over {ground}");
        let (door, way) = light_door(at);
        let reached = climbed(&boxes, [door[0] - way[0], door[1] - way[1]], ground);
        let top = reached.iter().map(|&nth| boxes[nth][4]).fold(f64::MIN, f64::max);
        assert!((top - floor).abs() < 0.05, "seed {seed}: the stair climbs to the gallery's floor, {top} of {floor}");
        let gallery = reached.iter().any(|&nth| {
            let found = boxes[nth];
            (found[4] - floor).abs() < 0.05 && found[0] <= at[0] + 2.0 && found[2] >= at[0] - 2.0
        });
        assert!(gallery, "seed {seed}: and onto the gallery itself");
    }
}

#[test]
fn the_doors_opening_lets_a_body_through_onto_the_stairs_first_step() {
    let at = [0.0, 0.0];
    let (seating, boxes, ground) = built(at, 3);
    let (door, _) = light_door(at);
    let arch =
        seating.solids.iter().find(|solid| matches!(solid.shape, city::solids::Shape::Arch { .. })).expect("the door");
    assert!(
        (arch.at[0] - door[0]).abs() < 1e-9 && (arch.at[1] - door[1]).abs() < 1e-9,
        "the door stands at the stair's foot"
    );
    // Over the door's middle, nothing hangs lower than a body's head over the first step.
    let over = boxes
        .iter()
        .filter(|found| found[0] < door[0] && door[0] < found[2] && found[1] < door[1] && door[1] < found[3]);
    let low = over.filter(|found| found[5] > ground + 0.3).map(|found| found[5]).fold(f64::MAX, f64::min);
    assert!(low > ground + 0.2 + 1.8, "a body walks through the door upright, its head under {low}");
    // Its leaf shut is a box across the whole opening, as high as a body, and nothing drawn: the room opens it.
    let leaf = [door[0] + DOOR_LEAF_OUT_M, door[1]];
    let shut = seating
        .walls
        .iter()
        .find(|wall| wall[0] < leaf[0] && leaf[0] < wall[2] && wall[1] < leaf[1] && leaf[1] < wall[3]);
    let shut = shut.expect("the leaf's box");
    assert!(
        shut[3] - shut[1] >= DOOR_LEAF_ACROSS_M - 1e-9 && shut[4] - shut[5] > 2.0,
        "across the opening, a body's height"
    );
    assert!(boxes.contains(shut), "a box a body meets");
}

#[test]
fn the_rail_stands_round_the_gallery_but_where_the_stair_lands() {
    let at = [0.0, 0.0];
    let (seating, _, _) = built(at, 5);
    let rails: Vec<&city::solids::Solid> = seating
        .solids
        .iter()
        .filter(|solid| solid.material == city::solids::Material::Iron && solid.size[2] == RAIL_HIGH_M)
        .collect();
    assert_eq!(rails.len() as u32, RAIL_LENGTHS - 3, "three lengths left open where the stair lands");
}

#[test]
fn another_lighthouse_keeps_its_own_shape_with_no_stair_door_or_rail() {
    let ground = level_ground();
    let book = Book::default();
    let area = Area {
        kind: AreaKind::Lighthouse,
        name: "Shore Light".into(),
        at: [0.0, 0.0],
        radius: 30.0,
        leads_to: None,
        crosses: false,
    };
    let mut seating = Seating::default();
    let mut kit = Kit { ground: &ground, book: &book, seed: 3, draws: 0, into: &mut seating };
    lighthouse(&mut kit, &area);
    assert!(seating.walls.is_empty(), "no door's leaf");
    assert!(!seating.solids.iter().any(|solid| matches!(solid.shape, city::solids::Shape::Arch { .. })), "no door");
    assert!(!seating.solids.iter().any(|solid| solid.material == city::solids::Material::Timber), "no stair");
    assert_eq!(seating.solids.len(), 6, "its tower, gallery, glowing lantern room, dome and hut");
}

#[test]
fn nothing_stands_on_the_doors_line_before_its_arch() {
    let at = [0.0, 0.0];
    let (_, boxes, ground) = built(at, 3);
    let (door, _) = light_door(at);
    // The way to the door from the west, a body's width either side of its middle, a body's height over the ground.
    let reach = DOOR_LEAF_ACROSS_M / 2.0 - 0.5;
    let in_the_way = boxes.iter().any(|found| {
        found[2] > door[0] - 4.0
            && found[0] < door[0] - 1.0
            && found[3] > door[1] - reach
            && found[1] < door[1] + reach
            && found[5] < ground + 1.8
            && found[4] > ground + 0.5
    });
    assert!(!in_the_way, "the way up to the door is open");
}
