//! Fishing's act, pure: the rod at the water ticked from the player's own inputs (`act`), and its tuning (`tuning`).
//! The room runs it as the authority and the page runs the same code compiled to WebAssembly ahead of it, so both
//! agree to the bit. What a catch gives is the life skill's (`gear::skills`).

pub mod act;
pub mod tuning;

pub use act::{Act, Bite, Ended, Phase, Pressed};
