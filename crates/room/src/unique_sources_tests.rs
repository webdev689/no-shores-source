//! The unique furniture the rooms give (bible "Unique Furniture as Claude Drafts It"): the hidden vault's chest always,
//! a run won now and then (an Elite Dungeon's pieces, or at Abyss the Abyss's), and a foe of the Grey Tithe or the
//! Lattice felled in the world rarely; each a piece of its own source not yet found, sent with the gear at once.

use crate::{PlayerId, Room, RunOf};
use gear::dice::{Dice, Purpose};
use gear::furniture::UniqueSource;

/// A Friday's 09:00 UTC.
const FRIDAY_NINE: u64 = 29_919_420;

/// Reseeds the room so the next dice it rolls for `player` roll `source`'s unique piece in `range`.
pub(crate) fn rolling_unique(room: &mut Room, player: PlayerId, source: UniqueSource, range: std::ops::Range<f64>) {
    let tick = room.clock ^ ((room.rolls + 1) << 32);
    let roll = |seed| Dice { seed, tick, player }.roll(Purpose::Furniture, source.nth());
    let seed = (0..100_000).find(|&seed| range.contains(&roll(seed))).expect("a seed rolls in range");
    room.reseed(seed, room.world_seed);
}

fn found(room: &Room, player: PlayerId) -> Vec<&str> {
    room.players[&player].character.uniques.iter().map(String::as_str).collect()
}

#[test]
fn the_hidden_vaults_chest_always_gives_a_hidden_vaults_piece_not_yet_found_sent_with_the_gear() {
    let mut room = crate::test_dungeons::shared("saltgrass-downs", 0, Some((5, 9))).expect("a dungeon");
    let player = room.join().expect("space");
    for each in &mut room.finds.breakables.list {
        each.standing = false;
    }
    room.tick();
    let (number, [x, y, z, _]) =
        room.chests_for(player).into_iter().find(|&(number, _)| room.hidden_chest(number)).expect("its chest");
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, z);
    room.set_fighter(player, there);
    room.players.get_mut(&player).expect("in").gear_changed = false;
    room.answer(player, crate::asks::Asked::Find { number });
    for _ in 0..=crate::find_holds::OPEN_TICKS {
        room.tick();
    }
    assert_eq!(found(&room, player), ["cracked-relief"], "the first of the hidden vaults' three");
    assert!(room.players[&player].gear_changed, "the gear sent again, so the placer and the tab hold it");
}

#[test]
fn a_run_won_now_and_then_gives_an_elite_dungeons_piece_and_at_abyss_the_abysss() {
    let elite = RunOf::Elite { place: "krakens-grotto".into() };
    let mut room = Room::dungeon_run(&elite, gear::Difficulty::Normal, FRIDAY_NINE).expect("an Elite Dungeon");
    let player = room.join().expect("in");
    let chance = gear::furniture::ELITE_UNIQUE;
    rolling_unique(&mut room, player, UniqueSource::Elite, chance..1.0);
    room.count_run(player);
    assert!(found(&room, player).is_empty(), "a roll over its chance");
    rolling_unique(&mut room, player, UniqueSource::Elite, 0.0..chance);
    room.count_run(player);
    assert_eq!(found(&room, player), ["seal-stone"], "the Elite Dungeons' first");
    let sea = crate::test_dungeons::run("saltgrass-downs", 0);
    let mut abyss = Room::dungeon_run(&sea, gear::Difficulty::Abyss, FRIDAY_NINE).expect("an Abyss run");
    let player = abyss.join().expect("in");
    rolling_unique(&mut abyss, player, UniqueSource::Abyss, 0.0..gear::furniture::ABYSS_UNIQUE);
    abyss.count_run(player);
    assert_eq!(found(&abyss, player), ["abyssal-obelisk"], "any dungeon won at Abyss gives the Abyss's");
}

#[test]
fn a_foe_of_the_grey_tithe_felled_in_the_world_rarely_gives_a_world_piece_and_one_in_a_dungeon_never() {
    let felled = |room: &mut Room, player: PlayerId| {
        let foe = crate::arts::arts_tests::stand_foe(room, 2.0, 0.0, 1.0);
        let clock = room.clock;
        let standing = room.foes.get_mut(&foe).expect("standing");
        standing.brain.rank = ::foes::Rank::Boss;
        standing.brain.foe_type = ::foes::foe_type(::foes::roster::COLLECTOR).expect("the Grey Tithe's");
        standing.struck_by.insert(player, (clock, gear::Slot::Melee));
        room.pay_kill(foe);
    };
    let mut world = Room::new(Vec::new(), (0.0, 0.0));
    let player = world.join().expect("in");
    let (_, great) = gear::furniture::WORLD_UNIQUE;
    rolling_unique(&mut world, player, UniqueSource::World, great..1.0);
    felled(&mut world, player);
    assert!(found(&world, player).is_empty(), "a Boss's 1 in 50 missed");
    rolling_unique(&mut world, player, UniqueSource::World, 0.0..great);
    felled(&mut world, player);
    assert_eq!(found(&world, player), ["tithe-banner"], "the world's first");
    let mut dungeon = crate::test_dungeons::shared("saltgrass-downs", 0, Some((5, 9))).expect("a dungeon");
    let player = dungeon.join().expect("in");
    rolling_unique(&mut dungeon, player, UniqueSource::World, 0.0..great);
    felled(&mut dungeon, player);
    assert!(found(&dungeon, player).is_empty(), "a dungeon's foe is no world drop");
}
