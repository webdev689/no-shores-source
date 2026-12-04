//! The patrol areas' dungeons, laid as DFO's Forge lays them: blocks of 16 by 16 cells of 3.2 m, each block's rooms
//! carved by a seeded split and joined through the rock by the cheapest ways, the blocks grown from the way in's and
//! joined at their shared edges, in six styles. Each room has a purpose that furnishes and lights it, and one or two
//! rooms a landmark. Storeys stand STOREY_M apart downward from the way in's at 0 m, joined by flights of stairs
//! (`storeys`), each block one to five storeys deep. Rooms and corridors stand on their storey's floor, under ceilings
//! of their own heights. The same seed lays the same dungeon on every machine: the maths is + - * / and comparisons,
//! and every draw is made on a lane of its own (`lane`).

mod alcoves;
mod arena_dress;
mod arenas;
mod banks;
mod block;
mod chamber;
mod chamber_pieces;
mod collapses;
mod colossus;
mod crossing;
mod descent;
mod dress;
mod dungeon;
mod fixtures;
mod forge;
mod furnish;
pub mod hand_made;
mod hidden;
mod landmarks;
pub mod lane;
pub mod models;
mod murals;
mod names;
mod pit;
mod platform;
mod props;
mod purposes;
mod relics;
mod rubble;
mod shapes;
mod sights;
mod spaces;
mod spectacle;
mod statues;
mod storeys;
mod styles;
mod torches;
mod vista;
mod warren;
mod ways;

pub use arena_dress::{ARENA_BRAZIER_HALF_M, ARENA_BRAZIER_TOP_M};
pub use arenas::{ARENA_CELLS, ARENA_HEIGHT_M, arenas_for};
pub use block::{BLOCK_CELLS, Opening};
pub use chamber::{
    CHAMBER_PIT_DEEP_M, CHAMBER_WATER_M, Chamber, ChamberKind, ChamberPiece, ChamberStands, chamber_pit_cells,
};
pub use chamber_pieces::CHAMBER_STEP_M;
pub use collapses::{
    Collapse, Falls, PILLAR_CRUSH_HALF_M, RING_HALF_M, RING_OVER_M, RING_TALL_M, SLAB_DEEP_M, SLAB_HIGH_M,
};
pub use colossus::{Colossus, Figure, HEAD_UNDER_M, LYING_M, Measures, PLINTH_M, Part, PartKind};
pub use crossing::{
    CROSSING_FLOAT_OVER_M, CROSSING_LEVER_HIGH_M, CROSSING_SECTION_M, CROSSING_SECTIONS, CROSSING_WHEEL_HIGH_M,
    Crossing, CrossingKind,
};
pub use dress::{Mural, Relic, Statue};
pub use dungeon::{
    BLOCKS, DOORWAY_HALF_M, Dungeon, ELITE_BLOCKS, EXIT_HEIGHT_M, EXIT_WIDTH_M, FLOOR_M, Frame, JAMB_DEPTH_M, LINTEL_M,
    PILLAR_HALF_M, Room, WallDoor,
};
pub use fixtures::{
    BRAZIER_HALF_M, BRAZIER_TOP_M, CANDLES_OVER_M, CRYSTALS_TOP_M, FUNGUS_TOP_M, Fixture, Kind, LANTERN_M,
};
pub use forge::{BALUSTRADE_DEEP_M, BALUSTRADE_M};
pub use landmarks::{LANDMARKS, Landmark, Placed, turned, turned_box};
pub use models::{Piece, PropModel, prop_model};
pub use murals::{MURAL_FOOT_M, MURAL_HIGH_M, MURAL_PROUD_M, MURAL_ROOM_CELLS, MURAL_WIDE_M, SCONCE_M};
pub use names::named;
pub use pit::{PIT_KERB_M, Pit};
pub use platform::{PLATFORM_GAP_M, PLATFORM_HALF_M, PLATFORM_SPEED_M, PLATFORM_WAIT_S, Platform};
pub use props::{HUNG_M, POSTS_A_ROOM, Prop, posts_for};
pub use purposes::{Bank, Facing, Lay, Light, Lit, Pattern, Purpose};
pub use relics::{RELIC_HALF_M, RELIC_LIGHT_M, RELIC_PLINTH_M};
pub use rubble::RUBBLE_HIGH_M;
pub use shapes::{Ceiling, Roof, Shape};
pub use sights::{
    Building, ENGINE, FALLS, FIRE_OVER_M, GREAT_BRAZIER_HALF_M, GREAT_BRAZIER_TOP_M, GREAT_FIRE, PIER_APART_M, PIER_M,
    Pier, SUNBEAM, Sights, Spectacle, Vista, WINDOW,
};
pub use spaces::{LEDGE_THICK_M, SPACE_ROOF_M, SPACE_STOREYS_LEAST, Space, SpaceKind};
pub use spectacle::{BEAM_RADIUS_M, FALLS_HALF_M, POOL_M};
pub use statues::{STATUE_HALF_M, STATUE_PLINTH_M, STATUE_ROOM_CELLS, STATUE_SHARE, STATUE_TOP_M};
pub use storeys::{
    FLIGHT_CEILING_M, FLIGHT_CELLS, FLIGHT_M, STOREY_M, STOREYS_MOST, Span, Stair, storey_at, storey_floor,
    storey_under,
};
#[cfg(test)]
pub(crate) use styles::EVERY_STYLE;
pub use styles::{Form, PASSAGE_STYLES, STYLES, Style};
pub use torches::{TORCH_M, TORCH_REACH_M, Torch};
pub use vista::{LAKE_OVER_M, SHORE_M};

/// A cell's side in metres, and a block's.
pub const CELL_M: f64 = 3.2;
pub const BLOCK_M: f64 = CELL_M * BLOCK_CELLS as f64;
/// A corridor's ceiling.
pub const CORRIDOR_HEIGHT_M: f64 = 3.2;
/// How many dungeons a patrol area holds.
pub const PER_PATROL: usize = 6;

/// What a cell is: rock, a room's (by its number in the dungeon), a corridor, a flight of stairs' (by its number, on
/// both its storeys), or open air over a room on the storey under it, where nothing stands.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Cell {
    Rock,
    Room(u16),
    Corridor,
    Stair(u16),
    Void,
}

/// A cell's four sides, x east and y south.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Side {
    East,
    South,
    West,
    North,
}

/// The sides in the order every law walks them.
pub const SIDES: [Side; 4] = [Side::East, Side::South, Side::West, Side::North];

impl Side {
    /// The step to the cell beside, in cells (x east, y south).
    #[must_use]
    pub const fn step(self) -> (isize, isize) {
        match self {
            Side::East => (1, 0),
            Side::South => (0, 1),
            Side::West => (-1, 0),
            Side::North => (0, -1),
        }
    }

    /// The side a quarter turn clockwise seen from above: north's is east.
    #[must_use]
    pub const fn clockwise(self) -> Self {
        match self {
            Side::North => Side::East,
            Side::East => Side::South,
            Side::South => Side::West,
            Side::West => Side::North,
        }
    }

    #[must_use]
    pub const fn opposite(self) -> Self {
        match self {
            Side::East => Side::West,
            Side::South => Side::North,
            Side::West => Side::East,
            Side::North => Side::South,
        }
    }

    /// The step as metres of one unit, (x, y).
    #[must_use]
    pub fn unit(self) -> [f64; 2] {
        let (dx, dy) = self.step();
        [dx as f64, dy as f64]
    }

    /// The way the side faces, in radians clockwise from north.
    #[must_use]
    pub const fn bearing(self) -> f64 {
        match self {
            Side::North => 0.0,
            Side::East => core::f64::consts::FRAC_PI_2,
            Side::South => core::f64::consts::PI,
            Side::West => -core::f64::consts::FRAC_PI_2,
        }
    }
}

/// The style a key names (crypt, halls, cells, sanctum, caverns or mines, or the passages' chalk or barrow), for a
/// dungeon laid by a seed where there is no patrol, as on a sea island or in a passage.
#[must_use]
pub fn style_of(key: &str) -> Option<Style> {
    STYLES.into_iter().chain(PASSAGE_STYLES).find(|style| style.key == key)
}

/// A patrol's dungeon by its number: its seed, from the patrol's id, and its style. A patrol's six dungeons take the
/// six styles, one each, in an order shuffled by the patrol's id.
#[must_use]
pub fn of_patrol(patrol: &str, number: usize) -> (u32, Style) {
    let mut order: [usize; STYLES.len()] = core::array::from_fn(|index| index);
    let mut lane = lane::Lane::named(&format!("styles:{patrol}"));
    for last in (1..order.len()).rev() {
        order.swap(last, lane.below(last + 1));
    }
    (lane::named(&format!("dungeon:{patrol}:{number}")), STYLES[order[number % order.len()]])
}

#[cfg(test)]
mod alcoves_tests;
#[cfg(test)]
mod arenas_tests;
#[cfg(test)]
mod block_tests;
#[cfg(test)]
mod chamber_tests;
#[cfg(test)]
mod collapses_tests;
#[cfg(test)]
mod crossing_tests;
#[cfg(test)]
mod descent_tests;
#[cfg(test)]
mod dress_tests;
#[cfg(test)]
mod dungeon_tests;
#[cfg(test)]
mod fixtures_tests;
#[cfg(test)]
mod hidden_tests;
#[cfg(test)]
mod landmarks_tests;
#[cfg(test)]
mod models_tests;
#[cfg(test)]
mod props_tests;
#[cfg(test)]
mod purposes_tests;
#[cfg(test)]
mod rubble_tests;
#[cfg(test)]
mod shapes_tests;
#[cfg(test)]
mod sights_tests;
#[cfg(test)]
mod spaces_tests;
#[cfg(test)]
mod storeys_tests;
#[cfg(test)]
mod torches_tests;
