//! The room's numbers the page keeps its own copies of, written for the page's tests to compare with: so a page test
//! reads what the rules hold from this file, never the rules' source.

use crate::asks::answer_code;
use crate::judging::EventKind;
use crate::public::{fissure, raid, seen};
use gear::Refusal;
use gear::mail::Source;
use gear::skills;
use gear::vendor::Vendor;

#[test]
fn the_rooms_numbers_are_written_for_the_page() {
    let events = [
        EventKind::PublicBegun,
        EventKind::PublicStage,
        EventKind::ShardTaken,
        EventKind::ShardSet,
        EventKind::HeroicMet,
        EventKind::HeroicMissed,
        EventKind::PublicWon,
        EventKind::PublicFailed,
        EventKind::StorePlundered,
        EventKind::ChestOpened,
    ];
    let sources = [
        Source::LeftLying,
        Source::LeftBehind,
        Source::Clear,
        Source::Flotsam,
        Source::Salvage,
        Source::Found,
        Source::Gift,
        Source::Compendium,
    ];
    // The page's test holds every event from PublicBegun to ChestOpened: numbered in a run, none left out between.
    let numbers = events.map(|event| event as u8);
    assert!(numbers.windows(2).all(|pair| pair[1] == pair[0] + 1), "{numbers:?}");
    // Every source, so one added fails the build here until the page has words for it.
    let numbered = |source: Source| match source {
        Source::LeftLying
        | Source::LeftBehind
        | Source::Clear
        | Source::Flotsam
        | Source::Salvage
        | Source::Found
        | Source::Gift
        | Source::Compendium => source as u8,
    };
    let starter =
        [Vendor::Armorsmith, Vendor::Weaponsmith, Vendor::Shipwright].map(|vendor| vendor.starter_kinds().len());
    // Every forged prop that smashes when hit, by its model, as the page leaves them out of a patrol's city.
    let mut smashing: Vec<u32> = dungeon::models::FAMILIES
        .iter()
        .flat_map(|family| family.iter())
        .map(|model| model.id)
        .filter(|&id| dungeon::models::smashed(id))
        .collect();
    smashing.sort_unstable();
    smashing.dedup();
    // Each hull's bow guns' and fire barrels' mouths, which hulls.ts draws them at.
    let hull_ends: serde_json::Map<String, serde_json::Value> = sailing::HullKind::ALL
        .iter()
        .map(|kind| {
            let arms = naval::arms::arms_of(*kind);
            (kind.hull().name.to_owned(), serde_json::json!({ "bow": arms.bow, "stern": arms.stern }))
        })
        .collect();
    // The forest's reaches and stands, and the refusals of its ways.
    let forest = serde_json::json!({
        "wayReachM": crate::WAY_REACH_M, "rideReachM": crate::RIDE_REACH_M,
        "insideWayM": crate::forest_room::INSIDE_WAY_M, "beforeDoorM": crate::forest_dungeon::BEFORE_DOOR_M,
        "fallen": Refusal::Fallen as u8, "noTrek": Refusal::NoTrek as u8, "wavesStanding": Refusal::WavesStanding as u8,
    });
    // The rod's flight, bite and nearest line, and where a cast 7.5 m from (3, -2) along 120 degrees lands; what a
    // weapon brought up is told as, the sea's word for a cast refused, and the answers a cast and the Angler refuse.
    let rod = serde_json::json!({
        "tugS": fishing::tuning::TUG_S, "flyS": fishing::tuning::FLY_S, "lineNearM": fishing::tuning::LINE_NEAR_M,
        "landing": fishing::tuning::landing([3.0, -2.0], 120.0, 7.5),
        "weaponCaught": crate::gather::catches::WEAPON_CAUGHT, "castRefused": crate::sea::angling::CAST_REFUSED,
        "noWater": crate::gather::fishing::NO_WATER, "shipNotAtRest": answer_code(Err(Refusal::ShipNotAtRest)),
        "fishShort": answer_code(Err(Refusal::FishShort)),
    });
    let mut written = serde_json::json!({
        "climaxes": [fissure::WARDEN_NAME, raid::MARROW_NAME],
        "spires": fissure::SPIRES,
        "spireSunk": fissure::SPIRE_SUNK,
        "events": events.map(|event| (format!("{event:?}"), event as u8)),
        "marks": {
            "fissure": seen::FISSURE, "growth": seen::GROWTH, "store": seen::STORE, "shard": seen::SHARD,
            "carried": seen::CARRIED, "titheTaker": seen::TITHE_TAKER, "banner": seen::BANNER,
            "approach": seen::APPROACH,
        },
        "growth": {
            "rising": seen::RISING, "standing": seen::STANDING, "sinking": seen::SINKING, "broken": seen::BROKEN,
        },
        "store": { "whole": seen::WHOLE, "plundered": seen::PLUNDERED },
        "growthRiseTicks": fissure::GROWTH_RISE,
        "growthSinkTicks": fissure::GROWTH_SINK,
        "dropTicks": crate::drops::DROP_TICKS,
        "nodeReach": crate::asks::NODE_REACH,
        "gatherTicks": [crate::gather::FELL.least_ticks, crate::gather::MINE.least_ticks, crate::gather::REAP.least_ticks],
        "gatherStirM": crate::asks::HOLD_STIR_M,
        "chestOffWallM": crate::finds::OFF_WALL_M,
        "chestHalfDeepM": crate::finds::CHEST_HALF_DEEP_M,
        "chestReach": crate::find_holds::CHEST_REACH,
        "searchReach": crate::find_holds::SEARCH_REACH,
        "findHeight": crate::find_holds::FIND_HEIGHT,
        "openTicks": crate::find_holds::OPEN_TICKS,
        "searchTicks": crate::find_holds::SEARCH_TICKS,
        "bodyModel": crate::forest_dead::BODY_MODEL,
        "noteReach": crate::forest_dead::NOTE_REACH_M,
        "markedDeeper": gear::forest_week::MARKED_DEEPER,
        "cacheDeeper": gear::forest_week::CACHE_DEEPER,
        "paces": crate::sea::PACES,
        "mailSources": sources.map(|source| (format!("{source:?}"), numbered(source))),
        "wares": gear::vendor::WARES,
        "starterPieces": starter,
        "passageRefusals": [Refusal::NoDive as u8, Refusal::FoesNear as u8],
        "burstS": naval::boost::BURST_S,
        "rechargeS": naval::boost::RECHARGE_S,
        "runOutS": naval::captain::aim::RUN_OUT_S,
        "runInDeg": naval::captain::aim::RUN_IN_DEG,
        "hullEnds": hull_ends,
        "broke": EventKind::Broke as u8,
        "shotBreaksM": crate::dungeon_ground::breakables::SHOT_REACH_M,
        "smashing": smashing,
        "crackTicks": [combat::anima::LASH_TICKS.0, combat::anima::LASH_TICKS.1],
        "breachBell": ::foes::roster::BELL,
        "breachWatcher": ::foes::roster::IDOL,
    });
    // Set apart, the one macro being at its depth.
    (written["forest"], written["fishing"]) = (forest, rod);
    written["acts"] = serde_json::json!({ "creaked": EventKind::Creaked as u8, "worked": EventKind::Worked as u8 });
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/room-numbers.json"), written.to_string()).expect("written");
}

/// The page's test (`client/src/game/skills.test.ts`) reads these numbers, so the page says the levels, ranks and XP
/// to the next the rules do: each XP with its level, its rank and what it still takes.
#[test]
fn the_life_skills_numbers_are_written_for_the_page() {
    let numbers: Vec<serde_json::Value> = [
        0, 9, 10, 39, 40, 6_249, 6_250, 24_999, 25_000, 56_250, 99_989, 99_990, 100_000,
    ]
    .into_iter()
    .map(|xp| {
        let level = skills::level(xp);
        serde_json::json!({ "xp": xp, "level": level, "rank": skills::rank(level), "toNext": skills::to_next(xp) })
    })
    .collect();
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/skill_levels.json"), serde_json::Value::from(numbers).to_string())
        .expect("written");
    // The card's chances of a gather's finds (`client/src/game/gearCards.test.ts`): each at level 0 and what 100 adds;
    // and Fishing's catch zone either side of the look at level 0 and 100.
    let (aurem, vestige, item) = (skills::AUREM_CHANCE, skills::VESTIGE_CHANCE, skills::ITEM_CHANCE);
    let zone = [fishing::tuning::zone_deg(0), fishing::tuning::zone_deg(100)];
    let chances = serde_json::json!({ "aurem": aurem, "vestige": vestige, "item": item, "catchZone": zone });
    std::fs::write(format!("{folder}/skill_chances.json"), chances.to_string()).expect("written");
}

/// Every mark the page draws of an event has a kind of its own, read from seen.rs's marks' block so a mark added later
/// is held too: two branches that each take the next number merge with no conflict, and the page would draw one mark
/// as the other. The states that follow the block share numbers by design.
#[test]
fn every_mark_is_a_kind_of_its_own() {
    let block = include_str!("seen.rs").split("/// What a mark is of").nth(1).expect("the marks' block");
    let block = block.lines().skip(1).take_while(|line| !line.starts_with("///"));
    let mut taken = std::collections::BTreeMap::new();
    for line in block.filter_map(|line| line.strip_prefix("pub const ")) {
        let (name, number) = line.split_once(": u8 = ").expect("a mark's number");
        if let Some(other) = taken.insert(number.trim_end_matches(';'), name) {
            panic!("{other} and {name} are both mark {number}");
        }
    }
    assert!(taken.len() >= 8, "the marks' block was cut short: {taken:?}");
}
