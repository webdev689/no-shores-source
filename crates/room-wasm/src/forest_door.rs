//! Explore's forest's doors: the tract a hub town's week's trip stands at a depth, laid whole, and its ground, both
//! laid by the `wilds` crate from the hub, the week and the depth alone, so a page draws the forest the room lays.

use crate::hand_over;
use crate::passage_door::text_at;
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

/// The tract a hub's week's trip stands at `depth`, laid whole, as JSON: its stop (its depth, its kind's key and the
/// name it is shown by), the forest's climate, the middle of the region round its hub in the world (whose sky lights
/// it), its ground (every module set in it as [number, x, y, z, turn, scale, lift], the blocks its modules stand as, as
/// [west, north, east, south, top], and the square its ground is laid in), where nothing grows (each [x, y, reach]),
/// its trail and how far either side of it is kept clear, its sites (where a body arrives and faces, its way in and
/// its way on), its dead (each where it lies, the way it faces, its kind, its note's place among the notes and the
/// number its look is drawn from) and where its questline's marked body lies and its cache stands
/// (`room::forest_dead`). Empty for a hub with no forest.
#[must_use]
pub fn forest_tract_json(hub: &str, week: u64, depth: u32) -> String {
    let json = |stop: &Stop, tract: &Tract| {
        let forest = wilds::forest(hub)?;
        let region = world::regions::of_node(hub)?;
        let placements: Vec<[f64; 7]> = tract
            .placements
            .iter()
            .map(|each| [f64::from(each.module), each.at[0], each.at[1], each.at[2], each.turn, each.scale, each.lift])
            .collect();
        let blocks: Vec<[f64; 5]> =
            tract.blocks.iter().map(|block| [block.min_x, block.min_y, block.max_x, block.max_y, block.top]).collect();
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
        Some(
            json!({
                "stop": { "depth": stop.depth, "kind": tract.key, "name": stop.name },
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
                "dead": dead,
                "marks": { "body": marks.body, "cache": marks.cache },
            })
            .to_string(),
        )
    };
    with_tract(hub, week, depth, json).flatten().unwrap_or_default()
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
        let floats = forest_heights(HUB, 2_900, 3);
        assert_eq!(floats.len() % 8, 0);
        let number = |at: usize| f64::from_le_bytes(floats[at * 8..at * 8 + 8].try_into().unwrap());
        let (columns, rows) = (number(3), number(4));
        assert_eq!(floats.len() / 8, 5 + (columns * rows) as usize);
    }

    #[test]
    fn a_hub_with_no_forest_answers_nothing() {
        assert_eq!(forest_tract_json("Nowhere", 2_900, 1), "");
        assert!(forest_heights("Nowhere", 2_900, 1).is_empty());
    }
}
