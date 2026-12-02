//! The ruined cities on the real world: which cities the planner ruins, a port city's plan as it was before ruins
//! were laid, and a ruin's plan, laid on its city's own site and cells, the same every time.

use city::solids::{Material, Shape};
use city::{Plan, plan_as};
use std::path::Path;

fn read(path: &str) -> String {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../content/world");
    std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository")
}

/// A continent's land as generated, before any city's pads, and its city.
fn land_of(continent_id: &str) -> (land::landmass::Landmass, land::sites::City) {
    let layout = world::layout::parse(&read("layout.json")).expect("the layout parses");
    let continent = layout.continents.iter().find(|continent| continent.id == continent_id).expect("in the layout");
    let edits = land::edits::parse(&read(&format!("land/{continent_id}.json"))).expect("the edits parse");
    let landmass = land::landmass::generate(continent, edits).expect("the continent generates");
    let city = landmass.edits.city.clone().expect("it has a city");
    (landmass, city)
}

/// FNV-1a over the plan as JSON, leaving out what only a ruin has: its last two fields.
fn fingerprint(plan: &Plan) -> String {
    let whole = serde_json::to_string(plan).expect("a plan serialises");
    let text = format!("{}}}", &whole[..whole.rfind(",\"ruined\":").expect("a plan says whether it is ruined")]);
    let hash = text
        .bytes()
        .fold(0xcbf2_9ce4_8422_2325_u64, |hash, byte| (hash ^ u64::from(byte)).wrapping_mul(0x100_0000_01b3));
    format!("{hash:016x}")
}

#[test]
fn of_the_nine_cities_only_the_port_cities_stand() {
    let layout = world::layout::parse(&read("layout.json")).expect("the layout parses");
    let mut ruined = Vec::new();
    for continent in &layout.continents {
        let edits = land::edits::parse(&read(&format!("land/{}.json", continent.id))).expect("the edits parse");
        let city = edits.city.expect("every continent has a city");
        assert_eq!(city::ruins::is_ruined(&city.id), !world::ports::is_main_port(&city.id), "{}", city.id);
        if city::ruins::is_ruined(&city.id) {
            ruined.push(city.id);
        }
    }
    ruined.sort();
    assert_eq!(ruined, ["cairnwatch", "elmhaven", "fenhallow", "goldreach", "mistfall", "windmere"]);
}

#[test]
fn overlook_is_planned_as_it_was() {
    let (mut landmass, _) = land_of("continent-1");
    let plan = city::settle(&mut landmass, &city::rmb::Blocks::default()).expect("plans").expect("a city");
    assert!(!plan.ruined && plan.wrecks.is_empty());
    assert_eq!(plan.name, "Overlook");
    assert!(!plan.social.stations.is_empty(), "a port city keeps its counters");
    assert!(plan.social.board.is_some(), "Overlook's hub holds the bounty board");
    let mail = plan.social.stations.iter().filter(|station| station.kind == city::stations::StationKind::Mail);
    assert_eq!(mail.count(), 1, "and the mail counter");
    let cabinet =
        plan.social.stations.iter().filter(|station| station.kind == city::stations::StationKind::Cabinetmaker);
    assert_eq!(cabinet.count(), 1, "and the Cabinetmaker's");
    let angler = plan.social.stations.iter().filter(|station| station.kind == city::stations::StationKind::Angler);
    assert_eq!(angler.count(), 1, "and the Angler's");
    // The plan with its hub's bounty board, mail counter, Cabinetmaker's and Angler's counters and homes, pinned: a
    // port city's plan must not change with the ruins.
    assert_eq!(fingerprint(&plan), "5e0edd6a44694668");
}

#[test]
fn a_ruin_keeps_its_site_and_breaks_what_stands_on_it() {
    let (landmass, city) = land_of("continent-6");
    let blocks = city::rmb::Blocks::default();
    let ruin = plan_as(&city, &landmass.surface, &blocks, true).expect("the ruin plans");
    let port = plan_as(&city, &landmass.surface, &blocks, false).expect("the port plans");
    // Its site and plan by the same rules: the land, its nodes and the plaza's floor stand where they were.
    assert_eq!(ruin.cells, port.cells);
    assert_eq!(ruin.pads, port.pads);
    assert_eq!((&ruin.gates, ruin.harbour, ruin.centre), (&port.gates, port.harbour, port.centre));
    assert_eq!(
        (ruin.social.bounds, &ruin.social.ring, &ruin.social.spawns),
        (port.social.bounds, &port.social.ring, &port.social.spawns)
    );
    assert_eq!(ruin.name, "Ruins of Mistfall");
    assert!(ruin.ruined && ruin.social.stations.is_empty(), "no one keeps a counter");
    assert!(ruin.lights.is_empty() && port.lights.is_empty(), "only Overlook is lit at night, and no ruin");
    // The landmark broken to what it keeps over the platform, its light out.
    // Its stone, not the crystal crowning it (`a_ruin_is_overtaken_by_the_lattices_crystal_and_its_plaza_kept_clear`).
    let top = |plan: &Plan| {
        plan.landmark
            .iter()
            .filter(|solid| solid.material != Material::Crystal)
            .map(|solid| solid.at[2] + solid.size[2])
            .fold(f64::MIN, f64::max)
    };
    let level = port.social.level;
    assert!(
        (top(&ruin) - (level + (top(&port) - level) * city::ruins::LANDMARK_KEPT)).abs() < 1e-6,
        "{} of {}",
        top(&ruin),
        top(&port)
    );
    assert!(ruin.landmark.iter().all(|solid| solid.material != Material::Glow));
    // No tower keeps its roof; the breaches and the ways are heaped with rubble.
    assert!(port.works.iter().any(|solid| solid.material == Material::Roof));
    assert!(!ruin.works.iter().any(|solid| solid.material == Material::Roof));
    let heaps = ruin.works.iter().filter(|solid| solid.material == Material::Rubble).count();
    // A wall piece is a stone block at least the wall's height: taller where the ground under it rises.
    let wall = port
        .works
        .iter()
        .filter(|solid| solid.material == Material::Stone && solid.shape == Shape::Block && solid.size[2] >= 18.0)
        .count();
    assert!(heaps >= wall / 3 + ruin.gates.len(), "{heaps} heaps for {wall} pieces");
    assert!(!port.works.iter().any(|solid| solid.material == Material::Rubble));
    // The piers broken off: each of the ruin's is shorter than the port's.
    let piers = |plan: &Plan| -> Vec<f64> {
        plan.works.iter().filter(|solid| solid.material == Material::Timber).map(|solid| solid.size[1]).collect()
    };
    let (broken, whole) = (piers(&ruin), piers(&port));
    assert_eq!(broken.len(), whole.len());
    assert!(broken.iter().zip(&whole).all(|(broken, whole)| *broken > 0.0 && broken < whole));
    // Two wrecks, a Sloop and a Schooner, heeled, settled in deep water.
    let ships: Vec<_> = ruin.wrecks.iter().map(|wreck| serde_json::to_string(&wreck.ship).expect("names")).collect();
    assert_eq!(ships, ["\"sloop\"", "\"schooner\""]);
    for wreck in &ruin.wrecks {
        assert!((wreck.heel.abs() - city::ruins::WRECK_HEEL).abs() < 1e-12);
        assert!(
            landmass.surface.height_at(wreck.at[0], wreck.at[1]) < -4.0,
            "{:?} lies in the harbour's water",
            wreck.at
        );
    }
    assert!(ruin.works.iter().all(|solid| !matches!(solid.shape, Shape::Arch { .. })), "every gate breached");
    // The same every time, and pinned, so every machine lays the same ruin.
    assert_eq!(ruin, plan_as(&city, &landmass.surface, &blocks, true).expect("the ruin plans again"));
    // Less its crystal, the ruin's plan is pinned apart: the crystal is all the Lattice adds to it.
    let mut bare = ruin.clone();
    bare.landmark.retain(|solid| solid.material != Material::Crystal);
    bare.works.retain(|solid| solid.material != Material::Crystal);
    assert_eq!(fingerprint(&bare), "99480e5e99759ea5");
    assert_eq!(fingerprint(&ruin), "fb749be070bccdbf");
}

#[test]
fn a_ruin_is_overtaken_by_the_lattices_crystal_and_its_plaza_kept_clear() {
    let (landmass, city) = land_of("continent-6");
    let blocks = city::rmb::Blocks::default();
    let ruin = plan_as(&city, &landmass.surface, &blocks, true).expect("the ruin plans");
    let port = plan_as(&city, &landmass.surface, &blocks, false).expect("the port plans");
    let crystal = |solids: &[city::solids::Solid]| {
        solids.iter().filter(|solid| solid.material == Material::Crystal).copied().collect::<Vec<_>>()
    };
    assert!(crystal(&port.landmark).is_empty() && crystal(&port.works).is_empty(), "a port city is untouched");
    // The landmark crowned: its tallest spire reaches back toward the height the landmark had.
    let top = |solids: &[city::solids::Solid]| solids.iter().map(|solid| solid.bounds()[5]).fold(f64::MIN, f64::max);
    let level = port.social.level;
    let (had, kept) = (
        top(&port.landmark),
        top(&ruin.landmark.iter().filter(|solid| solid.material != Material::Crystal).copied().collect::<Vec<_>>()),
    );
    let crown = crystal(&ruin.landmark);
    assert!(crown.len() >= 15, "{} spires in the crown", crown.len());
    let reached = top(&crown);
    assert!(reached > kept + 0.7 * (had - kept) && reached <= had, "{reached} of {kept} to {had}");
    assert!(crown.iter().all(|solid| solid.at[2] > level + 0.5 * (kept - level)), "the crown grows from the break");
    // The rubble of the ways and the breaches crusted with small shards, none in the plaza's window.
    let shards = crystal(&ruin.works);
    let heaps = ruin.works.iter().filter(|solid| solid.material == Material::Rubble).count();
    assert!(shards.len() >= 2 * heaps, "{} shards on {heaps} heaps", shards.len());
    assert!(shards.iter().all(|solid| solid.size[2] <= 3.0), "small shards");
    let [west, north, east, south] = ruin.social.bounds;
    let window = [west - 110.0, north - 110.0, east + 110.0, south + 110.0];
    for shard in &shards {
        let [low_x, low_y, high_x, high_y, ..] = shard.bounds();
        assert!(
            high_x <= window[0] || low_x >= window[2] || high_y <= window[1] || low_y >= window[3],
            "{:?} lies in the plaza's window",
            shard.at
        );
    }
}

#[test]
fn every_ruins_crown_stands_on_what_its_landmark_kept() {
    let layout = world::layout::parse(&read("layout.json")).expect("the layout parses");
    for continent in &layout.continents {
        let edits = land::edits::parse(&read(&format!("land/{}.json", continent.id))).expect("the edits parse");
        let Some(city) = edits.city.clone() else { continue };
        if !city::ruins::is_ruined(&city.id) {
            continue;
        }
        let landmass = land::landmass::generate(continent, edits).expect("the continent generates");
        let ruin = plan_as(&city, &landmass.surface, &city::rmb::Blocks::default(), true).expect("the ruin plans");
        let (crystal, kept): (Vec<&city::solids::Solid>, Vec<&city::solids::Solid>) =
            ruin.landmark.iter().partition(|solid| solid.material == Material::Crystal);
        let bodies: Vec<_> =
            crystal.iter().filter(|solid| matches!(solid.shape, Shape::Column { top, .. } if top > 0.0)).collect();
        assert!(bodies.len() >= 15, "{}: {} spires", city.id, bodies.len());
        for body in bodies {
            // its foot within a kept solid's top, in that solid's own frame as it stands turned and leaning
            let on = kept.iter().any(|solid| {
                let own = own_point(solid, body.at);
                own[0].abs() <= solid.size[0] / 2.0 + 1e-6
                    && own[1].abs() <= solid.size[1] / 2.0 + 1e-6
                    && (own[2] - solid.size[2]).abs() < 0.01
            });
            assert!(on, "{}: a spire's foot at {:?} stands on nothing kept", city.id, body.at);
        }
    }
}

/// A world point in a solid's own frame: the inverse of `Solid::place` (turned, leaned toward its +y, rolled).
fn own_point(solid: &city::solids::Solid, point: [f64; 3]) -> [f64; 3] {
    let (east, south, up) = (point[0] - solid.at[0], point[1] - solid.at[1], point[2] - solid.at[2]);
    let (sine, cosine) = (libm::sin(solid.turn), libm::cos(solid.turn));
    let (x, y) = (east * cosine + south * sine, -east * sine + south * cosine);
    let (lean_sine, lean_cosine) = (libm::sin(solid.lean), libm::cos(solid.lean));
    let (y, z) = (y * lean_cosine - up * lean_sine, y * lean_sine + up * lean_cosine);
    let (roll_sine, roll_cosine) = (libm::sin(solid.roll), libm::cos(solid.roll));
    [x * roll_cosine - z * roll_sine, y, x * roll_sine + z * roll_cosine]
}
