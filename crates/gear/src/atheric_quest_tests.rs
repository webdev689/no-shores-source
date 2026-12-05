use crate::atheric_bounty::{At, Bounties, Found, StepKind, Toward, bounties, problems};
use crate::dice::Dice;
use crate::kinds::Kind;

/// A character of level 30, and one of level 20.
fn high() -> crate::Character {
    crate::dive::dive_tests::at_the_top()
}

fn twenty() -> crate::Character {
    let mut character = crate::Character::starting();
    character.earn_xp(10_000_000, None);
    character
}

fn owns(character: &crate::Character, item: &str) -> bool {
    character.items.values().any(|(each, _)| each.named.as_deref() == Some(item))
}

/// At a keeper's counter.
const AT_COUNTER: crate::asks::Here = crate::asks::Here { social: true, day: 0, pledge: 0, rank: 0, week: 0 };
const ARMORSMITH: u8 = 12;

fn take(character: &mut crate::Character) -> bool {
    character.ask(crate::Ask::TakeQuest { keeper: ARMORSMITH }, AT_COUNTER, &dice(0)).is_ok()
}

fn speak(character: &mut crate::Character) -> bool {
    character.ask(crate::Ask::Speak { keeper: ARMORSMITH }, AT_COUNTER, &dice(0)).is_ok()
}

fn dice(seed: u64) -> Dice {
    Dice { seed, tick: 0, player: 0 }
}

#[test]
fn every_quest_atheric_has_one_quest_and_the_hidden_two_wait_for_their_missions() {
    assert!(problems().is_empty(), "{:?}", problems());
    let ids: Vec<&str> = bounties().iter().map(|bounty| bounty.id.as_str()).collect();
    assert_eq!(
        ids,
        ["lanternfall", "gullwing", "driftwalkers", "the_reefwall", "deepwatch", "widows_walk", "saltfang"]
    );
    for hidden in ["widows_walk", "saltfang"] {
        let bounty = bounties().iter().find(|bounty| bounty.id == hidden).expect("written");
        assert!(bounty.hidden && bounty.steps.is_empty() && bounty.drops.is_empty() && bounty.level == 22);
    }
}

#[test]
fn a_kept_characters_quest_record_reads_unchanged() {
    let old = r#"{"held":{"lanternfall":[2,41]},"finished":["somewhere"]}"#;
    let record: Bounties = serde_json::from_str(old).expect("reads");
    assert_eq!(record.held.get("lanternfall"), Some(&(2, 41)));
    assert!(record.finished.contains("somewhere"));
    assert_eq!(serde_json::to_string(&record).expect("writes"), old, "written back as it was");
    let mut character = high();
    character.atheric_bounties = record;
    let kept = crate::Character::from_json(&character.to_json()).expect("kept");
    assert_eq!(kept.atheric_bounties.held.get("lanternfall"), Some(&(2, 41)), "the held step and count");
}

#[test]
fn a_hidden_missions_one_call_gives_its_atheric_once() {
    let mut character = twenty();
    assert!(character.finish_quest("saltfang"));
    assert!(owns(&character, "saltfang") && character.atheric_bounties.finished.contains("saltfang"));
    assert!(!character.finish_quest("saltfang"), "once a character");
    let copies = character.items.values().filter(|(each, _)| each.named.as_deref() == Some("saltfang")).count();
    assert_eq!(copies, 1);
}

#[test]
fn the_waking_rolls_the_stave_once_a_week_one_time_in_ten_from_level_twenty_five() {
    let rate = (0..4_000).filter(|&seed| !high().finds_at(At::Waking, 9, &dice(seed)).is_empty()).count();
    assert!((rate as f64 / 4_000.0 - 0.1).abs() < 0.02, "{rate}");
    assert!((0..400).all(|seed| twenty().finds_at(At::Waking, 9, &dice(seed)).is_empty()), "level 20");
    let seed = (0..).find(|&seed| !high().finds_at(At::Waking, 9, &dice(seed)).is_empty()).expect("found");
    let missed = (0..).find(|&seed| high().finds_at(At::Waking, 9, &dice(seed)).is_empty()).expect("missed");
    let mut character = high();
    assert!(character.finds_at(At::Waking, 9, &dice(missed)).is_empty());
    assert!(character.finds_at(At::Waking, 9, &dice(seed)).is_empty(), "rolled this week already");
    let found = character.finds_at(At::Waking, 10, &dice(seed));
    assert_eq!(found, [Found { quest: "gullwing".to_owned(), piece: None }], "the next week it rolls again");
    assert!(character.take_found(&found[0]));
    assert_eq!(character.atheric_bounties.held.get("gullwing"), Some(&(0, 0)));
    assert!(!character.take_found(&found[0]), "held already");
}

#[test]
fn a_keepers_quest_is_taken_by_take_at_its_level_never_by_a_word_and_its_pieces_come_once_each_in_any_order() {
    let mut low = twenty();
    assert!(!take(&mut low), "level 20");
    let mut character = high();
    assert!(!speak(&mut character), "a word takes nothing");
    assert!(character.atheric_bounties.held.is_empty());
    let afield = character.ask(
        crate::Ask::TakeQuest { keeper: ARMORSMITH },
        crate::asks::Here { social: false, ..AT_COUNTER },
        &dice(0),
    );
    assert!(afield.is_err() && character.atheric_bounties.held.is_empty(), "at her counter alone");
    assert!(take(&mut character));
    assert_eq!(character.atheric_bounties.held.keys().collect::<Vec<_>>(), ["the_reefwall"]);
    assert!(!take(&mut character), "held");
    assert!(character.find_now(At::Boss { foe: 32, elite: false }, 9, &dice(1)).is_empty(), "Elite alone");
    let waves = |depth| At::Waves { forest: "underbough", depth };
    assert!(character.find_now(waves(10), 9, &dice(1)).is_empty(), "deeper than depth 10 alone");
    assert_eq!(character.find_now(waves(11), 9, &dice(1)).len(), 1);
    assert!(character.find_now(waves(11), 9, &dice(2)).is_empty(), "each once");
    assert_eq!(character.find_now(At::Sank { rank: 5, lattice: false }, 9, &dice(1)).len(), 1);
    assert_eq!(character.atheric_bounties.held.get("the_reefwall"), Some(&(0, 2)));
    assert!(character.find_now(At::Sank { rank: 4, lattice: false }, 9, &dice(1)).is_empty());
    assert_eq!(character.find_now(At::Boss { foe: 32, elite: true }, 9, &dice(1)).len(), 1);
    assert_eq!(character.atheric_bounties.held.get("the_reefwall"), Some(&(1, 0)), "brought next");
    assert!(speak(&mut character), "a word counts the bring");
    assert_eq!(character.atheric_bounties.held.get("the_reefwall"), Some(&(2, 0)));
    for _ in 0..100 {
        character.toward_bounties(Toward::Blocked { weapon: Some(Kind::SwordAndShield) });
    }
    assert!(!character.toward_bounties(Toward::Riposted { weapon: Some(Kind::Sword) }), "a sword and shield alone");
    for _ in 0..25 {
        character.toward_bounties(Toward::Riposted { weapon: Some(Kind::SwordAndShield) });
    }
    assert!(owns(&character, "the_reefwall") && character.atheric_bounties.finished.contains("the_reefwall"));
    assert!(character.atheric_bounties.pieces.is_empty(), "the pieces go with the quest");
    assert!(!take(&mut character), "once a character");
}

#[test]
fn five_different_islands_count_and_one_twice_counts_once() {
    let mut character = high();
    let soles = Found { quest: "driftwalkers".to_owned(), piece: None };
    assert!(character.take_found(&soles));
    assert!(speak(&mut character), "the soles brought");
    assert!(!character.atheric_bounties.held.contains_key("the_reefwall"), "and the Reefwall not taken by the word");
    assert_eq!(bounties()[2].steps[1].kind, StepKind::Scavenge);
    for isle in [1, 2, 2, 3, 4] {
        character.toward_bounties(Toward::Scavenged { isle });
    }
    assert_eq!(character.atheric_bounties.held.get("driftwalkers"), Some(&(1, 4)));
    character.toward_bounties(Toward::Scavenged { isle: 5 });
    assert_eq!(character.atheric_bounties.held.get("driftwalkers"), Some(&(2, 0)));
    assert!(character.atheric_bounties.isles.contains_key("driftwalkers"), "kept until the quest is done");
}

#[test]
fn a_bow_kill_in_underboughs_forest_counts_only_as_an_aimed_shot() {
    let mut character = high();
    character.atheric_bounties.held.insert("gullwing".to_owned(), (1, 0));
    let bow = Some(Kind::Bow);
    assert!(!character.toward_bounties(Toward::ForestDowned { forest: "underbough", weapon: bow, aimed: false }));
    assert!(!character.toward_bounties(Toward::ForestDowned { forest: "tollhaven", weapon: bow, aimed: true }));
    assert!(
        !character.toward_bounties(Toward::Downed { node: "saltgrass-downs", weapon: bow, aimed: true }),
        "nor the Downs"
    );
    assert!(!character.toward_bounties(Toward::Felled { island: "", weapon: bow }), "not in passages");
    assert!(character.toward_bounties(Toward::ForestDowned { forest: "underbough", weapon: bow, aimed: true }));
}
