//! A trip into a hub town's forest, kept with the character so it goes with them from block to block: the hub whose
//! forest it rides, the week whose forest it is, how deep the block it is in stands (the forest has no end, so the
//! depth has none), and the depth of the block it came into this one from. The room says where each way leads and
//! whether the player stands at it; this keeps the trip's word, by which the next room judges their arrival
//! (`server/arrival.ts`). A week turning ends it: the forest it rides is gone, and only the way home is left.

use crate::character::{Character, UnknownKeys};
use crate::refusal::Refusal;
use serde::{Deserialize, Serialize};

/// A trip under way.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize, Serialize)]
pub struct Trek {
    /// The node id of the hub town it set out from, and the week whose forest it rides (`clock::week_of`).
    pub hub: String,
    pub week: u64,
    /// How deep the block it is in stands, 1 the first past the hub town; 0 once it goes home.
    #[serde(default)]
    pub depth: u32,
    /// The depth of the block it came into this one from, 0 for the hub town: from deeper, it came back by that
    /// block's way in, and stands at this one's way on.
    #[serde(default)]
    pub from: u32,
    /// Whether it has gone into its block's dungeon by the block's door: the dungeon's room keeps it, and it comes
    /// back out into its block at the door.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub dungeon: bool,
    #[serde(flatten)]
    pub unknown: UnknownKeys,
}

impl Trek {
    /// Whether it came into its block back from the next one, so it stands at that block's way on.
    #[must_use]
    pub fn came_back(&self) -> bool {
        self.depth > 0 && self.from > self.depth
    }
}

impl Character {
    /// Sets out into `hub`'s forest in `week`, into its first block from the hub town: a trip under way is left
    /// behind.
    pub fn set_out(&mut self, hub: &str, week: u64) {
        let unknown = UnknownKeys::new();
        self.trek = Some(Trek { hub: hub.to_owned(), week, depth: 1, from: 0, dungeon: false, unknown });
    }

    /// The trip if it rides `hub`'s forest of `week` and is in the block at `depth`.
    fn trek_in(&mut self, (hub, week, depth): (&str, u64, u32)) -> Result<&mut Trek, Refusal> {
        let here = |trek: &&mut Trek| trek.hub == hub && trek.week == week && trek.depth == depth && depth > 0;
        self.trek.as_mut().filter(here).ok_or(Refusal::NoTrek)
    }

    /// Goes on from the block at `depth` of `hub`'s forest of `week` into the next, by its way on: the deeper depth
    /// it is in from now. The deepest block a depth can name has none.
    pub fn trek_on(&mut self, block: (&str, u64, u32)) -> Result<u32, Refusal> {
        let trek = self.trek_in(block)?;
        let deeper = trek.depth.checked_add(1).ok_or(Refusal::NoTrek)?;
        (trek.from, trek.depth, trek.dungeon) = (trek.depth, deeper, false);
        Ok(trek.depth)
    }

    /// Goes back from the block at `depth` into the one before it, by its way in; from the first there is none
    /// before it, only home.
    pub fn trek_back(&mut self, block: (&str, u64, u32)) -> Result<u32, Refusal> {
        let trek = self.trek_in(block)?;
        if trek.depth <= 1 {
            return Err(Refusal::NoTrek);
        }
        (trek.from, trek.depth, trek.dungeon) = (trek.depth, trek.depth - 1, false);
        Ok(trek.depth)
    }

    /// Goes home to the hub town from the block at `depth`: the trip ends as the player comes into the hub town.
    pub fn trek_home(&mut self, block: (&str, u64, u32)) -> Result<(), Refusal> {
        let trek = self.trek_in(block)?;
        (trek.from, trek.depth, trek.dungeon) = (trek.depth, 0, false);
        Ok(())
    }

    /// Goes into the dungeon of the block at `depth` of `hub`'s forest of `week` by its door.
    pub fn trek_into_dungeon(&mut self, block: (&str, u64, u32)) -> Result<(), Refusal> {
        self.trek_in(block)?.dungeon = true;
        Ok(())
    }

    /// Comes back out of the dungeon of the block at `depth` into the block: whether the trip had gone into it.
    pub fn trek_out_of_dungeon(&mut self, block: (&str, u64, u32)) -> bool {
        self.trek_in(block).is_ok_and(|trek| core::mem::take(&mut trek.dungeon))
    }

    /// Takes the trip back into the block at `depth` of `hub`'s forest of `week`, the one it left, while it has not
    /// come where it went: a way that fails stands the player at the way they took, as they were. Whether it did.
    pub fn trek_step_back(&mut self, (hub, week, depth): (&str, u64, u32)) -> bool {
        let Some(trek) = self.trek.as_mut().filter(|trek| trek.hub == hub && trek.week == week) else { return false };
        if trek.from != depth || trek.depth == depth || depth == 0 {
            return false;
        }
        (trek.from, trek.depth) = (trek.depth, trek.from);
        true
    }

    /// Ends the trip, as joining any room but a block of it does.
    pub fn end_trek(&mut self) {
        self.trek = None;
    }
}

#[cfg(test)]
#[path = "trek_tests.rs"]
mod trek_tests;
