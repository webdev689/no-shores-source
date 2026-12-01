//! A walk-in building's main room furnished as its kind of building is: its pieces along the walls, clear of its
//! doors and its stair, and a table with two chairs in the middle.

use super::*;

/// The furniture of a room by its building's kind: what stands along its walls, and a table in its middle.
pub(super) fn furnish(
    kit: &mut Kit,
    frame: &Frame,
    room: &Room,
    doors: &[Door],
    stair: Option<Stair>,
    planks: f64,
    purpose: u8,
) {
    const BED: u32 = 41000;
    const TABLE: u32 = 41108;
    const CHAIR: u32 = 41100;
    const WARDROBE: u32 = 41003;
    const SHELF: u32 = 41005;
    const HEARTH: u32 = 41116;
    const COUNTER: u32 = 41126;
    const BENCH: u32 = 41105;
    const LECTERN: u32 = 41021;
    const CRATE: u32 = 41816;
    let along_walls: &[u32] = match purpose {
        15 => &[COUNTER, HEARTH, CRATE, CRATE, BENCH, SHELF],
        14 => &[LECTERN, BENCH, BENCH, BENCH, BENCH],
        17..=20 => &[BED, HEARTH, WARDROBE, SHELF, CRATE],
        _ => &[COUNTER, SHELF, SHELF, SHELF, CRATE, CRATE],
    };
    let inside = INSET_M + LINING_M + 0.45;
    let (xs, zs) = ([room.xs[0] + inside, room.xs[1] - inside], [room.zs[0] + inside, room.zs[1] - inside]);
    if xs[1] - xs[0] < 1.5 || zs[1] - zs[0] < 1.5 {
        return;
    }
    // Slots round the room, a metre and three quarters apart, each facing the middle; none before a door or on the
    // stair.
    let mut slots: Vec<([f64; 2], [f64; 2])> = Vec::new();
    for (start, end, facing) in [
        ([xs[0], zs[0]], [xs[1], zs[0]], [0.0, 1.0]),
        ([xs[1], zs[1]], [xs[0], zs[1]], [0.0, -1.0]),
        ([xs[0], zs[1]], [xs[0], zs[0]], [1.0, 0.0]),
        ([xs[1], zs[0]], [xs[1], zs[1]], [-1.0, 0.0]),
    ] {
        let length = ((end[0] - start[0]).abs()).max((end[1] - start[1]).abs());
        let count = (length / 1.75) as usize;
        for slot in 1..count {
            let share = slot as f64 / count as f64;
            let at = [start[0] + (end[0] - start[0]) * share, start[1] + (end[1] - start[1]) * share];
            let by_door = doors.iter().any(|door| {
                let middle = [(door.sill[0] + door.sill_end[0]) / 2.0, (door.sill[2] + door.sill_end[2]) / 2.0];
                (middle[0] - at[0]).abs() + (middle[1] - at[1]).abs() < 2.2 && door.sill[1] < room.base + 0.8
            });
            // Clear by its reach of the stair, a body's width beside it and the floor before its foot.
            let on_stair = stair.is_some_and(|stair| {
                let [low, high] = stair.run();
                let (along, across) = if stair.along_x { (at[0], at[1]) } else { (at[1], at[0]) };
                let (before, after) = if stair.way > 0.0 { (FOOT_ROOM_M + 0.4, 0.8) } else { (0.8, FOOT_ROOM_M + 0.4) };
                let reach = FURNITURE_REACH_M;
                along > low - before - reach
                    && along < high + after + reach
                    && across > stair.side[0] - 0.4 - reach
                    && across < stair.side[1] + 0.4 + reach
            });
            if !by_door && !on_stair {
                slots.push((at, facing));
            }
        }
    }
    let floor = frame.origin[2] + planks;
    let place = |kit: &mut Kit, model: u32, at: [f64; 2], facing: [f64; 2]| {
        let Some(measure) = kit.book.measure(model, false) else { return };
        let world = frame.world(at[0], at[1]);
        let turned = frame.world(at[0] + facing[0], at[1] + facing[1]);
        let toward = [turned[0] - world[0], turned[1] - world[1]];
        let yaw = crate::pieces::yaw_toward(toward);
        let reach = (measure.max[0] - measure.min[0]).max(measure.max[2] - measure.min[2]) / 2.0;
        kit.prop_at(
            model,
            [world[0], world[1], floor - measure.min[1]],
            yaw,
            [world[0] - reach, world[1] - reach, world[0] + reach, world[1] + reach],
        );
    };
    let picked = slots.len().min(along_walls.len());
    for (number, &model) in along_walls.iter().take(picked).enumerate() {
        let (at, facing) = slots[number * slots.len() / picked.max(1)];
        place(kit, model, at, facing);
    }
    let middle = (xs[1] - xs[0] > 3.5 && zs[1] - zs[0] > 3.5 && purpose != 14)
        .then(|| table_at(xs, zs, doors, room.base))
        .flatten();
    if let Some(middle) = middle {
        place(kit, TABLE, middle, [0.0, 1.0]);
        place(kit, CHAIR, [middle[0], middle[1] - 1.0], [0.0, 1.0]);
        place(kit, CHAIR, [middle[0], middle[1] + 1.0], [0.0, -1.0]);
    }
}

/// Where a room's table and its two chairs stand (x and z within `xs` and `zs`): its middle, or the nearest point to
/// it along the room's longer side that leaves each ground-floor door's way in clear, a body's width either side of
/// the door and two and a half metres in; none where no point does.
pub(super) fn table_at(xs: [f64; 2], zs: [f64; 2], doors: &[Door], base: f64) -> Option<[f64; 2]> {
    // The table and its chairs, a metre before and behind it, from their middle.
    const HALF: [f64; 2] = [0.9, 1.4];
    let ways: Vec<[f64; 4]> = doors
        .iter()
        .filter(|door| door.sill[1] < base + 0.8)
        .map(|door| {
            let (along, across) = if door.out[2].abs() > 0.5 { (0, 2) } else { (2, 0) };
            let span =
                [door.sill[along].min(door.sill_end[along]) - 0.6, door.sill[along].max(door.sill_end[along]) + 0.6];
            let inward = [door.sill[across], door.sill[across] - door.out[across] * 2.5];
            let deep = [inward[0].min(inward[1]), inward[0].max(inward[1])];
            if along == 0 { [span[0], deep[0], span[1], deep[1]] } else { [deep[0], span[0], deep[1], span[1]] }
        })
        .collect();
    let middle = [(xs[0] + xs[1]) / 2.0, (zs[0] + zs[1]) / 2.0];
    let along_x = xs[1] - xs[0] >= zs[1] - zs[0];
    let reach = if along_x { (xs[1] - xs[0]) / 2.0 - HALF[0] } else { (zs[1] - zs[0]) / 2.0 - HALF[1] };
    (0_u32..)
        .map(|step| f64::from(step) * 0.25)
        .take_while(|shift| *shift <= reach)
        .flat_map(|shift| [shift, -shift])
        .map(|shift| if along_x { [middle[0] + shift, middle[1]] } else { [middle[0], middle[1] + shift] })
        .find(|at| {
            ways.iter().all(|way| {
                at[0] + HALF[0] < way[0]
                    || at[0] - HALF[0] > way[2]
                    || at[1] + HALF[1] < way[1]
                    || at[1] - HALF[1] > way[3]
            })
        })
}
