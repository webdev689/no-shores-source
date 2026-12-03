//! What a Breach's run pays and weighs, and its rules kept for Hard: an encounter's first win in a week pays each kept
//! player a Vestige of its tier, the Steward two and the tier's emblem; a hidden chest pays once; the Lodestone's
//! Strike, Hold True and the Steward laid bare weigh their blows; the Two Shores are won with both Keepers fallen and
//! no one away; the Scrivener's writing unwrites the Rewritten; and Hard's fusions, ebb and Bulwarks.

use super::breach_tests::{at, breach, run, stand_at, told};
use super::fights_tests::{begin_at, put_at, won_to};
use super::gate::{MOORINGS, SPIRE_TICKS};
use super::gate_tests::gate_room;
use super::*;
use crate::EventKind;
use crate::encounters::encounters_tests::ticks;
use combat::{Blow, BlowKind, Stroke};

/// An encounter won where the company stands.
fn won(room: &mut Room, encounter: usize) {
    let mut breach_box = room.breach.take().expect("run");
    room.win_encounter(&mut breach_box, encounter);
    room.breach = Some(breach_box);
}

/// A swing from `striker`, as it lands before power.
pub(super) fn swing(striker: FighterId) -> Blow {
    Blow {
        striker,
        kind: BlowKind::Swing(Stroke::Down),
        from: [0.0, 0.0],
        damage: 10.0,
        grace: 10.0,
        guard: 0.0,
        parryable: true,
        blockable: true,
        knocks_down: false,
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    }
}

#[test]
fn an_encounters_first_win_in_a_week_pays_a_vestige_of_its_tier_and_the_steward_two_and_its_emblem() {
    let (mut room, players) = run(Tier::Hard, 2);
    assert!(room.own(players[0], "ada"));
    let vestiges = |room: &Room| {
        room.players[&players[0]].character.vestiges.values().map(|(vestige, _)| vestige.clone()).collect::<Vec<_>>()
    };
    won(&mut room, MENDING);
    let paid = vestiges(&room);
    assert_eq!(paid.len(), 1, "one Vestige");
    assert!(paid[0].hard && paid[0].source == gear::Source::Breach, "of the Breach, at Hard");
    won(&mut room, MENDING);
    assert_eq!(vestiges(&room).len(), 1, "once a week");
    assert!(room.players[&players[1]].character.vestiges.is_empty(), "nothing for one the room does not keep");
    won(&mut room, STEWARD);
    assert_eq!(vestiges(&room).len(), 3, "the Steward pays two");
    let character = &room.players[&players[0]].character;
    assert!(character.keeps_emblem("forged_in_the_vale"), "and Hard's emblem");
    assert!(!character.keeps_emblem("stewardfall"), "not Normal's");
    let progress = |id: &str| gear::triumphs::progress_of(character, id);
    assert_eq!(progress("forged-in-the-deep"), 1, "the Steward laid to rest at Hard, toward Valebreaker");
    assert_eq!(progress("no-ground-given"), 2, "the Mending and the Steward won at Hard");
    assert_eq!(progress("again-and-again"), 1);
    won(&mut room, STEWARD);
    let again = gear::triumphs::progress_of(&room.players[&players[0]].character, "again-and-again");
    assert_eq!((vestiges(&room).len(), again), (3, 2), "counted again, though not paid again");
}

#[test]
fn a_hidden_chest_opens_once_to_a_kept_player_standing_at_it() {
    let (mut room, players) = run(Tier::Normal, 1);
    assert!(room.own(players[0], "ada"));
    let chest = at(&room, "descent", "chest-descent");
    stand_at(&mut room, players[0], chest);
    room.take_events();
    room.tick();
    assert_eq!(told(&mut room, EventKind::ChestOpened), 1, "opened");
    room.tick();
    assert_eq!(told(&mut room, EventKind::ChestOpened), 0, "and only once");
}

#[test]
fn the_lodestones_strike_weighs_three_hold_true_halves_a_foes_blow_and_the_bare_steward_takes_five() {
    let (mut room, players) = won_to(Tier::Normal, 2, STEWARD);
    begin_at(&mut room, &players, "court", "chest");
    let boss = breach(&room).fights.steward.boss.expect("the Steward stands");
    room.breach.as_mut().expect("run").lodestone.stone = lodestone::Stone::Borne(players[0]);
    assert_eq!(room.modded_blow(&swing(players[0]), boss), lodestone::STRIKE_TIMES, "the bearer's Strike");
    assert_eq!(room.modded_blow(&swing(players[1]), boss), 1.0, "a plain swing");
    room.breach.as_mut().expect("run").lodestone.held_from = Some(room.clock);
    assert_eq!(room.modded_blow(&swing(boss), players[1]), lodestone::HELD_TIMES, "held true beside its bearer");
    room.breach.as_mut().expect("run").fights.steward.bare_until = room.clock + 60;
    assert_eq!(room.modded_blow(&swing(players[1]), boss), steward::BARE_BLOW, "the Steward laid bare");
}

#[test]
fn the_two_shores_are_won_with_both_keepers_fallen_and_no_one_away() {
    let (mut room, players) = won_to(Tier::Normal, 2, SHORES);
    begin_at(&mut room, &players, "hall", "plinth");
    room.breach.as_mut().expect("run").fights.shores.kept = [true, false];
    room.tick();
    assert!(matches!(breach(&room).phases[SHORES], Phase::Running(_)), "one Keeper fallen");
    room.breach.as_mut().expect("run").fights.shores.kept = [true, true];
    put_at(&mut room, players[1], "hall-is", "arrival");
    room.tick();
    assert!(matches!(breach(&room).phases[SHORES], Phase::Running(_)), "one still away");
    put_at(&mut room, players[1], "hall", "plinth");
    room.tick();
    assert_eq!(breach(&room).phases[SHORES], Phase::Won);
}

#[test]
fn the_scriveners_writing_unwrites_the_rewritten() {
    let (mut room, players) = won_to(Tier::Normal, 2, CHOIR);
    begin_at(&mut room, &players, "choir", "lectern-2");
    let mut breach_box = room.breach.take().expect("run");
    let mut fight = std::mem::take(&mut breach_box.fights.choir);
    room.wake_scrivener(&mut breach_box, &mut fight);
    fight.next_write = room.clock + 1;
    breach_box.fights.choir = fight;
    room.rewrite(&mut breach_box, players[0]);
    room.breach = Some(breach_box);
    room.take_events();
    ticks(&mut room, 2);
    assert!(room.players[&players[0]].fighter.dead(), "the Rewritten unwritten");
    assert!(!room.players[&players[1]].fighter.dead(), "the rest stand");
    assert!(told(&mut room, EventKind::Unwritten) >= 1);
}

#[test]
fn at_hard_three_fusions_close_the_vale_where_normal_takes_four() {
    for tier in Tier::ALL {
        let (mut room, players) = run(tier, 2);
        begin_at(&mut room, &players, "mending", "mender");
        room.breach.as_mut().expect("run").fights.mending.fused = [2, 1, 0];
        room.tick();
        let closed = players.iter().all(|player| room.players[player].fighter.dead());
        assert_eq!(closed, tier == Tier::Hard, "{tier:?}");
    }
}

#[test]
fn at_hard_the_spire_ebbs_at_half_the_pace_and_two_bulwarks_come_where_normal_sends_one() {
    for (tier, every, bulwarks) in [(Tier::Normal, 4, 1), (Tier::Hard, 2, 2)] {
        let (mut room, players) = gate_room(3);
        for &player in &players {
            room.breach_company(player, "run-a", tier);
        }
        for (player, mooring) in players.iter().zip(MOORINGS) {
            let socket = room.breach_gate.as_ref().and_then(|gate| gate.socket(mooring)).expect("its mooring");
            stand_at(&mut room, *player, socket);
        }
        room.tick();
        assert_eq!(room.breach_gate.as_ref().expect("gate").claimers.len(), bulwarks, "{tier:?}'s Bulwarks");
        room.breach_gate.as_mut().expect("gate").fill = SPIRE_TICKS / 2;
        let arrival = room.breach_gate.as_ref().and_then(|gate| gate.socket("arrival")).expect("its arrival");
        stand_at(&mut room, players[0], arrival);
        ticks(&mut room, 400);
        let lost = SPIRE_TICKS / 2 - room.breach_gate.as_ref().expect("gate").fill;
        assert!(lost.abs_diff(400 / every) <= 1, "{tier:?} ebbs a tick every {every}: lost {lost}");
    }
}

#[test]
fn a_hidden_chest_tells_itself_once_to_a_character_whose_week_is_past_the_rooms() {
    let (mut room, players) = run(Tier::Normal, 1);
    assert!(room.own(players[0], "ada"));
    let week = gear::clock::week_of(room.minute);
    room.players.get_mut(&players[0]).expect("in").character.activity.this_week.week = week + 1;
    let chest = at(&room, "descent", "chest-descent");
    stand_at(&mut room, players[0], chest);
    room.take_events();
    room.tick();
    room.tick();
    assert_eq!(told(&mut room, EventKind::ChestOpened), 1, "its lore found once, and then no more");
}

#[test]
fn a_foe_of_the_waking_felled_at_the_gate_counts_as_felled_in_the_drowned_vale_and_one_of_the_patrol_does_not() {
    let (mut room, players) = gate_room(1);
    let player = players[0];
    assert!(room.breach_company(player, "run-a", Tier::Normal), "a launched company");
    let mooring = room.breach_gate.as_ref().and_then(|gate| gate.socket(MOORINGS[0])).expect("a mooring");
    stand_at(&mut room, player, mooring);
    let mut waking = None;
    for _ in 0..10 * 60 {
        room.tick();
        waking =
            room.breach_gate.as_ref().and_then(|gate| gate.foes.iter().copied().find(|id| room.foes.contains_key(id)));
        if waking.is_some() {
            break;
        }
    }
    let waking = waking.expect("the Waking stood a foe");
    let patrol = crate::arts::arts_tests::stand_foe(&mut room, 30.0, 30.0, 1.0);
    let host = |room: &Room| gear::triumphs::progress_of(&room.players[&player].character, "the-drowned-host");
    for foe in [patrol, waking] {
        let clock = room.clock;
        room.foes.get_mut(&foe).expect("standing").struck_by.insert(player, (clock, gear::Slot::Melee));
        room.pay_kill(foe);
        assert_eq!(host(&room), u32::from(foe == waking), "foe {foe}");
    }
}

#[test]
fn a_hidden_chest_never_opens_through_a_post_between() {
    let (mut room, players) = run(Tier::Normal, 1);
    assert!(room.own(players[0], "ada"));
    let chest = at(&room, "descent", "chest-descent");
    let beside = [chest[0] + 1.2, chest[1], chest[2]];
    stand_at(&mut room, players[0], beside);
    let kept = crate::drops::drops_tests::post_between(&mut room, [beside[0], beside[1]], [chest[0], chest[1]]);
    room.take_events();
    room.tick();
    assert_eq!(told(&mut room, EventKind::ChestOpened), 0, "a post between");
    room.blocks = kept;
    stand_at(&mut room, players[0], beside);
    room.tick();
    assert_eq!(told(&mut room, EventKind::ChestOpened), 1, "in the open, beside it");
}

#[test]
fn the_steward_at_hard_alone_gives_errata_now_and_then_once_kept_never_again() {
    let errata = |room: &Room, player: PlayerId| {
        let items = room.players[&player].character.items.values();
        items.filter(|(item, _)| item.named.as_deref() == Some("errata")).count()
    };
    for (tier, kept) in [(Tier::Hard, 1), (Tier::Normal, 0)] {
        let (mut room, players) = run(tier, 1);
        assert!(room.own(players[0], "ada"));
        for _ in 0..80 {
            room.minute += gear::clock::WEEK_MINUTES;
            won(&mut room, MENDING);
            assert_eq!(errata(&room, players[0]), 0, "the Mending never gives it");
            won(&mut room, STEWARD);
            if errata(&room, players[0]) == kept {
                break;
            }
        }
        for _ in 0..20 {
            room.minute += gear::clock::WEEK_MINUTES;
            won(&mut room, STEWARD);
        }
        assert_eq!(errata(&room, players[0]), kept, "{tier:?}: once at Hard, never at Normal");
    }
}

#[test]
fn the_lodestones_bearer_strikes_with_bare_hands_where_another_player_throws_no_blow() {
    let (mut room, players) = won_to(Tier::Normal, 2, STEWARD);
    begin_at(&mut room, &players, "court", "chest");
    room.breach.as_mut().expect("run").lodestone.stone = lodestone::Stone::Borne(players[0]);
    let chop = combat::CombatInput { attack: Some(Stroke::Down), ..combat::CombatInput::default() };
    let mut swung = [false; 2];
    for _ in 0..6 {
        for (nth, player) in players.iter().enumerate() {
            let sequence = room.players[player].received + 1;
            let intent = combat::Intent { combat: chop, ..combat::Intent::default() };
            room.input(
                *player,
                crate::Input { sequence, intent, arms: 0, seen: room.clock(), ..crate::Input::default() },
            )
            .expect("taken");
            room.tick();
            swung[nth] |= matches!(room.fighter(*player).expect("in").action, combat::fighter::Action::Attack(_));
        }
    }
    assert_eq!(swung, [true, false], "the bearer's swing is the relic's Strike; bare hands make no other");
}
