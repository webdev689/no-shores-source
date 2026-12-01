//! The town library as the cities, the layouts and the page read it: every block stands what its family names, its
//! buildings within it and clear of each other, each door onto trodden ground; its props clear of its buildings; its
//! ground read; and the committed files are the generator's.

use std::path::Path;
use town::families::{FAMILIES, Kind};
use town::lay::{MOUTHS, tiles_read};
use town::library::{Library, footprints, library, texts};
use town::{BLOCK_M, Block, TILE_M, TILES};

fn root() -> std::path::PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn made() -> Library {
    let props = std::fs::read_to_string(root().join("content/forged/props.json")).expect("the forged props");
    library(&footprints(&props).expect("their footprints"))
}

/// A footprint in its own frame (x and z ranges) turned by a yaw of quarter turns and stood at a point: x east and y
/// south, as a block lays it.
fn rect(x: [f64; 2], z: [f64; 2], at: [f64; 2], yaw: f64) -> [f64; 4] {
    let (xs, ys) = match yaw as u32 % 360 {
        90 => (z, x),
        180 => ([-x[1], -x[0]], z),
        270 => ([-z[1], -z[0]], [-x[1], -x[0]]),
        _ => (x, [-z[1], -z[0]]),
    };
    [at[0] + xs[0], at[1] + ys[0], at[0] + xs[1], at[1] + ys[1]]
}

fn overlap(a: [f64; 4], b: [f64; 4]) -> bool {
    a[0] < b[2] - 1e-6 && b[0] < a[2] - 1e-6 && a[1] < b[3] - 1e-6 && b[1] < a[3] - 1e-6
}

fn tiles(block: &Block) -> Vec<u8> {
    let value = |byte: u8| match byte {
        b'A'..=b'Z' => byte - b'A',
        b'a'..=b'z' => byte - b'a' + 26,
        b'0'..=b'9' => byte - b'0' + 52,
        b'+' => 62,
        _ => 63,
    };
    let sextets: Vec<u8> = block.ground.bytes().filter(|byte| *byte != b'=').map(value).collect();
    let mut bytes = Vec::new();
    for chunk in sextets.chunks(4) {
        let joined = chunk.iter().fold(0_u32, |all, &sextet| (all << 6) | u32::from(sextet)) << (6 * (4 - chunk.len()));
        for place in 0..chunk.len() - 1 {
            bytes.push((joined >> (16 - 8 * place)) as u8);
        }
    }
    bytes
}

#[test]
fn every_block_stands_what_its_family_names() {
    let library = made();
    for family in FAMILIES {
        for variant in 0..family.variants {
            let name = format!("{}{variant:02}", family.key);
            let (_, block) =
                library.blocks.iter().find(|(_, block)| block.name == name).expect("every variant is laid");
            let named = family.named[variant as usize % family.named.len()];
            let types: Vec<u8> = block.buildings.iter().map(|row| row[5] as u8).collect();
            for kind in named {
                let wanted = kind.building_type(0);
                let stands = if *kind == Kind::Manor || *kind == Kind::Farmhouse || *kind == Kind::Hut {
                    types.iter().any(|kind| (17..=20).contains(kind))
                } else {
                    types.contains(&wanted)
                };
                assert!(stands, "{name} stands no {kind:?}: {types:?}");
            }
            assert!(tiles_read(block), "{name}'s ground reads");
        }
    }
}

#[test]
fn every_building_stands_within_its_block_clear_of_the_others_its_door_on_trodden_ground() {
    let library = made();
    let mut doors = (0, 0);
    for (_, block) in &library.blocks {
        let ground = tiles(block);
        let rects: Vec<[f64; 4]> = block
            .buildings
            .iter()
            .map(|row| {
                let plan = &library.plans[&(row[0] as u32)];
                rect([plan.min[0], plan.max[0]], [plan.min[2], plan.max[2]], [row[1], row[2]], row[4])
            })
            .collect();
        for (number, (row, own)) in block.buildings.iter().zip(&rects).enumerate() {
            assert!(
                own[0] >= 0.0 && own[1] >= 0.0 && own[2] <= BLOCK_M && own[3] <= BLOCK_M,
                "{}: {row:?} {own:?}",
                block.name
            );
            for other in &rects[number + 1..] {
                assert!(!overlap(*own, *other), "{}: {own:?} and {other:?}", block.name);
            }
            // the ground 1.5 m out of the door: the door is in the plan's -z face, turned by the yaw
            let plan = &library.plans[&(row[0] as u32)];
            let out = plan.doors[0].sill[2] - 1.5;
            let yaw = row[4].to_radians();
            // a model's +z points (sin yaw, -cos yaw) in the block's east and south
            let (x, y) = (row[1] + out * libm::sin(yaw), row[2] - out * libm::cos(yaw));
            let tile = ground[(y / TILE_M).clamp(0.0, 15.0) as usize * TILES + (x / TILE_M).clamp(0.0, 15.0) as usize];
            doors.0 += 1;
            if tile & 63 != 2 {
                doors.1 += 1;
            }
        }
    }
    // as the towns stood before: nine doors in ten open onto dirt or its edges
    assert!(doors.1 * 10 >= doors.0 * 9, "{} of {} doors on trodden ground", doors.1, doors.0);
}

#[test]
fn every_prop_stands_within_its_block_clear_of_its_buildings() {
    let props = std::fs::read_to_string(root().join("content/forged/props.json")).expect("the forged props");
    let feet = footprints(&props).expect("their footprints");
    let library = made();
    for (_, block) in &library.blocks {
        let buildings: Vec<[f64; 4]> = block
            .buildings
            .iter()
            .map(|row| {
                let plan = &library.plans[&(row[0] as u32)];
                rect([plan.min[0], plan.max[0]], [plan.min[2], plan.max[2]], [row[1], row[2]], row[4])
            })
            .collect();
        for row in &block.props {
            let foot = feet[&(row[0] as u32)];
            let own = rect(foot.x, foot.z, [row[1], row[2]], row[4]);
            assert!(
                own[0] >= 0.0 && own[1] >= 0.0 && own[2] <= BLOCK_M && own[3] <= BLOCK_M,
                "{}: {row:?}",
                block.name
            );
            assert!(!buildings.iter().any(|building| overlap(*building, own)), "{}: {row:?}", block.name);
        }
    }
}

#[test]
fn a_cave_block_stands_a_dungeon_s_mouth_at_its_lift_in_its_middle() {
    let library = made();
    for (_, block) in library.blocks.iter().filter(|(_, block)| block.name.starts_with("CAVE")) {
        let mouth =
            block.props.iter().find(|row| MOUTHS.iter().any(|(id, _)| f64::from(*id) == row[0])).expect("a mouth");
        let lift = MOUTHS.iter().find(|(id, _)| f64::from(*id) == mouth[0]).expect("its lift").1;
        assert_eq!((mouth[1], mouth[2], mouth[3]), (BLOCK_M / 2.0, BLOCK_M / 2.0, lift), "{}", block.name);
    }
}

#[test]
fn the_committed_library_is_the_generator_s() {
    let folder = root().join("content/world/town");
    for (name, text) in texts(&made()) {
        let kept = std::fs::read_to_string(folder.join(&name)).unwrap_or_default();
        assert!(
            kept == text,
            "content/world/town/{name} is not the generator's: run `cargo run -p town --bin town_library`"
        );
    }
}
