//! Underbough as continent 1's ground lays it, on the node drawn there: its three keepers, its townsfolk's ways walked
//! with the movement rules over its own boxes, every built thing clear of its ways and on its floors, the open Pathway
//! Gate and its ride, the Breach's gate in its hollow, the oak's roots, its named places and its talkers.

use super::underbough::{BREACH_AT, FLOORS, SQUARE_M, VERGE_M};
use super::{ExploreHub, lay};
use crate::collision::{Box2, into_boxes};
use crate::hub::tests::{Ground, planned};
use crate::life::check::faults;
use crate::life::{CLEAR_M, Keep, Task, Ways};
use crate::solids::{Material, Shape};
use crate::stations::StationKind;
use movement::{Block, Blocks, Body, Controls, Mode, TICK_SECONDS, TUNING, standing, step_body};
use std::sync::OnceLock;
use town::grown::WayKind;

/// Underbough laid on continent 1's ground with the ring and spawns drawn for it there, once for every test.
fn town() -> &'static ExploreHub {
    static HUB: OnceLock<ExploreHub> = OnceLock::new();
    HUB.get_or_init(|| {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let text = std::fs::read_to_string(root.join("content/world/land/continent-1.json")).expect("continent 1");
        let edits = land::edits::parse(&text).expect("its edits parse");
        let node = edits.nodes.iter().find(|node| node.id == "underbough").expect("Underbough is drawn on continent 1");
        let points = |list: &[world::geometry::Point]| -> Vec<[f64; 2]> {
            list.iter().map(|point| [point.x as f64, point.y as f64]).collect()
        };
        lay("underbough", &planned().0, &points(&node.ring), &points(&node.spawns)).expect("Underbough is a town")
    })
}

/// The town's origin, the oak, in the world.
fn oak() -> [f64; 2] {
    let bounds = crate::hub::tests::ring_bounds(&town().social.ring);
    [(bounds[0] + bounds[2]) / 2.0, (bounds[1] + bounds[3]) / 2.0]
}

fn boxes() -> Vec<Box2> {
    town().social.solids.iter().flat_map(into_boxes).collect()
}

/// Whether a box stands in a body's way on the town's level: over a step, under a head.
fn in_the_way(found: &Box2) -> bool {
    let level = town().social.level;
    found[4] > level + TUNING.step && found[5] < level + TUNING.height
}

/// How far a point stands from a box's footprint, metres; none inside it.
fn from_box(point: [f64; 2], found: &Box2) -> f64 {
    let out_x = (found[0] - point[0]).max(point[0] - found[2]).max(0.0);
    let out_y = (found[1] - point[1]).max(point[1] - found[3]).max(0.0);
    libm::hypot(out_x, out_y)
}

/// How far a point stands from a segment, metres.
fn from_segment(point: [f64; 2], [from, to]: [[f64; 2]; 2]) -> f64 {
    crate::hub::dress::point_to_segment(point, [from, to])
}

/// How near a segment comes to a box's footprint, metres: nothing where it runs into it.
fn segment_from_box(line: [[f64; 2]; 2], found: &Box2) -> f64 {
    let steps = (libm::hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]) / 0.05).ceil().max(1.0);
    let along = (0..=steps as u32).map(|nth| {
        let share = f64::from(nth) / steps;
        [line[0][0] + (line[1][0] - line[0][0]) * share, line[0][1] + (line[1][1] - line[0][1]) * share]
    });
    along.map(|point| from_box(point, found)).fold(f64::INFINITY, f64::min)
}

fn links(ways: &Ways) -> Vec<[[f64; 2]; 2]> {
    ways.links.iter().map(|&[one, two]| [ways.points[one as usize].at, ways.points[two as usize].at]).collect()
}

#[test]
fn its_only_keepers_are_the_mage_the_vault_and_the_mail_each_reached_by_its_way_point() {
    let social = &town().social;
    assert_eq!(social.stations.len(), 3, "three keepers and no other");
    for (kind, name) in [(StationKind::Mage, "mage"), (StationKind::Vault, "vault"), (StationKind::Mail, "mail")] {
        let station = social.stations.iter().find(|station| station.kind == kind).expect("each keeper has a station");
        assert!(crate::life::check::inside(&social.ring, station.counter), "{name}'s counter is inside the ring");
        let named = format!("counter:{name}");
        let point = social.ways.points.iter().position(|point| point.name == named).expect("a way point names it");
        let at = social.ways.points[point].at;
        let apart = libm::hypot(at[0] - station.counter[0], at[1] - station.counter[1]);
        assert!(apart < 4.0, "{named} stands {apart:.1} m from its counter");
        let customer = social.posts.iter().find(|post| post.reached_from as usize == point && post.task == Task::Hold);
        assert!(customer.is_some(), "a customer comes to the {name}'s counter from its way point");
    }
}

#[test]
fn its_townsfolk_walk_every_way_and_reach_every_post_by_the_movement_rules() {
    let social = &town().social;
    let found = faults(&social.ways, &social.posts, &social.ring, &boxes(), &Ground(&planned().0));
    assert!(found.is_empty(), "{} faults:\n{}", found.len(), found.join("\n"));
    assert!(social.ways.points.len() > 40 && social.posts.len() > 40, "a bustling town");
}

#[test]
fn every_house_and_piece_stands_clear_of_every_way_and_no_one_stands_in_one() {
    let social = &town().social;
    let boxes: Vec<Box2> = boxes().into_iter().filter(in_the_way).collect();
    for line in links(&social.ways) {
        for found in &boxes {
            let apart = segment_from_box(line, found);
            assert!(apart >= CLEAR_M - 0.05, "a box {found:?} stands {apart:.2} m from the way {line:?}");
        }
    }
    let standing = social.ways.points.iter().map(|point| point.at).chain(social.posts.iter().map(|post| post.at));
    for at in standing {
        for found in &boxes {
            assert!(from_box(at, found) >= TUNING.radius, "{at:?} stands in a box {found:?}");
        }
    }
}

#[test]
fn every_built_thing_stands_on_the_dells_floor() {
    let town = town();
    assert_eq!(town.floors.len(), FLOORS.len(), "every floor is the town's");
    for solid in &town.social.solids {
        let foot = [solid.at[0], solid.at[1]];
        let on = town.floors.iter().any(|&[x1, y1, x2, y2, half]| from_segment(foot, [[x1, y1], [x2, y2]]) <= half);
        assert!(on, "a {:?} {:?} at {foot:?} stands off every floor", solid.material, solid.shape);
    }
    let level = town.social.level;
    assert!((level - planned().0.height_at(oak()[0], oak()[1])).abs() < 1e-9, "its level is the ground's at the oak");
}

/// Where a body walking east from `from` for `seconds` ends, on the town's boxes over the land, and whether it took
/// hold of a wall on the way: a walker pressed into one takes hold of it, and its walk ends there.
fn walked_east(from: [f64; 2], seconds: f64) -> (Body, bool) {
    let list: Vec<Block> = boxes()
        .iter()
        .map(|&[min_x, min_y, max_x, max_y, top, bottom]| Block { min_x, min_y, max_x, max_y, top, bottom })
        .collect();
    let blocks = Blocks::new(list);
    let terrain = Ground(&planned().0);
    let controls = Controls {
        forward: 1.0,
        sideways: 0.0,
        yaw: std::f64::consts::FRAC_PI_2,
        run: false,
        jump: false,
        crouch: false,
        mounted: false,
        boost: false,
    };
    let mut body = Body { z: terrain.0.height_at(from[0], from[1]), ..standing(from[0], from[1]) };
    for _ in 0..(seconds / TICK_SECONDS) as u32 {
        let next = step_body(&body, &controls, &blocks, &terrain, TICK_SECONDS);
        if next.mode != Mode::Ground {
            return (body, true);
        }
        body = next;
    }
    (body, false)
}

#[test]
fn the_pathway_gate_stands_open_and_a_body_walks_through_its_arch_and_on_down_the_ride() {
    let social = &town().social;
    let gate = oak()[0] + super::gate::GATE_X;
    let lane = oak()[1] + super::gate::GATE_Y;
    assert!(social.ways.points.iter().all(|point| point.at[0] < gate - 2.0), "no townsfolk walks out of the gate");
    // Through the arch: down the lane's middle and either side of it, between the open doors.
    for across in [-2.0, 0.0, 2.0] {
        let (body, held) = walked_east([gate - 12.0, lane + across], 30.0);
        assert!(!held, "a body walking {across} m off the lane's middle is stopped at {:.1}", body.x - gate);
        assert!(body.x > gate + 20.0, "a body walking {across} m off the lane's middle gets through the gate");
    }
    // Into a tower or the wall either side, a body is stopped at its face, as at any wall.
    let [south_end, north_end] = super::gate::WALL_ENDS_M;
    for across in [-25.0, -15.0, -7.0, 7.0, 15.0, 25.0] {
        assert!(across > south_end && across < north_end, "the wall runs {across} m off the lane");
        let (body, held) = walked_east([gate - 12.0, lane + across], 30.0);
        assert!(held && body.x < gate, "a body walking {across} m off the lane's middle gets past the wall");
    }
}

#[test]
fn its_section_holds_the_drawn_ring_and_the_ride_out_to_its_end_and_no_further() {
    let town = town();
    let section = &town.section;
    let [reach, half] = super::underbough::RIDE_SECTION_M;
    let [oak_x, oak_y] = oak();
    let lane = oak_y + super::gate::GATE_Y;
    let inside = |at: [f64; 2]| crate::life::check::inside(section, at);
    assert!(inside(oak()), "the oak is in the section");
    let breach = [oak_x + BREACH_AT[0], oak_y + BREACH_AT[1]];
    assert!(inside(breach), "the Breach's gate is in the section");
    for point in &town.social.ways.points {
        assert!(inside(point.at), "the way point {} is in the section", point.name);
    }
    for along in [super::gate::GATE_X + 5.0, 400.0, 1000.0, reach - 10.0] {
        for across in [-(half - 2.0), 0.0, half - 2.0] {
            assert!(inside([oak_x + along, lane + across]), "{along} m east, {across} m off the ride is in it");
        }
    }
    // Past the drawn ring's east edge, only the ride's arm is in it.
    let east = crate::hub::tests::ring_bounds(&town.social.ring)[2];
    for along in [east - oak_x + 20.0, 1000.0, reach - 10.0] {
        for across in [-(half + 5.0), half + 5.0] {
            assert!(!inside([oak_x + along, lane + across]), "{along} m east, {across} m off the ride is out of it");
        }
    }
    assert!(!inside([oak_x + reach + 10.0, lane]), "past the ride's end is out of the section");
    let ride = town.rides.iter().find(|ride| ride[1] == ride[3]).expect("the ride is a floor of its own");
    assert!(ride[2] > oak_x + reach + 200.0, "the ride's floor runs on past the section's end, so its end never shows");
}

#[test]
fn its_banks_close_round_every_floor_and_fall_away_just_past_the_pathway_gate() {
    let town = town();
    let in_wing =
        |at: [f64; 2]| town.wings.iter().any(|&[x1, y1, x2, y2, half]| from_segment(at, [[x1, y1], [x2, y2]]) <= half);
    let claimed = |at: [f64; 2]| crate::life::check::inside(&town.claim, at) || in_wing(at);
    for &[x1, y1, x2, y2, half] in &town.floors {
        let reach = half * 0.9;
        for along in 0..=10 {
            let share = f64::from(along) / 10.0;
            let [x, y] = [x1 + (x2 - x1) * share, y1 + (y2 - y1) * share];
            for at in [[x, y], [x + reach, y], [x - reach, y], [x, y + reach], [x, y - reach]] {
                assert!(
                    claimed(at),
                    "the floor [{x1:.0}, {y1:.0}, {x2:.0}, {y2:.0}] reaches out of the banks at {at:?}"
                );
            }
        }
    }
    let [oak_x, oak_y] = oak();
    let gate = super::gate::GATE_X;
    for along in [gate + 20.0, 300.0, 1000.0] {
        let at = [oak_x + along, oak_y + super::gate::GATE_Y];
        assert!(!claimed(at), "the ride {along} m east of the oak is still within the dell's banks");
    }
}

#[test]
fn the_breachs_gate_stands_in_its_hollow_facing_gate_lane_on_the_floor_its_cliff_into_the_bank() {
    let town = town();
    let number = crate::modules::number_of("breach-gate").expect("the gate's module");
    let module = &crate::modules::all()[number as usize];
    let is_gate = |shape: &Shape| matches!(shape, Shape::Module { module, .. } if *module == number);
    let gate = town.social.solids.iter().find(|solid| is_gate(&solid.shape)).expect("the Breach's gate stands");
    let at = [oak()[0] + BREACH_AT[0], oak()[1] + BREACH_AT[1]];
    assert!(libm::hypot(gate.at[0] - at[0], gate.at[1] - at[1]) < 1e-9, "it stands in its hollow");
    assert!(gate.turn.abs() < 1e-9 && (gate.at[2] - town.social.level).abs() < 1e-9, "unturned, on the level");
    let on_floor = |point: [f64; 2]| {
        town.floors.iter().any(|&[x1, y1, x2, y2, half]| from_segment(point, [[x1, y1], [x2, y2]]) <= half)
    };
    // Its yard wholly on the floor, nothing of the town's in a body's way on it.
    let others: Vec<Box2> = town
        .social
        .solids
        .iter()
        .filter(|solid| !is_gate(&solid.shape))
        .flat_map(into_boxes)
        .filter(in_the_way)
        .collect();
    for &[west, north, east, south, _] in &module.pads {
        for step_east in 0..=32 {
            for step_south in 0..=30 {
                let point = [
                    at[0] + west + (east - west) * f64::from(step_east) / 32.0,
                    at[1] + north + (south - north) * f64::from(step_south) / 30.0,
                ];
                assert!(on_floor(point), "its yard at {point:?} is on the floor");
                assert!(others.iter().all(|found| from_box(point, found) > 0.0), "{point:?} in its yard is clear");
            }
        }
    }
    // Its way in meets Gate Lane's foot; past its cliff and its ledges the banks rise.
    let way = module.sockets.iter().find(|socket| socket.name == "way").expect("its way in").at;
    assert!(on_floor([at[0] + way[0], at[1] + way[1] + 2.0]), "the floor runs on out of its way in");
    let half = module.size[0] / 2.0;
    for off in [[0.0, -module.size[1] / 2.0 - 1.0], [-half - 9.0, 0.0], [half + 9.0, 0.0]] {
        assert!(!on_floor([at[0] + off[0], at[1] + off[1]]), "the bank rises {off:?} off its middle");
    }
}

#[test]
fn the_oaks_roots_run_through_the_square_and_leave_a_way_round_it() {
    let social = &town().social;
    let oak = oak();
    let bark: Vec<&crate::solids::Solid> =
        social.solids.iter().filter(|solid| solid.material == Material::Bark).collect();
    let rooted = bark.iter().filter(|solid| solid.lean > 0.0).map(|solid| {
        let [west, north, east, south, ..] = solid.bounds();
        [[west, north], [east, north], [east, south], [west, south]]
            .iter()
            .map(|corner| libm::hypot(corner[0] - oak[0], corner[1] - oak[1]))
            .fold(0.0, f64::max)
    });
    let reach = rooted.fold(0.0, f64::max);
    assert!((6.0..=13.5).contains(&reach), "the roots and limbs reach {reach:.1} m from the trunk");
    // The way round the oak (the first eight points) alone, walked with every box of the town.
    let mut round = Ways::default();
    for point in &social.ways.points[..8] {
        round.point(point.at, "");
    }
    round.links = (0..8).map(|nth| [nth, (nth + 1) % 8]).collect();
    for point in &round.points {
        let out = libm::hypot(point.at[0] - oak[0], point.at[1] - oak[1]);
        assert!((out - 16.0).abs() < 0.1, "the way round the oak keeps 16 m out, not {out:.1}");
    }
    let found = faults(&round, &[], &social.ring, &boxes(), &Ground(&planned().0));
    assert!(found.is_empty(), "the way round the oak: {}", found.join("\n"));
    let crown = social.plants.iter().find(|plant| libm::hypot(plant.at[0] - oak[0], plant.at[1] - oak[1]) < 0.1);
    assert!(crown.is_some_and(|plant| plant.scale > 3.0), "the oak's crown is a great tree's over its trunk");
}

#[test]
fn a_lantern_hangs_from_each_of_the_oaks_limbs_over_its_roots() {
    let social = &town().social;
    let oak = oak();
    let lanterns: Vec<_> = social
        .solids
        .iter()
        .filter(|solid| {
            solid.material == Material::Glow && libm::hypot(solid.at[0] - oak[0], solid.at[1] - oak[1]) < 12.0
        })
        .collect();
    assert_eq!(lanterns.len(), 3, "a lantern under each of the three limbs");
    for lantern in lanterns {
        let (out, high) = (libm::hypot(lantern.at[0] - oak[0], lantern.at[1] - oak[1]), lantern.at[2] - social.level);
        // Over the roots' bed, under the limb, over a head: its light reaches the trunk and the benches.
        assert!((5.0..super::oak::ROOT_BED_M).contains(&out), "a lantern hangs {out:.1} m from the trunk");
        assert!((3.0..5.5).contains(&high), "a lantern's glass hangs {high:.1} m over the square");
        assert!(lantern.size[0] < 0.65 && lantern.size[1] > 0.1, "a lantern's glass, neither coals nor a pane");
    }
}

#[test]
fn its_earth_is_painted_on_the_ground_and_trodden_earth_frays_from_its_flagstones_and_the_squares_rim() {
    let hub = town();
    let oak = oak();
    let from_oak = |at: [f64; 2]| libm::hypot(at[0] - oak[0], at[1] - oak[1]);
    // Its paths and yards of earth are laid as a village's lanes, painted, not built: the only earth built is the bed
    // round the oak's roots.
    assert_eq!(hub.ways.len(), 4, "the path past the gate, the stable's lane and yard, the smiths' yard");
    assert!(hub.ways.iter().all(|way| way.kind == WayKind::Lane));
    let earth = hub.social.solids.iter().filter(|solid| solid.material == Material::Earth);
    assert!(earth.clone().count() == 1 && earth.into_iter().all(|bed| from_oak([bed.at[0], bed.at[1]]) < 0.01));
    // Every flagstone of the lanes stands in trodden earth reaching VERGE_M past its sides.
    let lines = |points: &[[f64; 3]]| -> Vec<[[f64; 2]; 2]> {
        points.windows(2).map(|pair| [[pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]]]).collect()
    };
    let flags =
        hub.social.solids.iter().filter(|solid| solid.material == Material::Path && solid.shape == Shape::Block);
    for flag in flags.filter(|flag| flag.size[0] < 10.0) {
        let middle = [flag.at[0], flag.at[1]];
        let in_verge = hub.verges.iter().any(|verge| {
            verge.width >= flag.size[0] + 2.0 * VERGE_M - 1e-9
                && lines(&verge.points).into_iter().any(|line| from_segment(middle, line) < 1e-6)
        });
        assert!(in_verge, "a flagstone at {middle:?} has trodden earth along its sides");
    }
    // The square's rim is ringed with it, under the paving's edge and out into the grass.
    let rim = hub.verges.last().expect("the square's rim");
    assert!(rim.points.first() == rim.points.last(), "the rim's ring closes");
    for point in &rim.points {
        assert!(
            (from_oak([point[0], point[1]]) - SQUARE_M).abs() < 1e-6,
            "the rim's ring runs round the paving's edge"
        );
    }
    assert!((rim.width - 2.0 * VERGE_M).abs() < 1e-9);
}

#[test]
fn its_places_are_named_inside_its_ring() {
    let social = &town().social;
    let names: Vec<&str> = social.areas.iter().map(|area| area.name.as_str()).collect();
    let named = ["Oak Square", "West Lane", "The Green", "Stable Yard", "Well Green", "Gate Lane", "Pathway Gate"];
    for name in named.into_iter().chain(["The Sunken Gate"]) {
        assert!(names.contains(&name), "{name} is named");
    }
    assert!(names.iter().any(|name| name.contains("Yard") && name.contains("Bough")), "the inn's yard is named");
    for area in &social.areas {
        assert!(crate::life::check::inside(&social.ring, area.at), "{} is inside the ring", area.name);
    }
    for spawn in &social.spawns {
        let on = town().floors.iter().any(|&[x1, y1, x2, y2, half]| from_segment(*spawn, [[x1, y1], [x2, y2]]) < half);
        assert!(on, "the arrival {spawn:?} stands on the green's floor");
    }
}

#[test]
fn talkers_side_by_side_face_each_other() {
    let posts: Vec<_> = town().social.posts.iter().filter(|post| post.task == Task::Gesture).collect();
    assert!(posts.len() >= 6, "talkers stand about the town in pairs");
    for post in &posts {
        let partner = posts
            .iter()
            .filter(|other| other.at != post.at)
            .min_by(|one, two| {
                from_segment(one.at, [post.at, post.at]).total_cmp(&from_segment(two.at, [post.at, post.at]))
            })
            .expect("a talker has someone to talk to");
        assert!(from_segment(partner.at, [post.at, post.at]) < 2.5, "a talker at {:?} stands beside another", post.at);
        let toward = libm::atan2(partner.at[0] - post.at[0], post.at[1] - partner.at[1]);
        let off =
            (post.facing - toward + std::f64::consts::PI).rem_euclid(std::f64::consts::TAU) - std::f64::consts::PI;
        assert!(off.abs() < 0.2, "the talker at {:?} faces the other, {off:.2} off", post.at);
        assert_eq!(post.keep, Keep::Kept, "a talker stays at his post");
    }
}
