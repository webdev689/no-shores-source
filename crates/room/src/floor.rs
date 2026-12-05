//! The ground a room's fighters stand on: open ground at 0 m, the dark under a Breach, the open sea, a node's window of
//! the land, a ship's deck, a sea island, or a dungeon's floor.

use crate::dungeon_ground::DungeonGround;
use land::ground::Ground;
use movement::blocks::ground_at;
use movement::{Block, Body, Fence, Heights, Terrain, standing};

/// The ground a room's fighters stand on: open ground at 0 m, the open sea under a course laid over it, held round the
/// course's edge by its rim (`Heights::rim`: no body leaves the blocks for the sea, and no foe walks it), a node's
/// window of the land with a boss's ring while one stands on it (`boss_ring.rs`), a ship's deck in its own frame (its
/// grid of heights over its waterline, a wall off its planks), a sea island's fine ground in its own, or a dungeon's
/// ground in its own frame, whose rock, jambs and pillars are walls no body passes (`dungeon_ground`).
#[derive(Clone, Debug, PartialEq)]
pub enum Floor {
    Flat,
    /// The dark under a Breach's spaces: open ground at 0 m far below them, over whose blocks a body vaults but never
    /// climbs, so their walls and barricades hold.
    Dark,
    Sea(Box<Heights>),
    Land(Box<Ground>, Option<Fence>),
    Deck(Box<movement::Heights>),
    Island(Box<movement::Heights>),
    Dungeon(Box<DungeonGround>),
}

impl Floor {
    /// A node's window of the land, with no ring standing on it.
    #[must_use]
    pub fn land(ground: Ground) -> Self {
        Floor::Land(Box::new(ground), None)
    }

    /// A dungeon's ground, as the Forge lays it.
    #[must_use]
    pub fn of_dungeon(dungeon: &dungeon::Dungeon) -> Option<Self> {
        DungeonGround::of(dungeon).map(|ground| Floor::Dungeon(Box::new(ground)))
    }

    /// A dungeon's floor as its room stands it, the hidden vault's walls standing and what a hit breaks known, but in
    /// the rooms of `kept` (`DungeonGround::of_room`).
    #[must_use]
    pub fn of_dungeon_room(dungeon: &dungeon::Dungeon, kept: &[usize]) -> Option<Self> {
        DungeonGround::of_room(dungeon, kept).map(|ground| Floor::Dungeon(Box::new(ground)))
    }

    /// Where a body nearest feet at `at` stands clear of a dungeon's rock and solids (`DungeonGround::standing_clear`);
    /// `at` itself on any other floor.
    pub(crate) fn standing_clear(&self, at: [f64; 3]) -> [f64; 3] {
        match self {
            Floor::Dungeon(ground) => ground.standing_clear(at),
            _ => at,
        }
    }

    /// A dungeon's moving platforms (`dungeon_platforms.rs`); none on any other floor.
    #[must_use]
    pub fn platforms(&self) -> &[dungeon::Platform] {
        match self {
            Floor::Dungeon(ground) => &ground.platforms,
            _ => &[],
        }
    }

    /// How deep a point with feet at `z` lies inside a solid nobody may stand on, metres: a dungeon's, since its
    /// ground walls every solid however low; 0 elsewhere, where a body climbs a low block.
    pub(crate) fn depth_in_solid(&self, x: f64, y: f64, z: f64) -> f64 {
        match self {
            Floor::Dungeon(ground) => ground.depth_in_solid(x, y, z),
            _ => 0.0,
        }
    }
}

impl Terrain for Floor {
    fn height_at(&self, x: f64, y: f64) -> f64 {
        match self {
            // The sea is at 0 m off the blocks as under them: its rim walls bodies in, but a drop or a shot over the
            // sea meets the water, not a wall's height.
            Floor::Flat | Floor::Dark | Floor::Sea(_) => 0.0,
            Floor::Land(ground, _) => ground.height_at(x, y),
            Floor::Deck(heights) | Floor::Island(heights) => heights.height_at(x, y),
            Floor::Dungeon(ground) => ground.height_at(x, y),
        }
    }

    /// Open ground and an island have no walls of their own, nor the land but a boss's ring standing on it; the sea's
    /// rim, a deck's cells off its planks (a mast, a gun, its rails) and a dungeon's rock, jambs and pillars are.
    fn walled(&self, from: (f64, f64), to: (f64, f64)) -> bool {
        match self {
            Floor::Land(_, Some(fence)) => fence.crossing([from.0, from.1], [to.0, to.1]).is_some(),
            Floor::Flat | Floor::Dark | Floor::Land(..) | Floor::Island(_) => false,
            Floor::Sea(heights) | Floor::Deck(heights) => heights.walled(from, to),
            Floor::Dungeon(ground) => ground.walled(from, to),
        }
    }

    /// Only a dungeon's walls and a boss's ring stand across a line: open ground and the sea have none, and a line
    /// passes over the land's rises. The ring has no top, so no line passes over it.
    fn line_walled(&self, from: [f64; 3], to: [f64; 3]) -> bool {
        match self {
            Floor::Land(_, Some(fence)) => fence.crossing([from[0], from[1]], [to[0], to[1]]).is_some(),
            Floor::Flat | Floor::Dark | Floor::Sea(_) | Floor::Land(..) | Floor::Deck(_) | Floor::Island(_) => false,
            Floor::Dungeon(ground) => ground.line_walled(from, to),
        }
    }

    /// Only a dungeon's walls and a boss's ring stand in a shot's way: the land's rises are met by its height.
    fn wall_entry(&self, from: [f64; 3], to: [f64; 3]) -> Option<f64> {
        match self {
            Floor::Land(_, Some(fence)) => fence.crossing([from[0], from[1]], [to[0], to[1]]),
            Floor::Flat | Floor::Dark | Floor::Sea(_) | Floor::Land(..) | Floor::Deck(_) | Floor::Island(_) => None,
            Floor::Dungeon(ground) => ground.wall_entry(from, to),
        }
    }

    /// A shot falls onto the land's height, or onto a dungeon's floor under its walls.
    fn floor_at(&self, x: f64, y: f64) -> f64 {
        match self {
            Floor::Flat | Floor::Dark | Floor::Sea(_) | Floor::Land(..) | Floor::Deck(_) | Floor::Island(_) => {
                self.height_at(x, y)
            }
            Floor::Dungeon(ground) => ground.floor_at(x, y),
        }
    }

    /// Only a dungeon stands floors over one another: elsewhere the ground answers by (x, y) alone.
    fn height_under(&self, x: f64, y: f64, z: f64) -> f64 {
        match self {
            Floor::Dungeon(ground) => ground.height_under(x, y, z),
            _ => self.height_at(x, y),
        }
    }

    fn walled_at(&self, from: (f64, f64), to: (f64, f64), z: f64) -> bool {
        match self {
            Floor::Dungeon(ground) => ground.walled_at(from, to, z),
            _ => self.walled(from, to),
        }
    }

    fn floor_under(&self, x: f64, y: f64, z: f64) -> f64 {
        match self {
            Floor::Dungeon(ground) => ground.floor_under(x, y, z),
            _ => self.floor_at(x, y),
        }
    }

    fn climbs(&self) -> bool {
        !matches!(self, Floor::Dark) && !matches!(self, Floor::Sea(rim) if !rim.climbs())
    }

    fn fence(&self) -> Option<Fence> {
        match self {
            Floor::Land(_, fence) => *fence,
            _ => None,
        }
    }
}

/// A body standing at (x, y) on the floor and the blocks: its feet on the ground there, or on a block's top within
/// a step of it.
#[must_use]
pub fn standing_on(floor: &Floor, blocks: &[Block], x: f64, y: f64) -> Body {
    Body { z: ground_at(blocks, floor, x, y, floor.height_at(x, y)), ..standing(x, y) }
}
