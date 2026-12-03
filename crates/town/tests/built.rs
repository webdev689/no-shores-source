//! A grown town's buildings, footings, yards and settlement kinds, on made-up ground. Every check reads the grower's
//! own output and the ground it was given, never the grower's helpers; each holds for every building, not a share.

use town::districts::District;
use town::grown::{Building, Footing, Front, SquareKind, StandKind, Town, WayKind, grow};
use town::looks::Look;
use town::site::{Area, CLOSE, Land, Reach, Settlement, Site};

const RISE: f64 = 0.15;

fn slope() -> impl Land {
    (|_x: f64, y: f64| RISE * y, |_x: f64, _y: f64| false)
}

fn slope_and_lake() -> impl Land {
    (|_x: f64, y: f64| RISE * y, |x: f64, _y: f64| x > 70.0)
}

/// A bumpy hillside: the ground under a building spans more than a plinth's 0.6 m in places.
fn bumps() -> impl Land {
    (|x: f64, y: f64| 0.2 * y + 3.0 * libm::sin(x / 9.0) * libm::cos(y / 11.0), |_x: f64, _y: f64| false)
}

/// A steep hillside, bumped: plots whose ground spans past a podium's.
fn steep() -> impl Land {
    (|x: f64, y: f64| 0.3 * y + 3.0 * libm::sin(x / 9.0) * libm::cos(y / 11.0), |_x: f64, _y: f64| false)
}

fn site(kind: Settlement, seed: u32) -> Site {
    Site {
        centre: [0.0, 0.0],
        reach: Reach::Radius(170.0),
        ways_in: vec![[0.0, -170.0], [-170.0, 0.0], [120.0, 120.0]],
        heart: Area { low: [-15.0, -15.0], high: [15.0, 15.0] },
        heads: Vec::new(),
        keep_off: vec![Area { low: [-60.0, 30.0], high: [-35.0, 55.0] }],
        seed,
        kind,
        look: Look::Temperate,
        harbour: None,
        built: CLOSE,
    }
}

/// A small place: two ways in, a little heart.
fn small(kind: Settlement, seed: u32) -> Site {
    Site {
        centre: [0.0, 0.0],
        reach: Reach::Radius(90.0),
        ways_in: vec![[0.0, -90.0], [0.0, 90.0]],
        heart: Area { low: [-12.0, -12.0], high: [12.0, 12.0] },
        heads: Vec::new(),
        keep_off: vec![],
        ..site(kind, seed)
    }
}

/// A market at the heart, a temple quarter to the west, homes to the east.
fn district(point: [f64; 2]) -> District {
    if length(point[0], point[1]) < 70.0 {
        District::Market
    } else if point[0] < 0.0 {
        District::Temple
    } else {
        District::Residential
    }
}

fn length(across: f64, down: f64) -> f64 {
    (across * across + down * down).sqrt()
}

fn town(land: &impl Land) -> Town {
    grow(&site(Settlement::Town, 11), land, district)
}

fn village(kind: Settlement, land: &impl Land) -> Town {
    grow(&small(kind, 5), land, |_| District::Residential)
}

/// The unit way a building's door looks: its plan's -z turned by its yaw.
fn facing(building: &Building) -> [f64; 2] {
    facing_yaw(building.yaw)
}

/// The unit way a model's -z looks, turned by a yaw.
fn facing_yaw(yaw: f64) -> [f64; 2] {
    let turn = yaw.to_radians();
    [-libm::sin(turn), libm::cos(turn)]
}

/// A market's stalls: a counter, a canopy and carts.
const STALLS: [u32; 5] = [41126, 41002, 41214, 41239, 41241];

/// The nearest point of a way's middle to a point, and the distance.
fn nearest(points: &[[f64; 3]], at: [f64; 2]) -> ([f64; 2], f64) {
    let mut best = ([0.0, 0.0], f64::INFINITY);
    for pair in points.windows(2) {
        let ([ax, ay, _], [bx, by, _]) = (pair[0], pair[1]);
        let (dx, dy) = (bx - ax, by - ay);
        let span = dx * dx + dy * dy;
        let share = if span > 0.0 { (((at[0] - ax) * dx + (at[1] - ay) * dy) / span).clamp(0.0, 1.0) } else { 0.0 };
        let point = [ax + dx * share, ay + dy * share];
        let distance = length(at[0] - point[0], at[1] - point[1]);
        if distance < best.1 {
            best = (point, distance);
        }
    }
    best
}

fn segment_gap(ring: &[[f64; 2]; 4], points: &[[f64; 3]]) -> f64 {
    lattice(ring, 1.0).into_iter().map(|at| nearest(points, at).1).fold(f64::INFINITY, f64::min)
}

/// Points over a ring of four, its corners and edges included, at most `step` apart.
fn lattice(ring: &[[f64; 2]; 4], step: f64) -> Vec<[f64; 2]> {
    let [first, second, _, last] = *ring;
    let count = |to: [f64; 2]| (length(to[0] - first[0], to[1] - first[1]) / step).ceil() as usize + 1;
    let (deep, wide) = (count(second), count(last));
    let mut out = Vec::new();
    for i in 0..deep {
        for j in 0..wide {
            let (a, b) = (i as f64 / (deep - 1) as f64, j as f64 / (wide - 1) as f64);
            out.push([
                first[0] + (second[0] - first[0]) * a + (last[0] - first[0]) * b,
                first[1] + (second[1] - first[1]) * a + (last[1] - first[1]) * b,
            ]);
        }
    }
    out
}

/// A rectangle's ring drawn in by `by` metres each side.
fn inset(ring: &[[f64; 2]; 4], by: f64) -> [[f64; 2]; 4] {
    let centre = [ring.iter().map(|at| at[0]).sum::<f64>() / 4.0, ring.iter().map(|at| at[1]).sum::<f64>() / 4.0];
    let unit = |from: [f64; 2], to: [f64; 2]| {
        let length = length(to[0] - from[0], to[1] - from[1]);
        [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    };
    let (deep, wide) = (unit(ring[0], ring[1]), unit(ring[0], ring[3]));
    ring.map(|corner| {
        let sign = |axis: [f64; 2]| ((centre[0] - corner[0]) * axis[0] + (centre[1] - corner[1]) * axis[1]).signum();
        let (a, b) = (sign(deep), sign(wide));
        [corner[0] + (deep[0] * a + wide[0] * b) * by, corner[1] + (deep[1] * a + wide[1] * b) * by]
    })
}

fn inside(ring: &[[f64; 2]; 4], at: [f64; 2]) -> bool {
    let side = |k: usize| {
        let (from, to) = (ring[k], ring[(k + 1) % 4]);
        (to[0] - from[0]) * (at[1] - from[1]) - (to[1] - from[1]) * (at[0] - from[0])
    };
    let sides = [side(0), side(1), side(2), side(3)];
    sides.iter().all(|&value| value >= -1e-6) || sides.iter().all(|&value| value <= 1e-6)
}

fn overlap(first: &[[f64; 2]; 4], second: &[[f64; 2]; 4]) -> bool {
    lattice(first, 0.5).into_iter().any(|at| inside(second, at) && !on_edge(second, at))
        || lattice(second, 0.5).into_iter().any(|at| inside(first, at) && !on_edge(first, at))
}

fn on_edge(ring: &[[f64; 2]; 4], at: [f64; 2]) -> bool {
    (0..4).any(|k| {
        nearest(&[[ring[k][0], ring[k][1], 0.0], [ring[(k + 1) % 4][0], ring[(k + 1) % 4][1], 0.0]], at).1 < 0.01
    })
}

fn every_town() -> Vec<(&'static str, Town)> {
    let mut towns = vec![("town", town(&slope())), ("lakeside", town(&slope_and_lake())), ("bumps", town(&bumps()))];
    for (name, kind) in [
        ("hamlet", Settlement::Hamlet),
        ("farm", Settlement::Farm),
        ("keep", Settlement::Keep),
        ("graveyard", Settlement::Graveyard),
        ("shrine", Settlement::Shrine),
    ] {
        towns.push((name, village(kind, &slope())));
    }
    towns
}

#[test]
fn every_door_stands_within_4_5_m_of_its_way_s_edge_and_faces_it() {
    for (name, town) in every_town() {
        let fronting: Vec<&Building> =
            town.buildings.iter().filter(|building| matches!(building.front, Front::Way(_))).collect();
        let least = match name {
            "town" | "lakeside" | "bumps" => 10,
            "hamlet" => 4,
            _ => 1,
        };
        assert!(fronting.len() >= least, "{name}: {} buildings front a way", fronting.len());
        for building in fronting {
            let Front::Way(way) = building.front else { unreachable!() };
            let way = &town.ways[way];
            let door = [building.door[0], building.door[1]];
            let (point, distance) = nearest(&way.points, door);
            assert!(distance - way.width / 2.0 <= 4.5 + 0.01, "{name}: a door {distance} m from its way: {building:?}");
            let toward = [(point[0] - door[0]) / distance, (point[1] - door[1]) / distance];
            let look = facing(building);
            assert!(
                look[0] * toward[0] + look[1] * toward[1] > 0.7,
                "{name}: a door turned from its way: {building:?}"
            );
        }
    }
}

#[test]
fn a_building_s_yaw_follows_its_plot_at_any_angle() {
    let town = town(&bumps());
    assert!(town.buildings.iter().any(|building| building.yaw % 90.0 > 1.0), "every building squared to the compass");
}

#[test]
fn no_building_stands_on_water_on_a_way_or_on_another_s_walls() {
    let land = slope_and_lake();
    for (name, town) in every_town() {
        for (number, building) in town.buildings.iter().enumerate() {
            assert!(
                lattice(&building.corners, 1.0).iter().all(|at| !land.wet(at[0], at[1]) || name != "lakeside"),
                "{name}: on water"
            );
            // a terrace's buildings share their side walls, their boxes' open ground over each other's
            let terraced: Vec<usize> = town.terraces.iter().flatten().copied().collect();
            let walls = |at: usize| {
                let building = &town.buildings[at];
                let by = if terraced.contains(&at) { town::standing::side_inset(building.plan) + 0.02 } else { 0.0 };
                inset(&building.corners, by)
            };
            for way in &town.ways {
                assert!(
                    segment_gap(&building.corners, &way.points) >= way.width / 2.0,
                    "{name}: on a way: {building:?}"
                );
            }
            for (other, standing) in town.buildings.iter().enumerate().skip(number + 1) {
                assert!(!overlap(&walls(number), &walls(other)), "{name}: {building:?} on {standing:?}");
            }
        }
    }
}

#[test]
fn a_market_s_shops_face_its_square() {
    // a market wants gentle ground: on the 0.15 slope its shops' sills stand too far over its level for stairs
    let town = town(&(|_x: f64, y: f64| 0.05 * y, |_x: f64, _y: f64| false));
    let markets: Vec<usize> =
        (0..town.squares.len()).filter(|&at| town.squares[at].kind == SquareKind::Market).collect();
    assert!(!markets.is_empty(), "no market square");
    for market in markets {
        let ring = town.squares[market].ring;
        let middle = [ring.iter().map(|at| at[0]).sum::<f64>() / 4.0, ring.iter().map(|at| at[1]).sum::<f64>() / 4.0];
        let shops: Vec<&Building> =
            town.buildings.iter().filter(|building| building.front == Front::Square(market)).collect();
        assert!(shops.len() >= 3, "{} shops round the square", shops.len());
        for shop in shops {
            assert!(shop.kind.starts_with("shop:"), "{shop:?}");
            let door = [shop.door[0], shop.door[1]];
            let edge = lattice(&ring, 0.5).into_iter().map(|at| length(at[0] - door[0], at[1] - door[1]));
            assert!(edge.fold(f64::INFINITY, f64::min) <= 4.5, "a shop's door far from its square: {shop:?}");
            let toward = [middle[0] - door[0], middle[1] - door[1]];
            let look = facing(shop);
            assert!(look[0] * toward[0] + look[1] * toward[1] > 0.0, "a shop turned from its square: {shop:?}");
        }
        let stalls: Vec<_> = town.props.iter().filter(|prop| STALLS.contains(&prop.model)).collect();
        assert!(stalls.len() >= 4, "{} stalls in the square", stalls.len());
        assert!(town.props.iter().any(|prop| [43202, 43204].contains(&prop.model)), "no well");
        for stall in stalls {
            assert!(inside(&ring, [stall.at[0], stall.at[1]]), "a stall outside its square: {stall:?}");
            let look = facing_yaw(stall.yaw);
            let toward = [middle[0] - stall.at[0], middle[1] - stall.at[1]];
            assert!(look[0] * toward[0] + look[1] * toward[1] > 0.0, "a stall turned out: {stall:?}");
        }
    }
}

#[test]
fn a_coven_s_doors_face_its_clearing() {
    let town = village(Settlement::Coven, &slope());
    let huts: Vec<&Building> = town.buildings.iter().filter(|building| building.front == Front::Clearing).collect();
    assert!(huts.len() >= 4, "{} huts", huts.len());
    let clearing = town.squares.iter().find(|square| square.kind == SquareKind::Clearing).expect("a clearing");
    let middle = [
        clearing.ring.iter().map(|at| at[0]).sum::<f64>() / 4.0,
        clearing.ring.iter().map(|at| at[1]).sum::<f64>() / 4.0,
    ];
    for hut in huts {
        let toward = [middle[0] - hut.door[0], middle[1] - hut.door[1]];
        let length = length(toward[0], toward[1]);
        let look = facing(hut);
        assert!((look[0] * toward[0] + look[1] * toward[1]) / length > 0.95, "a hut's door turned out: {hut:?}");
    }
}

#[test]
fn a_farm_s_fields_are_fenced_on_all_four_sides() {
    let town = village(Settlement::Farm, &slope());
    let kinds: Vec<&str> = town.buildings.iter().map(|building| building.kind.as_str()).collect();
    assert!(kinds.contains(&"farmhouse") && kinds.contains(&"barn"), "{kinds:?}");
    let fields: Vec<_> = town.squares.iter().filter(|square| square.kind == SquareKind::Field).collect();
    assert!(!fields.is_empty(), "no field");
    // Each fence piece runs 3.2 m along its model's z, from -1.192 to 2.008.
    let pieces: Vec<([f64; 2], [f64; 2])> = town
        .props
        .iter()
        .filter(|prop| [41206, 41207].contains(&prop.model))
        .map(|prop| {
            let turn = prop.yaw.to_radians();
            let along = [libm::sin(turn), -libm::cos(turn)];
            let ends = |z: f64| [prop.at[0] + along[0] * z, prop.at[1] + along[1] * z];
            (ends(-1.192), ends(2.008))
        })
        .collect();
    for field in fields {
        for k in 0..4 {
            let (from, to) = (field.ring[k], field.ring[(k + 1) % 4]);
            let length = length(to[0] - from[0], to[1] - from[1]);
            let steps = (length / 0.5) as usize;
            for step in 0..=steps {
                let share = step as f64 / steps as f64;
                let at = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
                let fenced = pieces.iter().any(|&(a, b)| nearest(&[[a[0], a[1], 0.0], [b[0], b[1], 0.0]], at).1 < 0.3);
                assert!(fenced, "a field's side {k} open at {at:?}");
            }
        }
    }
}

#[test]
fn footings_keep_to_a_plinth_s_0_6_m_and_a_podium_s_6_m() {
    let land = steep();
    let town = town(&land);
    let podiums: Vec<_> = town.stands.iter().filter(|stand| stand.kind == StandKind::Podium).collect();
    assert!(!podiums.is_empty(), "no podium on bumpy ground");
    assert!(podiums.iter().all(|stand| stand.size[2] <= 6.0), "a podium past 6 m");
    for building in &town.buildings {
        // its walls stand 0.4 m in from its box, which takes in its eaves' open ground
        let heights: Vec<f64> =
            lattice(&inset(&building.corners, 0.4), 0.5).iter().map(|at| land.height(at[0], at[1])).collect();
        let (low, high) =
            (heights.iter().copied().fold(f64::MAX, f64::min), heights.iter().copied().fold(f64::MIN, f64::max));
        assert!(high - low <= 6.0 + 0.05, "a building over {} m of ground", high - low);
        assert!(
            (building.at[2] - (high - 0.15)).abs() < 0.1,
            "a floor off the highest ground less 0.15 m: {building:?}"
        );
        let floor_over = |low: f64| building.at[2] - low;
        match building.footing {
            Footing::Plinth { low } => assert!(floor_over(low) <= 0.6, "a plinth {} m high", floor_over(low)),
            Footing::Podium { low } => assert!(floor_over(low) <= 6.0, "a podium {} m high", floor_over(low)),
        }
    }
}

#[test]
fn stairs_climb_from_a_sill_more_than_0_4_m_off_the_land_and_end_on_the_land_short_of_their_edge() {
    let land = bumps();
    // a market wants gentle ground, though not level: its square's ground falls across it
    let gentle = (|_x: f64, y: f64| 0.07 * y, |_x: f64, _y: f64| false);
    let mut fronts = std::collections::BTreeMap::new();
    for (town, land) in [(town(&land), &land as &dyn Land), (town(&gentle), &gentle as &dyn Land)] {
        for (front, count) in stairs_on_the_land(&town, land) {
            *fronts.entry(front).or_insert(0) += count;
        }
    }
    for front in ["road", "street", "square"] {
        assert!(fronts.get(front).copied().unwrap_or(0) > 0, "no stairs before a {front}: {fronts:?}");
    }
}

/// Checks each building's stairs against the land, and counts the stairs before each kind of edge.
fn stairs_on_the_land(town: &Town, land: &dyn Land) -> Vec<(&'static str, usize)> {
    let stairs: Vec<_> = town.stands.iter().filter(|stand| stand.kind == StandKind::Stairs).collect();
    let mut counts = vec![("road", 0), ("street", 0), ("lane", 0), ("square", 0), ("clearing", 0)];
    for building in &town.buildings {
        let door = [building.door[0], building.door[1]];
        let off = building.door[2] - land.height(door[0], door[1]);
        let look = facing(building);
        // its own stairs: on its door's line, before it
        let own = stairs.iter().find(|stand| {
            let (across, out) = (stand.at[0] - door[0], stand.at[1] - door[1]);
            (across * look[0] + out * look[1] - stand.size[1] / 2.0).abs() < 0.05
                && (across * look[1] - out * look[0]).abs() < 0.05
        });
        if (off.abs() - 0.4).abs() > 0.02 {
            assert_eq!(own.is_some(), off.abs() > 0.4, "a sill {off} m off the land at its door: {building:?}");
        }
        let Some(stand) = own else { continue };
        let foot = [door[0] + look[0] * stand.size[1], door[1] + look[1] * stand.size[1]];
        let foot_height =
            if (stand.at[2] - building.door[2]).abs() < 0.015 { stand.at[2] + stand.size[2] } else { stand.at[2] };
        let ground = land.height(foot[0], foot[1]);
        assert!((foot_height - ground).abs() <= 0.02, "stairs' foot {foot_height} on land {ground}: {stand:?}");
        let front = match building.front {
            Front::Way(way) => match town.ways[way].kind {
                WayKind::Road => "road",
                WayKind::Street => "street",
                WayKind::Lane => "lane",
            },
            Front::Square(_) => "square",
            Front::Clearing => "clearing",
        };
        counts.iter_mut().find(|(name, _)| *name == front).expect("a front").1 += 1;
    }
    for stand in &stairs {
        let turn = stand.turn.to_radians();
        let look = [-libm::sin(turn), libm::cos(turn)];
        let foot = [stand.at[0] + look[0] * stand.size[1] / 2.0, stand.at[1] + look[1] * stand.size[1] / 2.0];
        for way in &town.ways {
            assert!(nearest(&way.points, foot).1 >= way.width / 2.0, "stairs end on a way: {stand:?}");
        }
        let top = [stand.at[0] - look[0] * stand.size[1] / 2.0, stand.at[1] - look[1] * stand.size[1] / 2.0];
        // another's ground: its own box takes in the open ground before its door
        for building in
            town.buildings.iter().filter(|building| length(building.door[0] - top[0], building.door[1] - top[1]) > 0.05)
        {
            assert!(!inside(&building.corners, foot) || on_edge(&building.corners, foot), "stairs end in a building");
        }
    }
    counts
}

#[test]
fn a_hamlet_s_spine_joins_its_ways_in() {
    let site = small(Settlement::Hamlet, 5);
    let town = village(Settlement::Hamlet, &slope());
    let spine = &town.ways[0];
    assert_eq!(spine.kind, WayKind::Street);
    let (first, last) = (spine.points[0], spine.points[spine.points.len() - 1]);
    assert!(length(first[0] - site.ways_in[0][0], first[1] - site.ways_in[0][1]) < 1.0, "{first:?}");
    assert!(length(last[0] - site.ways_in[1][0], last[1] - site.ways_in[1][1]) < 1.0, "{last:?}");
    assert!(spine.points.iter().any(|point| site.heart.contains([point[0], point[1]])), "the spine misses the green");
    let kinds: Vec<&str> = town.buildings.iter().map(|building| building.kind.as_str()).collect();
    assert!(kinds.contains(&"tavern") && kinds.iter().any(|kind| kind.starts_with("shop:")), "{kinds:?}");
    assert!(kinds.contains(&"temple") || kinds.contains(&"chapel"), "{kinds:?}");
    assert!(town.squares.iter().any(|square| square.kind == SquareKind::Green), "no green");
    assert!(town.props.iter().any(|prop| [43202, 43204].contains(&prop.model)), "no well");
    // The green's middle is open ground: its well's ground, turned as it stands, keeps 2 m off it.
    let centre = [(site.heart.low[0] + site.heart.high[0]) / 2.0, (site.heart.low[1] + site.heart.high[1]) / 2.0];
    for well in town.props.iter().filter(|prop| [43202, 43204].contains(&prop.model)) {
        let foot = town::props::foot_of(well.model);
        let (sine, cosine) = land::exact::sin_cos(well.yaw.to_radians());
        let off = [centre[0] - well.at[0], centre[1] - well.at[1]];
        let local = [off[0] * cosine + off[1] * sine, off[0] * sine - off[1] * cosine];
        let gap = |value: f64, [low, high]: [f64; 2]| (low - value).max(value - high).max(0.0);
        assert!(length(gap(local[0], foot.x), gap(local[1], foot.z)) >= 2.0, "a well on the green's middle: {well:?}");
    }
}

#[test]
fn density_thins_toward_the_reach() {
    // homes alone, so no market square takes plots near the heart
    let town = grow(&site(Settlement::Town, 11), &slope(), |_| District::Residential);
    let reach = 170.0;
    let share = |near: bool| {
        let plots: Vec<_> = town
            .plots
            .iter()
            .filter(|plot| {
                (length(plot.front[0], plot.front[1]) < reach / 2.0) == near
                    && town.ways[plot.way].kind != WayKind::Road
            })
            .collect();
        let built = plots
            .iter()
            .filter(|plot| {
                town.buildings.iter().any(|building| inside(&plot.corners, [building.at[0], building.at[1]]))
            })
            .count();
        built as f64 / plots.len() as f64
    };
    let (inner, outer) = (share(true), share(false));
    assert!(inner > outer + 0.1, "built {inner} near the heart, {outer} toward the reach");
}

#[test]
fn graves_lie_in_rows_along_the_contour_behind_their_chapel() {
    let town = village(Settlement::Graveyard, &slope());
    let chapel = town.buildings.iter().find(|building| building.kind == "chapel").expect("a chapel");
    let graves: Vec<_> = town.props.iter().filter(|prop| GRAVES.contains(&prop.model)).collect();
    assert!(graves.len() >= 10, "{} graves", graves.len());
    let look = facing(chapel);
    for grave in &graves {
        let behind = (grave.at[0] - chapel.at[0]) * look[0] + (grave.at[1] - chapel.at[1]) * look[1];
        assert!(behind < 0.0, "a grave before its chapel: {grave:?}");
        // a row runs along the contour: a neighbour within 3 m on the same height
        let row = graves.iter().any(|other| {
            other.at != grave.at
                && length(other.at[0] - grave.at[0], other.at[1] - grave.at[1]) < 3.0
                && (RISE * other.at[1] - RISE * grave.at[1]).abs() < 0.05
        });
        assert!(row, "a grave alone off its row: {grave:?}");
    }
}

const GRAVES: [u32; 10] = [43076, 43101, 43073, 43061, 43074, 43102, 43059, 43054, 43051, 43108];

#[test]
fn a_keep_s_yard_lies_inside_its_curtain_wall() {
    let town = village(Settlement::Keep, &slope());
    let tower = town.buildings.iter().find(|building| building.kind == "tower").expect("a tower");
    let walls: Vec<_> = town.stands.iter().filter(|stand| stand.kind == StandKind::Wall).collect();
    assert!(walls.len() >= 8, "{} wall pieces", walls.len());
    let reach = walls.iter().map(|wall| length(wall.at[0] - tower.at[0], wall.at[1] - tower.at[1])).fold(0.0, f64::max);
    let path = &town.ways[0];
    for wall in &walls {
        assert!(nearest(&path.points, [wall.at[0], wall.at[1]]).1 > path.width / 2.0, "a wall piece on its path");
    }
    let yard: Vec<_> = town.props.iter().collect();
    assert!(yard.len() >= 3, "{} yard pieces", yard.len());
    for prop in yard {
        let out = length(prop.at[0] - tower.at[0], prop.at[1] - tower.at[1]);
        assert!(out < reach, "a yard piece outside its curtain: {prop:?}");
        assert!(!inside(&tower.corners, [prop.at[0], prop.at[1]]), "a yard piece in its tower");
    }
}

#[test]
fn a_cave_grows_no_town() {
    let town = village(Settlement::Cave, &slope());
    assert!(town.ways.is_empty() && town.buildings.is_empty() && town.props.is_empty());
}

#[test]
fn a_ruin_lies_in_broken_stones() {
    let town = village(Settlement::Ruin, &slope());
    assert!(town.buildings.is_empty());
    assert!(town.props.len() >= 6, "{} stones", town.props.len());
}

#[test]
fn each_way_side_s_run_of_plots_is_a_quarter() {
    let town = town(&slope());
    assert!(!town.quarters.is_empty());
    let mut counted = 0;
    for quarter in &town.quarters {
        let [low, high] = quarter.bounds;
        assert!(
            low[0] <= quarter.at[0] && quarter.at[0] <= high[0] && low[1] <= quarter.at[1] && quarter.at[1] <= high[1]
        );
        for &building in &quarter.buildings {
            let at = town.buildings[building].at;
            assert!(
                low[0] - 0.01 <= at[0] && at[0] <= high[0] + 0.01 && low[1] - 0.01 <= at[1] && at[1] <= high[1] + 0.01
            );
        }
        counted += quarter.buildings.len();
    }
    assert_eq!(counted, town.buildings.len(), "a building in no quarter, or in two");
}

#[test]
fn the_same_site_and_seed_grow_the_same_buildings() {
    let (first, again) = (town(&bumps()), town(&bumps()));
    assert_eq!(first, again);
    assert_ne!(first.buildings, grow(&site(Settlement::Town, 12), &bumps(), district).buildings);
    let hundredths = |value: f64| (value * 100.0 - (value * 100.0).round()).abs() < 1e-6;
    for building in &first.buildings {
        let numbers =
            building.at.iter().chain(&building.door).chain(building.corners.iter().flatten()).chain([&building.yaw]);
        assert!(numbers.copied().all(hundredths), "{building:?}");
    }
    for stand in &first.stands {
        assert!(stand.at.iter().chain(&stand.size).chain([&stand.turn]).copied().all(hundredths), "{stand:?}");
    }
    for prop in &first.props {
        assert!(prop.at.iter().chain([&prop.yaw]).copied().all(hundredths), "{prop:?}");
    }
}

#[test]
fn warehouses_stand_by_the_harbour() {
    let harbour = [60.0, -60.0];
    let site = Site { harbour: Some(harbour), ..site(Settlement::Town, 11) };
    let town = grow(&site, &slope(), district);
    let warehouses: Vec<_> = town.buildings.iter().filter(|building| building.kind == "warehouse").collect();
    assert!(!warehouses.is_empty(), "no warehouse by the harbour");
    let nearest =
        town.buildings.iter().map(|building| length(building.at[0] - harbour[0], building.at[1] - harbour[1]));
    let nearest = nearest.fold(f64::INFINITY, f64::min);
    for warehouse in warehouses {
        let out = length(warehouse.at[0] - harbour[0], warehouse.at[1] - harbour[1]);
        assert!(out < nearest + 60.0, "a warehouse {out} m from the harbour, the nearest building {nearest} m");
    }
}

#[test]
fn each_prop_s_ground_is_the_forged_prop_s() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let text = std::fs::read_to_string(root.join("content/forged/props.json")).expect("the forged props");
    let table: serde_json::Value = serde_json::from_str(&text).expect("the forged props parse");
    for &(model, foot) in town::props::FEET {
        let prop = &table[model.to_string()];
        let (least, most) = (&prop["min"], &prop["max"]);
        let at = |value: &serde_json::Value, k: usize| value[k].as_f64().expect("a number");
        assert_eq!([at(least, 0), at(most, 0)], foot.x, "{model}'s x");
        assert_eq!([at(least, 2), at(most, 2)], foot.z, "{model}'s z");
        // a well stands at the ground, its shaft under it; every other prop on its foot
        let low = if model == 43204 { 0.0 } else { at(least, 1) };
        assert_eq!(low, foot.low, "{model}'s foot");
    }
}
