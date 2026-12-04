//! Fishing's rules, pure: the rod at the water ticked from the player's own inputs (`act`) and its tuning (`tuning`);
//! the kinds of fish and the waters each bites in (`fish`); the catch rolled for a place, an hour and the weather
//! (`catch`); and the schools the sea stands by its own seeded law (`schools`). The room runs them as the authority and
//! the page runs the same code compiled to WebAssembly ahead of it, so both agree to the bit. What a catch gives
//! besides its fish is the life skill's (`gear::skills`).

pub mod act;
pub mod catch;
pub mod fish;
pub mod schools;
pub mod tuning;

pub use act::{Act, Bite, Ended, Phase, Pressed};
pub use catch::{Catch, Waters, roll};
pub use fish::{Band, Fish, Place, fish, kind_of};
