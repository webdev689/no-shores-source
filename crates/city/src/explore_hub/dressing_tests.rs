//! Underbough's dressing as continent 1's ground lays it: the oak's roots and the lanterns on its limbs, the trees the
//! town names, its houses' roofs and windows clear of what stands against them, and lamps down every lane.
use super::tests::{boxes, oak, town};
use super::underbough::{WALKS, WELL_AT};
use crate::collision::{Box2, into_boxes};
use crate::hub::tests::{Ground, planned};
use crate::life::Ways;
use crate::life::check::faults;
use crate::solids::{Material, Shape};

#[test]
fn each_lesser_root_of_the_oak_grows_out_of_the_root_it_parts_from() {
    use super::oak::{FORK_AT, ROOT_FLAT, roots};
    let roots = roots();
    assert!(roots.iter().any(|(_, fork)| fork.is_some()), "some of the oak's roots part");
    for (root, fork) in &roots {
        let Some(fork) = fork else { continue };
        let ([x, y, z], [fork_x, fork_y, fork_z]) = (root.point(0.0, FORK_AT), fork.point(0.0, 0.0));
        let apart = libm::hypot(fork_x - x, fork_y - y);
        // Its section where it leaves lies within the main one's there.
        let room = (root.wide_at(FORK_AT) - fork.wide[0]) * ROOT_FLAT / 2.0;
        assert!(apart < 0.05, "a lesser root leaves {apart:.2} m off the side of the root it parts from");
        assert!(
            (fork_z - z).abs() <= room + 1e-9,
            "a lesser root leaves {:.2} m over the middle of its root",
            fork_z - z
        );
    }
}

#[test]
fn every_tree_the_town_names_over_its_lanes_and_greens_is_planted() {
    let plants = &town().social.plants;
    let [oak_x, oak_y] = oak();
    let unplanted: Vec<[f64; 2]> = super::underbough::TREES
        .iter()
        .map(|&[x, y, _]| [x, y])
        .filter(|&[x, y]| {
            plants.iter().all(|plant| libm::hypot(plant.at[0] - oak_x - x, plant.at[1] - oak_y - y) > 0.01)
        })
        .collect();
    assert!(unplanted.is_empty(), "the trees named at {unplanted:?} are never planted");
}

#[test]
fn every_houses_roof_is_pitched_as_its_thatch_or_its_tiles_lie() {
    for house in super::underbough::houses() {
        let fits =
            if house.thatched { (1.25..=1.4).contains(&house.pitch()) } else { (0.95..=1.25).contains(&house.pitch()) };
        let roof = if house.thatched { "thatched" } else { "tiled" };
        assert!(fits, "a {roof} house at {:?} is pitched {:.2}", house.at, house.pitch());
    }
}

#[test]
fn no_piece_stands_in_a_houses_window_or_the_flower_box_under_it() {
    let solids = &town().social.solids;
    let lights = ["lamp-post", "sconce", "lantern-hung"].map(crate::modules::number_of);
    let pieces: Vec<Box2> = solids
        .iter()
        .filter(|solid| matches!(solid.shape, Shape::Module { module, .. } if !lights.contains(&Some(module))))
        .flat_map(into_boxes)
        .collect();
    // A window's glass, a pane, and what stands just before it: its sill, and under the ground storey's its flower box.
    let panes = solids.iter().filter(|solid| {
        solid.material == Material::Glow && solid.shape == Shape::Block && solid.size[0].min(solid.size[1]) <= 0.1
    });
    let mut cut = Vec::new();
    for pane in panes {
        let (wide, high) = (pane.size[0].max(pane.size[1]), pane.size[2]);
        let (sine, cosine) = (libm::sin(pane.turn), libm::cos(pane.turn));
        // Under a flower box a piece must stand below its foot; else below the sill's board (`houses::glaze`).
        let boxed = solids.iter().any(|bed| {
            bed.material == Material::Verdant
                && libm::hypot(bed.at[0] - pane.at[0], bed.at[1] - pane.at[1]) < 0.3
                && (0.1..0.3).contains(&(pane.at[2] - bed.at[2]))
        });
        let (under, deep) = if boxed { (0.42, 0.33) } else { (0.17, 0.15) };
        for found in &pieces {
            let rises = found[4] > pane.at[2] - under + 1e-6 && found[5] < pane.at[2] + high;
            let samples = (0..=20).flat_map(|east| (0..=20).map(move |south| (east, south)));
            let before = samples.into_iter().any(|(east, south)| {
                let x = found[0] + (found[2] - found[0]) * f64::from(east) / 20.0 - pane.at[0];
                let y = found[1] + (found[3] - found[1]) * f64::from(south) / 20.0 - pane.at[1];
                let (along, out) = (x * cosine + y * sine, -x * sine + y * cosine);
                let (along, out) = if pane.size[0] >= pane.size[1] { (along, out) } else { (out, along) };
                along.abs() < wide / 2.0 + 0.1 && out.abs() < deep
            });
            if rises && before {
                let oak = oak();
                let [x, y, up] = [pane.at[0] - oak[0], pane.at[1] - oak[1], found[4] - pane.at[2]];
                cut.push(format!("{x:.1},{y:.1}, rising {up:.2} m over its glass's foot"));
                break;
            }
        }
    }
    assert!(cut.is_empty(), "pieces stand in the windows at {cut:?}");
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

/// How far any point of a flagstone walk or the Well Green's lawn may lie from a lamp (a lamp post, a sconce by a door
/// or a hung lantern), metres: a lamp's pool of light reaches 9 m, and lamps stand some 25 m apart down a lane.
const LIT_M: f64 = 16.0;

#[test]
fn every_lane_and_the_well_green_lies_within_a_short_walk_of_a_lamp() {
    let social = &town().social;
    let kinds: Vec<_> =
        ["lamp-post", "sconce", "lantern-hung"].iter().map(|name| crate::modules::number_of(name)).collect();
    let lamps: Vec<[f64; 2]> = social
        .solids
        .iter()
        .filter(|solid| matches!(solid.shape, Shape::Module { module, .. } if kinds.contains(&Some(module))))
        .map(|solid| [solid.at[0], solid.at[1]])
        .collect();
    let nearest = |at: [f64; 2]| {
        lamps.iter().map(|lamp| libm::hypot(lamp[0] - at[0], lamp[1] - at[1])).fold(f64::INFINITY, f64::min)
    };
    let middle = oak();
    let lanes = WALKS.iter().flat_map(|(points, _)| points.windows(2)).flat_map(|pair| {
        let long = libm::hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
        (0..=long.ceil() as u32).map(move |step| {
            let share = (f64::from(step) / long).min(1.0);
            [pair[0][0] + (pair[1][0] - pair[0][0]) * share, pair[0][1] + (pair[1][1] - pair[0][1]) * share]
        })
    });
    let green = (0..36).map(|nth| {
        let bearing = f64::from(nth) * 10f64.to_radians();
        [WELL_AT[0] + 12.0 * libm::cos(bearing), WELL_AT[1] + 12.0 * libm::sin(bearing)]
    });
    for at in lanes.chain(green) {
        let near = nearest([middle[0] + at[0], middle[1] + at[1]]);
        assert!(near <= LIT_M, "{at:.1?} (from the oak) lies {near:.1} m from a lamp");
    }
}

#[test]
fn no_trees_crown_grows_into_a_house_the_gatehouse_or_anything_rising_into_its_leaves() {
    use super::underbough::{CROWN_M, LEAVES_FROM_M};
    use crate::hub::plants::Growth;
    let social = &town().social;
    let middle = oak();
    let potted = crate::modules::number_of("potted-tree");
    let pots: Vec<[f64; 2]> = social
        .solids
        .iter()
        .filter(|solid| matches!(solid.shape, Shape::Module { module, .. } if Some(module) == potted))
        .map(|solid| [solid.at[0], solid.at[1]])
        .collect();
    // The oak's crown spreads over its own limbs, and a potted tree is a bush's size: every other tree is a crown.
    let crowns = social.plants.iter().filter(|plant| {
        let near = |at: [f64; 2]| libm::hypot(plant.at[0] - at[0], plant.at[1] - at[1]) < 0.1;
        plant.growth == Growth::Tree && !near(middle) && !pots.iter().any(|&pot| near(pot))
    });
    let mut into = Vec::new();
    for tree in crowns {
        let (reach, leaves) = (CROWN_M * tree.scale, LEAVES_FROM_M * tree.scale);
        let met = social.solids.iter().filter(|solid| solid.bounds()[5] > social.level + leaves).find(|solid| {
            let [west, north, east, south, ..] = solid.bounds();
            let across = (west - tree.at[0]).max(tree.at[0] - east).max(0.0);
            libm::hypot(across, (north - tree.at[1]).max(tree.at[1] - south).max(0.0)) < reach
        });
        if let Some(solid) = met {
            let (at, top) = ([tree.at[0] - middle[0], tree.at[1] - middle[1]], solid.bounds()[5] - social.level);
            into.push(format!("{at:.1?} x{:.2} into a {:?} {top:.1} m tall", tree.scale, solid.material));
        }
    }
    assert!(into.is_empty(), "crowns grow into what stands by them: {into:#?}");
}
