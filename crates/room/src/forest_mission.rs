//! A mission out in its node's forest (`MissionDef::forest`): one block of the forest, of the kind of tract its file
//! names, laid from its seed, the same every week; its fights standing along the block's trail, its boss near its far
//! end, run as a mission laid on land is (`land_mission.rs`). The block holds the mission's foes alone: no dead, no
//! bands, no nodes and no dungeon's door.

use crate::{Floor, Room};
use gear::missions::MissionDef;
use gear::quests::Place;
use reach::Section;
use wilds::Tract;

/// How far along the block's trail each fight's place stands, a share of its length, the boss's last; and how far round
/// its middle a place reaches (m).
const ALONG: [f64; 4] = [0.3, 0.5, 0.7, 0.93];
const PLACE_REACH_M: f64 = 16.0;

/// A forest mission's block, laid from its kind and its seed; none for a mission not out in the forest, or whose
/// node has no forest of that kind.
#[must_use]
pub fn mission_tract(def: &MissionDef) -> Option<Tract> {
    let key = def.forest.as_deref()?;
    let forest = wilds::forest(&def.node)?;
    let kind = forest.tracts.iter().find(|kind| kind.key == key)?;
    Some(Tract::lay(forest, kind, u64::from(def.seed)))
}

/// A forest mission's places in the way's order, its boss's last: each at its share along the block's trail.
#[must_use]
pub fn forest_places(def: &MissionDef, tract: &Tract) -> Vec<Place> {
    def.places()
        .zip(ALONG)
        .map(|(name, share)| Place { name: name.to_owned(), at: along(&tract.trail, share), radius: PLACE_REACH_M })
        .collect()
}

/// The point a share of a line's length along it.
fn along(line: &[[f64; 2]], share: f64) -> [f64; 2] {
    let legs =
        || line.windows(2).map(|leg| (leg[0], leg[1], libm::hypot(leg[1][0] - leg[0][0], leg[1][1] - leg[0][1])));
    let mut left = legs().map(|(_, _, length)| length).sum::<f64>() * share;
    for (from, to, length) in legs() {
        if left <= length && length > 0.0 {
            let part = left / length;
            return [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
        }
        left -= length;
    }
    line.last().copied().unwrap_or_default()
}

impl Room {
    /// A mission's run out in its node's forest by its id, opened at Unix `minute`: its block laid
    /// (`mission_tract`), a player stood at its arrival facing along the trail, its fights at its places along the
    /// trail (`forest_places`); none for a mission not out in the forest, or one whose places the block cannot stand.
    #[must_use]
    pub fn forest_mission_run(id: &str, minute: u64) -> Option<Self> {
        let def = gear::missions::mission(id)?;
        let tract = mission_tract(def)?;
        let places = forest_places(def, &tract);
        let section = Section {
            ring: tract.section.clone(),
            spawns: vec![tract.arrive],
            falls_kill: false,
            fall_zones: Vec::new(),
        };
        let laid = (Floor::Island(Box::new(tract.ground.clone())), tract.blocks.clone(), section);
        let mut room = Self::land_mission_run(id, laid, (&places, vec![tract.trail.clone()]), &[], minute)?;
        room.facing = tract.facing;
        Some(room)
    }
}

#[cfg(test)]
#[path = "forest_mission_tests.rs"]
mod forest_mission_tests;
