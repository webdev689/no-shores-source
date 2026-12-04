//! A door for pictures alone, built only into a scratch module (`cargo build -p room-wasm --features qa`), never into
//! the module the game ships (`roomModuleShipped.test.ts` holds it to no `room_qa_` export): a sea fight started
//! offline, so a broadside, a lantern at night or a boarding can be pictured without waiting on chance.

use crate::{Opened, with_open};
use naval::ranks::{Commission, GREY_TITHE, Rank};
use room::hostiles::Hostile;

/// The number the stood captain goes by: far past any the sea's own sighting gives.
const QA_CAPTAIN: u32 = 9_001;

/// Stands a bold Minor captain of the Grey Tithe `metres` east of the open sea's first ship at sea, so it meets that
/// ship as one met by chance does; false where the open room is not the sea or no ship sails.
#[must_use]
pub fn qa_hostile(metres: f64) -> bool {
    with_open(|opened| {
        let Opened::Sea(sea) = opened else { return false };
        let Some((_, ship)) = sea.ships().next() else { return false };
        let commission = Commission { faction: GREY_TITHE, rank: Rank::Minor };
        sea.put_to_sea(Hostile::standing(QA_CAPTAIN, 7, commission, [ship.x + metres, ship.y], 0.0, true));
        true
    })
    .unwrap_or(false)
}

/// `qa_hostile` for the page's picture hook (`__qaFight`): 1 if a captain was stood, else 0.
#[cfg(feature = "qa")]
#[unsafe(no_mangle)]
pub extern "C" fn room_qa_hostile(metres: f64) -> u32 {
    u32::from(qa_hostile(metres))
}
