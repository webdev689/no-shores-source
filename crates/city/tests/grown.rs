//! The town each port city grows along its ground: nothing stands on the plaza, the landmark's base, a forecourt, a
//! flight or water; every road in ends on its forecourt and keeps off the others on its way; each city stands about
//! the houses the owner asked it to keep; a town at a city's reach reads its ground a bounded number of times; and a
//! river narrower than the lattice the city reads its ground on still keeps the town off it; and Overlook's dense
//! middle stands in rows, fronting its streets and roads wall to wall.

use city::{Plan, Use};
use std::cell::Cell;
use std::path::Path;
use std::sync::OnceLock;
use town::grown::WayKind;
use town::site::{Area, Land, Reach, Settlement, Site};

fn read(path: &str) -> String {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../content/world");
    std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository")
}

/// A continent's land with its city settled, and the city's plan.
fn settled(continent_id: &str) -> (land::landmass::Landmass, Plan) {
    let layout = world::layout::parse(&read("layout.json")).expect("the layout parses");
    let continent = layout.continents.iter().find(|continent| continent.id == continent_id).expect("in the layout");
    let edits = land::edits::parse(&read(&format!("land/{continent_id}.json"))).expect("the edits parse");
    let mut landmass = land::landmass::generate(continent, edits).expect("the continent generates");
    let plan = city::settle(&mut landmass).expect("its city plans").expect("a city");
    (landmass, plan)
}

fn overlook() -> &'static (land::landmass::Landmass, Plan) {
    static SETTLED: OnceLock<(land::landmass::Landmass, Plan)> = OnceLock::new();
    SETTLED.get_or_init(|| settled("continent-1"))
}

/// The three port cities, each its continent's land and its plan, Overlook first.
fn ports() -> &'static [(&'static str, land::landmass::Landmass, Plan)] {
    static SETTLED: OnceLock<Vec<(&'static str, land::landmass::Landmass, Plan)>> = OnceLock::new();
    SETTLED.get_or_init(|| {
        HOUSES_KEPT
            .iter()
            .map(|&(continent, _)| {
                let (landmass, plan) = if continent == "continent-1" { overlook().clone() } else { settled(continent) };
                (continent, landmass, plan)
            })
            .collect()
    })
}

fn inside(bounds: [f64; 4], at: [f64; 2]) -> bool {
    at[0] > bounds[0] && at[0] < bounds[2] && at[1] > bounds[1] && at[1] < bounds[3]
}

fn forecourts(plan: &Plan) -> Vec<[f64; 4]> {
    plan.cells
        .iter()
        .filter(|cell| cell.used == Use::Forecourt)
        .map(|cell| plan.grid.bounds(cell.column, cell.row))
        .collect()
}

#[test]
fn nothing_the_town_stands_is_on_the_plaza_the_base_a_forecourt_a_flight_or_water() {
    let (landmass, plan) = overlook();
    let reach =
        plan.landmark.iter().map(|solid| solid.bounds()).fold(f64::MIN, |most, [west, north, east, south, ..]| {
            most.max((plan.centre[0] - west).abs())
                .max((east - plan.centre[0]).abs())
                .max((plan.centre[1] - north).abs())
                .max((south - plan.centre[1]).abs())
        });
    let base = [plan.centre[0] - reach, plan.centre[1] - reach, plan.centre[0] + reach, plan.centre[1] + reach];
    let landmark_cells =
        plan.cells.iter().filter(|cell| cell.used == Use::Landmark).map(|cell| plan.grid.bounds(cell.column, cell.row));
    let kept: Vec<[f64; 4]> = [plan.social.bounds, base]
        .into_iter()
        .chain(landmark_cells)
        .chain(forecourts(plan))
        .chain(plan.ramps.iter().map(|ramp| ramp.pad.bounds))
        .collect();
    assert!(plan.buildings.len() > 1000, "{} buildings", plan.buildings.len());
    for building in &plan.buildings {
        let middle = [building.at[0], building.at[1]];
        for at in building.corners.iter().copied().chain([middle]) {
            assert!(!kept.iter().any(|&bounds| inside(bounds, at)), "{building:?} stands on kept ground");
            let water = landmass.surface.water_at(at[0], at[1]);
            assert!(water == land::ground::WaterAt::Dry, "{building:?} stands in {water:?}");
        }
    }
    for piece in plan.pieces.iter().filter(|piece| !piece.building) {
        let at = [piece.at[0], piece.at[1]];
        assert!(!kept.iter().any(|&bounds| inside(bounds, at)), "{piece:?} stands on kept ground");
    }
}

#[test]
fn every_road_in_ends_on_its_forecourt_and_every_forecourt_under_a_switchback_takes_one() {
    let (_, plan) = overlook();
    let courts = forecourts(plan);
    let roads: Vec<&town::grown::Way> = plan.ways.iter().filter(|way| way.kind == WayKind::Road).collect();
    assert_eq!(roads.len(), plan.gates.len() + usize::from(plan.harbour.is_some()), "a road from every way in");
    for road in &roads {
        let end = road.points.last().expect("a road has points");
        assert!(courts.iter().any(|&court| inside(court, [end[0], end[1]])), "{:?} ends off every forecourt", end);
    }
    for (number, gate) in plan.gates.iter().enumerate() {
        let start = roads[number].points[0];
        assert!(
            (start[0] - gate[0]).abs() <= 0.005 && (start[1] - gate[1]).abs() <= 0.005,
            "road {number} starts at its gate"
        );
    }
    let climbed = courts.iter().filter(|&&court| {
        plan.ramps
            .iter()
            .any(|ramp| ramp.piece == city::ramps::Piece::Leg && inside(court, [ramp.line[1][0], ramp.line[1][1]]))
    });
    for court in climbed {
        let taken = roads.iter().any(|road| road.points.last().is_some_and(|end| inside(*court, [end[0], end[1]])));
        assert!(taken, "the forecourt {court:?} under a switchback takes a road");
    }
}

/// The houses the owner asked each port city to keep about.
const HOUSES_KEPT: [(&str, usize); 3] = [("continent-1", 21_155), ("continent-4", 20_272), ("continent-9", 22_304)];

#[test]
fn each_port_city_stands_about_the_houses_it_keeps_thinning_toward_the_wall() {
    for (&(continent, stood), (_, _, plan)) in HOUSES_KEPT.iter().zip(ports()) {
        let count = plan.buildings.len();
        assert!((stood * 3 / 4..=stood * 5 / 4).contains(&count), "{continent}: {count} buildings against {stood}");
        // fewer to a hectare in the outer half of the reach than in the inner
        let reach = plan.footprint.rays.iter().map(|ray| ray.reach).fold(0.0, f64::max);
        let out = |building: &&town::grown::Building| {
            let (east, south) = (building.at[0] - plan.centre[0], building.at[1] - plan.centre[1]);
            (east * east + south * south).sqrt() / reach
        };
        let inner = plan.buildings.iter().filter(|building| out(building) < 0.5).count() as f64 / 0.25;
        let outer = plan.buildings.iter().filter(|building| out(building) >= 0.5).count() as f64 / 0.75;
        assert!(outer < inner, "{continent}: {outer} to an area against {inner}");
    }
}

/// A land counting its reads.
struct Counted<L> {
    land: L,
    heights: Cell<usize>,
    wets: Cell<usize>,
}

impl<L: Land> Land for Counted<L> {
    fn height(&self, x: f64, y: f64) -> f64 {
        self.heights.set(self.heights.get() + 1);
        self.land.height(x, y)
    }

    fn wet(&self, x: f64, y: f64) -> bool {
        self.wets.set(self.wets.get() + 1);
        self.land.wet(x, y)
    }
}

#[test]
fn a_town_at_a_citys_reach_reads_its_ground_a_bounded_number_of_times() {
    let rolling = |x: f64, y: f64| 20.0 + 6.0 * libm::sin(x / 310.0) * libm::cos(y / 270.0) + 0.004 * x;
    let ground = Counted { land: (rolling, |_: f64, _: f64| false), heights: Cell::new(0), wets: Cell::new(0) };
    let reach = 3_450.0;
    let surveyed = city::surveyed::Surveyed::read(&ground, [0.0, 0.0], reach + 72.0);
    // The ground is read once a lattice node, and never again: the town reads the lattice.
    let nodes = ground.heights.get();
    assert_eq!(nodes, ground.wets.get());
    assert!(nodes < 200_000, "{nodes} reads of the ground");
    let counted = Counted { land: surveyed, heights: Cell::new(0), wets: Cell::new(0) };
    let site = Site {
        centre: [0.0, 0.0],
        reach: Reach::Radius(reach),
        ways_in: vec![[reach - 1.0, 0.0], [0.0, 1.0 - reach], [-0.7 * reach, 0.7 * reach]],
        heart: Area { low: [-60.0, -60.0], high: [60.0, 60.0] },
        heads: Vec::new(),
        keep_off: vec![Area { low: [-160.0, -260.0], high: [60.0, -60.0] }],
        seed: 7,
        kind: Settlement::Town,
        look: town::looks::Look::Temperate,
        harbour: None,
        built: city::grown::BUILT,
    };
    let town = town::grown::grow(&site, &counted, |_| town::districts::District::Residential);
    assert_eq!(ground.heights.get(), nodes, "the town never reads the ground itself");
    assert!(town.buildings.len() > 5_000, "{} buildings", town.buildings.len());
    // Each read a blend of four lattice nodes: about 4.1 million heights and 7.3 million wets, the outskirts built
    // close out to the wall.
    let (heights, wets) = (counted.heights.get(), counted.wets.get());
    assert!(heights < 4_700_000 && wets < 8_400_000, "{heights} heights and {wets} wets");
}

#[test]
fn the_plan_names_the_towns_gardens_each_a_plot_no_building_stands_in() {
    let (_, plan) = overlook();
    let inside_ring = |ring: &[[f64; 2]; 4], at: [f64; 2]| {
        let mut held = false;
        for k in 0..4 {
            let (one, two) = (ring[k], ring[(k + 3) % 4]);
            if (one[1] > at[1]) != (two[1] > at[1])
                && at[0] < (two[0] - one[0]) * (at[1] - one[1]) / (two[1] - one[1]) + one[0]
            {
                held = !held;
            }
        }
        held
    };
    assert!(plan.gardens.len() > 100, "{} gardens", plan.gardens.len());
    for garden in &plan.gardens {
        let standing = plan
            .pieces
            .iter()
            .filter(|piece| piece.building)
            .find(|piece| inside_ring(garden, [piece.at[0], piece.at[1]]));
        assert!(standing.is_none(), "a building stands in the garden {garden:?}");
    }
}

#[test]
fn each_port_city_s_roads_keep_off_every_forecourt_but_their_own_the_landmark_the_plaza_the_flights_and_water() {
    for (continent, landmass, plan) in ports() {
        let cells = |used: Use| {
            plan.cells.iter().filter(move |cell| cell.used == used).map(|cell| plan.grid.bounds(cell.column, cell.row))
        };
        let flights = plan
            .ramps
            .iter()
            .filter(|ramp| matches!(ramp.piece, city::ramps::Piece::Leg | city::ramps::Piece::Landing))
            .map(|ramp| ramp.pad.bounds);
        let kept: Vec<[f64; 4]> =
            cells(Use::Forecourt).chain(cells(Use::Landmark)).chain([plan.social.bounds]).chain(flights).collect();
        for road in plan.ways.iter().filter(|way| way.kind == WayKind::Road) {
            let end = road.points[road.points.len() - 1];
            let own = kept.iter().copied().find(|&bounds| inside(bounds, [end[0], end[1]]));
            // its search kept its middle half its width off; a diagonal step passes a metre nearer a corner
            let clear = road.width / 2.0 - 1.0;
            for pair in road.points.windows(2) {
                let (across, down) = (pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
                let length = (across * across + down * down).sqrt();
                let reads = (length / 0.5).ceil().max(1.0) as usize;
                for read in 0..=reads {
                    let share = read as f64 / reads as f64;
                    let at = [
                        pair[0][0] + (pair[1][0] - pair[0][0]) * share,
                        pair[0][1] + (pair[1][1] - pair[0][1]) * share,
                    ];
                    if own.is_some_and(|bounds| inside(bounds, at)) {
                        continue;
                    }
                    for &bounds in kept.iter().filter(|&&bounds| Some(bounds) != own) {
                        let grown = [bounds[0] - clear, bounds[1] - clear, bounds[2] + clear, bounds[3] + clear];
                        assert!(!inside(grown, at), "{continent}: a road at {at:?} within {clear} m of {bounds:?}");
                    }
                    let water = landmass.surface.water_at(at[0], at[1]);
                    assert!(water == land::ground::WaterAt::Dry, "{continent}: a road at {at:?} in {water:?}");
                }
            }
        }
    }
}

#[test]
fn a_town_grown_on_the_lattice_keeps_off_a_river_narrower_than_its_step_between_its_nodes() {
    // a river 6 m wide running north between two of the lattice's node columns (x = 0 and 16), its nodes all dry
    let river_at = |x: f64| (5.0..11.0).contains(&x);
    let ground = (|x: f64, y: f64| 20.0 + 0.02 * x + 0.03 * y, move |x: f64, _: f64| river_at(x));
    let point = |y: f64| land::ground::CoursePoint { x: 8.0, y, level: 19.0, width: 6.0, depth: 1.0 };
    let reach = 300.0;
    let surveyed = city::surveyed::Surveyed::read(&ground, [0.0, 0.0], reach + 72.0).with_rivers(&[vec![
        point(-400.0),
        point(0.0),
        point(400.0),
    ]]);
    let site = Site {
        centre: [0.0, 0.0],
        reach: Reach::Radius(reach),
        ways_in: vec![[-reach + 1.0, 0.0], [reach - 1.0, 40.0]],
        heart: Area { low: [-60.0, -30.0], high: [-20.0, 30.0] },
        heads: Vec::new(),
        keep_off: Vec::new(),
        seed: 7,
        kind: Settlement::Town,
        look: town::looks::Look::Temperate,
        harbour: None,
        built: city::grown::BUILT,
    };
    let town = town::grown::grow(&site, &surveyed, |_| town::districts::District::Residential);
    assert!(town.buildings.len() > 50, "{} buildings", town.buildings.len());
    let crossing = |corners: &[[f64; 2]; 4]| {
        let xs = corners.map(|corner| corner[0]);
        xs.iter().copied().fold(f64::INFINITY, f64::min) < 11.0 && xs.iter().copied().fold(f64::MIN, f64::max) > 5.0
    };
    for plot in &town.plots {
        assert!(!crossing(&plot.corners), "a plot in the river: {plot:?}");
    }
    for building in &town.buildings {
        assert!(!crossing(&building.corners), "a building in the river: {building:?}");
    }
}

/// A point's distance to a segment.
fn to_segment(at: [f64; 2], from: [f64; 2], to: [f64; 2]) -> f64 {
    let span = [to[0] - from[0], to[1] - from[1]];
    let length = span[0] * span[0] + span[1] * span[1];
    let share = if length > 0.0 {
        (((at[0] - from[0]) * span[0] + (at[1] - from[1]) * span[1]) / length).clamp(0.0, 1.0)
    } else {
        0.0
    };
    town::standing::hypot(at[0] - from[0] - span[0] * share, at[1] - from[1] - span[1] * share)
}

/// A point's distance to a convex ring of four: 0 inside it.
fn to_ring(ring: &[[f64; 2]; 4], at: [f64; 2]) -> f64 {
    let sides: Vec<f64> = (0..4)
        .map(|k| {
            let (from, to) = (ring[k], ring[(k + 1) % 4]);
            (to[0] - from[0]) * (at[1] - from[1]) - (to[1] - from[1]) * (at[0] - from[0])
        })
        .collect();
    if sides.iter().all(|&side| side >= 0.0) || sides.iter().all(|&side| side <= 0.0) {
        return 0.0;
    }
    (0..4).map(|k| to_segment(at, ring[k], ring[(k + 1) % 4])).fold(f64::INFINITY, f64::min)
}

/// What stands in 20 m squares: each square's numbers.
fn gathered<T>(items: &[T], at: impl Fn(&T) -> [f64; 2]) -> std::collections::HashMap<(i64, i64), Vec<usize>> {
    let mut out: std::collections::HashMap<(i64, i64), Vec<usize>> = std::collections::HashMap::new();
    for (number, item) in items.iter().enumerate() {
        let [east, south] = at(item);
        out.entry(((east / 20.0).floor() as i64, (south / 20.0).floor() as i64)).or_default().push(number);
    }
    out
}

/// What of `squares` stands within a 20 m square of a point.
fn round(
    squares: &std::collections::HashMap<(i64, i64), Vec<usize>>,
    at: [f64; 2],
) -> impl Iterator<Item = usize> + '_ {
    let (east, south) = ((at[0] / 20.0).floor() as i64, (at[1] / 20.0).floor() as i64);
    (-1..=1).flat_map(move |across| {
        (-1..=1).flat_map(move |down| squares.get(&(east + across, south + down)).into_iter().flatten().copied())
    })
}

#[test]
fn overlook_s_dense_middle_fronts_its_streets_and_roads_wall_to_wall() {
    let (landmass, plan) = overlook();
    let within =
        |at: [f64; 2]| town::standing::hypot(at[0] - plan.centre[0], at[1] - plan.centre[1]) < plan.dense - 30.0;
    let kept: Vec<[f64; 4]> = plan
        .cells
        .iter()
        .filter(|cell| matches!(cell.used, Use::Landmark | Use::Forecourt))
        .map(|cell| plan.grid.bounds(cell.column, cell.row))
        .chain([plan.social.bounds])
        .collect();
    let buildings = gathered(&plan.buildings, |building| [building.at[0], building.at[1]]);
    let segments: Vec<(usize, [f64; 2], [f64; 2])> = plan
        .ways
        .iter()
        .enumerate()
        .flat_map(|(number, way)| {
            way.points.windows(2).map(move |pair| (number, [pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]]))
        })
        .collect();
    let ways = gathered(&segments, |segment| segment.1);
    // Each metre of each side of every street and road in the dense middle, where nothing but a building could stand
    // within 8 m of its edge: no other way, square, landmark, forecourt, plaza or water.
    let (mut fronted, mut counted) = (0_usize, 0_usize);
    for (number, way) in plan.ways.iter().enumerate().filter(|(_, way)| way.kind != WayKind::Lane) {
        for pair in way.points.windows(2) {
            let span = [pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]];
            let length = town::standing::hypot(span[0], span[1]);
            let heading = [span[0] / length, span[1] / length];
            for read in 0..length.floor() as usize {
                let middle =
                    [pair[0][0] + heading[0] * (read as f64 + 0.5), pair[0][1] + heading[1] * (read as f64 + 0.5)];
                for side in [1.0, -1.0] {
                    let out = |by: f64| {
                        let normal = [side * -heading[1], side * heading[0]];
                        [middle[0] + normal[0] * (way.width / 2.0 + by), middle[1] + normal[1] * (way.width / 2.0 + by)]
                    };
                    if !within(out(0.0)) {
                        continue;
                    }
                    let open = [0.5, 2.0, 5.0, 8.0].into_iter().map(out).all(|ground| {
                        let off_ways = round(&ways, ground).all(|at| {
                            let (other, from, to) = segments[at];
                            other == number || to_segment(ground, from, to) >= plan.ways[other].width / 2.0 + 1.0
                        });
                        off_ways
                            && !plan.squares.iter().any(|square| to_ring(&square.ring, ground) == 0.0)
                            && !kept.iter().any(|&bounds| {
                                inside([bounds[0] - 1.0, bounds[1] - 1.0, bounds[2] + 1.0, bounds[3] + 1.0], ground)
                            })
                            && landmass.surface.water_at(ground[0], ground[1]) == land::ground::WaterAt::Dry
                    });
                    if !open {
                        continue;
                    }
                    counted += 1;
                    if round(&buildings, out(0.0)).any(|at| to_ring(&plan.buildings[at].corners, out(0.0)) <= 2.0) {
                        fronted += 1;
                    }
                }
            }
        }
    }
    assert!(counted > 10_000, "{counted} metres counted");
    assert!(fronted as f64 >= 0.85 * counted as f64, "{fronted} of {counted} metres fronted within 2 m");
}

#[test]
fn overlook_s_dense_middle_s_rows_stand_wall_to_wall() {
    let (_, plan) = overlook();
    let within = |at: [f64; 3]| town::standing::hypot(at[0] - plan.centre[0], at[1] - plan.centre[1]) < plan.dense;
    // Along each side of each way, its buildings; nearly every one with a neighbour within 3 m stands within 0.5 m of
    // it, the rest where a row broke for a stair's room or the ground.
    let mut rows: std::collections::BTreeMap<(usize, i8), Vec<usize>> = std::collections::BTreeMap::new();
    for (number, building) in plan.buildings.iter().enumerate().filter(|(_, building)| within(building.at)) {
        if let town::grown::Front::Way(way) = building.front {
            rows.entry((way, building.anchor.side)).or_default().push(number);
        }
    }
    // each building's nearest in its row, where one stands within 3 m of it
    let (mut together, mut pairs) = (0, 0);
    for row in rows.values() {
        for &one in row {
            let ring = &plan.buildings[one].corners;
            let apart = |other: usize| {
                let two = &plan.buildings[other].corners;
                ring.iter()
                    .map(|&corner| to_ring(two, corner))
                    .chain(two.iter().map(|&corner| to_ring(ring, corner)))
                    .fold(f64::INFINITY, f64::min)
            };
            let nearest =
                row.iter().filter(|&&other| other != one).map(|&other| apart(other)).fold(f64::INFINITY, f64::min);
            if nearest < 3.0 {
                pairs += 1;
                if nearest <= 0.5 {
                    together += 1;
                }
            }
        }
    }
    assert!(together as f64 >= 0.9 * pairs as f64, "{together} of {pairs} neighbours wall to wall");
    // the terraces the page draws far off as one mass: each a run of the buildings, each beside the last
    let terraced: usize = plan.terraces.iter().map(Vec::len).sum();
    assert!(terraced * 2 >= pairs, "{terraced} buildings in terraces of {pairs} in rows");
    for terrace in &plan.terraces {
        for pair in terrace.windows(2) {
            let (one, two) = (&plan.buildings[pair[0]].corners, &plan.buildings[pair[1]].corners);
            let apart = one.iter().map(|&corner| to_ring(two, corner)).fold(f64::INFINITY, f64::min);
            // a terrace runs on over a gap a stair's room or a bend leaves, of 2.6 m at most
            assert!(apart <= 2.6, "a terrace's neighbours {apart} m apart");
            assert!(plan.pieces[pair[0]].building && plan.pieces[pair[0]].model == plan.buildings[pair[0]].plan);
        }
    }
}

#[test]
fn overlook_s_dense_middle_is_dressed_and_each_market_stands_its_well_house_and_stalls() {
    let (_, plan) = overlook();
    let within = |at: [f64; 3]| town::standing::hypot(at[0] - plan.centre[0], at[1] - plan.centre[1]) < plan.dense;
    let buildings = plan.buildings.iter().filter(|building| within(building.at)).count();
    let doorsteps = plan
        .pieces
        .iter()
        .filter(|piece| !piece.building && [41105, 41209].contains(&piece.model) && within(piece.at))
        .count();
    assert!(doorsteps * 8 >= buildings, "{doorsteps} doorsteps dressed before {buildings} buildings");
    let markets: Vec<_> = plan.squares.iter().filter(|square| square.kind == town::grown::SquareKind::Market).collect();
    assert!(!markets.is_empty(), "no market");
    for square in markets {
        let middle = town::yards::middle(&square.ring);
        let near = |model: u32, reach: f64| {
            plan.pieces
                .iter()
                .filter(|piece| {
                    piece.model == model
                        && town::standing::hypot(piece.at[0] - middle[0], piece.at[1] - middle[1]) < reach
                })
                .count()
        };
        assert_eq!(near(town::props::MARKET_WELL, 16.0), 1, "a market at {middle:?} without its well house");
        let stalls: usize = town::props::STALLS.iter().map(|&model| near(model, 16.0)).sum();
        assert!(stalls >= 6, "a market at {middle:?} with {stalls} stalls");
    }
}

#[test]
fn a_body_walks_in_through_each_of_the_port_cities_gates() {
    for (continent, landmass, plan) in ports() {
        assert!(!plan.gates.is_empty(), "{continent}: no gate");
        for &gate in &plan.gates {
            let (east, south) = (gate[0] - plan.centre[0], gate[1] - plan.centre[1]);
            let length = (east * east + south * south).sqrt();
            let outward = [east / length, south / length];
            let near: Vec<city::collision::Box2> = plan
                .works
                .iter()
                .filter(|solid| town::standing::hypot(solid.at[0] - gate[0], solid.at[1] - gate[1]) < 60.0)
                .flat_map(city::collision::boxes)
                .collect();
            // from 12 m outside the gate to 12 m inside, along the line the gate faces
            for step in -12..=12 {
                let at = [gate[0] + outward[0] * f64::from(step), gate[1] + outward[1] * f64::from(step)];
                let over: Vec<_> =
                    near.iter().filter(|b| at[0] > b[0] && at[0] < b[2] && at[1] > b[1] && at[1] < b[3]).collect();
                // the body stands on the ground or on whatever it steps up onto there
                let ground = landmass.surface.height_at(at[0], at[1]);
                let floor = over.iter().map(|b| b[4]).filter(|&top| top <= ground + 1.0).fold(ground, f64::max);
                let blocked = over.iter().any(|b| b[4] > floor + 0.5 && b[5] < floor + 1.8);
                assert!(!blocked, "{continent}: the gate at {gate:?} is shut {step} m along it");
            }
        }
    }
}
