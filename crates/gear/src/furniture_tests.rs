use super::{FURNITURE_MOST, UniqueSource, Unsettled, catalogue, furniture_price, uniques};
use crate::asks::{Ask, Done, Here, Refusal};
use crate::character::{AUREM_MOST, Character};
use crate::dice::{Dice, Purpose};
use std::collections::BTreeMap;

fn dice(tick: u64) -> Dice {
    Dice { seed: 7, tick, player: 1 }
}

fn counts(pairs: &[(&str, u16)]) -> BTreeMap<String, u16> {
    pairs.iter().map(|(piece, count)| ((*piece).to_owned(), *count)).collect()
}

#[test]
fn a_found_piece_is_kept_on_the_character_up_to_its_most_and_survives_a_save() {
    let mut character = Character::starting();
    assert!(!character.to_json().contains("furniture"), "written only once there is some");
    assert!(character.keep_furniture("bed"));
    assert!(!character.keep_furniture("no-such-piece"));
    assert_eq!(character.owned("bed"), 1);
    let read = Character::from_json(&character.to_json()).expect("read back");
    assert_eq!(read.owned("bed"), 1);
    character.furniture.insert("crate".to_owned(), FURNITURE_MOST);
    assert!(!character.keep_furniture("crate"), "never past the most of a piece");
}

#[test]
fn settling_pays_and_gives_back_aurem_and_owned_pieces_all_or_none_never_past_the_most_held() {
    let mut character = Character::starting();
    character.materials.aurem = 1_000;
    character.furniture.insert("bed".to_owned(), 1);
    let before = character.clone();
    let none = BTreeMap::new();
    assert_eq!(character.settle_furnishing(1_001, 0, &none, &none), Err(Unsettled::Short));
    assert_eq!(character.settle_furnishing(0, 0, &counts(&[("bed", 2)]), &none), Err(Unsettled::NotOwned));
    assert_eq!(character.settle_furnishing(0, 0, &counts(&[("nothing", 1)]), &none), Err(Unsettled::NoSuchPiece));
    character.materials.aurem = AUREM_MOST - 10;
    assert_eq!(character.settle_furnishing(5, 20, &none, &none), Err(Unsettled::AuremFull), "never past the most");
    character.materials.aurem = 1_000;
    character.furniture.insert("crate".to_owned(), FURNITURE_MOST);
    assert_eq!(character.settle_furnishing(0, 0, &none, &counts(&[("crate", 1)])), Err(Unsettled::OwnedFull));
    character.furniture.remove("crate");
    assert_eq!(character.materials, before.materials, "a refusal changes nothing");
    assert_eq!(character.furniture, before.furniture);
    assert_eq!(character.settle_furnishing(300, 40, &counts(&[("bed", 1)]), &counts(&[("chair", 2)])), Ok(()));
    assert_eq!(character.materials.aurem, 740);
    assert_eq!((character.owned("bed"), character.owned("chair")), (0, 2), "the last bed placed is none kept");
    assert!(!character.furniture.contains_key("bed"));
}

#[test]
fn a_settling_undone_gives_back_what_it_took_whatever_came_in_meanwhile_held_up_to_the_most() {
    let mut character = Character::starting();
    character.materials.aurem = AUREM_MOST - 11_800;
    character.furniture.insert("bed".to_owned(), FURNITURE_MOST);
    let words = br#"{"pay":0,"back":12000,"takes":{},"gives":{"bed":2},"undo":true}"#;
    assert_eq!(character.settle_words(words), 0, "a give-back is never refused");
    assert_eq!((character.materials.aurem, character.owned("bed")), (AUREM_MOST, FURNITURE_MOST));
    let refused = br#"{"pay":0,"back":12000,"takes":{},"gives":{}}"#;
    assert_eq!(character.settle_words(refused), Unsettled::AuremFull as u8, "a change is");
}

#[test]
fn the_pages_dwelling_law_holds_the_most_aurem_the_gear_lets_a_character_hold() {
    // A home's sale is refused on the page and by its keeper when it would pass this (`dwellings.ts` `AUREM_MOST`).
    let page = include_str!("../../../client/src/game/decor/dwellings.ts");
    let written = format!("export const AUREM_MOST = {}_{:03};", AUREM_MOST / 1_000, AUREM_MOST % 1_000);
    assert!(page.contains(&written), "dwellings.ts holds {written}");
}

#[test]
fn the_cabinetmaker_sells_one_ordinary_piece_at_a_time_at_its_price_never_past_the_most_nor_short() {
    let here = Here { social: true, ..Here::default() };
    let bed = catalogue().iter().position(|piece| piece.id == "bed").expect("a bed");
    // Its reach, half its footprint's diagonal, at the catalogue's Aurem a metre (`decorPrice` on the page).
    assert_eq!(furniture_price(&catalogue()[bed]), 68);
    assert!(catalogue().iter().all(|piece| (25..=500).contains(&furniture_price(piece))));
    let ask = Ask::BuyFurniture { piece: u16::try_from(bed).expect("few") };
    let mut character = Character::starting();
    character.materials.aurem = 100;
    assert_eq!(character.ask(ask, Here::default(), &dice(0)), Err(Refusal::NotHere), "only at the counter");
    assert_eq!(character.ask(ask, here, &dice(0)), Ok(Done::Done));
    assert_eq!((character.owned("bed"), character.materials.aurem), (1, 32));
    assert_eq!(character.ask(ask, here, &dice(0)), Err(Refusal::Short));
    character.materials.aurem = 10_000;
    character.furniture.insert("bed".to_owned(), FURNITURE_MOST);
    assert_eq!(character.ask(ask, here, &dice(0)), Err(Refusal::FurnitureFull));
    assert_eq!(character.ask(Ask::BuyFurniture { piece: u16::MAX }, here, &dice(0)), Err(Refusal::NoSuchItem));
    assert_eq!(character.materials.aurem, 10_000, "a refusal takes nothing");
}

#[test]
fn a_unique_piece_is_found_once_kept_by_id_and_placed_freely_only_once_found() {
    assert_eq!(uniques().len(), 31, "content/decor/unique.json reads");
    assert!(uniques().iter().all(|unique| catalogue().iter().all(|piece| piece.id != unique.id)), "never ordinary");
    let mut character = Character::starting();
    assert!(!character.to_json().contains("uniques"), "written only once one is found");
    assert!(character.find_unique("lightning-rod-lamp"), "new");
    assert!(!character.find_unique("lightning-rod-lamp"), "found already");
    assert!(!character.find_unique("bed"), "an ordinary piece is never found so");
    let read = Character::from_json(&character.to_json()).expect("read back");
    assert_eq!(read.uniques, character.uniques);
    assert!(character.purse_json().contains(r#""uniques":["lightning-rod-lamp"]"#), "the placer is told");
    let before = character.clone();
    assert_eq!(character.settle_words(br#"{"uses":["lightning-rod-lamp","lightning-rod-lamp"]}"#), 0, "placed freely");
    assert_eq!(character, before, "costing nothing and taking nothing");
    let unfound = br#"{"pay":0,"takes":{"bed":1},"uses":["squall-banner"]}"#;
    assert_eq!(character.settle_words(unfound), Unsettled::NotFound as u8);
}

/// Dice whose roll for a source falls in `range`.
pub(crate) fn rolling(source: UniqueSource, range: std::ops::Range<f64>) -> Dice {
    (0..100_000)
        .map(|seed| Dice { seed, tick: 0, player: 1 })
        .find(|dice| range.contains(&dice.roll(Purpose::Furniture, source.nth())))
        .expect("a seed rolls in range")
}

#[test]
fn a_source_gives_its_own_pieces_not_yet_found_in_the_lists_order_by_chance_and_none_once_all_are_found() {
    let mut character = Character::starting();
    let source = UniqueSource::Breach;
    assert_eq!(character.earn_unique(source, 0.5, &rolling(source, 0.5..1.0)), None, "a roll over its chance");
    let mut found = Vec::new();
    while let Some(piece) = character.earn_unique(source, 0.5, &rolling(source, 0.0..0.5)) {
        found.push(piece);
    }
    let breach: Vec<&str> =
        uniques().iter().filter(|unique| unique.source == "breach").map(|unique| unique.id.as_str()).collect();
    assert_eq!(found, breach, "each of its own once, in the list's order");
    assert_eq!(breach.len(), 3);
    assert_eq!(character.uniques.len(), 3, "none of another source's");
    let always = UniqueSource::HiddenVault;
    assert!(character.earn_unique(always, 1.0, &rolling(always, 0.99..1.0)).is_some(), "a chance of one always gives");
}

#[test]
fn every_source_the_list_names_is_one_the_rules_give_from() {
    let keys = ["stormcallers", "lamplighters", "veiled"].map(UniqueSource::Faction).into_iter().chain([
        UniqueSource::Elite,
        UniqueSource::Abyss,
        UniqueSource::Public,
        UniqueSource::Breach,
        UniqueSource::World,
        UniqueSource::HiddenVault,
        UniqueSource::SeaStrike,
        UniqueSource::Angler,
    ]);
    let keys: std::collections::BTreeSet<&str> = keys.map(UniqueSource::key).collect();
    assert!(uniques().iter().all(|unique| keys.contains(unique.source.as_str())), "every piece has a giver");
    let factions = crate::factions::factions().factions.iter().map(|faction| faction.key.as_str());
    assert!(factions.into_iter().all(|key| uniques().iter().any(|unique| unique.source == key)), "every faction gives");
}
