//! The weapons' Crafts the room plays: each weapon type's own, on a player's weapon of any rarity, an Atheric's own in
//! its place, and none on a foe.

use crate::foes::Foe;
use crate::judging::{EventKind, How};
use crate::perks::trim_by;
use crate::power::Loosed;
use crate::{FighterId, PlayerId, Room, loadout_arms};
use combat::fighter::{Attack, Swing};
use combat::tiers::GUARD;
use combat::{Blow, BlowKind, Fighter, Happening, Ranged, Status, Stroke, Verdict, ticks};
use gear::{At, Item, Kind, Rarity, Slot};
use std::collections::BTreeMap;

const SWORDSMAN: u8 = ::foes::roster::COLLECTOR;
const SWING: BlowKind = BlowKind::Swing(Stroke::Down);
const HIT: Verdict = Verdict::Hit { damage: 10.0, grace: 0.0 };
const BLOCKED: Verdict = Verdict::Blocked { damage: 1.0, grace: 0.0 };
const WORN: u32 = 99;
const HEALTH: f64 = 1000.0;
const CHOP: Attack =
    Attack { stroke: Stroke::Down, elapsed: 0, strike: 24, end: 45, swing: Swing::Plain, left_hand: false };

/// A room with a player at the origin facing north, wearing a Normal weapon of `kind` drawn (or the Atheric `named`),
/// and a foe standing at each of `at` (metres east), 1.5 m before them.
fn wielding(kind: Kind, named: Option<&str>, at: &[f64]) -> (Room, PlayerId, Vec<FighterId>) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let character = &mut room.players.get_mut(&player).expect("in").character;
    let item = match named {
        Some(named) => {
            gear::vestige::named_item(WORN, gear::catalogue::catalogue().named(named).expect("it"), kind.slot())
        }
        None => Item::new(WORN, kind, Rarity::Normal, 1, kind.slot()),
    };
    if let Some(worn) = character.worn(kind.slot()).map(|worn| worn.id) {
        character.items.remove(&worn);
    }
    character.items.insert(WORN, (item, At::Worn(kind.slot())));
    let fighter = *room.fighter(player).expect("in");
    let mut body = movement::standing(0.0, 0.0);
    body.facing = 0.0;
    room.set_fighter(player, Fighter { arms: loadout_arms(kind), body, aim: 0.0, ..fighter });
    room.retrim(player);
    let foes = at.iter().map(|east| stand(&mut room, *east, -1.5)).collect();
    (room, player, foes)
}

fn stand(room: &mut Room, east: f64, south: f64) -> FighterId {
    let id = room.next_id();
    let foe_type = ::foes::foe_type(SWORDSMAN).expect("the Tithe's Collector");
    let (fighter, brain) = ::foes::spawn(foe_type, ::foes::Rank::Major, east, south, 0.0);
    let fighter = Fighter { health: HEALTH, health_max: HEALTH, ..fighter };
    room.foes.insert(id, Foe { fighter, brain, caller: None, level: 0, struck_by: BTreeMap::new(), shield: None });
    id
}

fn blow(striker: FighterId, kind: BlowKind) -> Blow {
    Blow {
        striker,
        kind,
        from: [0.0, -1.5],
        damage: 10.0,
        grace: 10.0,
        guard: 0.0,
        parryable: true,
        blockable: true,
        knocks_down: false,
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    }
}

fn close(first: f64, second: f64) -> bool {
    (first - second).abs() < 1e-6
}

fn foe(room: &Room, id: FighterId) -> Fighter {
    *room.fighter(id).expect("in the room")
}

/// A swing of the player's landing on a foe, a moment after the last.
fn landed(room: &mut Room, player: PlayerId, foe: FighterId) -> Blow {
    room.clock += 30;
    let struck = room.empower(blow(player, SWING), foe);
    room.settle(&struck, How::Swing, foe, HIT, Some(Slot::Melee));
    struck
}

fn swung(room: &mut Room, player: PlayerId) {
    let fighter = foe(room, player);
    room.happened(player, &fighter, Some(Happening::Swung(CHOP)), &[]);
}

#[test]
fn rebuke_strikes_the_next_swing_harder_within_a_second_and_a_half_of_a_block() {
    let (mut room, player, foes) = wielding(Kind::SwordAndShield, None, &[0.0]);
    let plain = room.empower(blow(player, SWING), foes[0]).damage;
    let harder = |room: &Room| room.empower(blow(player, SWING), foes[0]).damage / plain;
    room.settle(&blow(foes[0], SWING), How::Swing, player, BLOCKED, None);
    room.clock += u64::from(ticks(1.5));
    swung(&mut room, player);
    assert!(close(harder(&room), 1.15), "{}", harder(&room));
    room.clock += 60;
    swung(&mut room, player);
    assert!(close(harder(&room), 1.0), "the block is spent on one swing");
    room.settle(&blow(foes[0], SWING), How::Swing, player, BLOCKED, None);
    room.clock += u64::from(ticks(1.5)) + 1;
    swung(&mut room, player);
    assert!(close(harder(&room), 1.0), "too late");

    // The Reefwall's own Craft is in its place.
    let (mut room, player, foes) = wielding(Kind::SwordAndShield, Some("the_reefwall"), &[0.0]);
    let plain = room.empower(blow(player, SWING), foes[0]).damage;
    room.settle(&blow(foes[0], SWING), How::Swing, player, BLOCKED, None);
    swung(&mut room, player);
    assert!(close(room.empower(blow(player, SWING), foes[0]).damage, plain), "no Rebuke on an Atheric");
}

#[test]
fn duelist_makes_a_riposte_a_crit() {
    let (room, player, foes) = wielding(Kind::DaggerAndShield, None, &[0.0]);
    let riposte = Blow { parryable: false, blockable: false, ..blow(player, SWING) };
    assert!(room.empower(riposte, foes[0]).crit);
    assert!(!room.empower(blow(player, SWING), foes[0]).crit, "a plain swing");
    let (room, player, foes) = wielding(Kind::SwordAndShield, None, &[0.0]);
    let riposte = Blow { parryable: false, blockable: false, ..blow(player, SWING) };
    assert!(!room.empower(riposte, foes[0]).crit, "a Sword & Shield's riposte");
    let foes_riposte = Blow { parryable: false, blockable: false, ..blow(foes[0], SWING) };
    assert!(!room.empower(foes_riposte, player).crit, "a foe has no Craft");
}

#[test]
fn bastion_takes_grace_from_the_foe_whose_blow_is_blocked_and_fells_it_at_none() {
    let (mut room, player, foes) = wielding(Kind::MaceAndShield, None, &[0.0]);
    let grace = foe(&room, foes[0]).grace;
    room.settle(&blow(foes[0], SWING), How::Swing, player, BLOCKED, None);
    assert!(close(foe(&room, foes[0]).grace, grace - 15.0));
    if let Some(found) = room.foes.get_mut(&foes[0]) {
        found.fighter.grace = 10.0;
    }
    room.events.clear();
    room.settle(&blow(foes[0], SWING), How::Swing, player, BLOCKED, None);
    assert!(foe(&room, foes[0]).felled(), "Grace Felled");
    assert!(room.events.iter().any(|event| event.kind == EventKind::Staggered && event.defender == foes[0]));
    let (mut room, player, foes) = wielding(Kind::SwordAndShield, None, &[0.0]);
    room.settle(&blow(foes[0], SWING), How::Swing, player, BLOCKED, None);
    assert!(close(foe(&room, foes[0]).grace, grace), "a Sword & Shield's block takes none");
}

#[test]
fn flurry_crits_every_third_blow_in_a_row_and_crossing_blades_strikes_every_second_harder() {
    let (mut room, player, foes) = wielding(Kind::DoubleDaggers, None, &[0.0, 2.0]);
    let crits: Vec<bool> = (0..7).map(|_| landed(&mut room, player, foes[0]).crit).collect();
    assert_eq!(crits, [false, false, true, false, false, true, false]);
    landed(&mut room, player, foes[1]);
    assert!(!landed(&mut room, player, foes[0]).crit && !landed(&mut room, player, foes[0]).crit, "begun again");
    assert!(landed(&mut room, player, foes[0]).crit);

    let (mut room, player, foes) = wielding(Kind::DoubleSwords, None, &[0.0]);
    let plain = room.empower(blow(player, SWING), foes[0]).damage;
    let shares: Vec<f64> = (0..4).map(|_| landed(&mut room, player, foes[0]).damage / plain).collect();
    assert!(shares.iter().zip([1.0, 1.15, 1.0, 1.15]).all(|(share, want)| close(*share, want)), "{shares:?}");
}

#[test]
fn hammering_breakthrough_and_broad_guard_are_trims() {
    let trim = |kind: Kind| {
        let (room, player, _) = wielding(kind, None, &[]);
        room.fighter(player).expect("in").trim
    };
    assert!(close(trim(Kind::DoubleMace).grace_given, 1.3), "Hammering");
    assert!(close(trim(Kind::Flail).guard_through, 2.0), "Breakthrough");
    assert!(close(trim_by(["breakthrough", "keen_edge"], |_| false).guard_through, 3.0), "with Keen Edge, both");
    assert!(close(trim(Kind::Greatsword).guard_arc, GUARD[2].0), "Broad Guard: a shield's 80 degrees");
    assert_eq!(trim(Kind::Greatsword).guard_through, 1.0);
    let ninth = |room: &Room, player| room.fighter(player).expect("in").trim.guard_arc;
    let (room, player, _) = wielding(Kind::Greatsword, Some("the_ninth_wave"), &[]);
    assert_eq!(ninth(&room, player), 0.0, "The Ninth Wave's own Craft in its place");
}

#[test]
fn agile_reaches_further_with_each_swing_in_a_row_that_lands_until_a_second_without_one() {
    let (mut room, player, foes) = wielding(Kind::Sword, None, &[0.0]);
    let further: Vec<f64> = (0..7)
        .map(|_| {
            let reach = room.agile_reach(player);
            room.agile_counted(player, true);
            reach
        })
        .collect();
    assert!(
        further.iter().zip([0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.5]).all(|(got, want)| close(*got, want)),
        "{further:?}"
    );
    room.agile_counted(player, false);
    assert_eq!(room.agile_reach(player), 0.0, "a swing that lands on no one begins it again");
    room.agile_counted(player, true);
    swung(&mut room, player);
    room.clock += u64::from(CHOP.end) + 59;
    swung(&mut room, player);
    assert!(close(room.agile_reach(player), 0.1), "a swing within the second keeps it");
    room.clock += u64::from(CHOP.end) + 60;
    swung(&mut room, player);
    assert_eq!(room.agile_reach(player), 0.0, "a second without one begins it again");

    // A foe 2.4 m off, past a Sword's 2.35 m chop: struck only once a swing has landed before.
    if let Some(found) = room.foes.get_mut(&foes[0]) {
        found.fighter.body.y = -2.4;
    }
    let strike = |room: &mut Room| {
        let (fighter, then) = (foe(room, player), foe(room, foes[0]));
        let before = then.health;
        room.happened(player, &fighter, Some(Happening::Struck(Attack { elapsed: 24, ..CHOP })), &[(foes[0], then)]);
        foe(room, foes[0]).health < before
    };
    assert!(!strike(&mut room), "out of reach");
    room.agile_counted(player, true);
    assert!(strike(&mut room), "0.1 m further");
    let (mut room, player, _) = wielding(Kind::SwordAndShield, None, &[]);
    room.agile_counted(player, true);
    assert_eq!(room.agile_reach(player), 0.0, "a Sword & Shield's reach stays");
}

#[test]
fn concuss_stuns_a_foe_whose_grace_a_blow_breaks() {
    for (kind, stunned) in [(Kind::Mace, true), (Kind::Sword, false)] {
        let (mut room, player, foes) = wielding(kind, None, &[0.0]);
        let felling = Verdict::Hit { damage: 10.0, grace: 1_000.0 };
        room.settle(&blow(player, SWING), How::Swing, foes[0], felling, Some(Slot::Melee));
        let struck = foe(&room, foes[0]);
        assert!(struck.felled(), "{kind:?}");
        assert_eq!(struck.statuses.has(Status::Charge), stunned, "{kind:?}");
    }
    let (mut room, player, foes) = wielding(Kind::Mace, None, &[0.0]);
    room.settle(&blow(player, SWING), How::Swing, foes[0], HIT, Some(Slot::Melee));
    assert!(!foe(&room, foes[0]).statuses.has(Status::Charge), "a blow that leaves it Grace");
}

#[test]
fn cleave_strikes_each_foe_harder_on_two_or_more() {
    // A sweep reaching two foes strikes each a fifth harder than one reaching one.
    let sweep = Attack { stroke: Stroke::Left, elapsed: 24, ..CHOP };
    let struck = |kind: Kind, at: &[f64]| {
        let (mut room, player, foes) = wielding(kind, None, at);
        let fighter = foe(&room, player);
        let view: Vec<(FighterId, Fighter)> = foes.iter().map(|id| (*id, foe(&room, *id))).collect();
        room.happened(player, &fighter, Some(Happening::Struck(sweep)), &view);
        HEALTH - foe(&room, foes[0]).health
    };
    assert!(close(struck(Kind::GreatAxe, &[0.0, 0.6]) / struck(Kind::GreatAxe, &[0.0]), 1.2));
    assert!(close(struck(Kind::Warhammer, &[0.0, 0.6]) / struck(Kind::Warhammer, &[0.0]), 1.0), "no Cleave");
}

#[test]
fn crescendo_builds_a_chance_to_crit_on_one_foe_that_a_crit_begins_again() {
    let (mut room, player, foes) = wielding(Kind::Warhammer, None, &[0.0]);
    let mut since = 0;
    let mut crits = 0;
    for swing in 0..400 {
        if let Some(found) = room.players.get_mut(&player) {
            found.fighter.blows = swing;
        }
        // Standing whole, so the foe outlasts the 400.
        if let Some(found) = room.foes.get_mut(&foes[0]) {
            found.fighter.health = HEALTH;
        }
        let crit = landed(&mut room, player, foes[0]).crit;
        assert!(!crit || since > 0, "never on the first blow of a row, nor the next after a crit");
        assert!(crit || since < 7, "certain by the eighth: 7 blows give 105%");
        since = if crit { 0 } else { since + 1 };
        crits += usize::from(crit);
    }
    assert!((70..=140).contains(&crits), "{crits} crits in 400 blows");
    // The same numbers roll the same, wherever they are rolled.
    let again = |room: &Room| room.empower(blow(player, SWING), foes[0]).crit;
    assert_eq!(again(&room), again(&room));
    // A swing within two seconds of the last keeps the row; two seconds without one begin it again.
    let row = |room: &mut Room| {
        let clock = room.clock;
        let found = room.players.get_mut(&player).expect("in");
        found.crafts.crescendo.in_row(foes[0], true, clock);
        found.crafts.crescendo.row_after(foes[0], clock + 30)
    };
    swung(&mut room, player);
    room.clock += u64::from(CHOP.end) + 119;
    let kept = row(&mut room);
    swung(&mut room, player);
    room.clock += 30;
    assert_eq!(row(&mut room), kept + 1, "kept");
    room.clock += u64::from(CHOP.end) + 120;
    swung(&mut room, player);
    room.clock += 30;
    assert_eq!(row(&mut room), 2, "begun again: this blow the first of its row");
}

#[test]
fn full_draw_crits_half_the_arrows_drawn_whole_and_heavy_bolt_takes_thrice_the_grace() {
    let (mut room, player, foes) = wielding(Kind::Bow, None, &[0.0]);
    let fighter = foe(&room, player);
    let loosed = |room: &mut Room, drawn: u32, bearing: f64| {
        let power = combat::shots::drawn_power(Ranged::Bow, drawn, &fighter.trim, fighter.might);
        let shot = combat::shots::loose(player, Ranged::Bow, [0.0, 0.0, 1.0], bearing, 0.0, power);
        room.clock += 1;
        room.happened(player, &fighter, Some(Happening::Loosed(shot)), &[]);
        room.shots.last().and_then(|(_, loosed)| *loosed).expect("loosed by a player").crit
    };
    let full = (0..400).filter(|nth| loosed(&mut room, combat::shots::DRAW_FULL, f64::from(*nth) * 0.01)).count();
    assert!((160..=240).contains(&full), "{full} of 400");
    let less = (0..100).filter(|nth| loosed(&mut room, combat::shots::DRAW_FULL - 5, f64::from(*nth) * 0.01)).count();
    assert_eq!(less, 0, "drawn less, never");
    let held = room.held(player, Slot::Ranged).expect("a player");
    let arrow = blow(player, BlowKind::Shot(Ranged::Bow));
    assert!(room.empower_as(arrow, foes[0], Some(Loosed { crit: true, ..held })).crit, "a crit as it lands");

    let bolt = |named: Option<&str>| {
        let (room, player, foes) = wielding(Kind::Crossbow, named, &[0.0]);
        let held = room.held(player, Slot::Ranged);
        room.empower_as(blow(player, BlowKind::Shot(Ranged::Crossbow)), foes[0], held).grace
    };
    assert!(close(bolt(None), 30.0), "{}", bolt(None));
    assert!(close(bolt(Some("widows_walk")), 10.0), "Vigil in its place");
}

#[test]
fn quickdraw_strikes_the_first_shot_after_switching_to_the_pistolet_harder() {
    let (mut room, player, _) = wielding(Kind::Pistolet, None, &[]);
    let pistolet = foe(&room, player);
    let shot = combat::shots::loose(player, Ranged::Pistolet, [0.0, 0.0, 1.0], 0.0, 0.0, 1.0);
    room.crafts_held(player, &pistolet);
    assert!(close(room.quickdrawn(player, shot).damage, shot.damage), "held as the player arrives");
    room.crafts_held(player, &Fighter { arms: combat::arms::BARE_HANDS, ..pistolet });
    room.crafts_held(player, &pistolet);
    assert!(close(room.quickdrawn(player, shot).damage, shot.damage * 1.5), "switched to it");
    assert!(close(room.quickdrawn(player, shot).damage, shot.damage), "the first shot alone");
}

#[test]
fn volley_exposes_a_foe_both_shots_of_a_pair_land_on_and_stopping_power_stuns_on_an_aimed_shot() {
    let (mut room, player, foes) = wielding(Kind::DoublePistolet, None, &[0.0, 2.0]);
    let ball = combat::shots::loose(player, Ranged::DoublePistolet, [0.0, 0.0, 1.0], 0.0, 0.0, 1.0);
    let pair = |room: &mut Room, first: FighterId, second: FighterId| {
        for (right, on) in [(true, first), (false, second)] {
            if let Some(found) = room.players.get_mut(&player) {
                found.fighter.fired_right = right;
            }
            room.ball_after(&ball, on, &HIT);
        }
    };
    pair(&mut room, foes[0], foes[1]);
    assert!(foes.iter().all(|id| !foe(&room, *id).statuses.has(Status::Expose)), "two foes");
    pair(&mut room, foes[1], foes[1]);
    assert!(foe(&room, foes[1]).statuses.has(Status::Expose), "one foe");

    let (mut room, player, foes) = wielding(Kind::Thunderlock, None, &[0.0, 2.0]);
    let shot = |power: f64| combat::shots::loose(player, Ranged::Thunderlock, [0.0, 0.0, 1.0], 0.0, 0.0, power);
    let quick = combat::shots::player_power(Ranged::Thunderlock);
    room.ball_after(&shot(quick), foes[0], &HIT);
    assert!(!foe(&room, foes[0]).statuses.has(Status::Charge), "a quick shot");
    room.ball_after(&shot(quick * 2.0), foes[1], &Verdict::Dodged { perfect: false });
    assert!(!foe(&room, foes[1]).statuses.has(Status::Charge), "dodged");
    room.ball_after(&shot(quick * 2.0), foes[0], &HIT);
    assert!(foe(&room, foes[0]).statuses.has(Status::Charge), "an aimed shot that lands");
}

/// Marks a foe as still arriving, touched by nothing until it lands.
fn arriving(room: &mut Room, foe: FighterId) {
    let lands = room.clock + 1_000;
    let arrival = crate::arrivals::FoeArrival { kind: crate::arrivals::Bringer::Airship, from: 0, drops: 0, lands };
    room.arrivals.foes.insert(foe, arrival);
}

/// The health a foe has lost.
fn lost(room: &Room, foe: FighterId) -> f64 {
    HEALTH - room.fighter(foe).expect("in the room").health
}

/// A player's swing striking now, with `view` as their screen had the foes.
fn strike(room: &mut Room, player: PlayerId, stroke: Stroke, view: &[(FighterId, Fighter)]) {
    let fighter = foe(room, player);
    room.happened(player, &fighter, Some(Happening::Struck(Attack { stroke, elapsed: 24, ..CHOP })), view);
}

/// Every foe as it stands now, as a view.
fn view_of(room: &Room, foes: &[FighterId]) -> Vec<(FighterId, Fighter)> {
    foes.iter().map(|id| (*id, foe(room, *id))).collect()
}

/// Whether each of `count` fully drawn arrows a player looses the same way, a tick apart, is a crit.
fn full_draws(room: &mut Room, player: PlayerId, count: usize) -> Vec<bool> {
    let fighter = foe(room, player);
    let power = combat::shots::drawn_power(Ranged::Bow, combat::shots::DRAW_FULL, &fighter.trim, fighter.might);
    let shot = combat::shots::loose(player, Ranged::Bow, [0.0, 0.0, 1.0], 0.0, 0.0, power);
    (0..count)
        .map(|_| {
            room.clock += 1;
            room.happened(player, &fighter, Some(Happening::Loosed(shot)), &[]);
            room.shots.last().and_then(|(_, loosed)| *loosed).expect("loosed by a player").crit
        })
        .collect()
}

#[test]
fn full_draw_rolls_on_the_rooms_own_dice_so_the_same_arrow_crits_now_and_then_and_none_can_foresee_it() {
    let (mut room, player, _) = wielding(Kind::Bow, None, &[]);
    let crits = full_draws(&mut room, player, 40);
    let count = crits.iter().filter(|crit| **crit).count();
    assert!((5..=35).contains(&count), "{count} of 40 arrows loosed alike: {crits:?}");
    let (mut other, player, _) = wielding(Kind::Bow, None, &[]);
    other.reseed(0x5eed, 0);
    assert_ne!(full_draws(&mut other, player, 40), crits, "another room's secret seed rolls otherwise");
}

#[test]
fn crescendo_rolls_on_the_rooms_own_dice_so_no_page_can_foresee_its_crits() {
    let crits = |seed: u64| {
        let (mut room, player, foes) = wielding(Kind::Warhammer, None, &[0.0]);
        room.reseed(seed, 0);
        (0..60)
            .map(|swing| {
                if let Some(found) = room.players.get_mut(&player) {
                    found.fighter.blows = swing;
                }
                landed(&mut room, player, foes[0]).crit
            })
            .collect::<Vec<bool>>()
    };
    assert_ne!(crits(1), crits(2), "the same swings in rooms of other seeds");
}

#[test]
fn a_craft_reads_no_blow_the_room_sets_aside() {
    // An aimed thunderlock shot, and a Volley's pair, on a foe still arriving: neither stuns nor Exposes it.
    let (mut room, player, foes) = wielding(Kind::Thunderlock, None, &[0.0]);
    arriving(&mut room, foes[0]);
    let fighter = foe(&room, player);
    let aimed = combat::shots::player_power(Ranged::Thunderlock) * 2.0;
    let shot = combat::shots::loose(player, Ranged::Thunderlock, [0.0, 0.0, 1.0], 0.0, 0.0, aimed);
    room.happened(player, &fighter, Some(Happening::Loosed(shot)), &view_of(&room, &foes));
    assert_eq!(lost(&room, foes[0]), 0.0, "untouched");
    assert!(!foe(&room, foes[0]).statuses.has(Status::Charge), "and not stunned");

    let (mut room, player, foes) = wielding(Kind::DoublePistolet, None, &[0.0]);
    arriving(&mut room, foes[0]);
    let ball = combat::shots::loose(player, Ranged::DoublePistolet, [0.0, 0.0, 1.0], 0.0, 0.0, 1.0);
    for right in [true, false] {
        if let Some(found) = room.players.get_mut(&player) {
            found.fighter.fired_right = right;
        }
        let fighter = foe(&room, player);
        room.happened(player, &fighter, Some(Happening::Loosed(ball)), &view_of(&room, &foes));
    }
    assert!(!foe(&room, foes[0]).statuses.has(Status::Expose), "no Volley on a foe arriving");

    // A sword's swing that strikes only a foe arriving lands on no one: Agile's row does not grow.
    let (mut room, player, foes) = wielding(Kind::Sword, None, &[0.0]);
    arriving(&mut room, foes[0]);
    let view = view_of(&room, &foes);
    strike(&mut room, player, Stroke::Down, &view);
    assert_eq!(room.agile_reach(player), 0.0);

    // A great axe's sweep reaching one foe and one arriving strikes the one as a lone foe's.
    let lone = {
        let (mut room, player, foes) = wielding(Kind::GreatAxe, None, &[0.0]);
        let view = view_of(&room, &foes);
        strike(&mut room, player, Stroke::Left, &view);
        lost(&room, foes[0])
    };
    let (mut room, player, foes) = wielding(Kind::GreatAxe, None, &[0.0, 0.6]);
    arriving(&mut room, foes[1]);
    let view = view_of(&room, &foes);
    strike(&mut room, player, Stroke::Left, &view);
    assert!(close(lost(&room, foes[0]), lone), "no Cleave: {} against {lone}", lost(&room, foes[0]));
}

#[test]
fn long_arm_measures_to_the_foe_where_the_player_saw_it() {
    let taken = |seen: f64, stands: f64| {
        let (mut room, player, foes) = wielding(Kind::Staff, None, &[0.0]);
        let mut view = view_of(&room, &foes);
        view[0].1.body.y = -seen;
        if let Some(found) = room.foes.get_mut(&foes[0]) {
            found.fighter.body.y = -stands;
        }
        strike(&mut room, player, Stroke::Down, &view);
        lost(&room, foes[0])
    };
    let near = taken(1.5, 1.5);
    assert!(close(taken(1.5, 2.5), near), "seen at 1.5 m, wherever it stands now");
    assert!(close(taken(2.5, 1.5) / near, 1.2), "seen past 2 m");
}

#[test]
fn a_crescendo_crit_lands_as_any_blow_for_the_other_foes_rows() {
    let (mut room, player, foes) = wielding(Kind::Warhammer, None, &[0.0, 2.0]);
    let crit = |room: &mut Room, on: bool| {
        let fighter = &mut room.players.get_mut(&player).expect("in").fighter;
        fighter.statuses.held[Status::Crit as usize].ticks = if on { 600 } else { 0 };
    };
    landed(&mut room, player, foes[1]);
    landed(&mut room, player, foes[1]);
    crit(&mut room, true);
    landed(&mut room, player, foes[0]);
    crit(&mut room, false);
    let clock = room.clock + 30;
    let crafts = &room.players[&player].crafts;
    assert_eq!(crafts.crescendo.row_after(foes[1], clock), 1, "a swing landing on another alone ends its row");
    assert_eq!(crafts.crescendo.row_after(foes[0], clock), 1, "and the crit begins its own again");
}

#[test]
fn heavy_bolt_shows_on_the_crossbows_page_as_hammering_does_on_the_double_maces() {
    let grace = |kind: Kind, traits: &[&str]| crate::stats::stats(kind, traits.iter().copied()).0.grace;
    assert!(close(grace(Kind::Crossbow, &["heavy_bolt"]), grace(Kind::Crossbow, &[]) * 3.0));
    assert!(close(grace(Kind::DoubleMace, &["hammering"]), grace(Kind::DoubleMace, &[]) * 1.3));
}

#[test]
fn a_craft_is_its_weapons_and_none_counts_with_bare_hands() {
    // The Lodestone's bearer, or a player with the weapon put away, holds bare hands.
    let (mut room, player, _) = wielding(Kind::DoubleMace, None, &[]);
    let bare = |room: &mut Room| {
        let fighter = foe(room, player);
        room.set_fighter(player, Fighter { arms: combat::arms::BARE_HANDS, ..fighter });
        room.retrim(player);
        room.fighter(player).expect("in").trim
    };
    assert!(close(room.fighter(player).expect("in").trim.grace_given, 1.3), "Hammering, the maces in hand");
    assert!(close(bare(&mut room).grace_given, 1.0), "none with bare hands");

    // The Lodestone's Strike, swung with a great axe worn and put away, takes no Cleave.
    let struck = |at: &[f64]| {
        let (mut room, player, foes) = wielding(Kind::GreatAxe, None, at);
        let fighter = foe(&room, player);
        room.set_fighter(player, Fighter { arms: combat::arms::BARE_HANDS, ..fighter });
        for id in &foes {
            if let Some(found) = room.foes.get_mut(id) {
                found.fighter.body.y = -1.0;
                found.fighter.body.x *= 0.5;
            }
        }
        let view = view_of(&room, &foes);
        strike(&mut room, player, Stroke::Left, &view);
        foes.iter().map(|id| lost(&room, *id)).collect::<Vec<f64>>()
    };
    let (pair, lone) = (struck(&[0.0, 0.6]), struck(&[0.0]));
    assert!(pair.iter().all(|taken| *taken > 0.0), "the sweep strikes both: {pair:?}");
    assert!(close(pair[0], lone[0]), "as one alone: {pair:?} against {lone:?}");
    let (mut room, player, _) = wielding(Kind::Sword, None, &[]);
    let fighter = foe(&room, player);
    room.set_fighter(player, Fighter { arms: combat::arms::BARE_HANDS, ..fighter });
    room.agile_counted(player, true);
    assert_eq!(room.agile_reach(player), 0.0, "no Agile with the sword put away");
}
