//! Blocks with an underside over the ground: slabs a body walks under, floors it stands on, ceilings its head meets.

use movement::blocks::{room_at, under_ceiling};
use movement::{Block, Body, Controls, Flat, Mode, TICK_SECONDS, TUNING, standing, step_body};

const STILL: Controls = Controls {
    forward: 0.0,
    sideways: 0.0,
    yaw: 0.0,
    run: false,
    jump: false,
    let_go: false,
    mounted: false,
    boost: false,
};
const NORTH: Controls = Controls { forward: 1.0, ..STILL };
const SOUTH: Controls = Controls { forward: -1.0, ..STILL };
const JUMP_NORTH: Controls = Controls { jump: true, ..NORTH };

/// A slab across x -2..2 and the given run of y, from `bottom` to `top`.
fn slab(min_y: f64, max_y: f64, bottom: f64, top: f64) -> Block {
    Block { min_x: -2.0, min_y, max_x: 2.0, max_y, top, bottom }
}

/// Every body of a run of `ticks` under `controls`.
fn run(body: Body, controls: Controls, ticks: usize, blocks: &[Block]) -> Vec<Body> {
    let mut bodies = vec![body];
    for _ in 0..ticks {
        let last = bodies[bodies.len() - 1];
        bodies.push(step_body(&last, &controls, blocks, &Flat, TICK_SECONDS));
    }
    bodies
}

fn last(bodies: &[Body]) -> Body {
    bodies[bodies.len() - 1]
}

#[test]
fn a_body_walks_under_a_slab_whose_bottom_is_over_its_head() {
    let bridge = slab(-4.0, -1.0, TUNING.height + 0.4, TUNING.height + 0.7);
    let bodies = run(standing(0.0, 0.0), NORTH, 90, &[bridge]);
    assert!(last(&bodies).y < -5.0, "it walked through to {:?}", last(&bodies));
    assert!(bodies.iter().all(|body| body.z == 0.0 && body.mode == Mode::Ground));
}

#[test]
fn a_slab_at_chest_height_stops_the_body_like_a_wall() {
    let rail = slab(-4.0, -1.0, 1.2, 1.5);
    let stopped = last(&run(standing(0.0, 0.0), NORTH, 90, &[rail]));
    assert!(stopped.y > -1.0 && stopped.y < -1.0 + TUNING.radius + 0.1, "{stopped:?}");
}

#[test]
fn a_jump_under_a_low_ceiling_stops_at_it_and_falls_back() {
    let ceiling = slab(-4.0, 4.0, 2.0, 2.3);
    let jump = Controls { jump: true, ..STILL };
    let first = step_body(&standing(0.0, 0.0), &jump, &[ceiling], &Flat, TICK_SECONDS);
    let bodies = run(first, STILL, 60, &[ceiling]);
    let highest = bodies.iter().fold(0.0_f64, |high, body| high.max(body.z));
    assert_eq!(highest, ceiling.bottom - TUNING.height, "the head meets the ceiling");
    let met = bodies.iter().position(|body| body.z == highest).unwrap_or(0);
    assert!(bodies[met].vz <= 0.0, "its upward speed ended: {:?}", bodies[met]);
    assert_eq!(last(&bodies).z, 0.0);
    assert_eq!(last(&bodies).mode, Mode::Ground);
}

#[test]
fn a_body_on_an_upper_floor_walks_off_its_edge_and_falls_to_the_ground_below() {
    let floor = slab(-2.0, 2.0, 3.0, 3.3);
    let on_top = Body { z: 3.3, ..standing(0.0, 0.0) };
    let bodies = run(on_top, NORTH, 150, &[floor]);
    assert!(bodies.iter().take(10).all(|body| body.z == 3.3 && body.mode == Mode::Ground));
    assert!(bodies.iter().any(|body| body.mode == Mode::Air));
    assert_eq!(last(&bodies).z, 0.0);
    assert!(last(&bodies).y < -2.0);
}

#[test]
fn stairs_lead_up_to_a_slab_at_three_metres_and_down_again() {
    // Fourteen 0.2 m stairs from the ground, each 0.3 m deep going north, then the floor at 3 m beyond them.
    let mut course: Vec<Block> = (1..15_u32)
        .map(|stair| {
            let near = -0.3 * f64::from(stair);
            Block { min_x: -1.0, min_y: near - 0.3, max_x: 1.0, max_y: near, top: 0.2 * f64::from(stair), bottom: 0.0 }
        })
        .collect();
    course.push(slab(-12.0, -4.5, 2.7, 3.0));
    let up = last(&run(standing(0.0, 0.0), NORTH, 150, &course));
    assert_eq!(up.z, 3.0, "{up:?}");
    assert!(up.y < -4.5);
    let down = last(&run(up, SOUTH, 200, &course));
    assert_eq!(down.z, 0.0, "{down:?}");
    assert!(down.y > 0.0);
}

#[test]
fn hanging_and_climbing_never_take_hold_of_a_slabs_underside() {
    let low = slab(-4.0, -1.0, TUNING.height + 0.1, TUNING.height + 0.2);
    let high = slab(-4.0, -1.0, TUNING.height + 0.7, 6.0);
    for overhead in [low, high] {
        // Under the slab from the start, jumping and pressing on north until out from under it.
        let bodies = run(standing(0.0, -1.5), JUMP_NORTH, 120, &[overhead]);
        for body in bodies.iter().filter(|body| body.y > overhead.min_y - TUNING.radius) {
            assert!(matches!(body.mode, Mode::Ground | Mode::Air), "it took hold: {body:?}");
            assert!(body.z <= overhead.bottom - TUNING.height, "its head went into the slab: {body:?}");
        }
        assert!(last(&bodies).y < -4.0, "it went on under the slab: {:?}", last(&bodies));
    }
}

/// Whether every body on its feet or in the air fits where it is: no block is in the way of it.
fn always_fits(bodies: &[Body], blocks: &[Block]) {
    for body in bodies.iter().filter(|body| matches!(body.mode, Mode::Ground | Mode::Air)) {
        assert!(room_at(blocks, body.x, body.y, body.z, TUNING.height), "it is inside a block: {body:?}");
    }
}

#[test]
fn a_lip_with_a_lintel_just_over_it_is_not_gone_over() {
    let sill = slab(-3.0, -2.0, 0.0, 1.0);
    let lintel = slab(-3.0, -2.0, 1.4, 3.0);
    let bodies = run(standing(0.0, 0.0), JUMP_NORTH, 120, &[sill, lintel]);
    always_fits(&bodies, &[sill, lintel]);
    assert!(bodies.iter().all(|body| body.y > -2.0), "it never went into the slot: {:?}", last(&bodies));
}

#[test]
fn a_vault_never_lands_under_a_slab_too_low_to_stand() {
    let wall = Block { min_x: -2.0, min_y: -2.0, max_x: 2.0, max_y: -1.7, top: 1.0, bottom: 0.0 };
    let low = slab(-6.0, -2.6, 1.2, 1.6);
    let run_jump = Controls { run: true, ..JUMP_NORTH };
    let bodies = run(standing(0.0, 0.0), run_jump, 120, &[wall, low]);
    always_fits(&bodies, &[wall, low]);
    assert!(bodies.iter().all(|body| body.mode != Mode::Vault), "it vaulted into the slot: {:?}", last(&bodies));
}

#[test]
fn a_ceiling_never_holds_a_falling_body_up() {
    let high = slab(-4.0, 4.0, 2.5, 2.8);
    assert_eq!(under_ceiling(&[high], 0.0, 0.0, 1.0, 0.9, TUNING.height), 0.9);
    assert_eq!(under_ceiling(&[high], 0.0, 0.0, 0.0, 1.0, TUNING.height), high.bottom - TUNING.height);
}

#[test]
fn in_a_walled_room_under_a_ceiling_no_jump_or_walk_onto_a_piece_too_high_to_stand_under_it_carries_the_body_out() {
    // A room 6 m across, walled to 3 m, its ceiling at 2.6 m spread over the walls too, and a table 0.9 m high in it: a
    // body standing on the table would have its head in the ceiling.
    let wall = |min_x, min_y, max_x, max_y| Block { min_x, min_y, max_x, max_y, top: 3.0, bottom: -1.0 };
    let blocks = [
        wall(-3.2, -3.2, 3.2, -3.0),
        wall(-3.2, 3.0, 3.2, 3.2),
        wall(-3.2, -3.0, -3.0, 3.0),
        wall(3.0, -3.0, 3.2, 3.0),
        Block { min_x: -3.2, min_y: -3.2, max_x: 3.2, max_y: 3.2, top: 3.6, bottom: 2.6 },
        Block { min_x: -0.6, min_y: -1.6, max_x: 0.6, max_y: -1.0, top: 0.9, bottom: 0.0 },
    ];
    let inside = |body: &Body| body.x.abs() < 3.0 && body.y.abs() < 3.0;
    for start in [[0.0, 0.0], [-1.0, 0.0], [1.0, 0.5], [0.0, -2.4]] {
        for turn in 0..8 {
            for run_on in [false, true] {
                let yaw = f64::from(turn) * std::f64::consts::FRAC_PI_4;
                let mut body = standing(start[0], start[1]);
                for tick in 0..240 {
                    let controls = Controls { forward: 1.0, yaw, run: run_on, jump: tick % 30 == 5, ..STILL };
                    body = step_body(&body, &controls, &blocks, &Flat, TICK_SECONDS);
                    assert!(inside(&body), "from {start:?} at yaw {yaw:.2}, tick {tick}: out at {body:?}");
                    assert!(body.z + TUNING.height <= 2.6 + 1e-9, "its head in the ceiling: {body:?}");
                }
            }
        }
    }
}

#[test]
fn under_a_stair_no_mantle_or_hang_lifts_the_body_through_the_tread_over_its_head() {
    // Under a stair's high end: over the body a tread with its underside at 2.1 m, and just north a lower one, its top
    // 1.8 m up, in reach. Its top has room to stand, but the way up to it runs through the tread overhead.
    let over = Block { min_x: -2.0, min_y: -0.4, max_x: 2.0, max_y: 0.6, top: 2.15, bottom: 2.1 };
    let tread = Block { min_x: -2.0, min_y: -1.0, max_x: 2.0, max_y: -0.4, top: 1.8, bottom: 1.75 };
    for controls in [NORTH, JUMP_NORTH, Controls { run: true, ..JUMP_NORTH }] {
        let bodies = run(standing(0.0, 0.0), controls, 120, &[tread, over]);
        assert!(bodies.iter().all(|body| body.z < 0.6), "it rose through the tread: {:?}", last(&bodies));
        assert!(
            bodies
                .iter()
                .all(|body| body.z + TUNING.height <= over.bottom + 1e-9 || body.y < over.min_y - TUNING.radius),
            "its head in the tread: {:?}",
            last(&bodies)
        );
    }
}
