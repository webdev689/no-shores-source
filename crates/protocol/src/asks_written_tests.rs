//! The asks' numbers, by their names here, for the page's tests to hold its own `ASKS` to: so a page test reads them
//! from what this writes, never from the protocol's source.

use crate::{finds_wire, forest_wire, gear_wire, lore_wire, passage_wire};

#[test]
fn the_asks_numbers_are_written_for_the_page() {
    let asks = [
        ("INFUSE", gear_wire::INFUSE),
        ("RECRUIT", gear_wire::RECRUIT),
        ("STATION", gear_wire::STATION),
        ("DISMISS", gear_wire::DISMISS),
        ("TRAIN", gear_wire::TRAIN),
        ("CHOOSE_OFFICER", gear_wire::CHOOSE_OFFICER),
        ("GRANT_OFFICERS", gear_wire::GRANT_OFFICERS),
        ("SCAVENGE", gear_wire::SCAVENGE),
        ("STOP_GATHER", gear_wire::STOP_GATHER),
        ("GATHER_DONE", gear_wire::GATHER_DONE),
        ("CREAK", gear_wire::CREAK),
        ("FINISH_PROLOGUE", gear_wire::FINISH_PROLOGUE),
        ("TAKE_BOUNTY", gear_wire::TAKE_BOUNTY),
        ("TURN_IN_BOUNTY", gear_wire::TURN_IN_BOUNTY),
        ("TAKE_LETTER", gear_wire::TAKE_LETTER),
        ("TAKE_ALL_LETTERS", gear_wire::TAKE_ALL_LETTERS),
        ("FIND_LORE", lore_wire::FIND_LORE),
        ("OPEN_FIND", finds_wire::OPEN_FIND),
        ("SPEAK", gear_wire::SPEAK),
        ("CHOOSE_FRAGMENT", gear_wire::CHOOSE_FRAGMENT),
        ("ACQUIRE", gear_wire::ACQUIRE),
        ("PASSAGE_GO_ON", passage_wire::PASSAGE_GO_ON),
        ("PASSAGE_KINDLE", passage_wire::PASSAGE_KINDLE),
        ("PASSAGE_LIGHT", passage_wire::PASSAGE_LIGHT),
        ("PASSAGE_HOME", passage_wire::PASSAGE_HOME),
        ("PASSAGE_BEGIN", passage_wire::PASSAGE_BEGIN),
        ("PASSAGE_OPEN", passage_wire::PASSAGE_OPEN),
        ("FOREST_SET_OUT", forest_wire::FOREST_SET_OUT),
        ("FOREST_GO_ON", forest_wire::FOREST_GO_ON),
        ("FOREST_GO_BACK", forest_wire::FOREST_GO_BACK),
        ("FOREST_GO_HOME", forest_wire::FOREST_GO_HOME),
        ("FOREST_DUNGEON", forest_wire::FOREST_DUNGEON),
        ("FOREST_READ", forest_wire::FOREST_READ),
        ("FAST_TRAVEL", gear_wire::FAST_TRAVEL),
        ("TAKE_PATROL", gear_wire::TAKE_PATROL),
        ("WEAR_TITLE", gear_wire::WEAR_TITLE),
        ("WHISTLE", gear_wire::WHISTLE),
        ("TAKE_OUT", gear_wire::TAKE_OUT),
        ("TAKE_QUEST", gear_wire::TAKE_QUEST),
        ("BUY_FURNITURE", gear_wire::BUY_FURNITURE),
        ("BUY_FROM_ANGLER", gear_wire::BUY_FROM_ANGLER),
        ("WEAR_ROD_SKIN", gear_wire::WEAR_ROD_SKIN),
    ];
    let listed: Vec<String> = asks.iter().map(|(name, number)| format!("\"{name}\":{number}")).collect();
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/asks.json"), format!("{{{}}}", listed.join(","))).expect("written");
}

/// Every ask is a number of its own, read from the `pub const` lines of every wire file here so an ask added later, or
/// in a new file, is held too: two branches that each take the next number merge with no conflict, and the room would
/// answer one ask as the other. The two that mean "none" on the gear message are not asks.
#[test]
fn every_ask_is_a_number_of_its_own() {
    const NOT_ASKS: [&str; 2] = ["NO_FRAGMENT", "SHAPE_AWAY"];
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/src");
    let mut files: Vec<_> =
        std::fs::read_dir(folder).expect("the sources").map(|entry| entry.expect("a file").path()).collect();
    files.retain(|path| {
        path.file_name()
            .and_then(|name| name.to_str())
            .is_some_and(|name| name.contains("wire") && name.ends_with(".rs"))
    });
    let mut taken = std::collections::BTreeMap::new();
    for path in files {
        let text = std::fs::read_to_string(&path).expect("a wire file");
        for line in text.lines().filter_map(|line| line.strip_prefix("pub const ")) {
            let Some((name, number)) = line.split_once(": u8 = ") else { continue };
            if NOT_ASKS.contains(&name) {
                continue;
            }
            let number = number.split(';').next().unwrap_or(number);
            if let Some(other) = taken.insert(number.to_owned(), name.to_owned()) {
                panic!("{other} and {name} are both ask {number}");
            }
        }
    }
    assert!(taken.len() >= 80, "the asks' numbers were not read: {taken:?}");
}

/// What taking an Atheric back out of the Compendium costs, for the page's cards to hold their prices to.
#[test]
fn the_take_out_prices_are_written_for_the_page() {
    use gear::compendium::{ESSENCE, HEARTWOOD, PIECE_AUREM, WEAPON_AUREM};
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    let written = format!(
        "{{\"weaponAurem\":{WEAPON_AUREM},\"pieceAurem\":{PIECE_AUREM},\"essence\":{ESSENCE},\"heartwood\":{HEARTWOOD}}}"
    );
    std::fs::write(format!("{folder}/take_out.json"), written).expect("written");
}

/// Widow's Walk's door at Grey Point Light, for the page's leaf and its prediction to hold their own numbers to.
#[test]
fn the_lights_door_is_written_for_the_page() {
    use room::sighting::widows_walk::{DOOR_AT_M, DOOR_LEAF_ACROSS_M, DOOR_LEAF_HIGH_M, DOOR_LEAF_OUT_M};
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    let [east, south] = DOOR_AT_M;
    let written = format!(
        "{{\"at\":[{east},{south}],\"leafOut\":{DOOR_LEAF_OUT_M},\"across\":{DOOR_LEAF_ACROSS_M},\"high\":{DOOR_LEAF_HIGH_M}}}"
    );
    std::fs::write(format!("{folder}/light_door.json"), written).expect("written");
}

/// Widow's Walk's marks among the zone's public event marks, and its phases, for the page's to hold its own to.
#[test]
fn the_walks_marks_are_written_for_the_page() {
    use room::sighting::widows_walk::{COLD, FIRES_LOSE, LAMP, LIT, Phase, WARNING_FIRE};
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    let phases = [
        ("dark", Phase::Dark),
        ("burning", Phase::Burning),
        ("waiting", Phase::Waiting),
        ("reeve", Phase::Reeve),
        ("won", Phase::Won),
        ("lost", Phase::Lost),
    ];
    let phases: Vec<String> = phases.iter().map(|(name, phase)| format!("\"{name}\":{}", *phase as u8)).collect();
    let written = format!(
        "{{\"lamp\":{LAMP},\"fire\":{WARNING_FIRE},\"phases\":{{{}}},\"cold\":{COLD},\"lit\":{LIT},\"firesLose\":{FIRES_LOSE}}}",
        phases.join(",")
    );
    std::fs::write(format!("{folder}/walk_marks.json"), written).expect("written");
}
