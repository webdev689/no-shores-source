//! A walk-in building turned to any yaw: its rooms stand true in its walls, its doors stay open to a body, its stair
//! climbs, nothing is furnished on the stair or in a door's way in, and a quarter turn builds the same solids and boxes
//! as a building square to the compass did. Every building here is a real one of the town's plan library
//! (`town::plans_library`), furnished from the forged props.

use super::boxes::boxes_of;
use super::*;
use crate::collide::Box3;
use crate::collide::STRIPS_KEEP_M;
use crate::seat::Seating;
use land::ground::Ground;
use std::sync::OnceLock;

/// The yaws off the quarter turns every turned check is made at, degrees.
const TURNED: [f64; 3] = [30.0, 45.0, 137.0];
/// The turns at which walk-ins crowded a cell most before their strips loosened: walked too, loosened as they are.
const CROWDED: [f64; 4] = [110.0, 117.0, 161.0, 305.0];
/// Where every building stands: level ground at 100 m.
const AT: [f64; 3] = [0.0, 0.0, 100.0];
/// A body's width a doorway leaves clear at least, metres.
const DOORWAY_M: f64 = 0.9;
/// How far a body steps up and where its head is, over its feet, metres (`collide`).
const STEP_M: f64 = 0.45;
const HEAD_M: f64 = 1.8;

fn book() -> &'static Book {
    static BOOK: OnceLock<Book> = OnceLock::new();
    BOOK.get_or_init(|| {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let read = |path: &str| std::fs::read_to_string(root.join(path)).expect(path);
        Book { props: Book::measures(&read("content/forged/props.json")).expect("the forged props"), ..Book::default() }
    })
}

fn level_ground() -> Ground {
    let land = land::grid::Grid::new(40, 40, -1000.0, -1000.0, 50.0).like(AT[2]);
    let coast = land.like(land::relief::COAST_REACH_M);
    let edits = land::edits::Edits::default();
    Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &edits, 1)
}

/// Every building of the book a body walks into with a stair up to its upper floor, and its kind: a house, a tavern,
/// a temple or a shop in turn.
fn walk_ins() -> Vec<(u32, &'static str)> {
    let kinds = ["house", "tavern", "temple", "shop:general"];
    book()
        .buildings
        .iter()
        .filter(|(_, measure)| {
            !measure.doors.is_empty()
                && rooms_of(measure).is_some_and(|plan| {
                    plan.rooms.iter().any(|(room, wing)| walked(room, wing) && floors_of(room).len() > 1)
                })
        })
        .enumerate()
        .map(|(number, (&model, _))| (model, kinds[number % kinds.len()]))
        .collect()
}

/// A building of `model` and `kind` built at `yaw` degrees on level ground: what it adds and the props it is
/// furnished with.
fn built(ground: &Ground, model: u32, kind: &str, yaw: f64) -> (Built, Vec<Seated>) {
    let mut seated = Seated {
        model,
        at: AT,
        yaw,
        building: true,
        footprint: [0.0; 4],
        kind: kind.to_owned(),
        open: false,
        grounded: true,
    };
    let mut seating = Seating::default();
    let mut kit = Kit { ground, book: book(), seed: 7, draws: 0, into: &mut seating };
    let built = build(&mut kit, &mut seated, book()).expect("a walk-in building");
    (built, seating.props)
}

/// The frame of a building standing at `AT`, turned `yaw` degrees.
fn frame_at(yaw: f64) -> Frame {
    let footprint = [0.0; 4];
    Frame::of(&Seated {
        model: 0,
        at: AT,
        yaw,
        building: true,
        footprint,
        kind: String::new(),
        open: false,
        grounded: true,
    })
}

/// A world point in the plan of a building at `yaw`: `Frame::world` undone.
fn plan_of(yaw: f64, [east, south]: [f64; 2]) -> [f64; 2] {
    let (sine, cosine) = land::exact::sin_cos(yaw.to_radians());
    let (east, south) = (east - AT[0], south - AT[1]);
    [east * cosine + south * sine, east * sine - south * cosine]
}

/// A solid as its building's plan holds it: its middle (x, z), its bottom, its size along x, z and up, its material.
fn in_plan(yaw: f64, solid: &Solid) -> ([f64; 6], Material) {
    let [x, z] = plan_of(yaw, [solid.at[0], solid.at[1]]);
    // An unturned solid's width runs east, its depth south; a turned one's width runs along the plan's x.
    let size = if solid.turn == 0.0 {
        let [west, north, east, south, ..] = solid.bounds();
        let [first, second] = [plan_of(yaw, [west, north]), plan_of(yaw, [east, south])];
        [(second[0] - first[0]).abs(), (second[1] - first[1]).abs()]
    } else {
        [solid.size[0], solid.size[1]]
    };
    ([x, z, solid.at[2], size[0], size[1], solid.size[2]], solid.material)
}

/// A solid's four corners on the ground, in the world.
fn corners(solid: &Solid) -> [[f64; 2]; 4] {
    let [half_width, half_depth] = [solid.size[0] / 2.0, solid.size[1] / 2.0];
    [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]].map(|[x, y]| {
        let [east, south, _] = solid.place([x * half_width, y * half_depth, 0.0]);
        [east, south]
    })
}

/// A short digest of everything a building builds, so its quarter turns' solids, boxes and props are pinned.
fn digest(built: &Built, props: &[Seated]) -> u64 {
    format!("{:?}{:?}{:?}", built.solids, built.boxes, props)
        .bytes()
        .fold(0xcbf2_9ce4_8422_2325, |hash, byte| (hash ^ u64::from(byte)).wrapping_mul(0x100_0000_01b3))
}

#[test]
fn the_book_has_walk_ins_with_a_stair_to_turn() {
    assert!(walk_ins().len() >= 4, "{:?}", walk_ins());
}

#[test]
fn every_walk_in_quarter_turned_builds_square_solids_its_boxes_and_props_pinned_by_their_digest() {
    let ground = level_ground();
    let all = walk_ins()
        .into_iter()
        .flat_map(|(model, kind)| [0.0, 90.0, 180.0, 270.0].map(|yaw| (model, kind, yaw)))
        .fold(0_u64, |sum, (model, kind, yaw)| {
            let (built, props) = built(&ground, model, kind, yaw);
            assert!(built.solids.iter().all(|solid| solid.turn == 0.0), "{model} at {yaw}: square to the world");
            sum.rotate_left(5) ^ digest(&built, &props)
        });
    assert_eq!(all, 8_361_641_377_230_268_862, "the quarter turns' digest");
}

/// A solid in the plan to the tenth of a millimetre, to sort by.
fn key((plan, _): &([f64; 6], Material)) -> [i64; 6] {
    plan.map(|value| (value * 1e4).round() as i64)
}

#[test]
fn a_turned_buildings_rooms_are_its_unturned_rooms_turned_with_it_inside_its_walls() {
    let ground = level_ground();
    for (model, kind) in walk_ins() {
        let measure = &book().buildings[&model];
        let (square, square_props) = built(&ground, model, kind, 0.0);
        let mut want: Vec<_> = square.solids.iter().map(|solid| in_plan(0.0, solid)).collect();
        want.sort_by_key(key);
        for yaw in TURNED {
            let (turned, props) = built(&ground, model, kind, yaw);
            assert!(turned.solids.iter().all(|solid| (solid.turn - yaw.to_radians()).abs() < 1e-9), "{model} at {yaw}");
            let mut found: Vec<_> = turned.solids.iter().map(|solid| in_plan(yaw, solid)).collect();
            found.sort_by_key(key);
            assert_eq!(found.len(), want.len(), "{model} at {yaw}: as many solids");
            for ((got, got_material), (wanted, wanted_material)) in found.iter().zip(&want) {
                // A ground floor's planks stand over the ground under its corners, which lies otherwise where the
                // room is turned: no higher than they ever stand.
                let near = got
                    .iter()
                    .zip(wanted)
                    .enumerate()
                    .all(|(at, (a, b))| (a - b).abs() < if at == 5 { PLANKS_HIGHEST_M } else { 1e-6 });
                assert!(near && got_material == wanted_material, "{model} at {yaw}: {got:?} for {wanted:?}");
            }
            // The lining stands inside the building's outer faces, every corner of it.
            for solid in turned.solids.iter().filter(|solid| solid.material == Material::Plaster) {
                for corner in corners(solid) {
                    let [x, z] = plan_of(yaw, corner);
                    let inside = x > measure.min[0] - 1e-6
                        && x < measure.max[0] + 1e-6
                        && z > measure.min[2] - 1e-6
                        && z < measure.max[2] + 1e-6;
                    assert!(inside, "{model} at {yaw}: lining at {x:.2}, {z:.2} outside its walls");
                }
            }
            // The same furniture in the same places of the plan, each turned as far as the building.
            assert_eq!(props.len(), square_props.len(), "{model} at {yaw}: as many pieces");
            for (prop, square) in props.iter().zip(&square_props) {
                let ([x, z], [want_x, want_z]) =
                    (plan_of(yaw, [prop.at[0], prop.at[1]]), plan_of(0.0, [square.at[0], square.at[1]]));
                let turn = (prop.yaw - square.yaw - yaw).rem_euclid(360.0);
                assert!(
                    (x - want_x).abs() < 1e-6 && (z - want_z).abs() < 1e-6,
                    "{model} at {yaw}: {} moved",
                    prop.model
                );
                assert!(!(1e-6..=360.0 - 1e-6).contains(&turn), "{model} at {yaw}: {} turned {turn}", prop.model);
            }
        }
    }
}

/// Whether a body of `radius` standing on `floor` at `at` meets a box between a step over its feet and its head.
fn meets(boxes: &[Box3], at: [f64; 2], floor: f64, radius: f64) -> Option<Box3> {
    boxes.iter().copied().find(|&[west, north, east, south, top, bottom]| {
        let gap = [(west - at[0]).max(at[0] - east).max(0.0), (north - at[1]).max(at[1] - south).max(0.0)];
        gap[0] * gap[0] + gap[1] * gap[1] <= radius * radius && top > floor + STEP_M && bottom < floor + HEAD_M
    })
}

#[test]
fn a_turned_buildings_doorways_leave_a_body_room_to_walk_through() {
    let ground = level_ground();
    for (model, kind) in walk_ins() {
        let measure = &book().buildings[&model];
        let ground_floor =
            measure.plan.iter().map(|wing| wing.low.unwrap_or(measure.min[1])).fold(f64::INFINITY, f64::min);
        for yaw in std::iter::once(0.0).chain(TURNED).chain(CROWDED) {
            let (built, _) = built(&ground, model, kind, yaw);
            let frame = frame_at(yaw);
            for door in measure.doors.iter().filter(|door| door.sill[1] < ground_floor + 0.8) {
                let middle = [(door.sill[0] + door.sill_end[0]) / 2.0, (door.sill[2] + door.sill_end[2]) / 2.0];
                let floor = AT[2] + door.sill[1];
                // From a metre out of the door to a metre in, a hand's breadth at a time.
                for step in -10..=10 {
                    let along = f64::from(step) / 10.0;
                    let at = frame.world(middle[0] + door.out[0] * along, middle[1] + door.out[2] * along);
                    let met = meets(&built.boxes, at, floor, DOORWAY_M / 2.0);
                    assert!(met.is_none(), "{model} at {yaw}: a body {along} m out of its door meets {met:?}");
                }
            }
        }
    }
}

/// The steps of a built stair, lowest first: the timber blocks a run deep and a stair wide, as a building at `yaw`
/// stands them.
fn steps(built: &Built, yaw: f64) -> Vec<Solid> {
    let mut steps: Vec<Solid> = built
        .solids
        .iter()
        .copied()
        .filter(|solid| {
            let ([.., x, z, _], material) = in_plan(yaw, solid);
            let [short, long] = [x.min(z), x.max(z)];
            material == Material::Timber && (short - RUN_M).abs() < 1e-6 && (long - STAIR_WIDTH_M).abs() < 1e-6
        })
        .collect();
    steps.sort_by(|first, second| first.size[2].total_cmp(&second.size[2]));
    steps
}

/// The floor a building's stair leaves before its foot, plan metres: `FOOT_ROOM_M` where its room is long enough, as
/// little as 0.2 m where it is not (`stair_of`).
fn foot_room(model: u32) -> f64 {
    let measure = &book().buildings[&model];
    let plan = rooms_of(measure).expect("its rooms");
    let (room, _) = plan
        .rooms
        .iter()
        .filter(|(room, wing)| walked(room, wing) && floors_of(room).len() > 1)
        .max_by(|(first, _), (second, _)| area(first).total_cmp(&area(second)))
        .expect("a room with a stair");
    let stair = stair_of(room, &measure.doors);
    let ends = if stair.along_x { room.xs } else { room.zs };
    if stair.way > 0.0 {
        stair.start - ends[0] - INSET_M - LINING_M
    } else {
        ends[1] - INSET_M - LINING_M - stair.start
    }
}

#[test]
fn a_turned_buildings_stair_is_climbed_tread_by_tread_to_its_upper_floor() {
    let ground = level_ground();
    for (model, kind) in walk_ins() {
        for yaw in std::iter::once(0.0).chain(TURNED).chain(CROWDED) {
            let (built, props) = built(&ground, model, kind, yaw);
            let steps = steps(&built, yaw);
            assert_eq!(steps.len(), (STOREY_M / RISE_M).round() as usize, "{model} at {yaw}: a whole flight");
            let base = steps[0].at[2];
            let treads: Vec<[f64; 2]> = steps.iter().map(|step| plan_of(yaw, [step.at[0], step.at[1]])).collect();
            for (number, pair) in treads.windows(2).enumerate() {
                let run = distance(pair[1], pair[0]);
                let rise = steps[number + 1].size[2] - steps[number].size[2];
                assert!((run - RUN_M).abs() < 1e-6 && (rise - RISE_M).abs() < 1e-6, "{model} at {yaw}: step {number}");
            }
            // Every plan leaves its stair the floor before its foot (`town::plans::STAIR_ROOM_M`), so a body walks up
            // the middle of the flight on the boxes it meets, from a tread before its foot to past its top, never
            // stepping up more than a step nor meeting anything at its head.
            let (first, last) = (treads[0], treads[treads.len() - 1]);
            let way =
                [(last[0] - first[0]) / (treads.len() - 1) as f64, (last[1] - first[1]) / (treads.len() - 1) as f64];
            let frame = frame_at(yaw);
            let mut floor = base;
            assert!((foot_room(model) - FOOT_ROOM_M).abs() < 1e-9, "{model}: the floor before its stair's foot");
            for sample in -6..=(treads.len() as i32 * 6 + 12) {
                let share = f64::from(sample) / 6.0;
                let at = frame.world(first[0] + way[0] * share, first[1] + way[1] * share);
                let under = built.boxes.iter().filter(|found| {
                    at[0] >= found[0]
                        && at[0] <= found[2]
                        && at[1] >= found[1]
                        && at[1] <= found[3]
                        && found[4] <= floor + STEP_M
                });
                floor = under.map(|found| found[4]).fold(floor, f64::max);
                let met = meets(&built.boxes, at, floor, 0.0);
                assert!(met.is_none(), "{model} at {yaw}: climbing at {share:.2} treads, its head meets {met:?}");
            }
            assert!(
                (floor - (base + STOREY_M)).abs() < 1e-6,
                "{model} at {yaw}: up at {floor}, not {}",
                base + STOREY_M
            );
            // No piece of furniture stands on the flight or a body's width from it.
            for prop in &props {
                let at = [prop.at[0], prop.at[1]];
                let on = steps.iter().any(|step| {
                    let [x, y, _] = step.own([at[0], at[1], step.at[2]]);
                    x.abs() < step.size[0] / 2.0 + BODY_M && y.abs() < step.size[1] / 2.0 + BODY_M
                });
                assert!(!on, "{model} at {yaw}: {} stands on the stair", prop.model);
            }
        }
    }
}

#[test]
fn a_turned_buildings_furniture_keeps_out_of_its_doors_ways_in() {
    let ground = level_ground();
    for (model, kind) in walk_ins() {
        let measure = &book().buildings[&model];
        for yaw in std::iter::once(0.0).chain(TURNED).chain(CROWDED) {
            let (_, props) = built(&ground, model, kind, yaw);
            for door in &measure.doors {
                let (along, across) = if door.out[2].abs() > 0.5 { (0, 2) } else { (2, 0) };
                let span = [door.sill[along].min(door.sill_end[along]), door.sill[along].max(door.sill_end[along])];
                for prop in &props {
                    let plan = plan_of(yaw, [prop.at[0], prop.at[1]]);
                    let [beside, inward] = [plan[along / 2], (door.sill[across] - plan[across / 2]) * door.out[across]];
                    let in_way = beside > span[0] - BODY_M / 2.0
                        && beside < span[1] + BODY_M / 2.0
                        && inward > 0.0
                        && inward < 1.5;
                    assert!(!in_way, "{model} at {yaw}: {} in a door's way in", prop.model);
                }
            }
        }
    }
}

#[test]
fn a_turned_buildings_boxes_keep_to_its_walls_each_within_a_cells_budget() {
    let ground = level_ground();
    for (model, kind) in walk_ins() {
        for yaw in TURNED {
            let (built, _) = built(&ground, model, kind, yaw);
            // Each turned piece's strips cost no more than a city's solid may (`city::collision::affordable`): every
            // solid as closely as the lining's, and each room's ceiling box, to its outer faces, as loosely as it is
            // laid.
            let frame = frame_at(yaw);
            let ceilings = rooms_of(&book().buildings[&model]).expect("a plan").rooms.into_iter().map(|(room, _)| {
                (frame.block(room.xs, room.zs, room.top - CEILING_M, room.top, Material::Timber), FLAT_KEEP_M)
            });
            for (solid, keep) in built.solids.iter().map(|solid| (*solid, STRIPS_KEEP_M)).chain(ceilings) {
                let boxes = boxes_of(&solid, keep);
                let footprint = solid.size[0] * solid.size[1];
                let crowding = city::collision::crowding(&boxes);
                assert!(
                    city::collision::affordable(&boxes, footprint, 0, 0),
                    "{model} at {yaw}: {crowding} over a cell"
                );
            }
            // The boxes are strips that keep to the walls: none round a turned wall's corners fills the room, so a body
            // stands in the middle of its main room.
            let main = rooms_of(&book().buildings[&model])
                .expect("a plan")
                .rooms
                .into_iter()
                .filter(|(room, wing)| walked(room, wing))
                .map(|(room, _)| room)
                .max_by(|first, second| area(first).total_cmp(&area(second)))
                .expect("a main room");
            let middle = frame.world((main.xs[0] + main.xs[1]) / 2.0, (main.zs[0] + main.zs[1]) / 2.0);
            let met = meets(&built.boxes, middle, AT[2] + main.base + PLANKS_HIGHEST_M, 0.0);
            assert!(met.is_none(), "{model} at {yaw}: the main room's middle meets {met:?}");
        }
    }
}

#[test]
fn a_turned_walk_in_s_boxes_crowd_no_cell_past_what_one_solid_may() {
    // The walk-ins that crowded a cell most before their strips loosened (up to 156 boxes), at the turns they did.
    let ground = level_ground();
    let crowded = [
        (1_100_000_155, 305.0),
        (1_100_000_150, 110.0),
        (1_100_000_004, 161.0),
        (1_100_000_415, 117.0),
        (1_100_000_388, 117.0),
    ];
    for (model, yaw) in crowded {
        let (built, props) = built(&ground, model, "house", yaw);
        let furniture = props.iter().filter_map(|prop| {
            let measure = book().measure(prop.model, false)?;
            (measure.max[1] - measure.min[1] >= crate::collide::STEPPED_OVER_M)
                .then(|| crate::collide::prop_boxes(prop, measure, book().parts.get(&prop.model)))
        });
        let all: Vec<Box3> = built.boxes.iter().copied().chain(furniture.flatten()).collect();
        let most = city::collision::crowding(&all);
        assert!(most <= city::collision::MOST_OVER_A_CELL, "{model} at {yaw}: {most} boxes over a cell");
    }
}
