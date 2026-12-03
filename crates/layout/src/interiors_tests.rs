//! A building's interior: its storeys, its lining, its doors' gaps and its stair.

use super::furnish::table_at;
use super::*;

fn room(top: f64) -> Room {
    Room { cells: [0, 0, 10, 10], xs: [0.0, 8.0], zs: [0.0, 6.0], base: 0.0, top }
}

#[test]
fn a_room_stands_a_storey_for_every_three_metres_it_leaves_room_for() {
    assert_eq!(floors_of(&room(3.5)), [0.0]);
    assert_eq!(floors_of(&room(6.65)), [0.0, STOREY_M]);
}

#[test]
fn a_span_cut_by_a_door_leaves_the_wall_either_side() {
    assert_eq!(cut([0.0, 10.0], [4.0, 5.5]), [[0.0, 4.0], [5.5, 10.0]]);
    assert_eq!(cut([0.0, 3.0], [4.0, 5.0]), [[0.0, 3.0]]);
    assert_eq!(cut([4.2, 5.0], [4.0, 5.5]), Vec::<[f64; 2]>::new());
}

#[test]
fn a_stair_stands_clear_of_the_doors_in_its_wall() {
    // A long room with a door near the middle of each long wall, as a curved hall's (model 703).
    let room = Room { cells: [0; 4], xs: [9.6, 19.2], zs: [-12.8, 6.4], base: 0.0, top: 6.45 };
    let door = |x: f64, z: [f64; 2], out: f64| Door {
        top: [x, 2.3, z[0]],
        sill: [x, 0.05, z[0]],
        sill_end: [x, 0.05, z[1]],
        out: [out, 0.0, 0.0],
    };
    let doors = [door(9.6, [-6.75, -8.0], -1.0), door(19.2, [-9.25, -8.0], 1.0)];
    let stair = stair_of(&room, &doors);
    let [low, high] = stair.run();
    let wall = if stair.side[0] < 14.4 { 9.6 } else { 19.2 };
    for (span, _, _) in doors_in(&doors, false, wall, if wall < 14.4 { -1.0 } else { 1.0 }) {
        assert!(span[1] < low - 1.0 || span[0] > high + 1.0, "{span:?} by the run {low}..{high}");
    }
    assert!(low >= room.zs[0] && high <= room.zs[1], "within the room");
}

#[test]
fn a_tall_room_is_lined_over_a_lower_room_beside_it_and_open_into_it_below() {
    // Two wings 4 m square on one floor, side by side along x: one to 9.68 m, one to 6.65 m.
    let wing = |eaves: f64, rect: Vec<f64>| Wing {
        eaves,
        ridge: eaves + 3.0,
        low: None,
        steps: false,
        platform: false,
        rects: vec![rect],
    };
    let measure = Measure {
        min: [0.0, 0.0, 0.0],
        max: [8.0, 12.0, 4.0],
        grid: Some([20, 10]),
        plan: vec![wing(9.68, vec![0.0, 0.0, 10.0, 10.0]), wing(6.65, vec![10.0, 0.0, 20.0, 10.0])],
        doors: Vec::new(),
    };
    let plan = rooms_of(&measure).expect("a plan");
    let mut built = Built::default();
    line(&Frame { origin: [0.0; 3], cosine: 1.0, sine: 0.0, turn: 0.0 }, &plan, &[], &mut built);
    // The tall room's lining on the shared side, x 4 m, inside it.
    let shared: Vec<[f64; 6]> = built
        .solids
        .iter()
        .map(Solid::bounds)
        .filter(|[west, _, east, ..]| *west > 3.5 && *east < 4.0 + 1e-6)
        .collect();
    assert!(shared.iter().all(|bounds| bounds[4] >= 6.65 - 1e-6), "open into the lower room below its top: {shared:?}");
    let covered = shared.iter().any(|bounds| bounds[4] <= 6.65 + 1e-6 && bounds[5] >= 9.68 - CEILING_M - 1e-6);
    assert!(covered, "lined from the lower room's top to the ceiling: {shared:?}");
}

#[test]
fn a_quarter_turned_frame_takes_the_plan_s_forward_to_the_east() {
    let frame = Frame { origin: [100.0, 200.0, 0.0], cosine: 0.0, sine: 1.0, turn: 0.0 };
    assert_eq!(frame.world(0.0, 1.0), [101.0, 200.0]);
}

#[test]
fn a_rooms_ceiling_is_a_box_a_body_meets_over_it_to_its_outer_faces_so_no_rain_falls_in_it() {
    let frame = Frame { origin: [10.0, 20.0, 1.0], cosine: 1.0, sine: 0.0, turn: 0.0 };
    let one = room(3.2);
    let mut built = Built::default();
    lay_floors(&frame, &one, &[0.0], None, 0.07, &mut built);
    let [west, north, east, south, ..] = frame.block(one.xs, one.zs, 0.0, 1.0, Material::Timber).bounds();
    let ceiling = 1.0 + one.top - CEILING_M;
    let covers = |[left, top_edge, right, bottom_edge, _, under]: &Box3| {
        *left <= west + 1e-9
            && *right >= east - 1e-9
            && *top_edge <= north + 1e-9
            && *bottom_edge >= south - 1e-9
            && (*under - ceiling).abs() < 1e-9
    };
    let boxes = loosened(&built.kept, &[], [f64::INFINITY; 2]);
    assert!(boxes.iter().any(covers), "a box over the whole room at its ceiling: {boxes:?}");
}

#[test]
fn a_room_s_table_stands_clear_of_the_way_in_at_its_door() {
    // A shallow hall, its door in the middle of its long front wall (z 0, facing -z), as a tavern of our own's.
    let door =
        Door { top: [0.0, 2.3, 0.0], sill: [-0.63, 0.05, 0.0], sill_end: [0.62, 0.05, 0.0], out: [0.0, 0.0, -1.0] };
    let (xs, zs) = ([-6.0, 6.0], [0.5, 4.5]);
    let at = table_at(xs, zs, &[door], 0.0, None).expect("a place for the table");
    assert!(at[0].abs() >= 0.62 + BODY_M + 0.9, "clear of the door's way in: {at:?}");
    assert!(at[0] - 0.9 >= xs[0] && at[0] + 0.9 <= xs[1], "within the room: {at:?}");
    // With no door, in the middle.
    assert_eq!(table_at(xs, zs, &[], 0.0, None), Some([0.0, 2.5]));
}

#[test]
fn a_room_s_table_and_chairs_stand_clear_of_its_stair() {
    // A room 8.4 m by 5.6 m with no door, its stair along its longer side.
    let room = Room { cells: [0; 4], xs: [-4.2, 4.2], zs: [-5.0, 0.6], base: 0.0, top: 6.7 };
    let stair = stair_of(&room, &[]);
    let at = table_at(room.xs, room.zs, &[], room.base, Some(stair)).expect("a place for the table");
    let [west, north, east, south] = stair.clear_of(0.0);
    let clear = at[0] + 0.9 < west || at[0] - 0.9 > east || at[1] + 1.4 < north || at[1] - 1.4 > south;
    assert!(clear, "the table and chairs round {at:?} stand on the stair's floor {:?}", stair.clear_of(0.0));
}

#[test]
fn a_stair_leaves_a_bodys_room_before_its_foot_where_its_room_is_long_enough() {
    // A house 10.4 m by 12.4 m, its door in the middle of its front (z -6.2, facing -z).
    let room = Room { cells: [0; 4], xs: [-5.2, 5.2], zs: [-6.2, 6.2], base: 0.0, top: 6.7 };
    let door =
        Door { top: [-0.63, 2.25, -6.2], sill: [-0.63, 0.0, -6.2], sill_end: [0.62, 0.0, -6.2], out: [0.0, 0.0, -1.0] };
    let stair = stair_of(&room, &[door]);
    let inner = [room.zs[0] + INSET_M + LINING_M, room.zs[1] - INSET_M - LINING_M];
    let before = if stair.way > 0.0 { stair.start - inner[0] } else { inner[1] - stair.start };
    assert!((before - FOOT_ROOM_M).abs() < 1e-9, "{before} m before its foot");
    // A plan of two storeys runs its main wing `STAIR_ROOM_M` at least: enough for the whole foot room.
    let least = town::plans::STAIR_ROOM_M;
    let stair = stair_of(&Room { xs: [-least / 2.0, least / 2.0], zs: [-2.5, 2.5], ..room }, &[]);
    let before =
        if stair.way > 0.0 { stair.start + least / 2.0 } else { least / 2.0 - stair.start } - INSET_M - LINING_M;
    assert!((before - FOOT_ROOM_M).abs() < 1e-9, "{least} m: {before} m before its foot");
    // A room too short for it keeps what it can: 7 m along its stair leaves less floor before the foot and a metre past
    // the top; 6 m leaves the least, its run still within the lining.
    for (long, least) in [(7.0, false), (6.0, true)] {
        let short = Room { xs: [-long / 2.0, long / 2.0], zs: [-2.5, 2.5], ..room };
        let stair = stair_of(&short, &[]);
        assert!(stair.along_x, "the stair runs along the room's longer side");
        let inner = [short.xs[0] + INSET_M + LINING_M, short.xs[1] - INSET_M - LINING_M];
        let [low, high] = stair.run();
        let (before, past) =
            if stair.way > 0.0 { (low - inner[0], inner[1] - high) } else { (inner[1] - high, low - inner[0]) };
        assert!(low >= inner[0] - 1e-9 && high <= inner[1] + 1e-9, "within the lining: {low}..{high} in {inner:?}");
        assert!(before < FOOT_ROOM_M, "{long} m: less than the whole foot room, {before} m");
        if least {
            assert!((before - 0.2).abs() < 1e-9, "{long} m: the least floor before the foot, {before} m");
        } else {
            assert!((past - 1.0).abs() < 1e-9, "{long} m: a metre past the top, {past} m");
        }
    }
}
