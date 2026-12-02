use super::*;
use crate::arms::{Arms, OffHand, Ranged, WeaponClass};

const fn arms(melee: WeaponClass, off_hand: OffHand) -> Arms {
    Arms { melee, ranged: None, off_hand }
}

#[test]
fn every_melee_loadout_has_its_tiers_and_bare_fists_none() {
    use OffHand::{Empty, Shield, Weapon};
    use WeaponClass::{Axe, Dagger, Flail, Greatsword, Mace, Staff, Sword, Warhammer};
    let loadouts = [
        (Sword, Shield),
        (Dagger, Shield),
        (Mace, Shield),
        (Dagger, Weapon),
        (Sword, Weapon),
        (Mace, Weapon),
        (Sword, Empty),
        (Mace, Empty),
        (Flail, Empty),
        (Staff, Empty),
        (Axe, Empty),
        (Greatsword, Empty),
        (Warhammer, Empty),
    ];
    for (melee, left) in loadouts {
        assert!(melee_tiers(arms(melee, left)).is_some(), "{melee:?} with {left:?}");
    }
    assert_eq!(melee_tiers(arms(Sword, OffHand::Torch)), melee_tiers(arms(Sword, Empty)), "a torch is a free hand");
    assert_eq!(melee_tiers(arms(WeaponClass::Fists, Empty)), None);
    assert_eq!(melee_tiers(arms(Dagger, Empty)), None, "no loadout holds one dagger");
}

#[test]
fn every_one_of_the_owners_72_picks_stands_as_made() {
    use OffHand::{Empty, Shield, Weapon};
    use Tier::{Balanced, High, Low, VeryHigh};
    use WeaponClass::{Axe, Dagger, Flail, Greatsword, Mace, Staff, Sword, Warhammer};
    // Damage, Speed, Reach, Mitigation, as the owner picked them for each Melee loadout.
    let melee = [
        ("Sword & Shield", Sword, Shield, [Balanced, Balanced, High, High]),
        ("Dagger & Shield", Dagger, Shield, [Balanced, Balanced, Balanced, High]),
        ("Mace & Shield", Mace, Shield, [High, Low, High, High]),
        ("Double Daggers", Dagger, Weapon, [Low, High, Low, Balanced]),
        ("Double Swords", Sword, Weapon, [Balanced, Balanced, Balanced, Balanced]),
        ("Double Mace", Mace, Weapon, [Balanced, Low, High, Balanced]),
        ("Sword", Sword, Empty, [Balanced, Balanced, Balanced, Balanced]),
        ("Mace", Mace, Empty, [High, Low, High, Low]),
        ("Flail", Flail, Empty, [Balanced, High, High, Low]),
        ("Staff", Staff, Empty, [Balanced, High, VeryHigh, Balanced]),
        ("Great Axe", Axe, Empty, [VeryHigh, Low, High, Low]),
        ("Greatsword", Greatsword, Empty, [VeryHigh, Balanced, Balanced, Balanced]),
        ("Warhammer", Warhammer, Empty, [VeryHigh, Low, VeryHigh, Low]),
    ];
    for (name, class, left, [damage, speed, reach, mitigation]) in melee {
        let tiers = melee_tiers(arms(class, left)).expect(name);
        assert_eq!(tiers, MeleeTiers { damage, speed, reach, mitigation }, "{name}");
    }
    // Damage, Range, Ammo, Reload speed, for each Ranged loadout.
    let ranged = [
        (Ranged::Bow, [Balanced, High, High, Balanced]),
        (Ranged::Crossbow, [High, Balanced, Balanced, Low]),
        (Ranged::Pistolet, [VeryHigh, Low, Low, High]),
        (Ranged::DoublePistolet, [Low, Balanced, Balanced, Balanced]),
        (Ranged::Thunderlock, [Balanced, High, Low, Low]),
    ];
    for (weapon, [damage, range, ammo, reload]) in ranged {
        assert_eq!(ranged_tiers(weapon), RangedTiers { damage, range, ammo, reload }, "{weapon:?}");
    }
}

#[test]
fn a_balanced_swing_is_a_swords_today_and_speed_shortens_it() {
    assert_eq!(swing_ticks(Tier::Balanced), (18, 45));
    assert_eq!(swing_ticks(Tier::High), (14, 36));
    assert_eq!(swing_ticks(Tier::Low), (22, 54));
}

#[test]
fn a_stat_with_three_tiers_takes_its_highest_for_any_above() {
    assert_eq!(Tier::VeryHigh.of(AMMO), 30);
    assert_eq!(Tier::Low.of(BLOW), 10.0);
    assert_eq!(Tier::VeryHigh.of(BLOW), 24.0);
}

#[test]
fn a_shot_strikes_whole_up_close_and_half_past_its_range() {
    // A pistolet's range is Low: whole to 10 m, half by 25.
    assert_eq!(drop_off(Ranged::Pistolet, 4.0), 1.0);
    assert_eq!(drop_off(Ranged::Pistolet, 10.0), 1.0);
    assert!((drop_off(Ranged::Pistolet, 17.5) - 0.75).abs() < 1e-12, "half way down");
    assert_eq!(drop_off(Ranged::Pistolet, 25.0), 0.5);
    assert_eq!(drop_off(Ranged::Pistolet, 60.0), 0.5);
    // A bow's is High: still whole at 30 m.
    assert_eq!(drop_off(Ranged::Bow, 30.0), 1.0);
    assert_eq!(drop_off(Ranged::Bow, f64::NAN), 1.0, "a distance that is not a number is none flown");
}
