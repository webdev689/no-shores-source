//! A building of our own: its plan made from its plot, in the form the forged buildings' table keeps a building
//! (`client/src/models/tables.ts`), so the Building Forge draws it (walls windowed a storey apart, its pitched
//! masses gabled or hipped by its own seed, a flat one with a parapet) and a walk-in building is furnished from it.
//! Its front is its -z side, where its door opens; a balcony stands over the door on an upper floor, a ledge runs round
//! its other three sides, and a lower wing may stand behind it, as World 2.0's prefabs are massed.

use serde::Serialize;

/// The plan's grid, metres a square.
pub const CELL_M: f64 = 0.4;
/// A storey, floor to floor, as a walk-in building's floors stand (`layout::interiors`).
pub const STOREY_M: f64 = 3.2;
/// How far a wing's eaves stand over its top floor's ceiling.
const EAVES_OVER_M: f64 = 0.3;
/// A ledge's height, and a balcony's floor: its underside, its depth in squares and its thickness.
const LEDGE_M: f64 = 0.3;
const BALCONY_ROWS: u32 = 3;
const BALCONY_M: f64 = 0.25;
/// A door's width and height, and how high a chimney may stand over the highest ridge.
const DOOR_M: [f64; 2] = [1.25, 2.25];
const CHIMNEY_M: f64 = 0.6;
/// The least a library plan's pitched roof rises over its eaves: the drawer lays one rising 0.5 m or less flat.
pub const LEAST_RISE_M: f64 = 0.6;

/// The game's own texture archives the town's buildings wear (`client/src/textures/catalog.ts`): eight wall sets from
/// `WALL_SETS`, each its walls (records 0 and 1) and its window (record 3); the roofs and the doors, four records each.
pub const WALL_SETS: u32 = 1060;
pub const WALL_SET_COUNT: u32 = 8;
const WINDOW_RECORD: u32 = 3;
pub const ROOFS: u32 = 1069;
pub const ROOF_RECORDS: u32 = 4;
pub const DOORS: u32 = 1074;
pub const DOOR_RECORDS: u32 = 4;

/// A building's plan, as the forged buildings' table keeps one.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Plan {
    pub min: [f64; 3],
    pub max: [f64; 3],
    pub grid: [u32; 2],
    pub walls: Vec<[u32; 4]>,
    pub glass: [u32; 4],
    pub roofs: Vec<[u32; 4]>,
    pub looks: Vec<[u32; 4]>,
    pub doors: Vec<Door>,
    #[serde(rename = "doorLook")]
    pub door_look: [u32; 4],
    pub plan: Vec<Wing>,
}

/// A door: its top corner over its sill's start, its sill's two corners, and the way out.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Door {
    #[serde(rename = "type")]
    pub kind: u32,
    #[serde(rename = "a")]
    pub top: [f64; 3],
    #[serde(rename = "b")]
    pub sill: [f64; 3],
    #[serde(rename = "c")]
    pub sill_end: [f64; 3],
    #[serde(rename = "n")]
    pub out: [f64; 3],
}

/// A wing: its eaves and ridge, the underside it floats on (a balcony's), whether it is a platform, and its squares.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Wing {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub low: Option<f64>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub platform: bool,
    pub eaves: f64,
    pub ridge: f64,
    pub rects: Vec<[u32; 4]>,
}

/// What a building looks like: its wall set (0 to 7, its window with it), its roof's record and its door's.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Look {
    pub wall: u32,
    pub roof: u32,
    pub door: u32,
}

/// A lower wing behind the main one: the share of the depth it takes, the share of the width, and its side.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Rear {
    pub depth: f64,
    pub width: f64,
    pub left: bool,
}

/// A building's massing, from its plot: its width (x) and depth (z), metres, its storeys, its roof's rise over its
/// half-span (0 for flat), how much higher its top storey stands than a storey (a nave's, a barn's), and its parts.
#[derive(Debug, Clone, PartialEq)]
pub struct Shape {
    pub width: f64,
    pub depth: f64,
    pub storeys: u8,
    pub pitch: f64,
    pub lofty: f64,
    pub balcony: bool,
    pub ledge: bool,
    pub rear: Option<Rear>,
    pub look: Look,
}

/// The squares a number of metres takes, at least `least`.
fn squares(metres: f64, least: u32) -> u32 {
    (libm::round(metres / CELL_M) as u32).max(least)
}

/// A building's plan from its shape, as the block library lays it.
#[must_use]
pub fn plan(shape: &Shape) -> Plan {
    made(shape, false)
}

/// A building's plan from its shape, as the plan library keeps it: its box takes in its eaves' overhang, a square of
/// open ground round its walls; a rear wing stands a storey lower than the main one, so a single storey has none; a
/// ledge follows a rear wing's notch; and a pitched roof rises at least `LEAST_RISE_M`.
#[must_use]
pub fn library_plan(shape: &Shape) -> Plan {
    made(shape, true)
}

/// A plan, with the plan library's fixes or without them.
fn made(shape: &Shape, fixed: bool) -> Plan {
    let (columns, rows) = (squares(shape.width, 12), squares(shape.depth, 12));
    let (width, depth) = (f64::from(columns) * CELL_M, f64::from(rows) * CELL_M);
    let balcony = shape.balcony && shape.storeys >= 2;
    let front = if balcony { BALCONY_ROWS } else { 0 };
    let side = u32::from(shape.ledge);
    let eaves = crate::hundredth(f64::from(shape.storeys) * STOREY_M + shape.lofty + EAVES_OVER_M);
    let ridge_of = |eaves: f64, rect: [u32; 4]| {
        let span = f64::from((rect[2] - rect[0]).min(rect[3] - rect[1])) * CELL_M;
        let rise = shape.pitch * span / 2.0;
        crate::hundredth(eaves + if fixed && rise > 0.0 { rise.max(LEAST_RISE_M) } else { rise })
    };
    let mut wings = Vec::new();
    let (main, rear) = match shape.rear {
        Some(rear) if rows - front - side >= 20 && (!fixed || shape.storeys >= 2) => {
            let split = front + libm::round(f64::from(rows - front - side) * (1.0 - rear.depth)) as u32;
            let wide = (libm::round(f64::from(columns - 2 * side) * rear.width) as u32).max(8);
            let rect = if rear.left {
                [side, split, side + wide, rows - side]
            } else {
                [columns - side - wide, split, columns - side, rows - side]
            };
            ([side, front, columns - side, split], Some((rect, split, wide, rear.left)))
        }
        _ => ([side, front, columns - side, rows - side], None),
    };
    if shape.ledge {
        // strips round the sides and back: no wing's squares lie under another's, as a walk-in building's rooms
        // and a body's walls are made from each wing's rectangles alone
        let rects =
            match rear {
                Some((_, split, wide, left)) if fixed => {
                    // round a rear wing's notch, laid as if the wing stood on the left and turned over if not
                    let strips = [
                        [0, front, 1, rows],
                        [1, rows - 1, wide + 2, rows],
                        [wide + 1, split + 1, wide + 2, rows - 1],
                        [wide + 1, split, columns, split + 1],
                        [columns - 1, front, columns, split],
                    ];
                    strips
                        .iter()
                        .map(|&[first, top, last, bottom]| {
                            if left {
                                [first, top, last, bottom]
                            } else {
                                [columns - last, top, columns - first, bottom]
                            }
                        })
                        .collect()
                }
                _ => vec![[0, front, 1, rows], [columns - 1, front, columns, rows], [1, rows - 1, columns - 1, rows]],
            };
        wings.push(Wing { low: None, platform: true, eaves: LEDGE_M, ridge: LEDGE_M, rects });
    }
    wings.push(Wing { low: None, platform: false, eaves, ridge: ridge_of(eaves, main), rects: vec![main] });
    if let Some((rect, ..)) = rear {
        let low_eaves = crate::hundredth(f64::from(shape.storeys.saturating_sub(1).max(1)) * STOREY_M + EAVES_OVER_M);
        wings.push(Wing {
            low: None,
            platform: false,
            eaves: low_eaves,
            ridge: ridge_of(low_eaves, rect),
            rects: vec![rect],
        });
    }
    if balcony {
        let wide = (columns * 3 / 5).max(8);
        let first = (columns - wide) / 2;
        let floor = crate::hundredth(STOREY_M + BALCONY_M);
        wings.push(Wing {
            low: Some(STOREY_M),
            platform: true,
            eaves: floor,
            ridge: floor,
            rects: vec![[first, 0, first + wide, front]],
        });
    }
    let face = crate::hundredth(-depth / 2.0 + f64::from(front) * CELL_M);
    let door_x = crate::hundredth(-DOOR_M[0] / 2.0);
    let door = Door {
        kind: 1,
        top: [door_x, DOOR_M[1], face],
        sill: [door_x, 0.0, face],
        sill_end: [crate::hundredth(door_x + DOOR_M[0]), 0.0, face],
        out: [0.0, 0.0, -1.0],
    };
    // the library's plans stand in a square of open ground, so the drawer runs their eaves out over it
    let margin = u32::from(fixed);
    for wing in &mut wings {
        for rect in &mut wing.rects {
            *rect = rect.map(|edge| edge + margin);
        }
    }
    let (half_x, half_z) = ((width / 2.0) + f64::from(margin) * CELL_M, (depth / 2.0) + f64::from(margin) * CELL_M);
    let top = wings.iter().map(|wing| wing.ridge).fold(0.0, f64::max);
    let set = WALL_SETS + shape.look.wall;
    let wall = |record: u32| [set, record, 64, 128];
    let roof = [ROOFS, shape.look.roof, 64, 64];
    let window = wall(WINDOW_RECORD);
    Plan {
        min: [crate::hundredth(-half_x), 0.0, crate::hundredth(-half_z)],
        max: [crate::hundredth(half_x), crate::hundredth(top + CHIMNEY_M), crate::hundredth(half_z)],
        grid: [columns + 2 * margin, rows + 2 * margin],
        walls: vec![wall(0), wall(1)],
        glass: window,
        roofs: vec![roof],
        looks: vec![roof, wall(0), window],
        doors: vec![door],
        door_look: [DOORS, shape.look.door, 64, 128],
        plan: wings,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const LOOK: Look = Look { wall: 1, roof: 3, door: 0 };

    fn shape(storeys: u8) -> Shape {
        Shape {
            width: 10.0,
            depth: 12.0,
            storeys,
            pitch: 0.7,
            lofty: 0.0,
            balcony: true,
            ledge: true,
            rear: Some(Rear { depth: 0.4, width: 0.5, left: true }),
            look: LOOK,
        }
    }

    #[test]
    fn a_plan_keeps_to_its_grid_and_its_door_opens_on_its_front() {
        let built = plan(&shape(2));
        assert_eq!(built.grid, [25, 30]);
        for wing in &built.plan {
            for rect in &wing.rects {
                assert!(rect[0] < rect[2] && rect[2] <= 25 && rect[1] < rect[3] && rect[3] <= 30, "{rect:?}");
            }
        }
        let door = &built.doors[0];
        assert_eq!(door.out, [0.0, 0.0, -1.0]);
        // the door stands in the main wing's front, behind the balcony's depth
        assert!((door.sill[2] - (-6.0 + 1.2)).abs() < 1e-9, "{door:?}");
        assert!(built.max[1] > built.plan.iter().map(|wing| wing.ridge).fold(0.0, f64::max));
    }

    #[test]
    fn two_storeys_stand_tall_enough_for_an_upper_floor_and_a_balcony_needs_one() {
        let two = plan(&shape(2));
        let main = two.plan.iter().find(|wing| !wing.platform).unwrap();
        assert!(main.eaves >= 2.0 * STOREY_M, "{main:?}");
        assert!(two.plan.iter().any(|wing| wing.low == Some(STOREY_M)));
        let one = plan(&shape(1));
        assert!(one.plan.iter().all(|wing| wing.low.is_none()), "a single storey has no balcony");
        assert!(one.doors[0].sill[2] < -5.9, "without a balcony the door stands at the plot's front");
    }

    #[test]
    fn no_wing_s_squares_lie_under_another_s() {
        for storeys in 1..=3 {
            for ledge in [false, true] {
                let built = plan(&Shape { ledge, ..shape(storeys) });
                let rects: Vec<[u32; 4]> = built.plan.iter().flat_map(|wing| wing.rects.iter().copied()).collect();
                for (number, first) in rects.iter().enumerate() {
                    for second in &rects[number + 1..] {
                        let apart = first[2] <= second[0]
                            || second[2] <= first[0]
                            || first[3] <= second[1]
                            || second[3] <= first[1];
                        assert!(apart, "{first:?} and {second:?}");
                    }
                }
            }
        }
    }

    #[test]
    fn a_flat_roof_has_its_ridge_at_its_eaves_and_the_rear_wing_stands_lower() {
        let mut flat = shape(3);
        flat.pitch = 0.0;
        let built = plan(&flat);
        let solid: Vec<&Wing> = built.plan.iter().filter(|wing| !wing.platform).collect();
        assert_eq!(solid[0].eaves, solid[0].ridge);
        assert!(solid[1].eaves < solid[0].eaves, "{solid:?}");
    }

    #[test]
    fn a_library_plan_keeps_no_rear_wing_on_one_storey_and_a_low_pitch_rises_its_least() {
        let one = library_plan(&shape(1));
        assert_eq!(one.plan.iter().filter(|wing| !wing.platform).count(), 1, "{one:?}");
        let low = library_plan(&Shape { pitch: 0.05, ..shape(2) });
        for wing in low.plan.iter().filter(|wing| !wing.platform) {
            assert!((wing.ridge - wing.eaves - LEAST_RISE_M).abs() < 1e-9, "{wing:?}");
        }
        // the box takes in a square of open ground round the walls
        let (old, new) = (plan(&shape(2)), low);
        assert_eq!([old.grid[0] + 2, old.grid[1] + 2], new.grid);
        assert!((new.min[0] - (old.min[0] - CELL_M)).abs() < 1e-9 && (new.max[2] - (old.max[2] + CELL_M)).abs() < 1e-9);
        assert_eq!(old.doors, new.doors, "the door stands where it stood");
    }
}
