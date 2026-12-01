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
fn the_owners_picks_stand_as_made() {
    use Tier::{Balanced, High, Low, VeryHigh};
    let warhammer = melee_tiers(arms(WeaponClass::Warhammer, OffHand::Empty)).expect("a loadout");
    assert_eq!(warhammer, MeleeTiers { damage: VeryHigh, speed: Low, reach: VeryHigh, mitigation: Low });
    let daggers = melee_tiers(arms(WeaponClass::Dagger, OffHand::Weapon)).expect("a loadout");
    assert_eq!(daggers, MeleeTiers { damage: Low, speed: High, reach: Low, mitigation: Balanced });
    let pistolet = ranged_tiers(Ranged::Pistolet);
    assert_eq!(pistolet, RangedTiers { damage: VeryHigh, range: Low, ammo: Low, reload: High });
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
