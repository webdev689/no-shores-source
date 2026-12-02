use super::{heights_bytes, isle_landing, open_island, plan_json, sea_dungeon, sea_island, sea_landed};
use crate::{Opened, with_open};
use isle::{Kind, Plan};

fn seed_of(kind: Kind) -> u64 {
    (0..).find(|&seed| Kind::of(seed) == kind).unwrap_or(0)
}

#[test]
fn the_page_is_given_the_islands_plan_and_the_ground_its_room_stands_on() {
    let seed = seed_of(Kind::Ruin);
    let plan = Plan::new(seed, "tundra").expect("tundra dresses islands");
    let json: serde_json::Value = serde_json::from_str(&plan_json(seed, "tundra")).expect("JSON");
    assert_eq!(json["kind"], "ruin");
    assert_eq!(json["dungeon"], "crypt");
    assert_eq!(json["placements"].as_array().map(Vec::len), Some(plan.placements.len()));
    assert_eq!(json["wrecks"].as_array().map(Vec::len), Some(plan.sites.wrecks.len()));
    assert_eq!(json["nodes"].as_array().map(Vec::len), Some(plan.sites.nodes.len()), "where its nodes stand");
    let at = [512_000.5, 301_000.25];
    let floats: Vec<f64> = heights_bytes(seed, "tundra", at)
        .chunks_exact(8)
        .map(|bytes| f64::from_le_bytes(bytes.try_into().expect("8 bytes")))
        .collect();
    let ground = movement::Heights::from_floats(&floats).expect("a grid");
    assert_eq!(ground, plan.ground_at(at), "the page predicts on the room's own ground");
    assert!(plan_json(seed, "moon").is_empty() && heights_bytes(seed, "moon", at).is_empty());
    for nowhere in [[f64::NAN, 0.0], [0.0, f64::INFINITY]] {
        assert!(heights_bytes(seed, "tundra", nowhere).is_empty(), "no ground for a middle no number names");
    }
    assert!(!heights_bytes(seed, "tundra", at).is_empty(), "and the door answers on");
}

#[test]
fn an_islands_room_opens_on_the_seas_word_with_its_guards() {
    let seed = seed_of(Kind::Quarry);
    let word = format!(r#"{{"seed":"{seed}","climate":"steppe","at":[400000,300000],"guards":1,"levels":[4,8]}}"#);
    assert!(open_island(word.as_bytes()));
    let foes = with_open(|opened| match opened {
        Opened::Land { room, .. } => room.foes_seen().count(),
        _ => 0,
    });
    assert!(foes.unwrap_or(0) >= 6, "an isle's guards stand");
    // As a newcomer finds them: every node standing, none yet gathered.
    let nodes = || {
        let count = with_open(|opened| match opened {
            Opened::Land { room, .. } => room.nodes_for(u32::MAX).filter(|(_, node)| node.resource == 6).count(),
            _ => 0,
        });
        count.unwrap_or(0)
    };
    assert_eq!(nodes(), 0, "with no resource in its word, no node stands");
    let word =
        format!(r#"{{"seed":"{seed}","climate":"steppe","at":[400000,300000],"guards":0,"levels":null,"resource":6}}"#);
    assert!(open_island(word.as_bytes()));
    let plan = Plan::new(seed, "steppe").expect("steppe dresses islands");
    assert_eq!(nodes(), plan.sites.nodes.len(), "its water's resource stands in each of its nodes");
    assert!(!open_island(br#"{"seed":"x","climate":"steppe","at":[0,0],"guards":0,"levels":null}"#));
    assert!(!open_island(br#"{"seed":"5","climate":"moon","at":[0,0],"guards":0,"levels":null}"#));
}

#[test]
fn with_no_sea_open_there_is_no_word_on_an_island() {
    assert!(open_island(br#"{"seed":"5","climate":"desert","at":[0,0],"guards":0,"levels":null}"#));
    assert!(sea_island(1).is_empty());
    let word = br#"{"named":[],"island":1,"seed":"5","seconds":1800000000}"#;
    assert!(crate::parked_door::sea_ashore(word).is_empty(), "a word that reads, answered by no sea");
}

/// The plans of a cove and a quarry, pinned: server/isle.test.ts pins the same of the page's WebAssembly, so every
/// module, block and post stands where the room has it on every machine, not only the ground.
const PLANS_PINNED: [(u64, &str); 2] = [(41, "desert"), (QUARRY_SEED, "rainforest")];
const QUARRY_SEED: u64 = 2;

#[test]
fn the_plans_bits_are_the_ones_the_page_pins() {
    assert_eq!(QUARRY_SEED, seed_of(Kind::Quarry), "the first quarry's seed");
    let text: String = PLANS_PINNED.iter().map(|&(seed, climate)| plan_json(seed, climate)).collect();
    let hash = text
        .bytes()
        .fold(0xcbf2_9ce4_8422_2325_u64, |hash, byte| (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3));
    assert_eq!(format!("{hash:016x}"), crate::door_tests::pinned("isle.plans"));
}

#[test]
fn an_islands_room_checks_landings_and_only_a_sea_answers_one() {
    assert!(open_island(br#"{"seed":"5","climate":"desert","at":[0,0],"guards":0,"levels":null}"#));
    assert!(isle_landing(None), "an island's room checks landings");
    assert!(isle_landing(Some(("anchored", 1))));
    assert_eq!(sea_landed(1, 5, "anchored"), 0, "an island's room is no sea");
}

#[test]
fn the_sea_gives_its_word_on_an_island_by_its_dungeons_room_alone() {
    let layout = r#"{ "continents": [{ "id": "continent-4", "climate": "desert", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    assert!(crate::open_sea(layout.as_bytes(), 7));
    let player = crate::room_join();
    assert_eq!(crate::input(player, &protocol::course_bytes(&[[50_000.0, 50_000.0]], 10)), crate::TAKEN);
    let standing = || {
        with_open(|opened| match opened {
            Opened::Sea(sea) => sea.islands().standing().next().map(|island| (island.id, island.seed)),
            _ => None,
        })
        .flatten()
    };
    while standing().is_none() {
        crate::room_tick();
    }
    let (id, seed) = standing().unwrap_or_default();
    let word: serde_json::Value =
        serde_json::from_str(&sea_dungeon(&room::sea::islands::dungeon_room(seed, "continent-4").unwrap_or_default()))
            .expect("the island's word");
    assert_eq!((word["id"].as_u64(), word["seed"].as_str()), (Some(u64::from(id)), Some(seed.to_string().as_str())));
    assert!(
        sea_dungeon(&room::sea::islands::dungeon_room(seed, "continent-3").unwrap_or_default()).is_empty(),
        "another water's"
    );
    assert!(
        sea_dungeon(&room::sea::islands::dungeon_room(seed ^ (1 << 40), "continent-4").unwrap_or_default()).is_empty(),
        "another seed"
    );
}

#[test]
fn the_sea_gives_its_word_on_a_derelict_by_its_holds_room_alone_and_boards_a_ship_lying_by_it() {
    let layout = r#"{ "continents": [{ "id": "continent-4", "climate": "desert", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    assert!(crate::open_sea(layout.as_bytes(), 7));
    // Ships far apart in open sea, each rolled for: a derelict comes the sooner.
    for step in 0..8_u32 {
        let at = [30_000.0 + f64::from(step) * 30_000.0, 40_000.0];
        assert_eq!(crate::input(crate::room_join(), &protocol::course_bytes(&[at], 10)), crate::TAKEN);
    }
    let standing = || {
        with_open(|opened| match opened {
            Opened::Sea(sea) => {
                sea.derelicts().standing().next().map(|derelict| (derelict.id, derelict.seed, derelict.at))
            }
            _ => None,
        })
        .flatten()
    };
    while standing().is_none() {
        crate::room_tick();
    }
    let (id, seed, at) = standing().unwrap_or_default();
    let room = room::sea::derelicts::derelict_room(seed, "continent-4");
    let word: serde_json::Value = serde_json::from_str(&sea_dungeon(&room)).expect("the derelict's word");
    assert_eq!((word["id"].as_u64(), word["seed"].as_str()), (Some(u64::from(id)), Some(seed.to_string().as_str())));
    assert!(sea_dungeon(&room::sea::derelicts::derelict_room(seed, "continent-3")).is_empty(), "another water's");
    assert!(sea_dungeon(&room::sea::derelicts::derelict_room(seed ^ 1, "continent-4")).is_empty(), "another seed");
    // An account's ship put to sea at rest alongside it, the sea boards it there: its hold opens for that account
    // alone.
    let player = crate::room_join();
    with_open(|opened| if let Opened::Sea(sea) = opened { sea.own(player, "alongside") } else { false });
    let alongside = [at[0].round() + 20.0, at[1].round()];
    assert_eq!(crate::input(player, &protocol::course_bytes(&[alongside], 10)), crate::TAKEN);
    crate::room_tick();
    assert!(sea_landed(id, seed, "alongside") > 0, "boarded");
    assert_eq!(sea_landed(id, seed, "elsewhere"), 0, "no other account");
    // Its player is told of it in the sea's snapshot, found: its number, seed, place and water as the sea has them.
    crate::snapshot_door::prepare();
    let bytes = crate::snapshot_door::snapshot_for(player);
    let message = protocol::wire::overlook::wire::root_as_from_room(&bytes).expect("it reads");
    let told = message.snapshot().and_then(|snapshot| snapshot.derelicts()).expect("its derelicts");
    let seen = told.iter().find(|each| each.id() == id).expect("the derelict alongside");
    assert_eq!((seen.seed(), [seen.x(), seen.y()], seen.continent(), seen.found()), (seed, at, 0, true));
    // A ship far off, out of its sight, is told of none.
    let far = crate::room_join();
    assert_eq!(crate::input(far, &protocol::course_bytes(&[[at[0], at[1] + 40_000.0]], 10)), crate::TAKEN);
    crate::room_tick();
    crate::snapshot_door::prepare();
    let bytes = crate::snapshot_door::snapshot_for(far);
    let message = protocol::wire::overlook::wire::root_as_from_room(&bytes).expect("it reads");
    assert!(message.snapshot().and_then(|snapshot| snapshot.derelicts()).is_none(), "40 km off, none told");
}
