//! A moving platform a body rides: a body standing on it carried tick by tick before its own step, walking off it
//! onto the stone it reached, held by a wall it would be carried into while the platform slides on under it, and
//! leaving it by a jump with only its own velocity. Each runs at the server's tick.

use movement::{Block, Body, Controls, Flat, Mode, PlatformCourse, TICK_SECONDS, platform_ride, standing, step_body};

/// A platform 2.4 m square, its top 2 m up, its west edge at `west`.
fn platform(west: f64) -> Block {
    Block { min_x: west, min_y: -1.2, max_x: west + 2.4, max_y: 1.2, top: 2.0, bottom: 1.0 }
}

/// One tick: the platform moved from `was` to `now`, the body carried, then stepped among `blocks` and it.
fn tick(body: &Body, controls: &Controls, blocks: &[Block], was: Block, now: Block) -> Body {
    let platforms = [now];
    let course = PlatformCourse::new(blocks, &platforms);
    let carried = platform_ride(body, &was, &now, &course, &Flat);
    step_body(&carried, controls, &course, &Flat, TICK_SECONDS)
}

/// A body standing still on the platform at `west`, at (x, 0).
fn aboard(x: f64) -> Body {
    Body { z: 2.0, ..standing(x, 0.0) }
}

#[test]
fn a_body_standing_on_a_platform_moves_with_it_tick_by_tick_and_one_beside_it_or_in_the_air_does_not() {
    let pace = 0.04;
    let mut body = aboard(1.0);
    let mut beside = standing(-3.0, 0.0);
    let mut aloft = Body { z: 5.0, mode: Mode::Air, ..standing(1.5, 0.0) };
    for nth in 0..40 {
        let (was, now) = (platform(nth as f64 * pace), platform((nth + 1) as f64 * pace));
        let before = body;
        body = tick(&body, &Controls::default(), &[], was, now);
        assert!((body.x - before.x - pace).abs() < 1e-9 && body.y == before.y, "carried its move at tick {nth}");
        assert!(body.mode == Mode::Ground && body.z == 2.0, "standing on it");
        assert!(body.vx == 0.0 && body.vy == 0.0, "none of its own velocity");
        beside = tick(&beside, &Controls::default(), &[], was, now);
        assert_eq!((beside.x, beside.y), (-3.0, 0.0), "beside it, left where it stands");
        if aloft.mode == Mode::Air {
            let up = aloft;
            aloft = tick(&aloft, &Controls::default(), &[], was, now);
            assert_eq!(aloft.x, up.x, "in the air, not carried");
        }
    }
}

#[test]
fn a_body_walking_off_a_platform_at_its_far_end_lands_on_the_far_stone() {
    let stone = Block { min_x: 6.0, min_y: -1.5, max_x: 9.0, max_y: 1.5, top: 2.0, bottom: 1.0 };
    let pace = 0.03;
    let mut body = aboard(1.2);
    // It glides till flush with the stone's face, then waits; the body walks on east.
    for nth in 0..400 {
        let west = |at: usize| (at as f64 * pace).min(stone.min_x - 2.4);
        let walk = Controls {
            forward: f64::from(u8::from((120..150).contains(&nth))),
            yaw: core::f64::consts::FRAC_PI_2,
            ..Controls::default()
        };
        body = tick(&body, &walk, &[stone], platform(west(nth)), platform(west(nth + 1)));
        assert!(body.z >= 2.0 - 1e-9, "never falls between them at tick {nth}: {body:?}");
    }
    assert!(body.x > stone.min_x && body.mode == Mode::Ground && (body.z - stone.top).abs() < 1e-9, "on the stone");
}

#[test]
fn a_body_carried_into_a_wall_stays_where_the_wall_stops_it_and_the_platform_slides_on_under_it() {
    // A beam over the platform's way, too low to pass under standing, not low enough to stop the platform.
    let beam = Block { min_x: 4.0, min_y: -3.0, max_x: 5.0, max_y: 3.0, top: 6.0, bottom: 3.0 };
    let pace = 0.05;
    let mut body = aboard(2.0);
    let (mut stopped, mut reached, blocks) = (false, 0.0_f64, [beam]);
    for nth in 0..200 {
        let (was, now) = (platform(nth as f64 * pace), platform((nth + 1) as f64 * pace));
        let before = body;
        let platforms = [now];
        let course = PlatformCourse::new(&blocks[..], &platforms);
        let carried = platform_ride(&body, &was, &now, &course, &Flat);
        assert!(carried.x <= beam.min_x - movement::TUNING.radius + 1e-9, "never carried into it: {}", carried.x);
        body = step_body(&carried, &Controls::default(), &course, &Flat, TICK_SECONDS);
        reached = reached.max(body.x);
        stopped |= body.mode == Mode::Ground && body.x == before.x && was.max_x > body.x;
    }
    assert!(reached > beam.min_x - movement::TUNING.radius - pace, "carried up to the beam: {reached}");
    assert!(stopped, "held at the beam while the platform slid on");
    assert!(body.z < 2.0, "fallen once the platform slid out from under it");
}

#[test]
fn a_body_jumping_from_a_platform_keeps_only_its_own_velocity() {
    let pace = 0.06;
    let mut body = aboard(1.2);
    for nth in 0..20 {
        body = tick(&body, &Controls::default(), &[], platform(nth as f64 * pace), platform((nth + 1) as f64 * pace));
    }
    assert!((body.x - 1.2 - 20.0 * pace).abs() < 1e-9, "carried till it jumps");
    let jump = Controls { jump: true, ..Controls::default() };
    body = tick(&body, &jump, &[], platform(20.0 * pace), platform(21.0 * pace));
    assert!(body.mode == Mode::Air && body.vz > 0.0 && body.vx == 0.0 && body.vy == 0.0, "up alone: {body:?}");
    let left = body.x;
    for nth in 21..40 {
        body = tick(&body, &Controls::default(), &[], platform(nth as f64 * pace), platform((nth + 1) as f64 * pace));
        if body.mode == Mode::Air {
            assert_eq!(body.x, left, "it drifts nowhere in the air");
        }
    }
}
