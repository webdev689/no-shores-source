//! A full bag: a material whose stock is full and that nothing asks for is never drawn, a node left nothing to draw is
//! refused and the page told, and an act under way ends as its node's last material fills. One something asks for is
//! still drawn, counted and its excess lost (`quests_tests.rs`, `bounties_tests.rs`, `guild_room_tests.rs`); in a
//! dive, the haul's stock is the one that fills (`passage_play_tests.rs`).

use super::MaterialNode;
use super::act_tests::{begin, stand, work, xp};
use crate::asks::STOCK_FULL;
use crate::{PlayerId, Room};
use gear::character::{STOCK_MOST, Stuff};
use gear::errand::Material;
use gear::skills::Skill;

/// A pile of Cairn Iron to quarry and one of Goldgrass Seed to reap, 20 m apart; a player beside the first.
fn piles() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let piles = [[0.0, 1.5, 0.0], [20.0, 1.5, 0.0]];
    room.furnish(None, vec![MaterialNode::of_resource(piles[0], 1), MaterialNode::of_resource(piles[1], 4)]);
    let player = room.join().expect("a room with space");
    stand(&mut room, player, [0.0, 0.0]);
    (room, player)
}

/// What node `number` draws from.
fn draw(room: &Room, number: usize) -> Vec<Material> {
    let node = room.nodes()[number];
    room.table_of(&node).expect("a table").of(node.skill).iter().map(|drawn| drawn.material).collect()
}

/// How much of a material a player holds.
fn held(room: &Room, player: PlayerId, material: Material) -> u16 {
    let materials = &room.player(player).expect("in").character.materials;
    match material {
        Material::Island(at) => materials.resource(at),
        Material::Ship(ship) => materials.ship.of(ship),
    }
}

/// Fills a player's stock of a material to its most.
fn fill(room: &mut Room, player: PlayerId, material: Material) {
    let materials = &mut room.players.get_mut(&player).expect("in").character.materials;
    match material {
        Material::Island(at) => materials.add(Stuff::Resource(at), STOCK_MOST),
        Material::Ship(ship) => materials.ship.add(ship, STOCK_MOST),
    };
}

#[test]
fn with_nothing_full_nothing_is_left_out_and_a_node_is_worked() {
    let (mut room, player) = piles();
    assert!(room.left_out(player).is_empty() && room.full_of(player).is_empty());
    assert_eq!(work(&mut room, player, 0, false), 0);
    assert!(xp(&room, player, Skill::Quarrying) > 0);
}

#[test]
fn a_full_material_nothing_asks_for_is_never_drawn() {
    let (mut room, player) = piles();
    let drawn = draw(&room, 0);
    assert!(drawn.len() > 1, "a quarry draws more than one material: {drawn:?}");
    fill(&mut room, player, drawn[0]);
    assert_eq!(room.left_out(player), [drawn[0]], "full, and nothing asks for it");
    assert!(room.full_of(player).is_empty(), "the rest still drawn");
    let others = |room: &Room| drawn[1..].iter().map(|&material| u32::from(held(room, player, material))).sum::<u32>();
    for nth in 0..60 {
        room.players.get_mut(&player).expect("in").spent.clear();
        let before = others(&room);
        assert_eq!(work(&mut room, player, 0, false), 0);
        assert!(others(&room) > before, "gather {nth} gave another material");
    }
}

#[test]
fn a_node_whose_every_material_is_full_and_unasked_is_refused_and_so_told_and_ends_an_act_under_way() {
    let (mut room, player) = piles();
    assert_eq!(begin(&mut room, player, 0, 1), 0, "begun with room to spare");
    for material in draw(&room, 0) {
        fill(&mut room, player, material);
    }
    room.tick();
    assert!(room.player(player).expect("in").gathering.is_none(), "ended as the stock filled");
    assert_eq!(room.full_of(player), [0], "the quarry, not the reaping");
    assert_eq!(room.gather_refused(player, 0), Some(STOCK_FULL));
    assert_eq!(room.gather_refused(player, 1), None, "the reaping draws what is not full");
    let before = xp(&room, player, Skill::Quarrying);
    assert_eq!(work(&mut room, player, 0, false), STOCK_FULL);
    assert_eq!(xp(&room, player, Skill::Quarrying), before, "no XP for a gather not taken");
    assert!(room.player(player).expect("in").spent.is_empty(), "left standing");
}
