//! A dungeon for a browser, a patrol's, an Elite Dungeon's or one laid by a seed: its layout as the `dungeon` crate
//! lays it, so a page draws it and predicts a body on it from the rules rather than from a copy of them. And the
//! dungeon's room: opened from its patrol's node file, and a node's room joined before one of its entrances (or stood
//! at its spawn after all, when the server learns the player did not come out of that entrance's dungeon).

use crate::{NodeFile, Opened, keep, with_open};
use dungeon::{BLOCKS, Building, Cell, Dungeon, PartKind, Side, Sights, Spectacle, Vista};
use room::{NodeKind, PlayerId, Room};
use serde::Deserialize;
use serde_json::{Value, json};

/// Which dungeon: its place's name, and either its patrol's id and its number among the patrol's, an Elite Dungeon's
/// place (its node's id), the seed and the style's key it is laid by where no patrol lays it (a sea island's), a
/// story mission's id (`content/quests/missions.json`), or the Elite Dungeon whose Worm's Throat it is (`throat`).
#[derive(Deserialize)]
struct Asked {
    patrol: Option<String>,
    mission: Option<String>,
    throat: Option<String>,
    name: String,
    #[serde(default)]
    number: usize,
    place: Option<String>,
    seed: Option<u32>,
    style: Option<String>,
    /// Its name alone, without laying it.
    #[serde(default, rename = "nameOnly")]
    name_only: bool,
}

const fn side_number(side: Side) -> u8 {
    match side {
        Side::East => 0,
        Side::South => 1,
        Side::West => 2,
        Side::North => 3,
    }
}

/// The seed and style of the dungeon an ask names and whether it is an Elite Dungeon, or None for an ask that does not
/// read, a number past the patrol's dungeons, a place that is no Elite Dungeon, or a seed without a style that is one.
pub(crate) fn asked(text: &[u8]) -> Option<(u32, dungeon::Style, bool)> {
    let asked = serde_json::from_slice::<Asked>(text).ok()?;
    let (seed, style) = match (asked.patrol, asked.place, asked.seed, asked.style) {
        (_, Some(place), None, None) => {
            return room::elite_laid(&place).map(|(seed, style)| (seed, style, true));
        }
        (_, None, Some(seed), Some(key)) => (seed, dungeon::style_of(&key)?),
        (Some(patrol), None, None, None) => {
            (asked.number < dungeon::PER_PATROL).then(|| dungeon::of_patrol(&patrol, asked.number))?
        }
        _ => return None,
    };
    Some((seed, style, false))
}

/// The dungeon a seed lays in a style, an Elite Dungeon's with its seals' arenas.
fn forged(seed: u32, style: dungeon::Style, elite: bool) -> Dungeon {
    if elite { Dungeon::forge_elite(seed, style) } else { Dungeon::forge_within(seed, style, BLOCKS) }
}

/// The dungeon an ask names, laid: a story mission's as its run lays it, any other as `asked` names it; none for
/// an ask neither reads.
pub(crate) fn laid(text: &[u8]) -> Option<Dungeon> {
    let found = serde_json::from_slice::<Asked>(text).ok();
    if let Some(id) = found.as_ref().and_then(|asked| asked.mission.as_deref()) {
        return room::mission_laid(gear::missions::mission(id)?);
    }
    if let Some(place) = found.as_ref().and_then(|asked| asked.throat.as_deref()) {
        return room::throat_laid(place);
    }
    asked(text).map(|(seed, style, elite)| forged(seed, style, elite))
}

/// A story mission's run as JSON, under its own name (`layout_json`), with what the page hangs its dressing on
/// (`mission_json`); null for a mission the file has not.
fn mission_layout(id: &str, name_only: bool) -> Value {
    let Some(def) = gear::missions::mission(id) else { return Value::Null };
    let laid = (!name_only).then(|| room::mission_laid(def)).flatten();
    let Some(laid) = laid else { return if name_only { json!({ "name": def.name }) } else { Value::Null } };
    let mut layout = layout_json(&laid, &def.name);
    layout["breakables"] = breakables_json(&laid, &[]);
    layout["mission"] = mission_json(def, &laid);
    layout
}

/// What a story mission's run lays for the page: its id and the quest place its mouth's door is, each block's storeys,
/// look and square on the grid of blocks (`BLOCK_CELLS` cells a side), and its fights in the way's order, its boss's
/// last: each its quest place, the dungeon room it stands in (by its number, its name and its storey there), its
/// block, and its foes (the roster's names and ranks; its boss's type alone); and its pit in the end room, its cells,
/// span (west, north, east, south), floor and kerb's height (m), a solid of the rules' (`dungeon::Pit`).
fn mission_json(def: &gear::missions::MissionDef, laid: &Dungeon) -> Value {
    let rooms = room::fight_rooms(laid);
    let fights: Vec<Value> = def
        .places()
        .zip(&rooms)
        .enumerate()
        .map(|(nth, (place, &number))| {
            let found = &laid.rooms[number];
            let square = (found.x / dungeon::BLOCK_CELLS, found.y / dungeon::BLOCK_CELLS);
            let foes = def.fights.get(nth).map_or_else(|| json!([[def.boss.foe, "Boss"]]), |fight| json!(fight.foes));
            json!({
                "place": place,
                "room": number,
                "roomName": found.name,
                "storey": found.storey,
                "block": laid.squares.iter().position(|&each| each == square),
                "foes": foes,
                "boss": nth == def.fights.len(),
            })
        })
        .collect();
    json!({
        "id": def.id,
        "mouth": def.mouth,
        "blockStoreys": laid.block_storeys,
        "blockLooks": laid.block_looks,
        "squares": laid.squares,
        "blockCells": dungeon::BLOCK_CELLS,
        "fights": fights,
        "pit": laid.pit.as_ref().map(|pit| {
            json!({ "cells": pit.cells, "span": pit.span, "floor": pit.floor, "kerb": dungeon::PIT_KERB_M })
        }),
    })
}

/// The dungeon asked for as JSON, or null for an ask that does not read (`layout_json`).
#[must_use]
pub fn dungeon_json(text: &[u8]) -> String {
    let found = serde_json::from_slice::<Asked>(text).ok();
    if let Some((id, name_only)) = found.as_ref().and_then(|found| Some((found.mission.as_deref()?, found.name_only))) {
        return mission_layout(id, name_only).to_string();
    }
    // The Worm's Throat behind an Elite Dungeon's hollow wall, under the name asked, marked with its place.
    if let Some(found) = found.as_ref().filter(|found| found.throat.is_some()) {
        let place = found.throat.as_deref().unwrap_or_default();
        let Some(laid) = (!found.name_only).then(|| room::throat_laid(place)).flatten() else {
            return if found.name_only { json!({ "name": found.name }) } else { Value::Null }.to_string();
        };
        let mut layout = layout_json(&laid, &found.name);
        layout["breakables"] = breakables_json(&laid, &[]);
        layout["throat"] = json!({ "place": place });
        return layout.to_string();
    }
    let (Some(found), Some((seed, style, elite))) = (found, asked(text)) else {
        return Value::Null.to_string();
    };
    // An Elite Dungeon has a name of its own; any other is named by its seed and style.
    let name = if found.place.is_some() { found.name } else { dungeon::named(seed, &style) };
    if found.name_only {
        return json!({ "name": name }).to_string();
    }
    let laid = forged(seed, style, elite);
    let mut layout = layout_json(&laid, &name);
    layout["breakables"] = breakables_json(&laid, &unbroken_of(text, &laid));
    // An Elite Dungeon's encounters, laid by the room's own rules from the same dungeon.
    if found.place.is_some() {
        layout["encounters"] = encounters_json(&room::encounter_plan::plan_encounters(&laid));
    }
    layout.to_string()
}

/// A laid dungeon as JSON, as the page's `DungeonLayout` reads it, under its name. Points are x east, y south, z up
/// from its north-west corner at its top storey's floor, every z absolute; `cells`, `ceilings` and `cellLooks` hold a
/// plane for each storey, storey by storey. A cell is -2 rock, -1 a corridor, -3 a flight's, -4 open air over the
/// storey under it, or its room's number; a side is 0 east, 1 south, 2 west, 3 north; a bearing is radians clockwise
/// from north. A box (min x, min y, max x, max y, bottom, top) is a jamb's, pillar's, prop's, fixture's, sight's,
/// dressing's, chamber's, landmark's or pit's solid, a balustrade or a ledge. A space is its kind (0 Chasm, 1 Descent,
/// 2 Shaft, 3 Crossing), block, landings' cells, floor room, ledges, sights (`sights_json`), a Crossing's parts, a
/// Chasm's platform and fall zones; glows (x, y, z, kind) are the landmarks', sights' and chamber's.
pub(crate) fn layout_json(laid: &Dungeon, name: &str) -> Value {
    let style = laid.style;
    let cells: Vec<i32> = laid
        .cells
        .iter()
        .map(|&cell| match cell {
            Cell::Rock => -2,
            Cell::Corridor => -1,
            Cell::Room(number) => i32::from(number),
            Cell::Stair(_) => -3,
            Cell::Void => -4,
        })
        .collect();
    let rooms: Vec<Value> = laid
        .rooms
        .iter()
        .map(|room| {
            json!({
                "x": room.x,
                "y": room.y,
                "width": room.width,
                "depth": room.depth,
                "height": room.height,
                "walk": room.walk,
                "role": room.role,
                "name": room.name,
                "ceiling": room.ceiling.key(),
                "look": room.look,
                "storey": room.storey,
            })
        })
        .collect();
    let looks: Vec<Value> =
        laid.looks.iter().map(|look| json!({ "style": look.key, "pictures": look.pictures })).collect();
    let cell_looks: Vec<i64> = (0..laid.cells.len())
        .map(|cell| laid.look_at(cell).and_then(|look| i64::try_from(look).ok()).unwrap_or(-1))
        .collect();
    let fixtures: Vec<[f64; 4]> = laid
        .fixtures
        .iter()
        .map(|fixture| [fixture.at[0], fixture.at[1], fixture.at[2], f64::from(fixture.kind.number())])
        .collect();
    let ([arrive_x, arrive_y], _) = laid.arrival();
    let [door_x, door_y] = laid.exit_door();
    let [portal_x, portal_y] = laid.portal_door();
    let torches: Vec<[f64; 4]> = laid
        .torches
        .iter()
        .map(|torch| [torch.at[0], torch.at[1], torch.at[2], f64::from(side_number(torch.wall))])
        .collect();
    let props: Vec<[f64; 5]> =
        laid.props.iter().map(|prop| [f64::from(prop.model), prop.at[0], prop.at[1], prop.at[2], prop.yaw]).collect();
    let landmarks: Vec<Value> = laid
        .landmarks
        .iter()
        .map(|placed| json!([placed.landmark.module, placed.origin[0], placed.origin[1], placed.turns]))
        .collect();
    let sights_glows = laid.spaces.iter().flat_map(|space| space.sights.glows.iter().copied());
    let chamber_glows = laid.chamber.iter().flat_map(|chamber| chamber.glows.iter().copied());
    let glows: Vec<[f64; 4]> = laid
        .landmarks
        .iter()
        .flat_map(|placed| placed.glows.iter().copied())
        .chain(sights_glows)
        .chain(chamber_glows)
        .collect();
    let stairs: Vec<Value> = laid
        .stairs
        .iter()
        .map(|stair| json!({ "upper": stair.upper, "cells": stair.cells, "top": stair.top, "bottom": stair.bottom }))
        .collect();
    let floors: Vec<f64> = (0..laid.storeys).map(dungeon::storey_floor).collect();
    let (way_in_floor, portal_floor) = (laid.floor_of(laid.way_in.cell), laid.floor_of(laid.portal.cell));
    let frames: Vec<[f64; 3]> =
        laid.frames.iter().map(|frame| [frame.cell as f64, f64::from(side_number(frame.side)), frame.height]).collect();
    let spaces: Vec<Value> = laid
        .spaces
        .iter()
        .map(|space| {
            let kind = space.kind as u8;
            let (block, entry, exit, floor) = (space.block, space.entry, space.exit, space.floor);
            let (ledges, sights) = (&space.ledges, sights_json(&space.sights));
            let crossing = space.crossing.as_ref().map(|crossing| {
                let hinges: Vec<u8> = crossing.hinges.iter().map(|&side| side_number(side)).collect();
                json!({ "kind": crossing.kind as u8, "opens": crossing.opens, "platforms": crossing.platforms,
                    "hinges": hinges, "levers": crossing.levers, "low": crossing.low })
            });
            // A Chasm's platform, with the pace the page moves it at by the room's clock (`Platform::share_at`).
            let platform = space.platform.map(|platform| {
                json!({ "after": platform.after, "from": platform.from, "to": platform.to, "half": platform.half,
                    "bottom": platform.bottom, "top": platform.top, "wait": dungeon::PLATFORM_WAIT_S,
                    "speed": dungeon::PLATFORM_SPEED_M })
            });
            json!({ "kind": kind, "block": block, "entry": entry, "exit": exit, "floor": floor, "ledges": ledges,
                "sights": sights, "crossing": crossing, "platform": platform })
        })
        .collect();
    let collapses: Vec<Value> = laid
        .collapses
        .iter()
        .map(|collapse| {
            let kind = room::dungeon_ground::breakables::Kind::falls(collapse.falls) as u8;
            let fall = collapse.fall.map(side_number);
            let (room, crushed, pillar) = (collapse.room, collapse.crushed, collapse.pillar);
            json!({ "kind": kind, "room": room, "box": collapse.struck, "fall": fall, "crushed": crushed, "pillar": pillar })
        })
        .collect();
    let murals: Vec<Value> = laid
        .murals
        .iter()
        .map(|mural| {
            let (room, cells, wall) = (mural.room, mural.cells, side_number(mural.wall));
            json!({ "room": room, "cells": cells, "wall": wall, "solid": mural.solid })
        })
        .collect();
    let statues: Vec<Value> = laid
        .statues
        .iter()
        .map(|statue| json!({ "room": statue.room, "at": statue.at, "facing": statue.facing, "solid": statue.solid }))
        .collect();
    let relics: Vec<Value> = laid
        .relics
        .iter()
        .map(|relic| json!({ "room": relic.room, "at": relic.at, "glow": relic.glow, "solid": relic.solid }))
        .collect();
    json!({
        "name": name,
        "style": style.key,
        "pictures": style.pictures,
        "looks": looks,
        "cellLooks": cell_looks,
        "cell": dungeon::CELL_M,
        "columns": laid.columns,
        "rows": laid.rows,
        "storeys": laid.storeys,
        "storeyM": dungeon::STOREY_M,
        "floors": floors,
        "stairs": stairs,
        "cells": cells,
        "ceilings": laid.ceilings,
        "rooms": rooms,
        "end": laid.end(),
        "wayIn": { "cell": laid.way_in.cell, "side": side_number(laid.way_in.side), "room": laid.way_in.room },
        "arrival": { "x": arrive_x, "y": arrive_y, "z": way_in_floor, "bearing": laid.way_in.side.opposite().bearing() },
        "exitDoor": {
            "x": door_x,
            "y": door_y,
            "z": way_in_floor,
            "width": dungeon::EXIT_WIDTH_M,
            "height": dungeon::EXIT_HEIGHT_M,
        },
        "portal": {
            "x": portal_x,
            "y": portal_y,
            "z": portal_floor,
            "side": side_number(laid.portal.side),
            "width": dungeon::EXIT_WIDTH_M,
            "height": dungeon::EXIT_HEIGHT_M,
        },
        "torches": torches,
        "torchReach": dungeon::TORCH_REACH_M,
        "fixtures": fixtures,
        "frames": frames,
        "doorway": { "half": dungeon::DOORWAY_HALF_M, "jambDepth": dungeon::JAMB_DEPTH_M, "lintel": dungeon::LINTEL_M },
        "pillars": laid.pillars,
        "pillarHalf": dungeon::PILLAR_HALF_M,
        "boxes": laid.boxes(),
        "balustrades": laid.balustrades,
        "spaces": spaces,
        "fallZones": room::fall_zones(laid),
        "collapses": collapses,
        "props": props,
        "landmarks": landmarks,
        "chamber": laid.chamber.as_ref().map(chamber_json),
        "glows": glows,
        "murals": murals,
        "statues": statues,
        "relics": relics,
    })
}

/// A hand-built chamber as JSON (crates/dungeon/src/chamber.rs): its kind's key, its room, the side its far end lies
/// on, the water over its floor (m), and its pieces, each its kind, box, the side it faces and how it stands (0 a
/// solid, also among the boxes; 1 a block a body climbs, among the climbed blocks; 2 drawn alone).
fn chamber_json(chamber: &dungeon::Chamber) -> Value {
    let pieces: Vec<Value> = chamber
        .pieces
        .iter()
        .map(|piece| {
            let stands = match piece.stands {
                dungeon::ChamberStands::Solid => 0,
                dungeon::ChamberStands::Climbed => 1,
                dungeon::ChamberStands::Drawn => 2,
            };
            json!({ "kind": piece.kind, "box": piece.bounds, "facing": side_number(piece.facing), "stands": stands })
        })
        .collect();
    json!({
        "kind": chamber.kind.key(),
        "room": chamber.room,
        "far": side_number(chamber.far),
        "water": chamber.water,
        "pieces": pieces,
    })
}

/// A great space's sights as JSON (crates/dungeon/src/sights.rs), all drawn by the page: its piers (shaft and foot
/// boxes, and each arch stub's way x, y); its colossus or null (its figure's key, height, whether it stands, and each
/// part's box, kind, share of the height from and to, the side its head points to or null standing, and the side its
/// front faces); its great braziers' boxes; its spectacle or null (a beam's middle, radius, top and foot; a falls'
/// wall's side, ends on the wall's face, top, foot and pool x, y, radius; or each cresset's fire x, y, z and wall's
/// side); and its vista or null (a lake's level and its shore's width, or a city's buildings, each its kind, footprint
/// and top).
fn sights_json(sights: &Sights) -> Value {
    let piers: Vec<Value> = sights
        .piers
        .iter()
        .map(|pier| json!({ "shaft": pier.shaft, "foot": pier.foot, "arches": pier.arches }))
        .collect();
    let colossus = sights.colossus.as_ref().map(|colossus| {
        let parts: Vec<Value> = colossus
            .parts
            .iter()
            .map(|part| {
                let kind = match part.kind {
                    PartKind::Plinth => "plinth",
                    PartKind::Legs => "legs",
                    PartKind::Body => "body",
                    PartKind::Head => "head",
                };
                let up = part.up.map(side_number);
                json!({ "box": part.solid, "kind": kind, "from": part.from, "to": part.to, "up": up,
                    "front": side_number(part.front) })
            })
            .collect();
        json!({ "figure": colossus.figure.key(), "height": colossus.height, "standing": colossus.standing,
            "parts": parts })
    });
    let spectacle = match &sights.spectacle {
        Spectacle::None => Value::Null,
        &Spectacle::Beam { at, radius, top, foot } => {
            json!({ "kind": "beam", "at": at, "radius": radius, "top": top, "foot": foot })
        }
        &Spectacle::Falls { wall, from, to, top, foot, pool } => {
            json!({ "kind": "falls", "wall": side_number(wall), "from": from, "to": to, "top": top, "foot": foot,
                "pool": pool })
        }
        Spectacle::Fires { cressets } => {
            let cressets: Vec<[f64; 4]> =
                cressets.iter().map(|&([x, y, z], wall)| [x, y, z, f64::from(side_number(wall))]).collect();
            json!({ "kind": "fires", "cressets": cressets })
        }
    };
    let vista = match &sights.vista {
        Vista::None => Value::Null,
        Vista::Lake { level } => json!({ "kind": "lake", "level": level, "shore": dungeon::SHORE_M }),
        Vista::City { buildings } => {
            let buildings: Vec<Value> = buildings
                .iter()
                .map(|&(kind, plot, top)| {
                    let kind = match kind {
                        Building::House => "house",
                        Building::Tower => "tower",
                        Building::Dome => "dome",
                        Building::Colonnade => "colonnade",
                    };
                    json!([kind, plot, top])
                })
                .collect();
            json!({ "kind": "city", "buildings": buildings })
        }
    };
    json!({ "piers": piers, "colossus": colossus, "braziers": sights.braziers, "spectacle": spectacle,
        "vista": vista })
}

/// An Elite Dungeon's encounters as JSON: each seal's kind (1 the Litany, 2 the Weighing, 3 the Ascent, 4 the
/// Holdfast), its room, its pieces (x, y, z: runes in the order they light, plates, the seal stone or the relic), its
/// pads (min x, min y, max x, max y, top, bottom), the cells its drowned floor covers and its doorways' middles; the
/// Court's anchors (x, y, z); and how near a piece's middle a player stands on it, and how far round the warded Boss
/// its slam reaches (m), as the room judges it.
fn encounters_json(plan: &room::encounter_plan::EncounterPlan) -> Value {
    let seals: Vec<Value> = plan
        .seals
        .iter()
        .map(|seal| {
            let pads: Vec<[f64; 6]> =
                seal.pads.iter().map(|pad| [pad.min_x, pad.min_y, pad.max_x, pad.max_y, pad.top, pad.bottom]).collect();
            json!({
                "kind": seal.kind as u8,
                "room": seal.room,
                "pieces": seal.pieces,
                "pads": pads,
                "drowned": seal.drowned,
                "doors": seal.doors,
            })
        })
        .collect();
    json!({
        "seals": seals,
        "anchors": plan.anchors,
        "reach": {
            "rune": room::encounters::seals::RUNE_REACH_M,
            "plate": room::encounters::seals::PLATE_REACH_M,
            "relic": room::encounter_plan::RELIC_RING_M,
            "anchor": room::encounters::court::ANCHOR_REACH_M,
            "light": room::encounters::court::LIGHT_REACH_M,
            "slam": room::encounters::court::SLAM_M,
        },
    })
}

/// The blocks a body climbs in an ask's dungeon: an Elite Dungeon's Ascents' pads, any gallery's balustrades and any
/// great space's ledges.
pub(crate) fn pads_of(text: &[u8], laid: &Dungeon) -> Vec<movement::Block> {
    let placed = serde_json::from_slice::<Asked>(text).is_ok_and(|asked| asked.place.is_some());
    let mut pads = if placed { room::encounter_plan::plan_encounters(laid).pads() } else { Vec::new() };
    pads.extend(room::climbed_blocks(laid));
    pads
}

/// What a hit breaks in `laid`, as its room stands it but in the rooms of `unbroken`: each its kind (0 a cracked wall,
/// 1 a wooden prop, 2 a pot or an urn, 3 a barrel, 4 rubble, 5 to 8 a collapse's, 9 a drawbridge's lever, 10 a
/// flood's wheel, 11 the flood risen), its box, and a prop's, a collapse's or a Crossing's space's number among the
/// layout's, in the order the snapshot's bits name them.
fn breakables_json(laid: &Dungeon, unbroken: &[usize]) -> Value {
    let ground = room::dungeon_ground::DungeonGround::of_room(laid, unbroken);
    let breakables = ground.iter().flat_map(|ground| ground.breakables());
    let laid_out = breakables
        .map(|(kind, at, prop)| prop.map_or_else(|| json!([kind as u8, at]), |prop| json!([kind as u8, at, prop])));
    Value::Array(laid_out.collect())
}

/// The rooms where nothing breaks in an ask's dungeon: an Elite Dungeon's seals' and its Court's.
pub(crate) fn unbroken_of(text: &[u8], laid: &Dungeon) -> Vec<usize> {
    let placed = serde_json::from_slice::<Asked>(text).is_ok_and(|asked| asked.place.is_some());
    let plan = placed.then(|| room::encounter_plan::plan_encounters(laid));
    room::unbroken_rooms(laid, plan.as_ref())
}

/// Why a locked node's room takes no player, in the words the page shows; None while it is open.
pub(crate) fn lock_words(locked: bool, name: &str) -> Option<String> {
    locked.then(|| format!("{name} is locked"))
}

/// Opens the room of a patrol's dungeon by its number, from the patrol's node file's text: its garrison at the patrol's
/// island band, and locked while its patrol is. Answers whether the text was a patrol's and the number one of its
/// dungeons.
pub fn open_dungeon(text: &[u8], number: usize) -> bool {
    let Ok(node) = serde_json::from_slice::<NodeFile>(text) else { return false };
    if node.kind != NodeKind::Patrol {
        return false;
    }
    let Some(room) = Room::dungeon(&node.id, number, gear::world::island_levels(&node.continent)) else { return false };
    let refusal = lock_words(node.locked, &node.name);
    keep(Opened::Land { room: Box::new(room), node: None, refusal, sent: Box::default() });
    true
}

/// A dungeon as JSON (`dungeon_json`), asked for by the JSON written at `address`, `length` bytes long: its patrol's
/// id and name and its number, an Elite Dungeon's place and name, or a seed, a style and a name.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_dungeon(address: *const u8, length: usize) -> u64 {
    // SAFETY: the caller wrote `length` bytes at `address`, in memory `reserve` handed out.
    crate::hand_over(dungeon_json(unsafe { std::slice::from_raw_parts(address, length) }).into_bytes())
}

/// Opens a patrol's dungeon's room from the patrol's node file's text written at `address`, `length` bytes long, by
/// its number; 1 if it opened, 0 if not.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_open_dungeon(address: *const u8, length: usize, number: u32) -> u32 {
    // SAFETY: the caller wrote `length` bytes at `address`, in memory `reserve` handed out.
    let text = unsafe { std::slice::from_raw_parts(address, length) };
    u32::from(usize::try_from(number).is_ok_and(|number| open_dungeon(text, number)))
}

/// A new player's number, standing before the door of the open patrol's entrance numbered `number`, facing away from
/// it; 0 when the room is no patrol, has no such entrance, is full or its node is locked.
#[unsafe(no_mangle)]
pub extern "C" fn room_join_at(number: u32) -> PlayerId {
    with_open(|opened| match opened {
        Opened::Land { room, refusal: None, .. } if !room.shifted() && !room.forest_turned() => {
            usize::try_from(number).ok().and_then(|number| room.join_at(number))
        }
        Opened::Land { .. } | Opened::Sea(_) | Opened::Fleet(_) => None,
    })
    .flatten()
    .unwrap_or(0)
}

/// Stands a player who joined before an entrance at the room's next spawn, as an ordinary join; whether one was.
#[unsafe(no_mangle)]
pub extern "C" fn room_stand_at_spawn(player: PlayerId) -> bool {
    with_open(|opened| match opened {
        Opened::Land { room, .. } => room.stand_at_spawn(player),
        Opened::Sea(_) | Opened::Fleet(_) => false,
    })
    .unwrap_or(false)
}

/// Stands a player logging back in where their character last stood in this social space; whether it did
/// (`Room::stand_where_left`).
#[unsafe(no_mangle)]
pub extern "C" fn room_stand_where_left(player: PlayerId) -> bool {
    with_open(|opened| match opened {
        Opened::Land { room, .. } => room.stand_where_left(player),
        Opened::Sea(_) | Opened::Fleet(_) => false,
    })
    .unwrap_or(false)
}

#[cfg(test)]
#[path = "dungeon_door_tests.rs"]
mod tests;
