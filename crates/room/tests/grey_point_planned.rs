//! Grey Point Light as the Saltgrass Downs lay it, made over for Widow's Walk once its ways are laid: its keeper's
//! hut stands clear of the stair, and no way runs on under the stair to the tower.

use layout::Layout;
use std::path::Path;

/// The Saltgrass Downs as the bake settles continent 1.
fn downs() -> Layout {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let read = |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository");
    let world = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
    let continent = world.continents.into_iter().find(|continent| continent.id == "continent-1").expect("continent-1");
    let edits = land::edits::parse(&read("content/world/land/continent-1.json")).expect("the edits parse");
    let builders = bake::builders(&root).expect("the builders read");
    let city = city::blocks::Blocks::from_index(&read("content/world/town/index.json"))
        .expect("the town library's index reads");
    let mut landmass = land::landmass::generate(&continent, edits).expect("continent-1 generates");
    city::settle(&mut landmass, &city).expect("its city settles");
    let layouts = layout::settle::settle(&mut landmass, &builders.book, &builders.briefs);
    layouts.into_iter().find(|laid| laid.id == "saltgrass-downs").expect("the Downs lay out")
}

#[test]
fn grey_points_hut_stands_clear_of_its_stair_and_no_way_runs_under_the_stair() {
    let downs = downs();
    let light = downs.areas.iter().find(|area| area.name == layout::pieces_coast::ROOMS_LAMP).expect("the light");
    // The stair's square round the tower, out to its flights' outer edge.
    let reach = layout::pieces_coast::STAIR_IN_M + layout::pieces_coast::STAIR_WIDTH_M;
    let under = |x: f64, y: f64| (x - light.at[0]).abs() < reach && (y - light.at[1]).abs() < reach;
    let hut = downs.seating.solids.iter().find(|solid| {
        solid.material == city::solids::Material::Roof
            && libm::hypot(solid.at[0] - light.at[0], solid.at[1] - light.at[1]) < 12.0
    });
    let hut = hut.expect("the keeper's hut");
    let [west, north, east, south, ..] = hut.bounds();
    let corners = [[west, north], [east, north], [east, south], [west, south]];
    assert!(!corners.iter().any(|&[x, y]| under(x, y)), "the hut at {:?} stands clear of the stair", hut.at);
    let walked: Vec<[f64; 2]> =
        downs.paths.iter().flat_map(|path| path.points.iter().copied()).filter(|&[x, y]| under(x, y)).collect();
    assert!(walked.is_empty(), "no way runs on under the stair: {walked:?}");
}
