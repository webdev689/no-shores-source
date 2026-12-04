//! A Crossing in its room: a player's swing or arrow throws a lever, its section laid the moment it is, and turns a
//! wheel, its floats standing risen twelve seconds on; each carried in the snapshot's bits after every other
//! breakable and told to every player; all standing again with the chests, never while a living body is over the
//! space; and a wipe at the Abyss keeps them as they are.

use super::{CROSSING_RISE_TICKS, works_crossing};
use crate::dungeon_ground::breakables::Kind;
use crate::judging::EventKind;
use crate::{PlayerId, Room};
use combat::Happening;
use combat::sight::bearing;
use dungeon::{Crossing, CrossingKind, Dungeon, Space};
use movement::Block;

/// A room of the first test dungeon with a Crossing that opens by `kind`, a player in it and its foes fallen; its laid
/// dungeon, and that Crossing's space.
fn crossing_room(kind: CrossingKind) -> (Room, Dungeon, Space, PlayerId) {
    let styles = dungeon::STYLES;
    let opens = |space: &&Space| space.crossing.as_ref().is_some_and(|crossing| crossing.kind == kind);
    let (seed, laid) = (0..400_u32)
        .map(|seed| (seed, Dungeon::forge(seed, styles[seed as usize % styles.len()])))
        .find(|(_, laid)| laid.spaces.iter().any(|space| opens(&space)))
        .expect("a Crossing");
    let space = laid.spaces.iter().find(opens).expect("its space").clone();
    let end = (1, foes::Rank::Miniboss);
    let mut room = Room::laid_dungeon(&format!("crossing {seed}"), &laid, Some((5, 9)), end, None).expect("a dungeon");
    let player = room.join().expect("in");
    room.tick();
    for found in room.foes.values_mut() {
        found.fighter.health = 0.0;
        found.fighter.action = combat::fighter::Action::Dead { elapsed: 0 };
    }
    room.tick();
    (room, laid, space, player)
}

fn crossing(space: &Space) -> &Crossing {
    space.crossing.as_ref().expect("a Crossing")
}

/// A box as a block.
fn block(&[min_x, min_y, max_x, max_y, bottom, top]: &[f64; 6]) -> Block {
    Block { min_x, min_y, max_x, max_y, top, bottom }
}

/// The breakable that is a Crossing's piece of box `at`, by its number.
fn piece(room: &Room, kind: Kind, at: [f64; 6]) -> usize {
    let list = &room.finds.breakables.list;
    list.iter().position(|each| each.kind == kind && each.at == at).expect("its piece")
}

/// Stands the player at feet `at`, aimed at `toward`.
fn stand(room: &mut Room, player: PlayerId, at: [f64; 3], toward: [f64; 2]) {
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (at[0], at[1], at[2]);
    there.aim = bearing([at[0], at[1]], toward);
    there.body.facing = there.aim;
    room.set_fighter(player, there);
}

/// Stands the player on ledge `on` a metre from a piece's box `at` toward the ledge's middle, aimed at the piece.
fn beside(room: &mut Room, player: PlayerId, on: &[f64; 6], at: &[f64; 6]) -> [f64; 3] {
    let [x, y] = [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3])];
    let [to_x, to_y] = [f64::midpoint(on[0], on[2]) - x, f64::midpoint(on[1], on[3]) - y];
    let far = libm::hypot(to_x, to_y).max(1e-9);
    let feet = [x + to_x / far, y + to_y / far, on[5]];
    stand(room, player, feet, [x, y]);
    feet
}

fn swing(room: &mut Room, player: PlayerId) {
    let striker = *room.fighter(player).expect("in");
    room.happened(player, &striker, Some(Happening::Struck(crate::arts::arts_tests::chop())), &[]);
}

fn broke(room: &Room) -> Vec<f64> {
    room.events.iter().filter(|event| event.kind == EventKind::Broke).map(|event| event.amount).collect()
}

fn laid_count(room: &Room, open: &[f64; 6]) -> usize {
    room.blocks.iter().filter(|each| **each == block(open)).count()
}

/// The player stood on its way in's landing, outside the space's rim, and the room ticked once.
fn step_out(room: &mut Room, laid: &Dungeon, space: &Space, player: PlayerId) {
    let [x, y] = laid.centre(space.entry);
    stand(room, player, [x, y, laid.floor_of(space.entry)], [x, y + 1.0]);
    room.tick();
}

#[test]
fn a_players_swing_throws_a_lever_laying_its_section_at_once_told_to_all_and_carried_after_every_other_bit() {
    let (mut room, _, space, player) = crossing_room(CrossingKind::Drawbridge);
    let crossing = crossing(&space);
    let list = &room.finds.breakables.list;
    let first = list.iter().position(|each| works_crossing(each.kind)).expect("its pieces");
    assert!(list[first..].iter().all(|each| works_crossing(each.kind) && each.solid.is_none()), "last, none solid");
    let lever = piece(&room, Kind::Lever, crossing.levers[0]);
    assert_eq!(laid_count(&room, &crossing.opens[0]), 0, "raised, no solid");
    beside(&mut room, player, &space.ledges[crossing.platforms[0]], &crossing.levers[0]);
    swing(&mut room, player);
    assert!(!room.finds.breakables.list[lever].standing, "thrown");
    assert_eq!(laid_count(&room, &crossing.opens[0]), 1, "its section laid at once");
    assert_eq!(laid_count(&room, &crossing.opens[1]), 0, "the next still raised");
    assert_eq!(broke(&room), [lever as f64], "every player told");
    let bits = room.broken_bits();
    let set: Vec<usize> = (0..bits.len() * 8).filter(|&nth| bits[nth / 8] & (1 << (nth % 8)) != 0).collect();
    assert_eq!(set, [lever], "its bit alone");
    swing(&mut room, player);
    assert_eq!((laid_count(&room, &crossing.opens[0]), broke(&room).len()), (1, 1), "thrown once");
}

#[test]
fn a_players_arrow_stopped_at_a_lever_throws_it() {
    let (mut room, _, space, player) = crossing_room(CrossingKind::Drawbridge);
    let crossing = crossing(&space);
    let lever = piece(&room, Kind::Lever, crossing.levers[0]);
    let feet = beside(&mut room, player, &space.ledges[crossing.platforms[0]], &crossing.levers[0]);
    let at = crossing.levers[0];
    let way = bearing([feet[0], feet[1]], [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3])]);
    let shot = combat::shots::loose(player, combat::Ranged::Bow, [feet[0], feet[1], feet[2] + 1.2], way, 0.0, 1.0);
    let fighter = *room.fighter(player).expect("in");
    room.happened(player, &fighter, Some(Happening::Loosed(shot)), &[]);
    for _ in 0..10 {
        room.fly_shots();
    }
    assert!(!room.finds.breakables.list[lever].standing, "thrown by the arrow");
    assert_eq!(laid_count(&room, &crossing.opens[0]), 1);
}

#[test]
fn a_turned_wheel_raises_its_floats_twelve_seconds_on_and_no_hit_raises_them_sooner() {
    let (mut room, laid, space, player) = crossing_room(CrossingKind::Flood);
    let crossing = crossing(&space);
    let wheel = piece(&room, Kind::Wheel, crossing.levers[0]);
    let flood = wheel + 1;
    assert_eq!(room.finds.breakables.list[flood].kind, Kind::Flood);
    beside(&mut room, player, &space.ledges[0], &crossing.levers[0]);
    swing(&mut room, player);
    let list = &room.finds.breakables.list;
    assert!(!list[wheel].standing && list[flood].standing, "turned, the water rising");
    let risen = |room: &Room| crossing.opens.iter().all(|float| laid_count(room, float) == 1);
    let sunk = |room: &Room| crossing.opens.iter().all(|float| laid_count(room, float) == 0);
    for _ in 0..CROSSING_RISE_TICKS - 10 {
        room.tick();
    }
    // An Art over the whole space reaches the flood, which no hit raises.
    let floats = room.finds.breakables.list[flood].at;
    let middle = [f64::midpoint(floats[0], floats[2]), f64::midpoint(floats[1], floats[3]), floats[5]];
    room.break_near(player, middle, (60.0, 60.0), None);
    assert!(room.finds.breakables.list[flood].standing && sunk(&room), "no float a solid while it rises");
    for _ in 0..20 {
        room.tick();
    }
    assert!(!room.finds.breakables.list[flood].standing && risen(&room), "risen, every float a solid");
    let told = broke(&room).into_iter().filter(|&number| number >= wheel as f64).collect::<Vec<_>>();
    assert_eq!(told, [wheel as f64, flood as f64], "each told once, the flood as it rises");
    // Stood again with the chests once no one is over it, the water sinks and its wheel stands to be turned again.
    room.finds.drawn = false;
    step_out(&mut room, &laid, &space, player);
    room.tick();
    let list = &room.finds.breakables.list;
    assert!(list[wheel].standing && list[flood].standing && sunk(&room), "stood again");
}

#[test]
fn a_wheel_stood_again_before_its_water_has_risen_raises_nothing() {
    let (mut room, laid, space, player) = crossing_room(CrossingKind::Flood);
    let crossing = crossing(&space);
    let wheel = piece(&room, Kind::Wheel, crossing.levers[0]);
    beside(&mut room, player, &space.ledges[0], &crossing.levers[0]);
    swing(&mut room, player);
    room.finds.drawn = false;
    step_out(&mut room, &laid, &space, player);
    room.tick();
    assert!(room.finds.breakables.list[wheel].standing, "stood again");
    for _ in 0..CROSSING_RISE_TICKS + 10 {
        room.tick();
    }
    assert!(room.finds.breakables.list[wheel + 1].standing, "its flood never risen");
    assert!(crossing.opens.iter().all(|float| laid_count(&room, float) == 0));
}

#[test]
fn a_flood_still_rising_as_the_chests_are_drawn_again_never_rises_and_its_wheel_stands_again_with_it_sunk() {
    let (mut room, laid, space, player) = crossing_room(CrossingKind::Flood);
    let crossing = crossing(&space);
    let wheel = piece(&room, Kind::Wheel, crossing.levers[0]);
    beside(&mut room, player, &space.ledges[0], &crossing.levers[0]);
    swing(&mut room, player);
    // Drawn again while the player still stands at the wheel, over the space: the wheel waits for them to go.
    room.finds.drawn = false;
    for _ in 0..CROSSING_RISE_TICKS + 10 {
        room.tick();
    }
    assert!(room.finds.breakables.list[wheel + 1].standing, "the drawing again stopped its water rising");
    step_out(&mut room, &laid, &space, player);
    room.tick();
    let list = &room.finds.breakables.list;
    assert!(list[wheel].standing && list[wheel + 1].standing, "its wheel stood again, to be turned again");
    assert!(crossing.opens.iter().all(|float| laid_count(&room, float) == 0), "no float a solid");
}

#[test]
fn a_wheel_turned_again_while_its_water_rises_lays_each_float_once() {
    let (mut room, laid, space, player) = crossing_room(CrossingKind::Flood);
    let crossing = crossing(&space);
    let wheel = piece(&room, Kind::Wheel, crossing.levers[0]);
    beside(&mut room, player, &space.ledges[0], &crossing.levers[0]);
    swing(&mut room, player);
    room.finds.drawn = false;
    step_out(&mut room, &laid, &space, player);
    room.tick();
    assert!(room.finds.breakables.list[wheel].standing, "stood again, its first turn's water still rising");
    beside(&mut room, player, &space.ledges[0], &crossing.levers[0]);
    swing(&mut room, player);
    for _ in 0..CROSSING_RISE_TICKS + 10 {
        room.tick();
    }
    assert!(crossing.opens.iter().all(|float| laid_count(&room, float) == 1), "each float laid once");
    room.finds.drawn = false;
    step_out(&mut room, &laid, &space, player);
    room.tick();
    assert!(crossing.opens.iter().all(|float| laid_count(&room, float) == 0), "and all taken as it sinks");
}

#[test]
fn a_fallen_player_lying_on_a_lowered_section_holds_it_down() {
    let (mut room, _, space, player) = crossing_room(CrossingKind::Drawbridge);
    let crossing = crossing(&space);
    let lever = piece(&room, Kind::Lever, crossing.levers[0]);
    beside(&mut room, player, &space.ledges[crossing.platforms[0]], &crossing.levers[0]);
    swing(&mut room, player);
    let section = crossing.opens[0];
    let on = [f64::midpoint(section[0], section[2]), f64::midpoint(section[1], section[3]), section[5]];
    stand(&mut room, player, on, [on[0], on[1] + 1.0]);
    let mut fallen = *room.fighter(player).expect("in");
    fallen.health = 0.0;
    fallen.action = combat::fighter::Action::Dead { elapsed: 0 };
    room.set_fighter(player, fallen);
    room.finds.drawn = false;
    for _ in 0..3 {
        room.tick();
    }
    assert!(!room.finds.breakables.list[lever].standing, "a revive would stand them up over the drop");
    assert_eq!(laid_count(&room, &section), 1);
}

#[test]
fn a_thrown_lever_stands_again_with_the_chests_only_once_no_living_body_is_over_the_space() {
    let (mut room, laid, space, player) = crossing_room(CrossingKind::Drawbridge);
    let crossing = crossing(&space);
    let lever = piece(&room, Kind::Lever, crossing.levers[0]);
    beside(&mut room, player, &space.ledges[crossing.platforms[0]], &crossing.levers[0]);
    swing(&mut room, player);
    // Out on the section itself, then back on the platform: over the space, it holds.
    let section = crossing.opens[0];
    let on = [f64::midpoint(section[0], section[2]), f64::midpoint(section[1], section[3]), section[5]];
    stand(&mut room, player, on, [on[0], on[1] + 1.0]);
    room.finds.drawn = false;
    for _ in 0..3 {
        room.tick();
    }
    let held = room.finds.breakables.list[lever];
    assert!(!held.standing && held.waits && laid_count(&room, &section) == 1, "never from under a body");
    step_out(&mut room, &laid, &space, player);
    assert!(room.finds.breakables.list[lever].standing, "stood again once no one is over the space");
    assert_eq!(laid_count(&room, &section), 0, "raised again");
}

#[test]
fn a_wipe_at_the_abyss_keeps_a_crossing_as_it_stands() {
    let (mut room, _, space, player) = crossing_room(CrossingKind::Drawbridge);
    let crossing = crossing(&space);
    let lever = piece(&room, Kind::Lever, crossing.levers[0]);
    beside(&mut room, player, &space.ledges[crossing.platforms[0]], &crossing.levers[0]);
    swing(&mut room, player);
    room.start_over();
    room.tick();
    assert!(!room.finds.breakables.list[lever].standing, "still thrown");
    assert_eq!(laid_count(&room, &crossing.opens[0]), 1, "its section still laid");
}
