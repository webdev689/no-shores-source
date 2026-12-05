//! The lore: the file, a chapter's number and key, the chapters found as the story ends and as a quest's task is done,
//! and keeping them.

use crate::character::Character;
use crate::lore::{CategoryDef, Found, LoreDef, key_of, lore};

/// A category of the lore by its id.
fn gear_category(id: &str) -> CategoryDef {
    CategoryDef { id: id.to_owned() }
}
use crate::quests::QuestPlace;

/// Lore of two books, as a file might hold it: a chapter of the story's, one of a task's, one at a place.
fn sample() -> LoreDef {
    serde_json::from_str(
        r#"{
            "categories": [{ "id": "storm", "name": "Of the Storm" }],
            "books": [
                { "id": "first", "category": "storm", "name": "The First", "chapters": [
                    { "id": "wake", "title": "Waking", "found": { "kind": "story" } },
                    { "id": "beacon", "title": "The Beacon", "found": { "kind": "quest", "quest": "stormcallers-quest", "task": "search-the-dead" } }
                ] },
                { "id": "second", "category": "storm", "chapters": [
                    { "id": "barns", "found": { "kind": "place", "node": "saltgrass-downs", "place": "The Tithe Barns", "bearing": 90, "at": 4 } }
                ] }
            ]
        }"#,
    )
    .expect("the sample reads")
}

#[test]
fn the_file_reads_and_holds_nothing_the_rules_cannot_keep() {
    assert_eq!(lore().problems(), Vec::<String>::new());
    assert_eq!(sample().problems(), Vec::<String>::new());
}

#[test]
fn chapters_are_numbered_book_by_book_in_the_files_order_and_keyed_by_book_and_chapter() {
    let sample = sample();
    let keys: Vec<String> = sample.chapters().map(|(key, _)| key).collect();
    assert_eq!(keys, ["first/wake", "first/beacon", "second/barns"]);
    assert_eq!(sample.number_of("second/barns"), Some(2));
    assert_eq!(sample.key_at(1).as_deref(), Some("first/beacon"));
    assert_eq!((sample.number_of("first/none"), sample.key_at(3)), (None, None));
    let place =
        Found::Place { node: "saltgrass-downs".into(), place: "The Tithe Barns".into(), bearing: 90.0, at: 4.0 };
    assert_eq!(sample.chapters().nth(2).map(|(_, found)| found.clone()), Some(place));
}

#[test]
fn a_file_that_names_what_is_not_there_says_so_line_by_line() {
    let mut file = sample();
    file.books[1].category = "none".into();
    file.books[0].chapters[1].found = Found::Quest { quest: "stormcallers-quest".into(), task: "no-such-task".into() };
    let twice = file.books[0].chapters[0].clone();
    file.books[0].chapters.push(twice);
    let again = file.books[1].clone();
    file.books.push(again);
    file.books[2].chapters.clear();
    let category = file.categories[0].clone();
    file.categories.push(category);
    let problems = file.problems();
    assert!(problems.iter().any(|said| said.contains("category's id")), "{problems:?}");
    assert!(problems.iter().any(|said| said.contains("book's id")), "{problems:?}");
    assert!(problems.iter().any(|said| said.contains("second: its category none")), "{problems:?}");
    assert!(problems.iter().any(|said| said.contains("no-such-task, no task")), "{problems:?}");
    assert!(problems.iter().any(|said| said.contains("first: a chapter's id")), "{problems:?}");
    assert!(problems.iter().any(|said| said.contains("has no chapter")), "{problems:?}");
    let mut placed = sample();
    placed.books[1].chapters[0].found =
        Found::Place { node: "saltgrass-downs".into(), place: String::new(), bearing: 0.0, at: 1.0 };
    assert_eq!(placed.problems().len(), 1, "a place with no name");
    let mut empty = sample();
    empty.categories.push(gear_category("bare"));
    assert_eq!(empty.problems(), ["bare has no book"], "a category whose tile would open on nothing");
    let mut slashed = sample();
    slashed.books[0].id = "fir/st".into();
    assert_eq!(slashed.problems().len(), 1, "a / would make two keys one");
}

#[test]
fn the_storys_chapters_are_found_once_it_is_played_and_a_tasks_once_it_is_done_never_a_places() {
    let sample = sample();
    let mut character = Character::starting();
    character.lore.clear();
    character.find_lore_due(&sample);
    assert!(character.lore.is_empty(), "nothing played");
    character.story.prologue = true;
    character.find_lore_due(&sample);
    assert_eq!(character.lore, ["first/wake"]);
    let place = |task: &str, done| QuestPlace {
        task: task.into(),
        counts: Vec::new(),
        done,
        fought: Vec::new(),
        unknown: Default::default(),
    };
    character.quests.places.insert("stormcallers-quest".into(), place("search-the-dead", false));
    character.find_lore_due(&sample);
    assert_eq!(character.lore, ["first/wake"], "on the task, not past it");
    character.quests.places.insert("stormcallers-quest".into(), place("wake-the-art", false));
    character.find_lore_due(&sample);
    assert_eq!(character.lore, ["first/wake", "first/beacon"], "walked past it");
    character.quests.places.insert("stormcallers-quest".into(), place("search-the-dead", true));
    character.lore.truncate(1);
    character.find_lore_due(&sample);
    assert_eq!(character.lore, ["first/wake", "first/beacon"], "its quest done");
    character.find_lore_due(&sample);
    assert_eq!(character.lore.len(), 2, "each once");
    assert!(!character.finds_lore(&key_of("second", "barns")), "a place's is found where it lies");
}

#[test]
fn a_chapter_is_kept_once_and_kept_as_read_even_one_the_file_no_longer_holds() {
    let mut character = Character::starting();
    assert!(character.keep_lore("first/wake"));
    assert!(!character.keep_lore("first/wake"));
    character.lore.push("first/wake".into());
    character.lore.push("gone/chapter".into());
    let read = Character::from_json(&character.to_json()).expect("it reads");
    assert_eq!(read.lore, ["first/wake", "gone/chapter"], "kept once, the unknown one too");
}

#[test]
fn each_houses_book_is_found_along_its_quest_two_chapters_at_its_first_step_and_two_at_its_last() {
    let lore = lore();
    for faction in crate::factions::factions().factions.iter().map(|faction| faction.id) {
        let quest = crate::quests::quests().quests.iter().find(|quest| quest.faction == faction).expect("a quest");
        let book = lore
            .books
            .iter()
            .find(|book| {
                book.chapters.iter().any(|it| matches!(&it.found, Found::Quest { quest: id, .. } if *id == quest.id))
            })
            .unwrap_or_else(|| panic!("{}'s quest gives no book", quest.id));
        let at: Vec<usize> = book
            .chapters
            .iter()
            .map(|chapter| match &chapter.found {
                Found::Quest { quest: id, task } if *id == quest.id => {
                    quest.tasks.iter().position(|it| it.id == *task).expect("a task of its quest")
                }
                other => panic!("{}: a chapter found as {other:?}", book.id),
            })
            .collect();
        let count = |task: usize| at.iter().filter(|it| **it == task).count();
        assert_eq!((count(0), count(quest.tasks.len() - 1)), (2, 2), "{}: two first, two at the end", book.id);
        assert_eq!(at.len(), 12, "{}: every chapter", book.id);
    }
}

#[test]
fn each_hidden_vault_opened_gives_the_next_chapter_of_the_walls_book_in_order_and_none_once_all_are_held() {
    let file = lore();
    let book = file.books.iter().find(|book| book.id == "what-the-walls-kept").expect("the walls' book");
    assert_eq!(book.chapters.len(), 12);
    assert!(book.chapters.iter().all(|chapter| chapter.found == Found::HiddenVault), "every chapter in a hidden vault");
    let mut character = Character::starting();
    for chapter in &book.chapters {
        let key = key_of(&book.id, &chapter.id);
        assert_eq!(character.find_hidden_lore(file), Some(key.clone()), "in reading order");
        assert!(character.finds_lore(&key));
    }
    assert_eq!(character.find_hidden_lore(file), None, "none once all twelve are held");
    let mut missing_one = Character::starting();
    missing_one.keep_lore(&key_of(&book.id, &book.chapters[0].id));
    assert_eq!(missing_one.find_hidden_lore(file), Some(key_of(&book.id, &book.chapters[1].id)), "the first not held");
}
