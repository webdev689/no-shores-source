use super::*;
use fishing::act::Bite;

/// A line bitten by a hard fighter in a school and hooked at its bite, then 25 s of every button: Use held and let go
/// in turns, a snatch now and then, while the look sweeps across the water, as the page's own test runs it through
/// WebAssembly.
fn script() -> (Vec<f64>, Vec<[f64; 3]>) {
    let mut act = Act::new();
    act.tick(movement::TICK_SECONDS, Pressed { held: true, attack: false, yaw_deg: 10.0 });
    act.bitten_by(Bite { fight: 0.6, rest: [0.9, 1.7], speed: 1.4, wait_mult: 0.25, school: true, seed: 0x5eed });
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

/// The page's test runs the same script through WebAssembly and holds its numbers to these (`fishingRules.test.ts`).
#[test]
fn the_act_script_is_written_for_the_page() {
    let (start, steps) = script();
    let mut act = Act::from_numbers(&start).expect("an act");
    for [held, attack, yaw_deg] in &steps {
        act.tick(movement::TICK_SECONDS, Pressed { held: *held != 0.0, attack: *attack != 0.0, yaw_deg: *yaw_deg });
    }
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/fishing");
    std::fs::create_dir_all(folder).expect("the folder");
    let written = serde_json::json!({ "start": start, "steps": steps, "end": act.numbers() });
    std::fs::write(format!("{folder}/act_script.json"), written.to_string()).expect("written");
}

#[test]
fn the_ground_predicted_on_takes_a_cast_only_over_water() {
    crate::fighter_door::set_ground(&[]);
    let pond = course_pond().expect("the course lays a pond");
    let edge = [(pond.corners[0][0] + pond.corners[1][0]) / 2.0, pond.corners[0][1] - 1.0, 0.0];
    let south = core::f64::consts::PI;
    assert_eq!(fish_spot(edge, [south, 0.0], false, true), 0, "looking south over the pond");
    let no_water = u32::from(room::asks::answer_code(Err(gear::Refusal::NoWater)));
    assert_eq!(fish_spot(edge, [0.0, 0.0], false, true), no_water, "looking north, away");
    let nowhere = u32::from(room::asks::answer_code(Err(gear::Refusal::NoFishingHere)));
    assert_eq!(fish_spot(edge, [south, 0.0], true, true), nowhere, "a social space");
}

/// An act mid-fight with its fields by name, for the page's test to hold its reading of the numbers to
/// (`fishAct.test.ts`).
#[test]
fn the_acts_fields_are_written_for_the_page() {
    let (start, steps) = script();
    let mut act = Act::from_numbers(&start).expect("an act");
    for [held, attack, yaw_deg] in steps.iter().take(400) {
        act.tick(movement::TICK_SECONDS, Pressed { held: *held != 0.0, attack: *attack != 0.0, yaw_deg: *yaw_deg });
    }
    let fields = serde_json::json!({
        "numbers": act.numbers(),
        "phase": act.phase as u8, "ending": act.ended as u8, "clock": act.clock, "wind": act.wind,
        "throwM": act.throw_m, "castYaw": act.cast_yaw, "school": act.bite.school, "waitS": act.wait_s,
        "waitLeft": act.wait_left, "nibble": act.nibble, "tugLeft": act.tug_left, "fighting": act.fighting,
        "fishDeg": act.fish_deg, "darting": act.darting, "look": act.look, "onFish": act.on_fish,
        "reeling": act.reeling, "stamina": act.stamina, "tension": act.tension, "lineM": act.line_m,
        "fill": act.fill, "buck": act.buck,
    });
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/fishing");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/act_fields.json"), fields.to_string()).expect("written");
}

/// The schools the sea tells a player of beside the sea law's for their ship's place, for the page's test to hold its
/// own reading of the law to (`fishingRules.test.ts`): the room's told schools are the law's in open water.
#[test]
fn the_schools_told_at_sea_are_written_for_the_page() {
    assert!(crate::open_sea(crate::door_tests::TRAFFIC_SEA.as_bytes(), 6));
    let player = crate::room_join();
    assert_eq!(
        crate::input(player, &protocol::course_bytes(&[[450_000.0, 97_000.0], [340_000.0, 86_000.0]], 10)),
        crate::TAKEN
    );
    let mut found = None;
    for hour in 0..48_u32 {
        let minute = 29_891_220 + hour * 60;
        crate::set_minute(minute);
        crate::room_tick();
        let bytes = crate::snapshot(player);
        let message = protocol::wire::overlook::wire::root_as_from_room(&bytes).expect("a message");
        let snapshot = message.snapshot().expect("a snapshot");
        let ship = snapshot.ships().expect("ships").iter().find(|ship| ship.player() == player).expect("theirs");
        let told: Vec<f64> = snapshot.schools().map(|schools| schools.iter().collect()).unwrap_or_default();
        if !told.is_empty() {
            found = Some((minute, [ship.x(), ship.y()], told));
            break;
        }
    }
    let (minute, [x, y], told) = found.expect("a school within reach in two days of hours");
    let world_s = sky::clock::world_seconds(f64::from(minute) * 60_000.0);
    let law: Vec<[f64; 2]> = fishing::schools::near(x, y, fishing::schools::TOLD_M, world_s)
        .iter()
        .map(|school| [school.x, school.y])
        .collect();
    for pair in told.chunks_exact(2) {
        assert!(law.contains(&[pair[0], pair[1]]), "told {pair:?} is the law's");
    }
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/fishing");
    std::fs::create_dir_all(folder).expect("the folder");
    let written = serde_json::json!({ "x": x, "y": y, "worldS": world_s, "told": told, "law": law });
    std::fs::write(format!("{folder}/schools_told.json"), written.to_string()).expect("written");
}

#[test]
fn the_test_ground_lays_no_pond_so_its_room_takes_no_cast() {
    use crate::{furnish, gear, open, room_join, room_tick, with_open};
    let floats = |numbers: &[f64]| numbers.iter().flat_map(|value| value.to_le_bytes()).collect::<Vec<u8>>();
    assert!(open(&floats(&[0.0, 10.0])));
    assert!(furnish(&floats(&[7.0, 15.0])), "the Test Ground's course, its stall at (7, 15)");
    let player = room_join();
    let mut character = gear::Character::starting();
    character.take_rod();
    assert!(crate::gear_door::restore_character(player, character.to_json().as_bytes()));
    let pond = course_pond().expect("the tests' pond");
    let body = |player| {
        with_open(|opened| match opened {
            crate::Opened::Land { room, .. } => room.player(player).map(|found| found.fighter.body),
            _ => None,
        })
        .flatten()
        .expect("standing")
    };
    // Walk east and south to the middle of where the tests' pond's north edge would be, then look over it and cast.
    let mut sequence = 0;
    let mut send = |rod: u8, forward: f64, yaw: f64| {
        sequence += 1;
        let controls = movement::Controls { forward, yaw, ..movement::Controls::default() };
        let intent = combat::Intent { controls, ..combat::Intent::default() };
        let bytes = protocol::input_bytes(&room::Input { sequence, intent, rod, ..room::Input::default() });
        assert_eq!(crate::input(player, &bytes), 0);
        room_tick();
    };
    let (east, south) = (core::f64::consts::FRAC_PI_2, core::f64::consts::PI);
    while body(player).x < (pond.corners[0][0] + pond.corners[1][0]) / 2.0 {
        send(0, 1.0, east);
    }
    while body(player).y < pond.corners[0][1] - 2.0 {
        send(0, 1.0, south);
    }
    send(room::angling::ROD_HELD, 0.0, south);
    for _ in 0..room::GEAR_EVERY_TICKS {
        room_tick();
    }
    let told = gear(player);
    let answer = protocol::wire::overlook::wire::root_as_from_room(&told).unwrap().gear().unwrap().answer();
    assert_eq!(answer, room::asks::answer_code(Err(gear::Refusal::NoWater)), "no water drawn, none fished");
}
