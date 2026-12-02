//! An item's fight numbers: a weapon's are its loadout's tiers as combat swings or shoots it, its traits move them as
//! they trim a player wearing it, and armour has only its trim.

use super::*;
use crate::foes::Foe;
use crate::perks::trim_of;
use crate::power::PLAYER_HARM;
use crate::{FighterId, Room};
use combat::arms::{WeaponClass, weapon};
use combat::{Blow, BlowKind, CombatInput, Happening, Intent, Surroundings, step_fighter};
use gear::{At, Item, Rarity, Slot};
use std::collections::BTreeMap;

const NONE: [&str; 0] = [];

#[test]
fn a_sword_fights_by_its_balanced_tiers() {
    let (sword, trim) = stats(Kind::Sword, NONE);
    let held = weapon(WeaponClass::Sword);
    assert_eq!(trim, Trim::PLAIN);
    assert_eq!(sword.loadout, Loadout::Melee);
    assert_eq!([sword.impact, sword.hit_grace], [21.0, 0.0], "a Balanced blow, and a plain blade mends nothing");
    assert_eq!(sword.reach, combat::strike::stroke_reach(loadout_arms(Kind::Sword), Stroke::DownLeft, true));
    assert!((sword.reach - (2.0 + combat::tuning::BODY_RADIUS)).abs() < 1e-12, "Balanced reach, to a body's middle");
    assert_eq!(sword.grace, held.weight * GRACE_PER_WEIGHT, "a blow's Grace stays its class's");
    assert_eq!(sword.rate, 1.0 / 0.75, "a Balanced swing");
    assert!((sword.seconds - 0.75).abs() < 1e-12, "the swing's seconds, as the page shows them");
    assert!((sword.mitigation - 0.8).abs() < 1e-12, "a Balanced guard stops four fifths");
    assert_eq!(sword.tiers, [2.0; 4]);
    assert_eq!(sword.hands, Hands::Free, "a sword alone leaves the left hand for a torch");
    assert_eq!([sword.aimed, sword.ammo, sword.aim_pace, sword.range], [0.0; 4], "a blade shoots nothing");
}

#[test]
fn traits_move_the_numbers_they_trim() {
    let (plain, _) = stats(Kind::Sword, NONE);
    let (light, trim) = stats(Kind::Sword, ["light_grip"]);
    assert_eq!(trim.hit_grace, 3.0);
    assert_eq!(light.hit_grace, 3.0, "Light Grip mends 3 Grace a blow landed");
    let (heavy, _) = stats(Kind::Sword, ["heavy_head", "honed"]);
    assert!((heavy.impact - plain.impact * 1.12 * 1.05).abs() < 1e-9, "both strike harder, together");
    assert!(heavy.mend < plain.mend, "Heavy Head's cost stands beside its gain");
    let (weighted, _) = stats(Kind::Sword, ["weighted"]);
    assert!((weighted.grace - plain.grace * 1.2).abs() < 1e-9);
    let (feather, _) = stats(Kind::Sword, ["feather_edge"]);
    assert!(feather.hit_grace == 5.0 && (feather.grace - plain.grace * 0.85).abs() < 1e-9, "it gives and it takes");
}

#[test]
fn each_melee_loadout_shows_its_tiers_numbers() {
    let (daggers, _) = stats(Kind::DoubleDaggers, NONE);
    assert_eq!([daggers.impact, daggers.rate], [15.0, 1.0 / 0.6], "Low damage, High speed");
    assert_eq!(daggers.tiers, [1.0, 3.0, 1.0, 2.0]);
    assert_eq!(daggers.hands, Hands::Pair);
    let (hammer, _) = stats(Kind::Warhammer, NONE);
    assert_eq!([hammer.impact, hammer.rate], [36.0, 1.0 / 0.9], "Very High damage, Low speed");
    assert!((hammer.reach - (2.6 + combat::tuning::BODY_RADIUS)).abs() < 1e-12, "Very High reach");
    assert!((hammer.mitigation - 2.0 / 3.0).abs() < 1e-12, "a Low guard lets a third through");
    assert_eq!(hammer.hands, Hands::Both);
    let (shielded, _) = stats(Kind::SwordAndShield, NONE);
    assert!((shielded.mitigation - 0.95).abs() < 1e-12, "a High guard: a shield's");
    assert_eq!(shielded.hands, Hands::Shield);
}

#[test]
fn a_gun_shoots_its_shot_and_carries_its_ammunition() {
    let (gun, _) = stats(Kind::Thunderlock, NONE);
    let (speed, damage, _, _) = shot_numbers(Ranged::Thunderlock);
    assert_eq!(gun.loadout, Loadout::Ranged);
    assert!((gun.impact - 18.0).abs() < 1e-9, "half its Balanced aimed shot's 36");
    assert!((gun.impact - damage * PLAYER_HARM * combat::shots::player_power(Ranged::Thunderlock)).abs() < 1e-9);
    assert_eq!(gun.aimed, gun.impact * combat::shots::AIMED_POWER, "a gun aims at once to its full power");
    assert_eq!([gun.range, gun.ammo], [35.0, 10.0], "High range, Low ammo");
    assert_eq!(gun.tiers, [2.0, 3.0, 1.0, 1.0]);
    assert!((gun.rate - 1.0 / 2.4).abs() < 1e-9, "a Low reload: a shot every 2.4 s");
    assert_eq!([gun.flight, gun.hit_grace, gun.reach], [speed, 0.0, 0.0]);
    assert_eq!(gun.ammo, f64::from(gear::ammo::capacity(Kind::Thunderlock).expect("a gun carries shots")));
    assert_eq!(gun.hands, Hands::Both, "held in both hands, no torch");
    assert!(stats(Kind::Thunderlock, ["quick_hands"]).0.rate > gun.rate, "Quick Hands reloads sooner");
}

#[test]
fn a_bow_strikes_half_its_aimed_shot_quick_and_draws_to_all_of_it() {
    let (bow, _) = stats(Kind::Bow, NONE);
    assert!((bow.impact - 18.0).abs() < 1e-9, "half a Balanced aimed shot's 36");
    assert!((bow.aimed - 36.0).abs() < 1e-9, "a full draw strikes twice a quick shot");
    assert!((bow.rate - 1.0 / 1.8).abs() < 1e-9, "a Balanced reload: a shot every 1.8 s");
    assert!((bow.seconds - 1.8).abs() < 1e-9);
    let brace = stats(Kind::DoublePistolet, NONE).0;
    assert!((brace.seconds - 1.8).abs() < 1e-9, "a brace's Balanced reload, once both have fired");
    assert!(brace.rate > 1.0 / 1.8, "its two shots a cycle come more often than one a reload");
    assert_eq!(bow.aim_pace, AIM_PACE);
    let (stocked, _) = stats(Kind::Bow, ["light_stock", "overdrawn"]);
    assert!((stocked.aim_pace - 2.0 / 3.0).abs() < 1e-9, "Light Stock keeps two thirds of the pace");
    assert!(stocked.aimed > bow.aimed && stocked.rate < bow.rate, "Overdrawn strikes harder, reloads slower");
    assert_eq!(stats(Kind::DoublePistolet, NONE).0.hands, Hands::Pair);
    assert_eq!(stats(Kind::Pistolet, NONE).0.hands, Hands::Free, "a lone pistolet leaves a hand for a torch");
}

#[test]
fn armour_has_no_weapon_numbers_but_moves_the_body_its_perks_trim() {
    let (plain, _) = stats(Kind::Head, NONE);
    let (helm, trim) = stats(Kind::Head, ["second_wind", "unshaken"]);
    assert_eq!(helm.loadout, Loadout::None);
    assert_eq!([helm.impact, helm.rate, helm.ammo], [0.0; 3]);
    assert!((trim.mend - 1.15).abs() < 1e-9 && (trim.grace_taken - 1.0 / 1.15).abs() < 1e-9);
    assert_eq!(plain.mend, 25.0, "a body at rest mends 25 Grace a second");
    assert_eq!(
        [plain.dodge_mend, plain.grace_held, plain.healing],
        [DODGE_MEND * PLAYER_GRACE, PLAYER_GRACE, DRINK_HEALS]
    );
    assert!((helm.mend - 25.0 * 1.15).abs() < 1e-9, "Second Wind: mends 15% faster");
    assert!((helm.grace_held - PLAYER_GRACE * 1.15).abs() < 1e-9, "Unshaken: Grace holds 15% more");
    assert_eq!(stats(Kind::Legs, ["sure_footing"]).0.dodge_mend, DODGE_MEND * PLAYER_GRACE * 1.5);
    assert!((stats(Kind::Torso, ["lightbearer"]).0.healing - DRINK_HEALS * 1.15).abs() < 1e-9);
}

#[test]
fn an_items_trim_is_what_wearing_it_trims_a_player() {
    let mut character = gear::Character::kitted();
    let mut sword = Item::new(99, Kind::Sword, Rarity::Legendary, 20, Slot::Melee);
    // Its trait columns in order (handling, perk, finish); the grid's handling is column 0 and its finish column 4.
    sword.layout = vec![
        vec!["heavy_head".into(), "light_grip".into()],
        vec!["bloodletter".into(), "executioner".into()],
        vec!["honed".into(), "balanced".into()],
    ];
    for column in [0, 4] {
        sword.bought |= sword.node_bit(column, 0).expect("a node");
        sword.chosen[column] = 0;
    }
    let main = character.worn(Slot::Melee).expect("the starting sword").id;
    character.items.remove(&main);
    let traits: Vec<String> = sword.active_traits().map(str::to_owned).collect();
    character.items.insert(99, (sword, At::Worn(Slot::Melee)));
    let (_, trim) = stats(Kind::Sword, traits.iter().map(String::as_str));
    assert_eq!(traits, ["heavy_head", "honed"]);
    assert_eq!(trim, trim_of(&character, Slot::Melee), "the kit's armour gives nothing, so the sword's is all of it");
}

/// The ticks at which a player holding `kind`'s arms, trimmed by `traits`, swings or shoots, holding a stroke or the
/// trigger for `ticks` ticks as combat steps them.
fn paced(kind: Kind, traits: &[&str], ticks: u32) -> Vec<u32> {
    let (shown, trim) = stats(kind, traits.iter().copied());
    let mut fighter = combat::fighter::player(movement::standing(0.0, 0.0), loadout_arms(kind));
    fighter.trim = trim;
    let shooting = shown.loadout == Loadout::Ranged;
    let combat =
        CombatInput { attack: (!shooting).then_some(Stroke::DownLeft), shoot: shooting, ..CombatInput::default() };
    let intent = Intent { controls: movement::Controls::default(), combat };
    let around = Surroundings { blocks: &[], terrain: &movement::Flat, target_at: None };
    let mut at = Vec::new();
    for tick in 0..ticks {
        let (next, happening) = step_fighter(&fighter, &intent, &around);
        fighter = next;
        if matches!(happening, Some(Happening::Swung(_) | Happening::Loosed(_))) {
            at.push(tick);
        }
    }
    at
}

#[test]
fn a_weapon_swings_and_shoots_as_often_as_combat_steps_it() {
    let cases: [(Kind, &[&str]); 9] = [
        (Kind::Sword, &[]),
        (Kind::DoubleSwords, &[]),
        (Kind::Warhammer, &[]),
        (Kind::Bow, &[]),
        (Kind::Bow, &["hair_trigger"]),
        (Kind::Crossbow, &[]),
        (Kind::Pistolet, &[]),
        (Kind::Thunderlock, &["quick_hands"]),
        (Kind::DoublePistolet, &[]),
    ];
    for (kind, traits) in cases {
        let at = paced(kind, traits, 900);
        // A pair of pistolets fires twice in each of its cycles; every other weapon once.
        let (shots, index) = if kind == Kind::DoublePistolet { (2.0, 2) } else { (1.0, 1) };
        let (first, later) = (at[0], at[index]);
        let stepped = shots / (f64::from(later - first) * TICK_SECONDS);
        let shown = stats(kind, traits.iter().copied()).0.rate;
        assert!(
            (stepped - shown).abs() < 1e-9,
            "{kind:?} {traits:?}: combat steps {stepped}/s, the page shows {shown}/s"
        );
    }
}

#[test]
fn a_blows_impact_is_what_the_room_strikes_a_foe_of_level_0_with() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let foe: FighterId = room.next_id();
    let (foe_type, rank) = crate::foes::hostile_in(::foes::Role::Brute).expect("the Tithe's Enforcer");
    let (fighter, brain) = ::foes::spawn(foe_type, rank, 0.0, -1.5, core::f64::consts::PI);
    room.foes.insert(foe, Foe { fighter, brain, caller: None, level: 0, struck_by: BTreeMap::new(), shield: None });
    // A Greatsword, whose tier's blow is not its class's, swung as combat swings it.
    let striker = combat::fighter::player(movement::standing(0.0, 0.0), loadout_arms(Kind::Greatsword));
    let attack = combat::fighter::Attack {
        stroke: Stroke::DownLeft,
        elapsed: 0,
        strike: 20,
        end: 50,
        swing: combat::fighter::Swing::Plain,
        left_hand: false,
    };
    let swing = combat::judge::swing_blow(player, &striker, &attack, foe);
    assert_eq!(swing.damage, 24.0, "its Very High blow, not its class's {}", weapon(WeaponClass::Greatsword).damage);
    let struck = room.empower(swing, foe).damage;
    assert!((struck - 24.0 * PLAYER_HARM).abs() < 1e-9, "a player's blow, half again");
    assert!((stats(Kind::Greatsword, NONE).0.impact - struck).abs() < 1e-9, "the page's Impact is that blow");
}

#[test]
fn a_weapons_finish_moves_the_body_while_it_is_drawn() {
    let (plain, _) = stats(Kind::Sword, NONE);
    let (reckless, _) = stats(Kind::Sword, ["reckless"]);
    assert!(reckless.impact > plain.impact && reckless.grace_held < plain.grace_held, "it gives and it takes");
    let (balanced, trim) = stats(Kind::Sword, ["balanced"]);
    let mut fighter = combat::fighter::player(movement::standing(0.0, 0.0), loadout_arms(Kind::Sword));
    fighter.trim = trim;
    assert!(
        (balanced.dodge_mend - fighter.dodge_mend()).abs() < 1e-9,
        "a perfect dodge with it drawn mends what combat mends"
    );
    assert!(balanced.dodge_mend > plain.dodge_mend);
    let (guarded, _) = stats(Kind::Bow, ["guarded"]);
    assert!(guarded.grace_held > stats(Kind::Bow, NONE).0.grace_held, "a bow's finish too");
}

#[test]
fn every_ranged_weapons_quick_shots_strike_less_a_second_than_any_melee_loadouts_blows() {
    let rates = |loadout: Loadout| -> Vec<(Kind, f64)> {
        let kinds = Kind::ALL.into_iter().map(|kind| (kind, stats(kind, NONE).0));
        kinds
            .filter(|(_, stats)| stats.loadout == loadout)
            .map(|(kind, stats)| (kind, stats.impact * stats.rate))
            .collect()
    };
    let (melee, ranged) = (rates(Loadout::Melee), rates(Loadout::Ranged));
    let weakest = melee.iter().copied().min_by(|a, b| a.1.total_cmp(&b.1)).expect("melee loadouts");
    assert_eq!(weakest.0, Kind::DoubleMace, "a Balanced blow at Low speed strikes least: {melee:?}");
    for (kind, quick) in ranged {
        assert!(
            quick < weakest.1,
            "{kind:?}'s quick shots strike {quick:.2} a second, {:?}'s {:.2}",
            weakest.0,
            weakest.1
        );
    }
}

#[test]
fn each_ranged_kinds_ammunition_is_its_ammo_tiers() {
    for kind in [Kind::Bow, Kind::Crossbow, Kind::Pistolet, Kind::DoublePistolet, Kind::Thunderlock] {
        let ranged = loadout_arms(kind).ranged.expect("a Ranged kind");
        let carried = gear::ammo::capacity(kind).expect("it carries shots");
        assert_eq!(carried, ranged_tiers(ranged).ammo.of(combat::tiers::AMMO), "{kind:?}");
    }
}

#[test]
fn a_players_shot_strikes_less_the_further_it_flew_by_its_range() {
    let shot = |metres| {
        let blow = Blow {
            kind: BlowKind::Shot(Ranged::Pistolet),
            damage: 40.0,
            ..combat::judge::shot_blow(
                &combat::shots::loose(1, Ranged::Pistolet, [0.0, 0.0, 1.1], 0.0, 0.0, 1.0),
                [0.0, 0.0],
            )
        };
        Room::at_range(blow, metres, &Trim::PLAIN).damage
    };
    assert_eq!([shot(8.0), shot(25.0), shot(55.0)], [40.0, 20.0, 20.0], "a Low range: whole to 10 m, half by 25");
}

#[test]
fn a_players_shot_landing_far_off_strikes_by_its_weapons_drop_off_and_a_near_one_whole() {
    // A shot of `kind` loosed at the chest of a foe standing `metres` north, landing as the room lands it: a ball at
    // once among the foes the player's screen showed, an arrow flown tick by tick.
    let struck_from = |kind: Kind, metres: f64| {
        let ranged = loadout_arms(kind).ranged.expect("a Ranged kind");
        let mut room = Room::new(Vec::new(), (0.0, 0.0));
        let player = room.join().expect("a room with space");
        crate::power::hold(&mut room, player, kind);
        let foe: FighterId = room.next_id();
        let (foe_type, rank) = crate::foes::hostile_in(::foes::Role::Brute).expect("the Tithe's Enforcer");
        let (fighter, brain) = ::foes::spawn(foe_type, rank, 0.0, -metres, 0.0);
        let fighter = combat::Fighter { health: 1000.0, health_max: 1000.0, ..fighter };
        room.foes.insert(foe, Foe { fighter, brain, caller: None, level: 0, struck_by: BTreeMap::new(), shield: None });
        let shooter = *room.fighter(player).expect("in");
        let chest = |body: movement::Body| [body.x, body.y, body.z + combat::tuning::CHEST];
        let (bearing, pitch) = combat::shots::toward(ranged, chest(shooter.body), chest(fighter.body));
        let power = combat::shots::player_power(ranged);
        let shot = combat::shots::loose(player, ranged, chest(shooter.body), bearing, pitch, power);
        room.happened(player, &shooter, Some(Happening::Loosed(shot)), &[(foe, fighter)]);
        for _ in 0..combat::shots::FLIGHT_TICKS {
            room.fly_shots();
        }
        1000.0 - room.fighter(foe).expect("in the room").health
    };
    // A pistolet's range is Low: whole within 10 m, half past 25; a bow's High: whole within 35 m, half past 60.
    for (kind, far) in [(Kind::Pistolet, 30.0), (Kind::Bow, 70.0)] {
        let (near, struck) = (struck_from(kind, 5.0), struck_from(kind, far));
        assert!(near > 0.0, "{kind:?}: the near shot lands");
        assert!((struck / near - 0.5).abs() < 1e-9, "{kind:?}: half at {far} m ({near}, then {struck})");
    }
}
