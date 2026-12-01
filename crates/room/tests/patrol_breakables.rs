//! What a hit breaks in each patrol area as the bake writes it (`layout::breakables`): light props at most 2 m across
//! and 1.6 m high, and pots, urns and barrels in clusters by its buildings' walls and its tents, each exactly boxes its
//! node holds; no walkable ground the navmesh holds round a cluster lost because it stands there; and what its
//! snapshot's bits cost. By default continent 1's Saltgrass Downs; every patrol area on a full sweep.

use land::sites::NodeKind;
use movement::{Block, Terrain};
use room::Floor;
use std::path::Path;

/// Every sampled continent's patrol areas, as the bake writes them.
fn patrols() -> Vec<bake::NodeFile> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let read = |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files");
    let layout = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
    let builders = bake::builders(&root).expect("the builders read");
    let city = city::blocks::Blocks::from_index(&read("content/world/town/index.json"))
        .expect("the town library's index reads");
    let continents = sweep::sample(layout.continents.iter(), 1);
    let mut found = Vec::new();
    for continent in continents {
        let edits = land::edits::parse(&read(&format!("content/world/land/{}.json", continent.id))).expect("edits");
        let nodes = bake::nodes_of(continent, edits, &city, &builders).expect("the continent bakes");
        found.extend(nodes.into_iter().filter(|node| node.kind == NodeKind::Patrol));
    }
    found
}

/// What a breakable is, as the layout numbers it.
const WOOD: u8 = 1;
const CLAY: u8 = 2;
const KEG: u8 = 3;

#[test]
#[allow(clippy::print_stdout, reason = "it reports each patrol's counts and what its bits cost")]
fn every_patrol_breaks_light_props_and_vessels_each_boxes_its_node_holds_and_its_bits_cost_little() {
    let patrols = patrols();
    assert!(!patrols.is_empty());
    assert!(patrols.iter().any(|node| !node.landings.is_empty()), "landings to keep clear of");
    for node in &patrols {
        let laid: std::collections::HashSet<[u64; 6]> = node.boxes.iter().map(|each| each.map(f64::to_bits)).collect();
        let count = |kind: u8| node.breakables.iter().filter(|each| each.kind == kind).count();
        let (props, clay, kegs) = (count(WOOD), count(CLAY), count(KEG));
        // The snapshot's `broken`: a bit each, and the vector's 4-byte length.
        let bytes = node.breakables.len().div_ceil(8) + 4;
        println!("{}: {props} props, {clay} pots and urns, {kegs} barrels; {bytes} bytes a snapshot", node.id);
        assert!(props >= 40 && clay + kegs >= 10, "{}: as in Zelda and Diablo, plenty to smash", node.id);
        assert!(bytes <= 40, "{}: {bytes} bytes a snapshot", node.id);
        for each in &node.breakables {
            let [min_x, min_y, max_x, max_y, bottom, top] = each.at;
            assert!(max_x - min_x <= 2.01 && max_y - min_y <= 2.01 && top - bottom <= 1.61, "{}: light", node.id);
            assert!(reach::inside(&node.ring, f64::midpoint(min_x, max_x), f64::midpoint(min_y, max_y)));
            assert!(each.boxes.iter().all(|found| laid.contains(&found.map(f64::to_bits))), "{}: its boxes", node.id);
            assert_eq!(each.prop.is_some(), each.kind == WOOD, "a prop is wood; a vessel is no prop");
            if each.prop.is_none() {
                assert_eq!(each.boxes.len(), 1, "a vessel is one box");
                let middle = [f64::midpoint(min_x, max_x), f64::midpoint(min_y, max_y)];
                let near = node
                    .landings
                    .iter()
                    .map(|landing| libm::hypot(middle[0] - landing.at[0], middle[1] - landing.at[1]));
                assert!(near.fold(f64::INFINITY, f64::min) >= 3.0, "{}: a vessel 3 m clear of every landing", node.id);
            }
        }
    }
}

/// The vessels of a node in clusters: each within 2 m of another of its cluster.
fn clusters(node: &bake::NodeFile) -> Vec<Vec<&layout::breakables::Breakable>> {
    let mut found: Vec<Vec<&layout::breakables::Breakable>> = Vec::new();
    for each in node.breakables.iter().filter(|each| each.prop.is_none()) {
        let middle = |one: &layout::breakables::Breakable| {
            [f64::midpoint(one.at[0], one.at[2]), f64::midpoint(one.at[1], one.at[3])]
        };
        let near = found.iter_mut().find(|cluster| {
            cluster
                .iter()
                .any(|other| libm::hypot(middle(other)[0] - middle(each)[0], middle(other)[1] - middle(each)[1]) < 2.0)
        });
        match near {
            Some(cluster) => cluster.push(each),
            None => found.push(vec![each]),
        }
    }
    found
}

#[test]
fn no_cluster_of_vessels_takes_walkable_ground_from_the_navmesh_but_its_own() {
    const AROUND_M: f64 = 10.0;
    const STEP_M: f64 = 0.5;
    const CUT_OFF_M: f64 = 3.0;
    for node in &patrols() {
        let floor = Floor::land(node.ground.clone());
        let blocks: Vec<Block> = node.boxes.iter().map(Block::from_floats).collect();
        let all = clusters(node);
        for cluster in sweep::sample(all.iter(), 6) {
            let own: Vec<Block> = cluster.iter().flat_map(|each| each.boxes.iter().map(Block::from_floats)).collect();
            let [west, north, east, south] = cluster.iter().fold(
                [f64::INFINITY, f64::INFINITY, f64::NEG_INFINITY, f64::NEG_INFINITY],
                |[low_x, low_y, high_x, high_y], each| {
                    [low_x.min(each.at[0]), low_y.min(each.at[1]), high_x.max(each.at[2]), high_y.max(each.at[3])]
                },
            );
            let bounds = navmesh::Bounds {
                min_x: west - AROUND_M,
                min_y: north - AROUND_M,
                max_x: east + AROUND_M,
                max_y: south + AROUND_M,
            };
            let inside = |block: &&Block| {
                block.min_x < bounds.max_x
                    && block.max_x > bounds.min_x
                    && block.min_y < bounds.max_y
                    && block.max_y > bounds.min_y
            };
            let with: Vec<Block> = blocks.iter().filter(inside).copied().collect();
            let without: Vec<Block> = with.iter().filter(|block| !own.contains(block)).copied().collect();
            let [standing, gone] =
                [&with, &without].map(|course| navmesh::NavMesh::bake_on(course, &floor, bounds, &navmesh::AGENT));
            // From the open ground nearest a point 4 m out from the cluster, as a body coming to it walks.
            let middle = [f64::midpoint(west, east), f64::midpoint(north, south)];
            let ground = |x: f64, y: f64| [x, y, floor.height_at(x, y)];
            let start = (0..16)
                .map(|turn| f64::from(turn) * core::f64::consts::TAU / 16.0)
                .filter_map(|way| {
                    gone.nearest_point(ground(middle[0] + libm::sin(way) * 4.0, middle[1] - libm::cos(way) * 4.0))
                })
                .next()
                .expect("open ground by the cluster");
            let (Some(reached_standing), Some(reached_gone)) =
                (standing.reachable_from(start), gone.reachable_from(start))
            else {
                panic!("{}: the cluster at {middle:?} stands on its own start", node.id);
            };
            let clear = movement::TUNING.radius + 0.3;
            let mut lost = Vec::new();
            let steps = ((bounds.max_x - bounds.min_x) / STEP_M) as usize;
            // The mesh's own edge, along the bounds, is left out: a bake ends there.
            for column in 2..=steps - 2 {
                for row in 2..=steps - 2 {
                    let (x, y) = (bounds.min_x + column as f64 * STEP_M, bounds.min_y + row as f64 * STEP_M);
                    let by_cluster = x > west - clear && x < east + clear && y > north - clear && y < south + clear;
                    let point = ground(x, y);
                    // A point on the eroded edge of anything a body meets lies where either mesh may end.
                    let at_edge = with.iter().any(|block| {
                        let across = libm::hypot(
                            (block.min_x - x).max(x - block.max_x).max(0.0),
                            (block.min_y - y).max(y - block.max_y).max(0.0),
                        );
                        across < clear && block.bottom < point[2] + 1.8 && block.top > point[2] + 0.45
                    });
                    if !by_cluster && !at_edge && reached_gone.contains(point) && !reached_standing.contains(point) {
                        lost.push([x, y]);
                    }
                }
            }
            // Two bakes of a mesh part their polys a little differently, so a few samples may fall off one anywhere
            // in the square; ground the cluster cuts off is a patch of them, two side by side at least, that reaches
            // to within `CUT_OFF_M` of it, as a room behind a doorway it stands in does.
            let side_by_side = |one: &[f64; 2], other: &[f64; 2]| {
                one != other && libm::hypot(one[0] - other[0], one[1] - other[1]) < STEP_M * 1.01
            };
            let by_it = |&[x, y]: &[f64; 2]| {
                libm::hypot((west - x).max(x - east).max(0.0), (north - y).max(y - south).max(0.0)) < CUT_OFF_M
            };
            let mut patches: Vec<Vec<[f64; 2]>> = Vec::new();
            for &point in &lost {
                let (joined, apart): (Vec<_>, Vec<_>) =
                    patches.drain(..).partition(|patch| patch.iter().any(|other| side_by_side(&point, other)));
                patches = apart;
                patches.push(joined.into_iter().flatten().chain([point]).collect());
            }
            let cut = patches.iter().find(|patch| patch.len() >= 2 && patch.iter().any(by_it));
            assert!(cut.is_none(), "{}: the cluster at {middle:?} cuts off {cut:?}", node.id);
        }
    }
}
