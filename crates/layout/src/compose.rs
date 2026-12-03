//! Each area of a village's kind grows its settlement along its ground (`town::grown::grow`): a hamlet its spine street
//! between two ways in, its green, its lanes where it is large, and its houses, tavern, shop and temple facing them; a
//! farm, a keep, a graveyard, a coven, a shrine and a ruin at the end of its path. Each grows from its own site: its
//! middle, its reach, a way in toward each area the layout's paths will join it to, and a seed of its own name. A
//! cave's mouth grows nothing: it is its set piece's (pieces.rs).

use crate::areas::Area;
use crate::book::Book;
use crate::brief::AreaKind;
use crate::field::{Field, distance};
use crate::paths::Tier;
use crate::seat::{Seating, holds, seat};
use land::ground::{Ground, WaterAt};
use town::districts::District;
use town::looks::Look;
use town::site::{Area as Box2, CLOSE, Land, Reach, Settlement, Site};

/// How far inside an area's reach its ways in start, metres.
const WAY_IN_INSIDE_M: f64 = 2.0;
/// A village's heart, half its side, metres: a hamlet's green, a small place's yard.
const HAMLET_HEART_M: f64 = 15.0;
const SMALL_HEART_M: f64 = 12.0;
/// How far past a small place's middle its heart's near edge stands, metres: its path's end, its building beyond.
const HEART_PAST_M: f64 = 4.0;

/// What an area of a kind grows, if it grows a settlement.
#[must_use]
pub fn settlement(kind: AreaKind) -> Option<Settlement> {
    match kind {
        AreaKind::Hamlet => Some(Settlement::Hamlet),
        AreaKind::Farm => Some(Settlement::Farm),
        AreaKind::Keep => Some(Settlement::Keep),
        AreaKind::Graveyard => Some(Settlement::Graveyard),
        AreaKind::Coven => Some(Settlement::Coven),
        AreaKind::Shrine => Some(Settlement::Shrine),
        AreaKind::Ruin => Some(Settlement::Ruin),
        _ => None,
    }
}

/// The areas an area's paths will join it to, by the links' order: where its ways come in from.
#[must_use]
pub fn neighbours(areas: &[Area], links: &[(usize, usize, Tier)], number: usize) -> Vec<[f64; 2]> {
    links
        .iter()
        .filter_map(|&(from, to, _)| match (from == number, to == number) {
            (true, _) => Some(areas[to].at),
            (_, true) => Some(areas[from].at),
            _ => None,
        })
        .collect()
}

/// The ground a village grows on: the land's, with nothing past the section's land (claimed, dry) to build on.
struct Held<'a> {
    ground: &'a Ground,
    field: &'a Field,
    section: &'a [bool],
}

impl Land for Held<'_> {
    fn height(&self, x: f64, y: f64) -> f64 {
        self.ground.height_at(x, y)
    }

    fn wet(&self, x: f64, y: f64) -> bool {
        self.ground.water_at(x, y) != WaterAt::Dry || !holds(self.field, self.section, [x, y])
    }
}

/// An area's site: its middle and reach, a way in toward each neighbour (toward the claim's middle `toward` where it
/// has none), its heart (a hamlet's green round its middle, a small place's past it), and its seed from its name.
fn site_of(area: &Area, kind: Settlement, neighbours: &[[f64; 2]], (toward, look): ([f64; 2], Look)) -> Site {
    let inside = area.radius - WAY_IN_INSIDE_M;
    let way_in = |at: [f64; 2]| {
        let off = distance(at, area.at).max(1e-9);
        [area.at[0] + (at[0] - area.at[0]) / off * inside, area.at[1] + (at[1] - area.at[1]) / off * inside]
    };
    let mut ways_in: Vec<[f64; 2]> = neighbours.iter().map(|&at| way_in(at)).collect();
    if ways_in.is_empty() {
        ways_in.push(way_in(toward));
    }
    // A hamlet's green is its middle. A small place's path ends at its heart and its building stands past that end,
    // so its heart lies past its middle from its first way in: its path runs on through its middle, the open ground
    // its ways arrive at and its quests stand on, to its building beyond.
    let (half, heart) = if kind == Settlement::Hamlet {
        (HAMLET_HEART_M, area.at)
    } else {
        let off = distance(ways_in[0], area.at).max(1e-9);
        let past = SMALL_HEART_M + HEART_PAST_M;
        let on = [(area.at[0] - ways_in[0][0]) / off * past, (area.at[1] - ways_in[0][1]) / off * past];
        (SMALL_HEART_M, [area.at[0] + on[0], area.at[1] + on[1]])
    };
    Site {
        centre: area.at,
        reach: Reach::Radius(area.radius),
        ways_in,
        heart: Box2 { low: [heart[0] - half, heart[1] - half], high: [heart[0] + half, heart[1] + half] },
        heads: Vec::new(),
        keep_off: Vec::new(),
        seed: land::exact::seed_of(0x7A1E, &area.name),
        kind,
        look,
        harbour: None,
        built: CLOSE,
    }
}

/// Where the brief asks for heights: the massif's height, metres, each area's level and the layout's seed.
pub type Heights<'a> = (f64, &'a [f64], u32);

/// Grows and stands every area's village, an area at a time in the order placed, into one seating. An area standing a
/// module (`moduled`) grows none; `links` are the layout's paths to be, and `look` its buildings' by its climate.
/// Where the brief asks for heights (a massif so many metres high, each area's level and the layout's seed), a hamlet's
/// lanes ramp up onto terraces of their own (`hamlets::plan`), and no house stands across a terrace's edge or beside a
/// ramp's rise.
#[must_use]
pub fn stand(
    areas: &[Area],
    (links, moduled): (&[(usize, usize, Tier)], &[bool]),
    book: &Book,
    (ground, field): (&Ground, &Field),
    (look, heights): (Look, Option<Heights>),
) -> Seating {
    let section: Vec<bool> =
        (0..field.columns * field.rows).map(|at| field.claimed[at] && field.inside[at] >= 12.0).collect();
    let held = Held { ground, field, section: &section };
    let middle = areas.iter().fold([0.0, 0.0], |sum, area| [sum[0] + area.at[0], sum[1] + area.at[1]]);
    let middle = [middle[0] / areas.len().max(1) as f64, middle[1] / areas.len().max(1) as f64];
    let mut seating = Seating::default();
    for (number, area) in areas.iter().enumerate() {
        if moduled.get(number).copied().unwrap_or(false) {
            continue;
        }
        let Some(kind) = settlement(area.kind) else { continue };
        let site = site_of(area, kind, &neighbours(areas, links, number), (middle, look));
        let town = town::grown::grow(&site, &held, |_| District::Residential);
        // With heights a hamlet's lanes step up: the houses its lanes' ramps and terraces would stand across give way.
        let (terraces, out) = match heights.filter(|_| kind == Settlement::Hamlet) {
            Some((rise, levels, seed)) => {
                let mut first = Seating::default();
                seat(&mut first, (book, &town), ground, (field, &section), &|_| true);
                crate::hamlets::plan(area, &first, (levels.get(number).copied().unwrap_or(0.0), rise, seed))
            }
            None => (Vec::new(), Vec::new()),
        };
        seating.terraces.extend(terraces.into_iter().map(|terrace| (area.at, terrace)));
        let keep = |building: &town::grown::Building| !out.contains(&[building.at[0], building.at[1]]);
        seat(&mut seating, (book, &town), ground, (field, &section), &keep);
    }
    seating
}

/// The field's cells each area's village's streets run over, by area: a path to or from it takes them as already
/// laid, so it runs on along a street into the village; to any other path they are ground as any other.
#[must_use]
pub fn streets_of(field: &Field, seating: &Seating, areas: &[Area]) -> Vec<Vec<usize>> {
    areas
        .iter()
        .map(|area| {
            let mut cells = Vec::new();
            // A lane is narrower than a track: a track runs on along a street, never squeezed between a lane's houses.
            let streets = seating.ways.iter().filter(|way| {
                way.width >= Tier::Track.width()
                    && way.points.first().is_some_and(|&[x, y, _]| distance([x, y], area.at) <= area.radius)
            });
            for way in streets {
                for pair in way.points.windows(2) {
                    let (from, to) = ([pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]]);
                    let steps = (distance(from, to) / (crate::field::CELL_M / 2.0)).ceil().max(1.0);
                    for step in 0..=steps as u32 {
                        let share = f64::from(step) / steps;
                        let at = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
                        cells.extend(field.cell_of(at[0], at[1]).map(|(column, row)| field.index(column, row)));
                    }
                }
            }
            cells
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_village_kinds_grow_their_settlements_and_a_cave_its_mouth_alone() {
        assert_eq!(settlement(AreaKind::Hamlet), Some(Settlement::Hamlet));
        assert_eq!(settlement(AreaKind::Keep), Some(Settlement::Keep));
        assert_eq!(settlement(AreaKind::Cave), None);
        assert_eq!(settlement(AreaKind::Wilds), None);
    }

    #[test]
    fn an_area_s_ways_come_in_toward_its_neighbours_from_inside_its_reach() {
        let area = |at: [f64; 2]| Area {
            kind: AreaKind::Hamlet,
            name: "Saltgrass".to_owned(),
            at,
            radius: 100.0,
            leads_to: None,
            crosses: false,
        };
        let areas = [area([0.0, 0.0]), area([400.0, 0.0]), area([0.0, -300.0])];
        let links = [(0, 1, Tier::Track), (2, 0, Tier::Footpath)];
        let near = neighbours(&areas, &links, 0);
        assert_eq!(near, [[400.0, 0.0], [0.0, -300.0]]);
        let site = site_of(&areas[0], Settlement::Hamlet, &near, ([0.0, 0.0], Look::Temperate));
        assert_eq!(site.ways_in, [[98.0, 0.0], [0.0, -98.0]]);
        assert_eq!(site.seed, site_of(&areas[1], Settlement::Hamlet, &[], ([0.0, 0.0], Look::Temperate)).seed);
        // A hamlet's green is round its middle; a small place's heart lies past its middle from its first way in.
        assert!(site.heart.contains([0.0, 0.0]));
        let farm = site_of(&areas[0], Settlement::Farm, &near, ([0.0, 0.0], Look::Temperate));
        assert!(!farm.heart.contains([0.0, 0.0]) && (farm.heart.high[0] + 4.0).abs() < 1e-9);
        // With no neighbour, its way in comes from the claim's middle.
        let alone = site_of(&areas[1], Settlement::Farm, &[], ([0.0, 0.0], Look::Temperate));
        assert_eq!(alone.ways_in, [[302.0, 0.0]]);
    }
}
