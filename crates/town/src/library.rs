//! The town library: every family's blocks in the order `FAMILIES` keeps them, each building's plan by model id from
//! `FIRST_ID` up, and the texts written to `content/world/town/`: `index.json` (what each family is and its blocks),
//! one file of blocks a family, one block a line, and `buildings.json`, the plans in the forged buildings' form.

use crate::families::FAMILIES;
use crate::lay::{Footprint, Props, lay};
use crate::plans::Plan;
use crate::{Block, FIRST_ID};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

/// The library: its blocks, each with the file it is written to, and its buildings' plans by model id.
#[derive(Debug, Clone, PartialEq)]
pub struct Library {
    pub blocks: Vec<(&'static str, Block)>,
    pub plans: BTreeMap<u32, Plan>,
}

/// The forged props' footprints from their table (`content/forged/props.json`).
pub fn footprints(table: &str) -> Result<Props, String> {
    #[derive(Deserialize)]
    struct Measure {
        min: [f64; 3],
        max: [f64; 3],
    }
    let read: BTreeMap<String, Measure> =
        serde_json::from_str(table).map_err(|error| format!("the forged props: {error}"))?;
    read.into_iter()
        .map(|(id, measure)| {
            let id = id.parse::<u32>().map_err(|_| format!("a prop id {id}"))?;
            Ok((
                id,
                Footprint {
                    x: [measure.min[0], measure.max[0]],
                    z: [measure.min[2], measure.max[2]],
                    low: measure.min[1],
                },
            ))
        })
        .collect()
}

/// Lays every family's blocks.
#[must_use]
pub fn library(props: &Props) -> Library {
    let mut next = FIRST_ID;
    let mut blocks = Vec::new();
    let mut plans = BTreeMap::new();
    for family in FAMILIES {
        for variant in 0..family.variants {
            let laid = lay(family, variant, &mut next, props);
            plans.extend(laid.plans);
            blocks.push((family.file, laid.block));
        }
    }
    Library { blocks, plans }
}

/// A value with every whole number written as one, as the forged tables write them.
pub(crate) fn tidy(value: Value) -> Value {
    match value {
        Value::Number(number) => match number.as_f64() {
            Some(float) if float.fract() == 0.0 && float.abs() < 9e15 => json!(float as i64),
            _ => Value::Number(number),
        },
        Value::Array(items) => Value::Array(items.into_iter().map(tidy).collect()),
        Value::Object(fields) => Value::Object(fields.into_iter().map(|(key, field)| (key, tidy(field))).collect()),
        other => other,
    }
}

pub(crate) fn line(value: &impl serde::Serialize) -> String {
    let value = serde_json::to_value(value).expect("a block or a plan always serializes");
    serde_json::to_string(&tidy(value)).expect("a value always serializes")
}

/// What the index says of the building types, for a reader of the files.
fn building_types() -> Value {
    json!({
        "0": "Alchemist", "2": "Armourer", "3": "Bank", "5": "Bookseller", "6": "Clothier", "7": "Furniture store",
        "8": "Gem store", "9": "General store", "10": "Library", "11": "Guild hall", "12": "Pawnbroker",
        "13": "Weaponsmith", "14": "Temple, chapel or shrine", "15": "Tavern", "16": "Palace",
        "17": "House", "18": "House", "19": "House", "20": "House",
        "21": "Barn: not walked into", "22": "Tower: not walked into",
        "note": "A door hands the game its building's type; 0 to 20 are walked into, and furnished by it."
    })
}

/// Every text of the library, by its file's name under `content/world/town/`.
#[must_use]
pub fn texts(library: &Library) -> Vec<(String, String)> {
    let mut files: BTreeMap<&str, Vec<String>> = BTreeMap::new();
    for (file, block) in &library.blocks {
        files.entry(file).or_default().push(line(block));
    }
    let prefixes: serde_json::Map<String, Value> = crate::families::FAMILIES
        .iter()
        .map(|family| {
            let names: Vec<&str> = library
                .blocks
                .iter()
                .filter(|(file, _)| *file == family.file)
                .map(|(_, block)| block.name.as_str())
                .collect();
            (family.key.to_owned(), json!({ "kind": family.kind, "file": family.file, "blocks": names }))
        })
        .collect();
    let rows: Vec<Value> = library
        .blocks
        .iter()
        .map(|(file, block)| json!([block.name, file, block.buildings.len(), block.props.len()]))
        .collect();
    let index = json!({
        "about": "The town library: World 2.0's blocks of our own (crates/town), each a 102.4 m square of lanes, plots, buildings and yards, written by `cargo run -p town --bin town_library` and held to it by its test. Its buildings' plans are in buildings.json, in the forged buildings' form; its props are the forged props'.",
        "frame": {
            "block": "A block is 102.4 m square, 16 x 16 ground tiles of 6.4 m.",
            "x": "metres east of the block's west edge",
            "y": "metres south of the block's north edge",
            "z": "metres up from the block's ground",
            "yaw": "degrees clockwise from north, turning a model's +z (its forward: x right, y up, z forward) towards east",
        },
        "buildings": "[modelId, x, y, z, yaw, buildingType, record]: a building of our own, its plan in buildings.json under its model id; record numbers its buildings from 0.",
        "props": "[modelId, x, y, z, yaw, scale]: a forged prop, its lowest point on the block's ground (a dungeon's entrance at its own lift).",
        "ground": "Base64 of 256 bytes, the 16 x 16 tiles of 6.4 m, row by row from the north-west tile. A byte is the tile's record, plus 64 for one quarter turn and 128 for two: 1 dirt, 2 grass, 10, 11, 12 and 51 the edges between them, 46 paving, 54 a ploughed field.",
        "buildingTypes": building_types(),
        "blocksColumns": ["name", "file", "buildings", "props"],
        "prefixes": prefixes,
        "blocks": rows,
    });
    let mut texts = vec![(
        "index.json".to_owned(),
        format!("{}\n", serde_json::to_string_pretty(&tidy(index)).expect("the index always serializes")),
    )];
    for (file, lines) in files {
        texts.push((file.to_owned(), format!("[\n{}\n]\n", lines.join(",\n"))));
    }
    let plans: Vec<String> = library.plans.iter().map(|(id, plan)| format!("\"{id}\": {}", line(plan))).collect();
    texts.push(("buildings.json".to_owned(), format!("{{\n{}\n}}\n", plans.join(",\n"))));
    texts
}
