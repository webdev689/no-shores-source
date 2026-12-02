//! The town each port city grows along its ground: nothing stands on the plaza, the landmark's base, a forecourt, a
//! flight or water; every road in ends on its forecourt; each city stands about the houses its blocks stood; and a
//! town at a city's reach reads its ground a bounded number of times.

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

/// The houses the owner asked each port city to keep about: the town library's blocks' buildings summed over the
/// cells its blocks stood in.
const BLOCKS_STOOD: [(&str, usize); 3] = [("continent-1", 21_155), ("continent-4", 20_272), ("continent-9", 22_304)];

#[test]
fn each_port_city_stands_about_the_houses_its_blocks_stood_thinning_toward_the_wall() {
    for (continent, stood) in BLOCKS_STOOD {
        let plan = if continent == "continent-1" { overlook().1.clone() } else { settled(continent).1 };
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
    // Each read a blend of four lattice nodes: about 3.1 million heights and 6.2 million wets.
    let (heights, wets) = (counted.heights.get(), counted.wets.get());
    assert!(heights < 3_600_000 && wets < 7_200_000, "{heights} heights and {wets} wets");
}
