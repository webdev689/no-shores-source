//! The hold: the inside of a barren shipwreck adrift at sea, a derelict boarded from a ship lying by it. Its decks run
//! long and narrow under low beams, its holds open among cargo and ballast, cabins and lockers stand off its decks,
//! and its end is the captain's cabin under the stern windows. Kept out of `STYLES` as the passages' are, so no
//! patrol's or sea island's draw takes it and every pinned dungeon stays where it is: only a derelict lays it.

use crate::banks::{lanterns, middle, one, purpose, rows, rubble, tops, walls};
use crate::models::{
    BEAMS, BENCHES, CABINETS, CHAIRS, CRATES, CUPBOARDS, GREAT_CRATES, GREAT_ROCKS, LADDERS, LOGS, LONG_TABLES,
    NARROW_BEDS, RACKS, ROCKS, RUBBLE, SHELVES, SIDE_TABLES, SMALL_CRATES, TABLES, TROUGHS, WARDROBES,
};
use crate::purposes::{Bank, Facing, Purpose};
use crate::shapes::{Roof, Shape};
use crate::styles::{Form, Style};

/// The derelicts' hold.
pub const HOLD: Style = Style {
    key: "hold",
    noun: "Hold",
    rooms: (3, 5),
    // Decks long and narrow fore and aft, holds broad, and cabins square: every room a ship's straight-sided one.
    forms: &[
        Form { shape: Shape::Rectangle, weight: 4, along: (5, 12), across: (2, 3) },
        Form { shape: Shape::Rectangle, weight: 3, along: (5, 7), across: (3, 5) },
        Form { shape: Shape::Rectangle, weight: 2, along: (4, 5), across: (4, 4) },
    ],
    // Low under its deck beams: the least any style lays.
    heights: (3.2, 3.6),
    roof: Roof::Flat,
    // The game's own timber sets (client/src/textures/recipes/hold.ts): sea-stained oak, then tarred and weathered.
    pictures: [1030, 1031],
    // A ship has nothing below its bilge: its last block breaks into its own hold again.
    below: "hold",
    purposes: &HOLD_BANK,
    // Never laid on land: a derelict at sea is its own way in. The mounds stand where a rule asks for one.
    entrances: &[43601, 43602],
};

/// The hold's purposes: the companionway down, its decks, holds and stores, the salvage crew's camp, its two rooms of
/// dread, and the captain's cabin at its end.
pub(crate) const HOLD_BANK: Bank = Bank {
    way_in: purpose("companionway", "Companionway", &[walls(4, &[CRATES, LADDERS])], &[lanterns(10)]),
    rooms: &[
        Purpose {
            shapes: &[Shape::Rectangle],
            ..purpose(
                "berth-deck",
                "Berth Deck",
                &[walls(3, &[NARROW_BEDS, SMALL_CRATES, CRATES]), rubble(10, &[SMALL_CRATES])],
                &[lanterns(8)],
            )
        },
        purpose(
            "cargo-hold",
            "Cargo Hold",
            &[rows(Facing::Across, &[GREAT_CRATES]), walls(3, &[CRATES, TROUGHS])],
            &[lanterns(10)],
        ),
        purpose(
            "ballast-hold",
            "Ballast Hold",
            &[rubble(3, &[ROCKS, GREAT_ROCKS]), walls(5, &[BEAMS, CRATES])],
            &[lanterns(12)],
        ),
        purpose(
            "orlop",
            "Orlop",
            &[walls(3, &[CRATES, RACKS, SMALL_CRATES]), rubble(8, &[SMALL_CRATES, LOGS])],
            &[lanterns(8)],
        ),
        purpose(
            "sail-locker",
            "Sail Locker",
            &[walls(3, &[SHELVES, CRATES]), middle(&[TABLES])],
            &[tops(1), lanterns(10)],
        ),
        purpose(
            "salvage-camp",
            "Salvage Camp",
            &[walls(3, &[BENCHES, CRATES, NARROW_BEDS]), middle(&[LONG_TABLES]), rubble(6, &[SMALL_CRATES])],
            &[tops(1), lanterns(6)],
        ),
        // Its two rooms of dread: the rats' nest in its dark, and the berths where its crew died.
        purpose("rats-nest", "Rats' Nest", &[rubble(3, &[RUBBLE, SMALL_CRATES, LOGS])], &[]),
        purpose(
            "drowned-berths",
            "Drowned Berths",
            &[walls(3, &[NARROW_BEDS, CUPBOARDS]), rubble(8, &[SMALL_CRATES, LOGS])],
            &[],
        ),
    ],
    end: purpose(
        "captains-cabin",
        "Captain's Cabin",
        &[middle(&[TABLES]), walls(3, &[WARDROBES, CABINETS, CHAIRS]), one(&[SIDE_TABLES])],
        &[tops(2), lanterns(8)],
    ),
};

#[cfg(test)]
#[path = "hold_tests.rs"]
mod hold_tests;
