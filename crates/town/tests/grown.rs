//! The grower on made-up ground: a plain slope, a slope with a lake, and a counting ground. Every check reads the
//! grower's own output and the ground it was given, never the grower's helpers.

use std::cell::Cell;

use town::districts::District;
use town::grown::{Plot, Town, Way, WayKind, grow};
use town::looks::Look;
use town::site::{Area, CLOSE, Land, Reach, Settlement, Site};

/// Ground rising 0.15 northward (y up), with no water: its contour runs east and west.
const RISE: f64 = 0.15;

fn slope() -> impl Land {
    (|_x: f64, y: f64| RISE * y, |_x: f64, _y: f64| false)
}

/// The same slope with a lake over everything east of x = 70.
fn slope_and_lake() -> impl Land {
    (|_x: f64, y: f64| RISE * y, |x: f64, _y: f64| x > 70.0)
}

fn site(seed: u32) -> Site {
    Site {
        centre: [0.0, 0.0],
        reach: Reach::Radius(170.0),
        ways_in: vec![[0.0, -170.0], [-170.0, 0.0], [120.0, 120.0]],
        heart: Area { low: [-15.0, -15.0], high: [15.0, 15.0] },
        heads: Vec::new(),
        keep_off: vec![Area { low: [-60.0, 30.0], high: [-35.0, 55.0] }],
        seed,
        kind: Settlement::Town,
        look: Look::Temperate,
        harbour: None,
        built: CLOSE,
    }
}

fn district(point: [f64; 2]) -> District {
    if point[0] > 0.0 { District::Noble } else { District::Market }
}

fn grown(land: &impl Land) -> Town {
    grow(&site(11), land, district)
}

fn length(across: f64, down: f64) -> f64 {
    (across * across + down * down).sqrt()
}

fn distance_to_line(points: &[[f64; 3]], at: [f64; 2]) -> f64 {
    let mut best = f64::INFINITY;
    for pair in points.windows(2) {
        let ([ax, ay, _], [bx, by, _]) = (pair[0], pair[1]);
        let (dx, dy) = (bx - ax, by - ay);
        let span = dx * dx + dy * dy;
        let share = if span > 0.0 { (((at[0] - ax) * dx + (at[1] - ay) * dy) / span).clamp(0.0, 1.0) } else { 0.0 };
        best = best.min(length(at[0] - ax - dx * share, at[1] - ay - dy * share));
    }
    best
}

/// Points over a plot's rectangle, its corners and edges included: `count` a side.
fn over(plot: &Plot, count: usize) -> Vec<[f64; 2]> {
    let [first, second, _, last] = plot.corners;
    let mut out = Vec::new();
    for i in 0..count {
        for j in 0..count {
            let (along, back) = (i as f64 / (count - 1) as f64, j as f64 / (count - 1) as f64);
            out.push([
                first[0] + (second[0] - first[0]) * along + (last[0] - first[0]) * back,
                first[1] + (second[1] - first[1]) * along + (last[1] - first[1]) * back,
            ]);
        }
    }
    out
}

/// Whether a point lies strictly inside a plot's rectangle (a convex ring either way round).
fn inside(plot: &Plot, at: [f64; 2]) -> bool {
    let sides: Vec<f64> = (0..4)
        .map(|k| {
            let (from, to) = (plot.corners[k], plot.corners[(k + 1) % 4]);
            (to[0] - from[0]) * (at[1] - from[1]) - (to[1] - from[1]) * (at[0] - from[0])
        })
        .collect();
    sides.iter().all(|&side| side > 1e-6) || sides.iter().all(|&side| side < -1e-6)
}

#[test]
fn streets_on_a_slope_run_within_30_degrees_of_its_contour() {
    let town = grown(&slope());
    let mut checked = 0;
    for way in town.ways.iter().filter(|way| way.kind != WayKind::Road) {
        // The first step leaves its parent square to it; from the second on a street has turned to the contour.
        for pair in way.points.windows(2).skip(1) {
            let (dx, dy) = (pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
            let off = libm::atan2(dy.abs(), dx.abs()).to_degrees();
            assert!(off <= 30.0, "a {:?} runs {off:.1} degrees off the contour", way.kind);
            checked += 1;
        }
    }
    assert!(checked > 20, "only {checked} street steps were grown");
}

/// The slope steepening to 0.5 north of y = 60: steeper than any way may climb straight up.
fn slope_and_scarp() -> impl Land {
    (|_x: f64, y: f64| RISE * y + 0.35 * (y - 60.0).max(0.0), |_x: f64, _y: f64| false)
}

#[test]
fn no_way_climbs_steeper_than_its_kind() {
    assert_climbs_within_its_kind(&grown(&slope()), &[WayKind::Road, WayKind::Street, WayKind::Lane]);
}

/// A road in over ground steeper everywhere than a road may climb takes the least climbing way there is, so on the
/// scarp only the streets and lanes are held to their steepest: they stop where the next step would climb past it.
#[test]
fn no_street_or_lane_climbs_steeper_than_its_kind_on_a_scarp() {
    let town = grown(&slope_and_scarp());
    let on_scarp =
        |way: &&town::grown::Way| way.kind != WayKind::Road && way.points.iter().any(|point| point[1] > 60.0);
    assert!(town.ways.iter().filter(on_scarp).count() >= 3, "too few streets reach the scarp to test it");
    assert_climbs_within_its_kind(&town, &[WayKind::Street, WayKind::Lane]);
}

fn assert_climbs_within_its_kind(town: &Town, kinds: &[WayKind]) {
    for way in town.ways.iter().filter(|way| kinds.contains(&way.kind)) {
        for pair in way.points.windows(2) {
            let run = length(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
            let grade = (pair[1][2] - pair[0][2]).abs() / run;
            // A hundredth of a metre each end is the rounding the points are written to.
            assert!(grade <= way.kind.steepest() + 0.02 / run, "a {:?} climbs {grade:.3}", way.kind);
        }
    }
}

#[test]
fn every_way_point_carries_its_ground_height() {
    let land = slope();
    for way in &grown(&land).ways {
        for point in &way.points {
            assert!((point[2] - land.height(point[0], point[1])).abs() <= 0.01);
        }
    }
}

#[test]
fn a_way_in_reaches_the_heart_from_each_gate() {
    let site = site(11);
    let town = grown(&slope());
    let roads: Vec<_> = town.ways.iter().filter(|way| way.kind == WayKind::Road).collect();
    assert_eq!(roads.len(), site.ways_in.len());
    for (road, gate) in roads.iter().zip(&site.ways_in) {
        let (first, last) = (road.points[0], road.points[road.points.len() - 1]);
        assert!(length(first[0] - gate[0], first[1] - gate[1]) < 0.01, "a road starts off its gate");
        assert!(site.heart.contains([last[0], last[1]]), "a road ends at {last:?}, outside the heart");
        assert!((road.width - 16.0).abs() < 1e-9, "the roads in are 16 m wide");
    }
}

#[test]
fn lanes_are_narrower_than_streets_and_streets_than_roads() {
    let town = grown(&slope());
    let width = |kind: WayKind| town.ways.iter().find(|way| way.kind == kind).map(|way| way.width);
    let (road, street, lane) = (width(WayKind::Road), width(WayKind::Street), width(WayKind::Lane));
    assert!(lane.unwrap() < street.unwrap() && street.unwrap() < road.unwrap());
}

#[test]
fn no_plot_stands_on_water() {
    let land = slope_and_lake();
    let town = grown(&land);
    assert!(town.plots.len() > 20, "only {} plots", town.plots.len());
    for plot in &town.plots {
        assert!(over(plot, 9).iter().all(|at| !land.wet(at[0], at[1])), "a plot stands in the lake");
    }
}

#[test]
fn no_street_runs_into_water() {
    let land = slope_and_lake();
    for way in grown(&land).ways.iter().filter(|way| way.kind != WayKind::Road) {
        assert!(way.points.iter().all(|point| !land.wet(point[0], point[1])), "a {:?} runs into the lake", way.kind);
    }
}

#[test]
fn no_plot_crosses_or_touches_a_way() {
    let town = grown(&slope());
    for plot in &town.plots {
        for way in &town.ways {
            for at in over(plot, 9) {
                assert!(distance_to_line(&way.points, at) >= way.width / 2.0, "a plot lies on a {:?}", way.kind);
            }
        }
    }
}

#[test]
fn no_plot_overlaps_another() {
    let town = grown(&slope());
    for (k, plot) in town.plots.iter().enumerate() {
        for other in &town.plots[k + 1..] {
            assert!(over(plot, 7).iter().all(|&at| !inside(other, at)), "two plots overlap");
            assert!(over(other, 7).iter().all(|&at| !inside(plot, at)), "two plots overlap");
        }
    }
}

#[test]
fn no_plot_stands_in_the_heart_or_on_what_is_kept_off() {
    let site = site(11);
    let town = grown(&slope());
    for plot in &town.plots {
        for area in site.keep_off.iter().chain([&site.heart]) {
            assert!(over(plot, 9).iter().all(|&at| !area.contains(at)), "a plot stands on {area:?}");
        }
    }
}

#[test]
fn every_plot_fronts_its_way_within_3_m_of_its_edge() {
    let town = grown(&slope());
    for plot in &town.plots {
        let way = &town.ways[plot.way];
        let edge = distance_to_line(&way.points, plot.front) - way.width / 2.0;
        assert!((0.0..=3.0).contains(&edge), "a plot's front stands {edge:.2} m off its way's edge");
        // Its front faces the way: a step from the front along its facing comes nearer the way.
        let ahead = [plot.front[0] + plot.facing[0], plot.front[1] + plot.facing[1]];
        assert!(distance_to_line(&way.points, ahead) < distance_to_line(&way.points, plot.front));
    }
}

#[test]
fn every_plot_knows_its_district() {
    let town = grown(&slope());
    assert!(
        town.plots.iter().any(|plot| plot.district == District::Market)
            && town.plots.iter().any(|plot| plot.district == District::Noble)
    );
    for plot in &town.plots {
        let centre = [(plot.corners[0][0] + plot.corners[2][0]) / 2.0, (plot.corners[0][1] + plot.corners[2][1]) / 2.0];
        // The corners are rounded to the hundredth: a centre that close to the border may read either side of it.
        if centre[0].abs() > 0.01 {
            assert_eq!(plot.district, district(centre));
        }
    }
}

#[test]
fn no_street_or_lane_crosses_into_another_district() {
    let town = grown(&slope());
    for way in town.ways.iter().filter(|way| way.kind != WayKind::Road) {
        let first = district([way.points[0][0], way.points[0][1]]);
        assert!(way.points.iter().all(|point| district([point[0], point[1]]) == first), "a {:?} crosses", way.kind);
    }
}

/// Level ground with a hump 10 m high across the way from the south gate, its sides 0.1.
fn hump() -> impl Land {
    (|_x: f64, y: f64| (10.0 - (y + 90.0).abs() * 0.1).max(0.0), |_x: f64, _y: f64| false)
}

#[test]
fn a_road_over_a_hump_keeps_the_ground_s_heights_between_its_points() {
    let land = hump();
    let town = grown(&land);
    let road = &town.ways[0];
    for pair in road.points.windows(2) {
        for step in 1..10 {
            let share = f64::from(step) / 10.0;
            let at = [0, 1, 2].map(|axis| pair[0][axis] + (pair[1][axis] - pair[0][axis]) * share);
            let ground = land.height(at[0], at[1]);
            assert!((at[2] - ground).abs() <= 0.5, "the road passes {:.2} m off its ground", at[2] - ground);
        }
    }
}

/// The slope with a stream 2 m wide running north and south at x = 21.5.
fn slope_and_stream() -> impl Land {
    (|_x: f64, y: f64| RISE * y, |x: f64, _y: f64| (20.5..22.5).contains(&x))
}

#[test]
fn no_plot_straddles_a_narrow_stream() {
    let land = slope_and_stream();
    let town = grown(&land);
    for plot in &town.plots {
        let xs = plot.corners.map(|corner| corner[0]);
        let (west, east) =
            (xs.iter().copied().fold(f64::INFINITY, f64::min), xs.iter().copied().fold(f64::NEG_INFINITY, f64::max));
        assert!(
            east < 20.5 || west >= 22.5 || over(plot, 41).iter().all(|at| !land.wet(at[0], at[1])),
            "a plot spans the stream"
        );
    }
}

#[test]
fn the_same_site_and_seed_grow_the_same_town() {
    let (first, again) = (grown(&slope()), grown(&slope()));
    assert_eq!(first, again);
    // And another seed grows another town on the same ground.
    assert_ne!(first, grow(&site(12), &slope(), district));
}

#[test]
fn every_number_is_written_to_the_hundredth() {
    let town = grown(&slope());
    let hundredths = |value: f64| (value * 100.0 - libm::round(value * 100.0)).abs() < 1e-6;
    for way in &town.ways {
        assert!(way.points.iter().flatten().all(|&value| hundredths(value)));
    }
    for plot in &town.plots {
        let numbers =
            plot.corners.iter().flatten().chain(&plot.front).chain(&plot.facing).chain([&plot.width, &plot.depth]);
        assert!(numbers.copied().all(hundredths));
    }
}

/// A ground that counts its samples: the grower's speed held without a clock.
struct Counting<'a> {
    heights: &'a Cell<u32>,
    wets: &'a Cell<u32>,
}

impl Land for Counting<'_> {
    fn height(&self, _x: f64, y: f64) -> f64 {
        self.heights.set(self.heights.get() + 1);
        RISE * y
    }

    fn wet(&self, x: f64, _y: f64) -> bool {
        self.wets.set(self.wets.get() + 1);
        x > 70.0
    }
}

#[test]
fn the_ground_is_sampled_within_a_budget() {
    let (heights, wets) = (Cell::new(0), Cell::new(0));
    let town = grow(&site(11), &Counting { heights: &heights, wets: &wets }, district);
    // The cost grid reads each of its 71 x 71 cells once (5,041 reads of each); each street step reads five heights
    // and one wetness, each plot kept or nearly kept reads its ground every 2 m (about 60 wetnesses); each building
    // reads the ground under it every 2 m twice (its wetness, its footing) and each prop its own, and its dense
    // middle's rows and its outskirts built close out to its reach more. About 13,000 heights and 12,300 wetnesses
    // today: past 15,000 and 14,000 something reads the ground in a loop it should not.
    assert!(heights.get() < 15_000, "{} height samples for {} ways", heights.get(), town.ways.len());
    assert!(wets.get() < 14_000, "{} wet samples for {} plots", wets.get(), town.plots.len());
}

#[test]
fn a_road_in_with_a_head_ends_on_it_and_off_every_other_head() {
    let heads =
        vec![Area { low: [-20.0, -60.0], high: [20.0, -30.0] }, Area { low: [-60.0, -20.0], high: [-30.0, 20.0] }];
    let site = Site { keep_off: heads.clone(), heads: heads.clone(), ..site(11) };
    let town = grow(&site, &slope(), district);
    let roads: Vec<&Way> = town.ways.iter().filter(|way| way.kind == WayKind::Road).collect();
    assert_eq!(roads.len(), 3, "a road from every way in");
    for (number, head) in heads.iter().enumerate() {
        let end = roads[number].points[roads[number].points.len() - 1];
        assert!(head.contains([end[0], end[1]]), "road {number} ends at {end:?}, off its head");
        let other = &heads[1 - number];
        assert!(
            roads[number].points.iter().all(|point| !other.contains([point[0], point[1]])),
            "road {number} crosses the other head"
        );
    }
    // the third, with no head, ends on the heart
    let end = roads[2].points[roads[2].points.len() - 1];
    assert!(site.heart.contains([end[0], end[1]]), "{end:?}");
    for plot in &town.plots {
        assert!(
            heads.iter().all(|head| plot.corners.iter().all(|&corner| !head.contains(corner))),
            "{plot:?} on a head"
        );
    }
}

#[test]
fn a_road_in_keeps_off_what_its_search_kept_it_off_along_its_whole_line() {
    // boxes across each road's straight line in, and a lake by the third's, so each road bends round them
    let keep_off = vec![
        Area { low: [-50.0, -110.0], high: [30.0, -90.0] },
        Area { low: [-120.0, -45.0], high: [-95.0, 35.0] },
        Area { low: [50.0, 35.0], high: [62.0, 80.0] },
    ];
    let site = Site { keep_off: keep_off.clone(), ..site(11) };
    let land = (|_x: f64, y: f64| RISE * y, |x: f64, y: f64| x > 45.0 && (-100.0..55.0).contains(&y));
    let town = grow(&site, &land, district);
    let roads: Vec<&Way> = town.ways.iter().filter(|way| way.kind == WayKind::Road).collect();
    assert_eq!(roads.len(), 3, "a road from every way in");
    for road in roads {
        // the search keeps the road's middle at cell centres half its width off; a diagonal step between two such
        // centres may pass a metre nearer a box's corner
        let clear = road.width / 2.0 - 1.0;
        for pair in road.points.windows(2) {
            let length = length(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
            let reads = (length / 0.5).ceil().max(1.0) as usize;
            for read in 0..=reads {
                let share = read as f64 / reads as f64;
                let at =
                    [pair[0][0] + (pair[1][0] - pair[0][0]) * share, pair[0][1] + (pair[1][1] - pair[0][1]) * share];
                if site.heart.contains(at) {
                    continue;
                }
                for area in &keep_off {
                    assert!(!area.grown(clear).contains(at), "a road at {at:?} within {clear} m of {area:?}");
                }
                assert!(!land.wet(at[0], at[1]), "a road at {at:?} on the lake");
            }
        }
    }
}

#[test]
fn a_road_in_s_last_step_into_its_head_keeps_off_what_stands_in_the_head_beside_it() {
    // A city's reach, so the search steps 20 m and more; a forecourt across the road's way in, a flight's pad inside it
    // at its near edge, beside where the road comes in.
    let head = Area { low: [-51.2, -400.0], high: [51.2, -297.6] };
    for step in 0..4 {
        let edge = -12.0 + 6.0 * f64::from(step);
        let pad = Area { low: [-51.2, -400.0], high: [edge, -390.0] };
        let site = Site {
            reach: Reach::Radius(3000.0),
            keep_off: vec![head, pad],
            heads: vec![head],
            ways_in: vec![[3.0, -2900.0]],
            ..site(11)
        };
        // As the grower finds a road to its head: the head its heart, no longer ground it keeps off.
        let grid = town::costs::Grid::new(&site, &slope());
        let to_head = Site { heart: head, keep_off: vec![pad], ..site.clone() };
        let road = town::ways::road_in(&grid, &to_head, &slope(), site.ways_in[0], WayKind::Road).expect("a road in");
        let end = road.points[road.points.len() - 1];
        assert!(head.contains([end[0], end[1]]), "the road ends on its head: {end:?}");
        // Its last step, into its head, keeps half its width off the pad, as its search keeps its cells' middles.
        let clear = road.width / 2.0;
        let from = road.points[road.points.len() - 2];
        let reads = (length(end[0] - from[0], end[1] - from[1]) / 0.5).ceil().max(1.0) as usize;
        for read in 0..=reads {
            let share = read as f64 / reads as f64;
            let at = [from[0] + (end[0] - from[0]) * share, from[1] + (end[1] - from[1]) * share];
            assert!(
                head.contains(at) || !pad.grown(clear - 1e-6).contains(at),
                "pad to {edge}: the road's last step at {at:?} within {clear} m of the pad"
            );
        }
    }
}
