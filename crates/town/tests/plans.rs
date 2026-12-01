//! The plan library as the towns and the page read it: every plan's wings within its grid and apart, a rear wing a
//! storey lower than the main one, a ledge against the walls, the eaves within the box, a roof flat or rising past
//! half a metre, each look's walls its climate's; and the committed files are the tool's, with none beside them.

use std::collections::BTreeSet;
use std::path::Path;
use town::kinds::Kind;
use town::library::{footprints, library, texts};
use town::looks::Look;
use town::plan_library::{FIRST_PLAN_ID, SIZES, VARIANTS, plan_texts};
use town::plans::{CELL_M, LEAST_RISE_M, Plan, STOREY_M, WALL_SETS, Wing};
use town::{FIRST_ID, plans_library};

fn root() -> std::path::PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn solid(plan: &Plan) -> Vec<&Wing> {
    plan.plan.iter().filter(|wing| !wing.platform).collect()
}

#[test]
fn the_committed_files_are_the_tool_s_and_none_stands_beside_them() {
    let props = std::fs::read_to_string(root().join("content/forged/props.json")).expect("the forged props");
    let blocks = library(&footprints(&props).expect("their footprints"));
    // the block library's buildings run from FIRST_ID and stay below the plan library's
    assert!(blocks.plans.keys().all(|id| (FIRST_ID..FIRST_PLAN_ID).contains(id)));
    let mut written = texts(&blocks);
    let planned = plan_texts(plans_library());
    // the block files are held by library.rs's test; these are the plan library's
    let folder = root().join("content/world/town");
    for (name, text) in &planned {
        let kept = std::fs::read_to_string(folder.join(name)).unwrap_or_default();
        assert!(
            kept == *text,
            "content/world/town/{name} is not the tool's: run `cargo run -p town --bin town_library`"
        );
    }
    written.extend(planned);
    let names: BTreeSet<&str> = written.iter().map(|(name, _)| name.as_str()).collect();
    for sub in ["", "plans/"] {
        for entry in std::fs::read_dir(folder.join(sub)).expect("the folder") {
            let entry = entry.expect("an entry");
            if entry.path().is_dir() {
                continue;
            }
            let name = format!("{sub}{}", entry.file_name().to_string_lossy());
            assert!(names.contains(name.as_str()), "content/world/town/{name} is not written by the tool");
        }
    }
}

#[test]
fn every_look_keeps_plans_of_every_kind_by_id_after_the_block_library_s() {
    let library = plans_library();
    let ids: Vec<u32> = library.entries.iter().map(|entry| entry.id).collect();
    let count = (Look::ALL.len() * Kind::PLANNED.len()) as u32 * SIZES * VARIANTS;
    assert_eq!(ids, (FIRST_PLAN_ID..FIRST_PLAN_ID + count).collect::<Vec<_>>());
    assert!(ids.iter().eq(library.plans.keys()));
    for look in Look::ALL {
        for kind in Kind::PLANNED {
            let sizes: BTreeSet<u32> = library
                .entries
                .iter()
                .filter(|entry| entry.look == look && entry.kind == kind)
                .map(|entry| entry.size)
                .collect();
            assert_eq!(sizes.len() as u32, SIZES, "{look:?} {kind:?}");
        }
    }
}

#[test]
fn every_plan_s_wings_stand_within_its_grid_and_apart() {
    for (id, plan) in &plans_library().plans {
        let rects: Vec<[u32; 4]> = plan.plan.iter().flat_map(|wing| wing.rects.iter().copied()).collect();
        for (number, first) in rects.iter().enumerate() {
            assert!(first[0] < first[2] && first[2] <= plan.grid[0], "{id}: {first:?}");
            assert!(first[1] < first[3] && first[3] <= plan.grid[1], "{id}: {first:?}");
            for second in &rects[number + 1..] {
                let apart =
                    first[2] <= second[0] || second[2] <= first[0] || first[3] <= second[1] || second[3] <= first[1];
                assert!(apart, "{id}: {first:?} and {second:?}");
            }
        }
        let step = [
            (plan.max[0] - plan.min[0]) / f64::from(plan.grid[0]),
            (plan.max[2] - plan.min[2]) / f64::from(plan.grid[1]),
        ];
        assert!((step[0] - CELL_M).abs() < 1e-9 && (step[1] - CELL_M).abs() < 1e-9, "{id}: {step:?}");
    }
}

#[test]
fn a_rear_wing_stands_a_storey_lower_than_the_main_one() {
    let mut rears = 0;
    for (id, plan) in &plans_library().plans {
        let wings = solid(plan);
        assert!(wings.len() <= 2, "{id}");
        if let [main, rear] = wings[..] {
            rears += 1;
            assert!(rear.eaves <= main.eaves - STOREY_M + 1e-9, "{id}: {main:?} {rear:?}");
        }
    }
    assert!(rears >= 50, "{rears} rear wings");
}

#[test]
fn a_ledge_stands_against_the_walls_round_a_rear_wing_s_notch() {
    let mut notched = 0;
    for (id, plan) in &plans_library().plans {
        let walls: Vec<[u32; 4]> = solid(plan).iter().flat_map(|wing| wing.rects.iter().copied()).collect();
        let Some(ledge) = plan.plan.iter().find(|wing| wing.platform && wing.low.is_none()) else { continue };
        notched += usize::from(walls.len() == 2);
        for rect in &ledge.rects {
            for column in rect[0]..rect[2] {
                for row in rect[1]..rect[3] {
                    let against = walls
                        .iter()
                        .any(|wall| column + 1 >= wall[0] && column <= wall[2] && row + 1 >= wall[1] && row <= wall[3]);
                    assert!(against, "{id}: the ledge's square {column},{row} stands off the walls");
                }
            }
        }
    }
    assert!(notched > 0, "no ledge round a rear wing was tried");
}

#[test]
fn every_roof_s_eaves_run_out_within_the_box_and_a_pitched_one_rises_past_half_a_metre() {
    for (id, plan) in &plans_library().plans {
        for wing in solid(plan) {
            let rise = wing.ridge - wing.eaves;
            // the drawer pitches a roof rising more than 0.5 m and lays a lower one flat
            assert!(rise == 0.0 || rise >= LEAST_RISE_M - 1e-9, "{id}: a roof rising {rise}");
            const { assert!(LEAST_RISE_M > 0.5) };
            for rect in &wing.rects {
                let west = plan.min[0] + f64::from(rect[0]) * CELL_M - 0.3;
                let east = plan.min[0] + f64::from(rect[2]) * CELL_M + 0.3;
                let south = plan.min[2] + f64::from(rect[1]) * CELL_M - 0.3;
                let north = plan.min[2] + f64::from(rect[3]) * CELL_M + 0.3;
                assert!(
                    west >= plan.min[0] - 1e-9
                        && east <= plan.max[0] + 1e-9
                        && south >= plan.min[2] - 1e-9
                        && north <= plan.max[2] + 1e-9,
                    "{id}: eaves past the box"
                );
            }
        }
    }
}

#[test]
fn each_look_wears_its_climate_s_walls_and_roofs() {
    // the wall sets as the page paints them: the owner's sandstone in the desert, timber in the swamp, stone in the
    // mountains, and plaster and timber in temperate lands
    let families =
        std::fs::read_to_string(root().join("client/src/textures/recipes/wallFamilies.ts")).expect("the wall sets");
    let painted = |set: u32| {
        families.lines().find(|line| line.trim_start().starts_with(&format!("{set}: {{"))).expect("a set").to_owned()
    };
    for (look, houses, halls) in [
        (Look::Temperate, "face: 'plaster', material: 'plasterWhite', frame: 'timber'", "face: 'blocks'"),
        (Look::Mountain, "face: 'rubble'", "face: 'blocks'"),
        (Look::Desert, "material: 'sandstone'", "face: 'stucco'"),
        (Look::Swamp, "face: 'planks'", "frame: 'timber'"),
    ] {
        let wears = look.wears();
        assert!(painted(WALL_SETS + wears.houses).contains(houses), "{look:?}'s houses");
        assert!(painted(WALL_SETS + wears.halls).contains(halls), "{look:?}'s halls");
    }
    let library = plans_library();
    for entry in &library.entries {
        let (plan, wears) = (&library.plans[&entry.id], entry.look.wears());
        let set = WALL_SETS + if entry.kind.civic() { wears.halls } else { wears.houses };
        assert!(plan.walls.iter().all(|wall| wall[0] == set), "{}: {:?}", entry.id, plan.walls);
        assert!(wears.roofs.contains(&plan.roofs[0][1]), "{}: {:?}", entry.id, plan.roofs);
        let most = if entry.kind == Kind::Tower { 5 } else { wears.storeys[1] };
        assert!((wears.storeys[0].min(most)..=most).contains(&entry.storeys), "{}", entry.id);
    }
}
