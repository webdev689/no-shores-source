//! The dungeon door's tests: the layout a page reads, its agreement with the browser's, and the rooms it opens.

use super::{dungeon_json, side_number};
use dungeon::PLATFORM_WAIT_S;
use serde_json::Value;

#[test]
fn a_dungeon_reads_as_its_layout_named_by_its_seed_and_style() {
    let ask = br#"{"patrol":"saltgrass-downs","name":"The Saltgrass Downs","number":0}"#;
    let laid: Value = serde_json::from_str(&dungeon_json(ask)).unwrap();
    let columns = laid["columns"].as_u64().unwrap();
    let rows = laid["rows"].as_u64().unwrap();
    let storeys = laid["storeys"].as_u64().unwrap();
    assert_eq!(laid["cells"].as_array().unwrap().len() as u64, storeys * columns * rows);
    let (seed, style) = dungeon::of_patrol("saltgrass-downs", 0);
    assert_eq!(laid["name"], dungeon::named(seed, &style));
    assert_eq!(dungeon_json(ask), dungeon_json(ask), "the same ask, the same dungeon");
    let way_in = laid["wayIn"]["cell"].as_u64().unwrap() as usize;
    assert!(laid["cells"][way_in].as_i64().unwrap() >= 0, "the way in is a room's cell");
}

/// The asks the browser's agreement test makes too (client/src/rules/dungeonRules.test.ts), and the FNV-1a hash of
/// their answers' text, one after another: a dungeon laid anywhere is these bytes. The fourth lays five blocks, its
/// last a style deeper, and the fifth is laid by a seed and a style where no patrol lays it.
const AGREED_ASKS: [&[u8]; 5] = [
    br#"{"patrol":"saltgrass-downs","name":"The Saltgrass Downs","number":0}"#,
    br#"{"patrol":"highwater-fells","name":"The Highwater Fells","number":1}"#,
    br#"{"patrol":"whitewind-tundra","name":"The Whitewind Tundra","number":2}"#,
    br#"{"patrol":"gullwing-vale","name":"The Gullwing Vale","number":0}"#,
    br#"{"seed":4242,"style":"caverns","name":"The Gull Cove"}"#,
];

#[test]
fn the_agreed_dungeons_read_as_the_bytes_the_browser_checks() {
    let hash = AGREED_ASKS
        .iter()
        .flat_map(|ask| dungeon_json(ask).into_bytes())
        .fold(0xcbf2_9ce4_8422_2325_u64, |hash, byte| (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3));
    assert_eq!(format!("{hash:016x}"), crate::door_tests::pinned("dungeon.agreed"));
}

/// Every Elite Dungeon's ask, as the browser's agreement test makes them too.
fn elite_asks() -> Vec<String> {
    gear::activities::elite_dungeons()
        .map(|elite| format!(r#"{{"place":"{}","name":"{}"}}"#, elite.id, elite.id))
        .collect()
}

/// The 18 answers laid natively, each with its encounters, written for the browser's agreement test
/// (client/src/rules/dungeonRules.test.ts), which lays them through WebAssembly and compares them field by field.
#[test]
fn every_elite_dungeon_answers_its_encounters_and_writes_them_for_the_browser() {
    let asks = elite_asks();
    assert_eq!(asks.len(), 18);
    let answers: Vec<Value> =
        asks.iter().map(|ask| serde_json::from_str(&dungeon_json(ask.as_bytes())).unwrap()).collect();
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/room-wasm");
    std::fs::create_dir_all(folder).unwrap();
    std::fs::write(format!("{folder}/elite_layouts.json"), Value::from(answers).to_string()).unwrap();
    for ask in &asks {
        let laid: Value = serde_json::from_str(&dungeon_json(ask.as_bytes())).unwrap();
        let seals = laid["encounters"]["seals"].as_array().unwrap();
        assert!((2..=3).contains(&seals.len()), "{ask}");
        assert_eq!(laid["encounters"]["anchors"].as_array().unwrap().len(), 3);
    }
    let patrol: Value = serde_json::from_str(&dungeon_json(AGREED_ASKS[0])).unwrap();
    assert!(patrol.get("encounters").is_none(), "a patrol's dungeon has none");
}

#[test]
fn an_elite_dungeons_ground_predicts_on_its_ascents_pads_and_a_patrols_on_none() {
    let climbs = elite_asks().into_iter().find(|ask| {
        let laid: Value = serde_json::from_str(&dungeon_json(ask.as_bytes())).unwrap();
        laid["encounters"]["seals"].as_array().unwrap().iter().any(|seal| seal["kind"] == 3)
    });
    let climbs = climbs.expect("an Elite Dungeon with an Ascent");
    assert!(crate::fighter_door::set_dungeon(climbs.as_bytes()));
    let pads = crate::fighter_door::COURSE.with(|course| movement::Near::all(&*course.borrow()).len());
    assert!(pads >= room::encounter_plan::ASCENT_PADS.0, "its pads: {pads}");
    // A patrol's dungeon stands no pads: its course is its galleries' balustrades alone.
    assert!(crate::fighter_door::set_dungeon(AGREED_ASKS[0]));
    let (seed, style) = dungeon::of_patrol("saltgrass-downs", 0);
    let rails = room::climbed_blocks(&dungeon::Dungeon::forge(seed, style)).len();
    assert_eq!(crate::fighter_door::COURSE.with(|course| movement::Near::all(&*course.borrow()).len()), rails);
}

/// A JSON object's keys, in order.
fn keys(value: &Value) -> Vec<&str> {
    value.as_object().unwrap().keys().map(String::as_str).collect()
}

#[test]
fn a_dungeon_answers_every_field_of_the_pages_layout_each_consistent_with_the_rest() {
    let (mut deeper, mut placing, mut collapsed, mut sighted, mut dressed, mut crossed, mut chambered) =
        (0, 0, 0, 0, 0, 0, 0);
    // 180 dungeons, every patrol's every one.
    for nth in 0..180 / dungeon::PER_PATROL {
        for number in 0..dungeon::PER_PATROL {
            let patrol = format!("patrol-{nth}");
            let ask = format!(r#"{{"patrol":"{patrol}","name":"The Patrol","number":{number}}}"#);
            let laid: Value = serde_json::from_str(&dungeon_json(ask.as_bytes())).unwrap();
            let mut want = vec![
                "arrival",
                "balustrades",
                "boxes",
                "breakables",
                "cell",
                "chamber",
                "cellLooks",
                "ceilings",
                "cells",
                "collapses",
                "columns",
                "doorway",
                "end",
                "exitDoor",
                "fallZones",
                "fixtures",
                "floors",
                "frames",
                "glows",
                "landmarks",
                "looks",
                "murals",
                "name",
                "pictures",
                "pillarHalf",
                "pillars",
                "portal",
                "props",
                "relics",
                "rooms",
                "rows",
                "spaces",
                "stairs",
                "statues",
                "storeyM",
                "storeys",
                "style",
                "torchReach",
                "torches",
                "wayIn",
            ];
            want.sort_unstable();
            assert_eq!(keys(&laid), want);
            let (seed, style) = dungeon::of_patrol(&patrol, number);
            let native = dungeon::Dungeon::forge(seed, style);
            let looks = laid["looks"].as_array().unwrap();
            assert_eq!(laid["style"], style.key);
            assert_eq!(looks[0]["style"], style.key, "the first look is the first block's");
            assert_eq!(laid["pictures"], looks[0]["pictures"]);
            assert!(looks.iter().all(|look| keys(look) == ["pictures", "style"]));
            deeper += usize::from(looks.len() == 2);
            let cells = laid["cells"].as_array().unwrap();
            let cell_looks = laid["cellLooks"].as_array().unwrap();
            assert_eq!(cell_looks.len(), cells.len());
            for (kind, look) in cells.iter().zip(cell_looks) {
                let look = look.as_i64().unwrap();
                assert_eq!(look == -1, kind.as_i64() == Some(-2), "rock alone wears no look");
                assert!(look < looks.len() as i64);
            }
            for (number, room) in laid["rooms"].as_array().unwrap().iter().enumerate() {
                let room_keys =
                    ["ceiling", "depth", "height", "look", "name", "role", "storey", "walk", "width", "x", "y"];
                assert_eq!(keys(room), room_keys);
                assert!(["flat", "vault", "dome", "cave"].contains(&room["ceiling"].as_str().unwrap()));
                assert!(room["name"].as_str().unwrap().starts_with("the "));
                let look = room["look"].as_u64().unwrap() as usize;
                assert!(look < looks.len());
                let first = native.rooms[number].cells[0];
                assert_eq!(cell_looks[first].as_u64(), Some(look as u64), "a room wears its cells' look");
            }
            for fixture in laid["fixtures"].as_array().unwrap() {
                let numbers = fixture.as_array().unwrap();
                assert_eq!(numbers.len(), 4);
                assert!((0.0..=6.0).contains(&numbers[3].as_f64().unwrap()), "a kind of the seven");
            }
            assert_eq!(laid["boxes"].as_array().unwrap().len(), native.boxes().len());
            // The hidden vault's walls first, a cracked wall each, as the room's breakables are listed.
            let walls = native.hidden_walls();
            let breakables = laid["breakables"].as_array().unwrap();
            for (read, wall) in breakables.iter().zip(&walls) {
                assert_eq!(*read, serde_json::json!([0, wall]), "a cracked wall and its box");
            }
            assert!(breakables.len() >= walls.len() && !walls.is_empty());
            // The Crossings' levers, wheels and floods last, each its kind, its box and its space's number.
            let mut pieces = Vec::new();
            for (number, space) in native.spaces.iter().enumerate() {
                let Some(crossing) = &space.crossing else { continue };
                if crossing.kind == dungeon::CrossingKind::Flood {
                    let float = |axis: usize| crossing.opens.iter().map(move |float| float[axis]);
                    let low = |axis: usize| float(axis).fold(f64::MAX, f64::min);
                    let high = |axis: usize| float(axis).fold(f64::MIN, f64::max);
                    pieces.push(serde_json::json!([10, crossing.levers[0], number]));
                    pieces.push(serde_json::json!([11, [low(0), low(1), high(2), high(3), low(4), high(5)], number]));
                } else {
                    pieces.extend(crossing.levers.iter().map(|lever| serde_json::json!([9, lever, number])));
                }
                crossed += 1;
            }
            assert_eq!(breakables[breakables.len() - pieces.len()..], pieces[..], "a Crossing's pieces");
            // Before them the collapses, each its kind, its struck box and its number, its own laid out with it.
            let collapses = laid["collapses"].as_array().unwrap();
            assert_eq!(collapses.len(), native.collapses.len());
            let falls = &breakables[breakables.len() - pieces.len() - collapses.len()..breakables.len() - pieces.len()];
            for (nth, ((read, fell), collapse)) in collapses.iter().zip(falls).zip(&native.collapses).enumerate() {
                let kind = room::dungeon_ground::breakables::Kind::falls(collapse.falls) as u8;
                assert_eq!(*fell, serde_json::json!([kind, collapse.struck, nth]), "its breakable");
                assert_eq!(read["kind"], kind);
                assert_eq!(read["box"], serde_json::json!(collapse.struck));
                assert_eq!(read["crushed"], serde_json::json!(collapse.crushed));
                assert_eq!(read["fall"], serde_json::json!(collapse.fall.map(super::side_number)));
                assert_eq!(read["pillar"], serde_json::json!(collapse.pillar));
                assert_eq!(read["room"], collapse.room);
                // The page drops a fallen pillar's box from its course by its six numbers, as the room downs it.
                if let Some(pillar) = collapse.pillar {
                    let own = &laid["boxes"][native.frames.len() * 2 + pillar];
                    assert_eq!(*own, serde_json::json!(collapse.struck), "its pillar's box");
                }
            }
            collapsed += collapses.len();
            assert_eq!(laid["props"].as_array().unwrap().len(), native.props.len());
            let murals = native.murals.iter().map(|mural| {
                let wall = super::side_number(mural.wall);
                serde_json::json!({ "room": mural.room, "cells": mural.cells, "wall": wall, "solid": mural.solid })
            });
            assert_eq!(laid["murals"], Value::from(murals.collect::<Vec<_>>()), "a mural, its cells, wall and solid");
            let statues = native.statues.iter().map(|statue| {
                serde_json::json!({ "room": statue.room, "at": statue.at, "facing": statue.facing, "solid": statue.solid })
            });
            assert_eq!(laid["statues"], Value::from(statues.collect::<Vec<_>>()), "a statue, where and which way");
            let relics = native.relics.iter().map(|relic| {
                serde_json::json!({ "room": relic.room, "at": relic.at, "glow": relic.glow, "solid": relic.solid })
            });
            assert_eq!(laid["relics"], Value::from(relics.collect::<Vec<_>>()), "a relic, its rest and its light");
            dressed += native.murals.len() + native.statues.len() + native.relics.len();
            let spaces = laid["spaces"].as_array().unwrap();
            assert_eq!(spaces.len(), native.spaces.len());
            assert_eq!(laid["fallZones"], serde_json::json!(room::fall_zones(&native)), "a zone over each");
            for (read, space) in spaces.iter().zip(&native.spaces) {
                let (kind, block, entry, exit, floor) =
                    (space.kind as u8, space.block, space.entry, space.exit, space.floor);
                let want = serde_json::json!({
                    "kind": kind, "block": block, "entry": entry, "exit": exit, "floor": floor, "ledges": space.ledges,
                });
                for key in ["kind", "block", "entry", "exit", "floor", "ledges"] {
                    assert_eq!(
                        read[key], want[key],
                        "a space is its kind, its block, its landings, its floor, its ledges"
                    );
                }
                let crossing = space.crossing.as_ref().map(|crossing| {
                    let hinges: Vec<u8> = crossing.hinges.iter().map(|&side| super::side_number(side)).collect();
                    serde_json::json!({ "kind": crossing.kind as u8, "opens": crossing.opens,
                        "platforms": crossing.platforms, "hinges": hinges, "levers": crossing.levers,
                        "low": crossing.low })
                });
                assert_eq!(read["crossing"], serde_json::json!(crossing), "how a Crossing opens");
                let platform = space.platform.map(|platform| {
                    serde_json::json!({ "after": platform.after, "from": platform.from, "to": platform.to,
                        "half": platform.half, "bottom": platform.bottom, "top": platform.top,
                        "wait": PLATFORM_WAIT_S, "speed": dungeon::PLATFORM_SPEED_M })
                });
                assert_eq!(read["platform"], serde_json::json!(platform), "where a Chasm's platform runs, how fast");
                read_sights(&read["sights"], &space.sights);
                sighted += 1;
            }
            let landmarks = laid["landmarks"].as_array().unwrap();
            assert_eq!(landmarks.len(), native.landmarks.len());
            for (read, placed) in landmarks.iter().zip(&native.landmarks) {
                let want =
                    serde_json::json!([placed.landmark.module, placed.origin[0], placed.origin[1], placed.turns]);
                assert_eq!(*read, want, "a landmark is its module, its corner and its turns");
                assert_eq!(laid["rooms"][placed.room]["role"], placed.landmark.role, "its room takes its role");
            }
            // The landmarks' glows, then the spaces' sights', then the chamber's.
            let mut after: Vec<[f64; 4]> =
                native.spaces.iter().flat_map(|space| space.sights.glows.iter().copied()).collect();
            after.extend(native.chamber.iter().flat_map(|chamber| chamber.glows.iter().copied()));
            let glows: usize = native.landmarks.iter().map(|placed| placed.glows.len()).sum();
            let read = laid["glows"].as_array().unwrap();
            assert_eq!(read.len(), glows + after.len());
            assert_eq!(read[glows..], serde_json::json!(after).as_array().unwrap()[..]);
            chambered += usize::from(read_chamber(&laid["chamber"], native.chamber.as_ref()));
            placing += usize::from(!landmarks.is_empty());
        }
    }
    assert!(deeper > 30 && deeper < 150, "{deeper} of 180 break into the style below");
    assert!(dressed > 0, "no dressing answered");
    assert!(placing > 170, "{placing} of 180 place a landmark");
    assert!(collapsed > 180, "{collapsed} collapses over 180");
    assert!(sighted > 30 && crossed > 5, "{sighted} spaces read, {crossed} Crossings");
    assert!(chambered > 170, "{chambered} of 180 read a chamber");
}

/// That a chamber reads as the rules lay it: its kind, room, far side and water, and each piece its kind, box, the
/// side it faces and how it stands (0 a solid, 1 climbed, 2 drawn alone); null where the dungeon lays none.
fn read_chamber(read: &Value, chamber: Option<&dungeon::Chamber>) -> bool {
    let Some(chamber) = chamber else {
        assert!(read.is_null());
        return false;
    };
    assert_eq!(keys(read), ["far", "kind", "pieces", "room", "water"]);
    assert_eq!(read["kind"], chamber.kind.key());
    assert_eq!(read["room"].as_u64(), Some(chamber.room as u64));
    assert_eq!(read["far"].as_u64(), Some(u64::from(side_number(chamber.far))));
    assert_eq!(read["water"].as_f64(), Some(chamber.water));
    let pieces = read["pieces"].as_array().unwrap();
    assert_eq!(pieces.len(), chamber.pieces.len());
    let stands = [dungeon::ChamberStands::Solid, dungeon::ChamberStands::Climbed, dungeon::ChamberStands::Drawn];
    for (read, piece) in pieces.iter().zip(&chamber.pieces) {
        assert_eq!(keys(read), ["box", "facing", "kind", "stands"]);
        assert_eq!((&read["kind"], &read["box"]), (&serde_json::json!(piece.kind), &serde_json::json!(piece.bounds)));
        assert_eq!(read["facing"].as_u64(), Some(u64::from(side_number(piece.facing))));
        assert_eq!(stands[read["stands"].as_u64().unwrap() as usize], piece.stands);
    }
    true
}

/// That a space's sights read as the rules lay them: its piers, its colossus part by part, its great braziers, its
/// spectacle and its vista, each by its kind's own keys.
fn read_sights(read: &serde_json::Value, sights: &dungeon::Sights) {
    use dungeon::{Building, PartKind, Spectacle, Vista};
    use serde_json::json;
    let keys = |value: &serde_json::Value| -> Vec<String> { value.as_object().unwrap().keys().cloned().collect() };
    assert_eq!(keys(read), ["braziers", "colossus", "piers", "spectacle", "vista"]);
    let piers = read["piers"].as_array().unwrap();
    assert_eq!(piers.len(), sights.piers.len());
    for (read, pier) in piers.iter().zip(&sights.piers) {
        assert_eq!(*read, json!({ "shaft": pier.shaft, "foot": pier.foot, "arches": pier.arches }));
    }
    match &sights.colossus {
        None => assert!(read["colossus"].is_null()),
        Some(colossus) => {
            let figure = &read["colossus"];
            assert_eq!(figure["figure"], colossus.figure.key());
            assert_eq!(
                (figure["height"].as_f64(), figure["standing"].as_bool()),
                (Some(colossus.height), Some(colossus.standing))
            );
            let parts = figure["parts"].as_array().unwrap();
            assert_eq!(parts.len(), colossus.parts.len());
            for (read, part) in parts.iter().zip(&colossus.parts) {
                let kind = ["plinth", "legs", "body", "head"][[
                    PartKind::Plinth,
                    PartKind::Legs,
                    PartKind::Body,
                    PartKind::Head,
                ]
                .iter()
                .position(|kind| *kind == part.kind)
                .unwrap()];
                let side = |side: dungeon::Side| dungeon::SIDES.iter().position(|each| *each == side).unwrap();
                let want = json!({ "box": part.solid, "kind": kind, "from": part.from, "to": part.to,
                    "up": part.up.map(side), "front": side(part.front) });
                assert_eq!(*read, want);
            }
        }
    }
    assert_eq!(read["braziers"], json!(sights.braziers));
    let spectacle = &read["spectacle"];
    match &sights.spectacle {
        Spectacle::None => assert!(spectacle.is_null()),
        Spectacle::Beam { at, .. } => {
            assert_eq!((spectacle["kind"].as_str(), &spectacle["at"]), (Some("beam"), &json!(at)))
        }
        Spectacle::Falls { pool, .. } => {
            assert_eq!((spectacle["kind"].as_str(), &spectacle["pool"]), (Some("falls"), &json!(pool)))
        }
        Spectacle::Fires { cressets } => {
            assert_eq!(spectacle["kind"], "fires");
            assert_eq!(spectacle["cressets"].as_array().unwrap().len(), cressets.len());
        }
    }
    match &sights.vista {
        Vista::None => assert!(read["vista"].is_null()),
        Vista::Lake { level } => {
            assert_eq!(read["vista"], json!({ "kind": "lake", "level": level, "shore": dungeon::SHORE_M }))
        }
        Vista::City { buildings } => {
            let read = read["vista"]["buildings"].as_array().unwrap();
            assert_eq!(read.len(), buildings.len());
            for (read, &(kind, plot, top)) in read.iter().zip(buildings) {
                let kind = match kind {
                    Building::House => "house",
                    Building::Tower => "tower",
                    Building::Dome => "dome",
                    Building::Colonnade => "colonnade",
                };
                assert_eq!(*read, json!([kind, plot, top]));
            }
        }
    }
}

#[test]
fn a_storeyed_dungeon_answers_its_storeys_their_floors_and_its_flights() {
    let mut laid = dungeon::hand_made::two_storeys();
    laid.balustrades.push([0.0, 2.95, 3.2, 3.2, 0.0, 1.0]);
    let layout = super::layout_json(&laid, "Two Storeys");
    assert_eq!(layout["balustrades"], serde_json::json!(laid.balustrades), "the rails the rules stand");
    let plane = laid.plane();
    assert_eq!((layout["storeys"].as_u64(), layout["storeyM"].as_f64()), (Some(2), Some(8.0)));
    assert_eq!(layout["floors"], serde_json::json!([0.0, -8.0]));
    let stair = laid.stairs[0];
    let want = serde_json::json!([{ "upper": 0, "cells": stair.cells, "top": stair.top, "bottom": stair.bottom }]);
    assert_eq!(layout["stairs"], want);
    let cells = layout["cells"].as_array().unwrap();
    assert_eq!(cells.len(), 2 * plane);
    assert!(stair.cells.iter().all(|&cell| cells[cell] == -3 && cells[plane + cell] == -3), "a flight's cells");
    let (void_x, void_y) = dungeon::hand_made::VOID_AT;
    assert_eq!(cells[void_y * laid.columns + void_x], -4, "the Void");
    assert_eq!(layout["cellLooks"].as_array().unwrap().len(), 2 * plane);
    assert_eq!(layout["rooms"][2]["storey"], 1);
    assert_eq!((layout["arrival"]["z"].as_f64(), layout["portal"]["z"].as_f64()), (Some(0.0), Some(-8.0)));
    let boxes = layout["boxes"].as_array().unwrap();
    assert!(boxes.iter().all(|solid| solid.as_array().unwrap().len() == 6));
    assert!(boxes.iter().any(|solid| solid[4] == -8.0 && solid[5] == -4.0), "the pillar on the lower storey");
}

#[test]
fn an_ask_that_does_not_read_or_names_no_dungeon_is_null() {
    assert_eq!(dungeon_json(b"not json"), "null");
    let past =
        format!(r#"{{"patrol":"saltgrass-downs","name":"The Saltgrass Downs","number":{}}}"#, dungeon::PER_PATROL);
    assert_eq!(dungeon_json(past.as_bytes()), "null", "a number past its patrol's dungeons");
    assert_eq!(dungeon_json(br#"{"name":"The Cove","number":0}"#), "null", "neither a patrol nor a seed");
    assert_eq!(dungeon_json(br#"{"name":"The Cove","seed":7}"#), "null", "a seed with no style");
    assert_eq!(dungeon_json(br#"{"name":"The Cove","seed":7,"style":"grotto"}"#), "null", "no such style");
}

#[test]
fn a_dungeon_asked_by_its_seed_and_style_is_the_one_a_patrol_lays_by_them() {
    let (seed, style) = dungeon::of_patrol("saltgrass-downs", 1);
    let by_patrol = br#"{"patrol":"saltgrass-downs","name":"The Saltgrass Downs","number":1}"#;
    let by_seed = format!(r#"{{"name":"The Saltgrass Downs","seed":{seed},"style":"{}"}}"#, style.key);
    assert_eq!(dungeon_json(by_seed.as_bytes()), dungeon_json(by_patrol));
    let cove = dungeon_json(br#"{"name":"The Gull Cove","seed":4242,"style":"caverns"}"#);
    let laid: Value = serde_json::from_str(&cove).unwrap();
    assert_eq!(laid["style"], "caverns");
    assert_eq!(laid["name"], dungeon::named(4242, &dungeon::style_of("caverns").unwrap()));
}

#[test]
fn a_dungeon_asked_for_its_name_alone_answers_its_name_and_lays_nothing() {
    let named = |ask: &[u8]| -> Value { serde_json::from_str(&dungeon_json(ask)).unwrap() };
    let cove = named(br#"{"name":"","seed":4242,"style":"caverns","nameOnly":true}"#);
    assert_eq!(cove, serde_json::json!({ "name": dungeon::named(4242, &dungeon::style_of("caverns").unwrap()) }));
    let whole = named(br#"{"name":"","seed":4242,"style":"caverns"}"#);
    assert_eq!(whole["name"], cove["name"], "the name the whole layout carries");
    let elite = named(br#"{"place":"pearl-tomb","name":"The Pearl Tomb","nameOnly":true}"#);
    assert_eq!(elite["name"], "The Pearl Tomb", "an Elite Dungeon keeps its own");
    assert_eq!(dungeon_json(br#"{"name":"","seed":7,"style":"grotto","nameOnly":true}"#), "null");
}

#[test]
fn a_missions_run_reads_as_the_layout_its_room_plays_with_its_fights_where_the_room_stands_them() {
    let def = gear::missions::mission("mission-1").unwrap();
    let laid: Value = serde_json::from_str(&dungeon_json(br#"{"mission":"mission-1","name":""}"#)).unwrap();
    assert_eq!(laid["name"], def.name.as_str(), "named as the mission is");
    let native = room::mission_laid(def).unwrap();
    assert_eq!(laid["cells"].as_array().unwrap().len(), native.cells.len());
    assert_eq!(
        dungeon_json(br#"{"mission":"mission-1","name":"","nameOnly":true}"#),
        serde_json::json!({ "name": def.name }).to_string()
    );
    assert_eq!(dungeon_json(br#"{"mission":"mission-9","name":""}"#), "null", "no such mission");
    let mission = &laid["mission"];
    assert_eq!((mission["id"].as_str(), mission["mouth"].as_str()), (Some("mission-1"), Some(def.mouth.as_str())));
    assert_eq!(mission["blockStoreys"], serde_json::json!(def.storeys));
    assert_eq!(mission["blockLooks"], serde_json::json!([0, 0, 0, 0, 1]));
    assert_eq!(mission["squares"], serde_json::json!(native.squares), "each block's square, in the way's order");
    assert_eq!(mission["blockCells"], serde_json::json!(dungeon::BLOCK_CELLS));
    assert!(laid["breakables"].is_array(), "what a hit breaks, as its room stands it");
    // The room its run opens stands each fight in the room the page names for it, in the same order.
    let ask = br#"{"dungeon":{"mission":"mission-1"},"tier":0,"minute":29000000}"#;
    assert!(crate::run_door::open_run(ask, b""));
    let places: Vec<gear::quests::Place> =
        crate::on_land(|room| room.mission().unwrap().places().cloned().collect()).unwrap();
    let fights = mission["fights"].as_array().unwrap();
    assert_eq!(fights.len(), places.len());
    for (nth, (fight, place)) in fights.iter().zip(&places).enumerate() {
        assert_eq!(fight["place"].as_str(), Some(place.name.as_str()));
        assert_eq!((fight["block"].as_u64(), fight["boss"].as_bool()), (Some(nth as u64), Some(nth == 4)));
        let room = &laid["rooms"][fight["room"].as_u64().unwrap() as usize];
        assert_eq!(fight["roomName"], room["name"]);
        assert_eq!(fight["storey"], room["storey"]);
        let middle = |at: &str, across: &str| {
            (room[at].as_f64().unwrap() + room[across].as_f64().unwrap() / 2.0) * dungeon::CELL_M
        };
        assert_eq!(place.at, [middle("x", "width"), middle("y", "depth")], "fight {nth} in its room's middle");
    }
    assert!(crate::fighter_door::set_dungeon(br#"{"mission":"mission-1","name":""}"#), "a body predicts on it");
}

#[test]
fn the_worms_throat_reads_as_the_layout_its_run_plays_and_its_run_opens_at_elite_alone() {
    let ask = br#"{"throat":"saltworm-warrens","name":"The Worm's Throat"}"#;
    let laid: Value = serde_json::from_str(&dungeon_json(ask)).unwrap();
    assert_eq!(
        (laid["name"].as_str(), laid["throat"]["place"].as_str()),
        (Some("The Worm's Throat"), Some("saltworm-warrens"))
    );
    let native = room::throat_laid("saltworm-warrens").unwrap();
    assert_eq!(laid["cells"].as_array().unwrap().len(), native.cells.len(), "laid as its room lays it");
    // What a hit breaks there, as its room stands it, the collapses last.
    let ground = room::dungeon_ground::DungeonGround::of_room(&native, &[]).unwrap();
    let breakables = laid["breakables"].as_array().expect("what a hit breaks");
    assert_eq!(breakables.len(), ground.breakables().count());
    assert!(!native.collapses.is_empty(), "something comes down in the Throat");
    let falls = &breakables[breakables.len() - native.collapses.len()..];
    for (nth, (read, collapse)) in falls.iter().zip(&native.collapses).enumerate() {
        let kind = room::dungeon_ground::breakables::Kind::falls(collapse.falls) as u8;
        assert_eq!(*read, serde_json::json!([kind, collapse.struck, nth]), "its breakable");
    }
    let named = dungeon_json(br#"{"throat":"saltworm-warrens","name":"The Worm's Throat","nameOnly":true}"#);
    assert_eq!(named, r#"{"name":"The Worm's Throat"}"#);
    assert_eq!(dungeon_json(br#"{"throat":"nowhere","name":""}"#), "null", "no such place");
    let run = |tier: u8| format!(r#"{{"dungeon":{{"throat":"saltworm-warrens"}},"tier":{tier},"minute":29000000}}"#);
    assert!(!crate::run_door::open_run(run(0).as_bytes(), b""), "never at Normal");
    assert!(crate::run_door::open_run(run(1).as_bytes(), b""), "at Elite");
    assert!(crate::on_land(|room| room.throat().is_some()).unwrap(), "the Throat's run");
    let bits = crate::on_land(|room| room.broken_bits().len()).unwrap();
    assert_eq!(bits, breakables.len().div_ceil(8), "its room sends a bit for each, as the page numbers them");
}

#[test]
fn a_body_riding_a_chasms_platform_is_predicted_by_the_page_as_its_room_steps_it_to_the_bit_tick_for_tick() {
    let patrols = (0..40).flat_map(|nth| (0..dungeon::PER_PATROL).map(move |number| (format!("patrol-{nth}"), number)));
    let (patrol, number, space) = patrols
        .filter_map(|(patrol, number)| {
            let (seed, style) = dungeon::of_patrol(&patrol, number);
            let space = dungeon::Dungeon::forge(seed, style).spaces.into_iter().find(|space| space.platform.is_some());
            space.map(|space| (patrol, number, space))
        })
        .next()
        .expect("a patrol's dungeon with a Chasm");
    let platform = space.platform.expect("its platform");
    let [from, to] = [platform.after, platform.after + 1].map(|nth| space.ledges[nth]);
    let ask = format!(r#"{{"patrol":"{patrol}","name":"The Patrol","number":{number}}}"#);
    assert!(crate::fighter_door::set_dungeon(ask.as_bytes()));
    let room = room::Room::dungeon(&patrol, number, None).expect("its room");
    crate::keep(crate::Opened::Land { room: Box::new(room), node: None, refusal: None, sent: Box::default() });
    let player = crate::room_join();
    let middle = |stone: [f64; 6]| [(stone[0] + stone[2]) / 2.0, (stone[1] + stone[3]) / 2.0];
    let [x, y] = middle(from);
    assert_eq!(crate::on_land(|room| room.put_player(player, x, y)), Some(true));
    let fighter_now = || {
        let held = crate::on_land(|room| room.fighters().into_iter().find(|(id, _)| *id == player));
        held.flatten().expect("the player's fighter").1.to_floats().to_vec()
    };
    assert_eq!(fighter_now()[2], from[5], "on its near stone");
    let arms = combat::arms::BARE_HANDS.code();
    let bits = |numbers: &[f64]| numbers.iter().map(|number| number.to_bits()).collect::<Vec<_>>();
    let body = movement::floats::BODY_FLOATS;
    // The page as it reckons a tick: the room's snapshots heard five ticks late, every other tick, each input stepped
    // at the tick last heard and one more for each input sent since (`combat/fighting.ts`), from the input before's.
    let (mut seen, mut ahead, mut before, mut carried) = (0_u64, 0_u64, None, 0);
    for tick in 1..=((2.0 * PLATFORM_WAIT_S + platform.glide_s()) / movement::TICK_SECONDS) as u32 {
        let heard = u64::from(tick - 1).saturating_sub(5) / 2 * 2;
        if heard != seen {
            (seen, ahead) = (heard, 0);
        }
        ahead += 1;
        let step_at = seen + ahead;
        crate::fighter_door::set_platform_ticks(before.unwrap_or(step_at - 1), step_at);
        before = Some(step_at);
        // Onto the platform as it waits at the near stone, still on it as it glides, off onto the far one.
        let now = fighter_now();
        let seconds = step_at as f64 * movement::TICK_SECONDS;
        let target = if seconds < PLATFORM_WAIT_S {
            Some(platform.from)
        } else if seconds < PLATFORM_WAIT_S + platform.glide_s() {
            None
        } else {
            Some(middle(to))
        };
        let toward = target.map(|[x, y]| (x - now[0], y - now[1]));
        let walk = toward.is_some_and(|(east, south)| (east * east + south * south).sqrt() > 0.3);
        let (east, south) = toward.unwrap_or_default();
        let yaw = combat::sight::bearing([0.0, 0.0], [east, south]);
        let controls = movement::Controls { yaw, forward: f64::from(u8::from(walk)), ..movement::Controls::default() };
        let intent = combat::Intent { controls, ..combat::Intent::default() };
        let mut numbers = now.clone();
        numbers.extend(intent.to_floats());
        numbers.extend([f64::from(player), f64::from(arms)]);
        let bytes: Vec<u8> = numbers.iter().flat_map(|number| number.to_le_bytes()).collect();
        let predicted = crate::floats_of(&crate::fighter_door::predict(&bytes));
        let input = room::Input { sequence: tick, intent, seen, arms, ..room::Input::default() };
        assert_eq!(crate::input(player, &protocol::input_bytes(&input)), crate::TAKEN);
        crate::room_tick();
        let after = fighter_now();
        assert_eq!(bits(&predicted[..body]), bits(&after[..body]), "tick {tick}: the body");
        assert!(after[2] >= from[5] - 1e-9, "tick {tick}: never falls");
        carried += usize::from(!walk && (after[0], after[1]) != (now[0], now[1]));
    }
    let after = fighter_now();
    let on = (to[0]..=to[2]).contains(&after[0]) && (to[1]..=to[3]).contains(&after[1]);
    assert!(on && (after[2] - to[5]).abs() < 1e-9, "on the far stone: {after:?}");
    assert!(carried > 60, "carried {carried} ticks");
}
