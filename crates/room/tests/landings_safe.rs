//! A patrol zone's landing is a safe place to arrive: on continent 1's patrol zones as the bake makes them, a player
//! who stands a minute where they land, or at any of its landing zones, is never struck, and the zone's garrison
//! still stands beyond it. Its dungeons' entrances and its missions' mouths stand beside its ways, never on them, and
//! a mission's run over in another region is entered by the zone's edge facing that region.

use combat::sight::{apart, bearing, off};
use movement::Block;
use room::{EventKind, Floor, NodeKind, Room, Section};
use std::path::Path;

/// Continent 1's nodes as the bake makes them, with its city blocks and briefs.
fn nodes() -> Vec<bake::NodeFile> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let read = |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository");
    let layout = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
    let found = layout.continents.iter().find(|each| each.id == "continent-1").expect("the continent is drawn");
    let edits = land::edits::parse(&read("content/world/land/continent-1.json")).expect("its edits parse");
    let builders = bake::builders(&root).expect("the builders read");
    bake::nodes_of(found, edits, &builders).expect("the continent bakes")
}

#[test]
fn a_player_standing_where_they_land_in_a_patrol_zone_is_never_struck() {
    let patrols: Vec<bake::NodeFile> = nodes().into_iter().filter(|node| node.kind == NodeKind::Patrol).collect();
    assert!(!patrols.is_empty(), "continent 1 has patrol zones");
    for node in &patrols {
        let blocks = node.boxes.iter().map(Block::from_floats).collect();
        let section =
            Section { ring: node.ring.clone(), spawns: node.spawns.clone(), falls_kill: false, fall_zones: Vec::new() };
        let levels = gear::world::island_levels(&node.continent);
        let floor = Floor::land(node.ground.clone());
        let mut room = Room::garrisoned(floor, blocks, section, node.kind, (&node.id, levels));
        room.set_island(&node.continent);
        // Its territories' and runs' groups too, any within reach of the landing standing as the player lands.
        room.set_foe_sites(&node.foes);
        assert!(room.foes_seen().count() > 0, "{}'s garrison stands", node.id);
        assert!(node.id != "saltgrass-downs" || node.landings.len() == 3, "the Downs' three landing zones");
        let mut players = vec![room.join().expect("a player joins")];
        for landing in &node.landings {
            let player = room.join().expect("a player joins");
            assert!(room.put_player(player, landing.at[0], landing.at[1]));
            players.push(player);
        }
        for tick in 0..60 * 60 {
            room.tick();
            let struck = room.take_events().into_iter().find(|event| {
                players.contains(&event.defender) && matches!(event.kind, EventKind::Hit | EventKind::Killed)
            });
            assert!(struck.is_none(), "{}: struck where they landed at tick {tick}: {struck:?}", node.id);
        }
    }
}

/// A patrol zone's room as its node's file opens it (`room-wasm`'s `open_node`): its places, foes' sites, ways,
/// landing zones and beacons set before its patrol lays its dungeons' entrances.
fn patrol_room(node: &bake::NodeFile) -> Room {
    let blocks: Vec<Block> = node.boxes.iter().map(Block::from_floats).collect();
    let section =
        Section { ring: node.ring.clone(), spawns: node.spawns.clone(), falls_kill: false, fall_zones: Vec::new() };
    let floor = Floor::land(node.ground.clone());
    let mut room = Room::garrisoned(floor, blocks, section, node.kind, (&node.id, None));
    let place =
        |place: &bake::Place| gear::quests::Place { name: place.name.clone(), at: place.at, radius: place.radius };
    room.set_places(node.places.iter().map(place).collect());
    room.set_foe_sites(&node.foes);
    room.set_paths(node.paths.clone());
    room.set_landings(&node.landings.iter().map(|landing| landing.at).collect::<Vec<_>>());
    room.set_beacons(node.beacons.clone());
    room.start_patrol(&node.id, 0, &node.resources);
    room
}

/// How far a point lies from the nearest of a node's ways, metres, and the nearest point on it.
fn off_ways(paths: &[Vec<[f64; 2]>], at: [f64; 2]) -> (f64, [f64; 2]) {
    let on = |from: [f64; 2], to: [f64; 2]| {
        let (east, south) = (to[0] - from[0], to[1] - from[1]);
        let length = east * east + south * south;
        let share = (((at[0] - from[0]) * east + (at[1] - from[1]) * south) / length.max(1e-12)).clamp(0.0, 1.0);
        let point = [from[0] + east * share, from[1] + south * share];
        (apart(at, point), point)
    };
    let pairs = paths.iter().flat_map(|path| path.windows(2)).map(|pair| on(pair[0], pair[1]));
    pairs.fold((f64::INFINITY, at), |nearest, each| if each.0 < nearest.0 { each } else { nearest })
}

#[test]
fn a_patrol_zone_s_dungeon_entrances_stand_beside_its_ways_clear_of_them_and_of_every_box() {
    for node in nodes().iter().filter(|node| node.kind == NodeKind::Patrol) {
        let blocks: Vec<Block> = node.boxes.iter().map(Block::from_floats).collect();
        let mut room = patrol_room(node);
        // Laid as a test room lays them, so a mission's mouth, were one laid in it, is checked too.
        room.make_test();
        let mouths = gear::missions::of_node(&node.id).count();
        let laid = room.entrances().len();
        assert_eq!(
            laid,
            dungeon::PER_PATROL + mouths,
            "{}: each dungeon its entrance, each mission its mouth",
            node.id
        );
        for (number, entrance) in room.entrances().iter().enumerate() {
            let ground = node.ground.height_at(entrance.at[0], entrance.at[1]);
            let near = blocks.iter().find(|block| {
                let east = (block.min_x - entrance.at[0]).max(entrance.at[0] - block.max_x).max(0.0);
                let south = (block.min_y - entrance.at[1]).max(entrance.at[1] - block.max_y).max(0.0);
                east * east + south * south <= 64.0 && block.top > ground + 0.5 && block.bottom < ground + 2.5
            });
            assert!(near.is_none(), "{}: entrance {number} stands at {:?} by a box {near:?}", node.id, entrance.at);
            // Its facade round its door, some 9.5 m across each way, stands in no box either.
            let (door, _) = entrance.door();
            let below = node.ground.height_at(door[0], door[1]);
            let into = blocks.iter().find(|block| {
                let east = (block.min_x - door[0]).max(door[0] - block.max_x).max(0.0);
                let south = (block.min_y - door[1]).max(door[1] - block.max_y).max(0.0);
                east * east + south * south <= 100.0 && block.top > below + 0.5 && block.bottom < below + 2.5
            });
            assert!(into.is_none(), "{}: entrance {number}'s facade runs into {into:?}", node.id);
            // Off every track and footpath, its facade and all, yet seen from one: its door faces it.
            let ((door, facing), at) = (entrance.door(), [entrance.at[0], entrance.at[1]]);
            let ((away, point), (door_away, _)) = (off_ways(&node.paths, at), off_ways(&node.paths, door));
            assert!((15.0..=60.0).contains(&away) && door_away >= 15.0, "{}: entrance {number} {away} m off", node.id);
            assert!(off(facing, bearing(at, point)) < 1e-6, "{}: entrance {number} faces its way", node.id);
            let landings = node.landings.iter().map(|landing| landing.at).chain(node.spawns.iter().copied());
            let spots = node.beacons.iter().chain(&node.foes).chain(&node.resources);
            let from = |spot: [f64; 2]| apart(spot, at);
            assert!(landings.map(from).all(|apart| apart >= 60.0), "{}: entrance {number} by a landing", node.id);
            assert!(spots.copied().map(from).all(|apart| apart >= 40.0), "{}: entrance {number} by a spot", node.id);
        }
    }
}

#[test]
fn only_the_downs_node_lists_patrol_beacons_two_at_most_of_its_places() {
    for node in nodes() {
        let wanted = node.id == "saltgrass-downs";
        assert_eq!(!node.beacons.is_empty(), wanted, "{}: its brief asks for patrol tasks or not", node.id);
        if wanted {
            assert!(node.beacons.len() >= 8, "two at most places' rims: {}", node.beacons.len());
            let text = serde_json::to_string(&node).expect("the node file");
            assert!(text.contains("\"beacons\":["), "the node file carries them");
        }
    }
}

#[test]
fn each_missions_tile_lands_at_its_town_as_the_towns_own_does_and_its_mouth_is_laid_at_the_towns_gate() {
    let nodes = nodes();
    for def in gear::missions::missions().missions.iter() {
        let node = nodes.iter().find(|node| node.id == def.node).expect("the mission's town bakes");
        assert!(
            node.landings.iter().all(|landing| landing.name != def.landing),
            "{}: lands as its town's tile",
            def.id
        );
        let gate = node.pathway.unwrap_or_else(|| panic!("{}: its town has a Pathway Gate", def.id));
        let blocks: Vec<Block> = node.boxes.iter().map(Block::from_floats).collect();
        let section =
            Section { ring: node.ring.clone(), spawns: node.spawns.clone(), falls_kill: true, fall_zones: Vec::new() };
        let mut room = Room::garrisoned(Floor::land(node.ground.clone()), blocks, section, node.kind, (&node.id, None));
        room.open_pathway(gate);
        let mouth = room.place(&def.mouth).unwrap_or_else(|| panic!("{}: its mouth laid", def.id)).at;
        assert_eq!(mouth, [gate[0], gate[1]], "{}: at the gate's arch", def.id);
    }
}

#[test]
fn a_mission_run_on_another_region_s_land_is_entered_by_the_zone_s_edge_facing_that_region() {
    let nodes = nodes();
    let over = gear::missions::missions().missions.iter().filter_map(|def| Some((def, def.land.as_deref()?)));
    for (def, land) in over {
        let (here, there) = (world::regions::of_node(&def.node), world::regions::of_node(land));
        let (Some(here), Some(there)) = (here, there) else { panic!("{}: both lie in regions", def.id) };
        assert_ne!(here.name, there.name, "{}: its run is over in another region", def.id);
        let node = nodes.iter().find(|node| node.id == def.node).expect("the mission's patrol zone bakes");
        let mut room = patrol_room(node);
        room.make_test();
        let mouth = room.place(&def.mouth).unwrap_or_else(|| panic!("{}: its mouth laid", def.id)).at;
        let way = [there.centre[0] - here.centre[0], there.centre[1] - here.centre[1]];
        let corners = node.ring.len() as f64;
        let middle = node.ring.iter().fold([0.0; 2], |sum, at| [sum[0] + at[0] / corners, sum[1] + at[1] / corners]);
        let out =
            |at: [f64; 2]| ((at[0] - middle[0]) * way[0] + (at[1] - middle[1]) * way[1]) / libm::hypot(way[0], way[1]);
        let most = node.ring.iter().map(|&at| out(at)).fold(0.0, f64::max);
        assert!(
            out(mouth) >= 0.6 * most,
            "{}: its mouth {} m out toward {} of the edge's {most}",
            def.id,
            out(mouth),
            there.name
        );
    }
}
