//! A Chasm's moving platform's laws over the 2000 test dungeons: one in every Chasm and none elsewhere, across a gap
//! past any leap between two stones level with it, through open air no solid stands in, and its place on the room's
//! clock. That a body rides it across, and leaps no such gap without it, is shown in the room's own tests.

use super::{PLATFORM_GAP_M, PLATFORM_HALF_M, PLATFORM_SPEED_M, PLATFORM_WAIT_S, Platform};
use crate::descent_tests::DUNGEONS;
use crate::{LEDGE_THICK_M, SpaceKind, storey_floor};

/// The gap between two boxes on the plane, edge to edge, 0 where they meet or overlap.
fn gap(one: &[f64; 6], two: &[f64; 6]) -> f64 {
    let across = (two[0] - one[2]).max(one[0] - two[2]).max(0.0);
    let down = (two[1] - one[3]).max(one[1] - two[3]).max(0.0);
    (across * across + down * down).sqrt()
}

#[test]
fn every_chasm_and_only_a_chasm_has_one_platform_between_two_stones_level_with_it_across_a_gap_past_any_leap() {
    let mut chasms = 0;
    for dungeon in DUNGEONS.iter() {
        for space in &dungeon.spaces {
            assert_eq!(space.platform.is_some(), space.kind == SpaceKind::Chasm, "a platform in a Chasm alone");
            let Some(platform) = space.platform else { continue };
            chasms += 1;
            let last = space.ledges.len() - 1;
            assert!(platform.after >= 1 && platform.after + 1 < last, "between two stones, never at a porch");
            let (near, far) = (space.ledges[platform.after], space.ledges[platform.after + 1]);
            let top = storey_floor(0);
            for stone in [near, far] {
                assert!((stone[5] - top).abs() < 1e-9 && (stone[4] - (top - LEDGE_THICK_M)).abs() < 1e-9, "level");
            }
            assert!((platform.top - top).abs() < 1e-9 && (platform.bottom - (top - LEDGE_THICK_M)).abs() < 1e-9);
            assert!(gap(&near, &far) >= PLATFORM_GAP_M - 1e-9, "a gap past a leap: {}", gap(&near, &far));
            assert!((platform.half - PLATFORM_HALF_M).abs() < 1e-12);
            // Waiting, it lies flush against each stone's face.
            let (start, end) = (platform.box_at(0.0), platform.box_at(PLATFORM_WAIT_S + platform.glide_s() + 0.5));
            assert!(gap(&start, &near) < 1e-9 && gap(&start, &far) > 2.0, "at its first stone");
            assert!(gap(&end, &far) < 1e-9 && gap(&end, &near) > 2.0, "at its other");
            // Nothing solid stands in the air it sweeps, but the two stones it meets at their faces.
            let swept = platform.swept();
            let inside = |solid: &[f64; 6]| {
                let into = |axis: usize| solid[axis + 2].min(swept[axis + 2]) - solid[axis].max(swept[axis]);
                into(0) > 1e-9 && into(1) > 1e-9 && solid[4] < swept[5] && solid[5] > swept[4]
            };
            assert!(dungeon.boxes().iter().all(|solid| !inside(solid)), "no solid in its way");
            assert!(space.ledges.iter().all(|ledge| !inside(ledge)), "no other ledge in its way");
            let under = |solid: &[f64; 6]| {
                [0, 1].iter().all(|&axis| solid[axis + 2].min(swept[axis + 2]) > solid[axis].max(swept[axis]) + 1e-9)
            };
            assert!(space.sights.piers.iter().all(|pier| !under(&pier.shaft)), "open air under it");
        }
    }
    assert!(chasms > 300, "{chasms} Chasms");
}

#[test]
fn a_platform_waits_at_each_stone_and_glides_between_them_eased_at_its_pace_on_the_rooms_clock() {
    let platform = Platform { after: 1, from: [10.0, 20.0], to: [16.0, 20.0], half: 1.2, bottom: -1.0, top: 0.0 };
    let glide = platform.glide_s();
    assert!((glide - 6.0 / PLATFORM_SPEED_M).abs() < 1e-12);
    let cycle = 2.0 * (PLATFORM_WAIT_S + glide);
    let middle = |seconds: f64| {
        let at = platform.box_at(seconds);
        [(at[0] + at[2]) / 2.0, (at[1] + at[3]) / 2.0]
    };
    for laps in [0.0, 1.0, 7.0] {
        let lap = laps * cycle;
        assert_eq!(middle(lap), [10.0, 20.0], "waiting at the first");
        assert_eq!(middle(lap + PLATFORM_WAIT_S - 0.01), [10.0, 20.0]);
        assert!((middle(lap + PLATFORM_WAIT_S + glide / 2.0)[0] - 13.0).abs() < 1e-9, "halfway at half its glide");
        assert!((middle(lap + PLATFORM_WAIT_S + glide)[0] - 16.0).abs() < 1e-9, "there");
        assert!((middle(lap + 2.0 * PLATFORM_WAIT_S + glide - 0.01)[0] - 16.0).abs() < 1e-9, "waiting there");
        assert!((middle(lap + 2.0 * PLATFORM_WAIT_S + 1.5 * glide)[0] - 13.0).abs() < 1e-9, "halfway back");
    }
    // Eased: slow as it starts and stops, fastest halfway, never past its ends.
    let step = |seconds: f64| middle(seconds + 0.01)[0] - middle(seconds)[0];
    let start = PLATFORM_WAIT_S;
    assert!(
        step(start) < step(start + glide / 2.0) / 10.0 && step(start + glide - 0.01) < step(start + glide / 2.0) / 10.0
    );
    let mut seconds = 0.0;
    while seconds < cycle {
        let [x, y] = middle(seconds);
        assert!((10.0 - 1e-12..=16.0 + 1e-12).contains(&x) && y == 20.0, "at {seconds}");
        seconds += 0.05;
    }
}
