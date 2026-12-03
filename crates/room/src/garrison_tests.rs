use super::*;
use crate::{FOES_MOST, Floor, FoeSeen, Input, NODE_FOES_MOST, PlayerId, SpawnAsk, standing_on};
use combat::fighter::Action;
use combat::sight::wrap;
use movement::Block;
use serde_json::json;

const KINDS: [NodeKind; 4] = [NodeKind::Patrol, NodeKind::Mission, NodeKind::Dungeon, NodeKind::Boss];

/// Land rising 300 m a kilometre east and south, over 4 km square round the origin.
pub(crate) fn sloped() -> Floor {
    land((0..16).map(|cell| f64::from(cell % 4 + cell / 4) * 300.0).collect())
}

/// Land over 4 km square round the origin, its heights at the corners of a kilometre grid (`rising`, row by row).
pub(crate) fn land(rising: Vec<f64>) -> Floor {
    let grid = |data: Vec<f64>| {
        json!({ "width": 4, "height": 4, "left_m": -2000.0, "top_m": -2000.0, "cell_m": 1000.0,
            "first_column": 0, "first_row": 0, "data": data })
    };
    let ground = json!({ "land": grid(rising), "lake_level": vec![0.0; 16], "rivers": [], "roads": [], "towns": [],
        "coast": grid(vec![5000.0; 16]), "across": grid(vec![-50.0; 16]), "pads": [], "seed": 7 });
    Floor::land(serde_json::from_value(ground).unwrap())
}

/// A section 400 m square round the origin, its two spawns near its southern edge.
pub(crate) fn section() -> Section {
    Section {
        ring: vec![[-200.0, -200.0], [200.0, -200.0], [200.0, 200.0], [-200.0, 200.0]],
        spawns: vec![[0.0, 180.0], [15.0, 185.0]],
        falls_kill: false,
        fall_zones: Vec::new(),
    }
}

pub(crate) fn node(kind: NodeKind, id: &str) -> Room {
    Room::garrisoned(sloped(), Vec::new(), section(), kind, (id, None))
}

/// A node of `kind` on an island of the band `levels`.
pub(super) fn levelled(kind: NodeKind, id: &str, levels: (u8, u8)) -> Room {
    Room::garrisoned(sloped(), Vec::new(), section(), kind, (id, Some(levels)))
}

/// Each group's foes as the seed draws them, in the order they stand: a patrol's bands, then the smaller groups
/// beside them.
fn drawn(kind: NodeKind, id: &str) -> Vec<Vec<(u8, Rank)>> {
    let bands = groups(kind, &mut draws_of(node_seed(id)));
    let stood = bands.iter().map(|band| band.members.len()).sum();
    let smaller = smaller::beside_bands(kind, node_seed(id), stood);
    bands.into_iter().chain(smaller).map(|group| group.members).collect()
}

fn feet(foe: &FoeSeen) -> [f64; 2] {
    [foe.fighter.body.x, foe.fighter.body.y]
}

#[test]
fn each_kind_stands_its_drawn_groups_idle_on_the_ground_facing_out_and_clear_of_every_spawn() {
    let tithe_land = |members: &[(u8, Rank)], ranks: &[Rank]| {
        members.iter().all(|(number, rank)| {
            [RUNNER, COLLECTOR, CROSSBOWMAN, ENFORCER, MARKSMAN].contains(number) && ranks.contains(rank)
        })
    };
    for kind in KINDS {
        let room = node(kind, "glade");
        let groups = drawn(kind, "glade");
        assert_eq!(room.garrison.len(), groups.len(), "{kind:?}: every group drawn stands");
        let bands = |groups: &[Vec<(u8, Rank)>], ranks: &[Rank]| {
            (3..=4).contains(&groups.len())
                && groups.iter().all(|members| (2..=4).contains(&members.len()) && tithe_land(members, ranks))
        };
        match kind {
            NodeKind::Patrol => {
                let smaller = |members: &Vec<(u8, Rank)>| smaller::SMALLER.iter().any(|(drawn, _)| drawn == members);
                let at = groups.iter().position(smaller).expect("smaller groups beside its bands");
                assert!(bands(&groups[..at], &[Minor, Major]), "{groups:?}");
                assert!(groups[at..].iter().all(smaller) && (1..=3).contains(&(groups.len() - at)), "{groups:?}");
                let square = groups.iter().map(Vec::len).sum::<usize>();
                assert!(square <= smaller::SQUARE_MOST, "its square stands {square}");
            }
            NodeKind::Mission => {
                assert_eq!(groups.last().unwrap(), &[(ENFORCER, Elite), (REEVE, Elite)]);
                assert!(bands(&groups[..groups.len() - 1], &[Minor, Major]), "{groups:?}");
            }
            NodeKind::Dungeon => {
                assert_eq!(groups[0], [(REEVE, Miniboss)], "a Reeve alone, as a Miniboss");
                assert!(bands(&groups[1..], &[Major, Elite]), "{groups:?}");
            }
            _ => {
                assert_eq!((groups.len(), groups[0][0], groups[0].len()), (1, (HIGH_ASSESSOR, Boss), 5));
                assert!(tithe_land(&groups[0][1..], &[Major]), "four Majors about him");
            }
        }
        let foes: Vec<FoeSeen> = room.foes_seen().collect();
        let stood: Vec<(u8, Rank)> =
            foes.iter().map(|foe| (foe.foe_type, Rank::ALL[usize::from(foe.rank) - 1])).collect();
        assert_eq!(stood, groups.concat(), "{kind:?}: the groups' foes in turn");
        for foe in &foes {
            let [x, y] = feet(foe);
            assert_eq!((foe.alert, foe.faction), (0, 1), "idle, of the Grey Tithe");
            assert!(reach::inside(&section().ring, x, y));
            assert!(section().spawns.iter().all(|&spawn| apart([x, y], spawn) >= SPAWN_CLEAR), "{kind:?} at {x}, {y}");
            assert_eq!(foe.fighter.body.z.to_bits(), room.floor.height_at(x, y).to_bits(), "on the sloped ground");
            assert!(room.nav.nearest_point([x, y, foe.fighter.body.z]).is_some(), "on the navmesh");
        }
        for post in &room.garrison {
            // A patrol's sentry and its watch hold their posts too (`smaller.rs`).
            let drawn: Vec<(u8, Rank)> = post.members.iter().map(|&(number, rank, ..)| (number, rank)).collect();
            let watch = smaller::SMALLER.iter().any(|(members, holds)| *holds && drawn == *members);
            let holds = post.members[0].1 >= Miniboss || watch;
            assert_eq!(post.beat.is_none(), holds, "{kind:?}: a great foe's group, a sentry and a watch hold");
            for (index, &(_, _, place, facing)) in post.members.iter().enumerate() {
                let toward = match (&post.beat, index) {
                    (None, 0) => {
                        let [near_x, near_y] = respawn_point(&section(), place[0], place[1]).unwrap();
                        bearing([place[0], place[1]], [near_x, near_y])
                    }
                    // A group that walks a beat stands its leader at its post facing its way to the beat's next point.
                    (Some(beat), 0) => {
                        assert_eq!(place, post.at, "{kind:?}: its leader at its post");
                        let way = room.nav.find_path(place, beat.points()[1]).unwrap();
                        bearing([place[0], place[1]], [way[1][0], way[1][1]])
                    }
                    _ => bearing([post.at[0], post.at[1]], [place[0], place[1]]),
                };
                assert!(wrap(facing - toward).abs() < 0.3, "{kind:?}: faces {facing}, not {toward}");
            }
        }
    }
    assert!(node(NodeKind::Social, "glade").foes_seen().next().is_none(), "a social space holds no garrison");
}

#[test]
fn the_same_node_stands_the_same_garrison_every_time_and_another_node_its_own() {
    let stood = |id: &str| node(NodeKind::Mission, id).foes_seen().collect::<Vec<FoeSeen>>();
    assert_eq!(stood("glade"), stood("glade"));
    assert_ne!(stood("glade"), stood("meadow"));
    let dungeon = node(NodeKind::Dungeon, "glade");
    let farthest =
        |at: [f64; 3]| section().spawns.iter().map(|&spawn| apart([at[0], at[1]], spawn)).fold(f64::MAX, f64::min);
    let reeve = farthest(dungeon.garrison[0].at);
    assert!(dungeon.garrison.iter().all(|post| farthest(post.at) <= reeve + 1.0), "the Reeve at the farthest post");
}

#[test]
fn players_join_a_garrisoned_node_at_its_spawns_in_turn_whatever_numbers_its_foes_took() {
    let mut room = node(NodeKind::Mission, "glade");
    let joined: Vec<PlayerId> = (0..3).map(|_| room.join().unwrap()).collect();
    let at: Vec<[f64; 2]> =
        joined.iter().map(|id| [room.players[id].fighter.body.x, room.players[id].fighter.body.y]).collect();
    assert_eq!(at, [section().spawns[0], section().spawns[1], section().spawns[0]]);
}

/// Kills every foe of a post's group still there.
pub(super) fn clear(room: &mut Room, post: usize) {
    for id in room.garrison[post].standing.clone() {
        let Some(found) = room.foes.get_mut(&id) else { continue };
        found.fighter.health = 0.0;
        found.fighter.action = Action::Dead { elapsed: 0 };
    }
}

/// Stands a player at (x, y), looking north and asking nothing.
pub(super) fn stand_player(room: &mut Room, player: PlayerId, at: [f64; 2]) {
    let found = room.players.get_mut(&player).unwrap();
    found.fighter.body = standing_on(&room.floor, &[], at[0], at[1]);
}

pub(super) fn run(room: &mut Room, ticks: u64) {
    for _ in 0..ticks {
        room.tick();
    }
}

/// Runs `ticks` of the room's ticks, not counting those that end with a place's mesh still baking (a slice a tick,
/// `navmesh::Baking`): what waits on a mesh stands the tick it is whole, so a test counts only the ticks of play.
pub(crate) fn run_baked(room: &mut Room, ticks: u64) {
    let mut left = ticks;
    for _ in 0..ticks + 600 {
        if left == 0 {
            return;
        }
        room.tick();
        if room.quests.baking.is_none() {
            left -= 1;
        }
    }
    panic!("a place's mesh still baking after ten seconds");
}

/// The mesh round `place` (`Room::ground_of`), baked whole at once: the gate of a slice a tick lifted between its
/// slices, and the room's clock and all else of it left as they are.
pub(crate) fn baked_ground(room: &mut Room, place: &gear::quests::Place, reach: f64) -> usize {
    for _ in 0..600 {
        if let Some(ground) = room.ground_of(place, reach) {
            return ground;
        }
        room.quests.baked_at = None;
    }
    panic!("{}'s mesh still baking after 600 slices", place.name);
}

#[test]
fn a_cleared_group_stands_again_two_minutes_after_its_last_fell_around_a_player_at_its_post() {
    let mut room = node(NodeKind::Patrol, "glade");
    let player = room.join().unwrap();
    stand_player(&mut room, player, [-150.0, -150.0]);
    let before: Vec<FoeSeen> = room.foes_seen().filter(|foe| room.garrison[0].standing.contains(&foe.foe)).collect();
    clear(&mut room, 0);
    run(&mut room, 1);
    let fell = room.clock();
    assert_eq!(room.garrison[0].cleared_at, Some(fell));
    let at = room.garrison[0].at;
    stand_player(&mut room, player, [at[0] + CLEAR_AROUND - 1.0, at[1]]);
    run(&mut room, STAND_AGAIN - 1);
    assert!(room.garrison[0].cleared_at.is_some(), "not before two minutes");
    run(&mut room, 1);
    assert_eq!(room.garrison[0].cleared_at, None, "on time, around the player still at its post: the owner's");
    let again: Vec<FoeSeen> = room.foes_seen().filter(|foe| room.garrison[0].standing.contains(&foe.foe)).collect();
    assert_eq!(again.len(), before.len());
    for (new, old) in again.iter().zip(&before) {
        assert!(new.foe != old.foe && new.alert == 0 && !new.fighter.dead());
        assert_eq!(
            (new.foe_type, new.rank, feet(new), new.fighter.body.facing),
            (old.foe_type, old.rank, feet(old), old.fighter.body.facing)
        );
    }
}

#[test]
fn outside_a_patrol_zone_a_cleared_group_waits_for_no_player_within_40_m_before_it_stands_again() {
    let mut room = node(NodeKind::Mission, "glade");
    let player = room.join().unwrap();
    stand_player(&mut room, player, [-150.0, -150.0]);
    clear(&mut room, 0);
    run(&mut room, 1);
    let at = room.garrison[0].at;
    stand_player(&mut room, player, [at[0] + CLEAR_AROUND - 1.0, at[1]]);
    run(&mut room, STAND_AGAIN + 60);
    assert!(room.garrison[0].cleared_at.is_some(), "a mission's band holds the ground a player won");
    stand_player(&mut room, player, [at[0] + CLEAR_AROUND + 5.0, at[1]]);
    run(&mut room, 2);
    assert_eq!(room.garrison[0].cleared_at, None, "it stands again once none is near");
}

#[test]
fn a_node_s_room_holds_more_foes_than_a_course_s_counting_only_the_living_when_a_group_stands_again() {
    assert_eq!(Room::new(Vec::new(), (0.0, 0.0)).foes_most, FOES_MOST);
    assert_eq!((node(NodeKind::Mission, "glade").foes_most, FOES_MOST, NODE_FOES_MOST), (NODE_FOES_MOST, 12, 24));
    // A patrol keeps room besides for its territories' groups.
    let mut room = node(NodeKind::Patrol, "glade");
    assert_eq!((room.foes_most, crate::PATROL_FOES_MOST), (crate::PATROL_FOES_MOST, 32));
    clear(&mut room, 0);
    let group = room.garrison[0].members.len();
    let far = [-150.0, -150.0, room.floor.height_at(-150.0, -150.0)];
    let mut fillers = Vec::new();
    while room.living_foes() + group <= room.foes_most {
        fillers.push(room.stand_foe(foe_type(RUNNER).unwrap(), Minor, far, 0.0, None));
    }
    run(&mut room, STAND_AGAIN + 1);
    assert!(room.garrison[0].cleared_at.is_some(), "no room for it among the living");
    for id in fillers {
        room.foes.get_mut(&id).unwrap().fighter.action = Action::Dead { elapsed: 0 };
    }
    run(&mut room, 1);
    assert!(room.foes.len() > room.foes_most, "the fallen still lie there, past the limit");
    assert_eq!(room.garrison[0].cleared_at, None, "but only the living are counted");
}

#[test]
fn corvane_calls_crossbowmen_behind_him_then_collectors_to_his_sides_on_the_ground() {
    let mut room = node(NodeKind::Boss, "glade");
    let corvane = room.garrison[0].standing[0];
    // Fallen foes fill the room: they never hold back his calls.
    let far = [-150.0, -150.0, room.floor.height_at(-150.0, -150.0)];
    while room.foes.len() < NODE_FOES_MOST {
        let id = room.stand_foe(foe_type(RUNNER).unwrap(), Minor, far, 0.0, None);
        room.foes.get_mut(&id).unwrap().fighter.action = Action::Dead { elapsed: 0 };
    }
    let called = |room: &Room, from: FighterId| room.foes_seen().filter(|foe| foe.foe > from).collect::<Vec<FoeSeen>>();
    let last = *room.foes.keys().last().unwrap();
    room.foes.get_mut(&corvane).unwrap().fighter.health *= 0.6;
    run(&mut room, 240);
    let boss = room.foes[&corvane].fighter;
    let summons = called(&room, last);
    assert_eq!(
        summons.iter().map(|foe| (foe.foe_type, foe.rank)).collect::<Vec<_>>(),
        [(CROSSBOWMAN, 1), (CROSSBOWMAN, 1)]
    );
    for foe in &summons {
        let [x, y] = feet(foe);
        let ahead = (x - boss.body.x) * libm::sin(boss.aim) - (y - boss.body.y) * libm::cos(boss.aim);
        assert!(
            (ahead + 3.0).abs() < 0.6 && (apart([x, y], [boss.body.x, boss.body.y]) - 3.35).abs() < 0.6,
            "behind him"
        );
        assert_eq!(foe.fighter.body.z.to_bits(), room.floor.height_at(x, y).to_bits(), "on the ground");
    }
    let last = *room.foes.keys().last().unwrap();
    room.foes.get_mut(&corvane).unwrap().fighter.health = 0.3 * room.foes[&corvane].fighter.health_max;
    run(&mut room, 240);
    let seizure = called(&room, last);
    assert_eq!(
        seizure.iter().map(|foe| (foe.foe_type, foe.rank)).collect::<Vec<_>>(),
        [(COLLECTOR, 2), (COLLECTOR, 2)]
    );
    for foe in &seizure {
        assert!((apart(feet(foe), [boss.body.x, boss.body.y]) - 1.5).abs() < 0.6, "at his sides");
    }
}

#[test]
fn a_foe_asked_for_on_a_platform_stands_on_its_top() {
    let platform = Block { min_x: -10.0, min_y: -10.0, max_x: 10.0, max_y: 10.0, top: 1.6, bottom: 0.0 };
    let mut room = Room::new(vec![platform], (0.0, 0.0));
    let player = room.join().unwrap();
    room.players.get_mut(&player).unwrap().fighter.body.z = 1.6;
    let spawn = Some(SpawnAsk::Foe { foe_type: COLLECTOR, rank: 2, shield: 0 });
    room.input(player, Input { sequence: 1, spawn, ..Input::default() }).unwrap();
    run(&mut room, 60);
    let foe = room.foes_seen().next().unwrap();
    assert!((foe.fighter.body.z - 1.6).abs() < 1e-9, "on the platform's top, not inside it: {:?}", foe.fighter.body);
}

/// The living foes a foe called.
pub(super) fn called_by(room: &Room, caller: FighterId) -> Vec<FighterId> {
    let called = room.foes.iter().filter(|(_, found)| found.caller == Some(caller) && !found.fighter.dead());
    called.map(|(id, _)| *id).collect()
}

/// A Boss cut to a third of its health: it roars into each of its phases in turn, calling each one's foes.
pub(super) fn into_its_last_phase(room: &mut Room, boss: FighterId) {
    let found = room.foes.get_mut(&boss).unwrap();
    found.fighter.health = 0.3 * found.fighter.health_max;
    run(room, 600);
}

/// A player's ball of `damage` through a foe's chest from a step south of it, over a tick.
pub(super) fn shoot(room: &mut Room, player: PlayerId, foe: FighterId, damage: f64) {
    let body = room.foes[&foe].fighter.body;
    let from = [body.x, body.y + 1.0, body.z + combat::tuning::CHEST];
    let mut ball = combat::shots::loose(player, combat::Ranged::Pistolet, from, 0.0, 0.0, 1.0);
    ball.damage = damage;
    room.shots.push((ball, None));
    run(room, 1);
}

/// A player's ball through a foe's chest, too heavy for any guard; answers the tick it fell.
fn shoot_dead(room: &mut Room, player: PlayerId, foe: FighterId) -> u64 {
    shoot(room, player, foe, 1.0e6);
    assert!(room.foes[&foe].fighter.dead(), "shot dead");
    room.clock()
}

/// A Boss with `calls` foes called falls: they fall in the same tick, each told as slain, and lie their time with it.
fn falls_with_its_calls(room: &mut Room, player: PlayerId, boss: FighterId, calls: usize) {
    let called = called_by(room, boss);
    assert_eq!(called.len(), calls, "every call came");
    room.take_events();
    let fell = shoot_dead(room, player, boss);
    let slain: Vec<FighterId> = room
        .take_events()
        .iter()
        .filter(|event| event.kind == crate::EventKind::Killed && event.tick == fell)
        .map(|event| event.defender)
        .collect();
    for id in called.iter().chain([&boss]) {
        assert!(slain.contains(id), "{id} slain in the tick its Boss fell: {slain:?}");
        let fallen = room.foes[id].fighter;
        assert!(fallen.dead() && fallen.health == 0.0);
    }
    run(room, u64::from(combat::tuning::FOE_GONE));
    assert!(called.iter().chain([&boss]).all(|id| !room.foes.contains_key(id)), "gone once they have lain their time");
}

#[test]
fn a_boss_s_called_foes_fall_in_the_tick_it_falls_so_its_next_fight_s_calls_all_come() {
    for (number, calls) in [(12, 2), (HIGH_ASSESSOR, 4)] {
        let mut room = Room::new(Vec::new(), (0.0, 0.0));
        let player = room.join().unwrap();
        // Idle foes off at the far side fill the room but for the Boss and its calls.
        for index in 0..FOES_MOST - 1 - calls {
            let at = [index as f64 * 3.0 - 15.0, 25.0, 0.0];
            room.stand_foe(foe_type(RUNNER).unwrap(), Minor, at, 0.0, None);
        }
        let boss = foe_type(number).unwrap();
        let first = room.stand_foe(boss, Boss, [0.0, -20.0, 0.0], core::f64::consts::PI, None);
        into_its_last_phase(&mut room, first);
        falls_with_its_calls(&mut room, player, first, calls);
        let second = room.stand_foe(boss, Boss, [0.0, -20.0, 0.0], core::f64::consts::PI, None);
        into_its_last_phase(&mut room, second);
        assert_eq!(called_by(&room, second).len(), calls, "type {number}: its next fight's calls all come");
    }
}

#[test]
fn corvane_s_called_foes_fall_with_him_in_his_node_and_he_calls_them_all_anew_when_his_group_stands_again() {
    let mut room = node(NodeKind::Boss, "glade");
    let player = room.join().unwrap();
    let corvane = room.garrison[0].standing[0];
    into_its_last_phase(&mut room, corvane);
    falls_with_its_calls(&mut room, player, corvane, 4);
    assert_eq!(room.garrison[0].cleared_at, None, "his escort stands: his group is not cleared");
    clear(&mut room, 0);
    run(&mut room, STAND_AGAIN + 1);
    assert_eq!(room.garrison[0].standing[0], corvane, "a Boss's group waits longer than a lesser one");
    run(&mut room, GREAT_STAND_AGAIN - STAND_AGAIN);
    let again = room.garrison[0].standing[0];
    assert!(again != corvane && room.garrison[0].cleared_at.is_none(), "his group stood again");
    // It comes back by airship (`arrivals.rs`): he fights, and calls, once landed.
    assert!(room.arriving(again), "brought back by airship");
    while room.arriving(again) {
        room.tick();
    }
    into_its_last_phase(&mut room, again);
    assert_eq!(called_by(&room, again).len(), 4);
}

#[test]
fn a_node_s_mesh_keeps_its_layout_s_wall_a_body_s_radius_off_and_bakes_no_box_past_its_square() {
    let (floor, section) = (sloped(), section());
    let first = (section.spawns[0][0], section.spawns[0][1]);
    let ground = floor.height_at(0.0, 150.0);
    // A wall 20 m long across the baked square's middle, from below the ground to 10 m over it; a far box elsewhere.
    let wall =
        Block { min_x: -10.0, min_y: 150.0, max_x: 10.0, max_y: 151.0, top: ground + 10.0, bottom: ground - 10.0 };
    let far = Block { min_x: -150.0, min_y: -150.0, max_x: -140.0, max_y: -140.0, top: 900.0, bottom: 0.0 };
    let nav = baked(&floor, &[wall, far], first, Some(&section));
    let at = |x: f64, y: f64| [x, y, floor.height_at(x, y)];
    let route = nav.find_path(at(0.0, 145.0), at(0.0, 156.0)).expect("a way round the wall");
    let clear = route.windows(2).all(|pair| {
        (0..=20).all(|step| {
            let t = f64::from(step) / 20.0;
            let (x, y) = (pair[0][0] + (pair[1][0] - pair[0][0]) * t, pair[0][1] + (pair[1][1] - pair[0][1]) * t);
            let (dx, dy) =
                ((wall.min_x - x).max(x - wall.max_x).max(0.0), (wall.min_y - y).max(y - wall.max_y).max(0.0));
            dx * dx + dy * dy >= (navmesh::AGENT.radius - 0.01) * (navmesh::AGENT.radius - 0.01)
        })
    });
    assert!(route.len() > 2 && clear, "round the wall's end: {route:?}");
    assert_eq!(nav, baked(&floor, &[wall], first, Some(&section)), "a box off the square bakes nothing");
}

#[test]
fn a_patrol_zone_s_foes_leave_a_player_be_in_its_landing_until_they_strike_from_it() {
    // A sword's swing: a player strikes only with a weapon in hand.
    let swing = |room: &Room, sequence: u32| {
        let combat = combat::CombatInput { attack: Some(combat::Stroke::Down), ..combat::CombatInput::default() };
        let intent = combat::Intent { controls: movement::Controls::default(), combat };
        Input { sequence, intent, seen: room.clock(), arms: 2, ..Input::default() }
    };
    let mut room = node(NodeKind::Patrol, "downs");
    let player = room.join().unwrap();
    crate::power::hold(&mut room, player, gear::Kind::Sword);
    stand_player(&mut room, player, [0.0, 180.0]);
    run(&mut room, 1);
    assert!(room.left_be(player), "where they land");
    let input = swing(&room, 1);
    room.input(player, input).unwrap();
    run(&mut room, 2);
    assert!(!room.left_be(player), "struck from the landing");
    stand_player(&mut room, player, [0.0, 120.0]);
    run(&mut room, 1);
    assert!(!room.left_be(player), "out of the landing");
    stand_player(&mut room, player, [0.0, 175.0]);
    run(&mut room, 1);
    assert!(room.left_be(player), "back in the landing, the landing's leave again");
    // The landing reaches 15 m round each spawn, the second's too.
    stand_player(&mut room, player, [15.0 + 14.9, 185.0]);
    run(&mut room, 1);
    assert!(room.left_be(player), "14.9 m from the second spawn");
    stand_player(&mut room, player, [15.0 + 15.1, 185.0]);
    run(&mut room, 1);
    assert!(!room.left_be(player), "15.1 m from it, past the landing");
    stand_player(&mut room, player, [0.0, 175.0]);
    run(&mut room, 1);
    // A fight brought into the landing goes on: the landing is somewhere to arrive, not to hide.
    let (_, _, place, facing) = room.garrison[0].members[0];
    stand_player(&mut room, player, [place[0] + libm::sin(facing) * 6.0, place[1] - libm::cos(facing) * 6.0]);
    for _ in 0..600 {
        if room.foes.values().any(|foe| foe.brain.target() == Some(player)) {
            break;
        }
        run(&mut room, 1);
    }
    stand_player(&mut room, player, [0.0, 175.0]);
    run(&mut room, 1);
    assert!(!room.left_be(player), "fought, then come back into the landing");
    // Struck from the landing and stood again there, as a fallen player is: the landing's leave is theirs again.
    let mut again = node(NodeKind::Patrol, "downs");
    let fallen = again.join().unwrap();
    crate::power::hold(&mut again, fallen, gear::Kind::Sword);
    stand_player(&mut again, fallen, [0.0, 180.0]);
    let input = swing(&again, 1);
    again.input(fallen, input).unwrap();
    run(&mut again, 2);
    assert!(!again.left_be(fallen), "struck from the landing");
    again.players.get_mut(&fallen).unwrap().graced = again.clock() + crate::players::GRACE;
    run(&mut again, crate::players::GRACE + 1);
    assert!(again.left_be(fallen), "stood again at the landing, left be once their grace ends");
    // A spell cast from the landing is a strike from it, as a blow is.
    let mut caster_room = node(NodeKind::Patrol, "downs");
    let caster = caster_room.join().unwrap();
    stand_player(&mut caster_room, caster, [0.0, 180.0]);
    caster_room.players.get_mut(&caster).unwrap().character.arts.earned = None;
    crate::arts::arts_tests::wearing(&mut caster_room, caster, 1, &[]);
    run(&mut caster_room, 1);
    assert!(caster_room.left_be(caster), "where they land, their Art worn");
    crate::arts::arts_tests::cast(&mut caster_room, caster, 2, None, 1);
    assert!(caster_room.player(caster).unwrap().casting.tenets[0] < 0.01, "the Tenet cast");
    assert!(!caster_room.left_be(caster), "cast from the landing");
    let mut mission = node(NodeKind::Mission, "keep");
    let player = mission.join().unwrap();
    stand_player(&mut mission, player, [0.0, 180.0]);
    run(&mut mission, 1);
    assert!(!mission.left_be(player), "a mission has no landing");
}

#[test]
fn only_a_living_thinking_foe_that_fights_a_landed_player_takes_the_landing_s_leave() {
    let mut room = node(NodeKind::Patrol, "downs");
    let player = room.join().unwrap();
    stand_player(&mut room, player, [0.0, 180.0]);
    run(&mut room, 1);
    let hunter = crate::arts::arts_tests::stand_foe(&mut room, 0.0, 120.0, 100.0);
    let at = [0.0, 180.0, 0.0];
    let hunt = |room: &mut Room| {
        let clock = room.clock();
        room.foes.get_mut(&hunter).unwrap().brain.hunt(player, at, clock);
    };
    // An event's growth or tithe-taker stands inert: it never thinks, so it fights no one.
    hunt(&mut room);
    room.inert.insert(hunter);
    assert!(room.left_be(player), "held by an inert foe");
    room.inert.remove(&hunter);
    assert!(!room.left_be(player), "fought by a foe that thinks, a fight brought in");
    // A fallen foe lies a while with its target kept: it fights no more.
    room.foes.get_mut(&hunter).unwrap().fighter.action = Action::Dead { elapsed: 0 };
    assert!(room.left_be(player), "held by a fallen foe");
}

#[test]
fn in_the_landing_only_a_foe_already_fighting_a_player_fights_them_and_no_other_joins() {
    let mut room = node(NodeKind::Patrol, "downs");
    let player = room.join().unwrap();
    stand_player(&mut room, player, [0.0, 180.0]);
    run(&mut room, 1);
    // One foe brought its fight into the landing; another, 8 m off and facing the player, has none.
    let brought = crate::arts::arts_tests::stand_foe(&mut room, 0.0, 174.0, 100.0);
    let clock = room.clock();
    room.foes.get_mut(&brought).unwrap().brain.hunt(player, [0.0, 180.0, 0.0], clock);
    let other = crate::arts::arts_tests::stand_foe(&mut room, 3.0, 188.0, 100.0);
    for _ in 0..180 {
        run(&mut room, 1);
        assert_ne!(room.foes[&other].brain.fights(), Some(player), "no other foe joins a fight brought in");
    }
    assert_eq!(room.foes[&brought].brain.fights(), Some(player), "the fight brought in goes on");
}

#[test]
fn an_officer_standing_in_the_landing_is_left_be_and_starts_no_fight_from_it() {
    let mut room = node(NodeKind::Patrol, "downs");
    let player = room.join().unwrap();
    let character = &mut room.players.get_mut(&player).unwrap().character;
    let mut officer = gear::crew::Officer::new(0, gear::crew::Post::FirstMate, gear::Rarity::Magic, 6);
    (officer.given, officer.family) = (3, 7);
    let id = character.sign_on(officer).expect("room in the crew");
    character.crew.officers.get_mut(&id).unwrap().duty = gear::crew::Duty::Ashore;
    stand_player(&mut room, player, [0.0, 180.0]);
    run(&mut room, 30);
    let ashore = room.foes.keys().copied().find(|foe| room.companion(*foe).is_some()).expect("the officer ashore");
    // A foe of the Tithe's 9 m off, facing the landing, sees the officer standing in it.
    let foe = crate::arts::arts_tests::stand_foe(&mut room, 0.0, 165.0, 100.0);
    let mut faced = room.foes[&foe].fighter;
    (faced.aim, faced.body.facing) = (core::f64::consts::PI, core::f64::consts::PI);
    room.foes.get_mut(&foe).unwrap().fighter = faced;
    for _ in 0..600 {
        run(&mut room, 1);
        stand_player(&mut room, player, [0.0, 180.0]);
        assert_ne!(room.foes[&foe].brain.fights(), Some(ashore), "the officer in the landing is left be");
        assert_ne!(room.foes[&ashore].brain.fights(), Some(foe), "and starts no fight from it");
    }
}

#[test]
fn a_quests_group_arriving_leaves_the_last_stand_its_leader_and_its_break() {
    let mut room = crate::quests::quests_tests::node_room("node-test", &[("glade", [0.0, 0.0], 48.0)]);
    let leader = room.next_id();
    room.encounter = Some(Encounter {
        stage: super::groups::Stage::LastStand,
        last_stand: [0.0, 30.0, 0.0],
        leader: Some(leader),
        broken: true,
        waves: None,
        called: 0,
        levels: None,
    });
    let place = gear::quests::Place { name: "glade".to_owned(), at: [0.0, 0.0], radius: 48.0 };
    let ground = baked_ground(&mut room, &place, 48.0);
    let stood = room.stand_arriving(ground, [0.0, 0.0], 48.0, &[(14, ::foes::Rank::Minor)], 2.0, 1);
    assert!(stood.is_some_and(|ids| ids.len() == 1), "the group stands");
    let encounter = room.encounter.as_ref().expect("an encounter");
    assert_eq!((encounter.leader, encounter.broken), (Some(leader), true), "the last stand is as it was");
}
