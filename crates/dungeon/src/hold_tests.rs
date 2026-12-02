use super::{HOLD, HOLD_BANK};
use crate::{Dungeon, LANDMARKS, STYLES, style_of};

/// The hold laid from many seeds, as the derelicts lay it.
fn holds() -> Vec<Dungeon> {
    (0..300_u32).map(|seed| Dungeon::forge(seed.wrapping_mul(2_654_435_761), HOLD)).collect()
}

#[test]
fn the_hold_is_its_own_style_kept_out_of_the_six_and_named_by_its_key() {
    assert!(STYLES.iter().all(|style| style.key != "hold"), "no patrol's or sea island's draw takes it");
    assert_eq!(style_of("hold"), Some(HOLD));
    assert_eq!(HOLD.style_below().key, "hold", "a ship has nothing below its bilge");
    let modules: Vec<&str> = LANDMARKS.iter().filter(|each| each.style == "hold").map(|each| each.module).collect();
    assert_eq!(modules, ["hold.gun-deck", "hold.flooded-bilge", "hold.captains-cabin"]);
}

#[test]
fn every_hold_is_laid_in_the_hold_alone_its_rooms_its_purposes_its_end_the_captains_cabin() {
    let roles: Vec<&str> =
        [HOLD_BANK.way_in].iter().chain(HOLD_BANK.rooms).chain([&HOLD_BANK.end]).map(|each| each.role).collect();
    let mut cabins = 0;
    let mut seen = std::collections::BTreeSet::new();
    for dungeon in holds() {
        assert!(dungeon.looks.iter().all(|look| look.key == "hold"), "the hold's look alone");
        for (number, room) in dungeon.rooms.iter().enumerate() {
            let landmark = dungeon.landmarks.iter().find(|placed| placed.room == number);
            let role = landmark.map_or(room.purpose.role, |placed| placed.landmark.role);
            assert!(roles.contains(&role) || landmark.is_some(), "{role}: the hold's own");
            seen.insert(room.role);
        }
        assert_eq!(dungeon.rooms[dungeon.end()].role, "captains-cabin");
        let cabin = dungeon.landmarks.iter().find(|placed| placed.landmark.module == "hold.captains-cabin");
        if let Some(cabin) = cabin {
            assert_eq!(cabin.room, dungeon.end(), "the stern windows stand in the end room alone");
            cabins += 1;
        }
    }
    // A long, narrow end with its portal on one short wall and its doorway on the other has no wall left for them.
    assert!(cabins >= 297, "{cabins} of 300 ends hold their stern windows");
    for role in ["companionway", "berth-deck", "cargo-hold", "orlop", "salvage-camp", "captains-cabin", "gun-deck"] {
        assert!(seen.contains(role), "{role} is laid somewhere");
    }
}
