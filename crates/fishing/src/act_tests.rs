use super::*;
use crate::tuning::{wait_mult, wrap_degrees, zone_deg};

const TICK: f64 = 1.0 / 60.0;

fn idle(yaw_deg: f64) -> Pressed {
    Pressed { held: false, attack: false, yaw_deg }
}

fn held(yaw_deg: f64) -> Pressed {
    Pressed { held: true, attack: false, yaw_deg }
}

/// An act whose wind was held `seconds` and let go looking along `yaw_deg`, its line flown and its fish set.
fn cast(seconds: f64, yaw_deg: f64, bite: Bite) -> Act {
    let mut act = Act::new();
    let ticks = (seconds / TICK).round() as usize;
    for _ in 0..ticks {
        act.tick(TICK, held(yaw_deg));
    }
    act.tick(TICK, idle(yaw_deg));
    act.bitten_by(bite);
    while act.phase == Phase::Fly {
        act.tick(TICK, idle(yaw_deg));
    }
    act
}

/// Ticks idle until the bite, then strikes.
fn hooked(bite: Bite) -> Act {
    let mut act = cast(1.0, 0.0, bite);
    while act.phase == Phase::Wait {
        act.tick(TICK, idle(0.0));
    }
    assert_eq!(act.phase, Phase::Tug);
    act.tick(TICK, Pressed { attack: true, ..idle(0.0) });
    act
}

#[test]
fn the_wind_held_sets_the_throw() {
    for (seconds, metres) in [(0.3, 3.0), (0.9, 7.5), (1.5, 12.0), (3.0, 12.0)] {
        let act = cast(seconds, 30.0, Bite::default());
        assert!((act.throw_m - metres).abs() < 0.15, "{seconds} s threw {}", act.throw_m);
        assert!((act.cast_yaw - 30.0).abs() < 1e-9);
    }
}

#[test]
fn the_rod_drawn_back_points_where_the_look_does() {
    let mut act = Act::new();
    for yaw in [90.0, 120.0] {
        act.tick(TICK, held(yaw));
        assert_eq!(act.phase, Phase::Wind);
        assert!((act.cast_yaw - yaw).abs() < 1e-9, "drawn back looking {yaw}, the rod points {}", act.cast_yaw);
    }
}

#[test]
fn the_line_waits_in_the_air_until_the_room_says_what_bites() {
    let mut act = Act::new();
    act.tick(TICK, idle(0.0));
    for _ in 0..120 {
        act.tick(TICK, idle(0.0));
    }
    assert_eq!(act.phase, Phase::Fly);
    act.bitten_by(Bite::default());
    act.tick(TICK, idle(0.0));
    assert_eq!(act.phase, Phase::Wait);
}

#[test]
fn the_wait_runs_by_the_hour_and_the_weather() {
    assert!((wait_mult(false, false) - 1.0).abs() < 1e-12);
    assert!((wait_mult(true, false) - 0.5).abs() < 1e-12, "dawn and dusk halve it");
    assert!((wait_mult(false, true) - 2.0).abs() < 1e-12, "a storm doubles it");
    for seed in 0..200 {
        let plain = cast(1.0, 0.0, Bite { seed, ..Bite::default() });
        let stormy = cast(1.0, 0.0, Bite { seed, wait_mult: 2.0, ..Bite::default() });
        let dawn = cast(1.0, 0.0, Bite { seed, wait_mult: 0.5, ..Bite::default() });
        assert!((5.0..=30.0).contains(&plain.wait_s), "{}", plain.wait_s);
        assert!((stormy.wait_s - 2.0 * plain.wait_s).abs() < 1e-9);
        assert!((dawn.wait_s - 0.5 * plain.wait_s).abs() < 1e-9);
    }
}

#[test]
fn a_strike_at_a_nibble_spooks_the_fish_and_the_wait_runs_longer() {
    let seed = (0..100).find(|&seed| cast(1.0, 0.0, Bite { seed, ..Bite::default() }).nibbles > 0).unwrap();
    let mut act = cast(1.0, 0.0, Bite { seed, ..Bite::default() });
    while act.nibble <= 0.0 {
        act.tick(TICK, idle(0.0));
        assert_eq!(act.phase, Phase::Wait, "a nibble comes before the bite");
    }
    let before = act.wait_left;
    act.tick(TICK, Pressed { attack: true, ..idle(0.0) });
    assert_eq!(act.spooks, 1);
    assert!((act.wait_left - (before - TICK + 3.0)).abs() < 1e-9);
    assert_eq!(act.nibble, 0.0, "the nibble under way ends");
    assert_eq!(act.phase, Phase::Wait);
}

#[test]
fn the_float_dips_at_each_nibble() {
    let seed = (0..100).find(|&seed| cast(1.0, 0.0, Bite { seed, ..Bite::default() }).nibbles == 3).unwrap();
    let mut act = cast(1.0, 0.0, Bite { seed, ..Bite::default() });
    let mut dips = 0;
    let mut dipping = false;
    while act.phase == Phase::Wait {
        act.tick(TICK, idle(0.0));
        if act.nibble > 0.3 && !dipping {
            dips += 1;
        }
        dipping = act.nibble > 0.3;
    }
    assert!(dips >= 2, "three nibbles dip the float, overlapping ones as one: {dips}");
}

#[test]
fn a_bite_not_struck_is_missed() {
    let mut act = cast(1.0, 0.0, Bite::default());
    while !act.done() {
        act.tick(TICK, idle(0.0));
    }
    assert_eq!(act.ended, Ended::Missed);
}

#[test]
fn a_small_fish_comes_straight_in() {
    let mut act = hooked(Bite { fight: 0.1, ..Bite::default() });
    assert_eq!(act.phase, Phase::Haul);
    assert!(!act.fighting);
    let mut ticks = 0;
    while !act.done() {
        act.tick(TICK, idle(0.0));
        ticks += 1;
    }
    assert_eq!(act.ended, Ended::Landed);
    assert!((ticks as f64 * TICK - 1.2).abs() < 0.05, "{ticks}");
}

#[test]
fn the_catch_zone_widens_with_the_level_from_five_degrees_to_eight() {
    assert!((zone_deg(0) - 5.0).abs() < 1e-12);
    assert!((zone_deg(50) - 6.5).abs() < 1e-12);
    assert!((zone_deg(100) - 8.0).abs() < 1e-12);
    assert!((zone_deg(200) - 8.0).abs() < 1e-12, "past the highest level it widens no more");
    // A look held 6.5 degrees off the fish is off it for a Novice and on it for a Master.
    for (zone, on) in [(zone_deg(0), false), (zone_deg(100), true)] {
        let mut act = hooked(Bite { fight: 0.8, zone, ..Bite::default() });
        act.tick(TICK, held(act.cast_yaw + act.fish_deg + 6.5));
        assert_eq!(act.on_fish, on, "zone {zone}");
    }
}

#[test]
fn a_master_lands_more_fighters_than_a_novice_with_the_same_unsteady_look() {
    // The look sways 6 degrees either way of the fish: a Master's zone keeps it on, a Novice's loses it.
    let landed = |zone: f64| {
        (0..20)
            .filter(|&seed| {
                let mut act = hooked(Bite { fight: 0.8, seed, zone, ..Bite::default() });
                let mut step = 0_u32;
                while !act.done() {
                    let sway = if step % 40 < 20 { 6.0 } else { -6.0 };
                    act.tick(TICK, held(act.cast_yaw + act.fish_deg + sway));
                    step += 1;
                }
                act.ended == Ended::Landed
            })
            .count()
    };
    assert!(landed(zone_deg(100)) > landed(zone_deg(0)));
}

#[test]
fn a_fighter_reeled_with_the_look_on_it_tires_and_comes_in() {
    for seed in 0..20 {
        let mut act = hooked(Bite { fight: 0.8, seed, ..Bite::default() });
        assert!(act.fighting);
        while !act.done() {
            let on = act.cast_yaw + act.fish_deg;
            act.tick(TICK, held(on));
        }
        assert_eq!(act.ended, Ended::Landed, "seed {seed} after {} s", act.haul_s);
        assert!(act.haul_s < 25.0);
    }
}

#[test]
fn a_fighter_reeled_off_the_look_slips_the_hook() {
    let mut act = hooked(Bite { fight: 0.6, ..Bite::default() });
    while !act.done() {
        let off = wrap_degrees(act.cast_yaw + act.fish_deg + 90.0);
        act.tick(TICK, held(off));
    }
    assert_eq!(act.ended, Ended::Slipped);
    assert!(act.tension >= 1.0);
}

#[test]
fn a_fight_never_reeled_is_lost_after_25_seconds() {
    let mut act = hooked(Bite { fight: 0.6, ..Bite::default() });
    while !act.done() {
        act.tick(TICK, idle(0.0));
    }
    assert_eq!(act.ended, Ended::Slow);
    assert!((act.haul_s - 25.0).abs() < 0.05);
}

#[test]
fn an_act_crosses_the_wire_whole_and_runs_on_alike() {
    let mut act = hooked(Bite { fight: 0.7, seed: 99, ..Bite::default() });
    for step in 0..300 {
        act.tick(TICK, Pressed { held: step % 3 != 0, attack: step % 50 == 0, yaw_deg: f64::from(step) * 0.1 });
    }
    let numbers = act.numbers();
    assert_eq!(numbers.len(), NUMBERS);
    let mut copy = Act::from_numbers(&numbers).unwrap();
    assert_eq!(copy.numbers(), numbers);
    for step in 0..300 {
        let pressed = Pressed { held: step % 2 == 0, attack: false, yaw_deg: act.cast_yaw + act.fish_deg };
        act.tick(TICK, pressed);
        copy.tick(TICK, pressed);
    }
    assert_eq!(copy.numbers(), act.numbers());
    assert!(Act::from_numbers(&numbers[1..]).is_none());
}

#[test]
fn put_away_ends_the_act() {
    let mut act = cast(1.0, 0.0, Bite::default());
    act.put_away();
    assert!(act.done());
    assert_eq!(act.ended, Ended::PutAway);
}
