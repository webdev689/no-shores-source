//! Every foe a player strikes answers them: in each dungeon laid as the room lays it (every style, a
//! patrol's, a sea island's, an Elite Dungeon's and a playlist's run of one) and in the Breach run's first encounter,
//! each foe struck by a player standing where a player can stand near it (in reach, a shot away on its own floor, or
//! on another floor in sight of it: a flight, a gallery, a ledge) takes the striker as its target within a few seconds
//! and closes on them, strikes or shoots back. A sweep: a sample on a pull request, every case nightly.

use crate::RunOf;
use crate::breach::gate;
use crate::encounters::encounters_tests::{hardy, put};
use crate::judging::How;
use crate::{PlayerId, Room};
use combat::sight::{apart, clear_line};
use combat::{Action, Blow, BlowKind, FighterId, Ranged, Stroke, Verdict};
use movement::Terrain;
use movement::blocks::ground_at;
use std::collections::BTreeMap;

/// How long a struck foe has to answer, ticks: six seconds, a shooter's walk to its post and its look out.
const ANSWER_TICKS: u64 = 6 * 60;
/// How near across a struck foe comes, its reach (a brute's the longest) and the ring it waits its turn on 1.5 m
/// outside it with its give; how far one struck within it moves; and how much nearer by its way there than it stood
/// one struck from afar comes, a walk of a second, metres.
const RING_M: f64 = 7.0;
const MOVES_M: f64 = 1.0;
const KEEPS_COMING_M: f64 = 3.0;
/// The foes of a room a pull request's sample strikes.
const FOES_SAMPLED: usize = 6;

/// Where a player strikes from: in reach with a swing, a shot away on the foe's own floor, or a shot from another
/// floor in sight of it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Strike {
    Swing,
    Shot,
    Over,
}

/// Why a foe did not answer.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Unanswered {
    /// It never took the striker as its target.
    NoTarget,
    /// It took them, then let them go before it answered.
    LetGo,
    /// It held them as its target but neither closed, struck nor shot.
    Stood,
}

/// Lands a player's blow on a foe from where the player stands, as the room settles one it judged a hit.
fn strike(room: &mut Room, player: PlayerId, foe: FighterId, how: Strike) {
    let body = room.players[&player].fighter.body;
    let (kind, judged, hand) = match how {
        Strike::Swing => (BlowKind::Swing(Stroke::Down), How::Swing, gear::Slot::Melee),
        Strike::Shot | Strike::Over => (BlowKind::Shot(Ranged::Bow), How::Shot, gear::Slot::Ranged),
    };
    let blow = Blow {
        striker: player,
        kind,
        from: [body.x, body.y],
        damage: 1.0,
        grace: 0.0,
        guard: 0.0,
        parryable: true,
        blockable: true,
        knocks_down: false,
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    };
    room.settle(&blow, judged, foe, Verdict::Hit { damage: 1.0, grace: 0.0 }, Some(hand));
}

/// Whether a body's feet stand at a point: on a floor a player walks to, out of every solid, with nothing between its
/// chest and the foe's.
fn stands(room: &Room, foe: [f64; 3], at: [f64; 3]) -> bool {
    let chest = |point: [f64; 3]| [point[0], point[1], point[2] + 1.2];
    // On a dungeon's floor, never a solid's top: its solids are walls to a body, so no player stands up there.
    let floor = !matches!(room.floor, crate::Floor::Dungeon(_))
        || (room.floor.floor_under(at[0], at[1], at[2]) - at[2]).abs() < 0.05;
    let held = floor && (ground_at(&room.blocks, &room.floor, at[0], at[1], at[2]) - at[2]).abs() < 0.05;
    held && room.floor.depth_in_solid(at[0], at[1], at[2]) <= 0.0
        && clear_line(&room.blocks, &room.floor, chest(foe), chest(at))
}

/// A point a player can stand at to strike a foe so: the first of sixteen bearings round it that serves, at 1.6 m on
/// its floor (in reach), 9 m on its floor (a shot), or 4 to 12 m on a floor 1 to 9 m over or under it (a shot from a
/// flight, a gallery or a ledge).
fn stand_by(room: &Room, foe: [f64; 3], how: Strike) -> Option<[f64; 3]> {
    let (reaches, rises): (&[f64], &[f64]) = match how {
        Strike::Swing => (&[1.6], &[0.0]),
        Strike::Shot => (&[9.0], &[0.0]),
        Strike::Over => (&[4.0, 8.0, 12.0], &[9.0, 6.0, 3.0, -2.0, -5.0, -8.0]),
    };
    let points = reaches.iter().flat_map(|&reach| {
        rises.iter().flat_map(move |&rise| {
            (0..16).map(move |nth| {
                let turn = f64::from(nth) * std::f64::consts::TAU / 16.0;
                (foe[0] + libm::sin(turn) * reach, foe[1] - libm::cos(turn) * reach, rise)
            })
        })
    });
    points.into_iter().find_map(|(x, y, rise)| {
        let z = ground_at(&room.blocks, &room.floor, x, y, foe[2] + rise + 0.4);
        let apart_up = (z - foe[2]).abs();
        let floor = if how == Strike::Over { (1.0..=9.5).contains(&apart_up) } else { apart_up < 1.0 };
        (floor && stands(room, foe, [x, y, z])).then_some([x, y, z])
    })
}

/// The navmesh a foe finds its way on, as the room picks it for that foe.
fn mesh_of(room: &Room, foe: FighterId) -> &navmesh::NavMesh {
    room.mesh_by(room.mesh_of(foe))
}

/// How far a foe stands from the player: by its way there where its navmesh has one, else straight.
fn way_off(room: &Room, foe: FighterId, from: [f64; 3], player: [f64; 3]) -> f64 {
    let straight = || apart([from[0], from[1]], [player[0], player[1]]);
    mesh_of(room, foe).path_length(from, player).unwrap_or_else(straight)
}

/// Strikes one foe of the room from a point by it and watches it answer: None where it does, or why not; also None
/// where no player could stand to strike it so.
fn answers(room: &mut Room, player: PlayerId, foe: FighterId, how: Strike) -> Option<Unanswered> {
    let body = room.foes.get(&foe)?.fighter.body;
    let at = stand_by(room, [body.x, body.y, body.z], how)?;
    put(room, player, at);
    strike(room, player, foe, how);
    let first = way_off(room, foe, [body.x, body.y, body.z], at);
    let ringed_already = apart([at[0], at[1]], [body.x, body.y]) <= RING_M;
    let whole = room.players[&player].fighter.health;
    let mut targeted = false;
    for _ in 0..ANSWER_TICKS {
        room.tick();
        // Fallen to another's blow, or gone with its encounter, it has nothing left to answer.
        let found = room.foes.get(&foe).filter(|found| !found.fighter.dead())?;
        let (me, it) = (room.players[&player].fighter.body, found.fighter.body);
        let on_me = found.brain.target() == Some(player);
        let striking = matches!(
            found.fighter.action,
            Action::Attack(_)
                | Action::Telegraph(_)
                | Action::Draw { .. }
                | Action::Guard { .. }
                | Action::Dodge { .. }
        );
        let shooting = room.shots.iter().any(|(shot, _)| shot.owner == foe);
        let (it_at, me_at) = ([it.x, it.y, it.z], [me.x, me.y, me.z]);
        // Struck from within its ring it moves (to its ring, kiting, circling) or strikes, guards, dodges or shoots:
        // alone, it never only stands. Struck from afar it comes onto its ring round them (beneath a player on a top it
        // cannot climb to, as near as its routes take it), or keeps on coming, KEEPS_COMING nearer by its way there.
        let across = apart([me.x, me.y], [it.x, it.y]);
        // In a crowd its side answers by turns, a beat apart: one holding its turn or its place in the line while the
        // others strike answers too.
        let in_turn = room.board.holds(player, foe, false) || room.board.holds(player, foe, true);
        let crowd = room.players[&player].fighter.health < whole && (in_turn || room.board.waits(player, foe));
        let closed = if ringed_already {
            crowd || apart([body.x, body.y], [it.x, it.y]) >= MOVES_M
        } else {
            across <= RING_M || way_off(room, foe, it_at, me_at) <= first - KEEPS_COMING_M
        };
        if on_me && (striking || shooting || closed) {
            return None;
        }
        targeted |= on_me;
        if targeted && found.brain.target().is_none() {
            return Some(Unanswered::LetGo);
        }
    }
    Some(if targeted { Unanswered::Stood } else { Unanswered::NoTarget })
}

/// What a sweep found: the foes that did not answer, by why, with where each stood; and how many were struck.
#[derive(Default)]
struct Found {
    unanswered: BTreeMap<Unanswered, Vec<String>>,
    struck: usize,
}

/// Strikes every foe standing in a room in turn, from each place a player can strike it, the room's foes, their turns,
/// heat and groups as they stood each time (a sample of them on a pull request). Foes the room walks itself (`inert`,
/// the Mending's Penitents) are left out: by its rules they answer no one.
fn sweep_room(found: &mut Found, room: &mut Room, name: &str, player: PlayerId, keep: impl Fn(FighterId) -> bool) {
    let stood = room.foes.clone();
    let (board, director, groups) = (room.board.clone(), room.director, room.groups.clone());
    let ids = stood.keys().copied().filter(|&id| !room.inert.contains(&id) && keep(id));
    for id in sweep::sample(ids, FOES_SAMPLED) {
        for how in [Strike::Swing, Strike::Shot, Strike::Over] {
            room.foes = stood.clone();
            (room.board, room.director, room.groups) = (board.clone(), director, groups.clone());
            (room.shots, room.ways) = (Vec::new(), BTreeMap::new());
            while room.arriving(id) {
                room.tick();
            }
            let body = stood[&id].fighter.body;
            if stand_by(room, [body.x, body.y, body.z], how).is_none() {
                continue;
            }
            found.struck += 1;
            if let Some(why) = answers(room, player, id, how) {
                let role = stood[&id].brain.role();
                let at = format!("{name}: {role:?} {id:?} at {:.1} {:.1} {:.1} by {how:?}", body.x, body.y, body.z);
                found.unanswered.entry(why).or_default().push(at);
            }
        }
    }
}

/// The dungeons the sweep lays: each style by two seeds as a sea island lays it, each Elite Dungeon at Normal and as
/// a playlist runs it, and a patrol's.
fn dungeons() -> Vec<(String, Room)> {
    let minute = 29_000_000;
    let mut cases: Vec<(String, RunOf)> = Vec::new();
    for style in dungeon::STYLES {
        for seed in [11, 4242] {
            // seeds: cases of a sweep: each style twice, every case nightly
            let of = RunOf::Sea { seed, style: style.key.to_owned(), continent: "continent-1".to_owned() };
            cases.push((format!("{}-{seed}", style.key), of));
        }
    }
    for elite in gear::activities::elite_dungeons() {
        cases.push((elite.id.to_owned(), RunOf::Elite { place: elite.id.to_owned() }));
        cases.push((format!("{}-playlist", elite.id), RunOf::Playlist { place: elite.id.to_owned(), foes_at: 20 }));
    }
    cases.push(("saltgrass-downs-0".to_owned(), RunOf::Patrol { patrol: "saltgrass-downs".to_owned(), number: 0 }));
    sweep::sample(cases, 6)
        .into_iter()
        .filter_map(|(name, of)| Some((name.clone(), Room::dungeon_run(&of, gear::Difficulty::Normal, minute)?)))
        .collect()
}

#[test]
fn every_foe_of_every_dungeon_a_player_strikes_answers_them() {
    let mut found = Found::default();
    let rooms = dungeons();
    assert!(!rooms.is_empty(), "the sweep lays dungeons");
    for (name, mut room) in rooms {
        let player = hardy(&mut room);
        sweep_room(&mut found, &mut room, &name, player, |_| true);
    }
    assert!(found.struck >= 10, "{} foes struck", found.struck);
    assert!(found.unanswered.is_empty(), "of {} struck: {:#?}", found.struck, found.unanswered);
}

#[test]
fn every_foe_of_the_breach_runs_first_encounter_a_player_strikes_answers_them() {
    let mut room = Room::breach_run(gear::breach::Tier::Normal, 29_000_000).expect("the run opens");
    let player = hardy(&mut room);
    let plan = room.breach.as_ref().expect("a run").plan;
    let socket = |name: &str| plan.socket("mending", name).expect("its socket").0;
    // In past its stage the Mending begins. Its foes are struck as its first wave lands and after each stage's wave,
    // by a player holding a seam (the west and the east stand some 55 m from two of its four mouths), and with the
    // Mender up; its Penitents' fusions are undone, so the vale never closes over the lone player.
    put(&mut room, player, socket("mender"));
    let begun = room.clock;
    let mut found = Found::default();
    let held = [(8, "seam-west"), (64, "seam-east"), (125, "seam-north"), (186, "mender")];
    for (at, seam) in sweep::sample(held, 2) {
        while room.clock < begun + at * 60 {
            put(&mut room, player, socket(seam));
            room.tick();
            if let Some(breach) = room.breach.as_mut() {
                breach.fights.mending.fused = [0; 3];
            }
        }
        sweep_room(&mut found, &mut room, &format!("mending at {at} s at {seam}"), player, |_| true);
    }
    assert!(found.struck >= 3, "{} foes struck", found.struck);
    assert!(found.unanswered.is_empty(), "of {} struck: {:#?}", found.struck, found.unanswered);
}

/// The Waking, the first of the Breach's encounters, at the gate its zone's baked layout stands, its company's one
/// player on a mooring; and its first wave, landed.
fn waking(mooring: &str) -> (Room, PlayerId) {
    let nodes = crate::quests::quest_grounds_tests::first_landmass();
    let zone = gear::breach::DROWNED_VALE.zone;
    let node = nodes.iter().find(|node| node.id == zone).expect("the Breach's zone is baked");
    let mut room = crate::quests::quest_grounds_tests::opened(node);
    let (at, quarters) = node.breach.expect("its gate");
    room.open_breach_gate(at, quarters);
    let player = hardy(&mut room);
    assert!(room.breach_company(player, "run-a", gear::breach::Tier::Normal), "a launched company");
    let mooring = room.breach_gate.as_ref().and_then(|gate| gate.socket(mooring)).expect("its mooring");
    put(&mut room, player, mooring);
    for _ in 0..10 * 60 {
        room.tick();
        // Landed: its foes that fight, not only the Bulwarks the room walks to claim a mooring.
        let fighting: Vec<FighterId> = gate_foes(&room).into_iter().filter(|id| !room.inert.contains(id)).collect();
        if !fighting.is_empty() && fighting.iter().all(|id| !room.arriving(*id)) {
            return (room, player);
        }
    }
    panic!("no wave landed at the gate");
}

fn gate_foes(room: &Room) -> Vec<FighterId> {
    room.breach_gate.as_ref().map(|gate| gate.foes.clone()).unwrap_or_default()
}

#[test]
fn every_foe_of_the_breachs_waking_a_player_strikes_answers_them() {
    let (mut room, player) = waking("mooring-south");
    let mut found = Found::default();
    // Struck as its first wave lands, and as its second, a Ravager on its perch among it.
    for at in sweep::sample([0, 14], 2) {
        let begun = room.clock;
        while room.clock < begun + at * 60 {
            room.tick();
        }
        let foes = gate_foes(&room);
        sweep_room(&mut found, &mut room, &format!("waking {at} s on"), player, |id| foes.contains(&id));
    }
    assert!(found.struck >= 3, "{} foes struck", found.struck);
    assert!(found.unanswered.is_empty(), "of {} struck: {:#?}", found.struck, found.unanswered);
}

#[test]
fn the_wakings_foes_find_a_way_from_where_they_land_to_every_mooring() {
    let (room, _) = waking("mooring-south");
    let gate = room.breach_gate.as_ref().expect("its gate");
    let moorings: Vec<[f64; 3]> = gate::MOORINGS.iter().filter_map(|name| gate.socket(name)).collect();
    // The gate stands past the node's own square: its foes think on the ground baked round its hollow.
    let ground = gate.ground.expect("the hollow's ground baked");
    assert!(ground > 0, "a ground of its own, not the node's");
    for id in gate_foes(&room) {
        assert_eq!(room.mesh_of(id), ground, "foe {id:?} thinks on the hollow's ground");
        let Some(body) = room.foes.get(&id).map(|foe| foe.fighter.body) else { continue };
        let feet = [body.x, body.y, body.z];
        for &mooring in &moorings {
            let way = mesh_of(&room, id).find_path(feet, mooring);
            assert!(way.is_some(), "foe {id:?} at {feet:?} finds no way to the mooring at {mooring:?}");
        }
    }
}

#[test]
fn the_wakings_ravager_comes_down_off_its_perch_to_fight_the_company() {
    let (mut room, player) = waking("mooring-south");
    // Its second wave stands a Ravager on a perch 3 m over the hollow's floor.
    let perched = |room: &Room| {
        gate_foes(room).into_iter().find(|id| {
            let home = room.foes.get(id).and_then(|foe| foe.brain.home());
            home.is_some_and(|home| home.at[2] > room.players[&player].fighter.body.z + 2.0)
        })
    };
    for _ in 0..30 * 60 {
        if perched(&room).is_some() {
            break;
        }
        room.tick();
    }
    let ravager = perched(&room).expect("a Ravager on its perch within 30 s");
    // Some 40 m to the player at a run's pace, and its climb down.
    for _ in 0..12 * 60 {
        room.tick();
    }
    let (it, me) = (room.foes[&ravager].fighter.body, room.players[&player].fighter.body);
    assert_eq!(room.foes[&ravager].brain.target(), Some(player), "it fights the company");
    assert!(
        apart([it.x, it.y], [me.x, me.y]) <= RING_M,
        "down off its perch, on its ring: {:.1} m off",
        apart([it.x, it.y], [me.x, me.y])
    );
}

#[test]
fn a_foes_way_left_reads_as_its_length_from_the_way_just_walked_and_from_its_kept_way() {
    use ::foes::Routes;
    // A platform 1.2 m up, its top reached only by a link: a way onto it counts the link at its cost.
    let platform = movement::Block { min_x: 2.0, min_y: -3.0, max_x: 6.0, max_y: 3.0, top: 1.2, bottom: 0.0 };
    let bounds = navmesh::Bounds { min_x: -10.0, min_y: -10.0, max_x: 10.0, max_y: 10.0 };
    let nav = navmesh::NavMesh::bake(&[platform], bounds, &navmesh::AGENT);
    let blocks = movement::Blocks::new(vec![platform]);
    let floor = crate::Floor::Flat;
    let walks = [([-8.0, 0.0, 0.0], [4.0, 0.0, 1.2]), ([-8.0, -6.0, 0.0], [8.0, 6.0, 0.0])];
    for (from, to) in walks {
        let length = nav.path_length(from, to).expect("a way");
        // Asked first, along the foe's kept way; then as `next_point` has just walked it.
        let routes = crate::foes::MeshRoutes::new(&nav, &floor, &blocks, BTreeMap::new());
        routes.asking.set(7);
        let kept = routes.way_left(from, to).expect("its way");
        routes.next_point(from, to);
        let walked = routes.way_left(from, to).expect("its way");
        assert!((kept - length).abs() < 1e-9 && (walked - length).abs() < 1e-9, "{kept} {walked} {length}");
    }
    let platform_way = nav.path_length(walks[0].0, walks[0].1).unwrap();
    assert!(platform_way > apart([-8.0, 0.0], [4.0, 0.0]) + 0.5, "the link counted at its cost: {platform_way}");
}
