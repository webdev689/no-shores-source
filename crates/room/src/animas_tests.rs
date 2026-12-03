//! The Animas in the room once cast, each going with its caster: Tempest holding them aloft for its time and loosing an
//! orb from their raised hand every half second (every 0.4 s with Pursuit), each following where they aim and seeking
//! the foe nearest that aim; the Sunwell's ring riding at their feet; the Shadow Lashes in their hands, each crack
//! striking every foe in its cone and reach, Exposing them and healing the caster, kept longer by Dread. Each ends with
//! its time or its caster's fall, its status with it; while one is out no Anima charges, and one cast again (an
//! unbounded Art's) takes its place; a player leaving keeps neither their beat nor a crack under way. The rules a
//! caster could slip are `animas_rules_tests.rs`'s.

use crate::arts::arts_tests::{cast, room_with_player, stand_foe, wearing};
use crate::power::PLAYER_HARM;
use crate::{Aimed, CRACK, FighterId, Input, ORB, PlayerId, Room, SpellSeen};
use combat::anima::LASH_TICKS;
use combat::arms::Stroke;
use combat::fighter::Action;
use combat::{CombatInput, Intent, Status};
use gear::arts::arts;
use movement::Controls;

const TEMPEST: u8 = 1;
const SUNWELL: u8 = 4;
const LASHES: u8 = 7;

fn seen(room: &Room, kind: u8) -> Vec<SpellSeen> {
    room.spells_seen().filter(|spell| spell.kind == kind).collect()
}

fn health(room: &Room, id: FighterId) -> f64 {
    room.fighter(id).expect("in the room").health
}

fn left(room: &Room, id: FighterId, status: Status) -> u32 {
    room.fighter(id).expect("in the room").statuses.left(status)
}

fn ticked(room: &mut Room, ticks: u32) {
    for _ in 0..ticks {
        room.tick();
    }
}

/// The player aiming along `aim` (radians clockwise from north), at `mark` if it names a point.
fn aiming(room: &mut Room, player: PlayerId, aim: f64, mark: Option<[f64; 3]>) {
    let mut fighter = *room.fighter(player).expect("in");
    fighter.aim = aim;
    room.set_fighter(player, fighter);
    room.players.get_mut(&player).expect("in").casting.aimed = Aimed { mark, pitch: 0.0 };
}

/// A player's swing held over `ticks` ticks, one input a tick, looking north.
fn swinging(room: &mut Room, player: PlayerId, ticks: u32) {
    let combat = CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() };
    let after = room.player(player).expect("in").received;
    for sequence in after + 1..=after + ticks {
        let controls = Controls { yaw: 0.0, ..Controls::default() };
        let input = Input { sequence, intent: Intent { controls, combat }, seen: room.clock(), ..Input::default() };
        room.input(player, input).expect("taken");
        room.tick();
    }
}

#[test]
fn tempest_holds_its_caster_aloft_for_its_time_its_storm_at_their_raised_hand() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    cast(&mut room, player, TEMPEST, None, 0);
    let def = &arts().art(1).expect("Storm").anima;
    let life = combat::ticks(def.life_s);
    let storm = seen(&room, TEMPEST);
    assert_eq!(storm.first().map(|storm| storm.life), Some(life), "8 s at level 5");
    assert!(left(&room, player, Status::Tempest) + 2 >= life, "aloft as long");
    let feet = room.fighter(player).expect("in").body.z;
    let hand = storm.first().map_or([0.0; 3], |storm| storm.at);
    assert!((hand[2] - feet - 1.35 - def.hover_m).abs() < 1e-9, "the hand raised at the shoulder, hovering");
    ticked(&mut room, life);
    assert!(seen(&room, TEMPEST).is_empty(), "gone with its time");
    assert_eq!(left(&room, player, Status::Tempest), 0, "and down again");
}

#[test]
fn tempest_looses_an_orb_every_half_second_and_every_four_tenths_with_pursuit() {
    for (fragments, every) in [(&[][..], 30), (&[0][..], 24)] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 1, fragments);
        aiming(&mut room, player, 0.0, None);
        cast(&mut room, player, TEMPEST, None, 0);
        let mut loosed: std::collections::BTreeSet<u32> = seen(&room, ORB).iter().map(|orb| orb.id).collect();
        assert_eq!(loosed.len(), 1, "the first as it rises");
        for _ in 0..every * 3 {
            room.tick();
            loosed.extend(seen(&room, ORB).iter().map(|orb| orb.id));
        }
        assert_eq!(loosed.len(), 4, "then one each {every} ticks");
    }
}

#[test]
fn an_orb_follows_where_its_caster_aims_and_strikes_the_foe_nearest_that_aim() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    let (east, north) = (stand_foe(&mut room, 12.0, 0.0, 1000.0), stand_foe(&mut room, 0.0, -12.0, 1000.0));
    aiming(&mut room, player, core::f64::consts::FRAC_PI_2, None);
    cast(&mut room, player, TEMPEST, None, 0);
    assert_eq!(seen(&room, ORB).first().and_then(|orb| orb.seeks), Some(east), "aimed east, it seeks the foe there");
    let mut waited = 0;
    while health(&room, east) == 1000.0 && waited < 60 {
        room.tick();
        waited += 1;
    }
    let damage = arts().art(1).expect("Storm").anima.damage;
    assert!((1000.0 - health(&room, east) - damage * PLAYER_HARM).abs() < 1e-6, "struck once, a player's harm");
    assert_eq!(health(&room, north), 1000.0);
    aiming(&mut room, player, 0.0, Some([0.0, -12.0, 1.2]));
    ticked(&mut room, 31);
    assert_eq!(seen(&room, ORB).last().and_then(|orb| orb.seeks), Some(north), "the aim turned, the next follows it");
    ticked(&mut room, 60);
    assert!(health(&room, north) < 1000.0, "and strikes there");
}

#[test]
fn an_orb_aimed_where_no_foe_stands_is_spent_on_reaching_that_point() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0, Some([0.0, -9.0, 1.0]));
    cast(&mut room, player, TEMPEST, None, 0);
    let first = seen(&room, ORB).first().map(|orb| orb.id).expect("an orb");
    ticked(&mut room, 40);
    assert!(seen(&room, ORB).iter().all(|orb| orb.id != first), "spent at its mark, 9 m off, well inside its time");
}

#[test]
fn tempest_and_the_lashes_end_with_their_casters_fall_and_their_status_with_them() {
    for (art, spell, status) in [(1, TEMPEST, Status::Tempest), (3, LASHES, Status::Lashes)] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, art, &[]);
        cast(&mut room, player, spell, None, 0);
        assert!(left(&room, player, status) > 0);
        let mut fallen = *room.fighter(player).expect("in");
        fallen.action = Action::Dead { elapsed: 0 };
        room.set_fighter(player, fallen);
        ticked(&mut room, 2);
        assert!(seen(&room, spell).is_empty(), "spell {spell} goes with its caster's fall");
        assert_eq!(left(&room, player, status), 0);
    }
}

#[test]
fn no_anima_charges_while_one_is_out_and_one_cast_again_takes_its_place() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    let foe = stand_foe(&mut room, 0.0, -10.0, 1.0);
    aiming(&mut room, player, 0.0, None);
    cast(&mut room, player, TEMPEST, None, 60);
    assert!(room.fighter(foe).expect("lying there").dead(), "a kill while it is out");
    assert_eq!(room.player(player).expect("in").casting.anima, 0.0, "neither its time nor the kill charges it");
    // Full again only as a horde holds the Art unbounded: the new one takes its place.
    room.players.get_mut(&player).expect("in").casting.anima = 1.0;
    let before = seen(&room, TEMPEST).first().map(|storm| storm.id);
    cast(&mut room, player, TEMPEST, None, 0);
    let storms = seen(&room, TEMPEST);
    assert_eq!(storms.len(), 1, "one storm at a time");
    assert_ne!(storms.first().map(|storm| storm.id), before, "the new one");
    let life = combat::ticks(arts().art(1).expect("Storm").anima.life_s);
    assert!(left(&room, player, Status::Tempest) + 2 >= life, "aloft its whole time again");
}

#[test]
fn the_sunwells_ring_rides_at_its_casters_feet() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 2, &[]);
    cast(&mut room, player, SUNWELL, None, 0);
    let mut moved = *room.fighter(player).expect("in");
    moved.body.x = 40.0;
    room.set_fighter(player, moved);
    let other = room.join().expect("a room with space");
    let mut there = *room.fighter(other).expect("in");
    there.body = movement::standing(46.0, 0.0);
    room.set_fighter(other, there);
    ticked(&mut room, 2);
    let well = seen(&room, SUNWELL).first().map(|well| well.at).expect("the ring");
    assert!((well[0] - 40.0).abs() < 1e-9 && well[1].abs() < 1e-9, "at the caster's feet: {well:?}");
    assert!(left(&room, other, Status::Linked) > 0, "Linking those it reaches there");
}

#[test]
fn a_lashs_crack_strikes_each_foe_in_its_cone_and_reach_exposing_it_and_healing_its_caster() {
    for (fragments, share) in [(&[][..], 0.5), (&[0][..], 1.0)] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 3, fragments);
        let mut hurt = *room.fighter(player).expect("in");
        hurt.health = 40.0;
        room.set_fighter(player, hurt);
        // The crack turns toward the soft lock's target ahead, and the one aside stays within its cone of that aim.
        let (ahead, aside) = (stand_foe(&mut room, 1.0, -4.0, 1000.0), stand_foe(&mut room, -2.5, -3.5, 1000.0));
        let (behind, far) = (stand_foe(&mut room, 0.0, 4.0, 1000.0), stand_foe(&mut room, 0.0, -8.0, 1000.0));
        cast(&mut room, player, LASHES, None, 0);
        assert!(left(&room, player, Status::Lashes) > 0, "the lashes in hand");
        swinging(&mut room, player, LASH_TICKS.0 + 2);
        let damage = arts().art(3).expect("Shadow").anima.damage;
        for foe in [ahead, aside] {
            assert!((1000.0 - health(&room, foe) - damage * PLAYER_HARM).abs() < 1e-6, "struck in the cone");
            assert!(left(&room, foe, Status::Expose) > 0, "and Exposed");
        }
        assert_eq!([health(&room, behind), health(&room, far)], [1000.0, 1000.0], "behind and past its reach");
        let healed = health(&room, player) - 40.0;
        assert!((healed - 2.0 * damage * PLAYER_HARM * share).abs() < 1e-6, "healed {share} of it: {healed}");
        let crack = seen(&room, CRACK);
        assert!(crack.first().is_some_and(|crack| crack.seeks.is_some() && crack.heads.is_some()), "{crack:?}");
    }
}

#[test]
fn dread_keeps_the_lashes_two_seconds_longer_for_a_cosmic_kill_on_an_exposed_foe() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[4]);
    let foe = stand_foe(&mut room, 0.0, -3.0, 5.0);
    cast(&mut room, player, LASHES, None, 0);
    room.give(foe, Status::Expose, None, None);
    swinging(&mut room, player, LASH_TICKS.0 + 2);
    assert!(room.fighter(foe).expect("lying there").dead());
    let life = combat::ticks(arts().art(3).expect("Shadow").anima.life_s);
    assert_eq!(seen(&room, LASHES).first().map(|lashes| lashes.life), Some(life + 120));
    let held = left(&room, player, Status::Lashes);
    assert!(held > life, "the lashes held as long: {held}");
}

#[test]
fn a_lash_cracks_at_the_pace_the_arts_file_gives_it() {
    let def = &arts().art(3).expect("Shadow").anima;
    assert_eq!(combat::ticks(def.crack_s), LASH_TICKS.1, "the card's words and the rules' pace agree");
}

#[test]
fn a_player_leaving_mid_tempest_and_mid_crack_leaves_neither_their_beat_nor_their_crack_behind() {
    let (mut room, stormer) = room_with_player();
    let lasher = room.join().expect("a room with space");
    wearing(&mut room, stormer, 1, &[]);
    wearing(&mut room, lasher, 3, &[]);
    cast(&mut room, stormer, TEMPEST, None, 0);
    cast(&mut room, lasher, LASHES, None, 0);
    swinging(&mut room, lasher, 2);
    assert!(matches!(room.fighter(lasher).expect("in").action, Action::Attack(_)), "a crack under way");
    // Only the room's own maps show what it keeps of those gone.
    assert!(room.spells.beats.contains_key(&stormer) && room.cracking(lasher), "both held");
    room.part(stormer);
    room.part(lasher);
    room.tick();
    assert!(seen(&room, TEMPEST).is_empty() && seen(&room, LASHES).is_empty(), "their Animas gone with them");
    assert!(!room.spells.beats.contains_key(&stormer), "no beat kept for the stormer gone");
    assert!(!room.cracking(lasher), "no crack kept for the lasher gone");
}

#[test]
fn an_orb_steered_by_the_shared_rule_flies_as_the_room_steps_it() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.0, None);
    let foe = stand_foe(&mut room, 3.0, -14.0, 1000.0);
    cast(&mut room, player, TEMPEST, None, 0);
    let def = &arts().art(1).expect("Volt").anima;
    let first = seen(&room, ORB).first().map(|orb| orb.id).expect("an orb");
    let mut sought = false;
    for tick in 0..40 {
        // The aim swept east partway, and a mark set aside, so the rule is driven through a turn and a mark.
        if tick == 6 {
            aiming(&mut room, player, 0.6, None);
        }
        if tick == 14 {
            aiming(&mut room, player, 0.3, Some([4.0, -10.0, 1.5]));
        }
        let Some(orb) = seen(&room, ORB).into_iter().find(|orb| orb.id == first) else { break };
        let heads = orb.heads.expect("an orb heads a second on");
        let velocity = [0, 1, 2].map(|axis| heads[axis] - orb.at[axis]);
        let caster = *room.fighter(player).expect("in");
        let aimed = room.players.get(&player).expect("in").casting.aimed;
        let hand = crate::raised_hand([caster.body.x, caster.body.y, caster.body.z], caster.aim, def.hover_m);
        let chest = room.fighter(foe).expect("standing").chest();
        let flight = crate::OrbFlight { at: orb.at, velocity, seeks: orb.seeks };
        let steered = crate::steer_orb(flight, (hand, caster.aim, aimed), def, [(foe, chest)], |_| true);
        room.tick();
        let stepped = seen(&room, ORB).into_iter().find(|orb| orb.id == first);
        match (steered, stepped) {
            (Some(steered), Some(stepped)) => {
                let apart = crate::spells::distance(steered.at, stepped.at);
                assert!(apart < 1e-9, "tick {tick}: {steered:?} against {stepped:?}");
                assert_eq!(steered.seeks, stepped.seeks, "tick {tick}");
                sought |= stepped.seeks == Some(foe);
            }
            // Spent by the rule, or by what it touched: the room's alone to judge.
            (None, None) | (Some(_), None) => break,
            (None, Some(stepped)) => panic!("tick {tick}: the rule spent an orb the room flies on: {stepped:?}"),
        }
    }
    assert!(sought, "the orb sought the foe on its way");
}

#[test]
fn an_orb_loosed_by_the_shared_rule_leaves_the_hand_as_the_room_looses_it() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    aiming(&mut room, player, 0.4, None);
    let foe = stand_foe(&mut room, 4.0, -12.0, 1000.0);
    cast(&mut room, player, TEMPEST, None, 0);
    let def = &arts().art(1).expect("Volt").anima;
    let known: Vec<u32> = seen(&room, ORB).iter().map(|orb| orb.id).collect();
    for _ in 0..40 {
        // As the room steps the storm: the caster as they stand this tick, before the spells step.
        let caster = *room.fighter(player).expect("in");
        let aimed = room.players.get(&player).expect("in").casting.aimed;
        let hand = crate::raised_hand([caster.body.x, caster.body.y, caster.body.z], caster.aim, def.hover_m);
        let chest = room.fighter(foe).expect("standing").chest();
        let loosed = crate::loose_orb((hand, caster.aim, aimed), def, [(foe, chest)], |_| true);
        room.tick();
        let Some(orb) = seen(&room, ORB).into_iter().find(|orb| !known.contains(&orb.id)) else { continue };
        assert!(crate::spells::distance(orb.at, loosed.at) < 1e-9, "{orb:?} against {loosed:?}");
        let heads = crate::spells::moved_by(loosed.at, loosed.velocity, 1.0);
        assert!(crate::spells::distance(orb.heads.expect("heads"), heads) < 1e-9, "{orb:?} against {loosed:?}");
        assert_eq!(orb.seeks, loosed.seeks);
        assert_eq!(orb.seeks, Some(foe), "it seeks the foe by the aim");
        return;
    }
    panic!("no orb loosed in 40 ticks");
}
