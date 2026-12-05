//! The Angler's trade asked at her counter alone, her wares paid in fish and held once; and a rod's skin, worn
//! anywhere, cast with and shown to everyone near.

use crate::asks::{Counter, CounterKind, answer_code};
use crate::gather::fishing::ROD_HELD;
use crate::{Asked, Input, PlayerId, Room};
use gear::{Ask, Refusal};

/// A room with the Angler's counter and the Tailor's, and a player holding 30 of every kind of fish.
fn at_the_quay() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.counters = Some(vec![
        Counter { kind: CounterKind::Angler, at: [10.0, 0.0] },
        Counter { kind: CounterKind::Tailor, at: [-10.0, 0.0] },
    ]);
    let player = room.join().expect("a room with space");
    room.players.get_mut(&player).expect("in").character.catches.counts = vec![30; fishing::fish().len()];
    (room, player)
}

/// Asks `asked` standing at (x, 0), and answers the room's answer.
fn ask_at(room: &mut Room, player: PlayerId, x: f64, asked: Ask) -> u8 {
    let mut fighter = *room.fighter(player).expect("in the room");
    (fighter.body.x, fighter.body.y) = (x, 0.0);
    room.set_fighter(player, fighter);
    for _ in 0..=crate::asks::ASK_EVERY_TICKS {
        room.tick();
    }
    let sequence = room.player(player).expect("in").acknowledged + 1;
    let input = Input { sequence, ask: Some(Asked::Gear(asked)), seen: room.clock(), ..Input::default() };
    room.input(player, input).expect("taken");
    room.tick();
    room.player(player).expect("in the room").answer
}

#[test]
fn her_wares_are_bought_for_fish_at_her_counter_alone_and_held_once() {
    let (mut room, player) = at_the_quay();
    let tackle = gear::angler::wares().iter().position(|ware| ware.id == "tackle-chest").expect("a ware");
    let buy = Ask::BuyFromAngler { ware: u8::try_from(tackle).expect("few") };
    assert_eq!(ask_at(&mut room, player, -10.0, buy), answer_code(Err(Refusal::NotHere)), "the Tailor's");
    assert_eq!(ask_at(&mut room, player, 10.0, buy), 0, "at the Angler's");
    assert_eq!(ask_at(&mut room, player, 10.0, buy), answer_code(Err(Refusal::Kept)), "held once");
    let character = &room.player(player).expect("in").character;
    assert_eq!((0..4).map(|kind| character.catches.count(kind)).collect::<Vec<_>>(), [20, 20, 25, 30]);
    assert!(character.uniques.contains("tackle-chest"));
    let marlin = gear::angler::wares().iter().position(|ware| ware.id == "mounted-storm-marlin").expect("a ware");
    room.players.get_mut(&player).expect("in").character.catches.counts[18] = 0;
    let short = ask_at(&mut room, player, 10.0, Ask::BuyFromAngler { ware: u8::try_from(marlin).expect("few") });
    assert_eq!(short, answer_code(Err(Refusal::FishShort)), "Not enough fish.");
}

#[test]
fn a_rod_skin_bought_is_worn_anywhere_and_every_line_cast_with_it_shows_it() {
    let (mut room, player) = at_the_quay();
    let gilded = gear::angler::wares().iter().position(|ware| ware.id == "gilded").expect("a ware");
    room.players.get_mut(&player).expect("in").character.catches.counts = vec![999; fishing::fish().len()];
    assert_eq!(ask_at(&mut room, player, 10.0, Ask::BuyFromAngler { ware: u8::try_from(gilded).expect("few") }), 0);
    let skin = gear::angler::skin_number("gilded").expect("a skin");
    let wear = Ask::WearRodSkin { skin: u8::try_from(skin).expect("few") };
    assert_eq!(ask_at(&mut room, player, -10.0, wear), 0, "worn away from her counter");
    // Out of the social space, at a pile of water to cast into: put off and worn again there, at no counter at all.
    room.counters = None;
    assert_eq!(ask_at(&mut room, player, 0.0, Ask::WearRodSkin { skin: 0 }), 0, "the plain rod back");
    assert_eq!(room.player(player).expect("in").character.catches.rod_skin, 0);
    assert_eq!(ask_at(&mut room, player, 0.0, wear), 0, "worn out in the world");
    let pile = u8::try_from(gear::catalogue::catalogue().resource_index("bog_pearl").expect("Bog Pearl")).expect("few");
    room.furnish(None, vec![crate::gather::MaterialNode::of_resource([0.0, 1.5, 0.0], pile)]);
    crate::gather::act_tests::stand(&mut room, player, [0.0, 0.0]);
    let first = room.player(player).expect("in").acknowledged + 1;
    for (sequence, rod) in (first..).zip([ROD_HELD; 30].into_iter().chain([0])) {
        room.input(player, Input { sequence, rod, seen: room.clock(), ..Input::default() }).expect("taken");
        room.tick();
    }
    let seen = room.anglers_seen();
    assert_eq!((seen.len(), seen[0].skin), (1, skin), "the line cast with the skin worn, shown to all");
}
