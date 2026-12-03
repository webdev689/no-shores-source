//! Towns grown along their ground, after World 2.0's settlement stages (DFO's `src/world/gen2/settle/settlementGen.js`,
//! read as the specification): roads in by the least climb, streets turned to the contour, lanes off them, plots along
//! every way, buildings from the plan library facing their ways on their footings, with their yards (`grown::grow`);
//! or a small place (a farm, a keep, a graveyard, a coven, a shrine, a ruin) at the end of its path. The plan library
//! (`plan_library`) is each look's buildings by kind and size, drawn by the Building Forge and furnished as a walk-in
//! building is, and written once to `content/world/town/` for the page.

pub mod built;
pub mod costs;
pub mod districts;
pub mod footings;
pub mod grown;
pub mod index;
pub mod kinds;
pub mod looks;
pub mod outposts;
pub mod plan_library;
pub mod plans;
pub mod plots;
pub mod props;
pub mod rows;
pub mod site;
pub mod standing;
pub mod streets;
pub mod ways;
pub mod yards;

pub use plan_library::plans_library;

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

/// A number rounded to the hundredth, as the town and its plans write it.
#[must_use]
pub fn hundredth(value: f64) -> f64 {
    let rounded = libm::round(value * 100.0) / 100.0;
    if rounded == 0.0 { 0.0 } else { rounded }
}
