//! The steps in a room, each the file's own goal on places a test lays: a way along the paths that join two places,
//! and a figure past its end; and a tail noticing a player too near and starting again.

use super::*;
use crate::quests::quests_tests::{counted, goal_where, joined, node_room, now, on_goal, run, stand_at};
use gear::quests::{GoalKind, Place};

fn place(name: &str, at: [f64; 2], radius: f64) -> Place {
    Place { name: name.to_owned(), at, radius }
}

/// The file's first step of a kind that `pick` takes: its quest, task and place in the task, and its goal.
pub(crate) fn step_of(kind: GoalKind, pick: impl Fn(&Goal) -> bool) -> ([usize; 3], &'static GoalDef) {
    goal_where(|_, goal| goal.kind() == kind && pick(&goal.goal))
}

/// Whether a player's step's goal is met: its count full, or its task done.
pub(crate) fn met(room: &Room, player: PlayerId, key: [usize; 3]) -> bool {
    let (on, counts) = now(room, player);
    on != Some((key[0], key[1])) || counts[key[2]] >= 1
}

#[test]
fn a_figure_walks_the_paths_that_join_two_places_and_straight_where_none_does() {
    let (from, to) = (place("A", [0.0, 0.0], 20.0), place("B", [100.0, 0.0], 20.0));
    let paths =
        vec![vec![[5.0, 5.0], [50.0, 40.0]], vec![[52.0, 41.0], [95.0, 4.0]], vec![[0.0, -90.0], [100.0, -90.0]]];
    let way = way_between(&paths, &from, &to);
    assert_eq!(
        way,
        [[0.0, 0.0], [5.0, 5.0], [50.0, 40.0], [52.0, 41.0], [95.0, 4.0], [100.0, 0.0]],
        "on and off at its ends"
    );
    assert!(way_length(&way) > 100.0);
    let far = vec![vec![[0.0, -90.0], [100.0, -90.0]]];
    assert_eq!(way_between(&far, &from, &to), [[0.0, 0.0], [100.0, 0.0]], "no path within either's reach");
}

#[test]
fn a_figure_past_its_ways_end_stands_at_its_end_facing_as_its_last_leg_does() {
    let way = [[0.0, 0.0], [10.0, 0.0], [10.0, 0.0]];
    assert_eq!(along_way(&way, 5.0).0, [5.0, 0.0]);
    let (at, facing) = along_way(&way, 50.0);
    assert_eq!(at, [10.0, 0.0], "at its end");
    assert!((facing - core::f64::consts::FRAC_PI_2).abs() < 1e-9, "facing east, as it walked: {facing}");
}

/// What a player is sent of their figure: its look, where it stands and its state.
fn figure(room: &Room, player: PlayerId) -> (u16, [f64; 2], u8) {
    let seen = room.step_seen(player).figures;
    assert_eq!(seen.len(), 6, "one figure");
    (seen[0] as u16, [seen[1], seen[2]], seen[5] as u8)
}

/// The player's figure's state, if they have one.
fn figure_or_none(room: &Room, player: PlayerId) -> Option<u8> {
    room.step_seen(player).figures.get(5).map(|state| *state as u8)
}

#[test]
fn a_tail_noticing_a_player_too_near_walks_back_and_starts_again_once_it_waited_and_is_back() {
    let quiet = |goal: &Goal| matches!(goal, Goal::Tail(tail) if tail.foe.is_some() && tail.alarm.is_empty());
    let (key, goal) = step_of(GoalKind::Tail, quiet);
    let Goal::Tail(tail) = &goal.goal else { unreachable!("a tail") };
    let places = [(tail.from.as_str(), [0.0, 100.0], 70.0), (tail.to.as_str(), [0.0, -100.0], 75.0)];
    let mut room = node_room(&tail.node, &places);
    let follow = (tail.far + tail.near) / 2.0;
    let player = joined(&mut room, &on_goal(key), [0.0, 100.0 + follow]);
    run(&mut room, 2);
    let roster = ::foes::ROSTER.iter().find(|foe| Some(foe.name) == tail.foe.as_deref()).expect("a roster type");
    let look = 100 + u16::from(roster.number);
    assert_eq!(figure(&room, player).0, look, "the type's look");
    for _ in 0..1200 {
        let (_, at, _) = figure(&room, player);
        stand_at(&mut room, player, [at[0], at[1] + follow]);
        run(&mut room, 1);
    }
    let (_, at, state) = figure(&room, player);
    assert_eq!(state, WALKING, "followed from {follow} m: {at:?}");
    stand_at(&mut room, player, [at[0], at[1] + tail.far / 2.0]);
    run(&mut room, 1);
    assert_eq!(figure(&room, player).2, NOTICED, "too near: it notices them");
    let facing = room.step_seen(player).figures[4];
    assert!(libm::cos(facing) < -0.99, "it turns about at once, back to where it began (south): {facing}");
    assert_eq!(room.step_seen(player).fails, counted(key, 1), "a failure, the tail's");
    let (clock, back) = (room.step_seen(player).clock, (100.0 - at[1]) / FIGURE_PACE);
    eprintln!("noticed {:.0} m along: {clock:.1} s to start again", 100.0 - at[1]);
    assert!(back > 10.0 && (clock - back).abs() < 0.1, "its walk back, longer than its wait: {clock:.1} s");
    stand_at(&mut room, player, [0.0, 190.0]);
    run(&mut room, (clock * 60.0) as u32 + 2);
    assert_eq!(figure(&room, player), (look, [0.0, 100.0], WAITING), "back where it began, waiting");
    for _ in 0..12_000 {
        if figure_or_none(&room, player).is_none_or(|state| state == ARRIVED) {
            break;
        }
        let (_, at, _) = figure(&room, player);
        stand_at(&mut room, player, [at[0], at[1] + follow]);
        run(&mut room, 1);
    }
    assert!(met(&room, player, key), "followed to its end, never too near");
}
