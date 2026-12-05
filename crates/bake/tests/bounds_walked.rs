//! Every section of the first landmass as the bake lays it holds the ground a body walks to from its ways and its
//! arrivals: sampled on a grid of 2 m, flooded from them over the settled ground, onto ground and up rises no steeper
//! than a body walks up (movement's slope; no climb, vault or mantle) and never onto the rock the carving raises, on
//! land and in its node's claim (a town's, the claim its banks close round and the wings carrying it round its
//! hollows), and none of it outside the section's ring but within a few metres of the claim's edge or of the sea, where
//! the ring's cells end.
use layout::Layout;
use std::collections::VecDeque;
use std::path::Path;
use std::sync::OnceLock;

/// The grid the ground is walked on, metres.
const STEP_M: f64 = 2.0;
/// How far in from its node's claim's edge a reached point may lie outside the ring, metres: the section's cells are
/// whole 8 m cells whose middles lie in the claim, so one whose middle lies just past it reaches half a cell's diagonal
/// in.
const CLAIM_EDGE_M: f64 = 6.0;
/// How near the sea a reached point may lie outside the ring, metres: the ring keeps its cells 8.5 m back from the
/// sea (`ring::SHORE_KEEP_M`), measured from the cells' middles, so their far corners stand a cell's diagonal further.
const SHORE_M: f64 = 20.0;

/// Where a section's walk is flooded: its node's claim, and a town's wings, each a capsule round a segment.
struct Claim {
    ring: Vec<[f64; 2]>,
    wings: Vec<[f64; 5]>,
}

impl Claim {
    fn holds(&self, x: f64, y: f64) -> bool {
        let in_wing = |&[x1, y1, x2, y2, half]: &[f64; 5]| layout::paths::off_line([x, y], [x1, y1], [x2, y2]) <= half;
        layout::field::ring_holds(&self.ring, x, y) || self.wings.iter().any(in_wing)
    }

    /// Its bounds, the wings' ends and widths with them.
    fn bounds(&self) -> [f64; 4] {
        let ends = self.wings.iter().flat_map(|&[x1, y1, x2, y2, half]| {
            [[x1 - half, y1 - half], [x1 + half, y1 + half], [x2 - half, y2 - half], [x2 + half, y2 + half]]
        });
        bake::bounds_of(&self.ring.iter().copied().chain(ends).collect::<Vec<_>>())
    }
}

struct Landmass {
    ground: land::ground::Ground,
    layouts: Vec<(Layout, Claim)>,
}

fn first_landmass() -> &'static Landmass {
    static BAKED: OnceLock<Landmass> = OnceLock::new();
    BAKED.get_or_init(|| {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let read =
            |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository");
        let world = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
        let continent = world.continents.iter().find(|it| it.id == "continent-1").expect("the first landmass");
        let builders = bake::builders(&root).expect("the builders read");
        let edits = land::edits::parse(&read("content/world/land/continent-1.json")).expect("the edits parse");
        let mut landmass = land::landmass::generate(continent, edits).expect("the land generates");
        city::settle(&mut landmass).expect("its city settles");
        let layouts = layout::settle::settle(&mut landmass, &builders.book, &builders.briefs);
        let claims = &landmass.edits.nodes;
        let layouts = layouts
            .into_iter()
            .map(|layout| {
                let node = claims.iter().find(|node| node.id == layout.id).expect("a layout's node");
                // A town's, the claim its banks close round and its wings: past them its section holds only its ride,
                // whose level forest a body walks into and is warned back from, walked in the room's tests
                // (`underbough_walked`).
                let claim = match &layout.hub {
                    Some(_) => Claim { ring: layout.sculpt.claim.clone(), wings: layout.sculpt.wings.clone() },
                    None => Claim {
                        ring: node.ring.iter().map(|point| [point.x as f64, point.y as f64]).collect(),
                        wings: Vec::new(),
                    },
                };
                (layout, claim)
            })
            .collect();
        Landmass { ground: landmass.surface, layouts }
    })
}

/// A point outside its section that a body walks to from its ways.
#[derive(Debug)]
struct Strayed {
    at: [f64; 2],
    /// How far past the ring's edge, metres.
    past: f64,
}

/// The points outside a layout's ring that a body walks to from its ways, flooded on the grid, and how many points it
/// walks to in all.
fn strayed(ground: &land::ground::Ground, layout: &Layout, claim: &Claim) -> (Vec<Strayed>, usize) {
    let [west, north, east, south] = claim.bounds();
    let columns = ((east - west) / STEP_M).ceil() as usize + 1;
    let rows = ((south - north) / STEP_M).ceil() as usize + 1;
    let point = |at: usize| [west + (at % columns) as f64 * STEP_M, north + (at / columns) as f64 * STEP_M];
    let slope = movement::TUNING.slope;
    // Each point's height, NaN where no body walks (off the claim, in the sea or a lake, or on ground whose grade, read
    // half a metre either side, is steeper than a body walks up).
    let mut heights = vec![None::<f64>; columns * rows];
    let mut height = |at: usize| {
        *heights[at].get_or_insert_with(|| {
            let [x, y] = point(at);
            let dry = !matches!(ground.water_at(x, y), land::ground::WaterAt::Sea | land::ground::WaterAt::Lake { .. });
            let east = ground.height_at(x + 0.5, y) - ground.height_at(x - 0.5, y);
            let south = ground.height_at(x, y + 0.5) - ground.height_at(x, y - 0.5);
            // Not the rock: the land the carving raises past a step is the massif, reached only up its faces.
            let rock = ground.sculpts.raise(x, y, ground.coast.at(x, y)) > movement::TUNING.step;
            let walked = east * east + south * south <= slope * slope && !rock;
            if dry && walked && claim.holds(x, y) { ground.height_at(x, y) } else { f64::NAN }
        })
    };
    let rise = slope * STEP_M;
    let mut reached = vec![false; columns * rows];
    let mut queue = VecDeque::new();
    // From every point of its ways, and from its arrivals: a town's dell has no ways of its own but its townsfolk's.
    let along = layout.paths.iter().flat_map(|line| line.points.windows(2)).flat_map(|pair| {
        let length = layout::field::distance(pair[0], pair[1]);
        (0..=(length / STEP_M).ceil() as usize).map(move |step| {
            let share = (step as f64 * STEP_M / length.max(1e-9)).min(1.0);
            [pair[0][0] + (pair[1][0] - pair[0][0]) * share, pair[0][1] + (pair[1][1] - pair[0][1]) * share]
        })
    });
    for [x, y] in along.chain(layout.spawns.iter().copied()) {
        let (column, row) = (((x - west) / STEP_M).round(), ((y - north) / STEP_M).round());
        if column < 0.0 || row < 0.0 || column as usize >= columns || row as usize >= rows {
            continue;
        }
        let at = row as usize * columns + column as usize;
        if !reached[at] && reach::inside(&layout.ring, x, y) && height(at).is_finite() {
            reached[at] = true;
            queue.push_back(at);
        }
    }
    while let Some(at) = queue.pop_front() {
        let (column, row) = (at % columns, at / columns);
        let here = height(at);
        let next = [
            (column > 0).then(|| at - 1),
            (column + 1 < columns).then(|| at + 1),
            (row > 0).then(|| at - columns),
            (row + 1 < rows).then(|| at + columns),
        ];
        for next in next.into_iter().flatten() {
            // A step is walked onto walkable ground, rising or falling no more steeply than a body walks up.
            if !reached[next] && (height(next) - here).abs() <= rise {
                reached[next] = true;
                queue.push_back(next);
            }
        }
    }
    let outside = (0..columns * rows)
        .filter(|&at| reached[at])
        .map(point)
        .filter(|&[x, y]| !reach::inside(&layout.ring, x, y) && !by_the_sea(ground, [x, y]))
        .map(|at| Strayed { at, past: reach::distance_to_ring(&layout.ring, at[0], at[1]) })
        .collect();
    (outside, reached.iter().filter(|&&reached| reached).count())
}

/// Whether the sea lies within `SHORE_M` of a point, looked for every 4 m out on sixteen bearings.
fn by_the_sea(ground: &land::ground::Ground, [x, y]: [f64; 2]) -> bool {
    (0..16).any(|bearing| {
        let (sine, cosine) = land::exact::sin_cos(std::f64::consts::TAU * f64::from(bearing) / 16.0);
        (1..=(SHORE_M / 4.0) as u32).any(|step| {
            let out = f64::from(step) * 4.0;
            matches!(ground.water_at(x + cosine * out, y + sine * out), land::ground::WaterAt::Sea)
        })
    })
}

/// The way nearest a point, and how far off it lies, metres.
fn nearest_way(layout: &Layout, at: [f64; 2]) -> (usize, f64) {
    let off = |line: &layout::paths::Path| {
        line.points.windows(2).map(|pair| layout::paths::off_line(at, pair[0], pair[1])).fold(f64::INFINITY, f64::min)
    };
    (0..layout.paths.len())
        .map(|number| (number, off(&layout.paths[number])))
        .min_by(|first, second| first.1.total_cmp(&second.1))
        .unwrap_or((usize::MAX, f64::INFINITY))
}

#[test]
fn no_ground_a_body_walks_to_from_its_ways_lies_outside_its_section() {
    let landmass = first_landmass();
    let found: Vec<(Vec<Strayed>, usize)> = std::thread::scope(|scope| {
        let handles: Vec<_> = landmass
            .layouts
            .iter()
            .map(|(layout, claim)| scope.spawn(move || strayed(&landmass.ground, layout, claim)))
            .collect();
        handles.into_iter().map(|handle| handle.join().expect("a section walks")).collect()
    });
    let mut report = Vec::new();
    for ((points, walked), (layout, claim)) in found.iter().zip(&landmass.layouts) {
        // A walk that reached nothing would find nothing outside: every section's ways lead over 4 ha at the least.
        assert!(*walked > 10_000, "{}: its ways walk to only {walked} points", layout.id);
        // Only at the claim's own edge: the section's cells are whole cells whose middles lie in the claim.
        let strayed: Vec<&Strayed> = points
            .iter()
            .filter(|point| reach::distance_to_ring(&claim.ring, point.at[0], point.at[1]) > CLAIM_EDGE_M)
            .collect();
        let Some(farthest) = strayed.iter().max_by(|first, second| first.past.total_cmp(&second.past)) else {
            continue;
        };
        let (way, off) = nearest_way(layout, farthest.at);
        report.push(format!(
            "{}: {} points outside, the farthest {:.1} m past the edge at {:.0}, {:.0}, {off:.0} m off way {way}",
            layout.id,
            strayed.len(),
            farthest.past,
            farthest.at[0],
            farthest.at[1],
        ));
    }
    assert!(report.is_empty(), "ground walked to outside its section:\n{}", report.join("\n"));
}

#[test]
fn the_sections_walk_takes_movements_slope_and_step() {
    assert_eq!(layout::walked_ground::SLOPE, movement::TUNING.slope);
    assert_eq!(layout::walked_ground::STEP, movement::TUNING.step);
}
