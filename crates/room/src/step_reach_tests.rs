//! A puzzle's point is used only within reach of it, on its level and with nothing solid between.

use crate::asks::{Asked, OUT_OF_REACH};
use crate::garrison::garrison_tests::run_baked;
use crate::quests::quests_tests::{joined, node_room, on_goal, stand_at};
use crate::steps::steps_tests::step_of;
use crate::{PlayerId, Room};
use gear::quests::{Goal, GoalKind};

fn use_point(room: &mut Room, player: PlayerId, point: usize) -> u8 {
    room.answer(player, Asked::UsePoint { point: u8::try_from(point).unwrap_or(u8::MAX) });
    room.player(player).expect("in").answer
}

#[test]
fn a_puzzles_point_is_never_used_through_a_post_nor_from_a_storey_up() {
    let (key, goal) = step_of(GoalKind::Puzzle, |goal| matches!(goal, Goal::Puzzle(_)));
    let Goal::Puzzle(puzzle) = &goal.goal else { unreachable!("a puzzle") };
    let mut room = node_room(&puzzle.node, &[(puzzle.place.as_str(), [0.0, 0.0], 30.0)]);
    let player = joined(&mut room, &on_goal(key), [0.0, 20.0]);
    run_baked(&mut room, 1);
    let first = puzzle.order.as_ref().and_then(|order| order.first().copied()).unwrap_or(0);
    let points = room.step_seen(player).points;
    let (x, y) = (points[first * 3], points[first * 3 + 1]);
    let beside = [x + 1.5, y];
    stand_at(&mut room, player, beside);
    let kept = crate::drops::drops_tests::post_between(&mut room, beside, [x, y]);
    assert_eq!(use_point(&mut room, player, first), OUT_OF_REACH, "a post between");
    room.blocks = kept;
    let there = *room.fighter(player).expect("in");
    let mut up = there;
    up.body.z += 3.2;
    room.set_fighter(player, up);
    assert_eq!(use_point(&mut room, player, first), OUT_OF_REACH, "a storey up");
    room.set_fighter(player, there);
    assert_eq!(use_point(&mut room, player, first), 0, "in the open, beside it");
    assert_eq!(room.step_seen(player).points[first * 3 + 2], 1.0, "lit");
}
