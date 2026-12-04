use super::*;
use fishing::Bite;

/// A line bitten by a hard fighter and hooked at its bite, then 25 s of every button: Use held and let go in turns, a
/// snatch now and then, while the look sweeps across the water, as the page's own test runs it through WebAssembly.
fn script() -> (Vec<f64>, Vec<[f64; 3]>) {
    let mut act = Act::new();
    act.tick(movement::TICK_SECONDS, Pressed { held: true, attack: false, yaw_deg: 10.0 });
    act.tick(movement::TICK_SECONDS, Pressed { held: false, attack: false, yaw_deg: 10.0 });
    act.bitten_by(Bite { fight: 0.6, rest: [0.9, 1.7], speed: 1.4, wait_mult: 0.25, zone: 6.5, seed: 0x5eed });
    while act.phase != fishing::Phase::Tug {
        act.tick(movement::TICK_SECONDS, Pressed { held: false, attack: false, yaw_deg: 10.0 });
    }
    act.tick(movement::TICK_SECONDS, Pressed { held: false, attack: true, yaw_deg: 10.0 });
    let mut steps = Vec::new();
    for tick in 0..1500_u32 {
        let held = tick % 50 < 41;
        let attack = tick % 97 == 3;
        steps.push([f64::from(u8::from(held)), f64::from(u8::from(attack)), f64::from(tick % 120) * 0.41 - 14.5]);
    }
    (act.numbers(), steps)
}

fn bytes(numbers: &[f64]) -> Vec<u8> {
    numbers.iter().flat_map(|number| number.to_le_bytes()).collect()
}

#[test]
fn the_door_steps_an_act_as_the_crate_does() {
    let (start, steps) = script();
    let mut through_door = start.clone();
    let mut act = Act::from_numbers(&start).expect("an act");
    for [held, attack, yaw_deg] in &steps {
        let mut asked = through_door.clone();
        asked.extend([*held, *attack, *yaw_deg]);
        through_door = fish_step(&bytes(&asked));
        act.tick(movement::TICK_SECONDS, Pressed { held: *held != 0.0, attack: *attack != 0.0, yaw_deg: *yaw_deg });
        assert_eq!(through_door, act.numbers());
    }
    assert!(act.haul_s > 1.0, "the script fights the fish: {act:?}");
    assert_eq!(fish_step(&bytes(&[1.0, 0.0, 0.0])).len(), fishing::act::NUMBERS, "a fresh act");
    assert!(fish_step(&bytes(&[1.0, 2.0])).is_empty());
}

/// The page's test runs the same script through WebAssembly and holds its numbers to these (`fishingRules.test.ts`),
/// with an act mid-fight's fields by name for its reading of the numbers (`fishAct.test.ts`).
#[test]
fn the_act_script_and_fields_the_door_writes_them_for_the_browser() {
    let (start, steps) = script();
    let mut act = Act::from_numbers(&start).expect("an act");
    let mut fields = serde_json::Value::Null;
    for (tick, [held, attack, yaw_deg]) in steps.iter().enumerate() {
        act.tick(movement::TICK_SECONDS, Pressed { held: *held != 0.0, attack: *attack != 0.0, yaw_deg: *yaw_deg });
        if tick == 400 {
            fields = serde_json::json!({
                "numbers": act.numbers(),
                "phase": act.phase as u8, "ending": act.ended as u8, "clock": act.clock, "wind": act.wind,
                "throwM": act.throw_m, "castYaw": act.cast_yaw, "zone": act.bite.zone, "waitS": act.wait_s,
                "waitLeft": act.wait_left, "nibble": act.nibble, "tugLeft": act.tug_left, "fighting": act.fighting,
                "fishDeg": act.fish_deg, "darting": act.darting, "look": act.look, "onFish": act.on_fish,
                "reeling": act.reeling, "stamina": act.stamina, "tension": act.tension, "lineM": act.line_m,
                "fill": act.fill, "buck": act.buck,
            });
        }
    }
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/fishing");
    std::fs::create_dir_all(folder).expect("the folder");
    let written = serde_json::json!({ "start": start, "steps": steps, "end": act.numbers() });
    std::fs::write(format!("{folder}/act_script.json"), written.to_string()).expect("written");
    std::fs::write(format!("{folder}/act_fields.json"), fields.to_string()).expect("written");
}

#[test]
fn a_sea_islands_ground_predicted_on_takes_a_cast_only_where_the_look_meets_its_sea() {
    // Land a metre up west of x = 10, the sea's floor two metres down east of it.
    let heights: Vec<f64> = (0..400).map(|cell| if cell % 20 < 10 { 1.0 } else { -2.0 }).collect();
    let grid: Vec<f64> = [0.0, 0.0, 1.0, 20.0, 20.0].into_iter().chain(heights).collect();
    assert!(crate::fighter_door::set_heights(&bytes(&grid)));
    let (east, west) = (core::f64::consts::FRAC_PI_2, -core::f64::consts::FRAC_PI_2);
    let shore = [8.5, 10.0, 1.0];
    assert!(sea_spot(shore, [east, 0.0], true), "looking east over the sea");
    assert!(!sea_spot(shore, [west, 0.0], true), "looking west, inland");
    assert!(!sea_spot(shore, [east, 0.0], false), "a deck's grid has no sea under it");
    assert_eq!(fishing_sea(8.5, 10.0, 1.0, east, 0.0, 1), 1);
    crate::fighter_door::set_ground(&[]);
    assert!(!sea_spot(shore, [east, 0.0], true), "open ground holds no sea");
}

#[test]
fn a_look_off_a_decks_rail_meets_the_sea_and_one_along_it_the_deck() {
    let sloop = crate::deck_door::sloop_deck();
    let [helm_x, helm_y] = sloop.helm;
    assert_eq!(fishing_deck(0, helm_x, helm_y, 0.0), 0, "along the deck to the bow, over its boards");
    let starboard = sloop.bounds[1][0];
    assert_eq!(fishing_deck(0, starboard - 0.3, helm_y, core::f64::consts::FRAC_PI_2), 1, "over the starboard rail");
    assert_eq!(
        fishing_deck(99, starboard - 0.3, helm_y, core::f64::consts::FRAC_PI_2),
        1,
        "a hull past the last is a sloop"
    );
}
