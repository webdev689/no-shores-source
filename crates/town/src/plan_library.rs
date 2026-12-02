//! The plan library: for each look, each kind a body or a town stands, a few sizes and a few variants of each, a
//! building's plan, by model id from `FIRST_PLAN_ID` up. Rust builds it once in memory (`plans_library`), and
//! `cargo run -p town --bin town_library` writes it to `content/world/town/`: `plans.json`, the plans in the forged
//! buildings' form the page's drawer reads, and `index.json`, the looks, the kinds and each look's plans by kind and
//! size.

use crate::Draws;
use crate::kinds::{Kind, Trade};
use crate::looks::Look;
use crate::plans::{DOOR_RECORDS, Plan, Rear, Shape, plan};
use serde_json::{Map, Value, json};
use std::collections::BTreeMap;
use std::sync::OnceLock;

/// The first of the plan library's model ids: past every forged model's.
pub const FIRST_PLAN_ID: u32 = 1_100_000_000;
/// Each kind's sizes in a look, from its least to its most, and each size's variants.
pub const SIZES: u32 = 3;
pub const VARIANTS: u32 = 4;
/// The share of plans with a balcony (on two storeys or more), a ledge, and a rear wing (where the plan is deep enough
/// and stands two storeys or more).
const BALCONY: f64 = 0.35;
const LEDGE: f64 = 0.4;
const REAR: f64 = 0.4;

/// A plan's place in the library.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Entry {
    pub id: u32,
    pub look: Look,
    pub kind: Kind,
    pub size: u32,
    pub variant: u32,
    pub storeys: u8,
}

/// The plan library: its plans by model id, and where each stands, in id order.
#[derive(Debug, Clone, PartialEq)]
pub struct PlanLibrary {
    pub plans: BTreeMap<u32, Plan>,
    pub entries: Vec<Entry>,
}

/// The plan library, made once.
pub fn plans_library() -> &'static PlanLibrary {
    static LIBRARY: OnceLock<PlanLibrary> = OnceLock::new();
    LIBRARY.get_or_init(make)
}

fn make() -> PlanLibrary {
    let mut plans = BTreeMap::new();
    let mut entries = Vec::new();
    let mut id = FIRST_PLAN_ID;
    for look in Look::ALL {
        for kind in Kind::PLANNED {
            for size in 0..SIZES {
                for variant in 0..VARIANTS {
                    let shape = shape(look, kind, size, variant, &mut Draws::new(id));
                    plans.insert(id, plan(&shape));
                    entries.push(Entry { id, look, kind, size, variant, storeys: shape.storeys });
                    id += 1;
                }
            }
        }
    }
    PlanLibrary { plans, entries }
}

/// A plan's shape: its kind's ground at its size, its storeys within its kind's and its look's (a tower keeps its
/// own), its look's walls and roofs, and its massing drawn.
fn shape(look: Look, kind: Kind, size: u32, variant: u32, draws: &mut Draws) -> Shape {
    let (own, wears) = (kind.size(), look.wears());
    let share = f64::from(size) / f64::from(SIZES - 1);
    let width = crate::hundredth(own.width[0] + (own.width[1] - own.width[0]) * share);
    let depth = crate::hundredth(own.depth[0] + (own.depth[1] - own.depth[0]) * share);
    let most = if kind == Kind::Tower { own.storeys[1] } else { own.storeys[1].min(wears.storeys[1]) };
    let storeys = draws.whole(u32::from(own.storeys[0].min(most)), u32::from(most)) as u8;
    let flat = kind == Kind::Tower || draws.chance(wears.flat);
    let pitch = if flat { 0.0 } else { crate::hundredth(draws.between(wears.pitch[0], wears.pitch[1])) };
    let balcony = draws.chance(BALCONY);
    let ledge = kind == Kind::Tower || draws.chance(LEDGE);
    let rear = draws.chance(REAR).then(|| Rear {
        depth: crate::hundredth(draws.between(0.35, 0.5)),
        width: crate::hundredth(draws.between(0.4, 0.6)),
        left: draws.chance(0.5),
    });
    let look = crate::plans::Look {
        wall: if kind.civic() { wears.halls } else { wears.houses },
        roof: wears.roofs[variant as usize % 2],
        door: draws.whole(0, DOOR_RECORDS - 1),
    };
    Shape { width, depth, storeys, pitch, lofty: own.lofty, balcony, ledge, rear, look }
}

/// Every kind a town's building may be, a shop once for each trade.
fn kinds() -> impl Iterator<Item = Kind> {
    Kind::PLANNED
        .into_iter()
        .filter(|kind| !matches!(kind, Kind::Shop(_)))
        .chain(Trade::ALL.into_iter().map(Kind::Shop))
}

/// The library's texts, by their files' paths under `content/world/town/`.
#[must_use]
pub fn plan_texts(library: &PlanLibrary) -> Vec<(String, String)> {
    let looks: Map<String, Value> = Look::ALL
        .iter()
        .map(|look| {
            let wears = look.wears();
            let set = |offset: u32| crate::plans::WALL_SETS + offset;
            (
                look.key().to_owned(),
                json!({
                    "houses": set(wears.houses),
                    "halls": set(wears.halls),
                    "roofs": wears.roofs,
                    "flat": wears.flat,
                    "pitch": wears.pitch,
                    "storeys": wears.storeys,
                    "biomes": wears.biomes,
                }),
            )
        })
        .collect();
    let kinds: Map<String, Value> = kinds()
        .map(|kind| (kind.key(), json!({ "plans": kind.plans_key(), "walkedInto": kind.walked_into() })))
        .collect();
    let mut by_look: BTreeMap<&str, BTreeMap<&str, Vec<[f64; 4]>>> = BTreeMap::new();
    for entry in &library.entries {
        let plan = &library.plans[&entry.id];
        let row = [
            f64::from(entry.id),
            crate::hundredth(plan.max[0] - plan.min[0]),
            crate::hundredth(plan.max[2] - plan.min[2]),
            f64::from(entry.storeys),
        ];
        by_look.entry(entry.look.key()).or_default().entry(entry.kind.plans_key()).or_default().push(row);
    }
    // each row is written on a line of its own: marked as a string here, and unquoted once the index is printed
    let mut rows_of: BTreeMap<&str, BTreeMap<&str, Vec<String>>> = BTreeMap::new();
    for (look, kinds) in &mut by_look {
        for (kind, rows) in kinds {
            rows.sort_by(|one, two| (one[1] * one[2]).total_cmp(&(two[1] * two[2])).then(one[0].total_cmp(&two[0])));
            let lines = rows.iter().map(|row| format!("@{}", line(row))).collect();
            rows_of.entry(look).or_default().insert(kind, lines);
        }
    }
    let index = json!({
        "about": "The plan library: each look's buildings' plans by kind and size (crates/town), written by `cargo run -p town --bin town_library` and held to it by its test. The plans are in plans.json, in the forged buildings' form; a plan's box takes in its eaves, its door opens on its -z side.",
        "looks": looks,
        "looksColumns": {
            "houses": "the wall set its houses wear, its window record 3",
            "halls": "the wall set its temples, chapels, halls, banks, libraries, palaces, towers and shrines wear",
            "roofs": "its roofs' records of 1069: 0 slate, 1 tiles, 2 shingles, 3 thatch",
            "flat": "the share of its roofs laid flat",
            "pitch": "a pitched roof's rise over its half-span, least and most",
            "storeys": "its buildings' storeys, least and most (a tower keeps its own)",
            "biomes": "the continents' biomes whose towns wear it",
        },
        "kinds": kinds,
        "plansColumns": ["id", "width", "depth", "storeys"],
        "plans": rows_of,
    });
    let plans: Vec<String> = library.plans.iter().map(|(id, plan)| format!("\"{id}\": {}", line(plan))).collect();
    vec![
        (
            "index.json".to_owned(),
            format!(
                "{}\n",
                unquoted(&serde_json::to_string_pretty(&tidy(index)).expect("the index always serializes"))
            ),
        ),
        ("plans.json".to_owned(), format!("{{\n{}\n}}\n", plans.join(",\n"))),
    ]
}

/// A value with every whole number written as one, as the forged tables write them.
fn tidy(value: Value) -> Value {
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

/// A value on one line, its whole numbers written as such.
fn line(value: &impl serde::Serialize) -> String {
    let value = serde_json::to_value(value).expect("a plan always serializes");
    serde_json::to_string(&tidy(value)).expect("a value always serializes")
}

/// The index's text with each row marked `"@[...]"` written as the row itself.
fn unquoted(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(start) = rest.find("\"@") {
        out.push_str(&rest[..start]);
        let row = &rest[start + 2..];
        let end = row.find('"').expect("a marked row ends in a quote");
        out.push_str(&row[..end]);
        rest = &row[end + 1..];
    }
    out.push_str(rest);
    out
}
