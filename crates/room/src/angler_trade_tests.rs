//! The Angler's trade through the room: a ware bought for fish at her counter alone, refused elsewhere and with too few
//! fish; and a rod's skin worn anywhere.

use crate::asks::{Counter, CounterKind, answer_code};
use crate::{Asked, Input, PlayerId, Room};
use gear::angler::{skin_number, wares};
use gear::{Ask, Refusal};

/// A social space's room with the Angler's counter at x 10 and the Tailor's at x -10, and a player holding `fish` of
/// every kind.
fn quay(fish: u16) -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.counters = Some(vec![
        Counter { kind: CounterKind::Angler, at: [10.0, 0.0] },
        Counter { kind: CounterKind::Tailor, at: [-10.0, 0.0] },
    ]);
    let player = room.join().expect("a room with space");
    room.players.get_mut(&player).expect("in").character.catches.counts = vec![fish; fishing::fish().len()];
    (room, player)
}

/// The room's answer to `ask` from a player stood at x.
fn ask_at(room: &mut Room, player: PlayerId, x: f64, ask: Ask, sequence: &mut u32) -> u8 {
    let mut fighter = *room.fighter(player).expect("in the room");
    (fighter.body.x, fighter.body.y) = (x, 0.0);
    room.set_fighter(player, fighter);
    for _ in 0..=crate::asks::ASK_EVERY_TICKS {
        room.tick();
    }
    *sequence += 1;
    let input = Input { sequence: *sequence, ask: Some(Asked::Gear(ask)), seen: room.clock(), ..Input::default() };
    room.input(player, input).unwrap();
    room.tick();
    room.player(player).expect("in the room").answer
}

fn ware(id: &str) -> u8 {
    u8::try_from(wares().iter().position(|ware| ware.id == id).expect("her ware")).expect("few")
}

#[test]
fn a_ware_is_bought_for_its_fish_at_the_anglers_counter_alone() {
    let (mut room, player) = quay(20);
    let mut sequence = 0;
    let net = Ask::BuyFromAngler { ware: ware("float-net") };
    assert_eq!(
        ask_at(&mut room, player, -10.0, net, &mut sequence),
        answer_code(Err(Refusal::NotHere)),
        "the Tailor's"
    );
    assert_eq!(ask_at(&mut room, player, 30.0, net, &mut sequence), answer_code(Err(Refusal::NotHere)), "too far");
    assert_eq!(ask_at(&mut room, player, 10.0, net, &mut sequence), 0, "at her counter");
    let character = &room.player(player).expect("in").character;
    let herring = fishing::fish().iter().position(|fish| fish.id == "saltmere_herring").expect("a fish");
    let eel = fishing::fish().iter().position(|fish| fish.id == "mud_eel").expect("a fish");
    assert_eq!((character.catches.count(herring), character.catches.count(eel)), (0, 15));
    assert!(character.uniques.contains("float-net"));
    assert_eq!(ask_at(&mut room, player, 10.0, net, &mut sequence), answer_code(Err(Refusal::Kept)), "held once");
    let squid = Ask::BuyFromAngler { ware: ware("lantern-squid-jar") };
    let short = answer_code(Err(Refusal::FishShort));
    assert_eq!(ask_at(&mut room, player, 10.0, squid, &mut sequence), 0, "ten squid and ten mackerel of twenty");
    let tackle = Ask::BuyFromAngler { ware: ware("ship-in-a-bottle") };
    assert_eq!(ask_at(&mut room, player, 10.0, tackle, &mut sequence), 0);
    let again = Ask::BuyFromAngler { ware: ware("deepwater") };
    assert_eq!(ask_at(&mut room, player, 10.0, again, &mut sequence), short, "the bonito were spent on the bottle");
}

#[test]
fn a_skin_bought_is_worn_through_the_room_anywhere() {
    let (mut room, player) = quay(30);
    let mut sequence = 0;
    let whalebone = u8::try_from(skin_number("whalebone").expect("a skin")).expect("few");
    let wear = Ask::WearRodSkin { skin: whalebone };
    assert_eq!(ask_at(&mut room, player, 60.0, wear, &mut sequence), answer_code(Err(Refusal::NotKept)));
    let buy = Ask::BuyFromAngler { ware: ware("whalebone") };
    assert_eq!(ask_at(&mut room, player, 10.0, buy, &mut sequence), 0);
    assert_eq!(ask_at(&mut room, player, 60.0, wear, &mut sequence), 0, "worn away from her counter");
    assert_eq!(room.player(player).expect("in").character.catches.rod_skin, u16::from(whalebone));
}
