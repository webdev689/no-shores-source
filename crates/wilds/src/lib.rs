//! Explore's wilderness: past a region's hub town, its forest, ridden through block after block without end. Each
//! block (a `Tract` here, since a movement `Block` is a solid) is handcrafted, its trail, floors and rises written by
//! hand in its hub's file (`content/explore/`), and laid anew each week from the week's seed: mirrored or not, its
//! trail swayed, its rises shifted, its banks' height drawn, its trees, cliffs and rocks set where its seed says. Its
//! frame is its own: metres from its middle, x east, y south, its way in to the west and its way on to the east. The
//! server and every browser lay the same tract from the same week and depth.

mod dress;
pub mod forest;
mod pond;
mod shape;
mod sites;
pub mod tract;
pub mod venture;

pub use forest::{Forest, TractKind, forest, forests, notes};
pub use pond::{POND_CLEAR_M, Pond};
pub use tract::{Door, Tract};
pub use venture::{Stop, Venture};

#[cfg(test)]
mod tests;
