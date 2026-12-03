//! A life skill climbs from level 0 to 100 on ten times its level's square in XP; a gather draws its material from its
//! place's table, the rarer likelier the higher the skill, gives more the higher the skill and for a clean act, pays
//! XP by what was worked and the material's tier, stops at a full stock but still pays its XP, and now and then finds
//! Aurem, a Vestige or a piece of gear. The tables' file is refused whole when anything in it is spoiled.

use crate::catalogue::catalogue;
use crate::character::{Character, STOCK_MOST, Stuff};
use crate::dice::Dice;
use crate::errand::Material;
use crate::ship::materials::ShipMaterial;
use crate::skills::{
    AUREM, AUREM_CHANCE, ITEM_CHANCE, LEVEL_MOST, Skill, Table, Tables, VESTIGE_CHANCE, Worked, XP_MOST, chance_at,
    gather_xp, id_of, level, rank, table, tables, to_next, xp_for, yielded,
};
use crate::source::Source;

const DICE: Dice = Dice { seed: 23, tick: 0, player: 1 };
const SALTMERE: &str = "continent-1";

fn saltmere() -> &'static Table {
    table(SALTMERE).expect("Saltmere's table")
}

/// A fresh character at `level` in `skill`.
fn skilled(skill: Skill, level: u8) -> Character {
    let mut character = Character::starting();
    character.skills[skill as usize] = xp_for(level);
    character
}

/// What `count` gathers gave, each on dice of its own and each at `level`, at Saltmere: the gathers, and the pieces of
/// gear found as themselves, each set aside to be laid.
fn gathers(skill: Skill, level: u8, clean: bool, count: u64) -> (Vec<crate::skills::Gathered>, usize) {
    let mut character = skilled(skill, level);
    let mut laid = 0;
    let gathered = (0..count)
        .map(|tick| {
            character.skills[skill as usize] = xp_for(level);
            let dice = Dice { tick, ..DICE };
            let (gathered, items) =
                character.laying(|held| held.gather_by_skill(skill, saltmere(), clean, (5, Source::World), &dice));
            laid += items.len();
            gathered.expect("Saltmere gives every skill something")
        })
        .collect();
    (gathered, laid)
}

/// The share of `gathers` that `found` holds for.
fn share(gathers: &[crate::skills::Gathered], found: impl Fn(&crate::skills::Gathered) -> bool) -> f64 {
    gathers.iter().filter(|gathered| found(gathered)).count() as f64 / gathers.len() as f64
}

#[test]
fn each_skill_has_its_place_its_tool_and_what_it_works() {
    let said: Vec<_> =
        Skill::ALL.iter().map(|skill| (*skill as usize, skill.name(), skill.tool(), skill.works())).collect();
    assert_eq!(
        said,
        [
            (0, "Forestry", "woodaxe", Worked::Tree),
            (1, "Quarrying", "pickaxe", Worked::Ore),
            (2, "Gathering", "sickle", Worked::Flora),
            (3, "Fishing", "rod", Worked::Water),
        ]
    );
    assert!(!Skill::ALL.iter().any(|skill| skill.materials().contains(&"heartwood")), "the ship's Heartwood is none's");
}

#[test]
fn a_level_takes_ten_times_its_square_in_xp_up_to_level_100_at_100_000() {
    assert_eq!([xp_for(0), xp_for(1), xp_for(2), xp_for(99), xp_for(100)], [0, 10, 40, 98_010, 100_000]);
    let levels = [0, 9, 10, 39, 40, 98_009, 98_010, 99_990, 99_999, 100_000, 100_001, u32::MAX].map(level);
    assert_eq!(levels, [0, 0, 1, 1, 2, 98, 99, 99, 99, 100, 100, 100]);
    for at in 1..=LEVEL_MOST {
        assert_eq!((level(xp_for(at)), level(xp_for(at) - 1)), (at, at - 1), "level {at} begins at its own XP");
    }
    assert_eq!([to_next(0), to_next(10), to_next(39), to_next(99_990), to_next(100_000)], [10, 30, 1, 10, 0]);
    assert_eq!(to_next(u32::MAX), 0, "past the highest, nothing to earn");
}

#[test]
fn a_rank_is_said_from_its_first_level() {
    let words = [0, 24, 25, 49, 50, 74, 75, 99, 100].map(rank);
    let said = ["Novice", "Novice", "Apprentice", "Apprentice", "Journeyman", "Journeyman", "Expert", "Expert"];
    assert_eq!(words[..8], said);
    assert_eq!(words[8], "Master");
}

#[test]
fn the_tables_file_reads_whole_each_island_and_the_beacon_shore_written_by_the_rule() {
    let islands = catalogue().resources.iter().map(|found| found.continent.as_str());
    for place in islands.chain(["beacon-shore"]) {
        let read = tables().of(place).unwrap_or_else(|| panic!("{place} has a table"));
        for skill in Skill::ALL {
            for drawn in read.of(skill) {
                assert!(skill.materials().contains(&id_of(drawn.material)), "{place}: {skill:?} gives its own");
                assert_eq!(drawn.weight, [60, 30, 10][usize::from(drawn.tier)], "{place}: {}", id_of(drawn.material));
            }
            let written: Vec<_> = read.of(skill).iter().map(|drawn| id_of(drawn.material)).collect();
            assert_eq!(written.len(), skill.materials().len(), "{place}: every {skill:?} material: {written:?}");
        }
    }
    let shore = table("beacon-shore").expect("the Beacon Shore's table");
    assert_eq!(
        (shore.island(), Skill::ALL.map(|skill| shore.of(skill))),
        (SALTMERE, Skill::ALL.map(|skill| saltmere().of(skill)))
    );
}

#[test]
fn a_materials_tier_is_the_ships_the_islands_own_or_another_islands_whatever_its_weight() {
    let tier = |place: &str, skill: Skill, id: &str| {
        let read = table(place).expect("a table");
        read.of(skill).iter().find(|drawn| id_of(drawn.material) == id).map(|drawn| drawn.tier)
    };
    assert_eq!(tier(SALTMERE, Skill::Forestry, "timber"), Some(0));
    assert_eq!(tier(SALTMERE, Skill::Quarrying, "brineglass"), Some(1), "Saltmere's own");
    assert_eq!(tier(SALTMERE, Skill::Quarrying, "rimecrystal"), Some(2));
    assert_eq!(tier("continent-8", Skill::Fishing, "bog_pearl"), Some(1), "Fenhallow's own");
    assert_eq!(tier(SALTMERE, Skill::Fishing, "bog_pearl"), Some(2));
    let light = spoiled(|file| file["islands"][SALTMERE]["quarrying"]["brineglass"] = 5.into()).expect("reads");
    let brineglass = light.of(SALTMERE).expect("Saltmere").of(Skill::Quarrying).iter().find(|drawn| drawn.weight == 5);
    assert_eq!(brineglass.map(|drawn| drawn.tier), Some(1), "its tier is its island's, not its weight's");
}

#[test]
fn the_level_raises_a_rarer_materials_weight_by_its_tier_times_the_levels_share() {
    let weighed = |level: u8| {
        let weights = saltmere().weights(Skill::Quarrying, level);
        let ids = saltmere().of(Skill::Quarrying).iter().map(|drawn| id_of(drawn.material));
        let mut weighed: Vec<(&str, u32)> = ids.zip(weights).collect();
        weighed.sort_unstable();
        weighed
    };
    let at_none =
        [("brineglass", 3_000), ("cairn_iron", 1_000), ("iron", 6_000), ("rimecrystal", 1_000), ("sunstone", 1_000)];
    assert_eq!(weighed(0), at_none, "as written, in hundredths");
    let at_most =
        [("brineglass", 6_000), ("cairn_iron", 3_000), ("iron", 6_000), ("rimecrystal", 3_000), ("sunstone", 3_000)];
    assert_eq!(weighed(100), at_most, "the island's own doubled, another island's tripled");
    let iron = |level: u8| {
        let (gathered, _) = gathers(Skill::Quarrying, level, false, 4_000);
        share(&gathered, |found| found.material == Material::Ship(ShipMaterial::Iron))
    };
    assert!((iron(0) - 60.0 / 120.0).abs() < 0.03, "{}", iron(0));
    assert!((iron(100) - 60.0 / 210.0).abs() < 0.03, "{}", iron(100));
}

#[test]
fn a_gather_gives_its_worked_things_yield_doubled_at_level_100() {
    for skill in Skill::ALL {
        let [least, most] = skill.works().yields();
        for (level, times) in [(0, 1), (LEVEL_MOST, 2)] {
            let (gathered, _) = gathers(skill, level, false, 600);
            let amounts: Vec<u16> = gathered.iter().map(|found| found.amount).collect();
            for amount in least * times..=most * times {
                let seen = amounts.contains(&amount) == (amount % times == 0);
                assert!(seen, "{skill:?} at {level} gives {amount} only as a doubled draw");
            }
            assert!(amounts.iter().all(|amount| (least * times..=most * times).contains(amount)), "{skill:?}");
        }
    }
}

#[test]
fn a_yields_fraction_is_the_chance_of_one_more_and_a_clean_act_gives_a_quarter_more() {
    assert_eq!(yielded(2, 0, false), (2, 0.0));
    assert_eq!(yielded(2, 0, true), (2, 0.5), "two and a half");
    assert_eq!(yielded(3, 50, false), (4, 0.5), "four and a half");
    assert_eq!(yielded(4, 100, true), (10, 0.0), "doubled and a quarter more");
    assert_eq!(yielded(1, 30, true), (1, 0.625), "one and five eighths");
    // A clean catch at level 0: one or two, each as likely, gives 1.25 or 2.5, so 1.875 on average.
    let (gathered, _) = gathers(Skill::Fishing, 0, true, 4_000);
    let mean = gathered.iter().map(|found| f64::from(found.amount)).sum::<f64>() / gathered.len() as f64;
    assert!((mean - 1.875).abs() < 0.05, "{mean}");
    assert!(gathered.iter().all(|found| (1..=3).contains(&found.amount)));
}

#[test]
fn a_gather_pays_xp_by_what_was_worked_and_the_materials_tier_half_again_when_clean() {
    assert_eq!(gather_xp(Worked::Tree, 0, false), 30);
    assert_eq!(gather_xp(Worked::Ore, 1, false), 50);
    assert_eq!(gather_xp(Worked::Flora, 2, false), 55);
    assert_eq!(gather_xp(Worked::Water, 2, true), 112, "75 and half again, rounded down");
    for clean in [false, true] {
        let mut character = Character::starting();
        let gathered = character.gather_by_skill(Skill::Forestry, saltmere(), clean, (5, Source::World), &DICE);
        let gathered = gathered.expect("Saltmere has trees");
        let tier = saltmere().of(Skill::Forestry).iter().find(|drawn| drawn.material == gathered.material);
        assert_eq!(gathered.xp, gather_xp(Worked::Tree, tier.expect("drawn from it").tier, clean));
        assert_eq!(character.skills, [gathered.xp, 0, 0, 0], "Forestry's alone");
    }
    let mut master = skilled(Skill::Fishing, LEVEL_MOST);
    let caught = master.gather_by_skill(Skill::Fishing, saltmere(), true, (5, Source::World), &DICE);
    assert_eq!((caught.map(|found| found.levels), master.skills[3]), (Some([100, 100]), XP_MOST), "kept at its most");
}

#[test]
fn a_gather_raises_the_skills_level_as_its_xp_crosses_one() {
    let mut character = Character::starting();
    character.skills[0] = 9;
    let gathered = character.gather_by_skill(Skill::Forestry, saltmere(), false, (5, Source::World), &DICE);
    let gathered = gathered.expect("Saltmere has trees");
    assert_eq!(gathered.levels, [0, level(9 + gathered.xp)]);
    assert!(gathered.levels[1] >= 1, "39 XP or more is level 1 or past it");
    assert_eq!(character.skill_level(Skill::Forestry), gathered.levels[1]);
}

#[test]
fn a_full_stock_is_not_paid_the_rest_is_and_the_xp_is_earned_all_the_same() {
    let forestry = |held: u16| {
        let mut character = Character::starting();
        character.materials.ship.timber = held;
        for id in ["heartwood_resin", "windthistle"] {
            let resource = catalogue().resource_index(id).expect("a resource");
            character.materials.add(Stuff::Resource(resource), held);
        }
        let gathered = character.gather_by_skill(Skill::Forestry, saltmere(), false, (5, Source::World), &DICE);
        let gathered = gathered.expect("Saltmere has trees");
        let stock = match gathered.material {
            Material::Ship(ship) => character.materials.ship.of(ship),
            Material::Island(resource) => character.materials.resource(resource),
        };
        (gathered, stock, character.skills[0])
    };
    let (full, stock, xp) = forestry(STOCK_MOST);
    assert_eq!((full.taken, stock), (0, STOCK_MOST), "a full stock takes none");
    assert!(full.amount >= 2 && xp == full.xp && xp > 0, "the XP is earned");
    let (short, stock, _) = forestry(STOCK_MOST - 1);
    assert_eq!((short.taken, stock), (1, STOCK_MOST), "the rest, to its most");
    let (_, stock, _) = forestry(0);
    assert!(stock >= 2, "an empty stock takes the whole yield");
}

#[test]
fn a_ship_material_is_paid_into_the_ships_stock_and_a_resource_into_its_own() {
    let (gathered, _) = gathers(Skill::Gathering, 0, false, 200);
    let canvas = gathered.iter().find(|found| found.material == Material::Ship(ShipMaterial::Canvas));
    let mistbloom = gathered.iter().find(|found| matches!(found.material, Material::Island(_)));
    assert!(canvas.is_some() && mistbloom.is_some(), "both are drawn");
    let mut character = Character::starting();
    let canvas = (0..50).find_map(|tick| {
        let dice = Dice { tick, ..DICE };
        let found = character.gather_by_skill(Skill::Gathering, saltmere(), false, (5, Source::World), &dice)?;
        (found.material == Material::Ship(ShipMaterial::Canvas)).then_some(found.taken)
    });
    assert_eq!(Some(character.materials.ship.canvas), canvas, "the first canvas drawn, kept as the ship's");
}

#[test]
fn a_gather_finds_aurem_a_vestige_or_gear_more_often_the_higher_the_skill() {
    assert_eq!([chance_at(AUREM_CHANCE, 0), chance_at(AUREM_CHANCE, 100)], [0.12, 0.2]);
    assert_eq!([chance_at(VESTIGE_CHANCE, 0), chance_at(VESTIGE_CHANCE, 100)], [0.02, 0.05]);
    assert_eq!([chance_at(ITEM_CHANCE, 0), chance_at(ITEM_CHANCE, 100)], [0.005, 0.02]);
    for (level, times) in [(0_u8, 1), (LEVEL_MOST, 2)] {
        let count = 20_000;
        let (gathered, laid) = gathers(Skill::Quarrying, level, false, count);
        let aurem = share(&gathered, |found| found.aurem > 0);
        assert!((aurem - chance_at(AUREM_CHANCE, level)).abs() < 0.01, "{level}: Aurem {aurem}");
        let [least, most] = AUREM;
        let paid = gathered.iter().filter(|found| found.aurem > 0).map(|found| found.aurem);
        assert!(paid.clone().all(|aurem| (least * times..=most * times).contains(&aurem)), "{level}");
        assert!(paid.clone().any(|aurem| aurem == least * times) && paid.clone().any(|aurem| aurem == most * times));
        // A common Vestige comes as the item it would open to, laid beside a piece of gear found as itself.
        let found = gathered.iter().map(|found| found.vestiges.len()).sum::<usize>() + laid;
        let finds = found as f64 / count as f64;
        let expected = chance_at(VESTIGE_CHANCE, level) + chance_at(ITEM_CHANCE, level);
        assert!((finds - expected).abs() < expected * 0.2, "{level}: {finds} against {expected}");
    }
}

/// The tables' file in the repository, spoiled by `spoil`, read again.
fn spoiled(spoil: impl FnOnce(&mut serde_json::Value)) -> Result<Tables, String> {
    let mut file: serde_json::Value =
        serde_json::from_str(include_str!("../../../content/lifeskills/tables.json")).expect("the file");
    spoil(&mut file);
    Tables::parse(&file.to_string())
}

#[test]
fn a_spoiled_tables_file_is_refused_saying_what_is_wrong() {
    let refused = |spoil: fn(&mut serde_json::Value), said: &str| {
        let problem = spoiled(spoil).expect_err(said);
        assert!(problem.contains(said), "{problem:?} says {said:?}");
    };
    refused(|file| file["islands"][SALTMERE]["forestry"]["gold"] = 10.into(), "gives gold, no skill's material");
    refused(|file| file["islands"][SALTMERE]["forestry"]["heartwood"] = 10.into(), "gives heartwood, no skill's");
    refused(|file| file["islands"][SALTMERE]["forestry"]["iron"] = 10.into(), "gives iron, Quarrying's material");
    refused(|file| file["regions"]["beacon-shore"]["fishing"]["mistbloom"] = 1.into(), "beacon-shore: Fishing gives");
    refused(|file| file["islands"][SALTMERE]["forestry"]["timber"] = 0.into(), "timber weighs 0");
    refused(|file| file["islands"][SALTMERE]["forestry"]["timber"] = 5_000.into(), "timber weighs 5000");
    refused(|file| file["islands"][SALTMERE]["forestry"]["timber"] = (-5).into(), "invalid value");
    refused(|file| file["islands"][SALTMERE]["fishing"] = serde_json::json!({}), "Fishing gives nothing");
    refused(
        |file| drop(file["islands"].as_object_mut().map(|islands| islands.remove("continent-9"))),
        "continent-9 has no table",
    );
    refused(
        |file| drop(file["islands"][SALTMERE].as_object_mut().map(|place| place.remove("fishing"))),
        "missing field `fishing`",
    );
    refused(|file| file["islands"]["continent-10"] = file["islands"][SALTMERE].clone(), "continent-10 is no island");
    refused(|file| file["islands"][SALTMERE]["island"] = "continent-2".into(), "an island naming another");
    refused(|file| file["regions"]["beacon-shore"]["island"] = "continent-12".into(), "region beacon-shore names no");
    refused(
        |file| drop(file["regions"]["beacon-shore"].as_object_mut().map(|place| place.remove("island"))),
        "names no",
    );
    refused(|file| file["regions"][SALTMERE] = file["regions"]["beacon-shore"].clone(), "an island's own key");
    refused(|file| file["islands"][SALTMERE]["mining"] = serde_json::json!({}), "unknown field `mining`");
    assert!(spoiled(|_| ()).is_ok(), "the file as it is reads");
}

/// The page's test (`client/src/game/skills.test.ts`) reads these numbers, so the page says the levels, ranks and XP
/// to the next the rules do: each XP with its level, its rank and what it still takes.
#[test]
fn the_levels_for_the_pages_test_are_written() {
    let numbers: Vec<serde_json::Value> = [
        0, 9, 10, 39, 40, 6_249, 6_250, 24_999, 25_000, 56_250, 99_989, 99_990, 100_000,
    ]
    .into_iter()
    .map(|xp| serde_json::json!({ "xp": xp, "level": level(xp), "rank": rank(level(xp)), "toNext": to_next(xp) }))
    .collect();
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/skill_levels.json"), serde_json::Value::from(numbers).to_string())
        .expect("written");
    // The card's chances of a gather's finds (`client/src/game/gearCards.test.ts`): each at level 0 and what 100 adds.
    let chances = serde_json::json!({ "aurem": AUREM_CHANCE, "vestige": VESTIGE_CHANCE, "item": ITEM_CHANCE });
    std::fs::write(format!("{folder}/skill_chances.json"), chances.to_string()).expect("written");
}
