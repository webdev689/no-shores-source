//! Every hull's deck and every player's hull's build, for the sea room and for a browser, and a captain's deck opened
//! as a room alone. A deck is read from the ships manifest the game is built with (content/ships/ships.json, which
//! tools/ships/deck.py writes), so the room and every browser stand a walker on the same heights; a build is what the
//! naval rules say a player's ship of that hull is (`naval::class`), for a browser to show.

use movement::Heights;
use naval::arms::arms_of;
use naval::class::CLASSES;
use naval::gunnery::RELOAD_SINGLEHANDED;
use naval::guns::{SWIVEL, Shot};
use room::deck::Deck;
use serde::Deserialize;
use std::collections::BTreeMap;
use std::sync::OnceLock;

/// The ships manifest, as the game is built with it.
const MANIFEST: &str = include_str!("../../../content/ships/ships.json");

#[derive(Deserialize)]
struct Manifest {
    ships: BTreeMap<String, Entry>,
}

#[derive(Deserialize)]
struct Entry {
    deck: DeckEntry,
    #[serde(default)]
    sails: Vec<BTreeMap<String, serde_json::Value>>,
}

/// Where the mast its colours fly from stands on its deck (x, y in its frame): the mast of its highest sail, each sail
/// stood as the page's `mastsOf` stands it (a square sail by its head, a gaff by its luff, a staysail by its head),
/// the manifest's x running to its bow.
fn flag_mast_of(sails: &[BTreeMap<String, serde_json::Value>]) -> [f64; 2] {
    let corner = |sail: &BTreeMap<String, serde_json::Value>, name: &str, axis: usize| {
        sail.get(name).and_then(|point| point.get(axis)).and_then(serde_json::Value::as_f64)
    };
    let stood = |sail: &BTreeMap<String, serde_json::Value>| match sail.get("kind").and_then(|kind| kind.as_str()) {
        Some("square") => Some((corner(sail, "head_port", 0)? + corner(sail, "head_starboard", 0)?) / 2.0),
        Some("gaff") => corner(sail, "tack", 0),
        _ => corner(sail, "head", 0),
    };
    let top = |sail: &BTreeMap<String, serde_json::Value>| {
        sail.keys().filter_map(|name| corner(sail, name, 2)).fold(f64::MIN, f64::max)
    };
    let highest = sails.iter().max_by(|one, other| top(one).total_cmp(&top(other)));
    [0.0, -highest.and_then(stood).unwrap_or(0.0)]
}

/// A deck as the manifest holds it: its grid's west and north edges and cell in metres, its columns and rows, each
/// row's heights in centimetres over its waterline (none where no body stands), and the spot behind its wheel.
#[derive(Deserialize)]
struct DeckEntry {
    cell_m: f64,
    west_m: f64,
    north_m: f64,
    columns: usize,
    rows: usize,
    heights_cm: Vec<Vec<Option<i32>>>,
    helm: [f64; 2],
}

/// The doorstep of each hull's companionway, where its captain comes up from below (x, y in its deck's frame): on its
/// middle line just forward of the opening before its raised stern deck, measured off its deck's grid (the Sloop's
/// opens down through its deck; the others' cabin entrance stands on it); behind its wheel for any other.
fn companionway_of(name: &str) -> Option<[f64; 2]> {
    let along = match name {
        "sloop" => 3.6,
        "schooner" => 4.4,
        "brig" => 6.4,
        "frigate" => 7.2,
        _ => return None,
    };
    Some([0.0, along])
}

/// A ship's deck from the manifest's text, or why it does not read.
pub fn deck_of(text: &str, name: &str) -> Result<Deck, String> {
    let manifest: Manifest = serde_json::from_str(text).map_err(|error| error.to_string())?;
    let entry = manifest.ships.get(name).ok_or_else(|| format!("the manifest names no ship {name}"))?;
    let deck = &entry.deck;
    if deck.heights_cm.len() != deck.rows || deck.heights_cm.iter().any(|row| row.len() != deck.columns) {
        return Err(format!("{name}'s deck is not {} rows of {} cells", deck.rows, deck.columns));
    }
    let heights = deck.heights_cm.iter().flatten().map(|height| height.map(|cm| f64::from(cm) / 100.0)).collect();
    let heights = Heights::new(deck.west_m, deck.north_m, deck.cell_m, deck.columns, deck.rows, heights)
        .ok_or_else(|| format!("{name}'s deck grid does not hold its heights"))?;
    let east_south = [deck.west_m + deck.cell_m * deck.columns as f64, deck.north_m + deck.cell_m * deck.rows as f64];
    let (flag_mast, companionway) = (flag_mast_of(&entry.sails), companionway_of(name).unwrap_or(deck.helm));
    Ok(Deck { heights, helm: deck.helm, bounds: [[deck.west_m, deck.north_m], east_south], flag_mast, companionway })
}

/// The Sloop's deck, the first of the hulls' decks.
pub fn sloop_deck() -> &'static Deck {
    &hull_decks()[0]
}

/// Every hull's deck as the built-in manifest has it, by its hull's number: the Sloop's, the Schooner's, the Brig's and
/// the Frigate's.
pub fn hull_decks() -> &'static [Deck] {
    static DECKS: OnceLock<Vec<Deck>> = OnceLock::new();
    DECKS.get_or_init(|| {
        ["sloop", "schooner", "brig", "frigate"]
            .iter()
            .map(|name| deck_of(MANIFEST, name).unwrap_or_else(|why| panic!("the built-in manifest: {why}")))
            .collect()
    })
}

/// Each hull's build as a player sails it, as JSON, in the hulls' order: its name, its hull and canvas whole, its
/// crew, its guns on each side and the loads they take (in the order a gunner steps through them); and its class
/// (`naval::class::Class`): how long it lasts and its rig lasts against the Sloop, its broadside's weight, the seconds
/// a whole crew takes to reload a side, its way and its swing against the Sloop's, and the hands who board with its
/// player.
#[must_use]
pub fn hull_builds_json() -> String {
    let loads: Vec<String> = Shot::CYCLE.iter().map(|shot| format!("\"{}\"", shot.name())).collect();
    let builds: Vec<String> = CLASSES
        .iter()
        .map(|class| {
            let (build, arms) = (class.build(), arms_of(class.hull));
            let reload_s = SWIVEL.reload_s * RELOAD_SINGLEHANDED * class.reload;
            format!(
                concat!(
                    r#"{{"name":"{}","hull":{},"sail":{},"crew":{},"guns":{{"port":{},"starboard":{}}},"loads":[{}],"#,
                    r#""lasts":{},"rig_lasts":{},"broadside":{},"reload_s":{},"way":{},"turn":{},"boarders":{}}}"#
                ),
                build.name,
                build.hull,
                build.sail,
                build.crew,
                arms.port.len(),
                arms.starboard.len(),
                loads.join(","),
                class.lasts,
                class.rig_lasts,
                class.broadside,
                reload_s,
                class.way,
                class.turn,
                class.boarders,
            )
        })
        .collect();
    format!("[{}]", builds.join(","))
}

/// Opens a captain's deck as a room alone, as the sea holds one boarded: its hull's deck by its number, its faction's
/// deck crew for its rank (1 Minor to 5 Boss) at its level. The page's tests and pictures of the fight on its deck
/// stand on it; the sea opens its own. Answers whether the hull and the rank are ones.
#[must_use]
pub fn open_deck(hull: u8, faction: u8, rank: u8, level: u8) -> bool {
    let (Some(deck), Some(rank)) = (hull_decks().get(usize::from(hull)), foes::Rank::from_number(rank)) else {
        return false;
    };
    crate::keep(crate::Opened::Land {
        room: Box::new(room::Room::deck(deck, faction, rank, level.max(1))),
        node: None,
        refusal: None,
        sent: Box::default(),
    });
    true
}

/// Opens a captain's deck as a room alone (`open_deck`); 1 if it opened, 0 if not.
#[unsafe(no_mangle)]
pub extern "C" fn room_open_deck(hull: u32, faction: u32, rank: u32, level: u32) -> u32 {
    let byte = |number: u32| u8::try_from(number).unwrap_or(u8::MAX);
    u32::from(open_deck(byte(hull), byte(faction), byte(rank), byte(level)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use movement::Terrain;

    #[test]
    fn the_built_in_sloops_deck_reads_and_its_helm_stands_on_it() {
        let deck = sloop_deck();
        let [x, y] = deck.helm;
        assert!(deck.heights.stands_at(x, y), "behind its wheel is deck");
        let height = deck.heights.height_at(x, y);
        assert!(height > 1.5 && height < 3.6, "its planks stand over its waterline: {height}");
        assert!(!deck.heights.stands_at(5.0, 0.0), "off its side is no deck");
    }

    #[test]
    fn each_hulls_colours_fly_from_a_mast_on_its_middle_line() {
        for deck in hull_decks() {
            let [x, y] = deck.flag_mast;
            let near = (-10..=10).flat_map(|east| (-10..=10).map(move |south| (east, south)));
            let mast = near.into_iter().any(|(east, south)| {
                let (east, south) = (f64::from(east) * 0.1, f64::from(south) * 0.1);
                east * east + south * south <= 1.0 && !deck.heights.stands_at(x + east, y + south)
            });
            assert!(x == 0.0 && mast, "a mast's solid within a metre of {y} along its keel");
            assert!(deck.heights.stands_at(x, y - 1.5) || deck.heights.stands_at(x, y + 1.5), "deck beside it");
        }
    }

    #[test]
    fn each_hulls_companionway_opens_just_aft_of_its_doorstep_on_its_deck() {
        for deck in hull_decks() {
            let [x, y] = deck.companionway;
            assert!(deck.heights.stands_at(x, y), "its doorstep is deck: {y}");
            let floor = deck.heights.height_at(x, y);
            for side in [-0.4, 0.4] {
                let opening = !deck.heights.stands_at(x + side, y + 0.6)
                    || deck.heights.height_at(x + side, y + 0.6) > floor + 1.0;
                assert!(opening, "its companionway 0.6 m aft of {y}, open below or roofed over");
            }
            assert!(
                !deck.heights.stands_at(x, y - 0.6) || deck.heights.height_at(x, y - 0.6) < floor + 0.3,
                "open forward"
            );
        }
    }

    #[test]
    fn a_deck_whose_rows_do_not_hold_its_cells_does_not_read() {
        let text = r#"{"ships":{"sloop":{"deck":{"cell_m":0.1,"west_m":0,"north_m":0,"columns":2,"rows":1,"heights_cm":[[80]],"helm":[0,0]}}}}"#;
        assert!(deck_of(text, "sloop").is_err());
        assert!(deck_of(text, "brig").is_err(), "a ship the manifest does not name");
    }

    #[test]
    fn each_hulls_build_is_the_naval_rules_own() {
        let builds: serde_json::Value = serde_json::from_str(&hull_builds_json()).unwrap();
        let sloop = &builds[0];
        assert_eq!(sloop["name"], "Sloop");
        assert_eq!(sloop["hull"], naval::arms::LARGE_BOAT.hull);
        assert_eq!((sloop["guns"]["port"].as_u64(), sloop["guns"]["starboard"].as_u64()), (Some(3), Some(3)));
        assert_eq!(sloop["loads"][0], "round");
        assert!((sloop["reload_s"].as_f64().unwrap() - 5.6).abs() < 1e-9, "a whole crew's side, 5.6 s");
        for (at, class) in CLASSES.iter().enumerate() {
            let (build, json) = (class.build(), &builds[at]);
            assert_eq!(json["name"], build.name);
            assert_eq!(
                [json["hull"].as_f64(), json["sail"].as_f64(), json["crew"].as_f64()],
                [Some(build.hull), Some(build.sail), Some(build.crew)]
            );
            assert_eq!(json["guns"]["port"].as_u64(), Some(arms_of(class.hull).port.len() as u64));
            assert_eq!([json["way"].as_f64(), json["turn"].as_f64()], [Some(class.way), Some(class.turn)]);
            assert_eq!(json["boarders"].as_u64(), Some(u64::from(class.boarders)));
        }
    }
}
