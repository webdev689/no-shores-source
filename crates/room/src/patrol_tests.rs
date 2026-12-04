//! A patrol's nodes all stand at its layout's resource places, each worked by the skill whose material its resource
//! is and spent for that player alone until it returns for them; its foes are its garrison's alone.

use crate::asks::NODE_REACH;
use crate::gather::act_tests::{begin, work};
use crate::patrol::RETURN_MINUTES;
use crate::*;
use gear::Difficulty;
use gear::skills::Skill;

const SPAWN: [f64; 2] = [0.0, 0.0];

/// Twelve resource places within the section.
fn places() -> Vec<[f64; 2]> {
    (0..12).map(|at| [f64::from(at % 4) * 80.0 - 120.0, f64::from(at / 4) * 80.0 - 80.0]).collect()
}

fn patrol(difficulty: Difficulty) -> (Room, PlayerId) {
    let ring = vec![[-300.0, -300.0], [300.0, -300.0], [300.0, 300.0], [-300.0, 300.0]];
    let mut room = Room::node(
        Floor::Flat,
        Vec::new(),
        Section { ring, spawns: vec![SPAWN], falls_kill: false, fall_zones: Vec::new() },
    );
    room.start_patrol("saltgrass-downs", 0, &places());
    room.set_difficulty(difficulty);
    let player = room.join().expect("a room with space");
    (room, player)
}

/// Stands `player` `away` metres east of `node`'s place.
pub(crate) fn stand_by(room: &mut Room, player: PlayerId, node: u8, away: f64) {
    let spot = room.nodes()[usize::from(node)];
    let mut there = *room.fighter(player).expect("in");
    there.body.x = spot.x + away;
    there.body.y = spot.y;
    room.set_fighter(player, there);
}

fn spent(room: &Room, player: PlayerId, node: u8) -> bool {
    room.player(player).expect("in").spent.iter().any(|&(spent, _)| spent == node)
}

#[test]
fn a_patrol_stands_no_camps_of_its_own_its_fights_are_its_garrisons() {
    let (mut room, _) = patrol(Difficulty::Abyss);
    for _ in 0..600 {
        room.tick();
    }
    assert!(room.foes.is_empty(), "with a player in it a minute, no camp stood");
    assert_eq!(room.nodes().len(), 12, "its nodes keep their places");
    // Garrisoned, as a patrol zone's room is: every foe it stands is its garrison's.
    let ring = vec![[-200.0, -200.0], [200.0, -200.0], [200.0, 200.0], [-200.0, 200.0]];
    let section = Section { ring, spawns: vec![[0.0, 180.0]], falls_kill: false, fall_zones: Vec::new() };
    let mut garrisoned = Room::garrisoned(Floor::Flat, Vec::new(), section, NodeKind::Patrol, ("downs", None));
    garrisoned.start_patrol("downs", 0, &[]);
    garrisoned.join().expect("a room with space");
    for _ in 0..600 {
        garrisoned.tick();
    }
    let posted: Vec<FighterId> = garrisoned.garrison.iter().flat_map(|post| post.standing.iter().copied()).collect();
    assert!(!posted.is_empty(), "its garrison stands");
    assert!(garrisoned.foes.keys().all(|id| posted.contains(id)), "no foe but its garrison's");
}

#[test]
fn every_node_stands_for_everyone_and_one_gathered_is_spent_for_its_gatherer_alone_until_it_returns() {
    let (mut room, player) = patrol(Difficulty::Normal);
    let at = |room: &Room| room.nodes().iter().map(|node| [node.x, node.y]).collect::<Vec<_>>();
    assert_eq!(at(&room), places(), "at the layout's places, in its order");
    assert!(room.nodes().iter().all(|node| node.skill == Skill::Quarrying), "Brineglass is quarried");
    let standing = |room: &Room, who: PlayerId| room.nodes_for(who).map(|(index, _)| index).collect::<Vec<u8>>();
    let every: Vec<u8> = (0..12).collect();
    assert_eq!(standing(&room, player), every, "every node stands, none waiting a turn");
    for _ in 0..60 * 200 {
        room.tick();
    }
    assert_eq!(standing(&room, player), every, "and still stands minutes on");
    // Worked by its dressing's edge: spent for this player, standing for another.
    let other = room.join().expect("a room with space");
    stand_by(&mut room, player, 4, NODE_REACH - 0.2);
    assert_eq!(work(&mut room, player, 4, false), 0);
    assert!(spent(&room, player, 4) && !standing(&room, player).contains(&4));
    assert_eq!(standing(&room, other), every, "still standing for another player");
    stand_by(&mut room, other, 4, 1.0);
    assert_eq!(work(&mut room, other, 4, false), 0, "who works it too");
    assert_eq!(begin(&mut room, other, 4, 0), asks::OUT_OF_REACH, "and it is spent for them in turn");
}

/// A minute of the world's clock, as a room is told it.
const MINUTE: u64 = 29_000_000;

/// Works the room's first node standing for `player`, at `MINUTE`; answers its number.
fn gather_one(room: &mut Room, player: PlayerId) -> u8 {
    room.set_minute(MINUTE);
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    stand_by(room, player, node, 1.0);
    assert_eq!(work(room, player, node, false), 0);
    node
}

#[test]
fn a_gathered_node_returns_for_its_gatherer_nine_minutes_on_by_the_worlds_clock() {
    let (mut room, player) = patrol(Difficulty::Normal);
    let node = gather_one(&mut room, player);
    room.set_minute(MINUTE + 8);
    room.tick();
    assert!(spent(&room, player, node), "spent eight minutes on");
    room.players.get_mut(&player).expect("in").gear_changed = false;
    room.set_minute(MINUTE + 9);
    room.tick();
    assert!(room.nodes_for(player).any(|(index, _)| index == node), "back for them nine minutes on");
    assert!(room.player(player).expect("in").gear_changed, "and their page is told");
    assert_eq!(work(&mut room, player, node, false), 0, "gathered again");
    assert_eq!(RETURN_MINUTES, 9);
}

#[test]
fn a_gathered_node_returns_by_the_worlds_clock_while_the_room_stood_empty_and_still() {
    let (mut room, player) = patrol(Difficulty::Normal);
    room.own(player, "account-a");
    let node = gather_one(&mut room, player);
    // An empty room does not tick; its minute is told again as the next player comes.
    room.leave(player);
    room.set_minute(MINUTE + 8);
    let back = room.join().expect("a room with space");
    room.own(back, "account-a");
    room.tick();
    assert!(spent(&room, back, node), "eight minutes away, still spent");
    room.leave(back);
    room.set_minute(MINUTE + 20);
    let again = room.join().expect("a room with space");
    room.own(again, "account-a");
    room.tick();
    assert!(room.nodes_for(again).any(|(index, _)| index == node), "twenty minutes away, back for them");
}

#[test]
fn a_node_gathered_stays_spent_for_its_account_however_often_the_player_rejoins_until_it_returns() {
    let (mut room, player) = patrol(Difficulty::Normal);
    room.own(player, "account-a");
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    stand_by(&mut room, player, node, 1.0);
    assert_eq!(work(&mut room, player, node, false), 0);
    room.leave(player);
    let back = room.join().expect("a room with space");
    room.own(back, "account-a");
    stand_by(&mut room, back, node, 1.0);
    assert_ne!(begin(&mut room, back, node, 0), 0, "spent for the account, not the socket");
    assert!(!room.nodes_for(back).any(|(index, _)| index == node), "and not shown as standing for them");
    let other = room.join().expect("a room with space");
    room.own(other, "account-b");
    stand_by(&mut room, other, node, 1.0);
    assert_eq!(work(&mut room, other, node, false), 0, "another account gathers it");
    assert!(spent(&room, other, node));
    // Once it has returned, a rejoin brings it back spent no more.
    room.leave(back);
    room.set_minute(room.minute + RETURN_MINUTES);
    room.tick();
    let again = room.join().expect("a room with space");
    room.own(again, "account-a");
    assert!(room.nodes_for(again).any(|(index, _)| index == node), "returned for the account");
}

#[test]
fn a_blow_after_a_heal_stops_an_act() {
    let (mut room, player) = patrol(Difficulty::Normal);
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    stand_by(&mut room, player, node, 1.0);
    let mut hurt = *room.fighter(player).expect("in");
    hurt.health -= 20.0;
    room.set_fighter(player, hurt);
    begin(&mut room, player, node, 20);
    let mut healed = *room.fighter(player).expect("in");
    healed.health += 10.0;
    room.set_fighter(player, healed);
    room.tick();
    healed.health -= 5.0;
    room.set_fighter(player, healed);
    room.tick();
    assert!(room.player(player).expect("in").gathering.is_none(), "still above where it began, but struck");
}

#[test]
fn pressing_e_again_and_again_leaves_no_act_running_once_it_is_let_go() {
    let (mut room, player) = patrol(Difficulty::Normal);
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    stand_by(&mut room, player, node, 1.0);
    for _ in 0..3 {
        room.take_ask(player, asks::Asked::Gather { node });
        room.take_ask(player, asks::Asked::StopGather);
    }
    for _ in 0..crate::gather::MINE.least_ticks * 2 {
        room.tick();
    }
    assert!(room.player(player).expect("in").gathering.is_none(), "every press let go of");
    room.answer(player, asks::Asked::GatherDone { node, clean: true });
    assert!(!spent(&room, player, node), "and none said done");
}

#[test]
fn an_act_is_not_begun_on_horseback_and_mounting_stops_one() {
    let (mut room, player) = patrol(Difficulty::Normal);
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    stand_by(&mut room, player, node, 1.0);
    room.players.get_mut(&player).expect("in").mounted = true;
    assert_eq!(begin(&mut room, player, node, 0), asks::MOUNTED);
    room.players.get_mut(&player).expect("in").mounted = false;
    begin(&mut room, player, node, 30);
    room.players.get_mut(&player).expect("in").mounted = true;
    room.tick();
    assert!(room.player(player).expect("in").gathering.is_none(), "mounting stops it");
}

#[test]
fn a_node_is_never_worked_through_a_post_nor_a_storey_down_and_a_post_set_between_stops_an_act() {
    use crate::drops::drops_tests::post_between;
    let (mut room, player) = patrol(Difficulty::Normal);
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    let spot = room.nodes()[usize::from(node)];
    let gathering = |room: &Room| room.player(player).expect("in").gathering.is_some();
    stand_by(&mut room, player, node, 2.0);
    let kept = post_between(&mut room, [spot.x + 2.0, spot.y], [spot.x, spot.y]);
    assert_eq!(begin(&mut room, player, node, 0), asks::OUT_OF_REACH, "a post between");
    room.blocks = kept;
    room.gather.list[usize::from(node)].z = -3.2;
    assert_eq!(begin(&mut room, player, node, 0), asks::OUT_OF_REACH, "a storey down");
    room.gather.list[usize::from(node)].z = 0.0;
    assert_eq!(begin(&mut room, player, node, 30), 0, "in the open, beside it");
    assert!(gathering(&room));
    post_between(&mut room, [spot.x + 2.0, spot.y], [spot.x, spot.y]);
    room.tick();
    assert!(!gathering(&room), "a post set between stops it");
}
