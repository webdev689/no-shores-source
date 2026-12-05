//! The act that works a node: begun within reach, said done no sooner than its least time, kept while the body stays
//! within a metre past its reach, let go of losing nothing, and paid by the skill, more XP for a clean act.

use super::{ACT_MOST_TICKS, ACT_REACH_MORE_M, MaterialNode, least_ticks};
use crate::asks::{Asked, MOUNTED, NODE_REACH, NOT_YET, OUT_OF_REACH};
use crate::{EventKind, Input, PlayerId, Room, Standing};
use gear::skills::{Skill, gather_xp};

/// Begins `player`'s act at `node` and lets `ticks` pass; answers the beginning's answer.
pub(crate) fn begin(room: &mut Room, player: PlayerId, node: u8, ticks: u64) -> u8 {
    room.answer(player, Asked::Gather { node });
    let answer = room.player(player).expect("in").answer;
    for _ in 0..ticks {
        room.tick();
    }
    answer
}

/// Works `node` through: begins its act, waits its least time and says it done, `clean` or not. Answers the
/// beginning's refusal, else the done's answer.
pub(crate) fn work(room: &mut Room, player: PlayerId, node: u8, clean: bool) -> u8 {
    let least = room.nodes().get(usize::from(node)).and_then(|spot| least_ticks(spot.skill)).unwrap_or(0);
    let begun = begin(room, player, node, least);
    if begun != 0 {
        return begun;
    }
    room.answer(player, Asked::GatherDone { node, clean });
    room.player(player).expect("in").answer
}

/// Heartwood Resin, Cairn Iron, Goldgrass Seed and Bog Pearl, 20 m apart, and a pile of a resource no catalogue has;
/// a player beside the first.
fn ground() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let piles = [2, 1, 4, 7, 200].into_iter().zip(0..);
    room.furnish(
        None,
        piles.map(|(resource, nth)| MaterialNode::of_resource([f64::from(nth) * 20.0, 1.5, 0.0], resource)).collect(),
    );
    let player = room.join().expect("a room with space");
    stand(&mut room, player, [0.0, 0.0]);
    (room, player)
}

pub(crate) fn stand(room: &mut Room, player: PlayerId, [x, y]: [f64; 2]) {
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y) = (x, y);
    room.set_fighter(player, there);
}

pub(crate) fn xp(room: &Room, player: PlayerId, skill: Skill) -> u32 {
    room.player(player).expect("in").character.skills[skill as usize]
}

fn working(room: &Room, player: PlayerId) -> bool {
    room.player(player).expect("in").gathering.is_some()
}

#[test]
fn each_pile_is_worked_by_the_skill_whose_material_its_resource_is() {
    let skill = |resource: u8| MaterialNode::of_resource([0.0; 3], resource).skill;
    let quarried = ["brineglass", "cairn_iron", "sunstone", "rimecrystal"];
    let resources = &gear::catalogue::catalogue().resources;
    for (number, resource) in resources.iter().enumerate() {
        let wanted = match resource.id.as_str() {
            id if quarried.contains(&id) => Skill::Quarrying,
            "heartwood_resin" | "windthistle" => Skill::Forestry,
            "goldgrass_seed" | "mistbloom" => Skill::Gathering,
            "bog_pearl" => Skill::Fishing,
            other => panic!("{other}: a resource no skill gives"),
        };
        assert_eq!(skill(u8::try_from(number).expect("few")), wanted, "{}", resource.id);
    }
}

#[test]
fn an_act_is_refused_out_of_reach_spent_down_mounted_at_water_and_where_no_table_gives() {
    let (mut room, player) = ground();
    stand(&mut room, player, [0.0, 1.5 - NODE_REACH - 0.1]);
    assert_eq!(begin(&mut room, player, 0, 0), OUT_OF_REACH, "out of reach");
    assert_eq!(begin(&mut room, player, 9, 0), OUT_OF_REACH, "no such node");
    stand(&mut room, player, [0.0, 0.0]);
    room.players.get_mut(&player).expect("in").mounted = true;
    assert_eq!(begin(&mut room, player, 0, 0), MOUNTED, "on horseback");
    room.players.get_mut(&player).expect("in").mounted = false;
    room.players.get_mut(&player).expect("in").standing = Standing::Dead { ticks: 0, fell: false };
    assert_eq!(begin(&mut room, player, 0, 0), OUT_OF_REACH, "down");
    room.players.get_mut(&player).expect("in").standing = Standing::Inside;
    room.players.get_mut(&player).expect("in").spent.push((0, 0));
    assert_eq!(begin(&mut room, player, 0, 0), OUT_OF_REACH, "spent for them");
    stand(&mut room, player, [60.0, 0.0]);
    assert_eq!(begin(&mut room, player, 3, 0), OUT_OF_REACH, "water: fished with the rod, never held");
    stand(&mut room, player, [80.0, 0.0]);
    assert_eq!(begin(&mut room, player, 4, 0), OUT_OF_REACH, "a pile no table gives");
    assert!(!working(&room, player), "none of them begun");
}

#[test]
fn an_act_said_done_before_its_least_time_is_not_yet_and_goes_on() {
    for (node, skill, least) in [(0, Skill::Forestry, 81), (1, Skill::Quarrying, 54), (2, Skill::Gathering, 126)] {
        assert_eq!(least_ticks(skill), Some(least), "{skill:?}: 1.35 s, 0.9 s and 2.1 s");
        let (mut room, player) = ground();
        stand(&mut room, player, [f64::from(node) * 20.0, 0.0]);
        assert_eq!(begin(&mut room, player, node, least - 1), 0);
        room.answer(player, Asked::GatherDone { node, clean: true });
        assert_eq!(room.player(player).expect("in").answer, NOT_YET, "{skill:?}: a tick too soon");
        assert!(working(&room, player) && xp(&room, player, skill) == 0, "{skill:?}: still under way, unpaid");
        room.tick();
        room.answer(player, Asked::GatherDone { node, clean: true });
        assert_eq!(room.player(player).expect("in").answer, 0, "{skill:?}: at its least time");
        assert!(!working(&room, player) && xp(&room, player, skill) > 0, "{skill:?}: paid");
        assert_eq!(room.nodes_for(player).filter(|&(number, _)| number == node).count(), 0, "{skill:?}: spent");
    }
}

#[test]
fn an_act_holds_while_the_body_keeps_within_a_metre_past_reach_and_ends_beyond() {
    let (mut room, player) = ground();
    assert_eq!(begin(&mut room, player, 0, 10), 0);
    stand(&mut room, player, [0.0, 1.5 - NODE_REACH - ACT_REACH_MORE_M + 0.1]);
    room.tick();
    assert!(working(&room, player), "a swing or a step about it");
    stand(&mut room, player, [0.0, 1.5 - NODE_REACH - ACT_REACH_MORE_M - 0.1]);
    room.tick();
    assert!(!working(&room, player), "walked off");
    room.answer(player, Asked::GatherDone { node: 0, clean: true });
    assert_eq!(room.player(player).expect("in").answer, OUT_OF_REACH, "nothing to say done");
    // One no page says done ends of itself.
    stand(&mut room, player, [0.0, 0.0]);
    assert_eq!(begin(&mut room, player, 0, ACT_MOST_TICKS + 1), 0);
    assert!(!working(&room, player), "thirty seconds on");
}

#[test]
fn an_act_hurt_or_walked_off_since_the_last_tick_is_not_paid_when_said_done() {
    for walked_off in [false, true] {
        let (mut room, player) = ground();
        assert_eq!(begin(&mut room, player, 0, least_ticks(Skill::Forestry).expect("timed")), 0);
        let mut there = *room.fighter(player).expect("in");
        if walked_off {
            there.body.y = -NODE_REACH - ACT_REACH_MORE_M;
        } else {
            there.health -= 1.0;
        }
        room.set_fighter(player, there);
        room.answer(player, Asked::GatherDone { node: 0, clean: true });
        assert_eq!(room.player(player).expect("in").answer, OUT_OF_REACH, "walked off {walked_off}");
        assert_eq!(xp(&room, player, Skill::Forestry), 0, "nothing paid, walked off {walked_off}");
        assert!(!working(&room, player), "the act ended, walked off {walked_off}");
    }
}

#[test]
fn letting_go_ends_an_act_and_loses_nothing() {
    let (mut room, player) = ground();
    assert_eq!(begin(&mut room, player, 0, 60), 0);
    room.take_ask(player, Asked::StopGather);
    assert!(!working(&room, player), "heard at once");
    for _ in 0..60 {
        room.tick();
    }
    room.answer(player, Asked::GatherDone { node: 0, clean: true });
    assert_eq!(room.player(player).expect("in").answer, OUT_OF_REACH, "nothing under way to pay");
    assert_eq!(xp(&room, player, Skill::Forestry), 0, "nothing paid");
    assert!(room.nodes_for(player).any(|(number, _)| number == 0), "and the node still stands for them");
    assert_eq!(work(&mut room, player, 0, false), 0, "worked whole after");
}

#[test]
fn a_creak_once_an_act_and_an_act_paid_are_told_to_every_player_with_the_skill() {
    let (mut room, player) = ground();
    let told = |room: &Room| -> Vec<(EventKind, PlayerId, f64)> {
        let acts = room.events.iter().filter(|event| matches!(event.kind, EventKind::Creaked | EventKind::Worked));
        acts.map(|event| (event.kind, event.striker, event.amount)).collect()
    };
    room.take_ask(player, Asked::Creak);
    assert!(told(&room).is_empty(), "no act under way: nothing");
    assert_eq!(begin(&mut room, player, 0, 0), 0);
    room.take_ask(player, Asked::Creak);
    room.take_ask(player, Asked::Creak);
    assert_eq!(told(&room), [(EventKind::Creaked, player, 0.0)], "once an act, heard at once");
    room.answer(player, Asked::GatherDone { node: 0, clean: false });
    assert_eq!(told(&room).len(), 1, "said done too soon: not yet, nothing told");
    for _ in 0..least_ticks(Skill::Forestry).expect("held") {
        room.tick();
    }
    room.answer(player, Asked::GatherDone { node: 0, clean: false });
    assert_eq!(told(&room).last(), Some(&(EventKind::Worked, player, 0.0)), "paid: the felling told");
}

#[test]
fn a_clean_act_pays_half_again_the_xp_and_a_rough_one_its_own() {
    let quarry = Skill::Quarrying.works();
    for clean in [false, true] {
        let (mut room, player) = ground();
        stand(&mut room, player, [20.0, 0.0]);
        assert_eq!(work(&mut room, player, 1, clean), 0);
        let paid = xp(&room, player, Skill::Quarrying);
        let tiers: Vec<u32> = (0..3).map(|tier| gather_xp(quarry, tier, clean)).collect();
        assert!(tiers.contains(&paid), "clean {clean}: {paid} is a tier's of {tiers:?}");
        assert_eq!(xp(&room, player, Skill::Forestry) + xp(&room, player, Skill::Gathering), 0, "its own skill");
    }
}

#[test]
fn a_gather_lays_what_it_finds_as_a_kill_does() {
    let (mut room, player) = ground();
    room.players.get_mut(&player).expect("in").character.skills = [gear::skills::XP_MOST; 4];
    for _ in 0..400 {
        room.players.get_mut(&player).expect("in").spent.clear();
        room.pay_gather(player, 0, true);
    }
    let vestiges = room.drops_for(player).filter(|drop| matches!(drop.what, crate::Dropped::Vestige(_))).count();
    assert!(vestiges > 0, "a Vestige thrown out of four hundred gathers at the highest level");
}

#[test]
fn the_snapshot_says_what_a_player_works_and_their_weapon_is_put_away_meanwhile() {
    let (mut room, player) = ground();
    let character = &mut room.players.get_mut(&player).expect("in").character;
    let sword = gear::Item::new(9_000, gear::Kind::Sword, gear::Rarity::Normal, 1, gear::Slot::Melee);
    character.items.insert(9_000, (sword, gear::At::Worn(gear::Slot::Melee)));
    let drawn = crate::arms_allowed(character).into_iter().find(|arms| arms.melee != combat::arms::WeaponClass::Fists);
    let drawn = drawn.expect("the sword drawn").code();
    let seen = |room: &Room| room.seen().find(|seen| seen.player == player).expect("seen");
    let mut sequence = 0;
    let mut step = |room: &mut Room| {
        sequence += 1;
        room.input(player, Input { sequence, arms: drawn, seen: room.clock(), ..Input::default() }).expect("taken");
        room.tick();
    };
    step(&mut room);
    assert_eq!(seen(&room).work, None);
    assert_ne!(room.fighter(player).expect("in").arms.melee, combat::arms::WeaponClass::Fists, "the sword in hand");
    assert_eq!(begin(&mut room, player, 0, 0), 0);
    step(&mut room);
    assert_eq!(seen(&room).work, Some(Skill::Forestry), "felling");
    assert_eq!(room.fighter(player).expect("in").arms, combat::arms::BARE_HANDS, "the sword put away for the axe");
    room.take_ask(player, Asked::StopGather);
    step(&mut room);
    assert_eq!(seen(&room).work, None, "let go of");
}

/// Stands `player` `away` metres east of `node`'s place.
fn stand_beside(room: &mut Room, player: PlayerId, node: u8, away: f64) {
    let spot = room.nodes()[usize::from(node)];
    stand(room, player, [spot.x + away, spot.y]);
}

fn spent(room: &Room, player: PlayerId, node: u8) -> bool {
    room.player(player).expect("in").spent.iter().any(|&(spent, _)| spent == node)
}

#[test]
fn a_blow_after_a_heal_stops_an_act() {
    let (mut room, player) = ground();
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    stand_beside(&mut room, player, node, 1.0);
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
    let (mut room, player) = ground();
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    stand_beside(&mut room, player, node, 1.0);
    for _ in 0..3 {
        room.take_ask(player, Asked::Gather { node });
        room.take_ask(player, Asked::StopGather);
    }
    for _ in 0..crate::gather::MINE.least_ticks * 2 {
        room.tick();
    }
    assert!(room.player(player).expect("in").gathering.is_none(), "every press let go of");
    room.answer(player, Asked::GatherDone { node, clean: true });
    assert!(!spent(&room, player, node), "and none said done");
}

#[test]
fn an_act_is_not_begun_on_horseback_and_mounting_stops_one() {
    let (mut room, player) = ground();
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    stand_beside(&mut room, player, node, 1.0);
    room.players.get_mut(&player).expect("in").mounted = true;
    assert_eq!(begin(&mut room, player, node, 0), MOUNTED);
    room.players.get_mut(&player).expect("in").mounted = false;
    begin(&mut room, player, node, 30);
    room.players.get_mut(&player).expect("in").mounted = true;
    room.tick();
    assert!(room.player(player).expect("in").gathering.is_none(), "mounting stops it");
}

#[test]
fn a_node_is_never_worked_through_a_post_nor_a_storey_down_and_a_post_set_between_stops_an_act() {
    use crate::drops::drops_tests::post_between;
    let (mut room, player) = ground();
    let node = room.nodes_for(player).map(|(index, _)| index).next().expect("a node standing");
    let spot = room.nodes()[usize::from(node)];
    let gathering = |room: &Room| room.player(player).expect("in").gathering.is_some();
    stand_beside(&mut room, player, node, 2.0);
    let kept = post_between(&mut room, [spot.x + 2.0, spot.y], [spot.x, spot.y]);
    assert_eq!(begin(&mut room, player, node, 0), OUT_OF_REACH, "a post between");
    room.blocks = kept;
    room.gather.list[usize::from(node)].z = -3.2;
    assert_eq!(begin(&mut room, player, node, 0), OUT_OF_REACH, "a storey down");
    room.gather.list[usize::from(node)].z = 0.0;
    assert_eq!(begin(&mut room, player, node, 30), 0, "in the open, beside it");
    assert!(gathering(&room));
    post_between(&mut room, [spot.x + 2.0, spot.y], [spot.x, spot.y]);
    room.tick();
    assert!(!gathering(&room), "a post set between stops it");
}
