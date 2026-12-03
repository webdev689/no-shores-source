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
    assert!(struck((1, &cracking), attack, 0.0, &view, &[], &movement::Flat).is_empty());
    let sword = player_at(0.0, 0.0);
    let (swung, happenings) = run(sword, swinging(0.0, Stroke::Down), 40, None);
    let Some(attack) = happenings.iter().find_map(|(_, happening)| match happening {
        Happening::Struck(attack) => Some(*attack),
        _ => None,
    }) else {
        panic!("a blow: {happenings:?}")
    };
    assert_eq!(
        struck((1, &swung), &attack, 0.0, &[(1, swung), (2, foe)], &[], &movement::Flat),
        vec![2],
        "a sword's does"
    );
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

#[test]
fn a_quick_shot_or_an_aim_sent_from_rest_under_either_anima_is_neither_loosed_nor_drawn() {
    for status in [Status::Tempest, Status::Lashes] {
        let mut archer = player_at(0.0, 0.0);
        archer.arms.ranged = Some(combat::Ranged::Bow);
        let shot = asking(0.0, CombatInput { shoot: true, ..CombatInput::default() });
        let (after, happenings) = run(held(&archer, status), shot, 20, None);
        assert!(happenings.iter().all(|(_, happening)| !matches!(happening, Happening::Loosed(_))), "{status:?}");
        assert!(!matches!(after.action, Action::Draw { .. }), "{status:?}: {:?}", after.action);
        let aim = asking(0.0, CombatInput { aim: true, ..CombatInput::default() });
        let (after, _) = run(held(&archer, status), aim, 20, None);
        assert!(!matches!(after.action, Action::Draw { .. }), "{status:?}: not drawn: {:?}", after.action);
        let (afoot, happenings) = run(archer, shot, 2, None);
        assert!(happenings.iter().any(|(_, happening)| matches!(happening, Happening::Loosed(_))), "afoot: {afoot:?}");
    }
}

#[test]
fn no_players_weapon_pair_or_fists_swings_at_the_cracks_pace() {
    for melee in 0..=8_u32 {
        for ranged in 0..=5_u32 {
            for off_hand in 0..=3_u32 {
                let arms = combat::Arms::from_code(melee | ranged << 8 | off_hand << 16);
                let fighter = combat::fighter::player(movement::standing(0.0, 0.0), arms);
                assert_ne!(fighter.swing_ticks(), LASH_TICKS, "{arms:?}");
            }
        }
    }
}

#[test]
fn a_crack_whose_lashes_end_before_its_blow_strikes_no_one_by_the_weapons_sweep() {
    let foe = foe_at(0.0, -1.5, core::f64::consts::PI);
    let (_, happenings) = run(lashing(), swinging(0.0, Stroke::Down), LASH_TICKS.0 + 1, None);
    let Some((_, Happening::Struck(attack))) = happenings.last() else { panic!("a crack: {happenings:?}") };
    // The lashes gone by its blow, as a crack begun in their last ticks lands: still a crack, the room's to judge.
    let after = player_at(0.0, 0.0);
    assert!(struck((1, &after), attack, 0.0, &[(1, after), (2, foe)], &[], &movement::Flat).is_empty());
}

#[test]
fn under_the_lashes_the_soft_lock_turns_a_crack_to_a_foe_as_far_as_the_lash_reaches() {
    let toward = 30.0_f64.to_radians();
    let at = |metres: f64| Some([metres * libm::sin(toward), -metres * libm::cos(toward), 1.1]);
    let turned = |fighter: Fighter, metres: f64| {
        let (after, _) = run(fighter, swinging(0.0, Stroke::Down), LASH_TICKS.0 - 1, at(metres));
        after.aim
    };
    assert!((turned(lashing(), 5.4) - toward).abs() < 1e-9, "a crack turns to a foe 5.4 m off");
    assert!(turned(lashing(), 5.7).abs() < 1e-9, "not one past the lash's 5.5 m");
    assert!(turned(player_at(0.0, 0.0), 5.4).abs() < 1e-9, "nor does a sword's swing, whose reach is shorter");
}
