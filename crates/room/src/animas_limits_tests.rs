//! Where the Animas' time and reach are held: Dread keeping the lashes for a crack's kill on their last tick or after
//! it, never past twice their own time; the story's owed Anima let go with the Art it was owed to and kept as a leaving
//! player's body is; Tempest and the Lashes lasting their spell's whole time however a player's inputs catch up; an orb
//! flying on through a foe across a boss's ring; Vanish rolling no one aloft; a crosshair's mark taken only near the
//! look; and a crack's and Linked's healing told as a spell's heal.

use crate::arts::Cast;
use crate::arts::arts_tests::{cast, room_with_player, stand_foe, wearing};
use crate::asks::Asked;
use crate::{Aimed, FighterId, Input, ORB, PlayerId, Room, SpellSeen};
use combat::anima::LASH_TICKS;
use combat::arms::Stroke;
use combat::fighter::Action;
use combat::{CombatInput, Intent, Status};
use gear::arts::{ArtAsk, arts};
use movement::{Controls, Mode};

const TEMPEST: u8 = 1;
const SUNWELL: u8 = 4;
const LASHES: u8 = 7;
const VANISH: u8 = 9;
/// Dread's place in the Shadow's Core.
const DREAD: u8 = 4;

fn seen(room: &Room, kind: u8) -> Vec<SpellSeen> {
    room.spells_seen().filter(|spell| spell.kind == kind).collect()
}

fn health(room: &Room, id: FighterId) -> f64 {
    room.fighter(id).expect("in the room").health
}

fn left(room: &Room, id: FighterId, status: Status) -> u32 {
    room.fighter(id).expect("in the room").statuses.left(status)
}

/// One input from the player, looking north with `combat`, waiting its turn; the room not ticked.
fn queue(room: &mut Room, player: PlayerId, combat: CombatInput) {
    let found = room.player(player).expect("in");
    let sequence = found.received + 1;
    let input = Input { sequence, intent: Intent { controls: Controls::default(), combat }, ..Input::default() };
    room.input(player, Input { seen: room.clock(), ..input }).expect("taken");
}

/// A swing held over `ticks` ticks, one input a tick.
fn swinging(room: &mut Room, player: PlayerId, ticks: u32) {
    for _ in 0..ticks {
        queue(room, player, CombatInput { attack: Some(Stroke::Down), ..CombatInput::default() });
        room.tick();
    }
}

/// A Shadow caster with Dread, their lashes out with `left` ticks to go and an Exposed foe of 5 health ahead.
fn lashing_with_dread(left: u32) -> (Room, PlayerId, FighterId, u32) {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[DREAD]);
    let foe = stand_foe(&mut room, 0.0, -3.0, 5.0);
    cast(&mut room, player, LASHES, None, 0);
    room.give(foe, Status::Expose, None, None);
    let lashes = room.spells.list.iter_mut().find(|spell| spell.kind == LASHES).expect("out");
    let own = lashes.life;
    lashes.life = lashes.age + left;
    (room, player, foe, own)
}

#[test]
fn dread_keeps_the_lashes_for_a_kill_by_a_crack_landing_on_their_last_tick_or_after_it() {
    for before in 1..=12 {
        let (mut room, player, foe, _) = lashing_with_dread(before);
        let life = seen(&room, LASHES).first().map(|lashes| lashes.life).expect("out");
        swinging(&mut room, player, LASH_TICKS.0 + 2);
        assert!(room.fighter(foe).expect("lying there").dead(), "{before} ticks left: the crack kills");
        let kept = seen(&room, LASHES).first().map(|lashes| lashes.life);
        assert_eq!(kept, Some(life + 120), "{before} ticks left as the crack began: kept 2 s longer");
        assert!(left(&room, player, Status::Lashes) > 100, "{before}: and held as long");
    }
}

#[test]
fn dread_keeps_the_lashes_at_most_to_twice_their_own_time() {
    let (mut room, player, foe, own) = lashing_with_dread(0);
    let lashes = room.spells.list.iter_mut().find(|spell| spell.kind == LASHES).expect("out");
    lashes.life = 2 * own - 30;
    swinging(&mut room, player, LASH_TICKS.0 + 2);
    assert!(room.fighter(foe).expect("lying there").dead());
    assert_eq!(seen(&room, LASHES).first().map(|lashes| lashes.life), Some(2 * own), "held to twice {own}");
}

#[test]
fn the_storys_owed_anima_is_let_go_as_another_art_is_worn() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    cast(&mut room, player, TEMPEST, None, 0);
    room.story = true;
    assert!(room.story_storm(player));
    room.answer(player, Asked::Art(ArtAsk::Wear { art: 2 }));
    while !seen(&room, TEMPEST).is_empty() {
        room.tick();
    }
    room.tick();
    let anima = room.player(player).expect("in").casting.anima;
    assert!(anima < 0.1, "the Sunwell starts empty, owed nothing of the Storm's: {anima}");
}

#[test]
fn a_leaving_players_body_keeps_the_storys_owed_anima_full_as_their_kept_arts_do() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    cast(&mut room, player, TEMPEST, None, 0);
    room.story = true;
    assert!(room.story_storm(player));
    let left = room.left_of(player, room.player(player).expect("in"));
    assert_eq!(left.anima, gear::left::share(1.0), "full, as `keep_casting` keeps it");
}

#[test]
fn tempest_and_the_lashes_last_their_spells_whole_time_for_a_player_whose_inputs_catch_up() {
    for (art, spell, status) in [(1, TEMPEST, Status::Tempest), (3, LASHES, Status::Lashes)] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, art, &[]);
        for _ in 0..10 {
            queue(&mut room, player, CombatInput::default());
            room.tick();
        }
        // Cast as the player falls 20 inputs behind, short of the view's lag; then the 20 come, 3 a tick at most.
        room.ask_cast(player, Some(Cast { spell, aim: None }));
        for _ in 0..20 {
            room.tick();
        }
        assert_eq!(seen(&room, spell).len(), 1, "spell {spell} out");
        for _ in 0..20 {
            queue(&mut room, player, CombatInput::default());
        }
        let mut last = None;
        for _ in 0..2000 {
            queue(&mut room, player, CombatInput::default());
            room.tick();
            let Some(out) = seen(&room, spell).first().copied() else { break };
            last = Some((out.age, out.life));
            assert!(left(&room, player, status) > 0, "spell {spell}: its status holds the caster at {}", out.age);
        }
        let (age, life) = last.expect("it was out");
        assert_eq!(age + 1, life, "spell {spell} lasts its whole time");
    }
}

#[test]
fn an_orb_flies_on_through_a_foe_across_a_boss_ring_to_the_one_on_its_casters_side() {
    let (mut room, player) = room_with_player();
    let grid = |value: f64| {
        serde_json::json!({ "width": 4, "height": 4, "left_m": -2000.0, "top_m": -2000.0, "cell_m": 1000.0,
            "first_column": 0, "first_row": 0, "data": vec![value; 16] })
    };
    let ground = serde_json::json!({ "land": grid(0.0), "lake_level": vec![-50.0; 16], "rivers": [], "roads": [],
        "towns": [], "coast": grid(5000.0), "across": grid(-50.0), "pads": [], "seed": 7 });
    let ring = movement::Fence { x: 0.0, y: -10.0, radius: 4.0 };
    room.floor = crate::Floor::Land(Box::new(serde_json::from_value(ground).expect("ground")), Some(ring));
    wearing(&mut room, player, 1, &[]);
    let (across, beyond) = (stand_foe(&mut room, 0.28, -10.0, 1000.0), stand_foe(&mut room, 0.28, -20.0, 1000.0));
    room.players.get_mut(&player).expect("in").casting.aimed = Aimed::default();
    cast(&mut room, player, TEMPEST, None, 0);
    assert_eq!(seen(&room, ORB).first().and_then(|orb| orb.seeks), Some(beyond), "the one on its side sought");
    for _ in 0..80 {
        room.tick();
    }
    assert_eq!(health(&room, across), 1000.0, "the one across the ring untouched");
    assert!(health(&room, beyond) < 1000.0, "the orb flew on through it and struck");
}

#[test]
fn vanish_rolls_no_one_aloft_in_a_tempest_as_no_dodge_starts_there() {
    for aloft in [false, true] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 3, &[]);
        if aloft {
            room.give(player, Status::Tempest, Some(600), Some(player));
        }
        cast(&mut room, player, VANISH, None, 0);
        let fighter = room.fighter(player).expect("in");
        assert_eq!(matches!(fighter.action, Action::Dodge { .. }), !aloft, "rolled only afoot: {:?}", fighter.action);
        assert_eq!(fighter.body.mode == Mode::Ground, aloft, "aloft, the body stays where it hovers");
        assert!(left(&room, player, Status::Veiled) > 0, "veiled either way");
    }
}

#[test]
fn a_mark_is_taken_only_within_forty_five_degrees_of_the_look_across_the_ground() {
    let hover = arts().art(1).expect("Storm").anima.hover_m;
    for (degrees, taken) in [(40.0_f64, true), (50.0, false)] {
        let (mut room, player) = room_with_player();
        wearing(&mut room, player, 1, &[]);
        let hand = [0.28, -0.55, 1.35 + hover];
        let (sin, cos) = (libm::sin(degrees.to_radians()), libm::cos(degrees.to_radians()));
        let mark = [hand[0] + 15.0 * sin, hand[1] - 15.0 * cos, hand[2]];
        room.players.get_mut(&player).expect("in").casting.aimed = Aimed { mark: Some(mark), pitch: 0.0 };
        cast(&mut room, player, TEMPEST, None, 0);
        let orb = seen(&room, ORB).first().map(|orb| orb.at).expect("an orb");
        room.tick();
        let next = seen(&room, ORB).first().map(|orb| orb.at).expect("flying");
        let heading = libm::atan2(next[0] - orb[0], -(next[1] - orb[1])).to_degrees();
        let wanted = if taken { degrees } else { 0.0 };
        assert!((heading - wanted).abs() < 6.0, "{degrees} degrees off the look: flies {heading}");
    }
}

#[test]
fn the_soft_locks_reach_under_the_lashes_is_the_lash_reach_the_arts_file_gives() {
    let def = &arts().art(3).expect("Shadow").anima;
    assert!((def.reach - combat::anima::LASH_REACH).abs() < 1e-12, "the card's reach and the rules' agree");
}

/// The heals told as a spell's, by whom and to whom, and how much.
fn spell_heals(room: &Room) -> Vec<(FighterId, FighterId, f64)> {
    let heals = room.events.iter().filter(|event| event.kind == crate::EventKind::Healed);
    let spells = heals.filter(|event| event.how == Some(crate::How::Spell));
    spells.map(|event| (event.striker, event.defender, event.amount)).collect()
}

#[test]
fn a_cracks_healing_is_told_as_one_spells_heal_summed_over_the_foes_it_struck() {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 3, &[]);
    let mut hurt = *room.fighter(player).expect("in");
    hurt.health = 40.0;
    room.set_fighter(player, hurt);
    stand_foe(&mut room, 0.0, -3.0, 1000.0);
    stand_foe(&mut room, 1.0, -4.0, 1000.0);
    cast(&mut room, player, LASHES, None, 0);
    swinging(&mut room, player, LASH_TICKS.0 + 2);
    let healed = health(&room, player) - 40.0;
    let damage = arts().art(3).expect("Shadow").anima.damage * crate::power::PLAYER_HARM;
    assert!((healed - damage).abs() < 1e-6, "half of two foes' harm: {healed}");
    let told = spell_heals(&room);
    assert_eq!(told.len(), 1, "one heal for the crack: {told:?}");
    assert_eq!((told[0].0, told[0].1), (player, player));
    assert!((told[0].2 - healed).abs() < 1e-9, "all it gave: {told:?}");
}

#[test]
fn linkeds_healing_is_told_as_a_spells_heal_each_second_to_each_player_it_gives_health_to() {
    let (mut room, player) = room_with_player();
    let (hurt, whole) = (room.join().expect("space"), room.join().expect("space"));
    for (id, x, health) in [(player, 0.0, 40.0), (hurt, 2.0, 40.0), (whole, -2.0, 0.0)] {
        let mut fighter = *room.fighter(id).expect("in");
        fighter.body = movement::standing(x, 0.0);
        fighter.health = if health > 0.0 { health } else { fighter.health_max };
        room.set_fighter(id, fighter);
    }
    wearing(&mut room, player, 2, &[]);
    cast(&mut room, player, SUNWELL, None, 120);
    let told = spell_heals(&room);
    for id in [player, hurt] {
        let theirs: Vec<_> = told.iter().filter(|heal| heal.1 == id).collect();
        assert!(theirs.len() >= 2, "{id}: told each second: {told:?}");
        assert!(theirs.iter().all(|heal| heal.0 == player && heal.2 > 0.0), "{id}: by the caster: {theirs:?}");
    }
    assert!(told.iter().all(|heal| heal.1 != whole), "none told to a player it gave nothing: {told:?}");
}

/// What a player takes from a foe's blow and from its shot, a pace ahead, hovering in a Tempest or on foot.
fn taken_from_a_foe(aloft: bool) -> [f64; 2] {
    let (mut room, player) = room_with_player();
    wearing(&mut room, player, 1, &[]);
    let mut sturdy = *room.fighter(player).expect("in");
    (sturdy.health, sturdy.health_max) = (10_000.0, 10_000.0);
    room.set_fighter(player, sturdy);
    if aloft {
        cast(&mut room, player, TEMPEST, None, 0);
        room.spells.list.retain(|spell| spell.kind != ORB);
    }
    assert_eq!(left(&room, player, Status::Tempest) > 0, aloft, "hovering: {aloft}");
    let foe = stand_foe(&mut room, 0.0, -1.5, 1000.0);
    let striker = *room.fighter(foe).expect("stood");
    let swing = combat::judge::swing_blow(foe, &striker, &crate::arts::arts_tests::chop(), player);
    let bolt = combat::shots::loose(foe, combat::Ranged::Bow, striker.chest(), core::f64::consts::PI, 0.0, 1.0);
    let shot = combat::judge::shot_blow(&bolt, [0.0, -1.5]);
    [(swing, crate::How::Swing), (shot, crate::How::Shot)].map(|(blow, how)| {
        let then = *room.fighter(player).expect("in");
        room.judge_now(&blow, how, player, &then, None);
        then.health - health(&room, player)
    })
}

#[test]
fn tempest_halves_the_harm_its_caster_takes_from_a_foes_blow_and_its_shot() {
    let (afoot, aloft) = (taken_from_a_foe(false), taken_from_a_foe(true));
    for (name, (afoot, aloft)) in ["blow", "shot"].into_iter().zip(afoot.into_iter().zip(aloft)) {
        assert!(afoot > 0.0, "the {name} harms on foot");
        assert!((aloft - afoot / 2.0).abs() < 1e-9, "the {name}: {aloft} aloft, half of {afoot} on foot");
    }
}
