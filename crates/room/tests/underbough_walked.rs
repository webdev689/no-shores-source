//! Underbough as continent 1's layouts settle it and the bake cuts its node, walked by the movement rules over its
//! settled ground and boxes: from each arrival along its townsfolk's ways to the Mage's, the vault's and the mail's
//! counters, the ones its file serves, and up Gate Lane to the Breach's gate, which its file seats; down Pathway Lane
//! into the shut gate, which no body walks past, and past which lies outside its section; and every built thing
//! standing on the ground as it settled, none floating, none sunk.

use movement::{Block, Blocks, Body, Controls, Mode, TICK_SECONDS, step_body};
use room::{Floor, standing_on};
use std::collections::VecDeque;
use std::path::Path;
use std::sync::OnceLock;

/// How near a way point a body counts as there, metres.
const THERE_M: f64 = 1.2;
/// The Pathway Gate's line east of the oak, and Pathway Lane's middle there south of it (`city::explore_hub::gate`).
const GATE_X: f64 = 150.0;
const GATE_Y: f64 = 12.0;

struct Town {
    layout: layout::Layout,
    node: bake::NodeFile,
    floor: Floor,
    blocks: Blocks,
}

impl Town {
    fn hub(&self) -> &layout::explore_hub::Hub {
        self.layout.hub.as_ref().expect("Underbough is a town")
    }

    /// The oak, the town's middle.
    fn oak(&self) -> [f64; 2] {
        let [west, north, east, south] = self.hub().bounds;
        [(west + east) / 2.0, (north + south) / 2.0]
    }
}

fn town() -> &'static Town {
    static TOWN: OnceLock<Town> = OnceLock::new();
    TOWN.get_or_init(|| {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let read =
            |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository");
        let world = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
        let continent = world.continents.into_iter().find(|each| each.id == "continent-1").expect("continent 1");
        let edits = land::edits::parse(&read("content/world/land/continent-1.json")).expect("the edits parse");
        let builders = bake::builders(&root).expect("the builders read");
        // The layouts settled for their solids and ways, and the bake's file for its window, boxes and counters.
        let (layouts, nodes) = std::thread::scope(|scope| {
            let settled = scope.spawn(|| {
                let mut landmass = land::landmass::generate(&continent, edits.clone()).expect("continent 1 generates");
                city::settle(&mut landmass).expect("its city settles");
                layout::settle::settle(&mut landmass, &builders.book, &builders.briefs)
            });
            let nodes = bake::nodes_of(&continent, edits.clone(), &builders).expect("continent 1 bakes");
            (settled.join().expect("the layouts settle"), nodes)
        });
        let layout = layouts.into_iter().find(|each| each.id == "underbough").expect("Underbough is laid");
        let node = nodes.into_iter().find(|each| each.id == "underbough").expect("Underbough is baked");
        let blocks = Blocks::new(node.boxes.iter().map(Block::from_floats).collect());
        Town { layout, floor: Floor::land(node.ground.clone()), node, blocks }
    })
}

/// The way points from the one nearest `from` to the one named `to`, along the ways' links.
fn route(ways: &city::life::Ways, from: [f64; 2], to: &str) -> Vec<[f64; 2]> {
    let apart = |at: [f64; 2]| libm::hypot(at[0] - from[0], at[1] - from[1]);
    let start =
        (0..ways.points.len()).min_by(|&one, &two| apart(ways.points[one].at).total_cmp(&apart(ways.points[two].at)));
    let start = start.expect("the town has ways");
    let mut came: Vec<Option<usize>> = vec![None; ways.points.len()];
    came[start] = Some(start);
    let mut queue = VecDeque::from([start]);
    while let Some(here) = queue.pop_front() {
        for &[one, two] in &ways.links {
            let (one, two) = (one as usize, two as usize);
            let next = if one == here {
                two
            } else if two == here {
                one
            } else {
                continue;
            };
            if came[next].is_none() {
                came[next] = Some(here);
                queue.push_back(next);
            }
        }
    }
    let end = ways.points.iter().position(|point| point.name == to).unwrap_or_else(|| panic!("a way point is {to}"));
    let mut path = vec![ways.points[end].at];
    let mut at = end;
    while at != start {
        at = came[at].unwrap_or_else(|| panic!("{to} is reached from the arrivals' ways"));
        path.push(ways.points[at].at);
    }
    path.reverse();
    path
}

/// A body walked from `from` through each waypoint in turn; where it ends and how many waypoints it passed, stopping
/// where it would climb, hang or mantle rather than walk.
fn walked(town: &Town, from: [f64; 2], waypoints: &[[f64; 2]], seconds: f64) -> (Body, usize) {
    let mut body = standing_on(&town.floor, &town.blocks, from[0], from[1]);
    let mut next = 0;
    for _ in 0..(seconds / TICK_SECONDS) as usize {
        let Some(target) = waypoints.get(next) else { break };
        let (east, south) = (target[0] - body.x, target[1] - body.y);
        if libm::hypot(east, south) < THERE_M {
            next += 1;
            continue;
        }
        let controls = Controls { forward: 1.0, yaw: libm::atan2(east, -south), ..Controls::default() };
        body = step_body(&body, &controls, &town.blocks, &town.floor, TICK_SECONDS);
        if !matches!(body.mode, Mode::Ground | Mode::Air) {
            break;
        }
    }
    (body, next)
}

#[test]
fn its_file_serves_the_mage_the_vault_and_the_mail_at_their_keepers_counters() {
    let town = town();
    let kinds: Vec<_> = town.node.counters.iter().map(|counter| counter.kind).collect();
    use city::stations::StationKind;
    assert_eq!(kinds, [StationKind::Mage, StationKind::Vault, StationKind::Mail], "its keepers' counters, no other");
    for counter in &town.node.counters {
        let station = town.hub().stations.iter().find(|station| station.kind == counter.kind).expect("its keeper");
        assert_eq!(counter.at, station.counter);
        assert!(
            reach::inside(&town.node.ring, counter.at[0], counter.at[1]),
            "{:?}'s counter in its section",
            counter.kind
        );
    }
}

#[test]
fn from_each_arrival_a_body_walks_the_ways_to_each_keepers_counter() {
    let town = town();
    let hub = town.hub();
    for &spawn in &town.node.spawns {
        for counter in &town.node.counters {
            let name =
                format!("counter:{}", serde_json::to_value(counter.kind).expect("a kind").as_str().expect("named"));
            // Along the ways to the way point its customers come from, then up to the counter itself.
            let mut path = route(&hub.ways, spawn, &name);
            let ways = path.len();
            path.push(counter.at);
            let (body, passed) = walked(town, spawn, &path, 240.0);
            assert!(passed >= ways, "from {spawn:?} to {name}: stops at {:.1},{:.1}", body.x, body.y);
            let apart = libm::hypot(body.x - counter.at[0], body.y - counter.at[1]);
            assert!(apart <= room::asks::COUNTER_REACH, "{name} is {apart:.1} m off, out of reach");
            assert!((body.z - hub.level).abs() < 0.1, "at {name}, on the town's level: {:.2}", body.z);
        }
    }
}

#[test]
fn a_body_walking_east_down_pathway_lane_is_stopped_at_the_shut_gate_and_never_gets_past_it() {
    let town = town();
    let oak = town.oak();
    let gate = oak[0] + GATE_X;
    // Down the lane's middle, through either leaf, along the palisade either side, and on the banks' feet past it.
    for across in [-14.0, -12.0, -8.0, -4.0, -1.2, 0.0, 1.2, 4.0, 8.0, 12.0, 14.0] {
        let from = [gate - 25.0, oak[1] + GATE_Y + across];
        let mut body = standing_on(&town.floor, &town.blocks, from[0], from[1]);
        let mut stopped = f64::NEG_INFINITY;
        for tick in 0..(60.0 / TICK_SECONDS) as u32 {
            // Pressed on east, and again and again jumping and climbing: never through, over or round the gate.
            let controls = Controls {
                forward: 1.0,
                yaw: std::f64::consts::FRAC_PI_2,
                jump: tick % 90 == 0,
                ..Controls::default()
            };
            body = step_body(&body, &controls, &town.blocks, &town.floor, TICK_SECONDS);
            assert!(
                body.x < gate,
                "a body {across} m off the lane's middle gets past the gate, to {:.2} {:?}",
                body.x,
                body.mode
            );
            stopped = stopped.max(body.x);
        }
        assert!(stopped > gate - 3.0, "a body {across} m off the lane's middle is stopped short, at {stopped:.2}");
    }
}

#[test]
fn past_the_shut_gate_and_its_palisade_is_outside_underboughs_section_so_a_body_climbing_over_is_warned_back() {
    let town = town();
    let (oak, ring) = (town.oak(), &town.node.ring);
    let gate = oak[0] + GATE_X;
    // Every wall on the land is climbed, so the section's edge, not the stakes, keeps the path beyond shut.
    for across in [-30.0, -18.0, 0.0, 18.0, 30.0] {
        let y = oak[1] + GATE_Y + across;
        assert!(reach::inside(ring, gate - 0.5, y), "{across} m along the palisade, its town side is in the section");
        assert!(!reach::inside(ring, gate + 0.5, y), "{across} m along the palisade, its far side is not");
    }
    for east in [10.0, 40.0, 85.0, 160.0] {
        let at = [gate + east, oak[1] + GATE_Y + east / 10.0];
        assert!(!reach::inside(ring, at[0], at[1]), "the path {east} m past the gate is outside the section");
    }
}

#[test]
fn the_breachs_gate_is_baked_where_its_module_stands_and_a_body_walks_to_it_from_each_arrival() {
    let town = town();
    let number = city::modules::number_of("breach-gate").expect("the gate's module");
    let module = &city::modules::all()[number as usize];
    let gate = city::solids::Shape::Module { module: number, group: 0 };
    let stood = town.layout.seating.solids.iter().find(|solid| solid.shape == gate).expect("the Breach's gate stands");
    assert_eq!(town.node.breach, Some((stood.at, 0)), "the bake seats the gate where it stands, unturned");
    let arrival = module.sockets.iter().find(|socket| socket.name == "arrival").expect("its arrival").at;
    let arrival = [stood.at[0] + arrival[0], stood.at[1] + arrival[1]];
    for &spawn in &town.node.spawns {
        let mut path = route(&town.hub().ways, spawn, "view:sunken-gate");
        let ways = path.len();
        path.push(arrival);
        let (body, passed) = walked(town, spawn, &path, 240.0);
        assert!(passed > ways, "from {spawn:?} to the gate's arrival: stops at {:.1},{:.1}", body.x, body.y);
        assert!((body.z - town.hub().level).abs() < 0.1, "at the gate, on the town's level: {:.2}", body.z);
    }
}

/// Where a solid meets the ground: a module's levelled pads' corners, turned with it, else its footprint's.
fn feet(solid: &city::solids::Solid) -> Vec<[f64; 2]> {
    let pads = match solid.shape {
        city::solids::Shape::Module { module, .. } => &city::modules::all()[module as usize].pads[..],
        _ => &[],
    };
    let (sine, cosine) = (libm::sin(solid.turn), libm::cos(solid.turn));
    let turned = |[x, y]: [f64; 2]| [solid.at[0] + x * cosine - y * sine, solid.at[1] + x * sine + y * cosine];
    let corners = |[west, north, east, south]: [f64; 4]| [[west, north], [east, north], [east, south], [west, south]];
    if pads.is_empty() {
        let [west, north, east, south, ..] = solid.bounds();
        return corners([west, north, east, south]).to_vec();
    }
    pads.iter().flat_map(|&[west, north, east, south, _]| corners([west, north, east, south]).map(turned)).collect()
}

#[test]
fn every_built_thing_stands_on_the_ground_as_it_settled_none_floating_none_sunk() {
    let town = town();
    let (ground, level) = (&town.node.ground, town.hub().level);
    for solid in &town.layout.seating.solids {
        for [x, y] in std::iter::once([solid.at[0], solid.at[1]]).chain(feet(solid)) {
            let off = ground.height_at(x, y) - level;
            assert!(
                off.abs() < 1e-3,
                "a {:?} {:?} stands {off:.3} m off the ground at {x:.1},{y:.1}",
                solid.material,
                solid.shape
            );
        }
    }
}
