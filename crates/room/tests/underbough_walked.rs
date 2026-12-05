//! Underbough as continent 1's layouts settle it and the bake cuts its node, walked by the movement rules over its
//! settled ground and boxes: from each arrival along its townsfolk's ways to the Mage's, the vault's and the mail's
//! counters, the ones its file serves, and up Gate Lane to the Breach's gate, which its file seats; down Pathway Lane
//! through the open gate and down the ride to its end, all in its section, past the dell's bank through level forest,
//! and past the end outside it; every built thing standing on the ground as it settled, none floating, none sunk; no
//! crown of its woods reaching over anything it stands; and each mission's guards and watch past the Pathway Gate's
//! arch, on the ride in its section, on its ground.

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
/// Where the Breach's gate stands, east and south of the oak (`city::explore_hub::underbough::BREACH_AT`).
const BREACH_AT: [f64; 2] = [150.0, -150.0];
/// How far inside the Pathway Gate's arch one out of a mission's run stands (the room's `entrances::BEFORE_DOOR_M`).
const BEFORE_DOOR_M: f64 = 1.5;
/// How far east of the oak the section's arm holds the ride, and how far either side of its middle; and, nearer, how
/// far it holds only the ride, and how far either side (`city::explore_hub::underbough::RIDE_SECTION_M`,
/// `RIDE_NARROW_M`).
const RIDE_SECTION_M: [f64; 2] = [2150.0, 40.0];
const RIDE_NARROW_M: [f64; 2] = [400.0, 10.0];
/// How far past the gate's line its towers reach toward the ride: half their depth along the lane (`city::gate`).
const CLEAR_OF_ARCH_M: f64 = 3.5;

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
fn a_body_runs_east_down_pathway_lane_through_the_open_gate_and_down_the_ride_to_its_end_never_leaving_the_section() {
    let town = town();
    let (oak, ring) = (town.oak(), &town.node.ring);
    let (gate, lane) = (oak[0] + GATE_X, oak[1] + GATE_Y);
    let end = oak[0] + RIDE_SECTION_M[0];
    // Down the lane's middle and either side of it, under the arch between the open doors, and on to the ride's end.
    for across in [-2.0, 0.0, 2.0] {
        let from = [gate - 25.0, lane + across];
        let mut body = standing_on(&town.floor, &town.blocks, from[0], from[1]);
        let controls = Controls { forward: 1.0, yaw: std::f64::consts::FRAC_PI_2, run: true, ..Controls::default() };
        for _ in 0..(320.0 / TICK_SECONDS) as u32 {
            body = step_body(&body, &controls, &town.blocks, &town.floor, TICK_SECONDS);
            assert!(
                matches!(body.mode, Mode::Ground | Mode::Air),
                "a body {across} m off the lane's middle is stopped, {:.1} m past the gate {:?}",
                body.x - gate,
                body.mode
            );
            assert!(reach::inside(ring, body.x, body.y), "a body on the ride leaves the section at {:.1}", body.x);
            if body.x > end - 20.0 {
                break;
            }
        }
        assert!(body.x > end - 20.0, "a body {across} m off the lane's middle runs only to {:.1}", body.x - oak[0]);
    }
}

#[test]
fn its_file_seats_the_pathway_gate_in_its_arch_facing_in_where_one_out_of_a_missions_run_stands_on_open_ground() {
    let town = town();
    let oak = town.oak();
    let [x, y, inward] = town.node.pathway.expect("its Pathway Gate is in its file");
    assert!((x - oak[0] - GATE_X).abs() < 1e-9 && (y - oak[1] - GATE_Y).abs() < 1e-9, "at the arch's middle");
    assert!((inward + std::f64::consts::FRAC_PI_2).abs() < 1e-9, "the way into the town due west");
    // Stood under the arch on the town's side (`Room::join_at`), and free to walk on into the town.
    let before = BEFORE_DOOR_M;
    let (body, passed) = walked(town, [x - before, y], &[[x - 20.0, y]], 10.0);
    assert!(reach::inside(&town.node.ring, x - before, y), "under the arch, in the section");
    assert_eq!(passed, 1, "walked on into the town from under the arch, stopped at {:.1}", body.x - x);
}

#[test]
fn the_ride_lies_in_underboughs_section_to_its_end_and_past_its_end_or_off_its_sides_is_outside() {
    let town = town();
    let (oak, ring) = (town.oak(), &town.node.ring);
    let lane = oak[1] + GATE_Y;
    let [reach_m, half] = RIDE_SECTION_M;
    for east in [GATE_X + 5.0, 500.0, 1200.0, reach_m - 10.0] {
        assert!(reach::inside(ring, oak[0] + east, lane), "the ride {east} m east of the oak is in the section");
    }
    // The forest either side of the ride's arm, narrow where the dell's banks fall away beside it, and the ride past
    // its end are outside it.
    let [narrow_to, narrow] = RIDE_NARROW_M;
    for (east, wide) in [(GATE_X + 20.0, narrow), (narrow_to - 10.0, narrow), (500.0, half), (1200.0, half)] {
        for across in [-(wide + 5.0), wide + 5.0] {
            assert!(!reach::inside(ring, oak[0] + east, lane + across), "{east} m east, {across} m off: outside");
        }
    }
    assert!(!reach::inside(ring, oak[0] + reach_m + 10.0, lane), "past the ride's end is outside the section");
}

#[test]
fn from_the_ride_no_body_on_foot_gets_up_the_dells_banks_before_straying_outside_the_section_kills_it() {
    let town = town();
    let (oak, level) = (town.oak(), town.hub().level);
    let section =
        reach::Section { ring: town.node.ring.clone(), spawns: Vec::new(), falls_kill: true, fall_zones: Vec::new() };
    let at = |[x, y]: [f64; 2]| [oak[0] + x, oak[1] + y];
    // Off the ride at a run where its flanks lie low, then up them, straight or squarely, to the dell's banks by the
    // gate and on in, or to the banks round the Breach's hollow and down into it: back inside with its feet over the
    // town's level, it got up them. A rider galloping on its boost does, before its warning runs out.
    let mut aims: Vec<([f64; 2], [f64; 2])> =
        vec![([200.0, -100.0], [175.0, -150.0]), ([215.0, -120.0], [175.0, -150.0])];
    for across in [-70.0, -55.0, -45.0, -40.0, 40.0, 45.0, 55.0, 70.0] {
        aims.push(([GATE_X + 10.0, GATE_Y + across], [100.0, GATE_Y + across]));
    }
    for leaves in (0..14).map(|step| 170.0 + 20.0 * f64::from(step)) {
        for out in [-40.0, -30.0, -20.0, -12.0, 12.0, 20.0, 30.0, 40.0] {
            for &(aim, on) in &aims {
                let off = [leaves, GATE_Y + out];
                for path in [vec![off, aim, on], vec![off, [leaves, aim[1]], aim, on]] {
                    let mut body = standing_on(&town.floor, &town.blocks, oak[0] + leaves, oak[1] + GATE_Y);
                    let (mut standing, mut stood, mut next) = (reach::Standing::Inside, body.z, 0);
                    for _ in 0..(90.0 / TICK_SECONDS) as u32 {
                        let Some(&target) = path.get(next) else { break };
                        let [east, south] = [at(target)[0] - body.x, at(target)[1] - body.y];
                        if libm::hypot(east, south) < THERE_M {
                            next += 1;
                            continue;
                        }
                        let controls =
                            Controls { forward: 1.0, yaw: libm::atan2(east, -south), run: true, ..Controls::default() };
                        body = step_body(&body, &controls, &town.blocks, &town.floor, TICK_SECONDS);
                        let place = reach::Place { x: body.x, y: body.y, z: body.z, aloft: body.mode == Mode::Air };
                        (standing, stood) = (standing.tick(&section, place, stood), reach::stood(stood, place));
                        if matches!(standing, reach::Standing::Dead { .. }) {
                            break;
                        }
                        let (x, y, up) = (body.x - oak[0], body.y - oak[1], body.z - level);
                        let got_up = standing == reach::Standing::Inside && up >= 1.5;
                        assert!(
                            !got_up,
                            "off the ride {leaves} m east, a body runs {up:.1} m up into the section at {x:.1},{y:.1}"
                        );
                    }
                }
            }
        }
    }
}

#[test]
fn past_the_dells_bank_the_ride_runs_through_level_forest_with_no_bank_beside_it() {
    let town = town();
    let (oak, ground) = (town.oak(), &town.node.ground);
    let lane = oak[1] + GATE_Y;
    // It leaves through a short cut in the dell's bank; from 200 m past the gate the land either side lies as the ride.
    for east in [GATE_X + 200.0, 800.0, 1400.0, RIDE_SECTION_M[0] - 10.0] {
        let x = oak[0] + east;
        let middle = ground.height_at(x, lane);
        for across in [-35.0, -20.0, 20.0, 35.0] {
            let off = ground.height_at(x, lane + across) - middle;
            assert!(off.abs() < 1.0, "{east} m east of the oak, {across} m off the ride stands {off:.2} m over it");
        }
    }
    let woods = town.layout.plantings.iter().filter(|planting| planting.scale.is_some());
    let lining = woods.flat_map(|planting| &planting.points).filter(|point| point[0] > oak[0] + GATE_X + 200.0).count();
    assert!(lining > 100, "great trees line the ride past the bank: {lining}");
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

/// How far past the wall's floor's end, off the lane's middle, the Pathway Gate's wall runs on into either bank, metres
/// (`city::explore_hub::gate`): there its stones stand in the bank's first rise.
const WALL_FLOOR_ENDS_M: f64 = 30.2;

#[test]
fn the_ground_under_every_built_thing_lies_at_the_towns_level_as_it_settled_no_dip_under_it_and_no_rise() {
    let town = town();
    let (ground, level, oak) = (&town.node.ground, town.hub().level, town.oak());
    // The Pathway Gate's wall past its floor's ends, where its stones, sunk half a metre, stand in the bank's first
    // rise.
    let into_the_bank =
        |[x, y]: [f64; 2]| (x - oak[0] - GATE_X).abs() < 1.5 && (y - oak[1] - GATE_Y).abs() > WALL_FLOOR_ENDS_M;
    for solid in &town.layout.seating.solids {
        for point in std::iter::once([solid.at[0], solid.at[1]]).chain(feet(solid)) {
            let off = ground.height_at(point[0], point[1]) - level;
            let fits = if into_the_bank(point) { off > -0.25 } else { off.abs() < 1e-3 };
            let [x, y] = point;
            assert!(fits, "a {:?} {:?} stands {off:.3} m off the ground at {x:.1},{y:.1}", solid.material, solid.shape);
        }
    }
}

#[test]
fn the_pathway_gates_wall_runs_into_either_bank_so_no_body_walks_round_its_ends() {
    let town = town();
    let middle = town.oak();
    let at = |x: f64, y: f64| [middle[0] + x, middle[1] + y];
    // Out past the wall's floor's end, and out past the wall's own end (`WALL_ENDS_M`, 40 m), up the bank.
    for (side, off) in [-1.0, 1.0].into_iter().flat_map(|side| [(side, 33.0), (side, 45.0)]) {
        // From the lane inside the gate, out along the wall and back to the ride beyond it.
        let out = side * off;
        let path = [at(GATE_X - 3.0, GATE_Y + out), at(GATE_X + 7.0, GATE_Y + out), at(GATE_X + 25.0, GATE_Y)];
        let (body, _) = walked(town, at(GATE_X - 10.0, GATE_Y + side * 12.0), &path, 120.0);
        let east = body.x - middle[0];
        assert!(east < GATE_X, "round the wall's {side} end {off} m out, a body reaches {east:.1} m east of the oak");
    }
}

#[test]
fn the_sunken_gates_hollow_closes_round_it_its_banks_rising_by_its_sides_and_its_cliff_set_into_the_bank() {
    let town = town();
    let (oak, level, ground) = (town.oak(), town.hub().level, &town.node.ground);
    let number = city::modules::number_of("breach-gate").expect("the gate's module");
    let [wide, deep, _] = city::modules::all()[number as usize].size;
    let up = |x: f64, y: f64| ground.height_at(oak[0] + BREACH_AT[0] + x, oak[1] + BREACH_AT[1] + y) - level;
    // Its yard's floors run a few metres past its sides; the banks rise a metre within 13 m of them, all down its
    // depth.
    for share in [-0.4, -0.2, 0.0, 0.2, 0.4] {
        for side in [-1.0, 1.0] {
            let risen = (0..=130)
                .map(|tenth| f64::from(tenth) / 10.0)
                .find(|&past| up(side * (wide / 2.0 + past), share * deep) > 1.0);
            assert!(
                risen.is_some(),
                "{side} of it, {share} of the way down, the bank does not rise within 13 m of its side"
            );
        }
    }
    // Behind it, its cliff stands into the bank, the ground there over 10 m up.
    for share in [-0.4, 0.0, 0.4] {
        let behind = up(share * wide, -deep / 2.0 - 2.0);
        assert!(behind > 10.0, "behind its cliff, {share} of the way across, the ground stands only {behind:.1} m up");
    }
}

#[test]
fn the_towns_own_trees_keep_their_crowns_clear_by_as_far_as_the_woods_give_its_commonest_tree() {
    let &(kind, _, reach) = layout::plantings::woods_of(Some("temperate-coast")).first().expect("its woods");
    assert!(
        city::explore_hub::TOWN_CROWN_M >= reach,
        "a town tree's crown is kept {} m clear at its size, an {kind}'s reaches {reach} m",
        city::explore_hub::TOWN_CROWN_M
    );
}

#[test]
fn no_crown_of_its_woods_reaches_over_anything_the_town_stands_its_roofs_and_eaves_included() {
    let town = town();
    let (level, kinds) = (town.hub().level, layout::plantings::woods_of(Some("temperate-coast")));
    use city::solids::Material;
    // Everything the town stands up off its floor, at its full reach: a roof's eaves and a jetty past the walls.
    let standing: Vec<[f64; 6]> = town
        .layout
        .seating
        .solids
        .iter()
        .filter(|solid| !matches!(solid.material, Material::Paving | Material::Path | Material::Lawn | Material::Earth))
        .map(city::solids::Solid::bounds)
        .filter(|bounds| bounds[5] > level + 0.5)
        .collect();
    let mut into = Vec::new();
    for planting in &town.layout.plantings {
        let &(_, _, reach) =
            kinds.iter().find(|(kind, ..)| *kind == planting.kind).expect("a kind of its climate's woods");
        let reach = reach * planting.scale.unwrap_or(1.0);
        for &at in &planting.points {
            let met = standing.iter().find(|&&[west, north, east, south, ..]| {
                let across = (west - at[0]).max(at[0] - east).max(0.0);
                libm::hypot(across, (north - at[1]).max(at[1] - south).max(0.0)) < reach
            });
            if let Some(bounds) = met {
                into.push(format!("{} at {at:.1?}, {reach:.1} m, over {bounds:.1?}", planting.kind));
            }
        }
    }
    assert!(
        into.is_empty(),
        "{} crowns reach over what the town stands: {:#?}",
        into.len(),
        &into[..into.len().min(12)]
    );
}

/// Underbough's room from its file, as the node's door opens it (`room-wasm` `open_node`), but for its one arrival:
/// 15 m inside the Pathway Gate's arch, so one joining comes up to the gate at once.
fn room_at_the_gate(town: &Town) -> room::Room {
    let [x, y, _] = town.node.pathway.expect("its Pathway Gate is in its file");
    let blocks = town.node.boxes.iter().map(Block::from_floats).collect();
    let section = room::Section {
        ring: town.node.ring.clone(),
        spawns: vec![[x - 15.0, y]],
        falls_kill: true,
        fall_zones: Vec::new(),
    };
    let levels = gear::world::island_levels(&town.node.continent);
    let mut room = room::Room::garrisoned_round(
        town.floor.clone(),
        blocks,
        section,
        town.node.kind,
        (&town.node.id, levels),
        None,
    );
    room.set_island(&town.node.continent);
    let places = town.node.places.iter().map(|place| gear::quests::Place {
        name: place.name.clone(),
        at: place.at,
        radius: place.radius,
    });
    room.set_places(places.collect());
    room.set_paths(town.node.paths.clone());
    room.open_pathway([x, y, town.node.pathway.expect("its gate")[2]]);
    room
}

#[test]
fn each_missions_guards_and_watch_stand_past_the_pathway_gates_arch_on_the_ride_in_its_section_on_open_ground() {
    let town = town();
    let [gate_x, gate_y, _] = town.node.pathway.expect("its Pathway Gate is in its file");
    let defs = gear::quests::quests();
    for (story, way) in [("under-the-downs", "the-way-down"), ("tollhaven", "the-way-over")] {
        let mut room = room_at_the_gate(town);
        room.set_quest_defs(defs);
        let at = defs.quests.iter().position(|quest| quest.id == story).expect("the file's story");
        let mut character = gear::Character::starting();
        (character.story.prologue, character.allegiance.pledge) = (true, 1);
        character.quests = std::mem::take(&mut character.quests).kept_in(defs);
        for (id, place) in &mut character.quests.places {
            place.done = id != story;
        }
        let place = character.quests.places.get_mut(story).expect("the story kept");
        (place.task, place.counts) = (way.to_owned(), vec![0]);
        let player = room.join().expect("a room with space");
        assert!(room.restore_character(player, &character.to_json()));
        let step =
            |room: &room::Room| room.player(player).expect("in").character.now_in(defs, gear::quests::Lane::Story);
        let foes = |room: &room::Room| {
            let fighters = room.fighters();
            fighters.into_iter().filter(|(_, fighter)| fighter.side != combat::fighter::Side::Players).count()
        };
        // Found coming up to the gate, then its foes stand once the mesh round the mouth is baked.
        for _ in 0..900 {
            if foes(&room) > 0 {
                break;
            }
            room.tick();
        }
        assert!(step(&room).is_some_and(|(quest, _)| quest == at), "{story}: on its story");
        assert_eq!(foes(&room), 3, "{story}: its guards stand at the gate");
        for (_, foe) in
            room.fighters().into_iter().filter(|(_, fighter)| fighter.side != combat::fighter::Side::Players)
        {
            let body = foe.body;
            assert!(body.x - gate_x > CLEAR_OF_ARCH_M, "{story}: one {:.1} m past the gate's line", body.x - gate_x);
            assert!(
                reach::inside(&town.node.ring, body.x, body.y),
                "{story}: one {:.1},{:.1} from the gate, outside",
                body.x - gate_x,
                body.y - gate_y
            );
            let stood = standing_on(&town.floor, &town.blocks, body.x, body.y);
            assert!(
                (body.z - stood.z).abs() < 0.5,
                "{story}: one at {:.1} m over the ground at {:.1}",
                body.z,
                stood.z
            );
        }
    }
}
