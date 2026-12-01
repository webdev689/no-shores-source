//! Grace and what blows do that land: each wears it until its fighter is felled for its weight, its Grace standing
//! whole as the fell ends and worn by nothing for a while after; it mends at rest, faster behind a guard and slower
//! hurt; felled or overreached a fighter takes more; a player flinches, a foe stands; and at no health it dies.

mod common;

use combat::arms::{Stroke, WeaponClass};
use combat::fighter::{Action, Attack, Cause, Swing, Weight};
use combat::judge::{suffer, swing_blow};
use combat::tuning::{FLINCH, GRACE_IMMUNE, GRACE_REST};
use combat::{Verdict, judge};
use common::{foe_at, guarding, idle, player_at, run};
use core::f64::consts::PI;

const CHOP: Attack =
    Attack { stroke: Stroke::Down, elapsed: 24, strike: 24, end: 60, swing: Swing::Plain, left_hand: false };

#[test]
fn blows_wear_grace_until_the_fighter_is_felled_for_its_weight_and_it_stands_whole_after() {
    let mut foe = foe_at(0.0, -1.5, PI);
    foe.weight = Weight::Heavy;
    let mut player = player_at(0.0, 0.0);
    player.arms.melee = WeaponClass::Mace;
    let blow = swing_blow(1, &player, &CHOP, 2);
    assert!((blow.grace - 1.5 * 10.0 * 1.4).abs() < 1e-9, "a mace's chop weighs 21");
    let once = suffer(&foe, &blow, &judge(&blow, &foe));
    assert!(matches!(once.action, Action::Idle), "a foe stands through a blow");
    assert!((once.grace - (35.0 - 21.0)).abs() < 1e-9, "{}", once.grace);
    let twice = suffer(&once, &blow, &judge(&blow, &once));
    assert!(matches!(twice.action, Action::Staggered { left: 60, cause: Cause::Felled }));
    assert!(twice.felled());
    assert_eq!(twice.grace, 0.0);
    assert_eq!(twice.grace_immune, 60 + GRACE_IMMUNE);
    let (still_felled, _) = run(twice, idle(PI), 59, None);
    assert_eq!(still_felled.grace, 0.0, "nothing mends a fell");
    let (stood, _) = run(still_felled, idle(PI), 2, None);
    assert!(matches!(stood.action, Action::Idle));
    assert_eq!(stood.grace, stood.grace_max, "whole again as the fell ends");
    let again = (0..3).fold(stood, |fighter, _| suffer(&fighter, &blow, &judge(&blow, &fighter)));
    assert!(!again.staggered(), "no new fell while immune");
    assert_eq!(again.grace, again.grace_max, "nothing wears it while immune");
}

#[test]
fn a_blow_from_behind_weighs_half_again_and_a_felled_fighter_takes_a_quarter_more() {
    let foe = foe_at(0.0, -1.5, 0.0);
    let blow = swing_blow(1, &player_at(0.0, 0.0), &CHOP, 2);
    let Verdict::Hit { damage, grace } = judge(&blow, &foe) else { panic!("it lands") };
    assert!((grace - 14.0 * 1.5).abs() < 1e-9 && (damage - 14.0 * 1.15).abs() < 1e-9);
    let felled = combat::Fighter { action: Action::Staggered { left: 30, cause: Cause::Felled }, ..foe };
    let Verdict::Hit { damage, .. } = judge(&blow, &felled) else { panic!("it lands") };
    assert!((damage - 14.0 * 1.15 * 1.25).abs() < 1e-9);
}

#[test]
fn an_overreached_foe_takes_more_and_the_first_blow_landed_fells_it() {
    let foe = combat::Fighter { punished: 40, action: Action::Overreach { left: 40 }, ..foe_at(0.0, -1.5, PI) };
    let blow = swing_blow(1, &player_at(0.0, 0.0), &CHOP, 2);
    let Verdict::Hit { damage, .. } = judge(&blow, &foe) else { panic!("it lands") };
    assert!((damage - 14.0 * 1.15 * 1.3).abs() < 1e-9);
    let struck = suffer(&foe, &blow, &judge(&blow, &foe));
    assert!(struck.felled() && struck.grace == 0.0);
    assert_eq!(struck.punished, 0);
}

#[test]
fn a_struck_player_flinches_out_of_a_wind_up_but_not_out_of_its_landing_or_a_stagger() {
    let blow = swing_blow(2, &foe_at(0.0, -1.5, PI), &CHOP, 1);
    let (winding, _) = run(player_at(0.0, 0.0), common::swinging(0.0, Stroke::Up), 10, None);
    let flinched = suffer(&winding, &blow, &judge(&blow, &winding));
    assert!(matches!(flinched.action, Action::Flinch { left: FLINCH }));
    let (free, _) = run(flinched, idle(0.0), FLINCH, None);
    assert!(matches!(free.action, Action::Idle));
    let staggered =
        combat::Fighter { action: Action::Staggered { left: 30, cause: Cause::Parried }, ..player_at(0.0, 0.0) };
    assert!(matches!(suffer(&staggered, &blow, &judge(&blow, &staggered)).action, Action::Staggered { .. }));
}

#[test]
fn at_no_health_a_fighter_dies_and_lies_where_it_fell() {
    let mut player = player_at(0.0, 0.0);
    player.health = 5.0;
    let blow = swing_blow(2, &foe_at(0.0, -1.5, PI), &CHOP, 1);
    let dead = suffer(&player, &blow, &judge(&blow, &player));
    assert!(dead.dead() && dead.health == 0.0);
    let (lying, happenings) = run(dead, common::swinging(0.0, Stroke::Up), 30, None);
    assert!(happenings.is_empty() && matches!(lying.action, Action::Dead { elapsed: 30 }));
    assert_eq!(dead.target, Some(2), "struck, its lock takes the striker");
}

#[test]
fn a_fighter_killed_on_a_wall_lets_go_of_it_and_falls() {
    // Climbing the south face of a wall 3.5 m tall, a metre and a half up it.
    let wall = [movement::Block { min_x: -3.0, min_y: -14.0, max_x: 3.0, max_y: -9.0, top: 3.5, bottom: 0.0 }];
    for mode in [movement::Mode::Climb, movement::Mode::Hang] {
        let mut climbing = player_at(0.0, -9.0 + movement::TUNING.radius + 0.01);
        climbing.body = movement::Body { mode, z: 1.5, lip: 3.5, ..climbing.body };
        let dead = combat::Fighter { health: 0.0, action: Action::Dead { elapsed: 0 }, ..climbing };
        let (lying, _) = common::run_on(dead, idle(0.0), 120, None, &wall);
        assert_eq!((lying.body.mode, lying.body.z), (movement::Mode::Ground, 0.0), "{mode:?}: on the ground below");
    }
}

#[test]
fn nothing_wears_grace_while_no_fell_can_begin_but_an_overreach_still_fells() {
    let blow = swing_blow(1, &player_at(0.0, 2.0), &CHOP, 2);
    let mut immune = foe_at(0.0, 0.0, 0.0);
    immune.grace_immune = 100;
    let struck = suffer(&immune, &blow, &Verdict::Hit { damage: 1.0, grace: 50.0 });
    assert_eq!(struck.grace, struck.grace_max, "nothing wears it down to fell it the moment it may");
    let mut overreached = immune;
    overreached.action = Action::Overreach { left: 30 };
    overreached.punished = 30;
    let struck = suffer(&overreached, &blow, &Verdict::Hit { damage: 1.0, grace: 1.0 });
    assert!(struck.felled(), "{:?}", struck.action);
    let worn = suffer(&foe_at(0.0, 0.0, 0.0), &blow, &Verdict::Hit { damage: 1.0, grace: 500.0 });
    assert!(worn.grace == 0.0 && worn.felled(), "never below none");
}

#[test]
fn grace_mends_a_quarter_of_its_whole_a_second_once_rested_faster_guarding_and_slower_hurt() {
    let mut worn = player_at(0.0, 0.0);
    worn.grace = 20.0;
    let (resting, _) = run(worn, idle(0.0), GRACE_REST, None);
    assert_eq!(resting.grace, 20.0, "it rests a second and a half untouched before it mends");
    let (mended, _) = run(resting, idle(0.0), 60, None);
    assert!((mended.grace - 45.0).abs() < 1e-6, "a quarter of 100 a second: {}", mended.grace);
    let (guarded, _) = run(resting, guarding(0.0), 60, None);
    let raised = 20.0 + (25.0 + 59.0 * 37.5) / 60.0;
    assert!((guarded.grace - raised).abs() < 1e-6, "half again behind the guard once raised: {}", guarded.grace);
    let hurt = combat::Fighter { health: 50.0, ..resting };
    let (slowly, _) = run(hurt, idle(0.0), 60, None);
    assert!((slowly.grace - 38.75).abs() < 1e-6, "at half health three quarters of the pace: {}", slowly.grace);
    let (whole, _) = run(resting, idle(0.0), 600, None);
    assert_eq!(whole.grace, whole.grace_max, "never past its whole");
}

#[test]
fn a_blow_that_wears_grace_starts_its_rest_over() {
    let mut worn = player_at(0.0, 0.0);
    worn.grace = 50.0;
    let (rested, _) = run(worn, idle(0.0), GRACE_REST, None);
    let blow = swing_blow(2, &foe_at(0.0, 1.5, PI), &CHOP, 1);
    let struck = suffer(&rested, &blow, &Verdict::Hit { damage: 1.0, grace: 5.0 });
    assert_eq!((struck.grace, struck.grace_rest), (45.0, 0));
    let (waiting, _) = run(struck, idle(0.0), GRACE_REST, None);
    assert_eq!(waiting.grace, 45.0, "the rest starts over");
}

#[test]
fn swinging_and_dodging_cost_no_grace() {
    let (swung, happenings) = run(player_at(0.0, 0.0), common::swinging(0.0, Stroke::Left), 600, None);
    let swings = happenings.iter().filter(|(_, happening)| matches!(happening, combat::Happening::Swung(_))).count();
    assert_eq!(swings, 600 / 45 + 1, "a sword swung held, at its whole pace for ten seconds");
    assert_eq!(swung.grace, swung.grace_max);
    let mut fighter = player_at(0.0, 0.0);
    let mut dodges = 0;
    for tick in 0..300 {
        let intent = if tick % 2 == 0 { common::dodging(0.0, 0.0, 1.0) } else { idle(0.0) };
        let (next, happening) = combat::step_fighter(
            &fighter,
            &intent,
            &combat::Surroundings { blocks: &[], terrain: &movement::Flat, target_at: None },
        );
        dodges += usize::from(matches!(happening, Some(combat::Happening::Dodged)));
        fighter = next;
    }
    assert_eq!(dodges, 17, "a dodge as each lands, every 18 ticks");
    assert_eq!(fighter.grace, fighter.grace_max);
}

#[test]
fn a_fighter_worn_to_none_in_another_stagger_stays_at_none_and_the_next_blow_fells_it() {
    let blow = swing_blow(1, &player_at(0.0, 2.0), &CHOP, 2);
    let parried = combat::Fighter {
        grace: 5.0,
        action: Action::Staggered { left: 30, cause: Cause::Parried },
        ..foe_at(0.0, 0.0, 0.0)
    };
    let worn = suffer(&parried, &blow, &Verdict::Hit { damage: 1.0, grace: 10.0 });
    assert_eq!((worn.grace, worn.felled()), (0.0, false), "a stagger already under way is not a fell");
    let (stood, _) = run(worn, idle(0.0), 31, None);
    assert!(matches!(stood.action, Action::Idle));
    assert_eq!(stood.grace, 0.0, "not made whole: it was never felled");
    let felled = suffer(&stood, &blow, &Verdict::Hit { damage: 1.0, grace: 1.0 });
    assert!(felled.felled(), "{:?}", felled.action);
}

#[test]
fn a_felled_fighter_is_not_knocked_down_out_of_its_fell() {
    let felled = combat::Fighter {
        grace: 0.0,
        action: Action::Staggered { left: 40, cause: Cause::Felled },
        grace_immune: 220,
        ..player_at(0.0, 0.0)
    };
    let slam = combat::Blow { knocks_down: true, ..swing_blow(2, &foe_at(0.0, -1.5, PI), &CHOP, 1) };
    let struck = suffer(&felled, &slam, &Verdict::Hit { damage: 1.0, grace: 1.0 });
    assert!(struck.felled(), "{:?}", struck.action);
    let (stood, _) = run(struck, idle(0.0), 40, None);
    assert_eq!(stood.grace, stood.grace_max, "whole as its fell ends");
}

#[test]
fn a_blow_that_takes_no_grace_leaves_its_rest_running() {
    let mut worn = player_at(0.0, 0.0);
    worn.grace = 50.0;
    let (rested, _) = run(worn, idle(0.0), GRACE_REST, None);
    let spell = swing_blow(2, &foe_at(0.0, 1.5, PI), &CHOP, 1);
    let struck = suffer(&rested, &spell, &Verdict::Hit { damage: 1.0, grace: 0.0 });
    assert_eq!((struck.grace, struck.grace_rest), (50.0, GRACE_REST), "nothing worn, nothing started over");
}

#[test]
fn grace_its_whole_its_rest_and_its_immunity_cross_each_to_its_own_place_and_a_glance_carries_the_first_two() {
    let worn =
        combat::Fighter { grace: 37.5, grace_max: 90.0, grace_rest: 12, grace_immune: 34, ..player_at(0.0, 0.0) };
    let crossed = combat::Fighter::from_floats(&worn.to_floats());
    assert_eq!(crossed, worn);
    let seen = combat::Fighter::from_glance(&worn.glance());
    assert_eq!((seen.grace, seen.grace_max, seen.grace_rest, seen.grace_immune), (37.5, 90.0, 0, 0));
    assert_eq!((seen.health, seen.aim, seen.target), (worn.health, worn.aim, worn.target));
}

/// A fighter Felled, its stagger well under way.
fn felled_at(fighter: combat::Fighter) -> combat::Fighter {
    combat::Fighter {
        grace: 0.0,
        action: Action::Staggered { left: 40, cause: Cause::Felled },
        grace_immune: 220,
        ..fighter
    }
}

#[test]
fn a_late_parry_or_guard_broken_leaves_a_fell_under_way_on_either_side() {
    let blow = swing_blow(2, &foe_at(0.0, -1.5, PI), &CHOP, 1);
    let defender = felled_at(player_at(0.0, 0.0));
    let parried = suffer(&defender, &blow, &Verdict::Parried);
    assert_eq!((parried.action, parried.riposte), (defender.action, None), "the fell runs on, no riposte");
    let broken = suffer(&defender, &blow, &Verdict::GuardBroken { damage: 3.0 });
    assert_eq!((broken.action, broken.grace_immune), (defender.action, 220), "not felled again");
    assert_eq!(broken.health, defender.health - 3.0, "the blow still lands");
    let striker = felled_at(foe_at(0.0, -1.5, PI));
    let answered = combat::judge::answered(&striker, 1, &Verdict::Parried);
    assert_eq!(answered.action, striker.action, "a striker felled since it swung stays felled");
}

#[test]
fn a_block_judged_a_moment_ago_that_costs_what_is_left_now_is_a_guard_felled() {
    let blow = swing_blow(2, &foe_at(0.0, -1.5, PI), &CHOP, 1);
    let (raised, _) = run(player_at(0.0, 0.0), guarding(0.0), 20, None);
    let then = judge(&blow, &raised);
    assert!(matches!(then, Verdict::Blocked { .. }), "{then:?}");
    let now = combat::Fighter { grace: 5.0, ..raised };
    let settled = combat::judge::judged_now(&blow, then, &now);
    assert_eq!(settled, judge(&blow, &now), "as judge would have it now: {settled:?}");
    assert!(matches!(settled, Verdict::GuardBroken { .. }));
    assert_eq!(combat::judge::judged_now(&blow, then, &raised), then, "one it can still pay stays a block");
}

#[test]
fn a_blow_that_wears_no_grace_never_fells_a_fighter_at_none() {
    let blow = swing_blow(1, &player_at(0.0, 2.0), &CHOP, 2);
    let at_none = combat::Fighter { grace: 0.0, ..foe_at(0.0, 0.0, 0.0) };
    let held_whole = suffer(&at_none, &blow, &Verdict::Hit { damage: 0.0, grace: 0.0 });
    assert!(!held_whole.felled(), "{:?}", held_whole.action);
}

#[test]
fn a_foe_winding_up_an_iron_blow_loses_no_grace_and_is_not_felled() {
    let order = combat::TelegraphOrder {
        shape: combat::Shape::Slam,
        windup: 60,
        iron: true,
        feint_at: None,
        bearing: 0.0,
        ahead: 0.0,
    };
    let winding = combat::Fighter {
        grace: 5.0,
        action: Action::Telegraph(combat::Telegraph::begin(&order, [0.0, 0.0, 0.0])),
        ..foe_at(0.0, 0.0, 0.0)
    };
    let blow = swing_blow(1, &player_at(0.0, 2.0), &CHOP, 2);
    let struck = suffer(&winding, &blow, &Verdict::Hit { damage: 1.0, grace: 50.0 });
    assert_eq!(struck.grace, 5.0);
    assert!(matches!(struck.action, Action::Telegraph(_)), "{:?}", struck.action);
}

#[test]
fn nothing_mends_the_grace_of_the_dead() {
    let mut dead =
        combat::Fighter { grace: 10.0, health: 0.0, action: Action::Dead { elapsed: 0 }, ..player_at(0.0, 0.0) };
    dead.mend(50.0);
    assert_eq!(dead.grace, 10.0);
}
