//! A block's dungeon: one block in four by its seed holds one, never a village nor a glade. Its door stands at one of
//! the block's spots off the trail, drawn from its seed, facing the trail: one of a sea island's three doors, whose
//! style the dungeon behind it is laid in. Through it a player goes into a regular dungeon's run, laid and opened as a
//! sea island's is (`RunOf::Forest`), from the block's seed at its depth's levels, as the block's own foes stand
//! (`forest_dead::forest_levels`), never raised by its tier, which rises with depth: Normal to depth 10, Elite to 20,
//! Abyss deeper; a dungeon of the day's run pays as one (`forest_day.rs`). The trip is kept in it (`gear::trek`), and
//! coming out of it the player stands before the door in the block.

use crate::forest_room::{Forest, refused};
use crate::garrison::{draws_of, index};
use crate::{Room, RunOf};
use combat::sight::bearing;
use gear::{Difficulty, Refusal};
use isle::Placement;
use movement::Terrain;
use wilds::Tract;

/// The dungeons a block's door leads into, by the door's style: a sea island's three.
const STYLES: [&str; 3] = ["caverns", "crypt", "mines"];
/// One block in this many holds a dungeon.
const ONE_IN: usize = 4;
/// The deepest block whose dungeon is at Normal, and at Elite; deeper, Abyss.
pub(crate) const NORMAL_DEEPEST: u32 = 10;
pub(crate) const ELITE_DEEPEST: u32 = 20;
/// How far into the ground the door's module is sunk, as a sea island's (metres).
const DOOR_SINK_M: f64 = 0.6;
/// How far before the door a player coming out of it stands, as before a sea island's (metres).
pub const BEFORE_DOOR_M: f64 = 1.5;
/// The draws whether a block holds a dungeon, and its door, are drawn from, apart from its other draws.
const DUNGEON_STREAM: u64 = 0xd0_0a5e;
const DOOR_STREAM: u64 = 0xd0_0d00;

/// A block's dungeon's door: where it stands and the way out of it (radians clockwise from north, toward the trail),
/// the style of the dungeon behind it, and the seed that dungeon is laid from.
#[derive(Clone, Debug, PartialEq)]
pub struct BlockDoor {
    pub at: [f64; 2],
    pub facing: f64,
    pub style: &'static str,
    pub seed: u32,
}

/// Whether a block holds a dungeon by its tract's kind's key and seed: one in four, never a village nor a glade.
#[must_use]
pub fn holds_dungeon(key: &str, seed: u64) -> bool {
    !matches!(key, "village" | "glade") && index(&mut draws_of(seed ^ DUNGEON_STREAM), ONE_IN) == 0
}

/// A block's dungeon's door, from its tract alone; none for a block with none.
#[must_use]
pub fn door_of(tract: &Tract) -> Option<BlockDoor> {
    if !holds_dungeon(&tract.key, tract.seed) || tract.spots.is_empty() {
        return None;
    }
    let mut draws = draws_of(tract.seed ^ DOOR_STREAM);
    let style = STYLES[index(&mut draws, STYLES.len())];
    let at = tract.spots[index(&mut draws, tract.spots.len())];
    let apart = |point: &&[f64; 2]| libm::hypot(point[0] - at[0], point[1] - at[1]);
    let trail = tract.trail.iter().min_by(|one, two| apart(one).total_cmp(&apart(two))).copied().unwrap_or(at);
    let seed = (tract.seed ^ (tract.seed >> 32)) as u32;
    Some(BlockDoor { at, facing: bearing(at, trail), style, seed })
}

/// The tier of a block's dungeon at `depth`.
#[must_use]
pub fn dungeon_tier(depth: u32) -> Difficulty {
    if depth <= NORMAL_DEEPEST {
        Difficulty::Normal
    } else if depth <= ELITE_DEEPEST {
        Difficulty::Elite
    } else {
        Difficulty::Abyss
    }
}

/// The door's module set on the tract's ground, as a sea island sets its own; none where the catalog has no such
/// door.
#[must_use]
pub fn door_placement(tract: &Tract, door: &BlockDoor) -> Option<Placement> {
    let module = isle::catalog::catalog().number(&format!("common.door.{}", door.style))?;
    let base = tract.ground.height_at(door.at[0], door.at[1]) - DOOR_SINK_M;
    let turn = door.facing.rem_euclid(core::f64::consts::TAU);
    Some(Placement { module, at: [door.at[0], door.at[1], base], turn, scale: 1.0, lift: 1.0 })
}

impl Room {
    /// The dungeon behind the door of the block at `depth` of `hub`'s forest of `week`, its tract `tract`, as a run's
    /// room opened at `minute`; none for a block with no door, or a hub town on no island.
    #[must_use]
    pub fn forest_dungeon(tract: &Tract, (hub, week, depth): (&str, u64, u32), minute: u64) -> Option<Self> {
        let door = door_of(tract)?;
        let continent = world::regions::of_node(hub)?.island.clone();
        let (style, block) = (door.style.to_owned(), hub.to_owned());
        let of = RunOf::Forest { seed: door.seed, style, continent, hub: block, week, depth };
        let mut room = Self::dungeon_run(&of, dungeon_tier(depth), minute)?;
        room.forest = Some(Forest::Dungeon { hub: hub.to_owned(), week, depth });
        Some(room)
    }

    /// Goes into the block's dungeon by its door: refused away from it, or in a block with none.
    pub(crate) fn enter_forest_dungeon(&mut self, player: crate::PlayerId, at: [f64; 2]) -> u8 {
        let Some(block) = self.forest_block() else { return refused(Refusal::NotInForest) };
        let Some(door) = block.door.as_ref() else { return refused(Refusal::NotAtWay) };
        if combat::sight::apart(at, door.at) > crate::WAY_REACH_M {
            return refused(Refusal::NotAtWay);
        }
        let here = (block.hub.clone(), block.week, block.depth);
        let Some(found) = self.players.get_mut(&player) else { return refused(Refusal::NoTrek) };
        let answer = found.character.trek_into_dungeon((&here.0, here.1, here.2));
        found.gear_changed |= answer.is_ok();
        crate::asks::answer_code(answer)
    }

    /// Stands a player come out of the block's dungeon before its door, facing out.
    pub(crate) fn stand_out_of_dungeon(&mut self, player: crate::PlayerId) {
        let Some(door) = self.forest_block().and_then(|block| block.door.clone()) else { return };
        let before =
            [door.at[0] + libm::sin(door.facing) * BEFORE_DOOR_M, door.at[1] - libm::cos(door.facing) * BEFORE_DOOR_M];
        self.stand_facing(player, before, door.facing);
    }
}

#[cfg(test)]
#[path = "forest_dungeon_tests.rs"]
mod forest_dungeon_tests;
