//! World 2.0's settlement stages at a block's scale (DFO's `src/world/gen2/settle/settlementGen.js`, read as the
//! specification): each block's lanes (stage D), its plots along them (E), a building of our own on each plot (F) and
//! its yards, wells, fields, graves and fences (G), on a 102.4 m square of 16 x 16 ground tiles. The blocks are
//! written once as the town library (`content/world/town/`), in the form the cities, the layouts and the page read,
//! and every building's plan with them, drawn by the Building Forge and furnished as a walk-in building is. The crate
//! also grows towns along their ground (`grown::grow`): roads in by the least climb, streets turned to the contour,
//! lanes off them, plots turned to every way, buildings from the plan library facing their ways with their yards; or a
//! small place (a farm, a keep, a graveyard, a coven, a shrine, a ruin) at the end of its path.

pub mod built;
pub mod costs;
pub mod districts;
pub mod families;
pub mod footings;
pub mod ground;
pub mod grown;
pub mod index;
pub mod lay;
pub mod library;
pub mod outposts;
pub mod plans;
pub mod plots;
pub mod props;
pub mod site;
pub mod standing;
pub mod streets;
pub mod ways;
pub mod yards;

pub mod kinds;
pub mod looks;
pub mod plan_library;

pub use plan_library::plans_library;

use serde::Serialize;

/// A block's side, metres: the city's cell (`city::grid::CELL_M`).
pub const BLOCK_M: f64 = 102.4;
/// A block's ground tiles a side, and a tile's side, metres.
pub const TILES: usize = 16;
pub const TILE_M: f64 = BLOCK_M / TILES as f64;
/// The first of the town's buildings' model ids: past every forged model's.
pub const FIRST_ID: u32 = 1_000_000_000;
/// The library's seed, mixed into every block's: of the first ten tried, the one whose blocks met continent 1's layout
/// tests best. The layouts answer a change of blocks anywhere on a continent, so another seed shifts what they find.
pub const SEED: u32 = 4 << 16;

/// One block as the town library keeps it: a building is `[model, x, y, z, yaw, building type, record]`, a prop
/// `[model, x, y, z, yaw, scale]`, x east of the block's west edge and y south of its north edge, yaw in degrees
/// clockwise from north turning the model's +z toward east; its ground is 16 x 16 tiles, base64.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Block {
    pub name: String,
    pub buildings: Vec<[f64; 7]>,
    pub props: Vec<[f64; 6]>,
    pub ground: String,
}

/// A stream of draws in [0, 1), the same on every machine for the same seed.
#[derive(Debug, Clone)]
pub struct Draws {
    seed: u32,
    count: i64,
}

impl Draws {
    #[must_use]
    pub fn new(seed: u32) -> Self {
        Self { seed, count: 0 }
    }

    /// The next draw in [0, 1).
    pub fn draw(&mut self) -> f64 {
        self.count += 1;
        land::exact::rand01(self.seed, &[self.count])
    }

    /// A draw between two values.
    pub fn between(&mut self, low: f64, high: f64) -> f64 {
        low + (high - low) * self.draw()
    }

    /// A whole number from `low` to `high`, both included.
    pub fn whole(&mut self, low: u32, high: u32) -> u32 {
        low + ((f64::from(high - low + 1) * self.draw()) as u32).min(high - low)
    }

    /// Whether a draw falls under `share`.
    pub fn chance(&mut self, share: f64) -> bool {
        self.draw() < share
    }
}

/// A number rounded to the hundredth, as the library writes it.
#[must_use]
pub fn hundredth(value: f64) -> f64 {
    let rounded = libm::round(value * 100.0) / 100.0;
    if rounded == 0.0 { 0.0 } else { rounded }
}
