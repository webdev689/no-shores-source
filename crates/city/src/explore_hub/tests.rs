//! Underbough as continent 1's ground lays it, on the node drawn there: its three keepers, its townsfolk's ways walked
//! with the movement rules over its own boxes and walked out to the Breach's gate and the Well Green, every built thing
//! clear of its ways and on its floors, the open Pathway Gate, its section and its ride, the Breach's gate in its
//! hollow, its earth, its named places and its talkers.

use super::underbough::{BREACH_AT, FLOORS, SQUARE_M, VERGE_M, WELL_AT};
use super::{ExploreHub, lay, with_arm};
use crate::collision::{Box2, into_boxes};
use crate::hub::dress::point_to_segment as from_segment;
use crate::hub::tests::{Ground, planned};
use crate::life::check::faults;
use crate::life::{CLEAR_M, Keep, Task, Ways};
use crate::solids::{Material, Shape};
use crate::stations::StationKind;
use movement::{Block, Blocks, Body, Controls, Mode, TICK_SECONDS, TUNING, standing, step_body};
use std::sync::OnceLock;
use town::grown::WayKind;

/// Underbough laid on continent 1's ground with the ring and spawns drawn for it there, once for every test.
pub(super) fn town() -> &'static ExploreHub {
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
pub(super) fn oak() -> [f64; 2] {
    let bounds = super::ring_bounds(&town().social.ring);
    [(bounds[0] + bounds[2]) / 2.0, (bounds[1] + bounds[3]) / 2.0]
}

pub(super) fn boxes() -> Vec<Box2> {
    town().social.solids.iter().flat_map(into_boxes).collect()
}

/// Whether a box stands in a body's way on the town's level: over a step, under a head.
pub(super) fn in_the_way(found: &Box2) -> bool {
    let level = town().social.level;
    found[4] > level + TUNING.step && found[5] < level + TUNING.height
}

/// How far a point stands from a box's footprint, metres; none inside it.
pub(super) fn from_box(point: [f64; 2], found: &Box2) -> f64 {
    let out_x = (found[0] - point[0]).max(point[0] - found[2]).max(0.0);
    let out_y = (found[1] - point[1]).max(point[1] - found[3]).max(0.0);
    libm::hypot(out_x, out_y)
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
fn walkers_go_out_along_gate_lane_to_look_at_the_breachs_gate_and_down_the_alley_to_the_well_green() {
    let social = &town().social;
    let ways = &social.ways;
    // Walkers loop between the posts they visit, walking the shortest way along the ways between them (`walkers.ts`).
    let visited: Vec<usize> =
        social.posts.iter().filter(|post| post.keep == Keep::Visited).map(|post| post.reached_from as usize).collect();
    let mut walked = vec![false; ways.points.len()];
    for &from in &visited {
        let came = shortest_from(ways, from);
        for &to in &visited {
            let mut at = Some(to);
            while let Some(here) = at {
                walked[here] = true;
                at = came[here];
            }
        }
    }
    let gate = ways.points.iter().position(|point| point.name == "view:sunken-gate").expect("the Breach's gate's view");
    assert!(walked[gate], "walkers go out along Gate Lane to look at the Breach's gate");
    let [oak_x, oak_y] = oak();
    let well = [oak_x + WELL_AT[0], oak_y + WELL_AT[1]];
    let green: Vec<usize> = (0..ways.points.len())
        .filter(|&at| libm::hypot(ways.points[at].at[0] - well[0], ways.points[at].at[1] - well[1]) < 8.0)
        .collect();
    assert!(!green.is_empty() && green.iter().any(|&at| walked[at]), "walkers come down the alley to the Well Green");
}

/// The point each way point is reached from on the shortest way from `from` along the ways, by their links' lengths.
fn shortest_from(ways: &crate::life::Ways, from: usize) -> Vec<Option<usize>> {
    let count = ways.points.len();
    let (mut far, mut came, mut done) = (vec![f64::INFINITY; count], vec![None; count], vec![false; count]);
    far[from] = 0.0;
    while let Some(here) =
        (0..count).filter(|&at| !done[at] && far[at].is_finite()).min_by(|a, b| far[*a].total_cmp(&far[*b]))
    {
        done[here] = true;
        for &[one, two] in &ways.links {
            let (one, two) = (one as usize, two as usize);
            let next = if one == here {
                two
            } else if two == here {
                one
            } else {
                continue;
            };
            let [a, b] = [ways.points[here].at, ways.points[next].at];
            let through = far[here] + libm::hypot(b[0] - a[0], b[1] - a[1]);
            if through < far[next] {
                (far[next], came[next]) = (through, Some(here));
            }
        }
    }
    came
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
    // The Pathway Gate's wall runs on past its floor's ends into either bank.
    let [north_end, south_end] = super::gate::WALL_ENDS_M;
    let gate = [oak()[0] + super::gate::GATE_X, oak()[1] + super::gate::GATE_Y];
    let walled = |[x, y]: [f64; 2]| (x - gate[0]).abs() < 1.5 && (north_end..=south_end).contains(&(y - gate[1]));
    for solid in &town.social.solids {
        for foot in std::iter::once([solid.at[0], solid.at[1]]).chain(feet(solid)) {
            let on = town.floors.iter().any(|&[x1, y1, x2, y2, half]| from_segment(foot, [[x1, y1], [x2, y2]]) <= half);
            assert!(on || walled(foot), "a {:?} {:?} at {foot:?} stands off every floor", solid.material, solid.shape);
        }
    }
    let level = town.social.level;
    assert!((level - planned().0.height_at(oak()[0], oak()[1])).abs() < 1e-9, "its level is the ground's at the oak");
}

/// Where a solid meets the ground: a module's levelled pads' corners, turned with it (a module's cliff runs into the
/// bank past them), else its footprint's.
fn feet(solid: &crate::solids::Solid) -> Vec<[f64; 2]> {
    let corners = |[west, north, east, south]: [f64; 4]| [[west, north], [east, north], [east, south], [west, south]];
    let Shape::Module { module, .. } = solid.shape else {
        let [west, north, east, south, ..] = solid.bounds();
        return corners([west, north, east, south]).to_vec();
    };
    let (sine, cosine) = (libm::sin(solid.turn), libm::cos(solid.turn));
    let turned = |[x, y]: [f64; 2]| [solid.at[0] + x * cosine - y * sine, solid.at[1] + x * sine + y * cosine];
    let pads = &crate::modules::all()[module as usize].pads;
    pads.iter().flat_map(|&[west, north, east, south, _]| corners([west, north, east, south]).map(turned)).collect()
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
        let_go: false,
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
    let [north_end, south_end] = super::gate::WALL_ENDS_M;
    for across in [-25.0, -15.0, -7.0, 7.0, 15.0, 25.0] {
        assert!(across > north_end && across < south_end, "the wall runs {across} m off the lane");
        let (body, held) = walked_east([gate - 12.0, lane + across], 30.0);
        assert!(held && body.x < gate, "a body walking {across} m off the lane's middle gets past the wall");
    }
}

#[test]
fn each_door_swung_shut_would_fill_its_half_of_the_arch_and_stand_in_none_of_its_stone() {
    use super::gate::{ARCH_M, CROWN_M, GATE_X, GATE_Y};
    let social = &town().social;
    let [oak_x, oak_y] = oak();
    // The opening, four fifths of the arch's width, rises on straight jambs to a half-round head under its crown.
    let radius = ARCH_M[0] * 0.4;
    let head = |off_middle: f64| CROWN_M - radius + libm::sqrt((radius * radius - off_middle * off_middle).max(0.0));
    for side in [-1.0, 1.0] {
        let hinge = [oak_x + GATE_X - ARCH_M[1] / 2.0, oak_y + GATE_Y + side * radius];
        // Each of the leaf's boards, as it would stand shut: how far from the opening's middle, and how tall.
        let boards: Vec<([f64; 2], f64)> = social
            .solids
            .iter()
            .filter(|solid| solid.material == Material::Timber && solid.shape == Shape::Block)
            .filter(|solid| libm::hypot(solid.at[0] - hinge[0], solid.at[1] - hinge[1]) < radius + 0.2)
            .map(|solid| {
                let along = libm::hypot(solid.at[0] - hinge[0], solid.at[1] - hinge[1]);
                let half = solid.size[1] / 2.0;
                ([radius - along - half, radius - along + half], solid.at[2] + solid.size[2] - social.level)
            })
            .collect();
        assert!(!boards.is_empty(), "a door hangs in the arch's town mouth");
        let (mut opening, mut filled, mut in_stone) = (0.0, 0.0, 0.0);
        for step in 0..320 {
            let off_middle = (f64::from(step) + 0.5) * radius / 320.0;
            let top = boards.iter().filter(|(across, _)| (across[0]..across[1]).contains(&off_middle)).map(|b| b.1);
            let top = top.fold(0.0, f64::max);
            opening += head(off_middle);
            filled += top.min(head(off_middle));
            in_stone += (top - head(off_middle)).max(0.0);
        }
        assert!(filled / opening > 0.97, "shut, a door fills {:.0}% of its half of the arch", 100.0 * filled / opening);
        assert!(
            in_stone / opening < 0.02,
            "shut, {:.0}% of a door stands in the arch's stone",
            100.0 * in_stone / opening
        );
    }
}

#[test]
fn its_section_holds_the_town_and_its_hollow_and_the_ride_narrow_where_the_banks_fall_away_beside_it_and_no_further() {
    let town = town();
    let section = &town.section;
    let ([reach, half], [narrow_to, narrow]) = (super::underbough::RIDE_SECTION_M, super::underbough::RIDE_NARROW_M);
    let [oak_x, oak_y] = oak();
    let lane = oak_y + super::gate::GATE_Y;
    let inside = |ring: &[[f64; 2]], at: [f64; 2]| crate::life::check::inside(ring, at);
    assert!(inside(section, oak()), "the oak is in the section");
    let breach = [oak_x + BREACH_AT[0], oak_y + BREACH_AT[1]];
    assert!(inside(section, breach), "the Breach's gate is in the section");
    for point in &town.social.ways.points {
        assert!(inside(section, point.at), "the way point {} is in the section", point.name);
    }
    for [x1, y1, x2, y2, _] in FLOORS {
        for [x, y] in [[x1, y1], [x2, y2]] {
            assert!(inside(section, [oak_x + x, oak_y + y]), "the floor's end {x},{y} is in the section");
        }
    }
    let ride = |along: f64, across: f64| [oak_x + along, lane + across];
    for (alongs, wide) in [
        ([super::gate::GATE_X + 15.0, 300.0, narrow_to - 10.0], narrow),
        ([narrow_to + 10.0, 1000.0, reach - 10.0], half),
    ] {
        for along in alongs {
            for across in [-(wide - 2.0), 0.0, wide - 2.0] {
                assert!(inside(section, ride(along, across)), "{along} m east, {across} m off the ride is in it");
            }
            // Where the dell's banks fall away beside it, as past the drawn ring's east edge, only the ride's arm is in
            // it.
            for across in [-(wide + 5.0), wide + 5.0] {
                assert!(!inside(section, ride(along, across)), "{along} m east, {across} m off the ride is out of it");
            }
        }
    }
    assert!(!inside(section, ride(reach + 10.0, 0.0)), "past the ride's end is out of the section");
    assert!(inside(section, town.forest) && town.forest[1] == lane, "the way into the forest is on the ride, in it");
    assert!(town.forest[0] > oak_x + reach - 15.0, "the way into the forest is at the section's end");
    let floor = town.rides.iter().find(|ride| ride[1] == ride[3]).expect("the ride is a floor of its own");
    assert!(
        floor[2] > oak_x + reach + 200.0,
        "the ride's floor runs on past the section's end, so its end never shows"
    );
    // The woods stand over the drawn ring, the dell's banks where they fall away beside the ride, and the ride's arm,
    // on past the section's end to the ride's, so its path never runs out of the forest.
    let end = floor[2] - oak_x - 10.0;
    for at in
        [[oak_x + 250.0, oak_y - 50.0], [oak_x + 250.0, oak_y + 120.0], ride(300.0, half - 2.0), ride(end, half - 2.0)]
    {
        assert!(inside(&town.wooded, at), "{at:?} is in the woods' ground");
    }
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
    // Its way in meets Gate Lane's foot; behind its cliff and 9 m past its sides its floor has ended, where the banks
    // rise (`underbough_walked.rs` reads them on the carved ground).
    let way = module.sockets.iter().find(|socket| socket.name == "way").expect("its way in").at;
    assert!(on_floor([at[0] + way[0], at[1] + way[1] + 2.0]), "the floor runs on out of its way in");
    let half = module.size[0] / 2.0;
    for off in [[0.0, -module.size[1] / 2.0 - 1.0], [-half - 9.0, 0.0], [half + 9.0, 0.0]] {
        assert!(!on_floor([at[0] + off[0], at[1] + off[1]]), "its floor has ended {off:?} off its middle");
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

#[test]
#[should_panic(expected = "clockwise")]
fn an_arm_is_spliced_into_a_ring_drawn_clockwise_and_one_drawn_the_other_way_is_refused() {
    let clockwise = [[0.0, 0.0], [10.0, 0.0], [10.0, 10.0], [0.0, 10.0]];
    let armed = with_arm(&clockwise, 5.0, 1.0, 50.0);
    assert!(armed.contains(&[50.0, 4.0]) && armed.contains(&[50.0, 6.0]), "{armed:?}");
    let mut other_way = clockwise;
    other_way.reverse();
    with_arm(&other_way, 5.0, 1.0, 50.0);
}
