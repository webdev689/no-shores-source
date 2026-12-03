//! What keeps a room fair whatever a browser sends or however its line stalls: no banked time spent as speed, no
//! dodge frozen open, a screen once behind not stood still at each late input after, no weapon swapped mid-swing, a
//! view that cannot leap, a full room, a gun judged as its shooter saw, a foe's answers that count the same at any
//! lag, and the grace a player stands again with.

use super::*;
use combat::arms::{OffHand, Ranged, Stroke, WeaponClass};
use combat::fighter::Action;
use combat::{CombatInput, Intent};
use movement::Controls;
use std::collections::BTreeMap;

const FISTS: u32 = 0;
const SWORD: u32 = 2;
const WARHAMMER: u32 = 6;
/// A bow in the hands, by combat's arms code: the Ranged loadout's.
const BOW: u32 = 1 << 8;

fn room() -> Room {
    Room::new(Vec::new(), (0.0, 0.0))
}

fn asking(sequence: u32, seen: u64, arms: u32, combat: CombatInput, forward: f64) -> Input {
    let controls = Controls { yaw: 0.0, forward, ..Controls::default() };
    Input { sequence, intent: Intent { controls, combat }, arms, seen, ..Input::default() }
}

fn stand(room: &mut Room, number: u8, x: f64, y: f64) -> FighterId {
    let id = room.next_id();
    let foe_type = ::foes::foe_type(number).expect("a type of the roster");
    let (fighter, brain) = ::foes::spawn(foe_type, ::foes::Rank::Major, x, y, core::f64::consts::PI);
    room.foes
        .insert(id, foes::Foe { fighter, brain, caller: None, level: 0, struck_by: BTreeMap::new(), shield: None });
    id
}

#[test]
fn time_spent_away_is_not_banked_and_spent_as_speed() {
    let mut room = room();
    let player = room.join().expect("a room with space");
    for _ in 0..600 {
        room.tick();
    }
    for sequence in 1..=30 {
        room.input(player, asking(sequence, room.clock(), FISTS, CombatInput::default(), 1.0)).unwrap();
    }
    let before = room.fighter(player).expect("in the room").body;
    room.tick();
    let after = room.fighter(player).expect("in the room").body;
    let moved = (after.y - before.y).abs();
    assert!(moved < 0.1 * 4.0, "three ticks of walking at most, not thirty: {moved} m");
}

#[test]
fn a_player_who_stops_sending_mid_dodge_does_not_stay_in_its_safe_stretch() {
    let mut room = room();
    let player = room.join().expect("a room with space");
    let dodge = CombatInput { dodge: true, ..CombatInput::default() };
    room.input(player, asking(1, room.clock(), FISTS, dodge, 0.0)).unwrap();
    room.tick();
    assert!(matches!(room.fighter(player).expect("in").action, Action::Dodge { .. }));
    for _ in 0..80 {
        room.tick();
    }
    let fighter = room.fighter(player).expect("in");
    assert_eq!(fighter.action, Action::Idle, "stepped standing once a view's lag behind");
    assert!(fighter.dodging().is_none());
}

/// Walking north and jumping now and then: input `sequence`'s.
fn walking(sequence: u32, seen: u64) -> Input {
    let mut input = asking(sequence, seen, FISTS, CombatInput::default(), 1.0);
    input.intent.controls.jump = sequence.is_multiple_of(40);
    input
}

#[test]
fn a_screen_that_fell_behind_once_is_not_stood_still_again_at_each_late_input_after() {
    // A second's load before the first input. The page foresees its inputs after it taken in order, one a tick, as a
    // twin room takes them.
    let mut twin = room();
    let twin_player = twin.join().expect("a room with space");
    for _ in 0..60 {
        twin.tick();
    }
    let mut foreseen = vec![twin.fighter(twin_player).expect("in").body];
    for sequence in 1..=600 {
        twin.input(twin_player, walking(sequence, twin.clock())).unwrap();
        twin.tick();
        foreseen.push(twin.fighter(twin_player).expect("in").body);
    }
    // The same load, then one a tick, every seventh a tick late and the next with it.
    let mut room = room();
    let player = room.join().expect("a room with space");
    for _ in 0..60 {
        room.tick();
    }
    let mut sequence = 0;
    for tick in 0..600 {
        let due = match tick % 7 {
            6 => 0,
            0 if tick > 0 => 2,
            _ => 1,
        };
        for _ in 0..due {
            sequence += 1;
            room.input(player, walking(sequence, room.clock())).unwrap();
        }
        room.tick();
        let found = &room.players[&player];
        let taken = found.acknowledged as usize;
        assert_eq!(found.fighter.body, foreseen[taken], "after input {taken}, as the page foresaw it");
    }
}

#[test]
fn a_weapon_changes_only_at_rest_never_in_the_middle_of_a_swing() {
    let mut room = room();
    let player = room.join().expect("a room with space");
    crate::power::hold(&mut room, player, gear::Kind::Warhammer);
    crate::power::hold(&mut room, player, gear::Kind::Bow);
    let jab = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    room.input(player, asking(1, room.clock(), WARHAMMER, jab, 0.0)).unwrap();
    room.tick();
    for sequence in 2..=10 {
        room.input(player, asking(sequence, room.clock(), BOW, CombatInput::default(), 0.0)).unwrap();
        room.tick();
    }
    let swinging = room.fighter(player).expect("in");
    assert!(matches!(swinging.action, Action::Attack(_)));
    assert_eq!(swinging.arms.melee, WeaponClass::Warhammer, "the warhammer's swing is the warhammer's to the end");
    for sequence in 11..=80 {
        room.input(player, asking(sequence, room.clock(), BOW, CombatInput::default(), 0.0)).unwrap();
        room.tick();
    }
    assert_eq!(room.fighter(player).expect("in").arms.ranged, Some(combat::Ranged::Bow));
}

#[test]
fn the_tick_a_player_says_they_saw_moves_on_a_few_at_a_time_and_a_full_room_turns_others_away() {
    let mut room = room();
    let player = room.join().expect("a room with space");
    for _ in 0..30 {
        room.tick();
    }
    let behind = room.clock() - 20;
    room.input(player, asking(1, behind, FISTS, CombatInput::default(), 0.0)).unwrap();
    room.tick();
    let first = room.players[&player].seen;
    room.input(player, asking(2, room.clock(), FISTS, CombatInput::default(), 0.0)).unwrap();
    room.tick();
    assert_eq!(room.players[&player].seen, first + players::SEEN_STEP, "it may not leap to now");
    while room.players.len() < PLAYERS_MOST {
        room.join().expect("room to spare");
    }
    assert_eq!(room.join(), None);
}

#[test]
fn a_ball_is_judged_against_the_foe_where_the_shooters_screen_showed_it() {
    let mut room = room();
    let player = room.join().expect("a room with space");
    let foe = stand(&mut room, 4, 3.0, -5.0);
    let mut shooter = *room.fighter(player).expect("in");
    shooter.arms = combat::Arms { melee: WeaponClass::Fists, ranged: Some(Ranged::Pistolet), off_hand: OffHand::Empty };
    let mut seen_then = *room.fighter(foe).expect("in");
    seen_then.body = standing(0.0, -5.0);
    let view = vec![(player, shooter), (foe, seen_then)];
    let ball = combat::shots::loose(player, Ranged::Pistolet, shooter.chest(), 0.0, 0.0, 1.0);
    room.shoot_seen(&ball, &view);
    let events = room.take_events();
    assert!(events.iter().any(|event| event.kind == EventKind::Hit && event.defender == foe), "{events:?}");
}

#[test]
fn a_foes_guard_counts_as_it_stands_now_and_its_body_where_the_striker_saw_it() {
    let mut room = room();
    let foe = stand(&mut room, 2, 5.0, -5.0);
    room.foes.get_mut(&foe).expect("stood").fighter.action = Action::Guard { elapsed: 2, window: 9 };
    let mut then = *room.fighter(foe).expect("stood");
    then.body = standing(0.0, -1.5);
    then.action = Action::Idle;
    let seen = room.as_seen(foe, &[(foe, then)]).expect("seen");
    assert_eq!((seen.body.x, seen.body.y), (0.0, -1.5));
    assert_eq!(seen.guarding(), Some(true), "its parry window, raised since, counts");
}

#[test]
fn a_player_who_stands_again_is_left_be_until_they_strike() {
    let mut room = room();
    let player = room.join().expect("a room with space");
    stand(&mut room, 2, 0.0, -1.5);
    room.players.get_mut(&player).expect("in").fighter.action = Action::Dead { elapsed: combat::tuning::RESPAWN };
    for sequence in 1..=150 {
        room.input(player, asking(sequence, room.clock(), FISTS, CombatInput::default(), 0.0)).unwrap();
        room.tick();
    }
    let struck = room.take_events().iter().any(|event| event.defender == player && event.kind == EventKind::Hit);
    assert!(!struck, "no blow in its first two and a half seconds back");
    assert!(room.players[&player].graced > room.clock());
    // A player strikes only with a weapon in hand: drawn by the click that swings it.
    crate::power::hold(&mut room, player, gear::Kind::Sword);
    let jab = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    room.input(player, asking(151, room.clock(), SWORD, jab, 0.0)).unwrap();
    room.tick();
    assert_eq!(room.players[&player].graced, 0, "striking ends it");
}

#[test]
fn an_aimed_shot_is_aimed_up_for_its_fall_and_carries_its_whole_line() {
    for ahead in [20.0, 45.0] {
        let mut room = room();
        let archer = stand(&mut room, 3, 0.0, -ahead);
        let foe = *room.fighter(archer).expect("stood");
        let order = combat::shapes::TelegraphOrder {
            shape: combat::shapes::Shape::Aimed,
            windup: 36,
            iron: false,
            feint_at: None,
            bearing: core::f64::consts::PI,
            ahead,
        };
        let aimed = combat::shapes::Telegraph::begin(&order, [0.0, -ahead, 0.0]);
        room.telegraph_lands(archer, &foe, &aimed, false);
        let (mut shot, _) = room.shots.pop().expect("an arrow leaves");
        let landed = loop {
            match combat::shots::fly(&shot, &[], &movement::Flat, &[]) {
                combat::shots::Flight::Flying(next) => shot = next,
                combat::shots::Flight::Stopped { at, .. } => break at,
            }
        };
        assert!(landed[1] >= -0.5, "at {ahead} m it carries to the end of its line: came down at {landed:?}");
    }
}

#[test]
fn an_aimed_shot_leaves_from_the_foes_own_weapon_a_ball_straight_and_quick() {
    let mut room = room();
    let pistoleer = stand(&mut room, 9, 0.0, -20.0);
    let foe = *room.fighter(pistoleer).expect("stood");
    assert_eq!(foe.arms.ranged, Some(Ranged::Pistolet));
    let order = combat::shapes::TelegraphOrder {
        shape: combat::shapes::Shape::Aimed,
        windup: 36,
        iron: false,
        feint_at: None,
        bearing: core::f64::consts::PI,
        ahead: 20.0,
    };
    room.telegraph_lands(pistoleer, &foe, &combat::shapes::Telegraph::begin(&order, [0.0, -20.0, 0.0]), false);
    let (ball, _) = room.shots.pop().expect("a ball leaves");
    let [east, south, up] = ball.velocity;
    assert_eq!(ball.ranged, Ranged::Pistolet);
    assert!(((east * east + south * south + up * up).sqrt() - 70.0 * 1.3).abs() < 1e-9 && up.abs() < 1e-12);
    assert!(
        (ball.damage - 30.0 * combat::shots::FOE_GUN * 1.4 * foe.might).abs() < 1e-9,
        "two thirds of its gun: {ball:?}"
    );
}

#[test]
fn a_dead_foe_gone_from_the_room_is_forgotten_by_every_set_that_named_it() {
    let mut room = room();
    let foe = stand(&mut room, 2, 0.0, -5.0);
    room.quiet.insert(foe);
    room.quests.spoilless.insert(foe);
    room.foes.get_mut(&foe).expect("stood").fighter.action = Action::Dead { elapsed: combat::tuning::FOE_GONE };
    room.tick();
    assert!(room.fighter(foe).is_none(), "gone");
    assert!(!room.quiet.contains(&foe) && !room.quests.spoilless.contains(&foe), "and named nowhere");
}
