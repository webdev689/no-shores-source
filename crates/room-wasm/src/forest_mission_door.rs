//! A mission's block out in its node's forest (`room::forest_mission`): its tract, laid whole from its kind and seed
//! as its run's room lays it, and its ground, so a page draws and predicts on the run's own ground.

use crate::forest_door::{json_map, laid_json};
use crate::{hand_over, text_at};
use serde_json::json;
use std::cell::RefCell;
use wilds::Tract;

thread_local! {
    /// The last mission's block laid, by its mission's id: a page asks for its plan, then its ground.
    static TRACT: RefCell<Option<(String, Tract)>> = const { RefCell::new(None) };
}

/// The block of the mission `id`, laid once for every ask of it in turn; none for a mission not out in the forest.
pub(crate) fn with_mission_tract<T>(id: &str, use_tract: impl FnOnce(&Tract) -> T) -> Option<T> {
    let laid = TRACT.with(|laid| laid.borrow().as_ref().is_some_and(|(kept, _)| kept == id));
    if !laid {
        let tract = room::forest_mission::mission_tract(gear::missions::mission(id)?)?;
        TRACT.with(|laid| *laid.borrow_mut() = Some((id.to_owned(), tract)));
    }
    TRACT.with(|laid| laid.borrow().as_ref().map(|(_, tract)| use_tract(tract)))
}

/// The block of the mission `id` as JSON, as a block of a week's trip is (`forest_door::forest_tract_json`): its stop
/// at depth 0, named for the mission; what a page draws of any tract (`laid_json`); never barren, with no door, no
/// dead and no nodes, its marks at its arrival as a block's are with too few spots; and its places, each its name,
/// its middle and its reach, in the way's order (`forest_places`). Empty for a mission not out in the forest.
#[must_use]
pub fn mission_tract_json(id: &str) -> String {
    let json = |tract: &Tract| {
        let def = gear::missions::mission(id)?;
        let places = room::forest_mission::forest_places(def, tract);
        let mut laid = laid_json(&def.node, tract)?;
        laid.extend(json_map(json!({
            "stop": { "depth": 0, "kind": tract.key, "name": def.name },
            "barren": false,
            "door": null,
            "dead": [],
            "marks": { "body": tract.arrive, "cache": tract.arrive },
            "nodes": [],
            "places": places.iter().map(|place| json!({ "name": place.name, "at": place.at, "radius": place.radius }))
                .collect::<Vec<_>>(),
        })));
        Some(serde_json::Value::Object(laid).to_string())
    };
    with_mission_tract(id, json).flatten().unwrap_or_default()
}

/// The ground of the mission `id`'s block as `movement::Heights::to_floats` gives it, little-endian: what a page
/// predicts its body on, to the bit. Empty for a mission not out in the forest.
#[must_use]
pub fn mission_heights(id: &str) -> Vec<u8> {
    let floats = with_mission_tract(id, |tract| tract.ground.to_floats()).unwrap_or_default();
    floats.iter().flat_map(|number| number.to_le_bytes()).collect()
}

/// A forest mission's block as JSON (`mission_tract_json`), its mission's id written at `address`.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_mission_tract(address: *const u8, length: usize) -> u64 {
    // SAFETY: as this function's own.
    let id = unsafe { text_at(address, length) };
    hand_over(mission_tract_json(&id).into_bytes())
}

/// A forest mission's block's ground's numbers (`mission_heights`).
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_mission_heights(address: *const u8, length: usize) -> u64 {
    // SAFETY: as this function's own.
    let id = unsafe { text_at(address, length) };
    hand_over(mission_heights(&id))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    #[test]
    fn a_page_reads_a_houses_forest_missions_block_its_ground_and_its_places_as_its_run_stands_them() {
        let tract: Value = serde_json::from_str(&mission_tract_json("lamplighters-2")).unwrap();
        assert_eq!((&tract["stop"]["depth"], &tract["stop"]["kind"]), (&json!(0), &json!("stand")));
        assert_eq!(tract["stop"]["name"], "The Lens Buyer");
        assert_eq!((&tract["door"], &tract["barren"]), (&Value::Null, &json!(false)), "no door, no waves");
        assert!(tract["dead"].as_array().unwrap().is_empty() && tract["nodes"].as_array().unwrap().is_empty());
        let room = room::Room::forest_mission_run("lamplighters-2", 29_000_000).expect("its run opens");
        let places: Vec<gear::quests::Place> = serde_json::from_value(tract["places"].clone()).unwrap();
        assert_eq!(places.len(), 4, "three fights and the boss");
        assert!(places.iter().all(|place| room.place(&place.name) == Some(place)), "the places its run stands");
        let floats = mission_heights("lamplighters-2");
        let floats: Vec<f64> =
            floats.chunks_exact(8).map(|bytes| f64::from_le_bytes(bytes.try_into().unwrap())).collect();
        let heights = movement::Heights::from_floats(&floats).expect("a grid");
        let laid = with_mission_tract("lamplighters-2", |tract| tract.ground.clone()).unwrap();
        let [x, y] = places[0].at;
        assert_eq!(movement::Terrain::height_at(&heights, x, y), movement::Terrain::height_at(&laid, x, y));
        assert_eq!(mission_tract_json("lamplighters-1"), "", "a mission under the forest lays no block");
        assert!(mission_heights("lamplighters-1").is_empty());
    }

    #[test]
    fn a_houses_forest_run_opens_from_its_ask_with_no_file_and_its_ground_is_predicted_on() {
        let ask = json!({ "dungeon": { "mission": "veiled-2" }, "tier": 0, "minute": 29_000_000_u64 }).to_string();
        assert!(crate::run_door::open_run(ask.as_bytes(), b""), "opened as the server opens a mission's run");
        assert_ne!(crate::room_join(), 0, "a player in");
        assert!(crate::fighter_door::set_forest(br#"{ "mission": "veiled-2" }"#), "its ground kept for predicting");
        assert!(!crate::fighter_door::set_forest(br#"{ "mission": "veiled-1" }"#), "a mission under the forest none");
    }
}
