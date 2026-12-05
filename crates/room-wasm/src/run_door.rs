//! A dungeon's run for its host, and what is on for a page. A run's room opens from a JSON ask naming its dungeon (a
//! patrol's by its number, an Elite Dungeon by its place, a sea island's by its seed, style and continent, a story
//! mission's by its id, or an Elite Dungeon's Worm's Throat by its place), its tier and the minute it opens
//! (`room::RunOf`, `Room::dungeon_run`); a patrol's dungeon's run also reads its patrol's node file, whose lock it
//! keeps. What is on is `gear::activities`' draws at a minute, as JSON.

use crate::{Opened, hand_over, keep};
use gear::Difficulty;
use gear::activities::{Modifier, Weekly, modifier_of_the_day, of_the_week, week_modifiers};
use gear::clock::{day_of, minutes_to_next_day, minutes_to_next_week, week_of};
use gear::gate::{Place, shut_at};
use gear::playlist::{Playlist, WEEK_CLEARS};
use gear::world::ISLANDS;
use room::{NodeKind, REVIVES, Room, RunOf};
use serde::Deserialize;
use serde_json::{Value, json};

/// Which dungeon a run's ask names, tried in this order.
#[derive(Deserialize)]
#[serde(untagged)]
enum DungeonAsked {
    Patrol { patrol: String, number: usize },
    Place { place: String },
    Seed { seed: u32, style: String, continent: String },
    Mission { mission: String },
    Throat { throat: String },
}

/// A run's ask: its dungeon, its tier (0 Normal, 1 Elite, 2 Abyss) and the Unix minute it opens; for a playlist's run
/// of an Elite Dungeon, the level its foes stand at; for a guild dungeon's run of a sea island's, its guild's key; for
/// a run begun from the region panel, `region` (`regionDungeons.ts`).
#[derive(Deserialize)]
struct RunAsked {
    dungeon: DungeonAsked,
    tier: usize,
    minute: u64,
    #[serde(default)]
    playlist: Option<u8>,
    #[serde(default)]
    guild: Option<String>,
    #[serde(default)]
    region: bool,
}

/// What a patrol's dungeon's run reads of its patrol's node file: whose it is, and whether it is locked.
#[derive(Deserialize)]
struct PatrolFile {
    id: String,
    kind: NodeKind,
    #[serde(default)]
    name: String,
    #[serde(default)]
    locked: bool,
}

/// Opens a run's room from its ask; answers whether the ask read and a rule lays its dungeon at its tier. A patrol's
/// dungeon's run opens only with that patrol's node file's text, `patrol`, and takes no player while the patrol is
/// locked, as its shared dungeon does (`open_dungeon`); a story mission's laid on land, with its land node's file's
/// text there (`open_land_mission`); any other run reads none.
pub fn open_run(text: &[u8], patrol: &[u8]) -> bool {
    let Ok(asked) = serde_json::from_slice::<RunAsked>(text) else { return false };
    let Some(&tier) = Difficulty::ALL.get(asked.tier) else { return false };
    let (of, refusal) = match asked.dungeon {
        DungeonAsked::Patrol { patrol: id, number } => {
            let file = serde_json::from_slice::<PatrolFile>(patrol).ok();
            let Some(file) = file.filter(|file| file.kind == NodeKind::Patrol && file.id == id) else { return false };
            (RunOf::Patrol { patrol: id, number }, crate::dungeon_door::lock_words(file.locked, &file.name))
        }
        DungeonAsked::Place { place } => match asked.playlist {
            Some(foes_at) => (RunOf::Playlist { place, foes_at }, None),
            None => (RunOf::Elite { place }, None),
        },
        DungeonAsked::Seed { seed, style, continent } => (RunOf::Sea { seed, style, continent }, None),
        DungeonAsked::Mission { mission }
            if gear::missions::mission(&mission).is_some_and(|def| def.land.is_some()) =>
        {
            return open_land_mission(&mission, patrol, asked.minute);
        }
        DungeonAsked::Mission { mission } => (RunOf::Mission { id: mission }, None),
        DungeonAsked::Throat { throat } => (RunOf::Throat { place: throat }, None),
    };
    let guild = asked.guild.filter(|_| matches!(of, RunOf::Sea { .. }));
    let Some(mut room) = Room::dungeon_run(&of, tier, asked.minute) else { return false };
    if let Some(key) = guild {
        room.delve_for(&key);
    }
    if asked.region {
        room.begun_from_region();
    }
    keep(Opened::Land { room: Box::new(room), node: None, refusal, sent: Box::default() });
    true
}

/// Opens a run's room from its ask written at `address`, `length` bytes long, and for a patrol's dungeon its patrol's
/// node file's text at `patrol`, `patrol_length` bytes long; 1 if it opened, 0 if not.
///
/// # Safety
/// `address` and `patrol` must each point at as many readable bytes as their lengths say, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_open_run(
    address: *const u8,
    length: usize,
    patrol: *const u8,
    patrol_length: usize,
) -> u32 {
    // SAFETY: the caller wrote each text's bytes where it says, in memory `reserve` handed out.
    let (text, patrol) =
        unsafe { (std::slice::from_raw_parts(address, length), std::slice::from_raw_parts(patrol, patrol_length)) };
    u32::from(open_run(text, patrol))
}

/// Makes the open room on land a developer's test room (`Room::make_test`), before anyone joins it: a test run, opened
/// as its run is, or a zone copy, opened as its node is; one on the story's way has each test character begin at task
/// `story` of the file's story (`Room::set_test_story`), u32::MAX for none. 1 if a room on land is open.
#[unsafe(no_mangle)]
pub extern "C" fn room_make_test(story: u32) -> u32 {
    let made = |room: &mut Room| {
        room.make_test();
        if story != u32::MAX {
            room.set_test_story(story as usize);
        }
    };
    u32::from(crate::on_land(made).is_some())
}

/// The week's Elite or Abyss Dungeon, its modifiers' keys, the level its foes stand at and the level that opens it.
fn of_week(week: u64, weekly: Weekly) -> Value {
    let modifiers: Vec<String> = week_modifiers(week, weekly).into_iter().map(Modifier::key).collect();
    let place = of_the_week(week, weekly).id;
    json!({ "place": place, "modifiers": modifiers, "level": weekly.foes_at(), "opens": weekly.opens_at() })
}

/// A dungeon of the day as the page reads it: its island, hub town, tier, depth, block's name and the levels its foes
/// stand at, its depth's (`room::forest_dead::forest_levels`).
fn day_dungeon_json(today: room::DayDungeon) -> Value {
    let levels = room::forest_dead::forest_levels(today.hub, today.depth).map(|(low, high)| [low, high]);
    let room::DayDungeon { hub, continent, tier, depth, block } = today;
    json!({ "continent": continent, "hub": hub, "tier": tier.name(), "depth": depth, "block": block, "levels": levels })
}

/// What is on at a Unix minute, as JSON: the day's and the week's numbers, the minutes to the next of each and to
/// Shape's leaving (none while he is away), each hub town's forest's dungeons of the day, the day's modifier, the
/// week's two with their modifiers and levels, each island's band at each tier as its foes are raised, the revives an
/// Abyss run's company shares, the name and words of each modifier on, the two playlists (`playlist_json`) and the
/// 18 Elite Dungeons a playlist's run is drawn from.
#[must_use]
pub fn activities_json(minute: u64) -> String {
    let (day, week) = (day_of(minute), week_of(minute));
    let bands: serde_json::Map<String, Value> = ISLANDS
        .iter()
        .map(|&(continent, low, high)| {
            let tiers = Difficulty::ALL.map(|tier| [tier.raise(low), tier.raise(high)]);
            (continent.to_owned(), json!(tiers))
        })
        .collect();
    let on = std::iter::once(modifier_of_the_day(day))
        .chain(week_modifiers(week, Weekly::Elite))
        .chain(week_modifiers(week, Weekly::Abyss))
        .chain(Playlist::Abyss.modifiers(day));
    let modifiers: serde_json::Map<String, Value> =
        on.map(|modifier| (modifier.key(), json!({ "name": modifier.name(), "words": modifier.words() }))).collect();
    let of_the_day: Vec<Value> = room::dungeons_of_the_day(minute).into_iter().map(day_dungeon_json).collect();
    json!({
        "day": day,
        "week": week,
        "untilDay": minutes_to_next_day(minute),
        "untilWeek": minutes_to_next_week(minute),
        "untilShapeGoes": gear::shape::minutes_left(minute),
        "ofTheDay": of_the_day,
        "dayModifier": modifier_of_the_day(day).key(),
        "weekElite": of_week(week, Weekly::Elite),
        "weekAbyss": of_week(week, Weekly::Abyss),
        "bands": bands,
        "revives": REVIVES,
        "modifiers": modifiers,
        "playlists": Playlist::ALL.map(|playlist| playlist_json(playlist, day)),
        "elites": gear::activities::elite_dungeons().map(|elite| elite.id).collect::<Vec<_>>(),
    })
    .to_string()
}

/// A playlist as the page shows it: its key, name and tier, the level it opens at, each band's first and last level
/// and its foes' level, its modifiers' keys on `day`, and what its weekly reward pays at its third clear.
fn playlist_json(playlist: Playlist, day: u64) -> Value {
    let bands: Vec<[u8; 3]> =
        playlist.bands().into_iter().map(|band| [band.0, band.1, playlist.foes_at(band)]).collect();
    let modifiers: Vec<String> = playlist.modifiers(day).into_iter().map(Modifier::key).collect();
    json!({
        "key": playlist.key(),
        "name": playlist.name(),
        "tier": Difficulty::ALL.iter().position(|tier| *tier == playlist.tier()),
        "opens": playlist.opens_at(),
        "bands": bands,
        "modifiers": modifiers,
        "weekClears": WEEK_CLEARS,
        "weekEssence": playlist.week_essence(),
        "weekVestiges": playlist.week_vestiges(),
    })
}

/// What is on at a Unix minute, as JSON (`activities_json`).
#[unsafe(no_mangle)]
pub extern "C" fn room_activities(minute: u32) -> u64 {
    hand_over(activities_json(u64::from(minute)).into_bytes())
}

/// What the gates shut to a character of `level`, past the prologue or not, each the reason or null where it is
/// open: the dungeon of the day at each tier (a forest dungeon's run, gated as its room is: by its seas alone), an
/// Elite Dungeon at Normal, the week's two at their tiers, the seas
/// at each tier, which ask the level alone, and each playlist's run for the character's band.
#[must_use]
pub fn gates_json(level: u8, prologue: bool) -> String {
    let reason = |place, tier| shut_at(level, prologue, place, tier).map(|shut| shut.reason());
    json!({
        "day": Difficulty::ALL.map(|tier| reason(Place::Node, tier)),
        "eliteDungeon": reason(Place::EliteDungeon, Difficulty::Normal),
        "weekElite": reason(Place::Week(Weekly::Elite), Difficulty::Elite),
        "weekAbyss": reason(Place::Week(Weekly::Abyss), Difficulty::Abyss),
        "seas": Difficulty::ALL.map(|tier| reason(Place::Node, tier)),
        "playlists": Playlist::ALL.map(|playlist| {
            let band = playlist.band_of(level).or_else(|| playlist.bands().first().copied());
            let foes_at = band.map_or(0, |band| playlist.foes_at(band));
            reason(Place::Playlist(playlist, foes_at), playlist.tier())
        }),
    })
    .to_string()
}

/// What the gates shut to a character of `level`, past the prologue if `prologue` is not 0, as JSON (`gates_json`).
#[unsafe(no_mangle)]
pub extern "C" fn room_gates(level: u32, prologue: u32) -> u64 {
    hand_over(gates_json(u8::try_from(level).unwrap_or(u8::MAX), prologue != 0).into_bytes())
}

/// Whether the open room, the Saltworm Warrens' run, lets a character of the account written at `address`, `length`
/// bytes long, into the Worm's Throat behind its wall (`Room::hollow_lets`); 1 if so, 0 if not or in any other room.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_hollow_lets(address: *const u8, length: usize) -> u32 {
    // SAFETY: the caller wrote `length` bytes at `address`, in memory `reserve` handed out.
    let account = String::from_utf8_lossy(unsafe { std::slice::from_raw_parts(address, length) }).into_owned();
    u32::from(crate::on_land(|room| room.hollow_lets(&account)).unwrap_or(false))
}

/// Opens a story mission's run laid on land (`gear::missions::MissionDef::land`) at Unix `minute` from its land node's
/// file's text: its bodies stand on the node's ground among its boxes, within its section, its fights at its places,
/// and a boss who gets away makes for the ship at its quay. Answers whether the text was that node's, with a section
/// and a spawn, and its places held the run's.
fn open_land_mission(id: &str, text: &[u8], minute: u64) -> bool {
    let Ok(node) = serde_json::from_slice::<crate::node_door::NodeFile>(text) else { return false };
    let land = gear::missions::mission(id).and_then(|def| def.land.as_deref());
    if land != Some(node.id.as_str()) || node.ring.len() < 3 || node.spawns.is_empty() {
        return false;
    }
    let blocks = node.boxes.iter().map(movement::Block::from_floats).collect();
    let section = room::Section { ring: node.ring, spawns: node.spawns, falls_kill: false, fall_zones: Vec::new() };
    let laid = (room::Floor::land(node.ground), blocks, section);
    let (places, moorings) = (node.places, node.moorings);
    let Some(room) = Room::land_mission_run(id, laid, (&places, node.paths), &moorings, minute) else { return false };
    keep(Opened::Land { room: Box::new(room), node: None, refusal: None, sent: Box::default() });
    true
}

#[cfg(test)]
mod tests {
    use super::{activities_json, gates_json, open_run};
    use serde_json::{Value, json};

    fn ask(dungeon: Value, tier: u8) -> String {
        json!({ "dungeon": dungeon, "tier": tier, "minute": 29_919_420_u64 }).to_string()
    }

    /// The revives the open room's snapshot carries after a tick, as a player who joins it is sent it.
    fn revives() -> i8 {
        let player = crate::room_join();
        crate::room_tick();
        let bytes = crate::snapshot(player);
        protocol::wire::overlook::wire::root_as_from_room(&bytes)
            .expect("read")
            .snapshot()
            .expect("a snapshot")
            .revives()
    }

    /// The Saltgrass Downs' node file as a run reads it, locked or not.
    fn saltgrass_downs(locked: bool) -> String {
        json!({ "id": "saltgrass-downs", "kind": "patrol", "name": "Saltgrass Downs", "locked": locked }).to_string()
    }

    #[test]
    fn a_run_opens_from_its_ask_at_its_tier_with_its_revives_and_refuses_what_no_rule_lays() {
        let open = |dungeon: Value, tier: u8| open_run(ask(dungeon, tier).as_bytes(), b"");
        assert!(open(json!({ "place": "saltworm-warrens" }), 2));
        assert_ne!(crate::room_join(), 0);
        assert_eq!(revives(), 5);
        let patrol = ask(json!({ "patrol": "saltgrass-downs", "number": 0 }), 1);
        assert!(open_run(patrol.as_bytes(), saltgrass_downs(false).as_bytes()));
        assert_eq!(revives(), -1, "an Elite run counts none");
        assert!(open(json!({ "seed": 4_242, "style": "caverns", "continent": "continent-4" }), 0));
        assert!(!open(json!({ "place": "krakens-grotto" }), 2), "not this week's Abyss");
        assert!(open(json!({ "place": "krakens-grotto" }), 0), "any Elite Dungeon at Normal");
        assert!(!open(json!({ "place": "saltgrass-downs" }), 0), "a patrol is no Elite Dungeon");
        assert!(!open(json!({ "place": "nowhere" }), 0));
        assert!(!open(json!({ "seed": 4_242, "style": "caverns", "continent": "continent-0" }), 0));
        assert!(!open(json!({ "place": "krakens-grotto" }), 3), "no fourth tier");
        assert!(!open_run(b"not an ask", b""));
    }

    #[test]
    fn a_guild_dungeons_run_opens_from_a_sea_islands_ask_with_its_guilds_key() {
        let sea = json!({ "seed": 4_242, "style": "mines", "continent": "continent-4" });
        let delve =
            |dungeon: &Value| json!({ "dungeon": dungeon, "tier": 1, "minute": 29_919_420_u64, "guild": "c0ffee" });
        assert!(open_run(delve(&sea).to_string().as_bytes(), b""));
        assert_ne!(crate::room_join(), 0);
        let elsewhere = delve(&json!({ "seed": 4_242, "style": "mines", "continent": "continent-0" }));
        assert!(!open_run(elsewhere.to_string().as_bytes(), b""), "a guild's key lays no dungeon a sea's does not");
    }

    #[test]
    fn a_patrols_dungeons_run_opens_only_with_its_patrols_file_and_takes_no_player_while_the_patrol_is_locked() {
        let run = ask(json!({ "patrol": "saltgrass-downs", "number": 0 }), 1);
        assert!(open_run(run.as_bytes(), saltgrass_downs(true).as_bytes()));
        assert_eq!(crate::room_join(), 0, "a locked patrol's run takes no player");
        assert_eq!(crate::refusal().as_deref(), Some("Saltgrass Downs is locked"));
        assert!(open_run(run.as_bytes(), saltgrass_downs(false).as_bytes()));
        assert_ne!(crate::room_join(), 0, "an open patrol's run takes them");
        assert_eq!(crate::refusal(), None);
        assert!(!open_run(run.as_bytes(), b""), "no patrol's file");
        let other = json!({ "id": "highwater-fells", "kind": "patrol", "name": "Highwater Fells" }).to_string();
        assert!(!open_run(run.as_bytes(), other.as_bytes()), "another patrol's file");
    }

    #[test]
    fn what_is_on_reads_as_the_rules_draw_it() {
        let on: Value = serde_json::from_str(&activities_json(29_919_420)).expect("JSON");
        assert_eq!([&on["day"], &on["week"], &on["untilDay"], &on["untilWeek"]], [20_778, 2_968, 1_440, 5_760]);
        assert_eq!(on["untilShapeGoes"], 3_600, "Friday 09:00: Shape has come, till Sunday 21:00");
        let rooms = room::dungeons_of_the_day(29_919_420);
        assert_eq!(on["ofTheDay"].as_array().map(Vec::len), Some(rooms.len()), "the room's own picks");
        for (sent, today) in on["ofTheDay"].as_array().into_iter().flatten().zip(rooms) {
            assert_eq!([&sent["hub"], &sent["continent"], &sent["block"]], [today.hub, today.continent, &today.block]);
            assert_eq!([sent["tier"].clone(), sent["depth"].clone()], [json!(today.tier.name()), json!(today.depth)]);
            let levels = room::forest_dead::forest_levels(today.hub, today.depth).expect("its depth's levels");
            assert_eq!(sent["levels"], json!([levels.0, levels.1]), "its depth's levels, as its foes stand");
        }
        assert_eq!(on["ofTheDay"][0]["hub"], "underbough", "Underbough's forest, its Normal first");
        assert_eq!(on["ofTheDay"][0]["tier"], "normal");
        assert_eq!(on["dayModifier"], "burn-shadow");
        let elite = json!({ "place": "forsaken-cistern", "modifiers": ["brawler"], "level": 26, "opens": 24 });
        assert_eq!(on["weekElite"], elite);
        let modifiers = ["lightswitch", "burn-divine", "juggler"];
        let abyss = json!({ "place": "saltworm-warrens", "modifiers": modifiers, "level": 30, "opens": 28 });
        assert_eq!(on["weekAbyss"], abyss);
    }

    #[test]
    fn what_is_on_says_each_islands_levels_at_each_tier_the_weeks_levels_the_revives_and_each_modifiers_words() {
        let drawn: Value = serde_json::from_str(&activities_json(29_919_420)).expect("JSON");
        assert_eq!(drawn["bands"]["continent-1"], json!([[1, 4], [3, 6], [4, 7]]));
        assert_eq!(drawn["bands"]["continent-9"], json!([[26, 30], [28, 32], [29, 32]]), "never past 32");
        assert_eq!(drawn["bands"].as_object().map(serde_json::Map::len), Some(9));
        assert_eq!([&drawn["weekElite"]["level"], &drawn["weekElite"]["opens"]], [&json!(26), &json!(24)]);
        assert_eq!([&drawn["weekAbyss"]["level"], &drawn["weekAbyss"]["opens"]], [&json!(30), &json!(28)]);
        assert_eq!(drawn["revives"], json!(5));
        let burn = "Shadow spells deal double damage. Wearing Shadow, you take double.";
        assert_eq!(drawn["modifiers"]["burn-shadow"], json!({ "name": "Burn (Shadow)", "words": burn }));
        let keys: std::collections::BTreeSet<&str> =
            drawn["modifiers"].as_object().expect("an object").keys().map(String::as_str).collect();
        assert_eq!(
            keys,
            ["brawler", "burn-divine", "burn-shadow", "juggler", "lightswitch", "trickle"].into_iter().collect()
        );
    }

    #[test]
    fn a_playlists_run_opens_at_one_of_its_bands_levels_and_what_is_on_says_its_bands_modifiers_and_rewards() {
        let playlist = |place: &str, tier: u8, level: u8| {
            let asked =
                json!({ "dungeon": { "place": place }, "tier": tier, "minute": 29_919_420_u64, "playlist": level });
            open_run(asked.to_string().as_bytes(), b"")
        };
        assert!(playlist("krakens-grotto", 1, 12), "any Elite Dungeon, not only the week's");
        assert!(playlist("krakens-grotto", 2, 28));
        assert_eq!(revives(), 5);
        assert!(!playlist("krakens-grotto", 1, 13), "no band's level");
        assert!(!playlist("krakens-grotto", 0, 12), "no playlist at Normal");
        let on: Value = serde_json::from_str(&activities_json(29_919_420)).expect("JSON");
        let elite = &on["playlists"][0];
        assert_eq!([&elite["key"], &elite["tier"], &elite["opens"]], [&json!("elite"), &json!(1), &json!(10)]);
        assert_eq!(elite["bands"], json!([[10, 14, 12], [15, 19, 17], [20, 24, 22], [25, 29, 27], [30, 30, 32]]));
        assert_eq!(elite["modifiers"], json!(["burn-shadow"]), "the day's");
        let abyss = &on["playlists"][1];
        assert_eq!(abyss["bands"], json!([[20, 24, 23], [25, 29, 28], [30, 30, 32]]));
        assert_eq!(
            [&abyss["weekClears"], &abyss["weekEssence"], &abyss["weekVestiges"]],
            [&json!(3), &json!(3), &json!(2)]
        );
        let second = abyss["modifiers"][1].as_str().expect("a second modifier");
        assert!(on["modifiers"][second]["words"].is_string(), "its words are on");
        assert_eq!(on["elites"].as_array().map(Vec::len), Some(18));
        let gates = |level, prologue| serde_json::from_str::<Value>(&gates_json(level, prologue)).expect("JSON");
        assert_eq!(
            gates(9, true)["playlists"],
            json!(["The Elite Playlist opens at level 10.", "The Abyss Playlist opens at level 20."])
        );
        assert_eq!(gates(20, true)["playlists"], json!([null, null]));
        assert_eq!(gates(20, false)["playlists"][0], json!("Opens after the prologue."));
    }

    #[test]
    fn the_gates_say_why_each_place_is_shut_to_a_level_and_its_story() {
        let gates = |level, prologue| serde_json::from_str::<Value>(&gates_json(level, prologue)).expect("JSON");
        let young = gates(9, true);
        assert_eq!(young["day"], json!([null, "Elite seas open at level 10.", "Abyss seas open at level 20."]));
        assert_eq!(young["seas"], young["day"]);
        assert_eq!(
            [&young["eliteDungeon"], &young["weekElite"], &young["weekAbyss"]],
            [&json!(null), &json!("Opens at level 24."), &json!("Opens at level 28.")]
        );
        let before = gates(30, false);
        let prologue = "Opens after the prologue.";
        assert_eq!(before["eliteDungeon"], json!(prologue));
        assert_eq!(before["seas"], json!([null, null, null]), "the seas ask the level alone");
        assert_eq!(before["day"], before["seas"], "a forest dungeon's run asks its seas alone, as its room does");
        assert_eq!([&gates(24, true)["weekElite"], &gates(28, true)["weekAbyss"]], [&json!(null), &json!(null)]);
    }
}
