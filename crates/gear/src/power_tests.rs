use crate::power::{
    by_player, crew_level, crew_xp_for_level, crew_xp_level, foe_health_times, gap, level, on_player, slowed, to_next,
    xp_for_level, xp_level,
};

#[test]
fn xp_levels_a_player_to_twenty_and_no_further() {
    assert_eq!(xp_for_level(2), 1_000);
    assert_eq!(xp_for_level(3), 3_000);
    assert_eq!(xp_for_level(5), 10_000, "as quick as a ship's to 5");
    assert_eq!(xp_for_level(6), 16_500, "slower from there");
    assert_eq!(xp_for_level(20), 654_000);
    assert_eq!(xp_level(0), 1);
    assert_eq!(xp_level(999), 1);
    assert_eq!(xp_level(1_000), 2);
    assert_eq!(xp_level(653_999), 19);
    assert_eq!(xp_level(654_000), 20);
    assert_eq!(xp_level(u64::MAX), 20);
    let steps: Vec<u64> = (1..20).map(|level| xp_for_level(level + 1) - xp_for_level(level)).collect();
    assert!(steps.windows(2).all(|pair| pair[0] < pair[1]), "each level asks for more than the last: {steps:?}");
}

#[test]
fn a_ship_and_an_officer_climb_as_a_character_did() {
    assert_eq!(crew_xp_for_level(20), 190_000);
    assert_eq!((crew_xp_level(189_999), crew_xp_level(190_000)), (19, 20));
    assert_eq!(crew_level(190_000, 21), 21, "a ship's Prestige counts past 20 as a character's does");
}

#[test]
fn a_character_kept_before_the_slower_climb_keeps_its_level_and_its_way_to_the_next() {
    assert_eq!(slowed(0), 0);
    assert_eq!(slowed(3_000), xp_for_level(3), "level 3 just reached");
    // Halfway from 10 (45,000) to 11 (55,000) is halfway from 10 to 11 on the slower climb.
    assert_eq!(slowed(50_000), xp_for_level(10) + (xp_for_level(11) - xp_for_level(10)) / 2);
    assert_eq!(slowed(190_000 + 7_000), xp_for_level(20) + 7_000, "as far past 20, its Fruits growing on");
    for xp in [0, 999, 1_000, 44_999, 45_000, 189_999, 190_000, 400_000] {
        assert_eq!(xp_level(slowed(xp)), crew_xp_level(xp), "{xp}");
    }
}

#[test]
fn past_twenty_the_armours_prestige_sets_the_level_as_at_destiny_1s_launch() {
    let at_twenty = xp_for_level(20);
    assert_eq!(level(at_twenty - 1, 120), 19, "Prestige counts for nothing before level 20");
    assert_eq!(level(at_twenty, 20), 20);
    assert_eq!(level(at_twenty, 21), 21);
    assert_eq!(level(at_twenty, 60), 24, "four Rares at 15");
    assert_eq!(level(at_twenty, 108), 28, "four Legendaries at 27");
    assert_eq!(level(at_twenty, 111), 29, "three Legendaries and an Atheric at 30");
    assert_eq!(level(at_twenty, 120), 30);
    assert_eq!(level(at_twenty, 999), 30);
}

#[test]
fn a_blow_rises_with_attack_up_to_the_foes_level_and_falls_away_below_it() {
    let close = |left: f64, right: f64| (left - right).abs() < 1e-12;
    assert!(close(by_player(300, 20, 20), libm::pow(1.07, 20.0)), "300 reaches level 20");
    assert!(close(by_player(300, 25, 25), libm::pow(1.07, 25.0)), "a level 25 player reaches 5 further");
    assert!(close(by_player(300, 25, 30), libm::pow(1.07, 25.0) * 0.0), "but five below a foe strikes nothing");
    assert!(close(by_player(150, 20, 20), libm::pow(1.07, 10.0)), "150 reaches level 10");
    assert!(close(by_player(300, 20, 5), libm::pow(1.07, 5.0)), "a low foe takes only its own level's");
    assert!(close(by_player(300, 19, 20), libm::pow(1.07, 20.0) * 0.67));
    assert_eq!(by_player(300, 16, 20), 0.0, "four levels below, a player strikes nothing");
    assert_eq!(gap(30, 1), 1.0, "being above earns no bonus");
    assert_eq!([gap(9, 10), gap(8, 10), gap(7, 10)], [0.67, 0.56, 0.47]);
}

#[test]
fn a_matched_player_fells_a_foe_in_the_same_blows_at_every_level() {
    for foe_level in 1..=20_u8 {
        let attack = u32::from(foe_level) * 15;
        let share = by_player(attack, foe_level, foe_level) / foe_health_times(foe_level);
        assert!((share - 1.0).abs() < 1e-9, "level {foe_level}: {share}");
    }
}

#[test]
fn defense_meets_a_foes_level_and_a_player_below_it_is_struck_harder() {
    let close = |left: f64, right: f64| (left - right).abs() < 1e-12;
    assert!(close(on_player(900, 20, 20), 1.0), "Defense 900 meets level 20");
    assert!(close(on_player(450, 20, 20), libm::pow(1.07, 10.0)), "half of it, ten levels short");
    assert!(close(on_player(1_350, 28, 30), 1.5), "two levels below: half again");
    assert!(close(on_player(1_350, 10, 30), 2.0), "four or more below: double");
    assert!(close(on_player(0, 1, 0), 1.0), "a level 0 foe asks nothing of Defense");
}

#[test]
fn a_player_matched_to_a_foe_fells_it_in_the_tuned_blows_at_every_level() {
    use crate::power::{by_player, foe_health_times};
    for level in 1..=30_u8 {
        let attack = if level <= 20 { u32::from(level) * 15 } else { 300 };
        let blows = foe_health_times(level) / by_player(attack, level, level);
        assert!((blows - 1.0).abs() < 1e-9, "level {level}: {blows} times the tuned blows");
    }
}

#[test]
fn a_character_knows_how_far_it_is_to_its_next_level_and_its_next_fruit() {
    let mut character = crate::Character::starting();
    character.xp = xp_for_level(5) + 3_250;
    assert_eq!(character.to_next(), (0.5, 3_250), "halfway from 10,000 to 16,500");
    assert_eq!(character.fruit_growing(), None);
    character.xp = xp_for_level(20) + 40_000;
    assert_eq!(character.to_next(), (0.0, 21), "at 20, the next is Prestige's");
    assert_eq!(character.fruit_growing(), Some(0.0), "two Fruits grown, the third just begun");
    let past = xp_for_level(20) + 40_000;
    assert_eq!(to_next(past, 21), (0.0, 11), "21 just reached: none of the way from 21 to 32");
    assert_eq!(to_next(past, 26), (5.0 / 11.0, 6), "past 20, each level's way from where the last was reached");
    assert_eq!(to_next(past, 120), (1.0, 0), "at 30, full");
}

#[test]
fn a_save_kept_before_the_slower_climb_is_read_at_its_level_and_moved_once() {
    let mut old: serde_json::Value = serde_json::from_str(&crate::Character::starting().to_json()).expect("json");
    old["xp"] = 190_000.into();
    old.as_object_mut().expect("an object").remove("slower_climb");
    let read = crate::Character::from_json(&old.to_string()).expect("read");
    assert_eq!((read.level(), read.xp), (20, xp_for_level(20)));
    let again = crate::Character::from_json(&read.to_json()).expect("read again");
    assert_eq!(again.xp, read.xp, "moved once");
}
