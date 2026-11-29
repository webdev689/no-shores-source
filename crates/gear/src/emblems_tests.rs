//! Emblems: the catalogue, the start, the Founder's, the levels of the character and the ship, the rare drops of the
//! islands, the playlists and the factions' packages, the Breach's two, the Tailor's day, a save keeping an emblem the
//! file no longer holds, and wearing one.

use crate::asks::{Ask, Here, Refusal};
use crate::character::Character;
use crate::dice::{Dice, Purpose};
use crate::emblems::{EmblemSource, ISLAND_CHANCE, SOLD_A_DAY, due_now, emblems, number_of, sold_on, starting};
use std::collections::BTreeSet;

const DICE: Dice = Dice { seed: 1, tick: 2, player: 3 };
const AT_TAILOR: Here = Here { social: true, day: 20_400, pledge: 0, rank: 0, week: 0 };

/// A dice whose emblem roll (its `nth`) falls in `range`.
fn dice_rolling(nth: u32, range: std::ops::Range<f64>) -> Dice {
    (0..100_000)
        .map(|seed| Dice { seed, tick: 0, player: 1 })
        .find(|dice| range.contains(&dice.roll(Purpose::EmblemDrop, nth)))
        .expect("a seed rolls in range")
}

#[test]
fn the_catalogue_reads_with_one_start_and_ids_of_its_own() {
    let ids: BTreeSet<&str> = emblems().iter().map(|emblem| emblem.id.as_str()).collect();
    assert_eq!(ids.len(), emblems().len(), "no two emblems share an id");
    let starts = emblems().iter().filter(|emblem| emblem.source == EmblemSource::Start).count();
    assert_eq!((starts, starting()), (1, "plain_sail".to_owned()));
    let sold = emblems().iter().filter(|emblem| matches!(emblem.source, EmblemSource::Sold { .. })).count();
    assert_eq!(sold, SOLD_A_DAY, "the Tailor shows all of his every day");
}

#[test]
fn a_new_player_keeps_the_start_and_the_founders_and_earns_the_levels_of_character_and_ship() {
    let mut character = Character::starting();
    assert_eq!(character.emblem, starting());
    assert!(character.keeps_emblem("founder"), "every character while it is open");
    assert!(!character.keeps_emblem("deckhand") && !character.keeps_emblem("captain"));
    character.earn_xp(u32::MAX, None);
    character.earn_due();
    assert!(["deckhand", "boatswain"].iter().all(|id| character.keeps_emblem(id)), "levels 10 and 20");
    assert!(!character.keeps_emblem("captain"), "the ship's are the ship's");
    character.earn_ship_xp(u32::MAX);
    character.earn_due();
    assert!(["captain", "commodore"].iter().all(|id| character.keeps_emblem(id)), "the ship's 10 and 20");
    assert!(!character.keeps_emblem("admiral"), "the ship's 30 is past its modules' Prestige");
    assert!(due_now(&EmblemSource::ShipLevel { level: 30 }, 1, 30));
}

#[test]
fn the_founders_switch_closed_keeps_it_from_new_characters_and_never_takes_it() {
    // The catalogue as it reads once the file's switch is closed.
    let mut closed = emblems().to_vec();
    let founder = closed.iter_mut().find(|emblem| emblem.id == "founder").expect("in the file");
    founder.source = EmblemSource::Founder { open: false };
    let mut new = Character::starting();
    new.emblems.clear();
    new.earn_due_by(&closed);
    assert!(!new.keeps_emblem("founder"), "closed: none newly kept");
    assert!(new.keeps_emblem("plain_sail"), "the start still is");
    let mut kept = Character::starting();
    kept.earn_due_by(&closed);
    assert!(kept.keeps_emblem("founder"), "one kept stays kept as the character is read");
}

#[test]
fn an_islands_emblem_drops_rarely_for_a_foe_felled_there_and_more_often_for_a_boss() {
    let between = dice_rolling(0, ISLAND_CHANCE.0..ISLAND_CHANCE.1);
    let mut character = Character::starting();
    assert_eq!(character.felled_on("continent-1", 1, &between), None, "a Minor's 1 in 500 missed");
    assert_eq!(character.felled_on("continent-1", 5, &between), Some("isle_saltmere".to_owned()), "a Boss's 1 in 50");
    let sure = dice_rolling(0, 0.0..ISLAND_CHANCE.0);
    assert_eq!(character.felled_on("continent-1", 1, &sure), None, "kept once");
    assert_eq!(character.felled_on("continent-2", 1, &sure), Some("isle_cairnwatch".to_owned()), "its own island's");
    assert_eq!(character.felled_on("no-such-island", 5, &sure), None);
}

#[test]
fn a_playlists_emblem_drops_one_run_in_eight_at_its_own_tier() {
    let mut character = Character::starting();
    let miss = dice_rolling(1, 0.125..1.0);
    assert_eq!(character.playlist_finished("elite", &miss), None);
    let hit = dice_rolling(1, 0.0..0.125);
    assert_eq!(character.playlist_finished("abyss", &hit), Some("lightless".to_owned()));
    assert_eq!(character.playlist_finished("elite", &hit), Some("sealbreaker".to_owned()));
    assert_eq!(character.playlist_finished("normal", &hit), None, "no Normal playlist emblem");
}

#[test]
fn an_emblem_is_worn_only_once_kept() {
    let mut character = Character::starting();
    let deckhand = number_of("deckhand").expect("in the catalogue");
    let wear = Ask::WearEmblem { emblem: deckhand };
    assert_eq!(character.ask(wear, Here::default(), &DICE), Err(Refusal::NotKept));
    assert_eq!(character.ask(Ask::WearEmblem { emblem: 999 }, Here::default(), &DICE), Err(Refusal::NoSuchEmblem));
    character.earn_xp(u32::MAX, None);
    character.earn_due();
    assert!(character.ask(wear, Here::default(), &DICE).is_ok(), "worn anywhere");
    assert_eq!(character.emblem, "deckhand");
}

#[test]
fn the_tailor_sells_all_six_every_day_at_the_counter_from_their_level_for_aurem() {
    let today = sold_on(AT_TAILOR.day);
    assert_eq!(today.len(), SOLD_A_DAY);
    assert_eq!(today, sold_on(AT_TAILOR.day + 1), "the same six every day");
    let mut character = Character::starting();
    let first = today[0];
    let buy = Ask::BuyEmblem { emblem: first };
    assert_eq!(character.ask(buy, Here { social: false, ..AT_TAILOR }, &DICE), Err(Refusal::NotHere));
    let start = Ask::BuyEmblem { emblem: number_of("plain_sail").expect("kept") };
    assert_eq!(character.ask(start, AT_TAILOR, &DICE), Err(Refusal::NotSold));
    let EmblemSource::Sold { aurem, level } = emblems()[usize::from(first)].source else { panic!("sold") };
    if level > 1 {
        assert_eq!(character.ask(buy, AT_TAILOR, &DICE), Err(Refusal::TooLow));
    }
    character.earn_xp(u32::MAX, None);
    assert_eq!(character.ask(buy, AT_TAILOR, &DICE), Err(Refusal::Short));
    character.materials.aurem = aurem + 7;
    assert!(character.ask(buy, AT_TAILOR, &DICE).is_ok());
    assert_eq!(character.materials.aurem, 7);
    assert!(character.keeps_emblem(&emblems()[usize::from(first)].id));
    assert_eq!(character.ask(buy, AT_TAILOR, &DICE), Err(Refusal::Kept));
}

#[test]
fn a_save_keeping_emblems_gone_from_the_game_drops_them_and_a_worn_one_gives_way_to_the_plain_sail() {
    let mut kept: serde_json::Value = serde_json::from_str(&Character::starting().to_json()).expect("json");
    let object = kept.as_object_mut().expect("an object");
    object.insert("emblems".to_owned(), serde_json::json!(["gilded", "stormborn", "trident"]));
    object.insert("emblem".to_owned(), serde_json::json!("gilded"));
    let read = Character::from_json(&kept.to_string()).expect("read");
    assert_eq!(read.emblem, "plain_sail");
    assert!(read.keeps_emblem("trident"), "one still in the game is kept");
    assert!(!read.keeps_emblem("gilded") && !read.keeps_emblem("stormborn"));
    assert!(read.emblems.iter().all(|id| number_of(id).is_some()));
}

#[test]
fn a_kept_character_carries_what_others_see_and_reads_back_past_it() {
    let mut character = Character::kitted();
    character.earn_xp(u32::MAX, None);
    let kept = character.to_json();
    let shown: serde_json::Value = serde_json::from_str(&kept).expect("json");
    assert_eq!(shown["shown"]["level"], serde_json::json!(character.level()));
    assert_eq!(shown["shown"]["emblem"], serde_json::json!(starting()));
    assert_eq!(shown["shown"]["worn"].as_array().map(Vec::len), Some(5), "the sword and four armour pieces");
    assert_eq!(Character::from_json(&kept).expect("read").to_json(), kept);
}
