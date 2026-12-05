//! Where a garrison's groups stand: a post laid only where one stands, clearing the points round it alone; and a
//! cleared group come back by airship.

use super::garrison_tests::{node, run, stand_player};
use super::stands::first_post;
use super::*;
use crate::arrivals::Bringer;

#[test]
fn a_post_that_does_not_stand_keeps_the_points_near_it_and_one_that_does_clears_them() {
    let mut open = vec![(0.0, 0.0), (5.0, 0.0), (10.0, 0.0), (50.0, 0.0)];
    let mut draws = draws_of(1);
    let mut tried = Vec::new();
    let stood = first_post(
        &mut open,
        &mut draws,
        |_, _| 0,
        |point, _| {
            tried.push(point);
            (point != (0.0, 0.0)).then_some(point)
        },
    );
    assert_eq!(stood, Some((5.0, 0.0)), "the point beside the one refused is tried next");
    assert_eq!(tried, vec![(0.0, 0.0), (5.0, 0.0)]);
    assert_eq!(open, vec![(50.0, 0.0)], "only the post that stood clears the points within 20 m of it");
}

#[test]
fn a_cleared_group_comes_back_by_airship() {
    let mut room = node(NodeKind::Mission, "glade");
    let player = room.join().unwrap();
    let post = room.garrison.iter().position(|post| post.members.len() >= 2).unwrap();
    // Watching from farther than a cleared group waits for.
    let at = room.garrison[post].at;
    let watching = [at[0], at[1] - 100.0];
    assert!(apart(watching, [at[0], at[1]]) > CLEAR_AROUND);
    stand_player(&mut room, player, watching);
    for id in room.garrison[post].standing.clone() {
        let found = room.foes.get_mut(&id).unwrap();
        (found.fighter.health, found.fighter.action) = (0.0, combat::fighter::Action::Dead { elapsed: 0 });
    }
    run(&mut room, STAND_AGAIN + 2);
    let again = room.garrison[post].standing.clone();
    assert!(again.iter().all(|id| room.arriving(*id)), "it comes back by airship");
    let ship = room.arrival_of(again[0]).unwrap().from;
    assert!(room.arrivals_seen().iter().any(|seen| seen.id == ship && seen.kind == Bringer::Airship));
}
