use super::*;
use crate::layout;

pub(crate) fn world_layout() -> Layout {
    layout::parse(include_str!("../../../content/world/layout.json")).expect("the layout reads")
}

/// A small seeded generator, the same on every run.
pub(crate) struct Seeded(u64);

impl Seeded {
    pub(crate) fn new(seed: u64) -> Self {
        Self(seed)
    }

    /// A number in [0, 1).
    pub(crate) fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        (self.0 >> 11) as f64 / (1_u64 << 53) as f64
    }
}

fn inside(ring: &[[f64; 2]], point: [f64; 2]) -> bool {
    let mut inside = false;
    for i in 0..ring.len() {
        let (a, b) = (ring[i], ring[(i + 1) % ring.len()]);
        if (a[1] > point[1]) != (b[1] > point[1]) {
            let crossing_x = a[0] + (point[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
            if point[0] < crossing_x {
                inside = !inside;
            }
        }
    }
    inside
}

/// The nearest coast by looking at every edge: the continent and the distance, or none on land.
fn brute_force(waters: &Waters, point: [f64; 2]) -> Option<(usize, f64)> {
    let mut best: Option<(usize, f64)> = None;
    for continent in 0..waters.continent_count() {
        let ring = waters.ring(continent);
        if inside(ring, point) {
            return None;
        }
        for i in 0..ring.len() {
            let distance = to_segment(point, ring[i], ring[(i + 1) % ring.len()]).0;
            if best.is_none_or(|(_, least)| distance < least) {
                best = Some((continent, distance));
            }
        }
    }
    best
}

#[test]
fn the_table_names_each_island_water_and_its_holder() {
    let holders: Vec<Holder> = (1..=9).map(|n| holder_of(&format!("continent-{n}")).unwrap()).collect();
    use Holder::{GreyTithe, Home, Lattice};
    assert_eq!(holders, [Home, Lattice, Lattice, GreyTithe, Lattice, Lattice, Lattice, Lattice, GreyTithe]);
    assert_eq!(name_of("continent-1"), Some("The Lantern Sea"));
    assert_eq!(name_of("continent-4"), Some("The Sunscorch Coves"));
    assert_eq!(name_of("continent-9"), Some("The Rimeholt Deep"));
    assert_eq!(name_of("continent-10"), None);
}

#[test]
fn the_waters_border_exactly_as_measured() {
    let layout = world_layout();
    let waters = Waters::new(&layout);
    let named: Vec<[usize; 2]> = waters.borders().iter().map(|pair| pair.map(|index| index + 1)).collect();
    let expected = [
        [1, 2],
        [1, 3],
        [1, 4],
        [1, 5],
        [1, 8],
        [1, 9],
        [2, 5],
        [2, 6],
        [2, 9],
        [3, 7],
        [3, 8],
        [3, 9],
        [4, 5],
        [4, 8],
        [5, 6],
        [7, 8],
        [7, 9],
    ];
    assert_eq!(named, expected);
}

#[test]
fn water_at_agrees_with_a_brute_force_nearest_coast() {
    let waters = Waters::new(&world_layout());
    let mut random = Seeded::new(7);
    for _ in 0..2_000 {
        let point = [random.next() * FRAME_WIDTH_M as f64, random.next() * FRAME_HEIGHT_M as f64];
        let expected = brute_force(&waters, point);
        let found = waters.water_at(point);
        assert_eq!(found.map(|water| water.continent), expected.map(|(continent, _)| continent), "at {point:?}");
        if let (Some(nearest), Some((_, distance))) = (waters.nearest(point), expected) {
            assert_eq!(nearest.distance_squared, distance, "at {point:?}");
        }
    }
}

#[test]
fn just_offshore_each_port_city_is_its_own_island_water() {
    let layout = world_layout();
    let waters = Waters::new(&layout);
    for (index, continent) in layout.continents.iter().enumerate() {
        let path = format!("{}/../../content/world/land/{}.json", env!("CARGO_MANIFEST_DIR"), continent.id);
        let file: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        let centre = [file["city"]["centre"][0].as_f64().unwrap(), file["city"]["centre"][1].as_f64().unwrap()];
        assert!(waters.water_at(centre).is_none(), "{} stands on land", continent.id);
        let ring = waters.ring(index);
        let (corner, _) = (0..ring.len())
            .map(|i| {
                let (distance, fraction) = to_segment(centre, ring[i], ring[(i + 1) % ring.len()]);
                (i, (distance, fraction))
            })
            .min_by(|a, b| a.1.0.total_cmp(&b.1.0))
            .unwrap();
        let (_, fraction) = to_segment(centre, ring[corner], ring[(corner + 1) % ring.len()]);
        let (a, b) = (ring[corner], ring[(corner + 1) % ring.len()]);
        let coast = [a[0] + fraction * (b[0] - a[0]), a[1] + fraction * (b[1] - a[1])];
        let (away_x, away_y) = (coast[0] - centre[0], coast[1] - centre[1]);
        let length = (away_x * away_x + away_y * away_y).sqrt();
        let offshore = [coast[0] + 2_000.0 * away_x / length, coast[1] + 2_000.0 * away_y / length];
        assert_eq!(waters.water_at(offshore).map(|water| water.continent), Some(index), "off {}", continent.id);
    }
}

#[test]
fn every_point_of_sea_is_held_as_its_island_water_is_but_home_waters_past_their_reach() {
    let layout = world_layout();
    let waters = Waters::new(&layout);
    let grid = waters.grid(20_000.0).unwrap();
    let mut beyond = 0;
    for (cell, &byte) in grid.cells.iter().enumerate() {
        let middle = [((cell % grid.columns) as f64 + 0.5) * 20_000.0, ((cell / grid.columns) as f64 + 0.5) * 20_000.0];
        let Some(water) = waters.water_at(middle) else { continue };
        assert_eq!(usize::from(byte), water.continent, "a sea cell holds its water's index alone");
        let island = holder_of(&layout.continents[water.continent].id).unwrap();
        let out = waters.nearest(middle).unwrap().distance_squared.sqrt();
        let held = if island == Holder::Home && out > HOME_REACH_M { Holder::GreyTithe } else { island };
        beyond += usize::from(island == Holder::Home && out > HOME_REACH_M);
        assert_eq!(water.holder, held, "{out} m out");
    }
    assert!(beyond > 0, "the Lantern Sea has open sea past its reach");
}

#[test]
fn home_waters_reach_10_km_from_their_coast_and_the_grey_tithe_holds_the_sea_past_it() {
    let text = r#"{ "continents": [
        { "id": "continent-1", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }
    ], "isles": [] }"#;
    let waters = Waters::new(&crate::layout::parse(text).unwrap());
    let holder = |east: f64| waters.water_at([200_000.0 + east, 150_000.0]).map(|water| water.holder);
    assert_eq!(holder(2_000.0), Some(Holder::Home));
    assert_eq!(holder(HOME_REACH_M), Some(Holder::Home), "its edge is home");
    assert_eq!(holder(HOME_REACH_M + 1.0), Some(Holder::GreyTithe));
    assert_eq!(holder(300_000.0), Some(Holder::GreyTithe));
    assert_eq!(waters.holder(0), Holder::Home, "the water itself is still home");
}

#[test]
fn land_has_no_water() {
    let layout = world_layout();
    let waters = Waters::new(&layout);
    let mut random = Seeded::new(3);
    for (index, continent) in layout.continents.iter().enumerate() {
        let ring = waters.ring(index);
        let (west, east) =
            ring.iter().fold((f64::MAX, f64::MIN), |(least, most), point| (least.min(point[0]), most.max(point[0])));
        let (north, south) =
            ring.iter().fold((f64::MAX, f64::MIN), |(least, most), point| (least.min(point[1]), most.max(point[1])));
        let mut inland = 0;
        while inland < 50 {
            let point = [west + random.next() * (east - west), north + random.next() * (south - north)];
            if inside(ring, point) {
                assert_eq!(waters.water_at(point), None, "{point:?} is inland on {}", continent.id);
                inland += 1;
            }
        }
        for corner in ring {
            assert_eq!(waters.water_at(*corner), None, "the coast itself is land");
        }
    }
}

#[test]
fn the_grid_agrees_with_water_at_at_its_cell_middles() {
    let waters = Waters::new(&world_layout());
    let grid = waters.grid(48_000.0).unwrap();
    assert_eq!((grid.columns, grid.rows), (103, 64));
    for row in 0..grid.rows {
        for column in 0..grid.columns {
            let middle = [(column as f64 + 0.5) * 48_000.0, (row as f64 + 0.5) * 48_000.0];
            let expected = match waters.water_at(middle) {
                None => LAND_CELL,
                Some(water) => water.continent as u8,
            };
            assert_eq!(grid.cells[row * grid.columns + column], expected);
        }
    }
}

#[test]
fn the_held_map_grid_has_its_size() {
    let grid = Waters::new(&world_layout()).grid(4_800.0).unwrap();
    assert_eq!((grid.columns, grid.rows, grid.cells.len()), (1024, 640, 1024 * 640));
}

#[test]
fn a_point_outside_the_frame_still_finds_its_water() {
    let layout = world_layout();
    let waters = Waters::new(&layout);
    let point = [-50_000.0, -50_000.0];
    assert_eq!(waters.water_at(point).map(|water| water.continent), brute_force(&waters, point).map(|found| found.0));
    assert_eq!(Waters::new(&Layout::default()).water_at([0.0, 0.0]), None);
}

#[test]
fn a_point_nearest_a_corner_is_land_only_inside_the_corner() {
    let corner = |x: i64, y: i64| crate::geometry::Point::new(1_000_000 + x * 1_000, 1_000_000 + y * 1_000);
    let outline = vec![corner(0, 0), corner(100, 0), corner(100, 50), corner(50, 50), corner(50, 100), corner(0, 100)];
    let at = |x: f64, y: f64| [1_000_000.0 + x * 1_000.0, 1_000_000.0 + y * 1_000.0];
    for ring in [outline.clone(), outline.into_iter().rev().collect()] {
        let layout = Layout {
            continents: vec![crate::layout::Continent { id: "ell".to_owned(), outline: ring, climate: None }],
            isles: Vec::new(),
        };
        let waters = Waters::new(&layout);
        assert!(waters.water_at(at(101.0, -1.0)).is_some(), "beyond a corner bulging out is sea");
        assert!(waters.water_at(at(99.0, 1.0)).is_none(), "within a corner bulging out is land");
        assert!(waters.water_at(at(51.0, 51.0)).is_some(), "in the notch of a corner cut in is sea");
        assert!(waters.water_at(at(49.0, 49.0)).is_none(), "behind a corner cut in is land");
        for along in [101.0, 150.0] {
            assert!(waters.water_at(at(along, 0.0)).is_some(), "on the line running on from an edge is sea");
            assert!((waters.clearance(at(along, 0.0)) - (along - 100.0) * 1_000.0).abs() < 1e-6);
        }
        assert!(waters.water_at(at(50.0, 101.0)).is_some(), "past the cut-in corner's far edge is sea");
    }
}

#[test]
fn a_point_that_is_no_number_has_no_water() {
    let waters = Waters::new(&world_layout());
    for point in [[f64::NAN, f64::NAN], [f64::INFINITY, 0.0], [0.0, f64::NEG_INFINITY], [f64::NAN, 1_000_000.0]] {
        assert_eq!(waters.water_at(point), None, "{point:?}");
        assert_eq!(waters.clearance(point), 0.0, "{point:?}");
    }
}

#[test]
fn a_grid_of_no_size_is_refused() {
    let waters = Waters::new(&world_layout());
    for cell in [0.0, -4_800.0, f64::NAN, f64::INFINITY] {
        assert!(waters.grid(cell).is_none(), "{cell}");
    }
}

#[test]
fn isles_are_land_and_keep_their_own_clearance() {
    let mut layout = world_layout();
    let plain = Waters::new(&layout);
    let mut random = Seeded::new(13);
    let mut isles = Vec::new();
    while isles.len() < 40 {
        let centre = [random.next() * FRAME_WIDTH_M as f64, random.next() * FRAME_HEIGHT_M as f64];
        if plain.clearance(centre) > 60_000.0 {
            let radius = 2_000.0 + random.next() * 30_000.0;
            isles.push((centre, radius));
            layout.isles.push(crate::layout::Isle {
                id: format!("isle-{}", isles.len()),
                centre: crate::geometry::Point::new(centre[0] as i64, centre[1] as i64),
                radius_m: radius as i64,
                seed: 1,
                climate: None,
            });
        }
    }
    let waters = Waters::new(&layout);
    for _ in 0..2_000 {
        let point = [random.next() * FRAME_WIDTH_M as f64, random.next() * FRAME_HEIGHT_M as f64];
        let to_isle = layout
            .isles
            .iter()
            .map(|isle| {
                let (dx, dy) = (point[0] - isle.centre.x as f64, point[1] - isle.centre.y as f64);
                ((dx * dx + dy * dy).sqrt() - isle.radius_m as f64).max(0.0)
            })
            .fold(f64::INFINITY, f64::min);
        assert_eq!(waters.clearance(point), plain.clearance(point).min(to_isle), "at {point:?}");
        let expected = if to_isle == 0.0 { None } else { plain.water_at(point) };
        assert_eq!(waters.water_at(point), expected, "at {point:?}");
    }
    let (centre, _) = isles[0];
    assert_eq!(waters.water_at([centre[0].floor(), centre[1].floor()]), None, "inside an isle is land");
    for clear_m in [3_000.0, 25_000.0] {
        let points = grid_points(9_000.0);
        let one_by_one: Vec<bool> = points.iter().map(|&point| waters.clearance(point) >= clear_m).collect();
        assert_eq!(waters.clear_of_land(points.into_iter(), clear_m), one_by_one, "{clear_m} m clear of the isles");
    }
}

/// The points of a grid over the frame and a little past it, `step` apart, off the buckets' lines.
fn grid_points(step: f64) -> Vec<[f64; 2]> {
    let (columns, rows) = ((FRAME_WIDTH_M as f64 / step) as i64, (FRAME_HEIGHT_M as f64 / step) as i64);
    (-1..=rows + 1)
        .flat_map(|row| {
            (-1..=columns + 1).map(move |column| [(column as f64 + 0.37) * step, (row as f64 + 0.61) * step])
        })
        .collect()
}

#[test]
fn the_mask_of_clear_points_agrees_with_clearance_point_by_point() {
    let waters = Waters::new(&world_layout());
    let mut points = grid_points(7_000.0);
    points.extend([[f64::NAN, 0.0], [0.0, 0.0], [FRAME_WIDTH_M as f64, FRAME_HEIGHT_M as f64]]);
    for clear_m in [0.0, 3_000.0, 40_000.0] {
        let one_by_one: Vec<bool> = points.iter().map(|&point| waters.clearance(point) >= clear_m).collect();
        assert_eq!(waters.clear_of_land(points.iter().copied(), clear_m), one_by_one, "{clear_m} m clear");
    }
}

#[test]
fn crossing_or_nested_coasts_have_every_point_of_a_mask_measured() {
    let square = |left: i64, top: i64, side: i64| crate::layout::Continent {
        id: format!("square-{left}-{top}"),
        outline: [(0, 0), (side, 0), (side, side), (0, side)]
            .map(|(x, y)| crate::geometry::Point::new(left + x, top + y))
            .to_vec(),
        climate: None,
    };
    let crossing = Layout {
        continents: vec![square(400_000, 400_000, 900_000), square(800_000, 700_000, 900_000)],
        ..Layout::default()
    };
    let nested = Layout {
        continents: vec![square(400_000, 400_000, 1_600_000), square(800_000, 800_000, 300_000)],
        ..Layout::default()
    };
    for layout in [crossing, nested] {
        let waters = Waters::new(&layout);
        assert!(!waters.coasts_apart());
        let points = grid_points(30_000.0);
        let one_by_one: Vec<bool> = points.iter().map(|&point| waters.clearance(point) >= 3_000.0).collect();
        assert_eq!(waters.clear_of_land(points.into_iter(), 3_000.0), one_by_one);
    }
    assert!(Waters::new(&world_layout()).coasts_apart(), "the world's coasts are apart, as its check holds them");
}

#[test]
fn sea_off_a_sharp_corner_between_uneven_edges_is_sea() {
    let corner = |x: i64, y: i64| crate::geometry::Point::new(1_000_000 + x * 1_000, 1_000_000 + y * 1_000);
    let outline = vec![corner(0, 0), corner(100, 0), corner(866, 500)];
    for ring in [outline.clone(), outline.into_iter().rev().collect()] {
        let layout = Layout {
            continents: vec![crate::layout::Continent { id: "spit".to_owned(), outline: ring, climate: None }],
            isles: Vec::new(),
        };
        let waters = Waters::new(&layout);
        // 10 km out from the 30-degree corner, at 240 degrees: behind the corner, where only the corner is nearest.
        let point = [1_000_000.0 - 5_000.0, 1_000_000.0 - 8_660.254];
        assert!(waters.water_at(point).is_some(), "sea off the sharp corner");
        assert!((waters.clearance(point) - 10_000.0).abs() < 1.0);
    }
}
