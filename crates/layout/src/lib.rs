//! Each patrol area's and instance's layout, planned from its claim on the land by the same rules on the server and
//! in every browser. A patrol area is a loop of areas round its landing (a hamlet, a farm, a ruin, a keep on the
//! heights), joined by tracks and footpaths, with a gate at its edge into each instance of its side; an instance runs
//! from its entrance, by way of its areas, to the arena it ends in. The section a body may walk is traced round what
//! the layout holds, so it follows the land.

pub mod areas;
pub mod basins;
pub mod book;
pub mod brief;
pub mod carve;
pub mod caverns;
mod clearing;
mod climbs;
pub mod collide;
pub mod compose;
pub mod dressing;
pub mod explore_hub;
pub mod field;
pub mod forest;
pub mod halls;
mod hamlets;
pub mod heights;
pub mod interiors;
pub mod ledges;
pub mod masses;
pub mod modules;
pub mod paths;
pub mod pieces;
pub mod pieces_coast;
pub mod pieces_harbour;
pub mod pieces_land;
pub mod plantings;
pub mod ring;
pub mod rocks;
pub mod seat;
pub mod settle;
pub mod sites;
pub mod skyline;
pub mod spaces;
mod spawns;
pub mod walked_ground;
pub mod works;

use crate::areas::Area;
use crate::book::Book;
use crate::brief::{AreaKind, Brief};
use crate::field::{CELL_M, Field, distance};
use crate::paths::{Path, Tier};
use crate::seat::{Seating, hub};
use land::exact::seed_of;
use land::ground::Ground;
use land::sites::{Node, NodeKind};
use serde::Serialize;

/// How far past its claim a layout reads the land, metres, and how far for its river and its decks past the edge, a
/// whole number of cells further, so the two grids' cells lie alike.
const MARGIN_M: f64 = 40.0;
const WIDE_MARGIN_M: f64 = MARGIN_M + 52.0 * CELL_M;

/// Another node a layout leads to or comes from: its id and the middle of its claim.
#[derive(Debug, Clone, PartialEq)]
pub struct Link {
    pub id: String,
    pub towards: [f64; 2],
}

/// A node's layout.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Layout {
    pub id: String,
    pub kind: NodeKind,
    pub name: String,
    pub theme: String,
    /// The section a body may walk, metres east and south, and the spawns a player lands and respawns at.
    pub ring: Vec<[f64; 2]>,
    /// The ring round its floor alone, the foot of its cliffs, without the open ground walked to past it
    /// (`ring::section`): its talus and its cliff tops' ruins follow it.
    #[serde(skip)]
    pub cliffs: Vec<[f64; 2]>,
    pub spawns: Vec<[f64; 2]>,
    pub areas: Vec<Area>,
    pub paths: Vec<Path>,
    pub sites: Vec<sites::Site>,
    /// The stone its cliffs and rubble wear where it is not its climate's.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stone: Option<String>,
    #[serde(flatten)]
    pub seating: Seating,
    /// How the layout carves its land.
    pub sculpt: land::sculpts::Sculpt,
    /// Each of its areas' basins, as its sculpt was carved from them.
    #[serde(skip)]
    pub basins: Vec<basins::Basin>,
    /// What a body runs into, once the layout is laid on the ground: west, north, east, south, top and bottom.
    pub boxes: Vec<collide::Box3>,
    /// The kinds of its climate's nature it plants, and where.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub plantings: Vec<plantings::Planting>,
    /// Its spaces and the connections between them.
    pub map: spaces::Map,
    /// An explore hub's town, what the page and the bake take of it past its seating (`explore_hub`).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hub: Option<explore_hub::Hub>,
}

/// A claim's ring in world metres.
fn claim_of(node: &Node) -> Vec<[f64; 2]> {
    node.ring.iter().map(|point| [point.x as f64, point.y as f64]).collect()
}

/// The middle of a node's claim.
#[must_use]
pub fn middle_of(node: &Node) -> [f64; 2] {
    let ring = claim_of(node);
    let count = ring.len().max(1) as f64;
    let (x, y) = ring.iter().fold((0.0, 0.0), |(x, y), point| (x + point[0], y + point[1]));
    [x / count, y / count]
}

/// Plans a node's layout on the ground from its brief: for a patrol area, `links` are the instances its gates lead
/// to; for an instance, the patrol area it is entered from. `biome` is its landmass's, which sets how high its massif
/// stands and the shape of its outcrops where its brief names none. `avoid` are the other nodes' claims, which its
/// river past its edge keeps clear of.
#[must_use]
pub fn plan(
    node: &Node,
    ground: &Ground,
    brief: &Brief,
    links: &[Link],
    book: &Book,
    biome: Option<&str>,
    avoid: &[Vec<[f64; 2]>],
) -> Layout {
    let (rise, shape) = (carve::rise_of(biome), carve::shape_of(brief, biome));
    let seed = seed_of(0x1A70, &node.id);
    let field = Field::read(ground, &claim_of(node), MARGIN_M);
    let patrol = node.kind == NodeKind::Patrol;
    let areas = areas::place_areas(node, &field, brief, links, seed);
    let moduled = modules::standing(&areas, brief.heights);
    let joins = paths::links(&areas, patrol);
    let look = biome.and_then(town::looks::Look::of_biome).unwrap_or(town::looks::Look::Temperate);
    let levels = heights::levels(&areas, brief);
    let heights = brief.heights.then_some((rise, &levels[..], seed));
    let mut seating = compose::stand(&areas, (&joins, &moduled), book, (ground, &field), (look, heights));
    let mut buildings = std::mem::take(&mut seating.buildings);
    let mut kit = pieces::Kit { ground, book, seed: seed ^ 0x400D, draws: 0, into: &mut seating };
    for building in &mut buildings {
        if let Some(built) = interiors::build(&mut kit, building, book) {
            kit.into.rooms.extend(built.solids);
            kit.into.walls.extend(built.boxes);
        }
    }
    seating.buildings = buildings;
    let mut kit = pieces::Kit { ground, book, seed, draws: 0, into: &mut seating };
    let heart = areas.iter().fold([0.0, 0.0], |sum, area| [sum[0] + area.at[0], sum[1] + area.at[1]]);
    let heart = [heart[0] / areas.len().max(1) as f64, heart[1] / areas.len().max(1) as f64];
    for (number, (area, &module)) in areas.iter().zip(&moduled).enumerate() {
        let linked = area.leads_to.as_ref().and_then(|id| links.iter().find(|link| &link.id == id));
        // A cave's mouth faces the way its first path comes in by.
        let way_in =
            (area.kind == AreaKind::Cave).then(|| compose::neighbours(&areas, &joins, number).first().copied());
        let toward =
            unit(linked.map(|link| link.towards).or(way_in.flatten()).unwrap_or(heart), area.at, field.seaward);
        if module {
            modules::seat(&mut kit, area, toward);
        } else {
            pieces::build(&mut kit, area, toward, field.seaward);
        }
    }
    // A module's area is reached at its first socket (a gate, a stair's foot), not through its walls to its middle; a
    // quay or a fort from the strand behind it; a village's on its street.
    let hubs: Vec<[f64; 2]> = areas
        .iter()
        .zip(&moduled)
        .map(|(area, &module)| match (module, pieces_harbour::way_in(area, field.seaward)) {
            (true, _) => modules::hub(&seating, area),
            (false, Some(way_in)) => way_in,
            (false, None) => hub(&seating, (area.at, area.radius)),
        })
        .collect();
    let blocked = clearing::blocked_by(&field, &seating);
    let (mut paths, joined) =
        paths::lay(&field, (&areas, &hubs), &joins, &blocked, &compose::streets_of(&field, &seating, &areas), seed);
    // A way ending at an area's middle stops at what stands there: its set piece, tower or hull; or at a plot's rim,
    // past its square's corners.
    let mut rims = Vec::new();
    for (area, _) in areas.iter().zip(&hubs).filter(|&(area, &hub)| distance(hub, area.at) < 1e-6) {
        // A plot's rim stays inside its platform's edge, so a way crossing that edge is ramped up to it.
        let rim = if area.kind == AreaKind::Plot {
            (area.at, areas::PLOT_CORNER_M + 1.0)
        } else {
            clearing::rim_of(&seating, area.at)
        };
        clearing::end_at_rim(&mut paths, area.at, rim);
        rims.extend((patrol && area.kind != AreaKind::Plot).then_some(rim));
    }
    let ways = clearing::join_round(&mut paths, &rims, &field, &seating);
    clearing::round_rooms(&mut paths, &seating);
    clearing::keep_off_paths(&mut seating, &paths, &|x, y| ground.height_at(x, y));
    let mut kit = pieces::Kit { ground, book, seed: seed ^ 0xB41D, draws: 0, into: &mut seating };
    for path in &paths {
        for &banks in &path.crossings {
            if brief.heights {
                pieces_land::stone_bridge(&mut kit, banks, path.tier.width());
            } else {
                pieces_land::bridge(&mut kit, banks, path.tier.width());
            }
        }
    }
    dressing::dress(&mut kit, &areas, (&paths, ways), &moduled);
    let sites = sites::mark(&areas);
    let anchor = areas.first().map_or_else(|| middle_of(node), |area| area.at);
    let exits: Vec<([f64; 2], [f64; 2])> = areas
        .iter()
        .filter_map(|area| {
            let linked = area.leads_to.as_ref().and_then(|id| links.iter().find(|link| &link.id == id));
            match (area.kind, linked) {
                (AreaKind::Gate | AreaKind::Entrance, Some(link)) => {
                    Some((area.at, unit(link.towards, area.at, field.seaward)))
                }
                (AreaKind::Landing, _) if field.seaward != [0.0, 0.0] => Some((area.at, field.seaward)),
                _ => None,
            }
        })
        .collect();
    // A river the brief names is read on a wider field: its wings carry the claim along its course and its banks are
    // floor; and so is a deck out over the water, the claim carried out along it.
    let claim = claim_of(node);
    let wider = patrol && brief.river || !seating.decks.is_empty();
    let mut wide = wider.then(|| field.widened(ground, &claim, WIDE_MARGIN_M));
    let river = wide.as_ref().filter(|_| brief.river).and_then(|wide| field::river_wing(wide, &claim, avoid));
    let meadows = river.as_ref().map_or(&[][..], |river| river.floors.as_slice());
    let network = carve::Network {
        areas: &areas,
        paths: &paths,
        exits: &exits,
        meadows,
        levels: &levels,
        joined: &joined,
        moduled: &moduled,
    };
    let (mut sculpt, basins, caverns, climbed_from) =
        carve::carve(&field, claim_of(node), network, &seating, shape, rise, seed);
    // Rock in the middle of the claim that no floor or climb reaches is given a climb or a valley.
    let mass_climbs = masses::reach_masses(&field, &mut sculpt);
    sculpt.wings.extend(river.iter().flat_map(|river| river.wings.iter().copied()));
    if let Some(wide) = &mut wide {
        for &wing in sculpt.wings.iter().chain(&seating.decks) {
            wide.claim_more(wing);
        }
    }
    // Cliff stairs between heights, cut last into the rock the climbs leave.
    let ledges = if brief.heights { ledges::cut(&field, (&areas, ground), &mut sculpt) } else { Vec::new() };
    let reach = wide.as_ref().unwrap_or(&field);
    let carved = land::sculpts::Sculpts::from(vec![sculpt.clone()]);
    // What stands on a terrace or a raised floor (a place at a height, a way graded between places) was stood on the
    // land before it was carved: lift it onto the land's level there, as the last cut (a climb's face, a ledge's slot)
    // leaves it.
    let terraces: Vec<[f64; 7]> = basins.iter().flat_map(|basin| basin.terraces.iter().copied()).collect();
    let raised_floors: Vec<[f64; 7]> = terraces.iter().chain(&sculpt.levels).copied().collect();
    if !raised_floors.is_empty() {
        let raised = |[x, y]: [f64; 2]| carved.raise(x, y, ground.coast.at(x, y));
        let floor = |[x, y]: [f64; 2]| carved.floor_distance(x, y) <= 0.0;
        basins::seat_on_terraces(&mut seating, &raised_floors, &raised, &floor);
    }
    // A module levels the ground under its floors, where it now stands.
    let module_pads: Vec<land::pads::Pad> = seating.solids.iter().flat_map(city::modules::pads).collect();
    seating.pads.extend(module_pads);
    // The section holds what a body walks and fights in.
    let walked = ring::Walked { paths: &paths, climbs: &sculpt.climbs, ledges: &ledges, caverns: &caverns };
    let carried: Vec<[f64; 5]> = seating.bridges.iter().chain(&seating.decks).copied().collect();
    let (ring, cliffs) = ring::section(reach, (ground, &carved), &walked, anchor, &carried);
    let mut kit = pieces::Kit { ground, book, seed: seed ^ 0x3A11, draws: 0, into: &mut seating };
    // The works keep off the climbs' ways as off every other, though those are walked only once the works stand, and
    // off the villages' ways.
    let kept: Vec<paths::Path> =
        paths.iter().cloned().chain(carve::climb_ways(&sculpt.climbs)).chain(seat::streets(kit.into)).collect();
    let cuts: Vec<[f64; 5]> =
        caverns.iter().flat_map(caverns::Cavern::floors).chain(ledges.iter().map(ledges::Ledge::cut)).collect();
    works::build(&mut kit, &areas, (&paths, works::Kept { ways: &kept, cuts: &cuts }), &sculpt.outcrops, &carved);
    for cavern in &caverns {
        caverns::build(&mut kit, cavern, &carved);
    }
    for ledge in &ledges {
        ledges::build(&mut kit, ledge, &carved);
    }
    if brief.heights {
        for area in areas.iter().filter(|area| area.kind == AreaKind::Gate) {
            if let Some(&(middle, toward)) = exits.iter().find(|(at, _)| *at == area.at) {
                pieces::gate_to_rock(&mut kit, middle, toward, &carved);
            }
        }
    }
    // Each climb is walked as a footpath, and its lookout over the basin is a place of its own.
    for (pair, walk) in carve::lookouts(&sculpt.climbs).zip(carve::climb_ways(&sculpt.climbs)) {
        let ([x1, y1, x2, y2, ..], end) = (pair[0], [pair[1][0], pair[1][1]]);
        paths.push(walk);
        skyline::lookout(&mut kit, end, [x2 - x1, y2 - y1], &carved);
        skyline::kerb(&mut kit, [x1, y1], [x2, y2], pair[0][4], &carved);
    }
    for climb in &mass_climbs {
        masses::ruin(&mut kit, climb, &carved, &sculpt.outcrops);
    }
    let walked = paths.len();
    works::retaining_walls(&mut kit, &areas, &paths, &sculpt.outcrops, &carved);
    // Where a gorge out of the claim meets a river, a footbridge carries its way over.
    for &(from, way) in &exits {
        pieces_land::footbridges(&mut kit, reach, (carve::gorge(&field, from, way, 0.0), brief.heights), &ring);
    }
    let gorges: Vec<Path> = exits
        .iter()
        .map(|&(from, way)| Path {
            tier: Tier::Footpath,
            points: vec![from, [from[0] + way[0] * 2000.0, from[1] + way[1] * 2000.0]],
            crossings: Vec::new(),
            heights: Vec::new(),
        })
        .collect();
    let fallen = kit.into.solids.len();
    // Fallen rock lies in no stone built before it.
    let built: Vec<city::solids::Solid> =
        kit.into.solids.iter().filter(|solid| !rocks::loose(solid)).copied().collect();
    let mut stone = rocks::kept_clear(&built);
    // Nor on a deck the section is carried out along, whose pad raises the ground under it only once the rock lies.
    stone.boxes.extend(kit.into.decks.iter().map(|&[x1, y1, x2, y2, half]| {
        [x1.min(x2) - half, y1.min(y2) - half, x1.max(x2) + half, y1.max(y2) + half, f64::NEG_INFINITY, f64::INFINITY]
    }));
    rocks::talus(&mut kit, &cliffs, (&paths, &gorges), &carved);
    rocks::clad(&mut kit, &sculpt.outcrops, &paths, &carved);
    rocks::keep_off(kit.into, fallen, &stone);
    // Last of what stands, so a shelf's headstones keep out of all the rest.
    basins::graves(&mut kit, &terraces, &carved);
    // The climbs, the works, the marks and the rock came after what stands was first kept off the ways: keep it off
    // them all again.
    // Each piece now stands on the land as carved, lifted onto its raised floor.
    let carved_height = |x: f64, y: f64| ground.height_at(x, y) + carved.raise(x, y, ground.coast.at(x, y));
    clearing::keep_off_paths(&mut seating, &paths[..walked], &carved_height);
    // Last, so what is planted keeps off all that stands.
    let takes = |at: [f64; 2], reach: f64| plantings::takes(ground, &sculpt, &carved, &ring, at, reach);
    let zone = plantings::Zone { biome, seed, takes: &takes };
    let plantings = plantings::plantings(&areas, &basins, &paths, &seating, &zone);
    let seated = collide::seated_boxes(&seating, &ring, book);
    let stands = |[x, y]: [f64; 2]| {
        let walkable = field.cell_of(x, y).is_some_and(|(column, row)| field.walkable(field.index(column, row)));
        walkable && field::ring_holds(&ring, x, y) && collide::stands_clear(&seated, [x, y], carved_height(x, y))
    };
    let spawns = spawns::round(anchor, &stands);
    let ways: Vec<(Path, [usize; 2])> = paths.iter().cloned().zip(joined.iter().copied()).collect();
    let raise = |[x, y]: [f64; 2]| carved.raise(x, y, ground.coast.at(x, y));
    let land = spaces::Land {
        floor: &|at| ground.height_at(at[0], at[1]) + raise(at),
        level: &|at| carved.floor_share(at[0], at[1]),
    };
    let climbs: Vec<&[[f64; 7]]> = carve::lookouts(&sculpt.climbs).collect();
    let drawn = spaces::Drawn {
        areas: &areas,
        ways: &ways,
        climbs: &climbs,
        climbed_from: &climbed_from,
        caverns: &caverns,
        ledges: &ledges,
        solids: &seating.solids,
    };
    let map = spaces::map(&drawn, &land);
    Layout {
        id: node.id.clone(),
        kind: node.kind,
        name: node.name.clone(),
        theme: brief.theme.clone(),
        ring,
        cliffs,
        spawns,
        areas,
        paths,
        sites,
        stone: brief.stone.clone(),
        seating,
        sculpt,
        basins,
        boxes: Vec::new(),
        plantings,
        map,
        hub: None,
    }
}

/// The unit vector from `from` to `to`; `otherwise` where they meet.
fn unit(to: [f64; 2], from: [f64; 2], otherwise: [f64; 2]) -> [f64; 2] {
    let (east, south) = (to[0] - from[0], to[1] - from[1]);
    let length = (east * east + south * south).sqrt();
    if length > 1e-6 {
        [east / length, south / length]
    } else if otherwise == [0.0, 0.0] {
        [0.0, -1.0]
    } else {
        otherwise
    }
}

#[cfg(test)]
#[path = "plan_tests.rs"]
mod plan_tests;
