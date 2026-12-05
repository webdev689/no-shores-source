//! Explore's forest's doors: the tract a hub town's week's trip stands at a depth, laid whole, and its ground, both
//! laid by the `wilds` crate from the hub, the week and the depth alone, so a page draws the forest the room lays.

use crate::isle_door::nodes_json;
use crate::{hand_over, text_at};
use room::forest_dead::DeadKind;
use serde_json::json;
use std::cell::RefCell;
use wilds::{Door, Stop, Tract, Venture};

/// A stop by its hub, week and depth.
type StopKey = (String, u64, u32);

thread_local! {
    /// The last tract laid, by its hub, week and depth: a page asks for its plan, then its ground.
    static TRACT: RefCell<Option<(StopKey, Stop, Tract)>> = const { RefCell::new(None) };
}

/// The tract a hub's week's trip stands at `depth`, laid once for every ask of it in turn; none for a hub with no
/// forest.
pub(crate) fn with_tract<T>(hub: &str, week: u64, depth: u32, use_tract: impl FnOnce(&Stop, &Tract) -> T) -> Option<T> {
    let key = (hub.to_owned(), week, depth);
    let laid = TRACT.with(|laid| laid.borrow().as_ref().is_some_and(|(kept, _, _)| *kept == key));
    if !laid {
        let venture = Venture::of(wilds::forest(hub)?, week);
        let stop = venture.stop(depth);
        let tract = venture.tract(&stop);
        TRACT.with(|laid| *laid.borrow_mut() = Some((key, stop, tract)));
    }
    TRACT.with(|laid| laid.borrow().as_ref().map(|(_, stop, tract)| use_tract(stop, tract)))
}

/// A way into or out of a tract as JSON.
fn door_json(door: &Door) -> serde_json::Value {
    json!({ "at": door.at, "facing": door.facing })
}

/// A block's dungeon's door as JSON: where it stands and faces out, its module set as the ground's are, the blocks it
/// stands as, the style and seed of the dungeon behind it and its tier at `depth`; null for a block with none.
fn dungeon_door_json(tract: &Tract, depth: u32) -> serde_json::Value {
    let Some(door) = room::door_of(tract) else { return serde_json::Value::Null };
    let module = room::door_placement(tract, &door);
    let placed = module
        .map(|each| [f64::from(each.module), each.at[0], each.at[1], each.at[2], each.turn, each.scale, each.lift]);
    let blocks = module.map(|each| isle::dressing::blocks(&[each])).unwrap_or_default();
    let blocks: Vec<[f64; 5]> =
        blocks.iter().map(|block| [block.min_x, block.min_y, block.max_x, block.max_y, block.top]).collect();
    json!({
        "at": door.at,
        "facing": door.facing,
        "module": placed,
        "blocks": blocks,
        "style": door.style,
        "seed": door.seed,
        "tier": room::dungeon_tier(depth),
    })
}

/// The tract a hub's week's trip stands at `depth`, laid whole, as JSON: its stop, what a page draws of any tract
/// (`laid_json`; the region round its hub's middle lights it), whether it is barren, its dungeon's door
/// (`dungeon_door_json`) or null, its dead (each where it lies, its facing, kind, note and look's number), its
/// questline's marked body and cache (`room::forest_dead`), and its life skills' nodes in the room's order, as an
/// island's plan lists them (`room::gather::forest_nodes`). Empty for a hub with no forest.
#[must_use]
pub fn forest_tract_json(hub: &str, week: u64, depth: u32) -> String {
    let json = |stop: &Stop, tract: &Tract| {
        let (dead, marks) = room::forest_dead::dead_of(tract, (hub, week, depth));
        let kind = |kind| match kind {
            DeadKind::Posed => "posed",
            DeadKind::Note => "note",
            DeadKind::Search => "search",
        };
        let dead: Vec<serde_json::Value> = dead
            .iter()
            .map(|body| json!({ "at": body.at, "facing": body.facing, "kind": kind(body.kind), "note": body.note, "look": body.look }))
            .collect();
        let mut laid = laid_json(hub, tract)?;
        laid.extend(json_map(json!({
            "stop": { "depth": stop.depth, "kind": tract.key, "name": stop.name },
            "barren": room::barren(&tract.key, tract.seed),
            "door": dungeon_door_json(tract, stop.depth),
            "dead": dead,
            "marks": { "body": marks.body, "cache": marks.cache },
            "nodes": nodes_json(&room::gather::forest_nodes(tract)),
        })));
        Some(serde_json::Value::Object(laid).to_string())
    };
    with_tract(hub, week, depth, json).flatten().unwrap_or_default()
}

/// What a page draws of any tract of `hub`'s forest: its forest's climate, the middle of the region round its hub,
/// its ground (each module as [number, x, y, z, turn, scale, lift], the blocks they stand as, as [west, north, east,
/// south, top], and its square), where nothing grows (each [x, y, reach]), its trail and its clearance, its sites
/// (arrival, facing, way in, way on) and its pond (its middle, its water's level, its bed's and how far round it
/// nothing grows) or null. None for a hub with no forest.
pub(crate) fn laid_json(hub: &str, tract: &Tract) -> Option<serde_json::Map<String, serde_json::Value>> {
    let forest = wilds::forest(hub)?;
    let region = world::regions::of_node(hub)?;
    let placements: Vec<[f64; 7]> = tract
        .placements
        .iter()
        .map(|each| [f64::from(each.module), each.at[0], each.at[1], each.at[2], each.turn, each.scale, each.lift])
        .collect();
    let blocks: Vec<[f64; 5]> =
        tract.blocks.iter().map(|block| [block.min_x, block.min_y, block.max_x, block.max_y, block.top]).collect();
    Some(json_map(json!({
        "climate": forest.climate,
        "regionAt": region.centre,
        "ground": { "placements": placements, "blocks": blocks, "ring": tract.bounds },
        "bare": tract.bare.iter().map(|&([x, y], reach)| [x, y, reach]).collect::<Vec<_>>(),
        "trail": tract.trail,
        "trailHalf": tract.trail_half,
        "sites": {
            "arrive": tract.arrive,
            "facing": tract.facing,
            "wayIn": door_json(&tract.way_in),
            "wayOn": door_json(&tract.way_on),
        },
        "pond": tract.pond.map(|pond| {
            json!({ "at": pond.at, "level": pond.level, "bed": pond.bed, "reach": wilds::POND_CLEAR_M })
        }),
    })))
}

/// A JSON object's fields.
pub(crate) fn json_map(value: serde_json::Value) -> serde_json::Map<String, serde_json::Value> {
    match value {
        serde_json::Value::Object(map) => map,
        _ => serde_json::Map::new(),
    }
}

/// A tract's ground as `movement::Heights::to_floats` gives it, little-endian, in the tract's own frame: what a page
/// predicts its body on, to the bit. Empty for a hub with no forest.
#[must_use]
pub fn forest_heights(hub: &str, week: u64, depth: u32) -> Vec<u8> {
    let floats = with_tract(hub, week, depth, |_, tract| tract.ground.to_floats()).unwrap_or_default();
    floats.iter().flat_map(|number| number.to_le_bytes()).collect()
}

/// The tract a hub's week's trip stands at `depth` as JSON (`forest_tract_json`), the hub's node id written at
/// `address`.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_forest_tract(week: u32, depth: u32, address: *const u8, length: usize) -> u64 {
    // SAFETY: as this function's own.
    let hub = unsafe { text_at(address, length) };
    hand_over(forest_tract_json(&hub, u64::from(week), depth).into_bytes())
}

/// A tract's ground's numbers (`forest_heights`).
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_forest_heights(week: u32, depth: u32, address: *const u8, length: usize) -> u64 {
    // SAFETY: as this function's own.
    let hub = unsafe { text_at(address, length) };
    hand_over(forest_heights(&hub, u64::from(week), depth))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const HUB: &str = "underbough";

    #[test]
    fn a_page_reads_a_tract_of_the_forest_and_its_ground() {
        let tract: Value = serde_json::from_str(&forest_tract_json(HUB, 2_900, 3)).unwrap();
        assert_eq!(tract["stop"]["depth"], 3);
        assert_eq!(tract["climate"], "temperate-coast");
        let centre = &world::regions::of_node(HUB).unwrap().centre;
        assert_eq!(tract["regionAt"], json!(centre), "the Beacon Shore's middle lights it");
        assert!(tract["ground"]["placements"].as_array().unwrap().len() > 500);
        let laid = with_tract(HUB, 2_900, 3, |_, tract| room::forest_dead::dead_of(tract, (HUB, 2_900, 3))).unwrap();
        assert_eq!(tract["dead"].as_array().unwrap().len(), laid.0.len(), "the dead the room lays");
        assert_eq!(tract["marks"]["cache"], json!(laid.1.cache));
        assert_eq!(tract["ground"]["ring"].as_array().unwrap().len(), 4);
        let room = with_tract(HUB, 2_900, 3, |_, tract| room::Room::forest(tract, (HUB, 2_900, 3))).unwrap();
        let placements = tract["ground"]["placements"].as_array().unwrap();
        let nodes = tract["nodes"].as_array().unwrap();
        assert!(!room.nodes().is_empty(), "a block stands nodes");
        assert_eq!(nodes.len(), room.nodes().len(), "the nodes the room stands");
        for (node, stood) in nodes.iter().zip(room.nodes()) {
            let placement = node[0].as_u64().unwrap() as u32;
            assert_eq!(stood.look, room::gather::Look::Placement(placement), "in the room's order");
            let skill = if node[1] == 0 { gear::skills::Skill::Forestry } else { gear::skills::Skill::Gathering };
            assert_eq!(stood.skill, skill, "a tree felled, a fern reaped");
            assert!((placement as usize) < placements.len());
        }
        let floats = forest_heights(HUB, 2_900, 3);
        assert_eq!(floats.len() % 8, 0);
        let number = |at: usize| f64::from_le_bytes(floats[at * 8..at * 8 + 8].try_into().unwrap());
        let (columns, rows) = (number(3), number(4));
        assert_eq!(floats.len() / 8, 5 + (columns * rows) as usize);
    }

    #[test]
    fn a_page_reads_whether_a_tract_is_barren_and_its_dungeons_door() {
        let read = |depth: u32| serde_json::from_str::<Value>(&forest_tract_json(HUB, 2_900, depth)).unwrap();
        let with = (1..).map(read).find(|tract| !tract["door"].is_null()).expect("a block with a door");
        let door = &with["door"];
        assert_eq!(door["module"].as_array().map(Vec::len), Some(7), "its module set");
        assert!(!door["blocks"].as_array().unwrap().is_empty(), "solid");
        assert!(["caverns", "crypt", "mines"].contains(&door["style"].as_str().unwrap()));
        assert!(["normal", "elite", "abyss"].contains(&door["tier"].as_str().unwrap()));
        let glade = (1..).map(read).find(|tract| tract["stop"]["kind"] == "glade").expect("a glade");
        assert_eq!((&glade["barren"], &glade["door"]), (&json!(true), &Value::Null), "barren, no dungeon");
    }

    #[test]
    fn a_page_reads_a_blocks_pond_where_it_holds_one_and_its_dug_ground() {
        let read = |depth: u32| serde_json::from_str::<Value>(&forest_tract_json(HUB, 2_900, depth)).unwrap();
        assert_eq!(read(1)["pond"], Value::Null, "none in the first block");
        let pond = &read(7)["pond"];
        let laid = with_tract(HUB, 2_900, 7, |_, tract| tract.pond).unwrap().expect("a pond in the seventh");
        assert_eq!(pond["at"], json!(laid.at));
        assert_eq!((pond["level"].as_f64(), pond["bed"].as_f64()), (Some(laid.level), Some(laid.bed)));
        assert_eq!(pond["reach"].as_f64(), Some(wilds::POND_CLEAR_M));
        // The ground the page draws and predicts on is dug: the bed under the middle, as the room stands it.
        let ground = forest_heights(HUB, 2_900, 7);
        let floats: Vec<f64> =
            ground.chunks_exact(8).map(|bytes| f64::from_le_bytes(bytes.try_into().unwrap())).collect();
        let heights = movement::Heights::from_floats(&floats).expect("a grid");
        let middle = movement::Terrain::height_at(&heights, laid.at[0], laid.at[1]);
        assert_eq!(middle, laid.bed);
        let room = with_tract(HUB, 2_900, 7, |_, tract| room::Room::forest(tract, (HUB, 2_900, 7))).unwrap();
        let nodes = read(7)["nodes"].as_array().unwrap().len();
        assert_eq!(room.nodes().len(), nodes + 1, "the pond's node after the trees' and the ferns'");
    }

    #[test]
    fn a_hub_with_no_forest_answers_nothing() {
        assert_eq!(forest_tract_json("Nowhere", 2_900, 1), "");
        assert!(forest_heights("Nowhere", 2_900, 1).is_empty());
    }
}
