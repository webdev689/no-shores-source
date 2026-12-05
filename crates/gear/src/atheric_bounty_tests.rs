use crate::atheric_bounty::{At, StepKind, Toward, bounties, is_bounty_item, problems};
use crate::catalogue::catalogue;
use crate::dice::Dice;
use crate::kinds::{Kind, Slot};
use crate::rarity::Rarity;

const FOREST: &str = "underbough";

/// A character of level 30, at the top of the game: four Legendary pieces worn, each grown whole.
pub(super) fn at_the_top() -> crate::Character {
    let mut character = crate::Character::starting();
    character.earn_xp(10_000_000, None);
    let dice = Dice { seed: 9, tick: 3, player: 1 };
    for (id, slot) in (900..).zip([Slot::Head, Slot::Torso, Slot::Arms, Slot::Legs]) {
        let piece = crate::vestige::make(id, Rarity::Legendary, slot, 20, crate::Source::Breach, &dice);
        let mut piece = piece.expect("a piece");
        piece.hard = true;
        (piece.xp, piece.bought) = (piece.xp_most(), u32::MAX);
        character.items.insert(id, (piece, crate::character::At::Worn(slot)));
    }
    assert_eq!(character.level(), 30);
    character
}

#[test]
fn lanternfall_is_the_first_atheric_bounty_and_every_step_of_it_is_underboughs_forests() {
    assert!(problems().is_empty(), "{:?}", problems());
    let lanternfall = &bounties()[0];
    assert_eq!((lanternfall.item.as_str(), lanternfall.level), ("lanternfall", 27));
    assert_eq!(lanternfall.words, "Cold, and heavier than it looks. Something in it still wants to burn.");
    let steps: Vec<(StepKind, u32)> = lanternfall.steps.iter().map(|step| (step.kind, step.count)).collect();
    assert_eq!(steps, [(StepKind::Search, 1), (StepKind::Waves, 5), (StepKind::Fell, 100), (StepKind::Waves, 1)]);
    assert!(lanternfall.steps.iter().all(|step| step.forest.as_deref() == Some(FOREST)));
    assert_eq!((lanternfall.steps[2].weapon, lanternfall.steps[3].past), (Some(Kind::Thunderlock), Some(10)));
}

#[test]
fn lanternfall_comes_from_no_vestige_and_no_shape() {
    assert!(is_bounty_item("lanternfall"));
    for slot in Slot::VESTIGE {
        assert!(catalogue().vestige_pool(Rarity::Atheric, slot).all(|named| named.id != "lanternfall"), "{slot:?}");
    }
    assert!(catalogue().problems().is_empty(), "{:?}", catalogue().problems());
}

/// A cache opened in a forest at a depth: a questline's, or a block's dungeon's.
fn cache(forest: &str, depth: u32, questline: bool) -> At<'_> {
    At::ForestCache { forest, depth, questline }
}

/// The share of 4,000 seeds on which a character finds the cold lantern at `at`.
fn lantern_rate(character: &crate::Character, at: At<'_>) -> f64 {
    let found = (0..4_000).filter(|&seed| {
        let mut character = character.clone();
        let found = character.finds_at(at, 9, &Dice { seed, tick: 0, player: 0 });
        found.iter().any(|found| found.quest == "lanternfall")
    });
    found.count() as f64 / 4_000.0
}

#[test]
fn the_cold_lantern_drops_from_underboughs_questline_caches_and_its_dungeons_caches_past_depth_fourteen() {
    let high = at_the_top();
    assert!((lantern_rate(&high, cache(FOREST, 3, true)) - 0.12).abs() < 0.02, "a questline's cache");
    assert_eq!(lantern_rate(&high, cache(FOREST, 14, false)), 0.0, "a dungeon's cache at depth 14");
    assert!((lantern_rate(&high, cache(FOREST, 15, false)) - 0.03).abs() < 0.01, "a dungeon's cache past it");
    assert_eq!(lantern_rate(&high, cache("tollhaven", 20, true)), 0.0, "no other forest's");
    let mut twenty = crate::Character::starting();
    twenty.earn_xp(10_000_000, None);
    assert_eq!(lantern_rate(&twenty, cache(FOREST, 20, true)), 0.0, "level 20");
}

#[test]
fn the_cold_lantern_found_holds_the_bounty_and_its_forest_steps_give_lanternfall_as_found() {
    let mut character = at_the_top();
    let found = crate::atheric_bounty::Found { quest: "lanternfall".into(), piece: None };
    assert!(character.take_found(&found));
    assert!(!character.toward_bounties(Toward::Searched { forest: "tollhaven" }), "another forest's dead");
    assert!(character.toward_bounties(Toward::Searched { forest: FOREST }));
    for _ in 0..5 {
        character.toward_bounties(Toward::Waves { forest: FOREST, depth: 1 });
    }
    let sword = Toward::ForestDowned { forest: FOREST, weapon: Some(Kind::Sword), aimed: false };
    assert!(!character.toward_bounties(sword));
    for _ in 0..100 {
        character.toward_bounties(Toward::ForestDowned {
            forest: FOREST,
            weapon: Some(Kind::Thunderlock),
            aimed: false,
        });
    }
    assert_eq!(character.atheric_bounties.held.get("lanternfall"), Some(&(3, 0)));
    assert!(!character.toward_bounties(Toward::Waves { forest: FOREST, depth: 10 }), "not deeper than depth 10");
    assert!(character.toward_bounties(Toward::Waves { forest: FOREST, depth: 11 }));
    assert!(character.items.values().any(|(item, _)| item.named.as_deref() == Some("lanternfall")), "kept as found");
    assert!(character.atheric_bounties.finished.contains("lanternfall"));
}

#[test]
fn lanternfalls_level_is_the_least_that_harms_every_foe_of_underboughs_deepest_block() {
    // Underbough stands on Saltmere, whose band its forest's blocks raise by depth.
    let band = crate::world::island_levels("continent-1").expect("Saltmere's band");
    let deepest = crate::band::depth_levels(band, crate::band::DEPTHS).1;
    let least = (1..=crate::power::LEVEL_MOST).find(|&level| crate::power::gap(level, deepest) > 0.0);
    assert_eq!(least, Some(bounties()[0].level), "foes {deepest} at depth 20");
}

#[test]
fn lanternfall_paid_with_its_slot_and_the_vault_full_is_kept_over_the_vaults_limit() {
    let mut character = at_the_top();
    character.atheric_bounties.held.insert("lanternfall".into(), (3, 0));
    let kind = catalogue().named("lanternfall").expect("in the catalogue").kind;
    for at in [crate::At::Carried, crate::At::Vault] {
        let most = if at == crate::At::Vault { crate::character::VAULT_MOST } else { crate::character::CARRIED_MOST };
        for _ in 0..most {
            let id = character.take_id();
            character.items.insert(id, (crate::Item::new(id, kind, Rarity::Normal, 1, kind.slot()), at));
        }
    }
    character.toward_bounties(Toward::Waves { forest: FOREST, depth: 20 });
    assert!(character.atheric_bounties.finished.contains("lanternfall"));
    let kept = character.items.values().find(|(item, _)| item.named.as_deref() == Some("lanternfall"));
    assert_eq!(kept.map(|(_, at)| *at), Some(crate::At::Vault), "the item itself, never a Vestige");
}
