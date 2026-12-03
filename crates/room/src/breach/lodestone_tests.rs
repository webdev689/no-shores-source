//! The Lodestone's rules where a bearer could slip them: Hold True's rest kept through a set-down or a pass; and the
//! company unwritten losing its attempt, however its fallen stand again.

use super::breach_tests::{at, breach, run, stand_at};
use super::*;
use crate::encounters::encounters_tests::ticks;

/// Raises the bearer's guard, as Guard held does.
fn guard(room: &mut Room, player: PlayerId) {
    room.players.get_mut(&player).expect("in").fighter.action = combat::Action::Guard { elapsed: 0, window: 10_000 };
}

#[test]
fn hold_true_rests_after_it_ends_however_it_ends_a_set_down_or_a_pass_too() {
    let (mut room, players) = run(Tier::Normal, 2);
    let mut breach_box = room.breach.take().expect("run");
    room.set_on_plinth(&mut breach_box, "choir", false);
    room.breach = Some(breach_box);
    let plinth = at(&room, "choir", "plinth");
    stand_at(&mut room, players[0], plinth);
    stand_at(&mut room, players[1], [plinth[0] + 1.0, plinth[1], plinth[2]]);
    assert!(room.take_lodestone(players[0]));
    guard(&mut room, players[0]);
    room.tick();
    assert!(breach(&room).lodestone.held_from.is_some(), "Hold True raised");
    // Set down and taken up again at once, and guarded: no Hold True until its rest is over.
    assert!(room.drop_lodestone(players[0]));
    assert!(room.take_lodestone(players[0]));
    guard(&mut room, players[0]);
    room.tick();
    assert!(breach(&room).lodestone.held_from.is_none(), "a set-down ends it, and its rest follows");
    // Passed to another, who guards: the rest is the stone's.
    assert!(room.drop_lodestone(players[0]));
    assert!(room.take_lodestone(players[1]));
    guard(&mut room, players[1]);
    room.tick();
    assert!(breach(&room).lodestone.held_from.is_none(), "passed on, it still rests");
    ticks(&mut room, lodestone::HOLD_REST);
    guard(&mut room, players[1]);
    room.tick();
    assert!(breach(&room).lodestone.held_from.is_some(), "rested, it rises again");
}

#[test]
fn the_company_unwritten_loses_the_attempt_though_one_fallen_before_it_stands_again_in_time() {
    let (mut room, players) = super::fights_tests::won_to(Tier::Normal, 3, CHOIR);
    super::fights_tests::begin_at(&mut room, &players, "choir", "lectern-2");
    // One falls; eight seconds on, the company is unwritten, and the first stands again two seconds after.
    super::breach_tests::fell(&mut room, players[0]);
    ticks(&mut room, 8 * 60);
    let mut breach_box = room.breach.take().expect("run");
    room.unwrite_all(&mut breach_box);
    room.breach = Some(breach_box);
    ticks(&mut room, WIPE_TICKS + 60);
    assert_eq!(breach(&room).phases[CHOIR], Phase::Waiting, "the attempt is lost");
    assert!(breach(&room).lodestone.needed || breach(&room).lodestone == Lodestone::default(), "its rule whole again");
}

#[test]
fn a_bearer_fallen_into_the_dark_sends_the_stone_home_to_its_plinth_and_none_sets_it_down_in_the_air() {
    let (mut room, players) = run(Tier::Normal, 2);
    let mut breach_box = room.breach.take().expect("run");
    room.set_on_plinth(&mut breach_box, "choir", true);
    room.breach = Some(breach_box);
    let plinth = at(&room, "choir", "plinth");
    stand_at(&mut room, players[0], plinth);
    assert!(room.take_lodestone(players[0]));
    room.players.get_mut(&players[0]).expect("in").fighter.body.mode = movement::Mode::Air;
    assert!(!room.drop_lodestone(players[0]), "not set down in the air");
    let found = room.players.get_mut(&players[0]).expect("in");
    (found.fighter.health, found.fighter.action) = (0.0, combat::Action::Dead { elapsed: 0 });
    found.standing = crate::Standing::Dead { ticks: 0, fell: true };
    found.fighter.body.z -= 40.0;
    room.tick();
    assert_eq!(breach(&room).lodestone.stone, lodestone::Stone::Plinth(plinth), "home on its plinth");
    stand_at(&mut room, players[1], plinth);
    ticks(&mut room, lodestone::LYING_MOST.0 + 1);
    assert!(!room.players[&players[1]].fighter.dead(), "and no unwriting comes of it");
    assert!(room.take_lodestone(players[1]), "within reach again");
}

#[test]
fn the_lodestone_is_never_taken_up_through_a_post_nor_from_a_storey_up() {
    let (mut room, players) = run(Tier::Normal, 1);
    let mut breach_box = room.breach.take().expect("run");
    room.set_on_plinth(&mut breach_box, "choir", false);
    room.breach = Some(breach_box);
    let plinth = at(&room, "choir", "plinth");
    let beside = [plinth[0] + 1.5, plinth[1], plinth[2]];
    stand_at(&mut room, players[0], beside);
    let kept = crate::drops::drops_tests::post_between(&mut room, [beside[0], beside[1]], [plinth[0], plinth[1]]);
    assert!(!room.take_lodestone(players[0]), "a post between");
    room.blocks = kept;
    stand_at(&mut room, players[0], [beside[0], beside[1], beside[2] + 3.2]);
    assert!(!room.take_lodestone(players[0]), "a storey up");
    stand_at(&mut room, players[0], beside);
    assert!(room.take_lodestone(players[0]), "in the open, beside it");
}

/// The player wears `art`, every ability earned, its Anima full.
fn armed(room: &mut Room, player: PlayerId, art: u8) {
    let found = room.players.get_mut(&player).expect("in");
    let arts = &mut found.character.arts;
    let earned = arts.earned.get_or_insert_with(Vec::new);
    earned.resize(earned.len().max(usize::from(art)), 0);
    earned[usize::from(art) - 1] = gear::arts::ALL_EARNED;
    arts.worn = art;
    found.casting.anima = 1.0;
}

/// Asks for a cast and runs the room to its release.
fn cast(room: &mut Room, player: PlayerId, spell: u8) {
    room.ask_cast(player, Some(crate::Cast { spell, aim: None }));
    ticks(room, 19);
}

fn out(room: &Room, player: PlayerId, spell: u8) -> bool {
    room.spells_seen().any(|seen| seen.caster == player && seen.kind == spell)
}

#[test]
fn taking_up_the_stone_lets_tempest_or_the_lashes_go_never_the_sunwell_and_neither_is_released_to_its_bearer() {
    // One run (opening one is the cost): each player in turn takes up the stone with their Anima out, and sets it down.
    let (mut room, players) = run(Tier::Normal, 3);
    let mut breach_box = room.breach.take().expect("run");
    room.set_on_plinth(&mut breach_box, "choir", false);
    room.breach = Some(breach_box);
    let plinth = at(&room, "choir", "plinth");
    let held = [(1, 1, Some(combat::Status::Tempest)), (3, 7, Some(combat::Status::Lashes)), (2, 4, None)];
    for (player, (art, spell, status)) in players.into_iter().zip(held) {
        stand_at(&mut room, player, plinth);
        armed(&mut room, player, art);
        cast(&mut room, player, spell);
        assert!(out(&room, player, spell), "spell {spell} out");
        assert!(room.take_lodestone(player));
        room.tick();
        let Some(status) = status else {
            assert!(out(&room, player, spell), "the Sunwell leaves the hands free");
            continue;
        };
        assert!(!out(&room, player, spell), "spell {spell} let go as the stone is taken up");
        assert!(!room.players[&player].fighter.statuses.has(status), "{status:?} with it");
        // Hold True rises at once (the first time: then it rests, as the stone's own rest).
        if spell == 1 {
            guard(&mut room, player);
            room.tick();
            assert!(breach(&room).lodestone.held_from.is_some(), "Hold True rises at once");
            room.players.get_mut(&player).expect("in").fighter.action = combat::Action::Idle;
        }
        // A cast asked for before the stone was taken up is let go at its release, costing nothing.
        assert!(room.drop_lodestone(player));
        room.players.get_mut(&player).expect("in").casting.anima = 1.0;
        room.ask_cast(player, Some(crate::Cast { spell, aim: None }));
        assert!(room.take_lodestone(player));
        ticks(&mut room, 19);
        assert!(!out(&room, player, spell), "spell {spell} not released to the bearer");
        assert_eq!(room.players[&player].casting.anima, 1.0);
        assert!(room.drop_lodestone(player));
    }
}
