use super::*;
use crate::fish::{Band, Place};

/// SplitMix64 draws from a seed, for many rolls.
fn draws(seed: u64) -> impl FnMut() -> f64 {
    let mut state = seed;
    move || {
        state = state.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut mixed = state;
        mixed = (mixed ^ (mixed >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        mixed = (mixed ^ (mixed >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        ((mixed ^ (mixed >> 31)) >> 11) as f64 / (1_u64 << 53) as f64
    }
}

fn names(waters: &Waters) -> Vec<&'static str> {
    biting(waters).into_iter().map(|number| fish()[number].name.as_str()).collect()
}

#[test]
fn each_kind_bites_only_where_when_and_in_the_weather_it_bites() {
    let shore = |band| Waters { place: Place::Shore, band, night: false, storm: false, school: false };
    assert_eq!(names(&shore(Band::Cold)), ["Grey Char", "Frostjaw Cod", "Ice Pike", "Pale Sturgeon"]);
    assert_eq!(names(&shore(Band::Mild)), ["Saltmere Herring", "Copper Bream", "Mud Eel", "Ghost Carp"]);
    assert_eq!(names(&shore(Band::Warm)), ["Sandfin Mullet", "Reef Snapper", "Parrot Wrasse", "Sunscale Grouper"]);
    let night = Waters { night: true, ..shore(Band::Warm) };
    assert!(names(&night).contains(&"Moonscale Eel"));
    let deck = Waters { place: Place::Deck, ..shore(Band::Cold) };
    assert_eq!(names(&deck), ["Silver Mackerel", "Bluefin Bonito", "Pale Swordfish"]);
    let every = Waters { night: true, storm: true, school: true, ..deck };
    assert_eq!(
        names(&every),
        [
            "Silver Mackerel",
            "Bluefin Bonito",
            "Lantern Squid",
            "Pale Swordfish",
            "Gilded Albacore",
            "Moonscale Eel",
            "Storm Marlin"
        ]
    );
}

#[test]
fn a_roll_lands_only_on_a_kind_that_bites_there_in_its_size() {
    let waters = Waters { place: Place::Shore, band: Band::Cold, night: false, storm: false, school: false };
    let allowed = biting(&waters);
    let mut draw = draws(3);
    for _ in 0..2000 {
        match roll(&waters, &mut draw) {
            Some(Catch::Fish { kind, size_cm, trophy }) => {
                assert!(allowed.contains(&usize::from(kind)));
                let [least, most] = fish()[usize::from(kind)].size;
                if trophy {
                    assert!(f64::from(size_cm) >= most.round());
                } else {
                    assert!((least.round()..=most.round()).contains(&f64::from(size_cm)));
                }
            }
            Some(Catch::Weapon) => {}
            None => panic!("something always bites from a shore"),
        }
    }
}

#[test]
fn one_catch_in_40_is_a_weapon_and_one_fish_in_50_a_trophy() {
    let waters = Waters { place: Place::Deck, band: Band::Mild, night: false, storm: false, school: false };
    let mut draw = draws(11);
    let rolls = 40_000;
    let (mut weapons, mut trophies, mut fishes) = (0, 0, 0);
    for _ in 0..rolls {
        match roll(&waters, &mut draw) {
            Some(Catch::Weapon) => weapons += 1,
            Some(Catch::Fish { trophy, .. }) => {
                fishes += 1;
                trophies += usize::from(trophy);
            }
            None => {}
        }
    }
    let weapon_share = f64::from(weapons) / f64::from(rolls);
    let trophy_share = trophies as f64 / f64::from(fishes);
    assert!((weapon_share - 1.0 / 40.0).abs() < 0.004, "{weapon_share}");
    assert!((trophy_share - 1.0 / 50.0).abs() < 0.004, "{trophy_share}");
}

#[test]
fn a_rarer_kind_bites_more_seldom() {
    let waters = Waters { place: Place::Shore, band: Band::Mild, night: false, storm: false, school: false };
    let mut draw = draws(5);
    let mut counts = [0_u32; 19];
    for _ in 0..20_000 {
        if let Some(Catch::Fish { kind, .. }) = roll(&waters, &mut draw) {
            counts[usize::from(kind)] += 1;
        }
    }
    let [herring, bream, eel, carp] = [counts[4], counts[5], counts[6], counts[7]];
    assert!(herring > eel && bream > eel && eel > carp && carp > 0, "{counts:?}");
}

#[test]
fn a_weapon_comes_straight_in_and_a_fish_fights_by_its_kind_a_schools_the_harder() {
    let weapon = bite_of(Catch::Weapon, true);
    assert!(weapon.fight < crate::tuning::SMALL_FIGHT);
    let pike = bite_of(Catch::Fish { kind: 2, size_cm: 60, trophy: false }, false);
    assert!((pike.fight - 0.55).abs() < 1e-12);
    let schooled = bite_of(Catch::Fish { kind: 2, size_cm: 60, trophy: false }, true);
    assert!((schooled.fight - 0.8).abs() < 1e-12);
}

#[test]
fn a_trophy_is_bigger_than_any_ordinary_catch_of_its_kind_rounds_to() {
    let waters = Waters { place: Place::Shore, band: Band::Cold, night: false, storm: false, school: false };
    // Not a weapon, the first kind that bites, a trophy, and the least a trophy's size can draw.
    let mut sequence = [0.5, 0.0, 0.0, 0.0].into_iter();
    let Some(Catch::Fish { kind, size_cm, trophy }) = roll(&waters, || sequence.next().unwrap_or(0.0)) else {
        panic!("a fish");
    };
    let most = fish()[usize::from(kind)].size[1];
    assert!(trophy);
    assert!(f64::from(size_cm) > most.round(), "{size_cm} cm over the biggest ordinary {most} cm");
}
