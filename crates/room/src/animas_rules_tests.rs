//! The Animas' rules where a caster could slip them: each ends with a caster the section kills as with one fallen in a
//! fight; no charge is given while one is out, the story's and the Test Ground's grants included; the Test Ground
//! grants neither Tempest's nor the Lashes' status alone; no mount under Tempest or the Lashes; a recast keeps the
//! orbs' beat; a weapon's swing in hand ends as Tempest takes hold, its blow never landing. And their numbers pinned:
//! the orbs' beat, waiting while the caster is Charged or staggered, flight, turn, seeking and reach, the crosshair's
//! mark taken only ahead and within reach, the crack's hand, its cone, a crack landing as one after the lashes end, and
//! a guard never stopping it.

use crate::arts::arts_tests::{cast, room_with_player, stand_foe, wearing};
use crate::asks::{Asked, Grant};
use crate::power::PLAYER_HARM;
use crate::{CRACK, FighterId, Input, ORB, PlayerId, Room, SpellSeen, Standing};
use combat::anima::LASH_TICKS;
use combat::arms::Stroke;
use combat::fighter::{Action, Cause, Fighter};
use combat::{CombatInput, Intent, Status};
use gear::arts::arts;
use movement::Controls;
use reach::Section;

const TEMPEST: u8 = 1;
const SUNWELL: u8 = 4;
const LASHES: u8 = 7;

fn seen(room: &Room, kind: u8) -> Vec<SpellSeen> {
    room.spells_seen().filter(|spell| spell.kind == kind).collect()
}

fn health(room: &Room, id: FighterId) -> f64 {
    room.fighter(id).expect("in the room").health
}

fn left(room: &Room, id: FighterId, status: Status) -> u32 {
    room.fighter(id).expect("in the room").statuses.left(status)
}

/// One input from the player, looking along `yaw` with `combat`, and a tick.
fn send(room: &mut Room, player: PlayerId, controls: Controls, combat: CombatInput) {
    let sequence = room.player(player).expect("in").received + 1;
    let input = Input { sequence, intent: Intent { controls, combat }, seen: room.clock(), ..Input::default() };
    room.input(player, input).expect("taken");
    room.tick();
}

/// Inputs looking north with the look's pitch and the crosshair's mark, `ticks` of them.
fn looking(room: &mut Room, player: PlayerId, pitch: f64, mark: Option<[f64; 3]>, ticks: u32) {
    for _ in 0..ticks {
        send(room, player, Controls::default(), CombatInput { pitch, mark, ..CombatInput::default() });
    }
}

/// The player aiming along `aim` (radians clockwise from north), with no mark.
fn aiming(room: &mut Room, player: PlayerId, aim: f64) {
    let mut fighter = *room.fighter(player).expect("in");
    fighter.aim = aim;
    room.set_fighter(player, fighter);
    room.players.get_mut(&player).expect("in").casting.aimed = crate::Aimed::default();
}

/// Ticks the room, answering each tick's new orbs: their numbers and the tick each left.
fn orbs_over(room: &mut Room, ticks: u32, loosed: &mut Vec<(u32, u64)>) {
    for _ in 0..ticks {
        for orb in seen(room, ORB) {
            if loosed.iter().all(|(id, _)| *id != orb.id) {
                loosed.push((orb.id, room.clock()));
            }
        }
        room.tick();
    }
}

/// The first orb in the room, followed tick by tick until it is spent: where it was each tick.
fn flight(room: &mut Room) -> Vec<[f64; 3]> {
    let first = seen(room, ORB).first().map(|orb| orb.id).expect("an orb");
    let mut path = Vec::new();
    while let Some(orb) = seen(room, ORB).into_iter().find(|orb| orb.id == first) {
        path.push(orb.at);
        room.tick();
    }
    path
}

/// A section 100 m square round the origin, which a body 60 m past its edge dies to at once.
fn ringed(room: &mut Room) {
    let ring = vec![[-50.0, -50.0], [50.0, -50.0], [50.0, 50.0], [-50.0, 50.0]];
    room.section = Some(Section { ring, spawns: vec![[0.0, 0.0]], falls_kill: false, fall_zones: Vec::new() });
}

#[test]
fn each_anima_ends_with_a_caster_the_section_kills_and_tempests_orbs_stop() {
    for (art, spell, status) in
        [(1, TEMPEST, Some(Status::Tempest)), (2, SUNWELL, None), (3, LASHES, Some(Status::Lashes))]
    {
        let (mut room, player) = room_with_player();
        ringed(&mut room);
        wearing(&mut room, player, art, &[]);
        aiming(&mut room, player, 0.0);
        cast(&mut room, player, spell, None, 0);
        assert_eq!(seen(&room, spell).len(), 1, "spell {spell} out");
        let mut strayed = *room.fighter(player).expect("in");
        strayed.body.y = -120.0;
        room.set_fighter(player, strayed);
        room.tick();
        assert!(matches!(room.player(player).expect("in").standing, Standing::Dead { .. }), "the section kills them");
        assert!(!room.fighter(player).expect("in").dead(), "while their fighter stands, as a stray's does");
        room.tick();
        assert!(seen(&room, spell).is_empty(), "spell {spell} goes with its caster's fall");
        if let Some(status) = status {
            assert_eq!(left(&room, player, status), 0, "{status:?} let go");
        }
        let before: Vec<u32> = seen(&room, ORB).iter().map(|orb| orb.id).collect();
        for _ in 0..60 {
            room.tick();
        }
        assert!(seen(&room, ORB).iter().all(|orb| before.contains(&orb.id)), "no orb leaves a fallen caster");
    }
}

#[test]
fn the_sunwell_ends_with_its_casters_fall_in_a_fight() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 2, &[]);
    cast(&mut room, player, SUNWELL, None, 0);
    let mut fallen = *room.fighter(player).expect("in");
    fallen.action = Action::Dead { elapsed: 0 };
    room.set_fighter(player, fallen);
    room.tick();
    assert!(seen(&room, SUNWELL).is_empty());
}

#[test]
fn tempest_looses_an_orb_exactly_every_thirty_ticks_and_every_twenty_four_with_pursuit() {
    for (fragments, every) in [(&[][..], 30), (&[0][..], 24)] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 1, fragments);
        aiming(&mut room, player, 0.0);
        cast(&mut room, player, TEMPEST, None, 0);
        let mut loosed = Vec::new();
        orbs_over(&mut room, every * 5 + 1, &mut loosed);
        let gaps: Vec<u64> = loosed.windows(2).map(|pair| pair[1].1 - pair[0].1).collect();
        assert_eq!(gaps, vec![u64::from(every); 5], "an orb every {every} ticks");
    }
}

#[test]
fn a_recast_tempest_keeps_the_beat_of_the_one_it_replaces() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0);
    cast(&mut room, player, TEMPEST, None, 0);
    let mut loosed = Vec::new();
    orbs_over(&mut room, 40, &mut loosed);
    // An Art held unbounded (a horde's) is full again at once: the recast releases 18 ticks on, mid-beat.
    room.players.get_mut(&player).expect("in").casting.anima = 1.0;
    room.ask_cast(player, Some(crate::arts::Cast { spell: TEMPEST, aim: None }));
    orbs_over(&mut room, 120, &mut loosed);
    let gaps: Vec<u64> = loosed.windows(2).map(|pair| pair[1].1 - pair[0].1).collect();
    assert!(gaps.iter().all(|gap| *gap == 30), "never sooner than a beat, nor later, across the recast: {gaps:?}");
}

#[test]
fn tempests_orbs_wait_while_its_caster_is_charged_and_go_on_at_the_next_beat() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0);
    cast(&mut room, player, TEMPEST, None, 0);
    let mut loosed = Vec::new();
    orbs_over(&mut room, 5, &mut loosed);
    room.give(player, Status::Charge, Some(70), None);
    orbs_over(&mut room, 70, &mut loosed);
    assert_eq!(loosed.len(), 1, "none while Charged");
    orbs_over(&mut room, 30, &mut loosed);
    let ticks: Vec<u64> = loosed.iter().map(|(_, tick)| tick - loosed[0].1).collect();
    assert_eq!(ticks, vec![0, 90], "the beats it was held through pass unused: {ticks:?}");
}

#[test]
fn tempests_orbs_wait_while_its_caster_is_staggered_and_go_on_at_the_next_beat() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0);
    cast(&mut room, player, TEMPEST, None, 0);
    let mut loosed = Vec::new();
    orbs_over(&mut room, 5, &mut loosed);
    let mut reeling = *room.fighter(player).expect("in");
    reeling.action = Action::Staggered { left: 70, cause: Cause::Parried };
    room.set_fighter(player, reeling);
    orbs_over(&mut room, 70, &mut loosed);
    assert_eq!(loosed.len(), 1, "none while staggered");
    orbs_over(&mut room, 30, &mut loosed);
    let ticks: Vec<u64> = loosed.iter().map(|(_, tick)| tick - loosed[0].1).collect();
    assert_eq!(ticks, vec![0, 90], "the beats it was held through pass unused: {ticks:?}");
}

#[test]
fn an_orb_flies_eighteen_metres_a_second_and_turns_after_the_aim_six_radians_a_second() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0);
    cast(&mut room, player, TEMPEST, None, 0);
    let first = seen(&room, ORB).first().map(|orb| orb.id).expect("an orb");
    let mut path = vec![seen(&room, ORB)[0].at];
    for tick in 0..20 {
        if tick == 5 {
            aiming(&mut room, player, core::f64::consts::FRAC_PI_2);
        }
        room.tick();
        path.extend(seen(&room, ORB).iter().filter(|orb| orb.id == first).map(|orb| orb.at));
    }
    let steps: Vec<[f64; 3]> =
        path.windows(2).map(|pair| [0, 1, 2].map(|axis| pair[1][axis] - pair[0][axis])).collect();
    for step in &steps {
        assert!((libm::hypot(libm::hypot(step[0], step[1]), step[2]) - 18.0 / 60.0).abs() < 1e-9, "18 m/s: {step:?}");
    }
    let headings: Vec<f64> = steps.iter().map(|step| libm::atan2(step[0], -step[1])).collect();
    let turns: Vec<f64> = headings.windows(2).map(|pair| (pair[1] - pair[0]).abs()).collect();
    assert!(turns.iter().all(|turn| *turn <= 0.1 + 1e-9), "at most 6 rad/s: {turns:?}");
    assert!(turns.iter().any(|turn| (turn - 0.1).abs() < 1e-9), "turning as fast as it may: {turns:?}");
}

#[test]
fn an_orb_seeks_along_its_casters_aim_from_their_hand_not_along_a_line_through_itself() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0);
    cast(&mut room, player, TEMPEST, None, 0);
    let first = seen(&room, ORB).first().map(|orb| orb.id).expect("an orb");
    for _ in 0..20 {
        room.tick();
    }
    // The orb 6 m north; a foe 6 m east of it, 8 m off the caster's line once they turn east.
    let foe = stand_foe(&mut room, 6.0, -6.6, 1000.0);
    aiming(&mut room, player, core::f64::consts::FRAC_PI_2);
    room.tick();
    let orb = seen(&room, ORB).into_iter().find(|orb| orb.id == first).expect("still flying");
    assert_eq!(orb.seeks, None, "the foe is far off the caster's aim line: {orb:?}");
    assert_ne!(orb.seeks, Some(foe));
}

#[test]
fn an_orb_seeks_the_foe_nearest_the_aim_line_within_four_metres_of_it_and_thirty_of_its_caster() {
    let near_line = |room: &mut Room, off: f64, out: f64| stand_foe(room, 0.28 + off, -0.55 - out, 1000.0);
    // Two foes near the line: the nearer the line is sought, though farther off.
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0);
    let (nearer_line, nearer_caster) = (near_line(&mut room, 0.5, 20.0), near_line(&mut room, 2.5, 10.0));
    cast(&mut room, player, TEMPEST, None, 0);
    assert_eq!(seen(&room, ORB).first().and_then(|orb| orb.seeks), Some(nearer_line));
    assert_ne!(Some(nearer_caster), Some(nearer_line));
    // The line is the hand's, 2.55 m up; a chest stands 1.1 m up, so 1.45 m under it.
    let drop = 1.2 + 1.35 - combat::tuning::CHEST;
    for (off, sought) in [(libm::sqrt(3.9 * 3.9 - drop * drop), true), (libm::sqrt(4.1 * 4.1 - drop * drop), false)] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 1, &[]);
        aiming(&mut room, player, 0.0);
        let foe = near_line(&mut room, off, 15.0);
        cast(&mut room, player, TEMPEST, None, 0);
        assert_eq!(seen(&room, ORB).first().and_then(|orb| orb.seeks) == Some(foe), sought, "{off} m aside");
    }
    for (out, sought) in [(29.0, true), (31.0, false)] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 1, &[]);
        aiming(&mut room, player, 0.0);
        let foe = near_line(&mut room, 0.0, out);
        cast(&mut room, player, TEMPEST, None, 0);
        assert_eq!(seen(&room, ORB).first().and_then(|orb| orb.seeks) == Some(foe), sought, "{out} m out");
    }
}

#[test]
fn an_orb_flies_thirty_metres_at_most_and_never_strikes_a_foe_past_them() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0);
    let far = stand_foe(&mut room, 0.28, -36.0, 1000.0);
    cast(&mut room, player, TEMPEST, None, 0);
    let path = flight(&mut room);
    let from = path[0];
    let most = path.iter().map(|at| crate::spells::distance(from, *at)).fold(0.0, f64::max);
    assert!(most <= 30.0 + 1e-6, "flew {most} m");
    for _ in 0..200 {
        room.tick();
    }
    assert_eq!(health(&room, far), 1000.0, "36 m off, none reaches it");
}

#[test]
fn a_mark_behind_the_look_or_past_the_reach_and_a_pitch_past_straight_up_are_not_taken() {
    // A mark behind: the orb makes for the point 30 m along the look, north.
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    looking(&mut room, player, 0.0, Some([0.0, 10.0, 1.0]), 2);
    cast(&mut room, player, TEMPEST, None, 0);
    looking(&mut room, player, 0.0, Some([0.0, 10.0, 1.0]), 1);
    let path = flight(&mut room);
    assert!(path.windows(2).all(|pair| pair[1][1] < pair[0][1]), "north, never back to the mark behind");
    // A pitch the look cannot have, taken as straight up.
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    looking(&mut room, player, 3.0, None, 2);
    cast(&mut room, player, TEMPEST, None, 0);
    looking(&mut room, player, 3.0, None, 1);
    let path = flight(&mut room);
    assert!(path.windows(2).all(|pair| pair[1][1] <= pair[0][1] + 1e-9), "never backward: {:?}", path.last());
    // A mark 50 m out: the orb makes for the point 30 m along the look and is spent there.
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    let mark = Some([0.28, -50.0, 2.55]);
    looking(&mut room, player, 0.0, mark, 2);
    cast(&mut room, player, TEMPEST, None, 0);
    looking(&mut room, player, 0.0, mark, 1);
    let path = flight(&mut room);
    let flown = crate::spells::distance(path[0], path[path.len() - 1]);
    assert!(flown < 29.5, "spent at the 30 m point from the hand, not flown on: {flown}");
}

#[test]
fn a_crack_leaves_the_fist_where_the_forge_and_the_page_hold_it_at_the_blow() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[]);
    cast(&mut room, player, LASHES, None, 0);
    let swing = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    let mut hands: Vec<(u32, [f64; 3])> = Vec::new();
    for _ in 0..2 * LASH_TICKS.1 {
        send(&mut room, player, Controls::default(), swing);
        for crack in seen(&room, CRACK) {
            if hands.iter().all(|(id, _)| *id != crack.id) {
                hands.push((crack.id, crack.at));
            }
        }
    }
    let feet = room.fighter(player).expect("in").body;
    let expected = [[0.24, -0.62, 1.38], [-0.24, -0.62, 1.38]];
    assert_eq!(hands.len(), 2, "{hands:?}");
    for ((_, hand), [right, ahead, up]) in hands.iter().zip(expected) {
        let wanted = [feet.x + right, feet.y + ahead, feet.z + up];
        assert!(crate::spells::distance(*hand, wanted) < 1e-6, "{hand:?} at {wanted:?}");
    }
}

#[test]
fn a_crack_strikes_within_fifty_five_degrees_of_the_aim_and_through_a_guard() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[]);
    let at = |degrees: f64| {
        let radians = degrees.to_radians();
        (4.0 * libm::sin(radians), -4.0 * libm::cos(radians))
    };
    let (x, y) = at(50.0);
    let inside = stand_foe(&mut room, x, y, 1000.0);
    let (x, y) = at(-60.0);
    let outside = stand_foe(&mut room, x, y, 1000.0);
    let guarding = stand_foe(&mut room, 0.0, -3.0, 1000.0);
    let mut guard = *room.fighter(guarding).expect("in");
    (guard.action, guard.aim) = (Action::Guard { elapsed: 30, window: 0 }, core::f64::consts::PI);
    room.foes.get_mut(&guarding).expect("in").fighter = guard;
    cast(&mut room, player, LASHES, None, 0);
    let swing = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    for _ in 0..LASH_TICKS.0 + 2 {
        send(&mut room, player, Controls::default(), swing);
    }
    let blow = arts().art(3).expect("Shadow").anima.damage * PLAYER_HARM;
    assert!((1000.0 - health(&room, inside) - blow).abs() < 1e-6, "50 degrees off, struck");
    assert_eq!(health(&room, outside), 1000.0, "60 degrees off, not");
    assert!((1000.0 - health(&room, guarding) - blow).abs() < 1e-6, "a guard stops none of it");
    assert!(left(&room, guarding, Status::Expose) > 0);
}

#[test]
fn a_crack_is_shown_landing_on_the_struck_foe_nearest_the_aim_not_the_first_stood() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[]);
    let at = |degrees: f64| {
        let radians = degrees.to_radians();
        (4.0 * libm::sin(radians), -4.0 * libm::cos(radians))
    };
    let (x, y) = at(40.0);
    let wide = stand_foe(&mut room, x, y, 1000.0);
    let (x, y) = at(5.0);
    let near = stand_foe(&mut room, x, y, 1000.0);
    cast(&mut room, player, LASHES, None, 0);
    let swing = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    for _ in 0..LASH_TICKS.0 + 2 {
        send(&mut room, player, Controls::default(), swing);
    }
    assert!(health(&room, wide) < 1000.0 && health(&room, near) < 1000.0, "both struck");
    let crack = room.spells.list.iter().find(|spell| spell.kind == CRACK).expect("shown");
    assert_eq!(crack.seeks, Some(near), "shown on the foe nearest the aim, as the page predicts");
}

#[test]
fn the_lashes_stay_out_past_their_time_until_a_crack_begun_under_them_has_landed() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[]);
    stand_foe(&mut room, 0.0, -3.0, 1000.0);
    cast(&mut room, player, LASHES, None, 0);
    // The lashes three ticks from their end as the crack begins: its blow lands six ticks after their time.
    let lashes = room.spells.list.iter_mut().find(|spell| spell.kind == LASHES).expect("out");
    lashes.life = lashes.age + 3;
    let swing = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    let mut out = Vec::new();
    for _ in 0..LASH_TICKS.0 + 3 {
        send(&mut room, player, Controls::default(), swing);
        out.push(!seen(&room, LASHES).is_empty());
    }
    let landed = usize::try_from(LASH_TICKS.0).expect("small");
    assert!(out[..landed].iter().all(|shown| *shown), "shown until the blow lands: {out:?}");
    assert!(!out[landed + 1], "and gone after it: {out:?}");
}

#[test]
fn a_crack_begun_under_the_lashes_lands_as_one_after_they_end() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[]);
    let foe = stand_foe(&mut room, 0.0, -3.0, 1000.0);
    cast(&mut room, player, LASHES, None, 0);
    // The lashes three ticks from their end as the crack begins: its blow lands six ticks after they go.
    let lashes = room.spells.list.iter_mut().find(|spell| spell.kind == LASHES).expect("out");
    lashes.life = lashes.age + 3;
    let swing = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    for _ in 0..LASH_TICKS.0 + 2 {
        send(&mut room, player, Controls::default(), swing);
    }
    assert!(seen(&room, LASHES).is_empty() && left(&room, player, Status::Lashes) == 0, "the lashes gone");
    let blow = arts().art(3).expect("Shadow").anima.damage * PLAYER_HARM;
    assert!((1000.0 - health(&room, foe) - blow).abs() < 1e-6, "struck as a crack: {}", health(&room, foe));
    assert!(left(&room, foe, Status::Expose) > 0, "and Exposed");
}

#[test]
fn a_crack_strikes_with_the_lashes_out_never_a_shown_cracks_copy_of_an_older_cast() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[0]);
    let mut hurt = *room.fighter(player).expect("in");
    hurt.health = 40.0;
    room.set_fighter(player, hurt);
    let foe = stand_foe(&mut room, 0.0, -3.0, 1000.0);
    cast(&mut room, player, LASHES, None, 0);
    // A crack of an older cast without Hunger, still shown, ahead of the lashes out.
    let lashes = room.spells.list.iter().find(|spell| spell.kind == LASHES).cloned().expect("out");
    let old = crate::spells::Spell { kind: CRACK, core: [None; gear::arts::CORE_SLOTS], ..lashes };
    room.spells.list.insert(0, old);
    let swing = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    for _ in 0..LASH_TICKS.0 + 2 {
        send(&mut room, player, Controls::default(), swing);
    }
    let took = 1000.0 - health(&room, foe);
    assert!((health(&room, player) - 40.0 - took).abs() < 1e-6, "Hunger heals all of it: took {took}");
}

#[test]
fn no_charge_is_given_while_an_anima_is_out_by_the_story_or_the_test_grounds_grant() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0);
    cast(&mut room, player, TEMPEST, None, 0);
    room.answer(player, Asked::Grant(Grant::ArtsReady));
    let casting = room.player(player).expect("in").casting;
    assert_eq!((casting.anima, casting.tenets), (0.0, [1.0, 1.0]), "the Tenets ready, the Anima not");
    room.story = true;
    assert!(room.story_storm(player));
    assert_eq!(room.player(player).expect("in").casting.anima, 0.0, "the wisp's Storm gives none while it is out");
    while !seen(&room, TEMPEST).is_empty() {
        room.tick();
    }
    room.tick();
    assert_eq!(room.player(player).expect("in").casting.anima, 1.0, "but full once it has ended");
}

#[test]
fn the_test_ground_grants_neither_tempests_nor_the_lashes_status_alone() {
    let (mut room, player) = room_with_player();
    let foe = stand_foe(&mut room, 0.0, -10.0, 1000.0);
    for status in [Status::Tempest, Status::Lashes] {
        for on_foes in [false, true] {
            room.answer(player, Asked::Grant(Grant::Status { status, on_foes, ticks: None }));
        }
        assert_eq!([left(&room, player, status), left(&room, foe, status)], [0, 0], "{status:?}");
    }
    room.answer(player, Asked::Grant(Grant::Status { status: Status::Haste, on_foes: false, ticks: None }));
    assert!(left(&room, player, Status::Haste) > 0, "another status still granted");
}

#[test]
fn no_mount_under_tempest_or_the_lashes_and_neither_released_for_a_rider() {
    for (art, spell) in [(1, TEMPEST), (3, LASHES)] {
        let (mut room, player) = room_with_player();
        room.none_kept(player);
        crate::gear_tests::horsed(&mut room, player);
        wearing(&mut room, player, art, &[]);
        cast(&mut room, player, spell, None, 0);
        crate::horses_tests::beside(&mut room, player);
        send(&mut room, player, Controls { mounted: true, ..Controls::default() }, CombatInput::default());
        assert!(!room.player(player).expect("in").mounted, "spell {spell}: no mounting while it is out");
        let (room, player) = asked_afoot_then_mounted(art, spell);
        assert!(seen(&room, spell).is_empty(), "spell {spell} not released for a rider");
        assert_eq!(room.player(player).expect("in").casting.anima, 1.0, "and it costs nothing");
    }
}

/// A cast asked on foot through the input path, a horse mounted within its release: the room after its release.
fn asked_afoot_then_mounted(art: u8, spell: u8) -> (Room, PlayerId) {
    let (mut room, player) = room_with_player();
    room.none_kept(player);
    crate::gear_tests::horsed(&mut room, player);
    wearing(&mut room, player, art, &[]);
    crate::horses_tests::beside(&mut room, player);
    let sequence = room.player(player).expect("in").received + 1;
    let cast = Some(crate::arts::Cast { spell, aim: None });
    room.input(player, Input { sequence, cast, seen: room.clock(), ..Input::default() }).expect("taken");
    room.tick();
    assert!(room.player(player).expect("in").casting.releasing.is_some(), "spell {spell} asked on foot");
    send(&mut room, player, Controls { mounted: true, ..Controls::default() }, CombatInput::default());
    assert!(room.player(player).expect("in").mounted, "on horseback within the release");
    for _ in 0..18 {
        send(&mut room, player, Controls { mounted: true, ..Controls::default() }, CombatInput::default());
    }
    (room, player)
}

#[test]
fn the_sunwell_asked_on_foot_is_cast_from_horseback_as_before() {
    let (room, player) = asked_afoot_then_mounted(2, SUNWELL);
    assert_eq!(seen(&room, SUNWELL).len(), 1);
    assert!(room.player(player).expect("in").casting.anima < 0.01, "and spent");
}

#[test]
fn a_weapons_swing_begun_before_the_lashes_take_hold_lands_as_a_crack() {
    for cast in [false, true] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 3, &[]);
        aiming(&mut room, player, 0.0);
        let foe = stand_brute(&mut room, 0.0, -1.5, 1000.0);
        if cast {
            room.ask_cast(player, Some(crate::arts::Cast { spell: LASHES, aim: None }));
        }
        for _ in 0..12 {
            room.tick();
        }
        // A sword in hand, as the page sends it, swung once before the lashes take hold.
        let mut swing = Some(Stroke::Down);
        for tick in 0..48 {
            let sequence = room.player(player).expect("in").received + 1;
            let combat = CombatInput { attack: swing.take(), ..CombatInput::default() };
            let intent = Intent { controls: Controls::default(), combat };
            room.input(player, Input { sequence, intent, arms: 2, seen: room.clock(), ..Input::default() })
                .expect("in");
            room.tick();
            if tick == 0 {
                let action = room.fighter(player).expect("in").action;
                assert!(matches!(action, Action::Attack(_)), "the sword swung: {action:?}");
                assert_eq!(left(&room, player, Status::Lashes), 0, "the lashes not yet out");
            }
            if cast && tick == 7 {
                assert!(left(&room, player, Status::Lashes) > 0, "the lashes out before its blow");
                assert!((1000.0 - health(&room, foe)).abs() < 1e-9, "its blow not yet landed");
            }
        }
        let took = 1000.0 - health(&room, foe);
        let crack = arts().art(3).expect("Shadow").anima.damage * PLAYER_HARM;
        if cast {
            assert!((took - crack).abs() < 1e-6, "the sword's blow lands as one crack and nothing else: took {took}");
            assert!(left(&room, foe, Status::Expose) > 0);
        } else {
            assert!(took > 0.0 && (took - crack).abs() > 1e-6, "on foot the sword lands as a sword: took {took}");
        }
    }
}

/// A brute of `health` at (x, y): it never guards, parries or dodges.
fn stand_brute(room: &mut Room, x: f64, y: f64, health: f64) -> FighterId {
    let foe = stand_foe(room, x, y, health);
    let brute = ::foes::foe_type(4).expect("a brute");
    let (fighter, brain) = ::foes::spawn(brute, ::foes::Rank::Major, x, y, 0.0);
    let held = room.foes.get_mut(&foe).expect("stood");
    (held.fighter, held.brain) = (Fighter { health, health_max: health, ..fighter }, brain);
    foe
}

#[test]
fn a_weapons_swing_begun_before_tempest_takes_hold_ends_there_its_blow_never_landing() {
    for cast in [false, true] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 1, &[]);
        aiming(&mut room, player, 0.0);
        let foe = stand_brute(&mut room, 0.0, -1.5, 1000.0);
        if cast {
            room.ask_cast(player, Some(crate::arts::Cast { spell: TEMPEST, aim: None }));
        }
        for _ in 0..12 {
            room.tick();
        }
        // A sword in hand, as the page sends it; each orb let go as it leaves, so only the sword could harm the foe.
        let mut swing = Some(Stroke::Down);
        for tick in 0..48 {
            room.spells.list.retain(|spell| spell.kind != ORB);
            let sequence = room.player(player).expect("in").received + 1;
            let combat = CombatInput { attack: swing.take(), ..CombatInput::default() };
            let intent = Intent { controls: Controls::default(), combat };
            room.input(player, Input { sequence, intent, arms: 2, seen: room.clock(), ..Input::default() })
                .expect("in");
            room.tick();
            let action = room.fighter(player).expect("in").action;
            // The release gives Tempest after the tick's step, before the blow: the next step ends the swing.
            if tick < 6 {
                assert!(matches!(action, Action::Attack(_)), "the sword swung, on foot: {action:?}");
            }
            if cast && tick == 7 {
                assert!(left(&room, player, Status::Tempest) > 0, "aloft before its blow");
                assert!(matches!(action, Action::Idle), "the swing ended as Tempest took hold: {action:?}");
            }
        }
        let took = 1000.0 - health(&room, foe);
        assert_eq!(took > 0.0, !cast, "the sword lands on foot, and no weapon's blow lands aloft: took {took}");
    }
}

#[test]
fn a_player_leaving_while_the_storys_charge_waits_keeps_it_full() {
    let (mut room, player) = room_with_player();
    room.players.get_mut(&player).expect("in").owner = Some("an account".to_owned());
    wearing(&mut room, player, 1, &[]);
    cast(&mut room, player, TEMPEST, None, 0);
    room.story = true;
    assert!(room.story_storm(player));
    room.part(player);
    assert_eq!(room.spells.kept.get("an account").map(|kept| kept.0.anima), Some(1.0));
}
