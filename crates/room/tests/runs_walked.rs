//! Continent 1's nodes as the bake lays them, walked by the movement rules: a body walks up every ramp, the
//! instances' too, onto the terrace it serves, and up every climb to its lookout on the massif's top.

use layout::field::distance;
use layout::paths::off_line;
use movement::terrain::Terrain;
use movement::{Block, Blocks, Controls, TICK_SECONDS, step_body};
use room::{Floor, standing_on};
use std::path::Path;

/// How near a waypoint a body counts as there, metres.
const THERE_M: f64 = 1.5;

struct Zone {
    id: String,
    floor: Floor,
    blocks: Blocks,
    terraces: Vec<[f64; 7]>,
    climbs: Vec<[f64; 7]>,
}

fn zones() -> Vec<Zone> {
    zones_of("continent-1")
}

/// A continent's nodes as laid and baked.
fn zones_of(id: &str) -> Vec<Zone> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let read = |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository");
    let layout = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
    let continent = layout.continents.into_iter().find(|continent| continent.id == id).expect("the continent");
    let text = read(&format!("content/world/land/{id}.json"));
    let builders = bake::builders(&root).expect("the builders read");
    let edits = land::edits::parse(&text).expect("the edits parse");
    let mut landmass = land::landmass::generate(&continent, edits.clone()).expect("the continent generates");
    city::settle(&mut landmass).expect("its city settles");
    let layouts = layout::settle::settle(&mut landmass, &builders.book, &builders.briefs);
    let nodes = bake::nodes_of(&continent, edits, &builders).expect("the continent bakes");
    layouts
        .iter()
        .map(|laid| {
            let node = nodes.iter().find(|node| node.id == laid.id).expect("the node bakes");
            Zone {
                id: laid.id.clone(),
                floor: Floor::land(node.ground.clone()),
                blocks: Blocks::new(node.boxes.iter().map(Block::from_floats).collect()),
                terraces: laid.basins.iter().flat_map(|basin| basin.terraces.iter().copied()).collect(),
                climbs: laid.sculpt.climbs.clone(),
            }
        })
        .collect()
}

/// A body walked from `from` through each waypoint in turn, steering at each tick toward the next; where it ends, and
/// how many waypoints it passed.
fn walked(zone: &Zone, from: [f64; 2], waypoints: &[[f64; 2]], ticks: usize) -> (movement::Body, usize) {
    walked_on(zone, standing_on(&zone.floor, &zone.blocks, from[0], from[1]), waypoints, ticks)
}

/// A body walked on from where it stands through each waypoint in turn, as `walked`.
fn walked_on(zone: &Zone, body: movement::Body, waypoints: &[[f64; 2]], ticks: usize) -> (movement::Body, usize) {
    let mut body = body;
    let mut next = 0;
    for _ in 0..ticks {
        let Some(target) = waypoints.get(next) else { break };
        let (east, south) = (target[0] - body.x, target[1] - body.y);
        if (east * east + south * south).sqrt() < THERE_M {
            next += 1;
            continue;
        }
        let controls = Controls { forward: 1.0, yaw: libm::atan2(east, -south), ..Controls::default() };
        body = step_body(&body, &controls, &zone.blocks, &zone.floor, TICK_SECONDS);
        // A body that climbs a face, or hangs or mantles, has not walked there: it stops short.
        if matches!(body.mode, movement::Mode::Climb | movement::Mode::Hang | movement::Mode::Mantle) {
            break;
        }
    }
    (body, next)
}

#[test]
fn every_terrace_is_walked_up_its_ramps() {
    let zones = zones();
    let (mut ramps, mut failed) = (0, Vec::new());
    for zone in &zones {
        // A terrace laid in strips (a hamlet block's) is one terrace: each strip with the strips touching it at its
        // level, any of them the one a ramp tops onto.
        let level_ones: Vec<[f64; 7]> =
            zone.terraces.iter().copied().filter(|terrace| terrace[5] == terrace[6]).collect();
        let touching = |first: &[f64; 7], second: &[f64; 7]| {
            first[5] == second[5]
                && layout::paths::segments_apart(
                    [[first[0], first[1]], [first[2], first[3]]],
                    [[second[0], second[1]], [second[2], second[3]]],
                ) <= first[4] + second[4] + 0.01
        };
        let joined = |start: usize| {
            let mut group = vec![start];
            let mut at = 0;
            while at < group.len() {
                let next: Vec<usize> = (0..level_ones.len())
                    .filter(|&other| !group.contains(&other) && touching(&level_ones[group[at]], &level_ones[other]))
                    .collect();
                group.extend(next);
                at += 1;
            }
            group
        };
        let mut seen: Vec<usize> = Vec::new();
        for (number, &[x1, y1, ..]) in level_ones.iter().enumerate() {
            if seen.contains(&number) {
                continue;
            }
            let group = joined(number);
            seen.extend(&group);
            let level = level_ones[number][5];
            let serving = zone.terraces.iter().filter(|ramp| {
                ramp[5] == 0.0
                    && ramp[6] == level
                    && group.iter().any(|&each| {
                        let [x1, y1, x2, y2, half, ..] = level_ones[each];
                        off_line([ramp[2], ramp[3]], [x1, y1], [x2, y2]) < half
                    })
            });
            let mut served = false;
            for &[foot_x, foot_y, top_x, top_y, ..] in serving {
                ramps += 1;
                served = true;
                // From the ramp's foot up it, and on 3 m onto the terrace.
                let length = distance([foot_x, foot_y], [top_x, top_y]);
                let on = [top_x + (top_x - foot_x) / length * 3.0, top_y + (top_y - foot_y) / length * 3.0];
                let raised = zone.floor.height_at(on[0], on[1]) - zone.floor.height_at(foot_x, foot_y);
                let (body, _) = walked(zone, [foot_x, foot_y], &[[top_x, top_y], on], (60.0 / TICK_SECONDS) as usize);
                if distance([body.x, body.y], on) > THERE_M || raised < 1.0 {
                    failed.push(format!(
                        "{}: up the ramp from {foot_x:.0},{foot_y:.0} the body stops at {:.0},{:.0}, {raised:.1} m up",
                        zone.id, body.x, body.y
                    ));
                }
            }
            if !served {
                failed.push(format!("{}: no ramp up to the terrace at {x1:.0},{y1:.0}", zone.id));
            }
        }
    }
    assert!(ramps > 0, "continent 1 has terraces");
    assert!(failed.is_empty(), "{failed:#?}");
}

#[test]
fn every_climb_is_walked_to_its_lookout() {
    let zones = zones();
    let (mut climbs, mut failed) = (0, Vec::new());
    for zone in &zones {
        for pair in layout::carve::lookouts(&zone.climbs) {
            climbs += 1;
            let ([foot_x, foot_y, top_x, top_y, ..], lookout) = (pair[0], [pair[1][0], pair[1][1]]);
            let raised = zone.floor.height_at(top_x, top_y) - zone.floor.height_at(foot_x, foot_y);
            let (body, _) = walked(zone, [foot_x, foot_y], &[lookout], (60.0 / TICK_SECONDS) as usize);
            // A climb from a raised floor rises less than one from the land's own level; that its lookout stands on
            // the massif's top, map_planned.rs checks.
            if distance([body.x, body.y], lookout) > THERE_M || raised < 3.0 {
                failed.push(format!(
                    "{}: up the climb from {foot_x:.0},{foot_y:.0} the body stops at {:.0},{:.0}, the top {raised:.1} m up",
                    zone.id, body.x, body.y
                ));
            }
        }
    }
    assert!(climbs > 0, "continent 1 has climbs");
    assert!(failed.is_empty(), "{failed:#?}");
}
