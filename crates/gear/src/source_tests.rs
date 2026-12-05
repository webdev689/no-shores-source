use crate::catalogue::catalogue;
use crate::character::{Character, Vestige};
use crate::dice::Dice;
use crate::item::Item;
use crate::kinds::{Kind, Slot};
use crate::rarity::Rarity;
use crate::source::Source;
use crate::vestige::make;
use crate::world::Difficulty;
use serde_json::Value;
use std::collections::BTreeMap;

/// The page's table of each source's armour sets and weapon metals, which the rules hold the catalogue to.
const LOOKS: &str = include_str!("../../../content/gear/looks.json");

fn looks() -> Vec<Value> {
    let parsed: Value = serde_json::from_str(LOOKS).expect("looks.json parses");
    parsed["sources"].as_array().expect("its sources").clone()
}

fn names(value: &Value) -> Vec<String> {
    value.as_array().expect("a list").iter().map(|name| name.as_str().expect("a name").to_owned()).collect()
}

fn dice(seed: u64) -> Dice {
    Dice { seed, tick: 3, player: 1 }
}

#[test]
fn the_looks_table_lists_every_source_in_its_order() {
    let keys: Vec<String> = looks().iter().map(|source| source["key"].as_str().expect("a key").to_owned()).collect();
    // A weapon from the water looks as the world's (`looks.rs` reads a source past the table's last as the world's).
    let wanted: Vec<String> = Source::ALL
        .iter()
        .filter(|source| **source != Source::Fishing)
        .map(|source| serde_json::to_value(source).expect("a key").as_str().unwrap().to_owned())
        .collect();
    assert_eq!(keys, wanted);
}

#[test]
fn every_set_and_metal_belongs_to_one_source() {
    let mut homes: BTreeMap<(bool, String), Vec<String>> = BTreeMap::new();
    for source in looks() {
        let key = source["key"].as_str().expect("a key").to_owned();
        for set in names(&source["armour"]) {
            homes.entry((true, set)).or_default().push(key.clone());
        }
        // A faction's weapon is told by its own colour, so its metal is shared with another source's.
        for metal in names(&source["metals"]).into_iter().filter(|_| key != "faction") {
            homes.entry((false, metal)).or_default().push(key.clone());
        }
    }
    let shared: Vec<_> = homes.iter().filter(|(_, owners)| owners.len() > 1).collect();
    assert!(shared.is_empty(), "a look in two sources: {shared:?}");
    // The factions' own sets and metals are the faction source's, as their file draws them.
    let file: Value = serde_json::from_str(include_str!("../../../content/gear/factions.json")).expect("factions");
    for faction in file["factions"].as_array().expect("its factions") {
        let (armour, metal) = (&faction["gear"]["armour"], &faction["gear"]["metal"]);
        let owners = |armour: bool, look: &Value| homes.get(&(armour, look.as_str().expect("a look").to_owned()));
        assert_eq!(owners(true, armour), Some(&vec!["faction".to_owned()]));
        assert!(owners(false, metal).is_some_and(|owners| owners.len() == 1), "{metal} has one other home");
    }
}

#[test]
fn every_named_piece_wears_a_look_of_its_own_source() {
    let table = looks();
    let home = |source: Source, armour: bool| names(&table[source as usize][if armour { "armour" } else { "metals" }]);
    let looked: Value = serde_json::from_str(include_str!("../../../content/gear/items.json")).expect("items");
    let mut checked = 0;
    for named in &catalogue().items {
        let entry = looked["items"].as_array().expect("items").iter().find(|each| each["id"] == named.id.as_str());
        let Some(look) = entry.and_then(|each| each["look"].as_str()) else { continue };
        // A gun's look is its finish, plain or gilded, which no source owns; an Atheric given its own way (a quest's,
        // the Steward's) drops from no place, so its look is its own.
        if matches!(look, "plain" | "gilded") || named.faction.is_some() || named.given.is_some() {
            continue;
        }
        let own = home(named.source(), named.kind.armour());
        assert!(own.iter().any(|each| each == look), "{} wears {look}, not of {:?}", named.id, named.source());
        checked += 1;
    }
    assert!(checked >= 25, "only {checked} named pieces were checked: is each entry's look still under \"look\"?");
}

#[test]
fn an_atheric_vestige_opens_to_its_own_sources_named_piece_where_it_has_one() {
    let from = |source: Source, seed: u64| {
        make(1, Rarity::Atheric, Slot::Torso, 20, source, &dice(seed)).expect("an Atheric torso").named
    };
    for seed in 0..40 {
        assert_eq!(from(Source::Elite, seed).as_deref(), Some("wreckhide"));
    }
}

#[test]
fn an_atheric_vestige_where_its_place_has_none_of_its_slot_opens_to_a_legendary_of_that_place() {
    // The world has no Atheric torso, and no place keeps an Atheric for the legs, Driftwalkers being a quest's.
    for (slot, source) in [(Slot::Torso, Source::World), (Slot::Legs, Source::Abyss), (Slot::Ranged, Source::Elite)] {
        for seed in 0..40 {
            let item = make(1, Rarity::Atheric, slot, 20, source, &dice(seed)).expect("a piece");
            assert_eq!((item.rarity, item.named.is_none(), item.source), (Rarity::Legendary, true, source), "{slot:?}");
        }
    }
}

#[test]
fn every_atheric_comes_from_its_own_home_alone() {
    let homes = [
        ("the_last_bell", Source::Elite),
        ("wreckhide", Source::Elite),
        ("the_drowned_oath", Source::Abyss),
        ("the_ninth_wave", Source::Abyss),
        ("crown_of_the_drowned", Source::Abyss),
        ("tidecallers_grips", Source::Abyss),
        ("brass_chorus", Source::World),
        ("krakens_roar", Source::World),
        ("leviathans_rib", Source::World),
        ("stormcallers_sheet", Source::World),
        ("the_spiders_web", Source::World),
    ];
    for (id, home) in homes {
        let named = catalogue().named(id).expect(id);
        let slot = named.kind.slot();
        for source in Source::ALL {
            let opened = (0..60).filter_map(|seed| make(1, Rarity::Atheric, slot, 20, source, &dice(seed)));
            let found = opened.filter(|item| item.named.as_deref() == Some(id)).count();
            assert_eq!(found > 0, source == home, "{id} from {source:?}");
        }
    }
}

#[test]
fn no_vestige_or_ware_gives_an_atheric_its_quest_or_the_steward_gives() {
    let given: Vec<&str> =
        catalogue().items.iter().filter(|named| named.given.is_some()).map(|named| named.id.as_str()).collect();
    for id in ["lanternfall", "the_reefwall", "saltfang", "deepwatch", "gullwing", "widows_walk", "driftwalkers"] {
        assert!(given.contains(&id), "{id} is a quest's");
    }
    let errata = catalogue().named("errata").expect("Errata");
    assert_eq!(
        (errata.given, errata.source()),
        (Some(crate::catalogue::Given::Steward), Source::Breach),
        "the Steward's"
    );
    for slot in Slot::VESTIGE.into_iter().chain(Slot::SHIP) {
        for source in Source::ALL {
            for seed in 0..30 {
                let item = make(1, Rarity::Atheric, slot, 20, source, &dice(seed)).expect("a piece");
                assert!(!item.named.as_deref().is_some_and(|id| given.contains(&id)), "{slot:?} from {source:?}");
            }
        }
    }
    for week in 0..400 {
        for ware in crate::shape::wares(week) {
            assert!(!ware.named.as_deref().is_some_and(|id| given.contains(&id)), "Shape sold {:?}", ware.named);
        }
    }
}

#[test]
fn a_rolled_item_keeps_the_source_its_vestige_came_from() {
    for source in Source::ALL {
        let item = make(1, Rarity::Rare, Slot::Head, 9, source, &dice(2)).expect("a Rare helm");
        assert_eq!((item.named, item.source), (None, source));
    }
}

#[test]
fn a_kills_drops_and_items_come_from_the_content_it_was_in() {
    let mut character = Character::starting();
    let mut vestiges: Vec<Vestige> = Vec::new();
    for seed in 0..30 {
        vestiges.extend(character.loot_kill(5, 20, Difficulty::Abyss, Source::Elite, &dice(seed)));
    }
    assert!(!vestiges.is_empty());
    assert!(vestiges.iter().all(|vestige| vestige.source == Source::Elite));
    // A Boss leaves an item as itself; a rolled one is the Elite Dungeon's, a named one its own source's.
    let found: Vec<&Item> = character.items.values().map(|(item, _)| item).collect();
    assert!(found.iter().any(|item| item.named.is_none() && item.source == Source::Elite));
}

#[test]
fn first_clears_pay_vestiges_of_their_content() {
    // A Normal roll is kept as its item, the newest one, of the same content.
    let content = |character: &Character, paid: Option<Vestige>| {
        paid.map_or_else(|| character.items.values().last().expect("an item").0.source, |vestige| vestige.source)
    };
    let mut character = Character::starting();
    let day = character.clear_of_the_day(20_778, Difficulty::Elite, 12, &dice(1)).expect("the day's");
    assert_eq!(content(&character, day), Source::Dungeon);
    let weekly = |weekly| Character::starting().clear_of_the_week(2_968, weekly, &dice(1)).expect("the week's").source;
    assert_eq!(weekly(crate::activities::Weekly::Elite), Source::Elite);
    assert_eq!(weekly(crate::activities::Weekly::Abyss), Source::Abyss);
    use crate::playlist::Playlist;
    for (playlist, source) in [(Playlist::Elite, Source::Elite), (Playlist::Abyss, Source::Abyss)] {
        let mut character = Character::starting();
        let daily = character.playlist_of_the_day(20_778, playlist, 22, &dice(1)).expect("the day's");
        assert_eq!(content(&character, daily), source);
        let weekly: Vec<Vestige> =
            (0..3).flat_map(|_| character.playlist_of_the_week(2_968, playlist, 22, &dice(2))).collect();
        assert!(!weekly.is_empty() && weekly.iter().all(|vestige| vestige.source == source));
    }
}

#[test]
fn a_save_from_before_sources_reads_as_the_worlds_and_a_worlds_writes_none() {
    let item = Item::new(4, Kind::Sword, Rarity::Rare, 9, Slot::Melee);
    let written = serde_json::to_value(&item).expect("an item writes");
    assert!(written.get("source").is_none());
    let read: Item = serde_json::from_value(written).expect("reads back");
    assert_eq!(read.source, Source::World);
    let elite = Item { source: Source::Elite, ..item };
    let written = serde_json::to_value(&elite).expect("an item writes");
    assert_eq!(written["source"], "elite");
    assert_eq!(serde_json::from_value::<Item>(written).expect("reads back").source, Source::Elite);
    let vestige = Vestige::new(2, Rarity::Magic, Slot::Legs, 3).from(Source::Sea);
    let read: Vestige = serde_json::from_value(serde_json::to_value(&vestige).expect("writes")).expect("reads");
    assert_eq!(read.source, Source::Sea);
}

#[test]
fn a_source_a_later_build_names_reads_as_the_worlds_and_keeps_the_piece() {
    let item = Item { source: Source::Elite, ..Item::new(4, Kind::Sword, Rarity::Rare, 9, Slot::Melee) };
    let mut written = serde_json::to_value(&item).expect("an item writes");
    written["source"] = "raid".into();
    let read: Item = serde_json::from_value(written).expect("an item of a later source still reads");
    assert_eq!((read.id, read.source), (4, Source::World));
    let mut vestige = serde_json::to_value(Vestige::new(2, Rarity::Magic, Slot::Legs, 3).from(Source::Sea)).expect("");
    vestige["source"] = 9.into();
    assert_eq!(serde_json::from_value::<Vestige>(vestige).expect("reads").source, Source::World);
}

#[test]
fn a_named_piece_kept_before_sources_reads_as_its_entrys_content() {
    let mut character = Character::starting();
    let entry = catalogue().named("harbourwarden").expect("a named sword");
    let mut sword = crate::vestige::named_item(0, entry, Slot::Melee);
    sword.source = Source::World;
    let id = character.take_id();
    character.items.insert(id, (Item { id, ..sword }, crate::character::At::Carried));
    let read = Character::from_json(&character.to_json()).expect("reads");
    assert_eq!(read.items[&id].0.source, Source::Elite, "Harbourwarden, mithril, is the Elite Dungeons'");
}

#[test]
fn an_item_with_no_room_is_laid_as_a_vestige_of_the_content_it_dropped_in() {
    let mut character = Character::starting();
    for slot in Slot::VESTIGE {
        while character.carried_in(slot) < crate::character::CARRIED_MOST {
            let id = character.take_id();
            let kind = slot.kinds().next().expect("a kind");
            character.items.insert(id, (Item::new(id, kind, Rarity::Normal, 1, slot), crate::character::At::Carried));
        }
    }
    for stock in [crate::kinds::Stock::Weapon, crate::kinds::Stock::Armor] {
        while character.vaulted(stock) < crate::character::VAULT_MOST {
            let id = character.take_id();
            let (kind, slot) = if stock == crate::kinds::Stock::Weapon {
                (Kind::Sword, Slot::Melee)
            } else {
                (Kind::Head, Slot::Head)
            };
            character.items.insert(id, (Item::new(id, kind, Rarity::Normal, 1, slot), crate::character::At::Vault));
        }
    }
    let laid: Vec<Vestige> =
        (0..20).flat_map(|seed| character.loot_kill(5, 20, Difficulty::Normal, Source::Abyss, &dice(seed))).collect();
    // A Normal one, never sealed, is posted as itself instead.
    let posted: Vec<&Item> = character.mail.iter().filter_map(|letter| letter.item.as_ref()).collect();
    assert!(laid.len() + posted.len() > 20, "a Boss's item each kill, laid for want of room: {}", laid.len());
    assert!(laid.iter().all(|vestige| vestige.source == Source::Abyss));
    assert!(posted.iter().all(|item| item.source == Source::Abyss && item.rarity == Rarity::Normal));
}

#[test]
fn what_others_see_of_a_worn_piece_carries_its_content() {
    let mut character = Character::starting();
    // The starting kit's own head piece is put away for the Abyss Dungeons' helm.
    for (_, at) in character.items.values_mut().filter(|(_, at)| *at == crate::character::At::Worn(Slot::Head)) {
        *at = crate::character::At::Carried;
    }
    let id = character.take_id();
    let helm = Item { id, source: Source::Abyss, ..Item::new(id, Kind::Head, Rarity::Rare, 20, Slot::Head) };
    character.items.insert(id, (helm, crate::character::At::Worn(Slot::Head)));
    let shown = character.shown();
    let piece = shown.worn.iter().find(|piece| piece.slot == Slot::Head as u8).expect("the helm worn");
    assert_eq!(piece.source, Source::Abyss as u8, "the inspect screen draws it in the Abyss Dungeons' sets");
    assert_eq!(piece.id, id, "and makes its look's choices by its own id, as on the player's figure");
}

#[test]
fn the_weeks_abyss_clear_opens_only_to_the_abyss_atherics_and_salvage_only_to_the_seas() {
    use crate::asks::{Ask, Done, Here};
    let abyss = ["the_drowned_oath", "the_ninth_wave", "crown_of_the_drowned", "tidecallers_grips"];
    let town = Here { social: true, day: 0, pledge: 0, rank: 0, week: 0 };
    let mut opened = Vec::new();
    for seed in 0..300 {
        let mut character = Character::starting();
        let paid = character.clear_of_the_week(2_968, crate::activities::Weekly::Abyss, &dice(seed)).expect("paid");
        if paid.rarity != Rarity::Atheric {
            continue;
        }
        character.vestiges.insert(paid.id, (paid.clone(), false));
        let Ok(Done::Identified(id)) = character.ask(Ask::Identify { vestige: paid.id }, town, &dice(seed + 1)) else {
            panic!("opened at the Mage");
        };
        let item = character.item(id).expect("opened").clone();
        // An Atheric opened is the Abyss's own; a slot the Abyss keeps no Atheric of opens to a Legendary.
        if item.rarity == Rarity::Atheric {
            assert!(abyss.contains(&item.named.as_deref().unwrap_or_default()), "{:?} from the Abyss", item.named);
        }
        assert!(abyss_slot(paid.slot) || item.rarity < Rarity::Atheric, "{:?}", paid.slot);
        opened.push(item);
    }
    let atheric = |item: &&Item| item.rarity == Rarity::Atheric;
    assert!(opened.iter().any(|item| atheric(&item)), "some open to an Atheric");
    assert!(opened.iter().any(|item| !abyss_slot(item.bucket) && !atheric(&item)), "some to a Legendary in its place");
    let sea = ["krakens_roar", "leviathans_rib", "stormcallers_sheet", "the_spiders_web"];
    for seed in 0..400 {
        let salvage = crate::ship::found::salvage(crate::ship::found::Source::Breach, 20, 1.0, &dice(seed));
        if let Some(module) = salvage.module.filter(|module| module.rarity == Rarity::Atheric) {
            assert!(sea.contains(&module.named.as_deref().unwrap_or_default()), "{:?}", module.named);
        }
    }
}

/// Whether the Abyss keeps an Atheric of a slot.
fn abyss_slot(slot: Slot) -> bool {
    catalogue().vestige_pool(Rarity::Atheric, slot).any(|named| named.source() == Source::Abyss)
}
