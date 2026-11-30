//! A body reaches a thing to take or use it only on its own level and with nothing solid between: a wall across the
//! way, a floor overhead or a storey's height refuses it; a thing that stands as a block itself, over its foot or as
//! a box, never blocks its own line.

use combat::sight::{reaches, reaches_box, reaches_solid};
use movement::{Block, Flat};

/// A wall 0.2 m thick and 3 m tall across x = 1.
const WALL: Block = Block { min_x: 0.9, min_y: -5.0, max_x: 1.1, max_y: 5.0, top: 3.0, bottom: 0.0 };
/// A floor 0.2 m thick at 3.2 m, over everything near.
const STOREY: Block = Block { min_x: -5.0, min_y: -5.0, max_x: 5.0, max_y: 5.0, top: 3.2, bottom: 3.0 };

#[test]
fn a_thing_on_open_ground_within_its_height_is_reached() {
    assert!(reaches(&[] as &[Block], &Flat, [0.0, 0.0, 0.0], [2.0, 0.0, 0.0]));
    assert!(reaches(&[] as &[Block], &Flat, [0.0, 0.0, 0.0], [2.0, 0.0, 1.9]));
}

#[test]
fn a_wall_between_refuses_a_thing_within_reach() {
    assert!(!reaches(&[WALL], &Flat, [0.0, 0.0, 0.0], [2.0, 0.0, 0.0]));
}

#[test]
fn a_thing_a_storey_over_or_under_is_out_of_reach() {
    assert!(!reaches(&[] as &[Block], &Flat, [0.0, 0.0, 0.0], [0.5, 0.0, 3.2]));
    assert!(!reaches(&[STOREY], &Flat, [0.0, 0.0, 3.2], [0.5, 0.0, 0.0]));
    assert!(!reaches(&[STOREY], &Flat, [0.0, 0.0, 0.0], [0.5, 0.0, 3.2]));
}

#[test]
fn a_box_standing_as_a_block_never_blocks_its_own_line() {
    let crate_box = Block { min_x: 1.0, min_y: -0.5, max_x: 2.0, max_y: 0.5, top: 1.0, bottom: 0.0 };
    let held = [1.0, -0.5, 2.0, 0.5, 0.0, 1.0];
    assert!(reaches_box(&[crate_box], &Flat, [0.0, 0.0, 0.0], held));
    let wall = Block { min_x: 0.5, max_x: 0.6, ..WALL };
    assert!(!reaches_box(&[crate_box, wall], &Flat, [0.0, 0.0, 0.0], held));
    assert!(!reaches_box(&[crate_box], &Flat, [0.0, 0.0, 3.2], held));
}

#[test]
fn a_heap_standing_as_solids_over_its_own_foot_never_blocks_its_own_line() {
    let hull = Block { min_x: 1.0, min_y: -2.0, max_x: 3.0, max_y: 2.0, top: 1.2, bottom: -0.5 };
    assert!(!reaches(&[hull], &Flat, [0.0, 0.0, 0.0], [2.0, 0.0, 0.0]), "a thing inside a solid not its own");
    assert!(reaches_solid(&[hull], &Flat, [0.0, 0.0, 0.0], [2.0, 0.0, 0.0]));
    assert!(!reaches_solid(&[hull, WALL], &Flat, [0.0, 0.0, 0.0], [2.0, 0.0, 0.0]));
}

#[test]
fn a_thing_hung_on_a_wall_is_reached_from_the_rooms_side_and_never_from_the_far_side() {
    let wall = Block { min_x: 1.0, min_y: -5.0, max_x: 1.5, max_y: 5.0, top: 3.0, bottom: 0.0 };
    let lamp = [1.0, 0.0, 1.0];
    assert!(reaches(&[wall], &Flat, [0.0, 0.0, 0.0], lamp), "from the room's side");
    assert!(!reaches(&[wall], &Flat, [2.5, 0.0, 0.0], lamp), "from the far side");
}

#[test]
fn a_hull_lying_in_several_solids_hides_its_heap_from_no_side_though_a_rock_beside_it_still_does() {
    // The bow wreck's three solids at scale 1 lying north and south, its heap under the middle one at the origin.
    let solid = |y: f64, half: f64| Block {
        min_x: -half,
        min_y: y - half,
        max_x: half,
        max_y: y + half,
        top: 5.0,
        bottom: -1.0,
    };
    let hull = [solid(-2.5, 1.6), solid(0.5, 2.0), solid(2.5, 2.0)];
    for feet in [[2.5, 1.2, 0.0], [2.5, -1.6, 0.0], [2.5, 0.0, 0.0], [-2.5, 2.0, 0.0]] {
        assert!(reaches_solid(&hull, &Flat, feet, [0.0, 0.0, 0.0]), "from {feet:?}");
    }
    let rock = Block { min_x: 2.0, min_y: 1.4, max_x: 2.2, max_y: 3.0, top: 1.5, bottom: 0.0 };
    let walled: Vec<Block> = hull.iter().copied().chain([rock]).collect();
    assert!(!reaches_solid(walled.as_slice(), &Flat, [2.5, 2.4, 0.0], [0.0, 0.0, 0.0]), "a rock not its own");
}
