//! The pace of Explore's forest measured for the band (`gear::band_forest`): the scripted player of
//! `band_measure_tests` plays each of a round's seven blocks of Underbough's forest whole: its bands felled, its
//! waves felled as they come, then from its arrival each body to search held as a search is, each node held as a
//! gather is and its way on, nearest first; and the dungeons behind the doors of a week's blocks cleared but their
//! Miniboss, its foes at the player's level. What it prints is what the band's forest times name. Run by hand, in
//! release: `cargo test -p room --release measure_the_forest -- --ignored --nocapture`.

use super::band_measure_tests::{Walker, clear_with};
use crate::Room;
use crate::asks::NODE_REACH;
use crate::find_holds::{SEARCH_REACH, SEARCH_TICKS};
use crate::forest_dead::DeadKind;
use crate::forest_room::WAY_REACH_M;
use movement::Terrain;
use wilds::Venture;

const HUB: &str = "underbough";
const WEEK: u64 = 2_900;
/// The round measured, each of the seven blocks once: depths 15 to 21, where every band of a village is led by an
/// Elite and a barren block brings four or five waves.
const DEPTHS: std::ops::RangeInclusive<u32> = 15..=21;
/// The most ticks waited for a wave to be brought, and a walk let come no nearer.
const WAIT_TICKS: u32 = 60 * 60;
const GIVE_UP_TICKS: u32 = 60 * 20;
/// How near each turn of a trail its walk comes before making for the next, metres.
const TURN_REACH_M: f64 = 3.0;

/// The scripted player let into `room`, wearing the level 1 sword and armour the scripted players wear: a block
/// joins a new player bare-handed.
fn kitted(room: &mut Room) -> Walker {
    let walker = Walker::into(room);
    room.players.get_mut(&walker.player).expect("in").character = gear::Character::kitted();
    walker
}

/// Walks to `there` until within `stop` of it, then stands `hold` ticks: false where it came no nearer for
/// GIVE_UP_TICKS (on a bank the navmesh does not reach), its ticks added to `wasted`, which are not counted.
fn walk_to(room: &mut Room, walker: &mut Walker, [x, y]: [f64; 2], (stop, hold): (f64, u32), wasted: &mut u32) -> bool {
    let there = [x, y, room.floor.height_at(x, y)];
    let from = walker.ticks;
    let (mut best, mut since) = (f64::INFINITY, walker.ticks);
    loop {
        let me = room.fighter(walker.player).expect("in").body;
        let apart = libm::hypot(x - me.x, y - me.y);
        if apart <= stop {
            break;
        }
        if apart + 0.3 < best {
            (best, since) = (apart, walker.ticks);
        } else if walker.ticks - since > GIVE_UP_TICKS {
            *wasted += walker.ticks - from;
            return false;
        }
        walker.step(room, there, stop, false);
    }
    for _ in 0..hold {
        let me = room.fighter(walker.player).expect("in").body;
        walker.step(room, [me.x, me.y, me.z], 0.0, false);
    }
    true
}

/// A barren block's waves felled as they come: the foes felled and the seconds from the first wave's call, a foe the
/// walker gives up on taken out so the next wave comes, and its seconds not counted.
fn fell_waves(room: &mut Room, walker: &mut Walker) -> (usize, f64) {
    let (mut felled, mut seconds) = (0, 0.0);
    let standing = |room: &Room| {
        let waves = room.forest_block().and_then(|block| block.waves.as_ref());
        let ids = waves.filter(|waves| !waves.cleared).map(|waves| waves.standing.clone()).unwrap_or_default();
        ids.into_iter().filter(|id| room.foes.get(id).is_some_and(|foe| !foe.fighter.dead())).collect::<Vec<_>>()
    };
    let cleared = |room: &Room| room.forest_block().and_then(|block| block.waves.as_ref()).is_none_or(|w| w.cleared);
    while !cleared(room) {
        let waited = walker.ticks;
        while standing(room).is_empty() && !cleared(room) && walker.ticks - waited < WAIT_TICKS {
            let me = room.fighter(walker.player).expect("in").body;
            walker.step(room, [me.x, me.y, me.z], 0.0, false);
        }
        let wave = standing(room);
        if wave.is_empty() {
            break;
        }
        seconds += f64::from(walker.ticks - waited) / 60.0;
        let (_, _, fought) = clear_with(room, walker);
        let up: Vec<_> = wave.iter().filter(|id| room.foes.get(id).is_some_and(|foe| !foe.fighter.dead())).collect();
        (felled, seconds) = (felled + wave.len() - up.len(), seconds + fought);
        for id in up {
            room.foes.remove(id);
        }
    }
    (felled, seconds)
}

/// A block walked from its arrival with nothing standing, its trail turn by turn to its way on: with `visit`, at each
/// turn each body to search and each node nearest it, held as a search or a gather is. The bodies, the nodes and the
/// seconds, those given up not counted.
fn walk_block(tract: &wilds::Tract, depth: u32, visit: bool) -> (usize, usize, f64) {
    let mut room = Room::forest(tract, (HUB, WEEK, depth));
    room.foes.clear();
    room.garrison.clear();
    let Some(crate::forest_room::Forest::Block(block)) = room.forest.as_mut() else { panic!("a block") };
    block.waves = None;
    let bodies = block.dead.iter().filter(|body| body.kind == DeadKind::Search).map(|body| (body.at, true));
    let nodes = room.gather.list.iter().map(|node| ([node.x, node.y], false));
    let mut left: Vec<([f64; 2], bool)> = if visit { bodies.chain(nodes).collect() } else { Vec::new() };
    let counts = (left.iter().filter(|(_, body)| *body).count(), left.iter().filter(|(_, body)| !*body).count());
    let turn_of = |at: [f64; 2]| {
        let apart = |turn: &[f64; 2]| libm::hypot(turn[0] - at[0], turn[1] - at[1]);
        (0..tract.trail.len()).min_by(|&one, &two| apart(&tract.trail[one]).total_cmp(&apart(&tract.trail[two])))
    };
    let (mut walker, mut wasted) = (kitted(&mut room), 0);
    let gather = (gear::band::GATHER_SECONDS * 60.0) as u32;
    for (turn, &at) in tract.trail.iter().enumerate() {
        if !walk_to(&mut room, &mut walker, at, (TURN_REACH_M, 0), &mut wasted) {
            eprintln!("  not reached: the trail's turn {turn}");
        }
        while let Some(next) = (0..left.len()).find(|&one| turn_of(left[one].0) == Some(turn)) {
            let (at, body) = left.remove(next);
            let held = if body { (SEARCH_REACH, SEARCH_TICKS as u32) } else { (NODE_REACH, gather) };
            if !walk_to(&mut room, &mut walker, at, held, &mut wasted) {
                eprintln!("  not reached: {}", if body { "a body" } else { "a node" });
            }
        }
    }
    if !walk_to(&mut room, &mut walker, tract.way_on.at, (WAY_REACH_M, 0), &mut wasted) {
        eprintln!("  not reached: the way on");
    }
    (counts.0, counts.1, f64::from(walker.ticks - wasted) / 60.0)
}

#[test]
#[ignore = "a measurement, printed by hand in release"]
fn measure_the_forest() {
    let venture = Venture::of(wilds::forest(HUB).expect("Underbough's forest"), WEEK);
    eprintln!("| Depth | Block | Band foes | Seconds | Wave foes | Seconds | Bodies | Nodes | Walked | Trail |");
    for depth in DEPTHS {
        let tract = venture.tract(&venture.stop(depth));
        let mut room = Room::forest(&tract, (HUB, WEEK, depth));
        let mut walker = kitted(&mut room);
        let (bands, _, fought) = clear_with(&mut room, &mut walker);
        let (waves, waved) = fell_waves(&mut room, &mut walker);
        let called = room.forest_block().and_then(|block| block.waves.as_ref()).map(|waves| (waves.called, waves.most));
        if let Some((called, most)) = called {
            eprintln!("  waves brought {called} of {most}");
        }
        let (bodies, nodes, walked) = walk_block(&tract, depth, true);
        let (.., trail) = walk_block(&tract, depth, false);
        let key = &tract.key;
        eprintln!(
            "| {depth} | {key} | {bands} | {fought:.0} | {waves} | {waved:.0} | {bodies} | {nodes} | {walked:.0} | \
             {trail:.0} |"
        );
    }
    eprintln!("| Depth | Dungeon | Foes felled | Given up | Seconds | Seconds a foe |");
    let doors = (1..=28).filter_map(|depth| {
        let tract = venture.tract(&venture.stop(depth));
        Room::forest_dungeon(&tract, (HUB, WEEK, depth), 29_919_420).map(|room| (depth, room))
    });
    for (depth, mut room) in doors.take(6) {
        let mut walker = kitted(&mut room);
        let (felled, given_up, seconds) = clear_with(&mut room, &mut walker);
        let each = if felled > 0 { seconds / felled as f64 } else { 0.0 };
        eprintln!("| {depth} | {:?} | {felled} | {given_up} | {seconds:.0} | {each:.1} |", room.difficulty);
    }
}

/// What a block stands, over ten weeks' first rounds: a village's posts, and each block's trees, ferns and ponds.
#[test]
#[ignore = "a measurement, printed by hand in release"]
fn count_the_forest() {
    let forest = wilds::forest(HUB).expect("Underbough's forest");
    let (mut blocks, mut villages, mut posts, mut trees, mut ferns, mut ponds) = (0, 0, 0, 0, 0, 0);
    for week in WEEK..WEEK + 10 {
        let venture = Venture::of(forest, week);
        for depth in 1..=7 {
            let tract = venture.tract(&venture.stop(depth));
            let nodes = crate::gather::forest_nodes(&tract);
            blocks += 1;
            trees += nodes.iter().filter(|node| node.growth == isle::nodes::Growth::Tree).count();
            ferns += nodes.iter().filter(|node| node.growth == isle::nodes::Growth::Shrub).count();
            ponds += usize::from(tract.pond.is_some());
            if tract.key == "village" {
                (villages, posts) = (villages + 1, posts + tract.posts.len());
            }
        }
    }
    let each = |count: usize, of: usize| count as f64 / of as f64;
    eprintln!(
        "{blocks} blocks: a village's posts {:.2}; a block's trees {:.2}, ferns {:.2}, ponds {:.2}",
        each(posts, villages),
        each(trees, blocks),
        each(ferns, blocks),
        each(ponds, blocks)
    );
}

#[test]
fn the_bands_forest_is_the_rooms_own() {
    use gear::band::forest;
    let pays_as = |number: u8| {
        let kind = ::foes::foe_type(number).expect("a foe type").role as u8;
        crate::power::worth_of(kind).expect("a kind that pays")
    };
    for depth in 1..=forest::DEEPEST {
        let (members, elites) = crate::forest_waves::forest_foes::roster_of(depth);
        let (paid, led) = forest::roster(depth);
        let members: Vec<_> = members.iter().map(|&(number, rank)| (pays_as(number), rank as u8)).collect();
        assert_eq!(members, paid, "depth {depth}'s members");
        assert_eq!(elites.iter().map(|&number| pays_as(number)).collect::<Vec<_>>(), led, "depth {depth}'s Elites");
        let depth = u32::from(depth);
        assert_eq!(forest::waves_at(depth as u8), f64::from(crate::forest_waves::waves_at(depth)), "waves");
        assert_eq!(forest::dungeon_tier(depth as u8), crate::forest_dungeon::dungeon_tier(depth), "tier");
        assert_eq!(Some(forest::levels(depth as u8)), crate::forest_dead::forest_levels(HUB, depth), "levels");
    }
    assert_eq!(crate::forest_dead::forest_place(HUB), Some(forest::FOREST_TABLE), "the table");
    let forest = wilds::forest(HUB).expect("Underbough's forest");
    assert_eq!(forest.tracts.len() as f64, forest::BLOCKS, "a round's blocks");
    assert_eq!(forest::SEARCH_SECONDS, SEARCH_TICKS as f64 / 60.0, "a search's hold");
}
