use super::*;
use crate::catch::Waters;

#[test]
fn nineteen_kinds_each_named_once_with_sound_numbers() {
    assert_eq!(fish().len(), 19);
    let mut names: Vec<&str> = fish().iter().map(|kind| kind.name.as_str()).collect();
    names.sort_unstable();
    names.dedup();
    assert_eq!(names.len(), 19);
    for kind in fish() {
        assert!((0.0..=1.0).contains(&kind.fight), "{}", kind.id);
        assert!(kind.rest[0] > 0.0 && kind.rest[0] <= kind.rest[1], "{}", kind.id);
        assert!(kind.size[0] > 0.0 && kind.size[0] < kind.size[1], "{}", kind.id);
        assert!(weight_of(&kind.rarity) > 0, "{}", kind.id);
    }
}

#[test]
fn a_climate_names_its_band() {
    assert_eq!(Band::of_climate("tundra"), Band::Cold);
    assert_eq!(Band::of_climate("highland"), Band::Cold);
    assert_eq!(Band::of_climate("steppe"), Band::Cold);
    assert_eq!(Band::of_climate("swamp"), Band::Mild);
    assert_eq!(Band::of_climate("temperate-coast"), Band::Mild);
    assert_eq!(Band::of_climate("rainforest"), Band::Warm);
    assert_eq!(Band::of_climate("savanna"), Band::Warm);
    assert_eq!(Band::of_climate(""), Band::Mild);
}

#[test]
fn the_gilded_albacore_bites_only_in_a_school_and_the_marlin_only_in_a_storm() {
    let albacore = fish().iter().find(|kind| kind.id == "gilded_albacore").unwrap();
    let marlin = fish().iter().find(|kind| kind.id == "storm_marlin").unwrap();
    let deck = Waters { place: Place::Deck, band: Band::Mild, night: false, storm: false, school: false };
    assert!(!albacore.bites(&deck));
    assert!(albacore.bites(&Waters { school: true, ..deck }));
    assert!(!marlin.bites(&deck));
    assert!(marlin.bites(&Waters { storm: true, ..deck }));
    assert!(!marlin.bites(&Waters { storm: true, place: Place::Shore, ..deck }));
}
