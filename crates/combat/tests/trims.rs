//! A fighter's gear trims the fight's numbers: what a perfect dodge mends, how fast its Grace mends, what a guard lets
//! through and pays, how long a fell it causes lasts, and how blows land on it. Nothing trimmed is combat's own.

mod common;

use combat::arms::{Arms, OffHand, WeaponClass};
use combat::fighter::{Action, Cause};
use combat::floats::FIGHTER_FLOATS;
use combat::judge::{Blow, BlowKind, judge, suffer};
use combat::tuning::{DODGE_MEND, GRACE_MEND};
use combat::{Fighter, Shape, Stroke, Surroundings, Trim, Verdict, step_fighter};
use common::{guarding, idle, player_at};

const AROUND: Surroundings<'static> = Surroundings { blocks: &[], terrain: &movement::Flat, target_at: None };
const SWORD: Arms = Arms { melee: WeaponClass::Sword, ranged: None, off_hand: OffHand::Empty };

fn armed(trim: Trim) -> Fighter {
    Fighter { arms: SWORD, trim, ..player_at(0.0, 0.0) }
}

fn blow(kind: BlowKind) -> Blow {
    Blow {
        striker: 9,
        kind,
        from: [0.0, -1.0],
        damage: 10.0,
        grace: 10.0,
        guard: 10.0,
        parryable: true,
        blockable: true,
        knocks_down: false,
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    }
}

/// What a perfect dodge mends of a worn fighter's Grace.
fn dodge_mended(fighter: Fighter) -> f64 {
    let worn = Fighter { grace: 10.0, ..fighter };
    suffer(&worn, &blow(BlowKind::Swing(Stroke::Down)), &Verdict::Dodged { perfect: true }).grace - 10.0
}

#[test]
fn a_trimmed_perfect_dodge_mends_more() {
    let plain = DODGE_MEND * 100.0;
    assert!((dodge_mended(armed(Trim::PLAIN)) - plain).abs() < 1e-9);
    let footing = Trim { dodge_grace: 1.5, drawn_dodge_grace: 1.25, ..Trim::PLAIN };
    assert!((dodge_mended(armed(footing)) - plain * 1.5 * 1.25).abs() < 1e-9, "Sure Footing, and Balanced drawn");
    let bare = Fighter { arms: combat::arms::BARE_HANDS, trim: footing, ..player_at(0.0, 0.0) };
    assert!((dodge_mended(bare) - plain * 1.5).abs() < 1e-9, "Balanced only while drawn");
}

#[test]
fn a_perfect_dodge_while_veiled_mends_by_its_own_trim_and_only_while_veiled() {
    let shade = Trim { veiled_dodge_grace: 2.0, ..Trim::PLAIN };
    let plain = DODGE_MEND * 100.0;
    assert!((dodge_mended(armed(shade)) - plain).abs() < 1e-9, "unveiled, it mends what it does");
    let mut veiled = armed(shade);
    veiled.statuses = combat::give(&veiled, combat::Status::Veiled, 60, None).expect("veiled").statuses;
    assert!((dodge_mended(veiled) - plain * 2.0).abs() < 1e-9, "Shade Step: twice while Veiled");
}

#[test]
fn a_trimmed_healing_charge_restores_more() {
    let wounded = Fighter { health: 20.0, trim: Trim { drink_heal: 1.15, ..Trim::PLAIN }, ..player_at(0.0, 0.0) };
    let heal = combat::CombatInput { heal: true, ..combat::CombatInput::default() };
    let mut intents = vec![common::asking(0.0, heal)];
    intents.extend(std::iter::repeat_n(idle(0.0), usize::try_from(combat::tuning::DRINK_TICKS).unwrap()));
    let (drunk, _) = common::script(wounded, &intents);
    let healed = drunk.health - 20.0;
    assert!((healed - 100.0 * combat::tuning::DRINK_HEALS * 1.15).abs() < 1e-9, "Lightbearer: 15% more, {healed}");
}

#[test]
fn grace_mends_faster_trimmed_and_faster_again_below_half_health() {
    let rested = |trim: Trim, health: f64| {
        let worn = Fighter { grace: 10.0, grace_rest: 100, health, trim, ..player_at(0.0, 0.0) };
        step_fighter(&worn, &idle(0.0), &AROUND).0.grace - 10.0
    };
    let tick = GRACE_MEND * 100.0 / 60.0;
    assert!((rested(Trim::PLAIN, 100.0) - tick).abs() < 1e-12);
    let wind = Trim { mend: 1.15, mend_low: 1.5, ..Trim::PLAIN };
    assert!((rested(wind, 100.0) - tick * 1.15).abs() < 1e-12, "Second Wind");
    // At 40 of 100 health its Grace mends at 0.7 of its pace, and Deep Breath half again.
    assert!((rested(wind, 40.0) - tick * 0.7 * 1.15 * 1.5).abs() < 1e-12, "and Deep Breath below half");
}

#[test]
fn a_guard_lets_a_keen_edge_through_and_a_bulwark_pays_less() {
    let mut guarding_fighter = armed(Trim { guard_grace: 0.85, ..Trim::PLAIN });
    guarding_fighter = step_fighter(&guarding_fighter, &guarding(0.0), &AROUND).0;
    for _ in 0..20 {
        guarding_fighter = step_fighter(&guarding_fighter, &guarding(0.0), &AROUND).0;
    }
    let plain = judge(&blow(BlowKind::Swing(Stroke::Down)), &guarding_fighter);
    let keen = judge(&Blow { through: 1.5, ..blow(BlowKind::Swing(Stroke::Down)) }, &guarding_fighter);
    let (Verdict::Blocked { damage: plain_damage, grace }, Verdict::Blocked { damage: keen_damage, .. }) =
        (plain, keen)
    else {
        panic!("both blocked: {plain:?} {keen:?}");
    };
    assert!((keen_damage - plain_damage * 1.5).abs() < 1e-9, "Keen Edge: half again through");
    let unguarded = armed(Trim::PLAIN);
    let mut plain_guard = step_fighter(&unguarded, &guarding(0.0), &AROUND).0;
    for _ in 0..20 {
        plain_guard = step_fighter(&plain_guard, &guarding(0.0), &AROUND).0;
    }
    let Verdict::Blocked { grace: plain_grace, .. } = judge(&blow(BlowKind::Swing(Stroke::Down)), &plain_guard) else {
        panic!("blocked");
    };
    assert!((grace - plain_grace * 0.85).abs() < 1e-9, "Bulwark: 15% less");
}

#[test]
fn blows_land_softer_from_behind_or_telegraphed_and_a_tolling_fell_lasts_longer() {
    let hide =
        Fighter { trim: Trim { behind_taken: 2.0 / 3.0, telegraph_taken: 0.9, ..Trim::PLAIN }, ..player_at(0.0, 0.0) };
    // Facing north, struck from the south: behind.
    let behind = Blow { from: [0.0, 1.0], ..blow(BlowKind::Swing(Stroke::Down)) };
    let Verdict::Hit { damage, .. } = judge(&behind, &Fighter { aim: 0.0, ..hide }) else { panic!("a hit") };
    assert!((damage - 10.0 * 2.0 / 3.0).abs() < 1e-9, "Barnacle");
    let Verdict::Hit { damage, .. } = judge(&blow(BlowKind::Telegraph(Shape::Slam)), &hide) else { panic!("a hit") };
    assert!((damage - 9.0).abs() < 1e-9, "Hardy");
    let mut guarded = armed(hide.trim);
    let mut plain_guard = armed(Trim::PLAIN);
    for _ in 0..20 {
        guarded = step_fighter(&guarded, &guarding(0.0), &AROUND).0;
        plain_guard = step_fighter(&plain_guard, &guarding(0.0), &AROUND).0;
    }
    let chip = |fighter: &Fighter, kind: BlowKind| match judge(&blow(kind), fighter) {
        Verdict::Blocked { damage, .. } => damage,
        other => panic!("blocked, not {other:?}"),
    };
    let slam = BlowKind::Telegraph(Shape::Slam);
    assert!((chip(&guarded, slam) - chip(&plain_guard, slam) * 0.9).abs() < 1e-9, "Hardy through a guard");
    let swing = BlowKind::Swing(Stroke::Down);
    assert!((chip(&guarded, swing) - chip(&plain_guard, swing)).abs() < 1e-12, "and only on a telegraph");
    let worn = Fighter { grace: 1.0, ..player_at(0.0, 0.0) };
    let struck = |stagger: f64| {
        let tolling = Blow { stagger, ..blow(BlowKind::Swing(Stroke::Down)) };
        match suffer(&worn, &tolling, &Verdict::Hit { damage: 1.0, grace: 1.0 }).action {
            Action::Staggered { left, cause: Cause::Felled } => left,
            other => panic!("felled, not {other:?}"),
        }
    };
    assert_eq!(f64::from(struck(1.5)), (f64::from(struck(1.0)) * 1.5).round(), "Tolling: half again as long");
}

#[test]
fn blows_land_softer_on_a_fighter_above_three_quarters_of_its_health_with_crystal_skin() {
    let skin = Trim { hale_taken: 0.9, ..Trim::PLAIN };
    let struck = |health: f64| {
        let fighter = Fighter { health, health_max: 100.0, trim: skin, ..player_at(0.0, 0.0) };
        match judge(&blow(BlowKind::Swing(Stroke::Down)), &fighter) {
            Verdict::Hit { damage, .. } => damage,
            other => panic!("a hit, not {other:?}"),
        }
    };
    assert!((struck(80.0) - 9.0).abs() < 1e-9, "above three quarters");
    assert!((struck(75.0) - 10.0).abs() < 1e-9, "at three quarters, no longer");
    let mut guarded = armed(skin);
    let mut plain_guard = armed(Trim::PLAIN);
    for _ in 0..20 {
        guarded = step_fighter(&guarded, &guarding(0.0), &AROUND).0;
        plain_guard = step_fighter(&plain_guard, &guarding(0.0), &AROUND).0;
    }
    let chip = |fighter: &Fighter| match judge(&blow(BlowKind::Swing(Stroke::Down)), fighter) {
        Verdict::Blocked { damage, .. } => damage,
        other => panic!("blocked, not {other:?}"),
    };
    assert!((chip(&guarded) - chip(&plain_guard) * 0.9).abs() < 1e-9, "through a guard too");
}

#[test]
fn blows_land_softer_on_a_fighter_below_a_quarter_of_its_health_with_lattice_shell() {
    let shell = Trim { low_taken: 0.8, ..Trim::PLAIN };
    let struck = |health: f64| {
        let fighter = Fighter { health, health_max: 100.0, trim: shell, ..player_at(0.0, 0.0) };
        match judge(&blow(BlowKind::Swing(Stroke::Down)), &fighter) {
            Verdict::Hit { damage, .. } => damage,
            other => panic!("a hit, not {other:?}"),
        }
    };
    assert!((struck(20.0) - 8.0).abs() < 1e-9, "below a quarter");
    assert!((struck(25.0) - 10.0).abs() < 1e-9, "at a quarter, not yet");
    let low = |fighter: Fighter| Fighter { health: fighter.health_max * 0.2, ..fighter };
    let mut guarded = low(armed(shell));
    let mut plain_guard = low(armed(Trim::PLAIN));
    for _ in 0..20 {
        guarded = step_fighter(&guarded, &guarding(0.0), &AROUND).0;
        plain_guard = step_fighter(&plain_guard, &guarding(0.0), &AROUND).0;
    }
    let chip = |fighter: &Fighter| match judge(&blow(BlowKind::Swing(Stroke::Down)), fighter) {
        Verdict::Blocked { damage, .. } => damage,
        other => panic!("blocked, not {other:?}"),
    };
    assert!((chip(&guarded) - chip(&plain_guard) * 0.8).abs() < 1e-9, "through a guard too");
}

#[test]
fn unshaken_and_steady_lose_less_grace() {
    let open = Fighter { arms: SWORD, ..player_at(0.0, 0.0) };
    let lost = |trim: Trim, arms: Arms| {
        let fighter = Fighter { trim, arms, ..open };
        100.0 - suffer(&fighter, &blow(BlowKind::Swing(Stroke::Down)), &Verdict::Hit { damage: 1.0, grace: 20.0 }).grace
    };
    let trim = Trim { grace_taken: 1.0 / 1.15, drawn_grace_taken: 0.9, ..Trim::PLAIN };
    assert!((lost(Trim::PLAIN, SWORD) - 20.0).abs() < 1e-9);
    assert!((lost(trim, SWORD) - 20.0 / 1.15 * 0.9).abs() < 1e-9, "Unshaken, and Steady drawn");
    assert!((lost(trim, combat::arms::BARE_HANDS) - 20.0 / 1.15).abs() < 1e-9, "Steady only while drawn");
}

#[test]
fn a_trim_crosses_with_its_fighter_to_the_bit() {
    let trim =
        Trim { dodge_grace: 1.5, hit_grace: 3.0, kill_grace: 25.0, kill_reload: true, on_low: 1.3, ..Trim::PLAIN };
    let fighter = armed(trim);
    let floats: [f64; FIGHTER_FLOATS] = fighter.to_floats();
    assert_eq!(Fighter::from_floats(&floats), fighter);
    let mut broken = floats;
    broken[FIGHTER_FLOATS - combat::trim::TRIM_FLOATS] = f64::NAN;
    assert_eq!(Fighter::from_floats(&broken).trim.dodge_grace, 1.0, "a factor that is not a number trims nothing");
}

#[test]
fn every_number_of_a_trim_crosses_to_its_own_place() {
    // Each number distinct, so two swapped in packing or unpacking would not cross back the same.
    let mut numbers = [0.0; combat::trim::TRIM_FLOATS];
    for (nth, number) in numbers.iter_mut().enumerate() {
        *number = 1.0 + 0.01 * (nth as f64 + 1.0);
    }
    // The kill's reload is a flag, before the guard's least arc.
    numbers[combat::trim::TRIM_FLOATS - 2] = 1.0;
    let trim = Trim::from_floats(&numbers);
    assert_eq!(trim.to_floats(), numbers);
    assert!(trim.kill_reload);
    assert_eq!(trim.guard_arc, numbers[combat::trim::TRIM_FLOATS - 1]);
}

#[test]
fn a_fighter_seen_at_a_glance_reads_as_untrimmed() {
    let seen = Fighter::from_glance(&armed(Trim { dodge_grace: 1.5, ..Trim::PLAIN }).glance());
    assert_eq!(seen.trim, Trim::PLAIN);
}

#[test]
fn a_trims_least_arc_widens_a_guard_and_its_parry_as_broad_guard_does() {
    use combat::tiers::GUARD;
    let greatsword = Arms { melee: WeaponClass::Greatsword, ranged: None, off_hand: OffHand::Empty };
    let raised = |trim: Trim, window: u32| Fighter {
        arms: greatsword,
        trim,
        action: Action::Guard { elapsed: 0, window },
        ..player_at(0.0, 0.0)
    };
    // A blow from 70 degrees off its aim: past a Balanced guard's 60, within a shield's 80.
    let aside = 70.0_f64.to_radians();
    let from = Blow { from: [libm::sin(aside) * 1.5, -libm::cos(aside) * 1.5], ..blow(BlowKind::Swing(Stroke::Down)) };
    let broad = Trim { guard_arc: GUARD[2].0, ..Trim::PLAIN };
    assert!(matches!(judge(&from, &raised(Trim::PLAIN, 0)), Verdict::Hit { .. }), "a blade's guard misses it");
    assert!(matches!(judge(&from, &raised(broad, 0)), Verdict::Blocked { .. }), "a shield's arc blocks it");
    assert!(matches!(judge(&from, &raised(broad, 15)), Verdict::Parried), "and parries it, as a shield's guard does");
    let (arc, through, share) = raised(broad, 0).guard();
    assert_eq!((arc, through, share), (GUARD[2].0, GUARD[1].1, GUARD[1].2), "only the arc: a blade's chip and cost");
    let crossed = Fighter::from_floats(&raised(broad, 0).to_floats());
    assert_eq!(crossed.trim.guard_arc, GUARD[2].0, "and it crosses with its fighter");
}
