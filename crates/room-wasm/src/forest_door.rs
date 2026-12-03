//! Explore's forest's doors: the tract a region's week's trip stands at a depth, laid whole, and its ground, both laid
//! by the `wilds` crate from the region, the week and the depth alone, so a page draws the forest the room lays.

use crate::hand_over;
use crate::passage_door::text_at;
use serde_json::json;
use std::cell::RefCell;
use wilds::{Door, Stop, Tract, Venture};

/// A stop by its region, week and depth.
type StopKey = (String, u64, u32);

thread_local! {
    /// The last tract laid, by its region, week and depth: a page asks for its plan, then its ground.
    static TRACT: RefCell<Option<(StopKey, Stop, Tract)>> = const { RefCell::new(None) };
}

/// The tract a region's week's trip stands at `depth`, laid once for every ask of it in turn; none for a region with
/// no forest.
fn with_tract<T>(region: &str, week: u64, depth: u32, use_tract: impl FnOnce(&Stop, &Tract) -> T) -> Option<T> {
    let key = (region.to_owned(), week, depth);
    let laid = TRACT.with(|laid| laid.borrow().as_ref().is_some_and(|(kept, _, _)| *kept == key));
    if !laid {
        let venture = Venture::of(wilds::forest(region)?, week);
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

/// The tract a region's week's trip stands at `depth`, laid whole, as JSON: its stop (its depth, its kind's key and
/// the name it is shown by), the region's climate and kit, its ground (every module set in it as [number, x, y, z,
/// turn, scale, lift], the blocks its modules stand as, as [west, north, east, south, top], and the square its ground
/// is laid in), its trail and how far either side of it is kept clear, and its sites (where a body arrives and faces,
/// its way in and its way on). Empty for a region with no forest.
#[must_use]
pub fn forest_tract_json(region: &str, week: u64, depth: u32) -> String {
    let json = |stop: &Stop, tract: &Tract| {
        let forest = wilds::forest(region)?;
        let placements: Vec<[f64; 7]> = tract
            .placements
            .iter()
            .map(|each| [f64::from(each.module), each.at[0], each.at[1], each.at[2], each.turn, each.scale, each.lift])
            .collect();
        let blocks: Vec<[f64; 5]> =
            tract.blocks.iter().map(|block| [block.min_x, block.min_y, block.max_x, block.max_y, block.top]).collect();
        Some(
            json!({
                "stop": { "depth": stop.depth, "kind": tract.key, "name": stop.name },
                "climate": forest.climate,
                "kit": forest.kit,
                "ground": { "placements": placements, "blocks": blocks, "ring": tract.bounds },
                "trail": tract.trail,
                "trailHalf": tract.trail_half,
                "sites": {
                    "arrive": tract.arrive,
                    "facing": tract.facing,
                    "wayIn": door_json(&tract.way_in),
                    "wayOn": door_json(&tract.way_on),
                },
            })
            .to_string(),
        )
    };
    with_tract(region, week, depth, json).flatten().unwrap_or_default()
}

/// A tract's ground as `movement::Heights::to_floats` gives it, little-endian, in the tract's own frame: what a page
/// predicts its body on, to the bit. Empty for a region with no forest.
#[must_use]
pub fn forest_heights(region: &str, week: u64, depth: u32) -> Vec<u8> {
    let floats = with_tract(region, week, depth, |_, tract| tract.ground.to_floats()).unwrap_or_default();
    floats.iter().flat_map(|number| number.to_le_bytes()).collect()
}

/// The tract a region's week's trip stands at `depth` as JSON (`forest_tract_json`), its region's name written at
/// `address`.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_forest_tract(week: u32, depth: u32, address: *const u8, length: usize) -> u64 {
    // SAFETY: as this function's own.
    let region = unsafe { text_at(address, length) };
    hand_over(forest_tract_json(&region, u64::from(week), depth).into_bytes())
}

/// A tract's ground's numbers (`forest_heights`).
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_forest_heights(week: u32, depth: u32, address: *const u8, length: usize) -> u64 {
    // SAFETY: as this function's own.
    let region = unsafe { text_at(address, length) };
    hand_over(forest_heights(&region, u64::from(week), depth))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const REGION: &str = "The Beacon Shore";

    #[test]
    fn a_page_reads_a_tract_of_the_forest_and_its_ground() {
        let tract: Value = serde_json::from_str(&forest_tract_json(REGION, 2_900, 3)).unwrap();
        assert_eq!(tract["stop"]["depth"], 3);
        assert_eq!(tract["climate"], "temperate-coast");
        assert!(tract["ground"]["placements"].as_array().unwrap().len() > 500);
        assert_eq!(tract["ground"]["ring"].as_array().unwrap().len(), 4);
        let floats = forest_heights(REGION, 2_900, 3);
        assert_eq!(floats.len() % 8, 0);
        let number = |at: usize| f64::from_le_bytes(floats[at * 8..at * 8 + 8].try_into().unwrap());
        let (columns, rows) = (number(3), number(4));
        assert_eq!(floats.len() / 8, 5 + (columns * rows) as usize);
    }

    #[test]
    fn a_region_with_no_forest_answers_nothing() {
        assert_eq!(forest_tract_json("Nowhere", 2_900, 1), "");
        assert!(forest_heights("Nowhere", 2_900, 1).is_empty());
    }
}
