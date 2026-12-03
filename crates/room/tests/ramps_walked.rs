//! Overlook's road to the sea as the planner lays it, walked by the movement rules: from out on the pier, onto the
//! quay, up the harbour's flight to its forecourt, along the harbour's road in on the land itself to the forecourt at
//! the landmark's foot, and up the switchback there to its top landing at the platform's level, where the hub's sealed
//! gate stops it, never stepping more than the rules step nor leaving the ramps' walls; and each forecourt's walls open
//! where its road comes onto it.

use city::grid::{SIDE_CELLS, index};
use city::ramps::{Piece, Ramp};
use city::solids::Solid;
use city::terraces::Footing;
use movement::{Block, Body, Controls, Mode, TICK_SECONDS, TUNING, standing, step_body};
use room::Floor;
use std::path::Path;
use std::sync::OnceLock;

/// How near a waypoint a body counts as there, metres.
const THERE_M: f64 = 1.0;

struct Overlook {
    plan: city::Plan,
    floor: Floor,
    blocks: Vec<Block>,
    /// The harbour avenue's cells, from its first to the landmark's.
    avenue: Vec<(usize, usize)>,
    /// The harbour's road in: the last of the roads, from beside its forecourt to the one at the landmark's foot.
    road: city::Way,
}

fn overlook() -> &'static Overlook {
    static LAID: OnceLock<Overlook> = OnceLock::new();
    LAID.get_or_init(|| {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let read =
            |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository");
        let id = "continent-1";
        let layout = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
        let continent = layout.continents.into_iter().find(|continent| continent.id == id).expect("the continent");
        let edits = land::edits::parse(&read(&format!("content/world/land/{id}.json"))).expect("the edits parse");
        let mut landmass = land::landmass::generate(&continent, edits).expect("the continent generates");
        let plan = city::settle(&mut landmass).expect("its city settles").expect("Overlook");
        let mut footings = vec![Footing::Outside; SIDE_CELLS * SIDE_CELLS];
        for cell in &plan.cells {
            footings[index(cell.column, cell.row)] = cell.footing;
        }
        let harbour = plan.harbour.expect("Overlook has a harbour");
        let start = city::ways::built_cell_near(&plan.grid, &footings, harbour).expect("a cell by the harbour");
        let avenue = city::ways::avenue(&footings, start).expect("the harbour's avenue");
        let [west, north, east, south] = plan.grid.bounds(start.0, start.1);
        let reach = [west - 1200.0, north - 1200.0, east + 1200.0, south + 1200.0];
        let blocks = city::collision::boxes_within(&plan, reach)
            .into_iter()
            .map(|[min_x, min_y, max_x, max_y, top, bottom]| Block { min_x, min_y, max_x, max_y, top, bottom })
            .collect();
        let road = plan
            .ways
            .iter()
            .filter(|way| way.kind == city::WayKind::Road)
            .find(|way| {
                let [x, y, _] = way.points[0];
                !plan.gates.iter().any(|gate| (gate[0] - x).abs() < 0.01 && (gate[1] - y).abs() < 0.01)
            })
            .expect("the harbour's road, the one not from a gate")
            .clone();
        Overlook { floor: Floor::land(landmass.surface.clone()), blocks, avenue, road, plan }
    })
}

fn holds(bounds: [f64; 4], x: f64, y: f64) -> bool {
    x >= bounds[0] && x <= bounds[2] && y >= bounds[1] && y <= bounds[3]
}

fn centre_of(town: &Overlook, (column, row): (usize, usize)) -> [f64; 2] {
    town.plan.grid.centre(column, row)
}

/// The harbour avenue's flight from its first cell down to the quay.
fn flight(town: &Overlook) -> Ramp {
    let [west, north, east, south] = town.plan.grid.bounds(town.avenue[0].0, town.avenue[0].1);
    let quay = city::walls::QUAY_TOP_M;
    let found = town.plan.ramps.iter().find(|ramp| {
        let [x, y, _] = ramp.line[0];
        ramp.line[1][2] == quay && x > west && x < east && y > north && y < south
    });
    *found.expect("the harbour avenue's flight down to the quay")
}

/// The pier the harbour avenue's flight runs down to, and its root on the quay.
fn pier(town: &Overlook) -> (Solid, [f64; 2]) {
    let flight = flight(town);
    let foot = [flight.line[1][0], flight.line[1][1]];
    town.plan
        .works
        .iter()
        .filter(|solid| solid.material == city::solids::Material::Timber)
        .map(|pier| {
            let [x, y, _] = pier.place([0.0, -pier.size[1] / 2.0, 0.0]);
            (*pier, [x, y])
        })
        .min_by(|a, b| {
            let off =
                |root: [f64; 2]| (root[0] - foot[0]) * (root[0] - foot[0]) + (root[1] - foot[1]) * (root[1] - foot[1]);
            off(a.1).total_cmp(&off(b.1))
        })
        .expect("Overlook's piers")
}

/// The harbour's way from 20 m out on the pier to the switchback's top landing: the pier's root, the flight up to the
/// harbour's forecourt, its middle, the harbour's road in point by point to its end on the forecourt at the landmark's
/// foot, and the switchback from its foot to its top.
fn waypoints(town: &Overlook) -> Vec<[f64; 2]> {
    let (pier, root) = pier(town);
    let out = pier.place([0.0, -pier.size[1] / 2.0 + 20.0, 0.0]);
    let flight = flight(town);
    let mut points = vec![[out[0], out[1]], root];
    let up = |ramp: &Ramp, points: &mut Vec<[f64; 2]>| {
        points.extend([ramp.line[1], ramp.line[0]].map(|[x, y, _]| [x, y]));
    };
    up(&flight, &mut points);
    points.push(centre_of(town, town.avenue[0]));
    points.extend(town.road.points.iter().map(|&[x, y, _]| [x, y]));
    let end = town.road.points[town.road.points.len() - 1];
    let head = town.plan.cells.iter().find(|cell| {
        cell.used == city::Use::Forecourt && holds(town.plan.grid.bounds(cell.column, cell.row), end[0], end[1])
    });
    let head = head.expect("the harbour's road ends on a forecourt");
    let cell = town.plan.grid.bounds(head.column, head.row);
    let inside = |ramp: &&Ramp| {
        let [west, north, east, south] = ramp.pad.bounds;
        west >= cell[0] - 1e-6 && east <= cell[2] + 1e-6 && north >= cell[1] - 1e-6 && south <= cell[3] + 1e-6
    };
    let stair: Vec<&Ramp> = town.plan.ramps.iter().filter(|ramp| ramp.piece != Piece::Ramp).filter(inside).collect();
    assert!(stair.iter().any(|ramp| ramp.piece == Piece::Leg), "the head's switchback");
    for piece in stair {
        up(piece, &mut points);
    }
    // The top landing's far end lies under the sealed gate's wall: the way ends at the landing's middle.
    if let [.., before, last] = points[..] {
        let middle = [f64::midpoint(before[0], last[0]), f64::midpoint(before[1], last[1])];
        points.pop();
        points.push(middle);
    }
    points
}

/// Every body of a walk through the waypoints, steering at each tick toward the next, and how many it passed.
fn walked(town: &Overlook, waypoints: &[[f64; 2]], seconds: f64) -> (Vec<Body>, usize) {
    // On the pier's deck: from the ground under it a body would only see the pier as a wall.
    let mut body = Body { z: city::walls::QUAY_TOP_M, ..standing(waypoints[0][0], waypoints[0][1]) };
    let mut bodies = vec![body];
    let mut next = 1;
    for _ in 0..(seconds / TICK_SECONDS) as usize {
        let Some(target) = waypoints.get(next) else { break };
        let (east, south) = (target[0] - body.x, target[1] - body.y);
        if (east * east + south * south).sqrt() < THERE_M {
            next += 1;
            continue;
        }
        let controls = Controls { forward: 1.0, yaw: libm::atan2(east, -south), ..Controls::default() };
        body = step_body(&body, &controls, &town.blocks, &town.floor, TICK_SECONDS);
        bodies.push(body);
        if body.mode != Mode::Ground {
            break;
        }
    }
    (bodies, next)
}

#[test]
fn a_body_walks_from_the_pier_along_the_harbours_road_and_up_its_switchback_to_the_sealed_gate() {
    let town = overlook();
    let points = waypoints(town);
    let (bodies, passed) = walked(town, &points, 1800.0);
    let end = bodies[bodies.len() - 1];
    assert_eq!(
        passed,
        points.len(),
        "the body stops at {:.1},{:.1} {:.2} m up, {:?}, short of {:?}",
        end.x,
        end.y,
        end.z,
        end.mode,
        points.get(passed)
    );
    let level = town.plan.pads.last().expect("the base's pad").level;
    assert!((end.z - level).abs() < 0.05, "it ends {:.2} m up, the platform is at {level}", end.z);
    // On toward the platform, the gate and its wall stop it on the landing.
    let toward = town.plan.social.spawns[0];
    let (east, south) = (toward[0] - end.x, toward[1] - end.y);
    let controls = Controls { forward: 1.0, yaw: libm::atan2(east, -south), ..Controls::default() };
    let mut body = end;
    for _ in 0..600 {
        body = step_body(&body, &controls, &town.blocks, &town.floor, TICK_SECONDS);
    }
    let landing =
        town.plan.ramps.iter().find(|ramp| ramp.piece == Piece::Landing && holds(ramp.pad.bounds, end.x, end.y));
    let landing = landing.expect("it ends on the switchback's top landing");
    assert!(holds(landing.pad.bounds, body.x, body.y), "past the gate at {:.1},{:.1}", body.x, body.y);
    assert!(bodies[0].z <= city::walls::QUAY_TOP_M + 0.01, "it starts on the pier: {:.2}", bodies[0].z);
    for pair in bodies.windows(2) {
        let (from, to) = (pair[0], pair[1]);
        assert!(to.z - from.z <= TUNING.step, "a step of {:.2} m at {:.1},{:.1}", to.z - from.z, to.x, to.y);
        assert_eq!(to.mode, Mode::Ground, "at {:.1},{:.1} {:.2} m up", to.x, to.y, to.z);
        // On a ramp it walks the ramp's own way (the last laid over it), never up on one of its walls.
        if let Some(ramp) = town.plan.ramps.iter().rev().find(|ramp| holds(ramp.pad.bounds, to.x, to.y)) {
            let way = ramp.pad.level_at(to.x, to.y);
            assert!(
                (to.z - way).abs() < 0.05,
                "{:.2} m over the way at {:.1},{:.1} on {ramp:?}",
                to.z - way,
                to.x,
                to.y
            );
        }
    }
}

#[test]
fn each_forecourts_wall_opens_where_its_road_comes_onto_it() {
    let town = overlook();
    let roads = town.plan.ways.iter().filter(|way| way.kind == city::WayKind::Road);
    let mut entered = 0;
    for road in roads {
        let end = road.points[road.points.len() - 1];
        let Some(head) = town.plan.cells.iter().find(|cell| {
            cell.used == city::Use::Forecourt && holds(town.plan.grid.bounds(cell.column, cell.row), end[0], end[1])
        }) else {
            continue;
        };
        let cell = town.plan.grid.bounds(head.column, head.row);
        let Some(cut) = city::walls::entry(cell, &road.points, road.width) else { continue };
        entered += 1;
        let (along, across) = if cut.north_south { (1, 0) } else { (0, 1) };
        let crossing = (cut.span[0] + cut.span[1]) / 2.0;
        let blocking = town.plan.works.iter().filter(|wall| wall.lean == 0.0 && wall.turn == 0.0).find(|wall| {
            let on_edge = (wall.at[across] - cut.middle[across]).abs() < 1e-6 && wall.size[across] < 2.0;
            let reach = [wall.at[along] - wall.size[along] / 2.0, wall.at[along] + wall.size[along] / 2.0];
            on_edge && reach[0] < crossing + road.width / 2.0 && reach[1] > crossing - road.width / 2.0
        });
        assert!(blocking.is_none(), "{blocking:?} stands across the road onto {cell:?}");
    }
    assert!(entered >= 2, "{entered} roads come onto a forecourt across its edge");
}
