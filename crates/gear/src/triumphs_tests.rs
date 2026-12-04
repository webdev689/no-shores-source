//! Triumphs and titles: the file read whole, a moment counted up to its target and a distinct value once, a title kept
//! as its last triumph is done, wearing and refusing one, the Breach's record and the lore counting on read, the
//! records carried between rooms, and the Compendium's record of what is held.

use crate::asks::{Ask, Here, Refusal};
use crate::character::Character;
use crate::dice::Dice;
use crate::item::Item;
use crate::kinds::{Kind, Slot};
use crate::rarity::Rarity;
use crate::triumphs::{Moment, TriumphDef, number_of, titles, triumphs};
use std::collections::BTreeSet;

const DICE: Dice = Dice { seed: 1, tick: 2, player: 3 };

fn triumph(id: &str) -> &'static TriumphDef {
    crate::triumphs::triumph(id).expect("in the file")
}

/// Counts a moment for each value a triumph's `when` names, so every one of its fields is met: a distinct field's each
/// value in turn, else its first values, `target` times.
fn complete(character: &mut Character, triumph: &TriumphDef) {
    let first: Vec<(&str, &str)> =
        triumph.when.iter().map(|(field, values)| (field.as_str(), values[0].as_str())).collect();
    let distinct: Vec<String> = match &triumph.distinct {
        Some(field) => match triumph.when.get(field) {
            Some(values) => values.clone(),
            None => (0..triumph.target).map(|nth| format!("value-{nth}")).collect(),
        },
        None => Vec::new(),
    };
    for nth in 0..triumph.target {
        let mut fields = first.clone();
        if let (Some(field), Some(value)) = (&triumph.distinct, distinct.get(nth as usize)) {
            fields.retain(|(name, _)| name != field);
            fields.push((field.as_str(), value.as_str()));
        }
        character.count(&Moment::new(&triumph.moment, &fields));
    }
}

#[test]
fn the_file_reads_with_ids_of_their_own_and_only_moments_the_rules_count() {
    assert_eq!(
        titles().iter().map(|title| title.id.as_str()).collect::<Vec<_>>(),
        ["fathomless", "valebreaker", "saltwarden", "angler"]
    );
    let ids: BTreeSet<&str> = triumphs().map(|triumph| triumph.id.as_str()).collect();
    assert_eq!(ids.len(), triumphs().count(), "no two triumphs share an id");
    let kinds = [
        "felled", "run", "seal", "breach", "garrison", "event", "gathered", "lamp", "road", "lore", "fish", "waves",
        "searched",
    ];
    for triumph in triumphs() {
        assert!(kinds.contains(&triumph.moment.as_str()), "{}: {}", triumph.id, triumph.moment);
        assert!(triumph.target > 0, "{}", triumph.id);
    }
}

#[test]
fn a_moment_counts_toward_each_triumph_it_matches_up_to_its_target() {
    let mut character = Character::starting();
    let abyss = [("difficulty", "abyss"), ("rank", "boss"), ("island", "continent-1")];
    for _ in 0..12 {
        character.count(&Moment::new("felled", &abyss));
    }
    assert_eq!(character.progress(triumph("crownless")), 10, "capped at its target");
    assert_eq!(character.progress(triumph("into-the-black")), 12);
    assert_eq!(character.progress(triumph("tithe-unpaid")), 12, "on Saltmere too");
    character.count(&Moment::new("felled", &[("difficulty", "elite"), ("rank", "boss")]));
    assert_eq!(character.progress(triumph("crownless")), 10);
    assert_eq!(character.progress(triumph("tithe-unpaid")), 12, "a field the moment lacks matches nothing");
}

#[test]
fn a_distinct_triumph_counts_each_value_once() {
    let mut character = Character::starting();
    for seal in ["litany", "litany", "weighing", "ascent"] {
        character.count(&Moment::new("seal", &[("seal", seal), ("tier", "normal")]));
    }
    assert_eq!(character.progress(triumph("every-rite")), 3);
    assert_eq!(character.progress(triumph("seal-breaker")), 0, "at Normal");
}

#[test]
fn a_title_is_kept_the_moment_its_last_triumph_is_done() {
    let mut character = Character::starting();
    let saltwarden = &titles()[2];
    let (last, rest) = saltwarden.triumphs.split_last().expect("triumphs");
    for each in rest {
        complete(&mut character, each);
        assert_eq!(character.progress(each), each.target, "{}", each.id);
    }
    assert!(character.titles.is_empty(), "one triumph short");
    complete(&mut character, last);
    assert_eq!(character.titles, ["saltwarden"]);
    assert!(character.title.is_empty(), "kept, not worn");
}

#[test]
fn a_title_is_worn_only_once_kept_and_taken_off_with_none() {
    let mut character = Character::starting();
    let saltwarden = number_of("saltwarden").expect("in the file") + 1;
    let wear = Ask::WearTitle { title: saltwarden };
    assert_eq!(character.ask(wear, Here::default(), &DICE), Err(Refusal::NotKept));
    assert_eq!(character.ask(Ask::WearTitle { title: 200 }, Here::default(), &DICE), Err(Refusal::NotKept));
    character.titles.push("saltwarden".to_owned());
    assert!(character.ask(wear, Here::default(), &DICE).is_ok());
    assert_eq!(character.title, "saltwarden");
    let fathomless = Ask::WearTitle { title: number_of("fathomless").expect("in the file") + 1 };
    assert_eq!(character.ask(fathomless, Here::default(), &DICE), Err(Refusal::NotKept));
    assert_eq!(character.title, "saltwarden", "a refusal leaves the worn one worn");
    assert_eq!(character.shown().title, "saltwarden", "others see it");
    assert!(character.ask(Ask::WearTitle { title: 0 }, Here::default(), &DICE).is_ok());
    assert!(character.title.is_empty());
}

#[test]
fn a_breach_won_before_triumphs_counts_once_as_the_character_is_read() {
    let mut character = Character::starting();
    character.story.breaches.insert("drowned-vale/hard".to_owned());
    let read = Character::from_json(&character.to_json()).expect("read");
    assert_eq!(read.progress(triumph("forged-in-the-deep")), 1);
    assert_eq!(read.progress(triumph("the-vale-at-rest")), 0, "Normal was never won");
    assert_eq!(read.progress(triumph("again-and-again")), 1);
    assert!(read.keeps_emblem("forged_in_the_vale"), "Hard's emblem, to one who won it before emblems were its");
    assert!(!read.keeps_emblem("stewardfall"));
    let again = Character::from_json(&read.to_json()).expect("read again");
    assert_eq!(again.progress(triumph("again-and-again")), 1, "once, however often it is read");
}

#[test]
fn a_lore_triumph_counts_the_chapters_found_of_its_book() {
    let mut character = Character::starting();
    character.keep_lore("drowned-vale/one");
    character.keep_lore("drowned-vale/two");
    character.keep_lore("saltmere/one");
    assert_eq!(character.progress(triumph("every-page")), 2);
}

#[test]
fn records_carried_forward_from_another_room_are_never_lost() {
    let mut room = Character::starting();
    room.count(&Moment::new("gathered", &[("resource", "brineglass")]));
    room.count(&Moment::new("gathered", &[("resource", "brineglass")]));
    room.count(&Moment::new("seal", &[("seal", "litany"), ("tier", "elite")]));
    room.titles.push("fathomless".to_owned());
    room.collected.insert("material:aurem".to_owned());
    let mut kept = Character::starting();
    kept.count(&Moment::new("gathered", &[("resource", "brineglass")]));
    kept.count(&Moment::new("seal", &[("seal", "holdfast"), ("tier", "elite")]));
    kept.carry_forward(&room);
    assert_eq!(kept.progress(triumph("brineglass")), 2, "the higher count");
    assert_eq!(kept.progress(triumph("every-rite")), 2, "both rooms' seals");
    assert_eq!(kept.titles, ["fathomless"]);
    assert!(kept.collected.contains("material:aurem"));
}

#[test]
fn the_compendium_keeps_each_piece_and_material_held_and_forgets_none() {
    let mut character = Character::starting();
    let mut magic = Item::new(1, Kind::Bow, Rarity::Magic, 5, Slot::Ranged);
    magic.source = crate::source::Source::Elite;
    let normal = Item::new(2, Kind::Head, Rarity::Normal, 5, Slot::Head);
    let mut named = Item::new(3, Kind::Cloak, Rarity::Legendary, 20, Slot::Cloak);
    named.named = Some("a-cape".to_owned());
    for item in [magic, normal, named] {
        character.items.insert(item.id, (item, crate::character::At::Carried));
    }
    character.materials.weapon_essence = 3;
    character.materials.ship.timber = 1;
    character.materials.resources = vec![0, 4];
    character.earn_due();
    for key in [
        "item:elite:bow",
        "named:a-cape",
        "material:weapon_essence",
        "material:ship:timber",
        "material:resource:cairn_iron",
    ] {
        assert!(character.collected.contains(key), "{key}");
    }
    assert!(!character.collected.iter().any(|key| key.ends_with(":head")), "a Normal piece is none");
    assert!(!character.collected.contains("material:resource:brineglass"), "none held");
    character.items.clear();
    character.materials.weapon_essence = 0;
    character.earn_due();
    assert!(character.collected.contains("item:elite:bow") && character.collected.contains("material:weapon_essence"));
}

#[test]
fn both_tiers_won_before_triumphs_count_each_steward_once_toward_again_and_again() {
    let mut character = Character::starting();
    character.story.breaches.extend(["drowned-vale/normal".to_owned(), "drowned-vale/hard".to_owned()]);
    let read = Character::from_json(&character.to_json()).expect("read");
    assert_eq!(read.progress(triumph("again-and-again")), 2, "Normal's Steward and Hard's");
    let again = Character::from_json(&read.to_json()).expect("read again");
    assert_eq!(again.progress(triumph("again-and-again")), 2, "however often it is read");
}

#[test]
fn a_houses_quest_finished_before_triumphs_counts_as_the_character_is_read() {
    let mut character = Character::starting();
    let road = crate::quests::Road { done: true, ..crate::quests::Road::default() };
    character.quests.roads.insert("lamplighters-quest".to_owned(), road);
    let read = Character::from_json(&character.to_json()).expect("read");
    assert_eq!(read.progress(triumph("a-houses-road")), 1);
    let walking = crate::quests::Road::default();
    let mut unfinished = Character::starting();
    unfinished.quests.roads.insert("veiled-quest".to_owned(), walking);
    let read = Character::from_json(&unfinished.to_json()).expect("read");
    assert_eq!(read.progress(triumph("a-houses-road")), 0, "a quest still walked is not finished");
}

#[test]
fn a_title_completed_by_its_last_chapter_found_is_kept_as_the_chapter_is() {
    let mut character = Character::starting();
    let valebreaker = titles().iter().find(|title| title.id == "valebreaker").expect("in the file");
    for each in valebreaker.triumphs.iter().filter(|triumph| triumph.moment != "lore") {
        complete(&mut character, each);
    }
    for nth in 0..triumph("every-page").target {
        assert!(character.titles.is_empty(), "chapter {nth} still to find");
        character.keep_lore(&format!("drowned-vale/chapter-{nth}"));
    }
    assert_eq!(character.titles, ["valebreaker"], "kept as its tenth chapter is found");
}

#[test]
fn the_compendium_keeps_each_module_by_its_kind_and_rarity_and_no_rolled_cloak() {
    let mut character = Character::starting();
    let guns = Item::new(1, Kind::Guns, Rarity::Rare, 5, Slot::Guns);
    let rigging = Item::new(2, Kind::Rigging, Rarity::Normal, 1, Slot::Rigging);
    let cloak = Item::new(3, Kind::Cloak, Rarity::Legendary, 20, Slot::Cloak);
    for item in [guns, rigging, cloak] {
        character.items.insert(item.id, (item, crate::character::At::Carried));
    }
    character.earn_due();
    assert!(character.collected.contains("module:guns:rare"), "{:?}", character.collected);
    assert!(character.collected.contains("module:rigging:normal"), "a Normal module too");
    assert!(!character.collected.iter().any(|key| key.ends_with(":cloak")), "a cloak rolls nowhere: named only");
}

#[test]
fn the_record_names_every_kind_source_and_rarity_as_serde_writes_it() {
    let keys = crate::triumphs::keys();
    let written = |value: serde_json::Value| value.as_str().map(str::to_owned).expect("a name");
    for kind in Kind::ALL {
        assert_eq!(keys.kinds[kind as usize], written(serde_json::json!(kind)), "{kind:?}");
    }
    for source in crate::source::Source::ALL {
        assert_eq!(keys.sources[source as usize], written(serde_json::json!(source)), "{source:?}");
    }
    for rarity in Rarity::ALL {
        assert_eq!(keys.rarities[rarity as usize], written(serde_json::json!(rarity)), "{rarity:?}");
    }
}
