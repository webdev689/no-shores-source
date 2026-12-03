use super::*;
use crate::players::Input;
use combat::{CombatInput, Intent};
use movement::Controls;

/// The Test Ground with a pond north of its spawn, from 2 m out, and a player who holds the rod facing it.
fn at_the_pond() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.set_pond(Some(Pond { corners: [[-5.0, -20.0], [5.0, -2.0]], surface: 0.0 }));
    let player = room.join().expect("a room with space");
    let mut character = gear::Character::starting();
    character.take_rod();
    assert!(room.restore_character(player, &character.to_json()));
    (room, player)
}

/// One input of the rod's: Use held or not, the attack held or not, looking along `yaw` (radians).
fn rod(room: &Room, player: PlayerId, rod: u8, attack: bool, yaw: f64) -> Input {
    let sequence = room.player(player).expect("in").received + 1;
    let controls = Controls { yaw, ..Controls::default() };
    let attack = attack.then_some(combat::arms::Stroke::Left);
    let combat = CombatInput { attack, ..CombatInput::default() };
    Input { sequence, intent: Intent { controls, combat }, seen: room.clock(), rod, ..Input::default() }
}

/// The input taken and the room's tick run.
fn press(room: &mut Room, player: PlayerId, buttons: u8, attack: bool, yaw: f64) {
    let input = rod(room, player, buttons, attack, yaw);
    room.input(player, input).expect("taken");
    room.tick();
}

fn line(room: &Room, player: PlayerId) -> Option<&Angling> {
    room.player(player).expect("in").angling.as_ref()
}

/// Casts with Use held a second, looking north.
fn cast(room: &mut Room, player: PlayerId) {
    for _ in 0..60 {
        press(room, player, ROD_HELD, false, 0.0);
    }
    press(room, player, 0, false, 0.0);
}

/// Waits until the fish bites, then makes it `catch`, whatever the dice gave: one in 40 casts brings up a weapon.
fn bitten_by(room: &mut Room, player: PlayerId, catch: Catch) {
    while line(room, player).is_some_and(|angling| angling.act.phase != Phase::Tug) {
        press(room, player, 0, false, 0.0);
    }
    let angling = room.players.get_mut(&player).expect("in").angling.as_mut().expect("out");
    angling.catch = Some(catch);
    angling.act.fish_on(fishing::catch::bite_of(catch, 1.0, false, 0));
}

/// Waits out the bite, strikes, and reels with the look on the fish until the line ends.
fn reel_in(room: &mut Room, player: PlayerId) {
    while line(room, player).is_some_and(|angling| angling.act.phase != Phase::Tug) {
        press(room, player, 0, false, 0.0);
    }
    press(room, player, 0, true, 0.0);
    while line(room, player).is_some_and(|angling| !angling.act.done()) {
        let act = &line(room, player).expect("out").act;
        let on = (act.cast_yaw + act.fish_deg).to_radians();
        press(room, player, ROD_HELD, false, on);
    }
}

#[test]
fn a_cast_is_refused_without_the_rod_away_from_water_and_in_a_fight() {
    let (mut room, player) = at_the_pond();
    room.players.get_mut(&player).expect("in").character.catches.rod = false;
    press(&mut room, player, ROD_HELD, false, 0.0);
    assert_eq!(room.player(player).expect("in").answer, crate::asks::answer_code(Err(Refusal::NoRod)));
    assert!(line(&room, player).is_none());

    room.players.get_mut(&player).expect("in").character.catches.rod = true;
    press(&mut room, player, 0, false, 0.0);
    press(&mut room, player, ROD_HELD, false, core::f64::consts::PI);
    assert_eq!(room.player(player).expect("in").answer, crate::asks::answer_code(Err(Refusal::NoWater)), "south");

    room.players.get_mut(&player).expect("in").struck_at = Some(room.clock());
    press(&mut room, player, 0, false, 0.0);
    press(&mut room, player, ROD_HELD, false, 0.0);
    assert_eq!(room.player(player).expect("in").answer, crate::asks::answer_code(Err(Refusal::FishingInFight)));
    assert!(line(&room, player).is_none());
}

#[test]
fn a_dungeon_and_a_social_space_are_fished_in_nowhere() {
    let (mut room, player) = at_the_pond();
    room.counters = Some(vec![crate::asks::Counter { kind: crate::asks::CounterKind::Mail, at: [30.0, 0.0] }]);
    press(&mut room, player, ROD_HELD, false, 0.0);
    assert_eq!(room.player(player).expect("in").answer, crate::asks::answer_code(Err(Refusal::NoFishingHere)));
}

#[test]
fn a_whole_catch_through_the_rooms_tick_is_counted_and_told() {
    let (mut room, player) = at_the_pond();
    cast(&mut room, player);
    let angling = line(&room, player).expect("the line is out");
    assert!(angling.act.bitten, "the room reckoned the wait as the line flew");
    assert!(angling.act.throw_m > 6.0);
    bitten_by(&mut room, player, Catch::Fish { kind: 5, size_cm: 41, trophy: false });
    reel_in(&mut room, player);
    let found = room.player(player).expect("in");
    let angling = found.angling.as_ref().expect("it lingers, told");
    assert_eq!(angling.act.ended, Ended::Landed, "{:?}", angling.act);
    assert_eq!((found.character.catches.count(5), found.character.catches.biggest(5)), (1, 41));
    let seen = room.anglers_seen();
    assert_eq!((seen[0].player, seen[0].caught, seen[0].size_cm, seen[0].record), (player, 5, 41, true));
    for _ in 0..LINGER_TICKS {
        room.tick();
    }
    assert!(room.anglers_seen().is_empty());
}

#[test]
fn a_fishs_count_stops_at_999() {
    let (mut room, player) = at_the_pond();
    room.players.get_mut(&player).expect("in").character.catches.counts = vec![999; fishing::fish().len()];
    cast(&mut room, player);
    bitten_by(&mut room, player, Catch::Fish { kind: 0, size_cm: 50, trophy: false });
    reel_in(&mut room, player);
    assert_eq!(room.player(player).expect("in").character.catches.count(0), 999);
}

#[test]
fn a_weapon_from_the_water_is_kept_as_found_loot() {
    let (mut room, player) = at_the_pond();
    let before = room.player(player).expect("in").character.items.len();
    cast(&mut room, player);
    bitten_by(&mut room, player, Catch::Weapon);
    reel_in(&mut room, player);
    let character = &room.player(player).expect("in").character;
    let from_the_water = character.items.values().filter(|(item, _)| item.source == gear::Source::Fishing).count();
    let laid = room.drops_for(player).count();
    assert_eq!(from_the_water + laid, 1, "kept, or laid at their feet for want of room");
    assert!(character.items.len() >= before);
    assert_eq!(room.anglers_seen()[0].caught, WEAPON_CAUGHT);
}

#[test]
fn stepping_away_puts_the_line_away() {
    let (mut room, player) = at_the_pond();
    cast(&mut room, player);
    let mut fighter = *room.fighter(player).expect("in");
    fighter.body.x += 2.0;
    room.set_fighter(player, fighter);
    room.tick();
    assert_eq!(line(&room, player).expect("told").act.ended, Ended::PutAway);
}

#[test]
fn the_waters_follow_the_climate_the_night_and_the_storm() {
    let (waters, _) = waters_at(Place::Shore, "tundra", [0.0, 0.0], 0.0, false);
    assert_eq!(waters.band, Band::Cold);
    let midnight = waters_at(Place::Shore, "desert", [0.0, 500_000.0], 0.0, false).0;
    assert!(midnight.night && midnight.band == Band::Warm);
    let noon = waters_at(Place::Shore, "desert", [0.0, 500_000.0], sky::clock::DAY_S / 2.0, false).0;
    assert!(!noon.night);
}

#[test]
fn a_cast_turned_off_the_water_as_it_is_drawn_back_lands_nowhere() {
    let (mut room, player) = at_the_pond();
    for _ in 0..60 {
        press(&mut room, player, ROD_HELD, false, 0.0);
    }
    press(&mut room, player, 0, false, std::f64::consts::PI);
    let angling = line(&room, player).expect("told");
    assert_eq!(angling.act.ended, Ended::PutAway, "the line turned south lands on dry ground");
    assert!(angling.catch.is_none(), "and nothing bites it");
}

#[test]
fn nothing_of_the_fish_is_known_or_sent_until_it_bites() {
    let (mut room, player) = at_the_pond();
    cast(&mut room, player);
    let plain = fishing::act::Bite::default();
    let sent = |room: &Room| room.anglers_seen()[0].act[7..11].to_vec();
    assert!(line(&room, player).expect("out").catch.is_none(), "no fish chosen as the line flies or waits");
    assert_eq!(sent(&room), vec![plain.fight, plain.rest[0], plain.rest[1], plain.speed], "nothing of one sent");
    while line(&room, player).is_some_and(|angling| angling.act.phase != Phase::Tug) {
        assert!(line(&room, player).expect("out").catch.is_none());
        press(&mut room, player, 0, false, 0.0);
    }
    let catch = line(&room, player).expect("out").catch.expect("rolled as it bites");
    let rolled = fishing::catch::bite_of(catch, 1.0, false, 0);
    assert_eq!(sent(&room), vec![rolled.fight, rolled.rest[0], rolled.rest[1], rolled.speed]);
}

#[test]
fn a_line_out_takes_the_inputs_spell_as_it_takes_its_swing() {
    let (mut room, player) = at_the_pond();
    cast(&mut room, player);
    let mut input = rod(&room, player, 0, true, 0.0);
    input.cast = Some(crate::arts::Cast { spell: 0, aim: None });
    room.angle(player, &mut input);
    assert_eq!((input.cast, input.intent.combat.attack), (None, None), "neither cast nor swung while fishing");
}
