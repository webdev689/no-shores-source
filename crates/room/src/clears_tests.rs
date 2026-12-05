use super::garrison_tests::levelled;
use super::gird_tests::land;
use super::*;
use crate::PlayerId;

/// A room of `kind` with its garrison stood and no shield on any foe, and one player in it.
fn cleared_room(kind: NodeKind) -> (Room, PlayerId) {
    let mut room = levelled(kind, "glade", (18, 20));
    for foe in room.foes.values_mut() {
        foe.shield = None;
    }
    let player = room.join().expect("room");
    (room, player)
}

/// Every foe of the garrison felled by the player's blow.
fn fell_all(room: &mut Room, player: PlayerId) {
    let ids: Vec<_> = room.garrison.iter().flat_map(|post| post.standing.clone()).collect();
    for id in ids {
        land(room, player, id, 1e9);
    }
}

#[test]
fn a_dungeon_cleared_pays_who_fought_it_once_with_an_item_and_an_outpost_site_pays_none() {
    let (mut room, player) = cleared_room(NodeKind::Dungeon);
    fell_all(&mut room, player);
    let after_kills = room.players[&player].character.xp;
    room.tick();
    let paid = room.players[&player].character.xp - after_kills;
    assert!(paid >= 2_000, "a dungeon's clear at its levels: {paid}");
    let lying = room.drops_for(player).filter(|drop| matches!(drop.what, crate::Dropped::Item(..))).count();
    assert!(lying >= 1, "the clear's item, laid for the player: {lying}");
    room.tick();
    assert_eq!(room.players[&player].character.xp - after_kills, paid, "paid once until a group stands again");
    let (mut outpost, walker) = cleared_room(NodeKind::Outpost);
    fell_all(&mut outpost, walker);
    let before = outpost.players[&walker].character.xp;
    outpost.tick();
    assert_eq!(outpost.players[&walker].character.xp, before, "an outpost site never ends");
}

#[test]
fn a_world_boss_cleared_pays_more_than_a_dungeon_and_a_dungeon_more_than_a_mission() {
    let clear = |kind: NodeKind| {
        let (mut room, player) = cleared_room(kind);
        fell_all(&mut room, player);
        let before = room.players[&player].character.xp;
        room.tick();
        room.players[&player].character.xp - before
    };
    let (mission, dungeon, world_boss) = (clear(NodeKind::Mission), clear(NodeKind::Dungeon), clear(NodeKind::Boss));
    assert!(mission < dungeon && dungeon < world_boss, "{mission} {dungeon} {world_boss}");
}

#[test]
fn a_minibosss_or_a_bosss_group_stands_again_after_ten_minutes_and_the_rest_after_two() {
    assert_eq!((STAND_AGAIN, GREAT_STAND_AGAIN), (120 * 60, 600 * 60));
    let (mut room, player) = cleared_room(NodeKind::Dungeon);
    fell_all(&mut room, player);
    // Far from every post, so nothing holds a group from standing.
    let mut away = room.players[&player].fighter;
    (away.body.x, away.body.y) = (1e6, 1e6);
    room.players.get_mut(&player).expect("in").fighter = away;
    let great = |post: &Post| {
        post.members.iter().any(|(_, rank, _, _)| matches!(rank, ::foes::Rank::Miniboss | ::foes::Rank::Boss))
    };
    for _ in 0..=STAND_AGAIN {
        room.tick();
    }
    assert!(
        room.garrison.iter().filter(|post| great(post)).all(|post| post.cleared_at.is_some()),
        "the Miniboss waits"
    );
    assert!(room.garrison.iter().filter(|post| !great(post)).all(|post| post.cleared_at.is_none()), "the rest stand");
    assert!(room.garrison.iter().any(great), "the dungeon holds a Miniboss's group");
    for _ in STAND_AGAIN..=GREAT_STAND_AGAIN {
        room.tick();
    }
    assert!(room.garrison.iter().all(|post| post.cleared_at.is_none()), "the Miniboss's group stands at ten minutes");
}

#[test]
fn a_wave_that_stands_and_falls_after_a_clear_pays_no_clear_again() {
    let (mut room, player) = cleared_room(NodeKind::Dungeon);
    fell_all(&mut room, player);
    room.tick();
    let cleared = room.players[&player].character.xp;
    // A quest's wave, an arriving post, stands at the cleared garrison and falls.
    let at = room.garrison[0].at;
    let foe_type = ::foes::foe_type(::foes::roster::COLLECTOR).expect("the Tithe's Collector");
    let wave = room.stand_foe(foe_type, ::foes::Rank::Minor, at, 0.0, None);
    room.garrison.push(Post {
        at,
        members: vec![(14, ::foes::Rank::Minor, at, 0.0)],
        girds: vec![(0, None)],
        beat: None,
        standing: vec![wave],
        cleared_at: None,
        leader: None,
        broken: false,
        defending: false,
        fallback: at,
        anchor: None,
        arrival: true,
    });
    room.tick();
    land(&mut room, player, wave, 1e9);
    room.tick();
    room.tick();
    let gained = room.players[&player].character.xp - cleared;
    assert!(gained < 1_000, "the wave's kill alone, not the dungeon's clear again: {gained}");
}

#[test]
fn a_player_who_felled_only_a_waves_foe_takes_no_share_of_the_clear() {
    let (mut room, player) = cleared_room(NodeKind::Dungeon);
    let other = room.join().expect("room");
    let at = room.garrison[0].at;
    let foe_type = ::foes::foe_type(::foes::roster::COLLECTOR).expect("the Tithe's Collector");
    let wave = room.stand_foe(foe_type, ::foes::Rank::Minor, at, 0.0, None);
    room.garrison.push(Post {
        at,
        members: vec![(14, ::foes::Rank::Minor, at, 0.0)],
        girds: vec![(0, None)],
        beat: None,
        standing: vec![wave],
        cleared_at: None,
        leader: None,
        broken: false,
        defending: false,
        fallback: at,
        anchor: None,
        arrival: true,
    });
    land(&mut room, other, wave, 1e9);
    room.tick();
    fell_all(&mut room, player);
    let before = (room.players[&player].character.xp, room.players[&other].character.xp);
    room.tick();
    let fought = room.players[&player].character.xp - before.0;
    assert!(fought >= 2_000, "who felled the garrison is paid its clear: {fought}");
    assert_eq!(room.players[&other].character.xp, before.1, "a wave's foe is not the garrison's");
}

#[test]
fn a_player_who_rejoins_keeps_their_share_of_the_clear() {
    let (mut room, player) = cleared_room(NodeKind::Dungeon);
    assert!(room.own(player, "account"));
    fell_all(&mut room, player);
    room.part(player);
    let back = room.join().expect("room");
    assert!(room.own(back, "account"));
    let before = room.players[&back].character.xp;
    room.tick();
    let paid = room.players[&back].character.xp - before;
    assert!(paid >= 2_000, "the same account, back under a new id, is paid the clear: {paid}");
}

#[test]
fn a_missions_clear_and_each_foe_felled_on_saltmere_count_toward_its_triumphs() {
    let mut room = levelled(NodeKind::Mission, "burned-mill", (18, 20));
    for foe in room.foes.values_mut() {
        foe.shield = None;
    }
    room.island = Some("continent-1");
    let player = room.join().expect("room");
    // Its waves come as its garrison falls, and hold its clear until they fall too.
    let mut felled = std::collections::BTreeSet::new();
    while !room.clearing.as_ref().is_some_and(|clearing| clearing.paid) && room.clock < 3_000 {
        let living = |id: &_| room.foes.get(id).is_some_and(|foe: &crate::Foe| foe.fighter.health > 0.0);
        felled.extend(room.garrison.iter().flat_map(|post| post.standing.clone()).filter(living));
        fell_all(&mut room, player);
        room.tick();
    }
    let progress = |id| gear::triumphs::progress_of(&room.players[&player].character, id);
    assert_eq!(progress("every-errand"), 1, "the Burned Mill, one of Saltmere's four");
    assert_eq!(progress("the-assessor-assessed"), 0, "another node's");
    assert_eq!(progress("tithe-unpaid"), felled.len() as u32, "each foe felled on Saltmere");
    assert_eq!(progress("into-the-black"), 0, "at Normal");
}
