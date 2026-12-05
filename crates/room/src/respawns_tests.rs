//! A world boss's node's fallen stand again near where they fell: at the point along its ways nearest them with no foe
//! near, facing where they fell; never by the edge or under a block; and at the landing where foes stand near every
//! point.

use super::*;
use crate::{Floor, NodeKind, PlayerId, Room, Section};
use combat::Action;
use combat::tuning::RESPAWN;
use movement::Block;

fn section() -> Section {
    let ring = vec![[-200.0, -200.0], [200.0, -200.0], [200.0, 200.0], [-200.0, 200.0]];
    Section { ring, spawns: vec![[0.0, 180.0]], falls_kill: false, fall_zones: Vec::new() }
}

/// A world boss's node's room on open ground with one way across it, west to east, and none of its foes.
fn boss_node(blocks: Vec<Block>) -> Room {
    let mut room = Room::garrisoned(Floor::Flat, blocks, section(), NodeKind::Boss, ("downs", None));
    room.send_foes_away();
    room.set_paths(vec![vec![[-250.0, 0.0], [250.0, 0.0]]]);
    room
}

/// Where a player who fell at (x, y), lying on the ground there, and asked stands again.
fn stands_again(room: &mut Room, player: PlayerId, [x, y]: [f64; 2]) -> movement::Body {
    let lying = room.stand((x, y));
    let found = room.players.get_mut(&player).expect("in");
    (found.fighter.body.x, found.fighter.body.y, found.fighter.body.z) = (x, y, lying.z);
    (found.fighter.health, found.fighter.action, found.respawn_asked) = (0.0, Action::Dead { elapsed: RESPAWN }, true);
    room.tick();
    assert!(!room.players[&player].fighter.dead(), "stood again");
    room.players[&player].fighter.body
}

#[test]
fn along_a_way_the_points_lie_every_twenty_five_metres_and_at_its_end() {
    assert_eq!(along(&[[0.0, 0.0], [60.0, 0.0]]), [[0.0, 0.0], [25.0, 0.0], [50.0, 0.0], [60.0, 0.0]]);
    assert_eq!(along(&[[0.0, 0.0], [10.0, 0.0], [10.0, 40.0]]), [[0.0, 0.0], [10.0, 15.0], [10.0, 40.0]]);
    assert_eq!(along(&[[5.0, 5.0]]), [[5.0, 5.0]], "a way of one point is that point");
}

#[test]
fn a_world_boss_s_fallen_stand_at_the_point_nearest_where_they_fell_facing_there_and_none_by_the_edge() {
    let mut room = boss_node(Vec::new());
    let player = room.join().expect("in");
    let body = stands_again(&mut room, player, [104.0, 30.0]);
    assert_eq!([body.x, body.y], [100.0, 0.0], "the nearest point along the way");
    assert!((body.facing - combat::sight::bearing([100.0, 0.0], [104.0, 30.0])).abs() < 1e-9, "facing where they fell");
    let near = &room.respawning.near;
    assert!(near.contains(&[0.0, 180.0]), "the landing among them");
    let edge = reach::distance_to_ring;
    assert!(near.iter().all(|&[x, y]| edge(&section().ring, x, y) >= FROM_EDGE_M), "{near:?}");
    assert!(!near.contains(&[-200.0, 0.0]) && !near.contains(&[200.0, 0.0]), "none on the edge");
}

#[test]
fn one_fallen_outside_a_standing_boss_ring_stands_again_outside_it_though_a_point_inside_lies_nearer() {
    let mut room = boss_node(Vec::new());
    let grid = |value: f64| {
        serde_json::json!({ "width": 4, "height": 4, "left_m": -2000.0, "top_m": -2000.0, "cell_m": 1000.0,
            "first_column": 0, "first_row": 0, "data": vec![value; 16] })
    };
    let ground = serde_json::json!({ "land": grid(0.0), "lake_level": vec![-50.0; 16], "rivers": [], "roads": [],
        "towns": [], "coast": grid(5000.0), "across": grid(-50.0), "pads": [], "seed": 7 });
    let ring = movement::Fence { x: 100.0, y: 0.0, radius: 30.0 };
    room.floor = Floor::Land(Box::new(serde_json::from_value(ground).unwrap()), Some(ring));
    let player = room.join().expect("in");
    let body = stands_again(&mut room, player, [104.0, 40.0]);
    assert!(!ring.holds(body.x, body.y), "outside the ring: {:?}", [body.x, body.y]);
}

#[test]
fn no_point_lies_under_a_block_and_one_with_a_foe_near_is_passed_over_for_the_next() {
    let shed = Block { min_x: 95.0, min_y: -5.0, max_x: 105.0, max_y: 5.0, top: 3.0, bottom: 1.0 };
    let mut room = boss_node(vec![shed]);
    assert!(!room.respawning.near.contains(&[100.0, 0.0]), "a body stands under nothing");
    let player = room.join().expect("in");
    let body = stands_again(&mut room, player, [100.0, 10.0]);
    assert!([[75.0, 0.0], [125.0, 0.0]].contains(&[body.x, body.y]), "the next along: {body:?}");
    let mut guarded = boss_node(Vec::new());
    let player = guarded.join().expect("in");
    crate::arts::arts_tests::stand_foe(&mut guarded, 100.0, 5.0, 1.0e9);
    let body = stands_again(&mut guarded, player, [100.0, 10.0]);
    assert!(combat::sight::apart([body.x, body.y], [100.0, 5.0]) >= FOES_CLEAR_M, "clear of the foe: {body:?}");
    assert!([[125.0, 0.0], [75.0, 0.0]].contains(&[body.x, body.y]), "the nearest clear of it: {body:?}");
    let mut beset = boss_node(Vec::new());
    let alone = beset.join().expect("in");
    for at in beset.respawning.near.clone() {
        crate::arts::arts_tests::stand_foe(&mut beset, at[0], at[1], 1.0e9);
    }
    let body = stands_again(&mut beset, alone, [100.0, 10.0]);
    assert_eq!([body.x, body.y], [0.0, 180.0], "a foe by every point: the landing, as ever");
}

#[test]
fn a_room_that_is_no_world_boss_s_lays_none_and_stands_its_fallen_at_the_nearest_spawn() {
    let mut room = Room::node(Floor::Flat, Vec::new(), section());
    room.set_paths(vec![vec![[-150.0, 0.0], [150.0, 0.0]]]);
    assert!(room.respawning.near.is_empty());
    let player = room.join().expect("in");
    let body = stands_again(&mut room, player, [100.0, 10.0]);
    assert_eq!([body.x, body.y], [0.0, 180.0]);
}
