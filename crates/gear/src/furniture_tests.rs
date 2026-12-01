use super::{FURNITURE_MOST, Unsettled, catalogue, furniture_find};
use crate::character::{AUREM_MOST, Character};
use crate::dice::Dice;
use std::collections::BTreeMap;

fn dice(tick: u64) -> Dice {
    Dice { seed: 7, tick, player: 1 }
}

fn counts(pairs: &[(&str, u16)]) -> BTreeMap<String, u16> {
    pairs.iter().map(|(piece, count)| ((*piece).to_owned(), *count)).collect()
}

#[test]
fn a_find_of_furniture_is_a_piece_of_the_catalogue_as_fine_as_its_rank_or_plainer_and_every_one_may_come() {
    let rank_of = |id: &str| catalogue().iter().find(|piece| piece.id == id).map(|piece| piece.rank);
    let mut seen = std::collections::BTreeSet::new();
    for tick in 0..4_000 {
        for rank in 0..=2 {
            let found = furniture_find(rank, &dice(tick)).expect("every rank finds something");
            assert!(rank_of(found).is_some_and(|its| its <= rank), "{found} at rank {rank}");
            seen.insert(found);
        }
    }
    assert_eq!(seen.len(), catalogue().len(), "every piece is found at some roll");
    assert!(catalogue().iter().any(|piece| piece.rank == 2), "the catalogue reads");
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
fn a_hidden_vaults_find_of_furniture_is_kept_on_the_character_as_owned() {
    let mut character = Character::starting();
    let found = character.find_furniture(1, &dice(3)).expect("a find");
    assert_eq!(character.owned(found), 1);
    character.furniture.insert(found.to_owned(), FURNITURE_MOST);
    assert_eq!(character.find_furniture(1, &dice(3)), None, "none kept past the most");
}

#[test]
fn the_pages_dwelling_law_holds_the_most_aurem_the_gear_lets_a_character_hold() {
    // A home's sale is refused on the page and by its keeper when it would pass this (`dwellings.ts` `AUREM_MOST`).
    let page = include_str!("../../../client/src/game/decor/dwellings.ts");
    let written = format!("export const AUREM_MOST = {}_{:03};", AUREM_MOST / 1_000, AUREM_MOST % 1_000);
    assert!(page.contains(&written), "dwellings.ts holds {written}");
}
