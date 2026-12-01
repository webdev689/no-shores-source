//! A fighter held by its Anima. Aloft in a Tempest it glides slower than it would walk or run, never jumps, crouches,
//! dodges, swings, guards or drinks, and faces its aim as it goes. Holding the Shadow Lashes, each swing is a crack at
//! the lash's own pace, the hands taking turns, run at full pace; it never guards, and its sweep strikes no one, the
//! room judging each crack as a spell.

mod common;

use combat::anima::{LASH_TICKS, TEMPEST_PACE};
use combat::fighter::{Action, Attack};
use combat::strike::struck;
use combat::{CombatInput, Fighter, Happening, Intent, Status, Stroke, give};
use common::{asking, foe_at, guarding, player_at, run, swinging};
use movement::{Controls, Mode};

fn held(fighter: &Fighter, status: Status) -> Fighter {
    give(fighter, status, status.ticks(), None).expect("given")
}

fn aloft() -> Fighter {
    held(&player_at(0.0, 0.0), Status::Tempest)
}

fn lashing() -> Fighter {
    held(&player_at(0.0, 0.0), Status::Lashes)
}

fn going(controls: Controls, combat: CombatInput) -> Intent {
    Intent { controls: Controls { yaw: 0.0, ..controls }, combat }
}

/// How far north the fighter goes in `ticks` under `controls`, pressing `combat`.
fn gone(fighter: Fighter, controls: Controls, combat: CombatInput, ticks: u32) -> f64 {
    let (after, _) = run(fighter, going(controls, combat), ticks, None);
    -after.body.y
}

#[test]
fn aloft_a_fighter_glides_at_its_share_of_the_pace_and_never_jumps_or_crouches() {
    let walk = Controls { forward: 1.0, ..Controls::default() };
    let run_on = Controls { forward: 1.0, run: true, ..Controls::default() };
    for controls in [walk, run_on] {
        let afoot = gone(player_at(0.0, 0.0), controls, CombatInput::default(), 60);
        let glided = gone(aloft(), controls, CombatInput::default(), 60);
        assert!((glided / afoot - TEMPEST_PACE).abs() < 0.03, "{glided} of {afoot}");
    }
    let leap = Controls { jump: true, crouch: true, ..Controls::default() };
    let (after, _) = run(aloft(), going(leap, CombatInput::default()), 10, None);
    assert_eq!(after.body.mode, Mode::Ground, "no jump");
    assert!(!after.body.crouched, "no crouch");
}

#[test]
fn aloft_the_hands_cast_and_begin_no_swing_guard_dodge_or_drink() {
    let (swung, happenings) = run(aloft(), swinging(0.0, Stroke::Down), 30, None);
    assert_eq!((swung.action, happenings.len()), (Action::Idle, 0), "no swing");
    let (guarded, _) = run(aloft(), guarding(0.0), 10, None);
    assert_eq!(guarded.action, Action::Idle, "no guard");
    let dodge =
        going(Controls { forward: 1.0, ..Controls::default() }, CombatInput { dodge: true, ..Default::default() });
    let (dodged, _) = run(aloft(), dodge, 10, None);
    assert!(!matches!(dodged.action, Action::Dodge { .. }), "no dodge: {:?}", dodged.action);
    let wounded = Fighter { health: 40.0, ..aloft() };
    let (drunk, _) = run(wounded, asking(0.0, CombatInput { heal: true, ..CombatInput::default() }), 10, None);
    assert!(!matches!(drunk.action, Action::Drink { .. }), "no drink: {:?}", drunk.action);
    let (afoot, _) = run(player_at(0.0, 0.0), swinging(0.0, Stroke::Down), 2, None);
    assert!(matches!(afoot.action, Action::Attack(_)), "afoot, the same press swings");
}

#[test]
fn aloft_the_body_faces_the_aim_whichever_way_it_glides() {
    let sideways = Controls { yaw: 0.0, sideways: 1.0, ..Controls::default() };
    let (after, _) = run(aloft(), Intent { controls: sideways, combat: CombatInput::default() }, 30, None);
    assert!(after.body.x > 0.5, "it glides east: {}", after.body.x);
    assert!(after.body.facing.abs() < 1e-9, "facing north, its aim: {}", after.body.facing);
}

#[test]
fn a_lash_cracks_at_its_own_pace_and_the_hands_take_turns() {
    let (after, happenings) = run(lashing(), swinging(0.0, Stroke::Down), 2 * LASH_TICKS.1 + 1, None);
    let cracks: Vec<Attack> = happenings
        .iter()
        .filter_map(|(_, happening)| if let Happening::Struck(attack) = happening { Some(*attack) } else { None })
        .collect();
    assert_eq!(cracks.len(), 2, "two cracks in two cracks' time: {happenings:?}");
    assert_eq!((cracks[0].strike, cracks[0].end), LASH_TICKS);
    assert_eq!([cracks[0].left_hand, cracks[1].left_hand], [false, true], "the right, then the left");
    let landed: Vec<u32> = happenings
        .iter()
        .filter(|(_, happening)| matches!(happening, Happening::Struck(_)))
        .map(|(tick, _)| *tick)
        .collect();
    assert_eq!(landed[1] - landed[0], LASH_TICKS.1, "a crack every {} ticks", LASH_TICKS.1);
    assert!(matches!(after.action, Action::Attack(_)));
}

#[test]
fn lashing_the_fighter_runs_at_full_pace_through_its_cracks_and_never_guards() {
    let running = Controls { forward: 1.0, run: true, ..Controls::default() };
    let cracking = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    let free = gone(lashing(), running, CombatInput::default(), 60);
    let through = gone(lashing(), running, cracking, 60);
    assert!((through - free).abs() < 1e-6, "full pace while cracking: {through} of {free}");
    let swinging_a_sword = gone(player_at(0.0, 0.0), running, cracking, 60);
    assert!(swinging_a_sword < free * 0.8, "a sword's swing slows: {swinging_a_sword} of {free}");
    let (guarded, _) = run(lashing(), guarding(0.0), 10, None);
    assert_eq!(guarded.action, Action::Idle, "no guard");
}

#[test]
fn a_lashs_crack_strikes_no_one_by_the_weapons_sweep() {
    let striker = lashing();
    let foe = foe_at(0.0, -1.5, core::f64::consts::PI);
    let (cracking, happenings) = run(striker, swinging(0.0, Stroke::Down), LASH_TICKS.0 + 1, None);
    let Some((_, Happening::Struck(attack))) = happenings.last() else { panic!("a crack: {happenings:?}") };
    let view = [(1, cracking), (2, foe)];
    assert!(struck(1, &cracking, attack, &view, &[], &movement::Flat).is_empty());
    let sword = player_at(0.0, 0.0);
    let (swung, happenings) = run(sword, swinging(0.0, Stroke::Down), 40, None);
    let Some(attack) = happenings.iter().find_map(|(_, happening)| match happening {
        Happening::Struck(attack) => Some(*attack),
        _ => None,
    }) else {
        panic!("a blow: {happenings:?}")
    };
    assert_eq!(struck(1, &swung, &attack, &[(1, swung), (2, foe)], &[], &movement::Flat), vec![2], "a sword's does");
}

#[test]
fn a_guard_or_a_draw_begun_before_the_anima_ends_as_it_takes_hold_whatever_the_input_says() {
    for status in [Status::Tempest, Status::Lashes] {
        let (up, _) = run(player_at(0.0, 0.0), guarding(0.0), 10, None);
        assert!(matches!(up.action, Action::Guard { .. }), "the guard up first");
        let (held_on, _) = run(held(&up, status), guarding(0.0), 1, None);
        assert_eq!(held_on.action, Action::Idle, "{status:?}: the guard ends at once, still held");
        let mut archer = player_at(0.0, 0.0);
        archer.arms.ranged = Some(combat::Ranged::Bow);
        let aiming = asking(0.0, CombatInput { aim: true, ..CombatInput::default() });
        let (drawn, _) = run(archer, aiming, 20, None);
        assert!(matches!(drawn.action, Action::Draw { .. }), "the bow drawn first");
        let pull = asking(0.0, CombatInput { aim: true, shoot: true, ..CombatInput::default() });
        let (after, happenings) = run(held(&drawn, status), pull, 20, None);
        assert!(happenings.iter().all(|(_, happening)| !matches!(happening, Happening::Loosed(_))), "{status:?}");
        assert!(!matches!(after.action, Action::Draw { .. }), "{status:?}: lowered: {:?}", after.action);
    }
}
