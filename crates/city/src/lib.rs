//! A port city's plan from its site, the same on the server and in every browser: World 2.0's settlement stages at a
//! city's scale (footprint, ways in, districts, the ground surveyed cell by cell), its town grown along its ground
//! (`grown`: roads in, streets and lanes, buildings of the plan library on their plots), its wall and harbour, its
//! landmark, and its social space. Only the social space is walked; the rest is seen. A city that is not a port is
//! planned the same way and then laid in ruins (`ruins`).

pub mod articulation;
pub mod board;
pub mod collision;
pub mod courtyard;
pub mod districts;
pub mod explore_hub;
pub mod footprint;
pub mod grid;
pub mod grown;
pub mod hub;
pub mod hug;
pub mod landmarks;
pub mod landmarks_inland;
pub mod life;
pub mod lights;
pub mod mail;
pub mod modules;
pub mod overtaken;
pub mod ramps;
pub mod rock;
pub mod ruins;
pub mod social;
pub mod solids;
pub mod stations;
pub mod surveyed;
pub mod terraces;
pub mod walls;
pub mod ways;

use crate::districts::{District, Districts};
use crate::footprint::{Footprint, SHORE_M};
use crate::grid::{Grid, SIDE_CELLS, index};
use crate::landmarks::{Site, landmark};
use crate::social::{Social, plaza};
use crate::solids::Solid;
use crate::terraces::{Footing, footings, rounded};
use land::exact::seed_of;
use land::ground::Ground;
pub use land::pads::Pad;
use land::sites::City;
use serde::Serialize;
pub use town::grown::{Way, WayKind};
use town::looks::Look;

/// How far round the plaza the city must stand lower than it, and how much higher than that the plaza stands, metres:
/// over the roofs of the houses below, as Destiny 1's Tower stands over its City.
pub const OVERLOOK_M: f64 = 250.0;
pub const PLATFORM_RISE_M: f64 = 12.0;

/// What a cell is used for.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "use", rename_all = "lowercase")]
pub enum Use {
    /// Not built: past the wall, the shore, ground the town left to gardens.
    Open,
    /// The landmark's own ground, or the social space's.
    Landmark,
    /// The foot of an avenue's flight, levelled: its switchback up to the platform, or the harbour's flight down to
    /// the quay. The road in ends on it.
    Forecourt,
    /// Ground the town's buildings stand on, in its district.
    Town { district: District },
}

/// One cell of the plan.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Cell {
    pub column: usize,
    pub row: usize,
    #[serde(flatten)]
    pub footing: Footing,
    #[serde(flatten)]
    pub used: Use,
}

/// A city's plan.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Plan {
    pub id: String,
    pub name: String,
    pub motif: String,
    pub centre: [f64; 2],
    pub grid: Grid,
    pub footprint: Footprint,
    pub cells: Vec<Cell>,
    pub gates: Vec<[f64; 2]>,
    pub harbour: Option<[f64; 2]>,
    pub landmark: Vec<Solid>,
    /// The wall, its towers and gatehouses, the quay and piers, the forecourts' retaining walls, and the town's
    /// plinths, podiums and stairs.
    pub works: Vec<Solid>,
    pub social: Social,
    /// The ramps each road in comes onto its forecourt by (and the harbour's leaves its own by), then the flights:
    /// each avenue's switchback from its forecourt up to the platform, and the harbour's down to the quay; their pads
    /// are among `pads`, later over earlier, and their walls and paving among `works`.
    pub ramps: Vec<ramps::Ramp>,
    /// The town's ways: its roads in (from the gates in their order, then from beside the harbour's forecourt; a way
    /// in no road reaches is left out), its streets and lanes, each point with the ground's height.
    pub ways: Vec<town::grown::Way>,
    /// The town's market squares.
    pub squares: Vec<town::grown::Square>,
    /// The plots the town left unbuilt, each its four corners: the only grass inside the wall.
    pub gardens: Vec<[[f64; 2]; 4]>,
    /// How far from its centre the town stands in rows, its dense middle, metres.
    pub dense: f64,
    /// The dense middle's terraces: runs of `buildings` (and of `pieces`, which lead with them) standing wall to wall
    /// in turn, which the page draws far off as one mass each; none in a ruin, whose buildings break one by one.
    pub terraces: Vec<Vec<usize>>,
    /// The town's buildings and its yards' props, standing where they are.
    pub pieces: Vec<grown::Piece>,
    /// The town's buildings as it grew them, their walls' corners and doors: the server's and the tests', not the
    /// page's.
    #[serde(skip)]
    pub buildings: Vec<town::grown::Building>,
    /// The levels the city sets the land to, in order: later pads stand over earlier ones.
    pub pads: Vec<Pad>,
    /// Whether the city is a ruin, desolate and destroyed: every city but the port cities (`ruins`).
    pub ruined: bool,
    /// The wrecks settled in a ruin's harbour; none in a port city's.
    pub wrecks: Vec<ruins::Wreck>,
    /// The lights Overlook's city burns at night (`lights`); none in any other city's, nor in a ruin's.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub lights: Vec<lights::Light>,
}

/// Plans a city on the land as the generator and the hand edits left it, before any city's pads, its buildings wearing
/// its climate's look. Fails for a motif the planner does not know, or a site the sea surrounds.
pub fn plan(city: &City, ground: &Ground, look: Look) -> Result<Plan, String> {
    plan_as(city, ground, look, ruins::is_ruined(&city.id))
}

/// Plans a city as `plan` does, as a port city or as a ruin as asked: the same site, cells, ways and pads either way.
pub fn plan_as(city: &City, ground: &Ground, look: Look, ruined: bool) -> Result<Plan, String> {
    let centre = [city.centre.x as f64, city.centre.y as f64];
    let seed = seed_of(0x0C17, &city.id);
    let grid = Grid::round(centre);
    let footprint = Footprint::cast(ground, centre);
    let seaward =
        footprint.seaward().ok_or_else(|| format!("{}: a port city needs a shore within its reach", city.id))?;
    let shore = footprint.rays[footprint.ray_toward(seaward[0], seaward[1])].reach;
    // The landmark and its plaza stand on one platform over the highest ground under both, so the plaza looks down
    // on the city round it; the landmark is planned twice, first only to learn how far its base reaches.
    let along = [-seaward[1], seaward[0]];
    let first =
        Site { centre, level: rounded(ground.height_at(centre[0], centre[1]).max(SHORE_M)), seaward, along, shore };
    let reach = landmark(&city.motif, &first, ground)
        .ok_or_else(|| format!("{}: no motif called {}", city.id, city.motif))?
        .reach;
    let base = [centre[0] - reach, centre[1] - reach, centre[0] + reach, centre[1] + reach];
    let plaza_at = social::plaza_bounds(centre, seaward, reach).0;
    let mut cell_footings = footings(ground, &grid, &footprint);
    let near_plaza =
        [plaza_at[0] - OVERLOOK_M, plaza_at[1] - OVERLOOK_M, plaza_at[2] + OVERLOOK_M, plaza_at[3] + OVERLOOK_M];
    let highest_near = (0..SIDE_CELLS * SIDE_CELLS)
        .filter_map(|at| match cell_footings[at] {
            Footing::Level { level } => {
                let bounds = grid.bounds(at % SIDE_CELLS, at / SIDE_CELLS);
                let near = bounds[2] > near_plaza[0]
                    && bounds[0] < near_plaza[2]
                    && bounds[3] > near_plaza[1]
                    && bounds[1] < near_plaza[3];
                near.then_some(level)
            }
            _ => None,
        })
        .fold(f64::MIN, f64::max);
    let level = terraces::platform_level(ground, &[base, plaza_at]).max(highest_near) + PLATFORM_RISE_M;
    let site = Site { level, ..first };
    let built =
        landmark(&city.motif, &site, ground).ok_or_else(|| format!("{}: no motif called {}", city.id, city.motif))?;
    let mut social = plaza(&city.id, ground, centre, level, seaward, &built, ruined);
    // Only the cells under the landmark's base rise to the platform and are kept for it. The cells under the plaza keep
    // their own levels and are built on as any other: the plaza's pad stands over its own footprint, its parapet for a
    // wall, so what is built beneath it is hidden and the city runs right up to its foot, as round the Tower.
    let overlaps = |bounds: [f64; 4], other: [f64; 4]| {
        bounds[2] > other[0] && bounds[0] < other[2] && bounds[3] > other[1] && bounds[1] < other[3]
    };
    let base = [centre[0] - built.reach, centre[1] - built.reach, centre[0] + built.reach, centre[1] + built.reach];
    let reserved = |bounds: [f64; 4]| overlaps(bounds, base);
    let gate_rays = ways::gate_rays(ground, &footprint, seed);
    let gates: Vec<[f64; 2]> = gate_rays
        .iter()
        .map(|&ray| landmarks::ahead(centre, footprint.rays[ray].direction, footprint.rays[ray].reach))
        .collect();
    let harbour = ways::harbour(&footprint);
    let mut uses = vec![Use::Open; SIDE_CELLS * SIDE_CELLS];
    for row in 0..SIDE_CELLS {
        for column in 0..SIDE_CELLS {
            let bounds = grid.bounds(column, row);
            if reserved(bounds) && matches!(cell_footings[index(column, row)], Footing::Level { .. } | Footing::Steep) {
                uses[index(column, row)] = Use::Landmark;
                cell_footings[index(column, row)] = Footing::Level { level };
            }
        }
    }
    // Each way in's avenue over the surveyed cells, found only to pick its forecourt: the cell at the landmark's foot
    // its switchback climbs from, and the harbour's first cell, which its flight comes down from to the quay.
    let ways_count = gates.len() + harbour.iter().count();
    let mut avenues = Vec::new();
    let mut harbour_avenue = None;
    let mut heads: Vec<Option<(usize, usize)>> = vec![None; ways_count];
    for (number, start) in gates.iter().chain(harbour.iter()).enumerate() {
        let Some(cell) = ways::built_cell_near(&grid, &cell_footings, *start) else { continue };
        if number == gates.len() {
            harbour_avenue = Some(ramps::Harbour {
                avenue: avenues.len(),
                roots: walls::pier_roots(&footprint),
                quay: walls::quay_points(&footprint),
            });
        }
        let cells = ways::avenue(&cell_footings, cell).unwrap_or_default();
        let at = |cell: (usize, usize)| index(cell.0, cell.1);
        heads[number] = cells
            .windows(2)
            .find(|pair| uses[at(pair[1])] == Use::Landmark && uses[at(pair[0])] != Use::Landmark)
            .map(|pair| pair[0]);
        avenues.push(cells);
    }
    for &head in heads.iter().flatten() {
        uses[index(head.0, head.1)] = Use::Forecourt;
    }
    let harbour_cells = harbour_avenue.as_ref().map(|found| avenues[found.avenue].clone()).unwrap_or_default();
    if let Some(&(column, row)) = harbour_cells.first()
        && uses[index(column, row)] == Use::Open
    {
        uses[index(column, row)] = Use::Forecourt;
    }
    let harbour_way = harbour_avenue.as_ref().map(|found| (found.avenue, found.roots.clone()));
    let laid = ramps::lay(&ramps::Avenues {
        grid: &grid,
        footings: &cell_footings,
        uses: &uses,
        avenues: &avenues,
        platform: level,
        plaza: social.bounds,
        over: &[base],
        harbour: harbour_avenue,
    });
    let avenue_points: Vec<[f64; 2]> = avenues
        .iter()
        .flatten()
        .filter(|&&(column, row)| uses[index(column, row)] != Use::Landmark)
        .map(|&(column, row)| grid.centre(column, row))
        .collect();
    let districts = Districts::sow(&grid, &cell_footings, &uses, &footprint, &avenue_points, seed);
    // The town grows on the land as surveyed, its roads in from the gates and from beside the harbour's forecourt, each
    // to its own forecourt (the landmark's base for a way in with none), off the plaza, the forecourts and the flights.
    // The landmark's cells rise to the platform: nothing is grown on them either.
    let forecourts: Vec<[f64; 4]> = (0..SIDE_CELLS * SIDE_CELLS)
        .filter(|&at| matches!(uses[at], Use::Forecourt | Use::Landmark))
        .map(|at| grid.bounds(at % SIDE_CELLS, at / SIDE_CELLS))
        .collect();
    let mut ways_in = gates.clone();
    let mut town_heads: Vec<[f64; 4]> =
        heads[..gates.len()].iter().map(|head| head.map_or(base, |(column, row)| grid.bounds(column, row))).collect();
    let harbour_join = heads.last().copied().flatten().filter(|_| harbour.is_some()).and_then(|head| {
        let first = *harbour_cells.first()?;
        ways::harbour_join(&grid, &harbour_cells, head).map(|join| (first, head, join))
    });
    if let Some((_, head, ways::HarbourJoin::Road { start })) = harbour_join {
        ways_in.push(start);
        town_heads.push(grid.bounds(head.0, head.1));
    }
    let reach = footprint.rays.iter().map(|ray| ray.reach).fold(0.0, f64::max);
    let surveyed =
        surveyed::Surveyed::read(ground, centre, reach + 2.0 * surveyed::STEP_M + 40.0).with_rivers(&ground.rivers);
    let grounds = grown::Grounds {
        footprint: &footprint,
        ways_in,
        heads: town_heads,
        base,
        keep_off: [social.bounds]
            .into_iter()
            .chain(forecourts.iter().copied())
            .chain(laid.ramps.iter().map(|ramp| ramp.pad.bounds))
            .collect(),
        look,
        harbour,
        seed,
    };
    let grown = grown::town(&grounds, &surveyed, |at| districts.at(at));
    let dense = town::rows::dense_reach(&grown::site(&grounds));
    for building in &grown.buildings {
        if let Some((column, row)) = grid.cell_of(building.at[0], building.at[1])
            && uses[index(column, row)] == Use::Open
        {
            uses[index(column, row)] = Use::Town { district: districts.at(grid.centre(column, row)) };
        }
    }
    // Only the landmark's cells and the forecourts keep their levels: the town stands on the land itself.
    let kept: Vec<Footing> = (0..SIDE_CELLS * SIDE_CELLS)
        .map(|at| match uses[at] {
            Use::Landmark | Use::Forecourt => cell_footings[at],
            _ => Footing::Outside,
        })
        .collect();
    let mut works = walls::city_wall(ground, &footprint, &gate_rays, ruined);
    works.extend(walls::harbour_works(&footprint, ruined));
    // The plaza's pad stands over the cells under it: no terrace wall of theirs may cross it. Each road in comes onto
    // its forecourt through its wall and up or down a ramp to its level, and the harbour's leaves its own the same way.
    let forecourt_of = |bounds: [f64; 4]| {
        let middle = [(bounds[0] + bounds[2]) / 2.0, (bounds[1] + bounds[3]) / 2.0];
        grid.cell_of(middle[0], middle[1]).filter(|&(column, row)| uses[index(column, row)] == Use::Forecourt)
    };
    let mut entries: Vec<((usize, usize), walls::Cut)> = grown
        .ways
        .iter()
        .filter(|way| way.kind == town::grown::WayKind::Road)
        .filter_map(|way| {
            let end = way.points.last()?;
            let head = *grounds.heads.iter().find(|head| area_holds(**head, [end[0], end[1]]))?;
            Some((forecourt_of(head)?, walls::entry(head, &way.points, way.width)?))
        })
        .collect();
    // The harbour's road leaves its forecourt through its wall, where that road was found.
    let harbour_road = |start: &[f64; 2]| {
        grown.ways.iter().any(|way| {
            way.kind == town::grown::WayKind::Road
                && way
                    .points
                    .first()
                    .is_some_and(|at| (at[0] - start[0]).abs() < 0.01 && (at[1] - start[1]).abs() < 0.01)
        })
    };
    if let (Some(&(column, row)), Some(start)) = (harbour_cells.first(), grounds.ways_in.get(gates.len()))
        && uses[index(column, row)] == Use::Forecourt
        && harbour_road(start)
    {
        let middle = grid.centre(column, row);
        let line = [[start[0], start[1], 0.0], [middle[0], middle[1], 0.0]];
        let exit = walls::entry(grid.bounds(column, row), &line, town::grown::WayKind::Road.width());
        entries.extend(exit.map(|cut| ((column, row), cut)));
    }
    let mut onto: Vec<ramps::Ramp> = entries
        .iter()
        .filter_map(|&((column, row), cut)| {
            let Footing::Level { level } = kept[index(column, row)] else { return None };
            let bounds = grid.bounds(column, row);
            // the ground a metre outside the edge, where the road crosses it
            let along = (cut.span[0] + cut.span[1]) / 2.0;
            let inward = if cut.north_south {
                [(grid.centre(column, row)[0] - cut.middle[0]).signum(), 0.0]
            } else {
                [0.0, (grid.centre(column, row)[1] - cut.middle[1]).signum()]
            };
            let crossing = if cut.north_south { [cut.middle[0], along] } else { [along, cut.middle[1]] };
            let edge = rounded(ground.height_at(crossing[0] - inward[0], crossing[1] - inward[1]));
            ramps::onto(bounds, level, &cut, edge)
        })
        .collect();
    // Where the harbour's forecourt meets its head's, a ramp climbs from the one's level to the other's across their
    // edge.
    let mut cuts: Vec<walls::Cut> = laid.cuts.iter().copied().chain(entries.iter().map(|entry| entry.1)).collect();
    if let Some((first, head, ways::HarbourJoin::Meeting)) = harbour_join
        && let (Footing::Level { level: from }, Footing::Level { level }) =
            (kept[index(first.0, first.1)], kept[index(head.0, head.1)])
    {
        let (out, into) = (grid.centre(first.0, first.1), grid.centre(head.0, head.1));
        let line = [[out[0], out[1], 0.0], [into[0], into[1], 0.0]];
        if let Some(cut) = walls::entry(grid.bounds(head.0, head.1), &line, town::grown::WayKind::Road.width()) {
            onto.extend(ramps::onto(grid.bounds(head.0, head.1), level, &cut, from));
            cuts.push(cut);
        }
    }
    let retaining = walls::cut(walls::retaining_walls(ground, &grid, &kept), &cuts);
    works.extend(retaining.into_iter().filter(|wall| {
        let [west, north, east, south, _, _] = wall.bounds();
        !overlaps([west, north, east, south], social.bounds)
    }));
    works.extend(laid.works);
    works.extend(onto.iter().map(|ramp| ramps::paving(&ramp.pad)));
    let city_works = works.len();
    works.extend(grown::solids(&grown));
    if city.id == hub::HUB_CITY
        && let Some((harbour_avenue, roots)) = &harbour_way
    {
        let way = hub::Harboured {
            grid: &grid,
            avenue: &avenues[*harbour_avenue]
                .iter()
                .copied()
                .filter(|&(column, row)| uses[index(column, row)] == Use::Forecourt)
                .collect::<Vec<_>>(),
            ramps: &laid.ramps,
            works: &works,
            roots,
        };
        hub::harbour(&mut social, &way);
    }
    let mut pads: Vec<Pad> = Vec::new();
    let mut cells = Vec::new();
    for row in 0..SIDE_CELLS {
        for column in 0..SIDE_CELLS {
            let footing = cell_footings[index(column, row)];
            if let Footing::Level { level } = kept[index(column, row)] {
                pads.push(Pad::flat(grid.bounds(column, row), level));
            }
            if footing != Footing::Outside {
                cells.push(Cell { column, row, footing, used: uses[index(column, row)].clone() });
            }
        }
    }
    // the ramps onto the forecourts over them, the flights over those
    pads.extend(onto.iter().chain(&laid.ramps).map(|ramp| ramp.pad));
    pads.push(Pad::flat(social.bounds, level));
    pads.push(Pad::flat(base, level));
    let (name, landmark_solids, wrecks) = if ruined {
        let rubble = works.len();
        works.extend(ruins::street_rubble(&grown.ways, (ground, &pads), social.bounds, seed));
        // The city's own works are overgrown, its rubble, and of the town's stands its podiums, as tall as a terrace's
        // wall.
        let podiums = grown.stands.iter().filter(|stand| stand.kind == town::footings::StandKind::Podium);
        let overgrown: Vec<Solid> = works[..city_works]
            .iter()
            .chain(&works[rubble..])
            .copied()
            .chain(podiums.map(|stand| grown::solid(stand, None)))
            .collect();
        works.extend(overtaken::crusted(&overgrown, ruins::plaza_window(social.bounds), seed));
        let wrecks = harbour.map(|at| ruins::wrecks(ground, &footprint, at, seed)).unwrap_or_default();
        let whole_top = built.solids.iter().map(|solid| solid.at[2] + solid.size[2]).fold(level, f64::max);
        let mut landmark = ruins::broken_landmark(built.solids, level);
        landmark.extend(overtaken::crown(&landmark, whole_top, seed));
        (ruins::ruined_name(&city.name), landmark, wrecks)
    } else {
        (city.name.clone(), built.solids, Vec::new())
    };
    let lights = if lights::lit(&city.id, ruined) {
        lights::lights(&lights::Lit {
            ground,
            pads: &pads,
            ways: &grown.ways,
            buildings: &grown.buildings,
            props: &grown.props,
            solids: landmark_solids.iter().chain(&works).chain(&social.solids).collect(),
            plaza: social.bounds,
            keep_off: &[base],
            footprint: &footprint,
            harbour,
        })
    } else {
        Vec::new()
    };
    Ok(Plan {
        id: city.id.clone(),
        name,
        motif: city.motif.clone(),
        centre,
        grid,
        footprint,
        cells,
        gates,
        harbour,
        landmark: landmark_solids,
        works,
        social,
        ramps: onto.into_iter().chain(laid.ramps).collect(),
        ways: grown.ways.clone(),
        squares: grown.squares.clone(),
        gardens: grown.gardens.clone(),
        dense,
        terraces: if ruined { Vec::new() } else { grown.terraces.clone() },
        pieces: grown::pieces(&grown),
        buildings: grown.buildings.clone(),
        pads,
        ruined,
        wrecks,
        lights,
    })
}

/// Plans a landmass's city on its land and lays the plan's pads on its ground, so every later reading of the ground
/// stands on the city's terraces. The plan reads the ground without any pads. None for a landmass with no city.
pub fn settle(landmass: &mut land::landmass::Landmass) -> Result<Option<Plan>, String> {
    let Some(city) = landmass.edits.city.clone() else { return Ok(None) };
    landmass.surface.pads = land::pads::Pads::default();
    let planned = plan(&city, &landmass.surface, look_of(landmass))?;
    landmass.surface.pads = land::pads::Pads::from(planned.pads.clone());
    Ok(Some(planned))
}

/// Whether a box (west, north, east, south) holds a point, its edges included.
fn area_holds(bounds: [f64; 4], at: [f64; 2]) -> bool {
    at[0] >= bounds[0] && at[0] <= bounds[2] && at[1] >= bounds[1] && at[1] <= bounds[3]
}

/// The look a landmass's city wears, by its biome: temperate for a landmass with none the looks know.
#[must_use]
pub fn look_of(landmass: &land::landmass::Landmass) -> Look {
    landmass.biome.and_then(|biome| Look::of_biome(biome.key)).unwrap_or(Look::Temperate)
}

/// The id of a city's social space as a node.
#[must_use]
pub fn social_id(city_id: &str) -> String {
    format!("{city_id}{}", land::sites::SOCIAL_SUFFIX)
}

/// Which cities' social spaces are open, and which Shape visits, by id (`content/world/social.json`, which the page
/// reads too): Overlook's alone for now, the other port cities' waiting, locked, for later.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct SocialSpaces {
    open: Vec<String>,
    shape_visits: Vec<String>,
}

fn social_spaces() -> &'static SocialSpaces {
    static READ: std::sync::OnceLock<SocialSpaces> = std::sync::OnceLock::new();
    READ.get_or_init(|| {
        serde_json::from_str(include_str!("../../../content/world/social.json"))
            .expect("content/world/social.json reads: its test says so")
    })
}

/// Whether a city's social space is open.
#[must_use]
pub fn social_open(city_id: &str) -> bool {
    social_spaces().open.iter().any(|open| open == city_id)
}

/// Whether Shape visits a city's social space.
#[must_use]
pub fn shape_visits(city_id: &str) -> bool {
    social_spaces().shape_visits.iter().any(|visited| visited == city_id)
}

#[cfg(test)]
mod social_spaces_tests {
    #[test]
    fn only_overlooks_social_space_is_open_and_shape_visits_it_alone() {
        assert!(super::social_open("overlook") && super::shape_visits("overlook"));
        for city in ["sunspire", "rimeholt", "cairnwatch", "Overlook", ""] {
            assert!(!super::social_open(city) && !super::shape_visits(city), "{city}");
        }
    }
}
