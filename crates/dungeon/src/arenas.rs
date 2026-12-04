//! An Elite Dungeon's seal arenas: a hall built by hand for each seal, one to a block storey, each a storey's whole
//! room, as a great room is (`descent.rs`), but of one size, shape and height alike: an octagon ARENA_CELLS each way
//! under ARENA_HEIGHT_M, no pillar in it and no prop, so each seal's trial has its floor to itself. The arenas are
//! spread along the chain, never in a great space's block, the way in's storey or the end's.

use crate::Dungeon;
use crate::block::BLOCK_CELLS;
use crate::descent::{BlockPlan, Great};
use crate::lane::Lane;
use crate::spaces::SpacePlan;

/// An arena's cells each way, and its ceiling's height (m): the tallest a storey holds under the floor over it.
pub const ARENA_CELLS: core::ops::RangeInclusive<usize> = 5..=8;
pub const ARENA_HEIGHT_M: f64 = 7.2;

/// How many arenas, and seals, an Elite Dungeon of `blocks` blocks holds: two in four blocks, three in five.
#[must_use]
pub const fn arenas_for(blocks: usize) -> usize {
    if blocks >= 5 { 3 } else { 2 }
}

/// Lays `count` arenas among the block storeys an arena fits on, spread evenly along them in the chain's order: a
/// storey of a block that is no great space, neither the way in's first nor the last block's deepest, where the end
/// lies, with a spot drawn for it clear of its flights and landings (`great_spot`). Its storey is then the arena alone.
pub(crate) fn plan_arenas(plans: &mut [BlockPlan], seed: u32, count: usize, spaces: &[SpacePlan]) {
    if count == 0 {
        return;
    }
    let mut lane = Lane::named(&format!("arena:{seed}"));
    let last = plans.len() - 1;
    let mut fits: Vec<(usize, usize, Great)> = Vec::new();
    for (number, plan) in plans.iter().enumerate() {
        if spaces.iter().any(|space| space.block == number) {
            continue;
        }
        let deepest = plan.storeys.len() - 1;
        for storey in 0..plan.storeys.len() {
            let order = lane.below(BLOCK_CELLS * BLOCK_CELLS);
            if (number, storey) == (0, 0) || (number, storey) == (last, deepest) {
                continue;
            }
            let spot =
                ARENA_CELLS.into_iter().rev().find_map(|side| arena_spot(plan, storey, (side, side), order, |_| true));
            fits.extend(spot.map(|spot| (number, storey, spot)));
        }
    }
    let taken = count.min(fits.len());
    for nth in 0..taken {
        let (number, storey, spot) = fits[(2 * nth + 1) * fits.len() / (2 * taken)];
        let plan = &mut plans[number].storeys[storey];
        (plan.great, plan.arena, plan.maze) = (Some(spot), true, false);
    }
}

/// The first spot, from a drawn one round the rest, for a storey's one room `width` by `depth` cells (an arena, a
/// chamber) that `fits` takes: inside the rock next to the rim, clear of its flights' cells and walls, its landings and
/// the cells inside its openings.
pub(crate) fn arena_spot(
    plan: &BlockPlan,
    storey: usize,
    (width, depth): (usize, usize),
    order: usize,
    fits: impl Fn(&Great) -> bool,
) -> Option<Great> {
    let planned = &plan.storeys[storey];
    let ends = plan.ends(storey);
    let (spots_x, spots_y) = (BLOCK_CELLS - 1 - width, BLOCK_CELLS - 1 - depth);
    let count = spots_x * spots_y;
    (0..count).map(|nth| (nth + order) % count).find_map(|nth| {
        let great = Great { x: 1 + nth % spots_x, y: 1 + nth / spots_x, width, depth };
        let clear = great.cells().all(|cell| !planned.reserved.contains(&cell) && !ends.contains(&cell));
        (clear && fits(&great)).then_some(great)
    })
}

impl Dungeon {
    /// Whether a room is set apart from what the rest hold, a vault, a landmark, an alcove, a collapse, a pot or props:
    /// a great space's floor, a seal's arena or a hand-built chamber (which may hold a chest all the same).
    #[must_use]
    pub fn set_apart(&self, room: usize) -> bool {
        self.in_space(room) || self.arenas.contains(&room) || self.in_chamber(room)
    }
}
