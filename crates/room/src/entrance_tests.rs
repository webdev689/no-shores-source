//! A node's entrances as `laid` lays them, here the Saltgrass Downs' dungeons' and missions' mouths: laid the same
//! every time, keeping their distances, on dry and level ground, off its ways and beside them, their doors facing their
//! ways or else the node's middle; the models agree with the forged props and the blocks; a player joins before an
//! entrance's door.

use super::*;
use crate::Section;
use combat::sight::off;
use movement::{Block, Heights};

/// A patrol 1.6 km square round the origin with two spawns, as a patrol area is about.
fn ring() -> Vec<[f64; 2]> {
    vec![[-800.0, -800.0], [800.0, -800.0], [800.0, 800.0], [-800.0, 800.0]]
}
const SPAWNS: [[f64; 2]; 2] = [[-700.0, 700.0], [700.0, -700.0]];
/// The Downs' entrances: its dungeons', then each of its missions' mouths (`mission_tests.rs`), as a test room lays
/// them while the missions are not yet live.
const LAID: usize = dungeon::PER_PATROL + 2;
/// Its layout's twelve resource places.
const PLACES: [[f64; 2]; 12] = [
    [240.30668825470298, 274.92657407516936],
    [120.17490382013261, -540.1392550261328],
    [702.8121399581639, -192.6550051856259],
    [241.42804877210483, -228.26806202135333],
    [-476.49823901667503, 796.6503985372174],
    [737.9196465510677, -20.140786204656365],
    [-575.5514251030984, -243.22165583070932],
    [-432.8531060672184, 282.052718111117],
    [-283.3621831612753, 102.20872336529908],
    [60.3615366452774, 432.0097115916776],
    [397.73217268192843, -672.3097744788658],
    [420.62568000957094, -510.0390770115986],
];

/// Lays the Downs' dungeons' entrances as `laid` lays any node's, from the room's ring, spawns, ways and PLACES, then
/// its missions' mouths.
fn lay_downs(room: &mut Room) {
    let section = room.section.clone().expect("a section");
    let dungeons: Vec<(u32, dungeon::Style)> =
        (0..dungeon::PER_PATROL).map(|number| dungeon::of_patrol("saltgrass-downs", number)).collect();
    let dry = |x: f64, y: f64| dry(&room.floor, x, y);
    let keeps = room.keeps(&section.ring, &section.spawns, &PLACES);
    let entrances = laid("saltgrass-downs", &dungeons, &room.floor, &dry, &keeps);
    room.entrances = entrances;
    room.lay_mission_mouths("saltgrass-downs", &PLACES);
}

fn patrol(floor: Floor) -> Room {
    let mut room = Room::node(
        floor,
        Vec::new(),
        Section { ring: ring(), spawns: SPAWNS.to_vec(), falls_kill: false, fall_zones: Vec::new() },
    );
    lay_downs(&mut room);
    room.make_test();
    room
}

/// Every distance an entrance keeps, and its door facing the ring's middle.
fn keeps_its_distances(room: &Room) {
    let spots: Vec<[f64; 2]> = room.nodes().iter().map(|node| [node.x, node.y]).collect();
    for (number, entrance) in room.entrances()[..dungeon::PER_PATROL].iter().enumerate() {
        let at = [entrance.at[0], entrance.at[1]];
        assert!(reach::inside(&ring(), at[0], at[1]) && distance_to_ring(&ring(), at[0], at[1]) >= 60.0, "{at:?}");
        assert!(SPAWNS.iter().all(|&spawn| apart(spawn, at) >= 60.0), "{at:?} is clear of the spawns");
        assert!(spots.iter().all(|&spot| apart(spot, at) >= 40.0), "{at:?} is clear of the resource places");
        for other in &room.entrances()[number + 1..dungeon::PER_PATROL] {
            assert!(apart([other.at[0], other.at[1]], at) >= 300.0, "{at:?} and {:?} stand apart", other.at);
        }
        let (door, facing) = entrance.door();
        assert!(off(facing, bearing(door, [0.0, 0.0])) < 0.05, "entrance {number}'s door faces the middle");
        let (seed, style) = dungeon::of_patrol("saltgrass-downs", number);
        assert_eq!(entrance.model, crate::entrances::model_of(&style, seed), "its model is its dungeon's style's");
    }
}

#[test]
fn a_patrol_lays_its_three_entrances_the_same_every_time_keeping_their_distances() {
    let room = patrol(Floor::Flat);
    assert_eq!(room.entrances().len(), LAID);
    assert_eq!(room.entrances(), patrol(Floor::Flat).entrances());
    // Where this patrol lays them, the same on every machine: x, y, the yaw's bits, the model.
    let laid = [
        (-219.78015985926243, -86.68886922122908, 1.946495638220125, 3),
        (-91.1984168814954, -715.9114353242533, 3.8002854059612905, 2),
        (-573.2086510065137, -182.53261888435497, 1.8790836256484815, 5),
    ];
    for (entrance, (x, y, yaw, model)) in room.entrances().iter().zip(laid) {
        assert_eq!(
            [entrance.at[0].to_bits(), entrance.at[1].to_bits(), entrance.yaw.to_bits()],
            [f64::to_bits(x), f64::to_bits(y), f64::to_bits(yaw)]
        );
        assert_eq!(entrance.model, model);
    }
    keeps_its_distances(&room);
    assert!(
        Room::node(
            Floor::Flat,
            Vec::new(),
            Section { ring: ring(), spawns: SPAWNS.to_vec(), falls_kill: false, fall_zones: Vec::new() }
        )
        .entrances()
        .is_empty()
    );
}

/// The patrol's land in cells of 100 m: sea (below 0 m) over its western half, then ground at 2 m that climbs a cliff
/// to 20 m between x 250 m and 350 m.
fn coast() -> Heights {
    let heights = (0..16 * 16)
        .map(|cell| {
            let x = -800.0 + (cell % 16) as f64 * 100.0 + 50.0;
            Some(if x < 0.0 {
                -5.0
            } else if x > 250.0 {
                20.0
            } else {
                2.0
            })
        })
        .collect();
    Heights::new(-800.0, -800.0, 100.0, 16, 16, heights).expect("a grid")
}

#[test]
fn an_entrance_stands_on_dry_level_ground() {
    let floor = coast();
    let dungeons: Vec<_> =
        (0..dungeon::PER_PATROL).map(|number| dungeon::of_patrol("saltgrass-downs", number)).collect();
    let dry = |x, y| floor.height_at(x, y) >= 0.0;
    let ring = ring();
    let keeps = Keeps {
        blocks: &[],
        ring: &ring,
        landings: SPAWNS.to_vec(),
        spots: Vec::new(),
        ways: &[],
        laid: Vec::new(),
        toward: None,
    };
    let entrances = laid("saltgrass-downs", &dungeons, &floor, &dry, &keeps);
    assert!(!entrances.is_empty(), "the dry land takes some");
    for entrance in &entrances {
        let [x, y, z] = entrance.at;
        assert!(z >= 0.0 && x > 0.0, "{:?} is above the sea", entrance.at);
        assert!(level(&floor, x, y), "{:?} is level", entrance.at);
        assert_eq!(z.to_bits(), floor.height_at(x, y).to_bits());
    }
    assert!(!level(&floor, 300.0, 0.0), "the cliff is not level");
}

#[test]
fn a_player_joins_before_an_entrances_door_facing_away_from_it() {
    let mut room = patrol(Floor::Flat);
    for number in 0..LAID {
        let player = room.join_at(number).expect("an entrance and room for a player");
        let body = room.players[&player].fighter.body;
        let (door, facing) = room.entrances()[number].door();
        assert!((apart(door, [body.x, body.y]) - BEFORE_DOOR_M).abs() < 1e-9, "1.5 m before the door");
        assert!(off(bearing(door, [body.x, body.y]), facing) < 1e-9, "out of the door's face");
        assert!((body.facing - facing).abs() < 1e-12, "facing away from the door");
    }
    assert_eq!(room.join_at(LAID), None, "no such entrance");
    let mut plain = Room::node(
        Floor::Flat,
        Vec::new(),
        Section { ring: ring(), spawns: SPAWNS.to_vec(), falls_kill: false, fall_zones: Vec::new() },
    );
    assert_eq!(plain.join_at(0), None, "no patrol, no entrance");
}

#[test]
fn a_player_joined_before_an_entrance_may_be_stood_at_the_next_spawn_as_a_join_stands_them() {
    let mut room = patrol(Floor::Flat);
    let first = room.join().expect("room for a player");
    let at_door = room.join_at(0).expect("an entrance");
    assert!(room.stand_at_spawn(at_door));
    let [one, two] = [first, at_door].map(|player| room.players[&player].fighter.body);
    assert_eq!([one.x, one.y], SPAWNS[0], "the first join stands at the first spawn");
    assert_eq!([two.x, two.y], SPAWNS[1], "and the one stood out of the door at the next");
    assert!(!room.stand_at_spawn(at_door + 1), "no such player");
    let third = room.join().expect("room for a player");
    let body = room.players[&third].fighter.body;
    assert_eq!([body.x, body.y], SPAWNS[0], "the turn goes on from there");
}

/// A content file's JSON.
fn content(path: &str) -> serde_json::Value {
    let file = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../content").join(path);
    serde_json::from_str(&std::fs::read_to_string(file).expect("the content file")).expect("its JSON")
}

#[test]
fn the_entrance_models_are_the_forged_props_doors() {
    let props = content("forged/props.json");
    let near = |first: f64, second: &serde_json::Value| (first - second.as_f64().expect("a number")).abs() < 1e-9;
    for model in MODELS {
        let prop = &props[model.id.to_string()];
        let door = &prop["doors"][0];
        for (corner, name) in model.door.iter().zip(["a", "b", "c"]) {
            assert!(
                corner.iter().zip(door[name].as_array().expect("a corner")).all(|(own, theirs)| near(*own, theirs))
            );
        }
        let normal = door["n"].as_array().expect("a normal");
        assert!(model.normal.iter().zip(normal).all(|(own, theirs)| near(*own, theirs)), "{}'s normal", model.id);
        // Its lift stands its lowest point on the ground, to within 5 cm.
        let low = prop["min"][1].as_f64().expect("its lowest point");
        assert!((model.lift + low).abs() < 0.05, "{} stands {} up over a foot {low} down", model.id, model.lift);
    }
}

#[test]
fn every_style_lays_entrances_of_its_own_kind_each_a_model_with_a_door() {
    use crate::entrances::{MODELS, model_of};
    for style in dungeon::STYLES {
        let caves = matches!(style.key, "caverns" | "mines");
        for &id in style.entrances {
            assert!(MODELS.iter().any(|model| model.id == u32::from(id)), "{} {id} has a door", style.key);
            assert_eq!([43603, 43604].contains(&id), caves, "{}: a cave mouth only for a cave or a mine", style.key);
        }
        let drawn: std::collections::BTreeSet<u32> = (0..64).map(|seed| MODELS[model_of(&style, seed)].id).collect();
        let own: std::collections::BTreeSet<u32> = style.entrances.iter().map(|&id| u32::from(id)).collect();
        assert_eq!(drawn, own, "{} draws each of its own", style.key);
    }
}

#[test]
fn an_elite_dungeons_node_lays_one_entrance_of_its_style_and_is_joined_before_it() {
    let mut room = Room::node(
        Floor::Flat,
        Vec::new(),
        Section { ring: ring(), spawns: SPAWNS.to_vec(), falls_kill: false, fall_zones: Vec::new() },
    );
    room.lay_elite_entrance("krakens-grotto");
    assert_eq!(room.entrances().len(), 1);
    let (seed, style) = crate::elite_laid("krakens-grotto").expect("an Elite Dungeon");
    assert_eq!(room.entrances()[0].model, crate::entrances::model_of(&style, seed));
    assert!([4, 5].contains(&room.entrances()[0].model), "the caverns': a cave mouth");
    assert!(room.join_at(0).is_some());
    assert!(room.join_at(1).is_none());
    let mut patrol_land = Room::node(
        Floor::Flat,
        Vec::new(),
        Section { ring: ring(), spawns: SPAWNS.to_vec(), falls_kill: false, fall_zones: Vec::new() },
    );
    patrol_land.lay_elite_entrance("saltgrass-downs");
    assert!(patrol_land.entrances().is_empty(), "a patrol is no Elite Dungeon");
}

#[test]
fn each_entrance_models_door_is_the_forged_props_own_as_the_page_reads_it() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let text = std::fs::read_to_string(root.join("content/forged/props.json")).expect("the forged props");
    let props: serde_json::Value = serde_json::from_str(&text).expect("they parse");
    let point = |value: &serde_json::Value| -> [f64; 3] {
        let at = |index: usize| value[index].as_f64().expect("a number");
        [at(0), at(1), at(2)]
    };
    for model in &super::MODELS {
        let door = &props[model.id.to_string()]["doors"][0];
        assert!(!door.is_null(), "{}: the props hold its door", model.id);
        // The page stands a body before the door from its first and third corners and its way out (`beforeDoor`).
        assert_eq!([point(&door["a"]), point(&door["b"]), point(&door["c"])], model.door, "{}: its quad", model.id);
        assert_eq!(point(&door["n"]), model.normal, "{}: the way it faces", model.id);
    }
}

/// Two ways across the patrol from west to east, one bending north at its middle.
fn ways() -> Vec<Vec<[f64; 2]>> {
    vec![vec![[-700.0, -300.0], [700.0, -300.0]], vec![[-700.0, 300.0], [0.0, 350.0], [700.0, 300.0]]]
}

/// The node with `ways`, set before its entrances are laid as a node's file sets them.
fn patrol_by(ways: Vec<Vec<[f64; 2]>>) -> Room {
    let mut room = Room::node(
        Floor::Flat,
        Vec::new(),
        Section { ring: ring(), spawns: SPAWNS.to_vec(), falls_kill: false, fall_zones: Vec::new() },
    );
    room.set_paths(ways);
    lay_downs(&mut room);
    room.make_test();
    room
}

#[test]
fn a_patrol_with_ways_stands_each_entrance_beside_one_off_it_its_door_facing_it() {
    let room = patrol_by(ways());
    assert_eq!(room.entrances().len(), LAID);
    assert_eq!(room.entrances(), patrol_by(ways()).entrances(), "the same every time");
    for entrance in room.entrances() {
        let at = [entrance.at[0], entrance.at[1]];
        let (door, facing) = entrance.door();
        let (point, away) = nearest_way(&ways(), at).expect("a way");
        assert!((15.0..=60.0).contains(&away), "{at:?} stands {away} m off its way");
        assert!(nearest_way(&ways(), door).expect("a way").1 >= 15.0, "{at:?}'s door is off the ways");
        assert!(off(facing, bearing(at, point)) < 1e-9, "{at:?}'s door faces its way");
    }
}

#[test]
fn a_patrol_whose_ways_leave_too_little_room_beside_them_lays_the_rest_in_the_ring_still_off_them() {
    // One way along the ring's southern edge: beside it, 60 m inside the ring, only a strip 10 m deep, room for five.
    let edge = vec![vec![[-790.0, 790.0], [790.0, 790.0]]];
    let room = patrol_by(edge.clone());
    assert_eq!(room.entrances().len(), LAID, "each dungeon its entrance all the same, and each mission's mouth");
    for entrance in room.entrances() {
        let at = [entrance.at[0], entrance.at[1]];
        assert!(nearest_way(&edge, at).expect("a way").1 >= 15.0, "{at:?} is off the way");
        assert!(nearest_way(&edge, entrance.door().0).expect("a way").1 >= 15.0, "and its door");
    }
}

#[test]
fn an_entrances_facade_stands_clear_of_every_box_round_its_door_up_to_its_height() {
    // Walls running out from each way every 24 m: between two, an entrance's point stands 8 m clear of both where its
    // facade, 10 m round its door, does not. Then arches over a body's head, which a facade's towers would run into.
    for (bottom, top) in [(0.0, 3.0), (3.0, 6.0)] {
        let walls: Vec<Block> = (0..60)
            .flat_map(|step| [-300.0, 325.0].map(|y| (-708.0 + f64::from(step) * 24.0, y)))
            .map(|(x, y)| Block { min_x: x - 0.5, min_y: y - 70.0, max_x: x + 0.5, max_y: y + 70.0, top, bottom })
            .collect();
        let section = Section { ring: ring(), spawns: SPAWNS.to_vec(), falls_kill: false, fall_zones: Vec::new() };
        let mut room = Room::node(Floor::Flat, walls.clone(), section);
        room.set_paths(ways());
        lay_downs(&mut room);
        room.make_test();
        assert!(!room.entrances().is_empty());
        for entrance in room.entrances() {
            let ([x, y], _) = entrance.door();
            let from_wall = |wall: &Block| {
                let east = (wall.min_x - x).max(x - wall.max_x).max(0.0);
                let south = (wall.min_y - y).max(y - wall.max_y).max(0.0);
                (east * east + south * south).sqrt()
            };
            let near = walls.iter().map(from_wall).fold(f64::MAX, f64::min);
            assert!(near >= 10.0, "{:?}'s facade stands {near} m from a box {bottom} m up", entrance.at);
        }
    }
}

#[test]
fn the_walk_from_a_door_to_its_way_crosses_no_box_and_no_water() {
    let dry = |_: f64, _: f64| true;
    let wall = Block { min_x: 9.0, min_y: -5.0, max_x: 11.0, max_y: 5.0, top: 3.0, bottom: 0.0 };
    assert!(walked(&Floor::Flat, &dry, &[], [0.0, 0.0], [20.0, 0.0]), "open ground");
    assert!(!walked(&Floor::Flat, &dry, &[wall], [0.0, 0.0], [20.0, 0.0]), "a wall across it");
    assert!(walked(&Floor::Flat, &dry, &[wall], [0.0, 10.0], [20.0, 10.0]), "a wall beside it");
    let roof = Block { bottom: 3.0, top: 3.5, ..wall };
    assert!(walked(&Floor::Flat, &dry, &[roof], [0.0, 0.0], [20.0, 0.0]), "a roof over it");
    let stream = |x: f64, _: f64| !(5.0..7.0).contains(&x);
    assert!(!walked(&Floor::Flat, &stream, &[], [0.0, 0.0], [20.0, 0.0]), "a stream across it");
    // A fence and a brook narrower than a stride, standing between where a sampled walk would look.
    let fence = Block { min_x: 10.5, max_x: 11.3, ..wall };
    assert!(!walked(&Floor::Flat, &dry, &[fence], [0.0, 0.0], [20.0, 0.0]), "a fence across it");
    let brook = |x: f64, _: f64| !(10.6..11.2).contains(&x);
    assert!(!walked(&Floor::Flat, &brook, &[], [0.0, 0.0], [20.0, 0.0]), "a brook across it");
}

/// Each cave mouth a layout stands opens toward its way: its yaw turned by its model's door normal (`MODELS`), as an
/// entrance's door is, bears where the way comes in, whichever mouth it draws.
#[test]
fn a_layout_s_cave_mouth_opens_toward_its_way() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let book = bake::builders(&root).expect("the builders").book;
    let land = land::grid::Grid::new(20, 20, -500.0, -500.0, 50.0).like(10.0);
    let coast = land.like(land::relief::COAST_REACH_M);
    let edits = land::edits::Edits::default();
    let ground = land::ground::Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &edits, 1);
    let area = layout::areas::Area {
        kind: layout::brief::AreaKind::Cave,
        name: String::new(),
        at: [0.0, 0.0],
        radius: 30.0,
        leads_to: None,
        crosses: false,
    };
    let mut seen = std::collections::BTreeSet::new();
    for seed in 0..40_u32 {
        let (sine, cosine) = land::exact::sin_cos(f64::from(seed) * 0.7);
        let toward = [sine, -cosine];
        let mut seating = layout::seat::Seating::default();
        let mut kit = layout::pieces::Kit { ground: &ground, book: &book, seed, draws: 0, into: &mut seating };
        layout::pieces_land::cave(&mut kit, &area, toward);
        let mouth = seating.props.first().expect("its mouth stands first");
        let model = MODELS.iter().find(|model| model.id == mouth.model).expect("a mouth the entrances know");
        seen.insert(mouth.model);
        let door = mouth.yaw.to_radians() + libm::atan2(model.normal[0], model.normal[2]);
        let way = bearing([0.0, 0.0], toward);
        let off = (door - way).rem_euclid(std::f64::consts::TAU);
        let off = off.min(std::f64::consts::TAU - off);
        assert!(off < 0.01, "mouth {} at yaw {:.1} opens {:.2} rad off its way", mouth.model, mouth.yaw, off);
    }
    assert_eq!(seen.len(), 3, "every mouth model is drawn: {seen:?}");
}
