//! Taking an Atheric back out of the Compendium: any Atheric ever held, for Aurem and a little of its stock's Essence
//! (Heartwood for a ship's module), as a fresh copy at level 20 kept with its slot's nine, else the vault, else the
//! mail.

use crate::asks::{Ask, Here, Refusal};
use crate::catalogue::catalogue;
use crate::character::{At, Character};
use crate::compendium::{ESSENCE, HEARTWOOD, PIECE_AUREM, WEAPON_AUREM, cost, named_number};
use crate::dice::Dice;
use crate::item::Item;
use crate::kinds::Kind;
use crate::rarity::Rarity;
use crate::ship::materials::ShipMaterial;

const DICE: Dice = Dice { seed: 3, tick: 4, player: 1 };
/// Anywhere at all: no counter serves the ask.
const AFIELD: Here = Here { social: false, day: 0, pledge: 0, rank: 0, week: 0 };

fn take_out(id: &str) -> Ask {
    Ask::TakeOut { named: named_number(id).expect("in the catalogue") }
}

/// A character who once held `id`, with enough to take one out of each kind.
fn rich_with(id: &str) -> Character {
    let mut character = Character::starting();
    character.collected.insert(format!("named:{id}"));
    character.materials.aurem = 50_000;
    character.materials.weapon_essence = 10;
    character.materials.armor_essence = 10;
    character.materials.ship.heartwood = 10;
    character
}

fn the_copy<'held>(character: &'held Character, id: &str) -> Vec<&'held (Item, At)> {
    character.items.values().filter(|(item, _)| item.named.as_deref() == Some(id)).collect()
}

#[test]
fn a_weapon_costs_ten_thousand_aurem_and_three_weapon_essence_and_comes_fresh_at_twenty() {
    let mut character = rich_with("the_last_bell");
    assert_eq!(character.ask(take_out("the_last_bell"), AFIELD, &DICE), Ok(crate::asks::Done::Done));
    assert_eq!(character.materials.aurem, 50_000 - WEAPON_AUREM);
    assert_eq!((character.materials.weapon_essence, character.materials.armor_essence), (10 - ESSENCE, 10));
    let copies = the_copy(&character, "the_last_bell");
    assert_eq!(copies.len(), 1);
    let (item, at) = copies[0];
    assert_eq!((item.rarity, item.level, item.bought, *at), (Rarity::Atheric, 20, 0, At::Carried));
}

#[test]
fn an_armour_piece_costs_six_thousand_and_armour_essence_and_a_module_six_thousand_and_heartwood() {
    let mut armour = rich_with("wreckhide");
    assert!(armour.ask(take_out("wreckhide"), AFIELD, &DICE).is_ok());
    assert_eq!((armour.materials.aurem, armour.materials.armor_essence), (50_000 - PIECE_AUREM, 10 - ESSENCE));
    let mut module = rich_with("krakens_roar");
    assert!(module.ask(take_out("krakens_roar"), AFIELD, &DICE).is_ok());
    let held = (module.materials.aurem, module.materials.ship.of(ShipMaterial::Heartwood));
    assert_eq!(held, (50_000 - PIECE_AUREM, 10 - HEARTWOOD));
    assert_eq!((module.materials.weapon_essence, module.materials.armor_essence), (10, 10), "no Essence for it");
}

#[test]
fn every_atheric_of_the_catalogue_can_be_taken_back_out_and_only_an_atheric() {
    for named in &catalogue().items {
        let number = named_number(&named.id).expect("numbered");
        let atheric = named.rarity == Rarity::Atheric;
        assert_eq!(cost(number).is_some(), atheric, "{}", named.id);
        let mut character = rich_with(&named.id);
        let answer = character.ask(Ask::TakeOut { named: number }, AFIELD, &DICE);
        assert_eq!(answer.is_ok(), atheric, "{}: {answer:?}", named.id);
        if !atheric {
            assert_eq!(answer, Err(Refusal::NoSuchItem));
        }
    }
    let mut character = rich_with("the_last_bell");
    assert_eq!(character.ask(Ask::TakeOut { named: u16::MAX }, AFIELD, &DICE), Err(Refusal::NoSuchItem));
}

#[test]
fn one_never_held_is_refused_and_one_held_now_counts_as_held() {
    let mut character = rich_with("the_last_bell");
    let before = character.clone();
    assert_eq!(character.ask(take_out("wreckhide"), AFIELD, &DICE), Err(Refusal::NeverHeld));
    assert_eq!(character, before, "nothing changed");
    // Held now though not yet written in the record: it counts.
    let named = catalogue().named("wreckhide").expect("in the catalogue");
    let id = character.take_id();
    character.items.insert(id, (crate::vestige::named_item(id, named, Kind::Torso.slot()), At::Vault));
    assert!(character.ask(take_out("wreckhide"), AFIELD, &DICE).is_ok());
}

#[test]
fn short_of_aurem_or_its_essence_is_refused_and_takes_nothing() {
    let mut poor = rich_with("the_last_bell");
    poor.materials.aurem = WEAPON_AUREM - 1;
    let before = poor.clone();
    assert_eq!(poor.ask(take_out("the_last_bell"), AFIELD, &DICE), Err(Refusal::Short));
    assert_eq!(poor, before);
    let mut no_essence = rich_with("the_last_bell");
    no_essence.materials.weapon_essence = ESSENCE - 1;
    let before = no_essence.clone();
    assert_eq!(no_essence.ask(take_out("the_last_bell"), AFIELD, &DICE), Err(Refusal::Short));
    assert_eq!(no_essence, before);
    let mut no_heartwood = rich_with("krakens_roar");
    no_heartwood.materials.ship.heartwood = HEARTWOOD - 1;
    let before = no_heartwood.clone();
    assert_eq!(no_heartwood.ask(take_out("krakens_roar"), AFIELD, &DICE), Err(Refusal::Short));
    assert_eq!(no_heartwood, before);
}

#[test]
fn with_its_slot_full_it_goes_to_the_vault_and_with_both_full_to_the_mail() {
    let mut character = rich_with("the_last_bell");
    let slot = Kind::Warhammer.slot();
    let fill = |character: &mut Character, at: At, count: usize| {
        for _ in 0..count {
            let id = character.take_id();
            character.items.insert(id, (Item::new(id, Kind::Warhammer, Rarity::Normal, 1, slot), at));
        }
    };
    fill(&mut character, At::Carried, crate::character::CARRIED_MOST);
    assert!(character.ask(take_out("the_last_bell"), AFIELD, &DICE).is_ok());
    assert_eq!(the_copy(&character, "the_last_bell")[0].1, At::Vault, "its slot's nine full");
    let room = crate::character::VAULT_MOST - character.vaulted(Kind::Warhammer.stock());
    fill(&mut character, At::Vault, room);
    assert!(character.ask(take_out("the_last_bell"), AFIELD, &DICE).is_ok());
    assert_eq!(the_copy(&character, "the_last_bell").len(), 1, "the second is not carried nor vaulted");
    let letter = character.mail.last().expect("posted");
    assert_eq!(letter.from, crate::mail::Source::Compendium as u8);
    let posted = letter.item.as_ref().expect("an item posted");
    assert_eq!((posted.named.as_deref(), posted.level), (Some("the_last_bell"), 20));
}
