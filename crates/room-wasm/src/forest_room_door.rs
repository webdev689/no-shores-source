//! A block of a hub town's forest as a room behind the door: opened from its ask (the hub town, the week, the depth and
//! the minute it opens at) as the `wilds` crate lays its tract and the room stands it, so the server's host and a page
//! playing alone open the same room; or, asked with `dungeon`, the run of the dungeon behind the block's door.

use crate::{Opened, keep};
use room::Room;
use serde::Deserialize;

/// What a page or the host asks a block's room by.
#[derive(Deserialize)]
struct Asked {
    hub: String,
    week: u64,
    depth: u32,
    #[serde(default)]
    minute: u64,
    #[serde(default)]
    dungeon: bool,
}

/// The words a block's room refuses players with once its week has turned: its forest is gone.
pub const TURNED: &str = "The forest has changed";

/// A block's refusal once the week on its clock is past the block's.
pub(crate) fn turned(room: &Room) -> Option<String> {
    room.forest_turned().then(|| TURNED.to_owned())
}

/// A mission's block named by its id, as a page asks for its ground.
#[derive(Deserialize)]
struct MissionAsked {
    mission: String,
}

/// A block's ground from its ask's JSON (its hub town, week and depth), as its room stands bodies on it
/// (`room::forest_ground`); or a forest mission's block's, asked by its mission's id, as its run stands them. None
/// where the ask names no block.
pub(crate) fn ground_of(text: &[u8]) -> Option<(room::Floor, Vec<movement::Block>)> {
    if let Ok(asked) = serde_json::from_slice::<MissionAsked>(text) {
        let ground = |tract: &wilds::Tract| (room::Floor::Island(Box::new(tract.ground.clone())), tract.blocks.clone());
        return crate::forest_mission_door::with_mission_tract(&asked.mission, ground);
    }
    let asked = serde_json::from_slice::<Asked>(text).ok().filter(|asked| asked.depth > 0)?;
    crate::forest_door::with_tract(&asked.hub, asked.week, asked.depth, |_, tract| room::forest_ground(tract))
}

/// Opens a block's room from its ask's JSON, its clock at the ask's minute. It refuses players once the week on its
/// clock is past the block's, judged at each join (`refusal`). Asked with `dungeon`, it opens the run of the dungeon
/// behind the block's door instead (`Room::forest_dungeon`). Answers whether the ask named a block of a hub town's
/// forest, and one with a door where it asks for its dungeon.
pub fn open_forest(text: &[u8]) -> bool {
    let Ok(asked) = serde_json::from_slice::<Asked>(text) else { return false };
    if asked.depth == 0 {
        return false;
    }
    let block = (asked.hub.as_str(), asked.week, asked.depth);
    // The door's last laying, when the page asked for the same block's tract first.
    let open = |_: &wilds::Stop, tract: &wilds::Tract| {
        if asked.dungeon { Room::forest_dungeon(tract, block, asked.minute) } else { Some(Room::forest(tract, block)) }
    };
    let Some(mut room) = crate::forest_door::with_tract(block.0, block.1, block.2, open).flatten() else {
        return false;
    };
    room.set_minute(asked.minute);
    keep(Opened::Land { room: Box::new(room), node: None, refusal: None, sent: Box::default() });
    true
}

/// Opens a block's room from its ask's JSON written at `address`, `length` bytes long; 1 if it opened, 0 if not.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_open_forest(address: *const u8, length: usize) -> u32 {
    // SAFETY: the caller wrote `length` bytes at `address`, in memory `reserve` handed out.
    u32::from(open_forest(unsafe { std::slice::from_raw_parts(address, length) }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{refusal, room_join, with_open};

    /// A minute of `week`, as the clock counts it.
    fn minute_of(week: u64) -> u64 {
        use gear::clock::{DAY_MINUTES, RESET_MINUTE, WEEK_MINUTES};
        (week - 1) * WEEK_MINUTES + 5 * DAY_MINUTES + RESET_MINUTE + 60
    }

    fn ask(depth: u32, minute: u64) -> String {
        format!(r#"{{ "hub": "underbough", "week": 2900, "depth": {depth}, "route": "public", "minute": {minute} }}"#)
    }

    #[test]
    fn a_block_opens_from_its_ask_and_refuses_players_once_its_week_turns() {
        assert!(open_forest(ask(3, minute_of(2_900)).as_bytes()));
        let depth = with_open(|opened| match opened {
            Opened::Land { room, .. } => room.forest_block().map(|block| (block.hub.clone(), block.week, block.depth)),
            _ => None,
        });
        assert_eq!(depth.flatten(), Some(("underbough".to_owned(), 2_900, 3)));
        assert_eq!(refusal(), None);
        assert!(room_join() > 0, "a player joins");
        assert!(open_forest(ask(3, minute_of(2_901)).as_bytes()));
        assert_eq!(refusal().as_deref(), Some(TURNED));
    }

    #[test]
    fn a_blocks_dungeon_opens_as_a_run_behind_its_door_alone() {
        let ask = |depth: u32| {
            let ask = format!(r#"{{ "hub": "underbough", "week": 2900, "depth": {depth}, "dungeon": true }}"#);
            let opened = open_forest(ask.as_bytes());
            // A dungeon's room, no block's.
            let run = with_open(|opened| matches!(opened, Opened::Land { room, .. } if room.forest_block().is_none()));
            opened && run == Some(true)
        };
        let door =
            |depth: u32| crate::forest_door::with_tract("underbough", 2_900, depth, |_, tract| room::door_of(tract));
        let with = (1..).find(|&depth| door(depth).flatten().is_some()).expect("a block with a door");
        let without = (1..).find(|&depth| door(depth).flatten().is_none()).expect("a block without");
        assert!(ask(with), "its dungeon's run");
        assert!(!ask(without), "no door, no dungeon");
    }

    #[test]
    fn an_ask_of_no_block_opens_none() {
        assert!(!open_forest(ask(0, minute_of(2_900)).as_bytes()), "no block before the first");
        assert!(!open_forest(br#"{ "hub": "nowhere", "week": 2900, "depth": 1 }"#));
        assert!(!open_forest(b"not an ask"));
    }

    #[test]
    fn a_page_predicts_on_the_block_its_ask_names() {
        assert!(crate::fighter_door::set_forest(ask(2, minute_of(2_900)).as_bytes()));
        assert!(!crate::fighter_door::set_forest(ask(0, minute_of(2_900)).as_bytes()), "no block before the first");
        assert!(!crate::fighter_door::set_forest(b"not an ask"));
    }
}
