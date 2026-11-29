//! A stalled step: a foe whose way grazes a block's corner, which the rules' slide an axis at a time would hold it
//! against, bends round it; pressed square into a long wall it keeps to the side it first bent to; and it never bends
//! off a block's edge.

mod common;

use common::{Room, SWORDSMAN, standing_still};
use core::f64::consts::PI;
use foes::Rank::Major;
use movement::{Block, TUNING};

/// Straight ways, which know where a step drops off a block's edge as the room's routes do.
struct Edged(Vec<Block>);

impl foes::Routes for Edged {
    fn next_point(&self, _from: [f64; 3], to: [f64; 3]) -> Option<[f64; 3]> {
        Some(to)
    }

    fn drops(&self, from: [f64; 3], to: [f64; 3]) -> bool {
        movement::blocks::ground_at(&self.0[..], &movement::Flat, to[0], to[1], from[2]) < from[2] - TUNING.step
    }
}

const PLAYER: u32 = 1;

/// A block too tall to climb or vault, `x` and `y` its bounds.
fn tall(x: [f64; 2], y: [f64; 2]) -> Block {
    Block { min_x: x[0], min_y: y[0], max_x: x[1], max_y: y[1], top: 4.0, bottom: 0.0 }
}

/// A swordsman alert on a still player, walking the straight way to them (no navmesh), past the blocks given.
fn room(blocks: Vec<Block>, foe: [f64; 2], player: [f64; 2]) -> Room {
    let mut room =
        Room::new(3).player(PLAYER, player[0], player[1], 0.0).foe(10, SWORDSMAN, Major, foe[0], foe[1], 0.0);
    room.blocks = blocks;
    room.alert(10, PLAYER)
}

#[test]
fn a_foe_whose_way_grazes_a_blocks_corner_slips_round_it_rather_than_pressing_into_it() {
    // Its way north runs 0.3 m west of the block's west face, nearer than a body's radius.
    let mut room = room(vec![tall([-3.0, 3.0], [-6.0, -4.0])], [-3.3, 0.0], [-3.3, -10.0]);
    room.run(6 * 60, &mut |_, _| standing_still(PI));
    let body = room.fighter(10).body;
    assert!(body.y < -6.0, "past the block's north side: {:.2} {:.2}", body.x, body.y);
}

#[test]
fn pressed_square_into_a_long_wall_a_foe_keeps_to_the_side_it_first_bent_to() {
    let mut room = room(vec![tall([-8.0, 8.0], [-6.0, -4.0])], [0.0, 0.0], [0.0, -10.0]);
    // Some 3.7 m to the wall's face: it walks there, then bends along it.
    let mut side = 0.0;
    for _ in 0..200 {
        room.step(&mut |_, _| standing_still(PI));
        let body = room.fighter(10).body;
        if body.y < -3.6 && body.vx.abs() > 0.5 {
            side = body.vx.signum();
            break;
        }
    }
    assert!(side != 0.0, "it bends along the wall");
    for tick in 0..25 {
        room.step(&mut |_, _| standing_still(PI));
        let vx = room.fighter(10).body.vx;
        assert!(vx * side > 0.5, "tick {tick}: it keeps to its side, {vx:.2} m/s across");
    }
}

#[test]
fn a_foe_on_a_blocks_top_pressed_into_a_wall_never_bends_off_its_edge() {
    // A ledge 1 m up and 1 m wide, a wall at its north end, the player past the wall: a bend east or west steps off.
    let ledge = Block { min_x: -0.5, min_y: -4.0, max_x: 0.5, max_y: 4.0, top: 1.0, bottom: 0.0 };
    let blocks = vec![ledge, tall([-8.0, 8.0], [-6.0, -4.0])];
    let mut room = room(blocks.clone(), [0.0, 0.0], [0.0, -10.0]);
    room.routes = Box::new(Edged(blocks));
    room.set(10, |foe| foe.body.z = 1.0);
    room.run(3 * 60, &mut |_, _| standing_still(PI));
    let body = room.fighter(10).body;
    assert!((body.z - 1.0).abs() < 1e-6 && body.x.abs() <= 0.5, "on the ledge still: {:.2} {:.2}", body.x, body.z);
}
