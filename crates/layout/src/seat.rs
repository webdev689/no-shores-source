//! A village grown on open land (`town::grown::grow`), stood on it: each building seated on its own footprint, turned
//! to face its way, level with the highest ground under it and on a stone plinth turned with it where the ground falls
//! away, its pad the largest square-to-the-world rectangle inside that footprint; a building the land cannot hold
//! (water, too steep, past the section) is left out, with its stairs. Props stand on the ground where they are, and the
//! village's ways and squares are laid on the land.

use crate::book::Book;
use crate::field::{Field, Water, distance};
use city::solids::{Material, Shape, Solid};
use land::ground::{Ground, WaterAt};
use land::pads::Pad;
use serde::Serialize;
use town::grown::{Square, StandKind, Town, Way};

/// The most the ground may rise under a building's footprint, metres: more, and the building is left out.
const SEAT_RELIEF_M: f64 = 3.2;
/// How far a building sinks into the highest ground under it, metres, so no corner floats on a slope.
const SINK_M: f64 = 0.15;
/// How far a plinth runs into the ground under its lowest corner, metres.
const FOOTING_M: f64 = 0.6;

/// A model stood on the land: its id, its origin (east, south, up), its yaw in degrees clockwise from north, whether
/// it is a building, and the ground it covers (west, north, east, south).
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Seated {
    pub model: u32,
    pub at: [f64; 3],
    pub yaw: f64,
    pub building: bool,
    pub footprint: [f64; 4],
    /// A building's kind as its town keys it (`town::kinds::Kind::key`: a tavern, a house, "shop:smith"); empty for a
    /// prop.
    #[serde(skip)]
    pub kind: String,
    /// Whether a body walks into it: its doors stand open onto rooms of its own.
    pub open: bool,
    /// Whether it stands on the ground as the plan found it, so it follows the ground as it is laid (settle.rs).
    #[serde(skip)]
    pub grounded: bool,
}

impl Seated {
    /// Its box on the ground: its middle, its yaw and its half across and deep along its own x and z. A building of the
    /// plan library turns its plan's box with it; anything else is its footprint, square to the world.
    pub(crate) fn frame(&self) -> ([f64; 2], f64, [f64; 2]) {
        let plan = self.building.then(|| crate::book::plans().get(&self.model)).flatten();
        if let Some(measure) = plan {
            let middle = [(measure.min[0] + measure.max[0]) / 2.0, (measure.min[2] + measure.max[2]) / 2.0];
            let half = [(measure.max[0] - measure.min[0]) / 2.0, (measure.max[2] - measure.min[2]) / 2.0];
            return (town::standing::placed([self.at[0], self.at[1]], self.yaw, middle), self.yaw, half);
        }
        let [west, north, east, south] = self.footprint;
        // Square to the world its own z runs north, so its depth runs along -y.
        ([(west + east) / 2.0, (north + south) / 2.0], 0.0, [(east - west) / 2.0, (south - north) / 2.0])
    }

    /// A world point in its box's own frame, across and deep from its middle; and back.
    pub(crate) fn local(&self, at: [f64; 2]) -> ([f64; 2], [f64; 2]) {
        let (middle, yaw, half) = self.frame();
        let (sine, cosine) = land::exact::sin_cos(yaw.to_radians());
        let off = [at[0] - middle[0], at[1] - middle[1]];
        ([off[0] * cosine + off[1] * sine, off[0] * sine - off[1] * cosine], half)
    }

    pub(crate) fn world(&self, local: [f64; 2]) -> [f64; 2] {
        let (middle, yaw, _) = self.frame();
        town::standing::placed(middle, yaw, local)
    }

    /// The point of its box nearest `at` (`at` itself inside it), and how far off that is.
    #[must_use]
    pub fn nearest(&self, at: [f64; 2]) -> ([f64; 2], f64) {
        let (local, half) = self.local(at);
        let clamped = [local[0].clamp(-half[0], half[0]), local[1].clamp(-half[1], half[1])];
        (self.world(clamped), distance(local, clamped))
    }

    /// How far a point lies outside its box, metres; 0 inside it.
    #[must_use]
    pub fn gap(&self, at: [f64; 2]) -> f64 {
        self.nearest(at).1
    }

    /// A point inside its box carried out across its nearest side to `past` metres beyond it.
    #[must_use]
    pub fn out_past(&self, at: [f64; 2], past: f64) -> [f64; 2] {
        let (local, half) = self.local(at);
        let sides = [
            (half[0] - local[0], [half[0] + past, local[1]]),
            (local[0] + half[0], [-half[0] - past, local[1]]),
            (half[1] - local[1], [local[0], half[1] + past]),
            (local[1] + half[1], [local[0], -half[1] - past]),
        ];
        let side = sides.into_iter().min_by(|first, second| first.0.total_cmp(&second.0)).map_or(local, |side| side.1);
        self.world(side)
    }

    /// How far a segment passes from its box: 0 where it runs into it.
    #[must_use]
    pub fn off_line(&self, from: [f64; 2], to: [f64; 2]) -> f64 {
        let ((from, half), (to, _)) = (self.local(from), self.local(to));
        crate::paths::rect_off_line([-half[0], -half[1], half[0], half[1]], from, to)
    }
}

/// A quarter of a village: a way-side's run of plots, or a square's ring of shops; its middle and its bounds (west,
/// north, east, south).
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Quarter {
    pub at: [f64; 2],
    pub bounds: [f64; 4],
}

/// Everything a layout stands: its villages' buildings, props, ways, squares and quarters, and its plinths and pads.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Seating {
    /// Its villages' quarters, which a hamlet's terraces and lobes stand toward.
    #[serde(skip)]
    pub quarters: Vec<Quarter>,
    pub buildings: Vec<Seated>,
    pub props: Vec<Seated>,
    /// Its villages' ways, each point with the ground's height under it, and their squares.
    pub ways: Vec<Way>,
    pub squares: Vec<Square>,
    pub solids: Vec<Solid>,
    /// The rooms of the buildings walked into: their linings, floors, ceilings and stairs.
    pub rooms: Vec<Solid>,
    /// Boxes a body meets that are not each one solid: a room's walls, floors, ceilings and stairs, a wing too low to
    /// enter.
    #[serde(skip)]
    pub walls: Vec<crate::collide::Box3>,
    pub pads: Vec<Pad>,
    /// Each bridge, from its deck's one end to the other and how far either side its pieces stand, so it is moved as
    /// a whole.
    #[serde(skip)]
    pub bridges: Vec<[f64; 5]>,
}

/// A model's footprint (west, north, east, south) where it stands at `origin` turned `yaw` degrees.
pub(crate) fn footprint(measure: &crate::book::Measure, origin: [f64; 2], yaw: f64) -> [f64; 4] {
    let (sine, cosine) = land::exact::sin_cos(yaw.to_radians());
    let corners = [
        [measure.min[0], measure.min[2]],
        [measure.max[0], measure.min[2]],
        [measure.max[0], measure.max[2]],
        [measure.min[0], measure.max[2]],
    ];
    let start = [f64::INFINITY, f64::INFINITY, f64::NEG_INFINITY, f64::NEG_INFINITY];
    corners.iter().fold(start, |[west, north, east, south], &[x, z]| {
        let (world_x, world_y) = (origin[0] + x * cosine + z * sine, origin[1] + x * sine - z * cosine);
        [west.min(world_x), north.min(world_y), east.max(world_x), south.max(world_y)]
    })
}

/// Whether a point is on the section's land: in the field, claimed, dry and not too steep to stand on.
pub(crate) fn holds(field: &Field, section: &[bool], at: [f64; 2]) -> bool {
    field.cell_of(at[0], at[1]).is_some_and(|(column, row)| {
        let cell = field.index(column, row);
        section[cell] && field.water[cell] == Water::Dry
    })
}

/// The ground's lowest and highest under a building's box (half `half` across and deep) at `origin` turned `yaw`
/// degrees, grown by `grow` metres: its corners, edges' middles and middle; None on water.
fn under(ground: &Ground, origin: [f64; 2], yaw: f64, half: [f64; 2], grow: f64) -> Option<(f64, f64)> {
    let mut range = (f64::INFINITY, f64::NEG_INFINITY);
    for across in [-1.0, 0.0, 1.0] {
        for deep in [-1.0, 0.0, 1.0] {
            let [x, y] = town::standing::placed(origin, yaw, [across * (half[0] + grow), deep * (half[1] + grow)]);
            if ground.water_at(x, y) != WaterAt::Dry {
                return None;
            }
            let height = ground.height_at(x, y);
            range = (range.0.min(height), range.1.max(height));
        }
    }
    Some(range)
}

/// The largest rectangle square to the world, about the middle, inside a box half `half` across and deep turned `yaw`
/// degrees: its half-width and half-depth (east and south).
fn inscribed(half: [f64; 2], yaw: f64) -> [f64; 2] {
    let (sine, cosine) = land::exact::sin_cos(yaw.to_radians());
    let (sine, cosine) = (sine.abs(), cosine.abs());
    // A rectangle's corner (east, south) stays inside while east cos + south sin <= half across and east sin + south
    // cos <= half deep.
    let most_south = |east: f64| {
        let first = if sine < 1e-9 { f64::INFINITY } else { (half[0] - east * cosine) / sine };
        let second = if cosine < 1e-9 { f64::INFINITY } else { (half[1] - east * sine) / cosine };
        first.min(second).max(0.0)
    };
    let most_east = if cosine < 1e-9 {
        half[1] / sine
    } else {
        (half[0] / cosine).min(if sine < 1e-9 { f64::INFINITY } else { half[1] / sine })
    };
    (0..=64)
        .map(|step| {
            let east = most_east * f64::from(step) / 64.0;
            [east, most_south(east)]
        })
        .max_by(|first, second| (first[0] * first[1]).total_cmp(&(second[0] * second[1])))
        .unwrap_or([0.0, 0.0])
}

/// Stands a grown village into `seating`: `section` says which of the field's cells it may stand on. Each building is
/// seated on the ground under it as above, the stairs up to its door with it; each prop and wall stands where it holds.
pub fn seat(seating: &mut Seating, book: &Book, town: &Town, ground: &Ground, (field, section): (&Field, &[bool])) {
    let mut kept: Vec<Option<f64>> = Vec::with_capacity(town.buildings.len());
    for building in &town.buildings {
        kept.push(seat_building(seating, book, building, ground, (field, section)));
    }
    // A building's footing comes first of its stands, then its stairs: the stairs keep with their building.
    let mut footing = 0;
    for stand in &town.stands {
        match stand.kind {
            StandKind::Plinth | StandKind::Podium => footing += 1,
            StandKind::Stairs => {
                let Some(level) = kept.get(footing.max(1) - 1).copied().flatten() else { continue };
                let top =
                    town::grown::Stand { at: [stand.at[0], stand.at[1], level - 1.0], size: [1.0, 1.0, 1.0], ..*stand };
                seating.solids.push(city::grown::solid(stand, Some(&top)));
            }
            StandKind::Wall => {
                if holds(field, section, [stand.at[0], stand.at[1]]) {
                    seating.solids.push(city::grown::solid(stand, None));
                }
            }
        }
    }
    for prop in &town.props {
        let origin = [prop.at[0], prop.at[1]];
        if !holds(field, section, origin) {
            continue;
        }
        let print = book
            .measure(prop.model, false)
            .map_or([origin[0], origin[1], origin[0], origin[1]], |measure| footprint(measure, origin, prop.yaw));
        seating.props.push(Seated {
            model: prop.model,
            at: prop.at,
            yaw: prop.yaw,
            building: false,
            footprint: print,
            kind: String::new(),
            open: false,
            grounded: true,
        });
    }
    seating.ways.extend(town.ways.iter().cloned());
    seating.squares.extend(town.squares.iter().cloned());
    seating.quarters.extend(town.quarters.iter().map(|quarter| Quarter {
        at: quarter.at,
        bounds: [quarter.bounds[0][0], quarter.bounds[0][1], quarter.bounds[1][0], quarter.bounds[1][1]],
    }));
}

/// Seats one grown building, its plinth and its pad; its floor's level, or None where the land does not hold it.
fn seat_building(
    seating: &mut Seating,
    book: &Book,
    building: &town::grown::Building,
    ground: &Ground,
    (field, section): (&Field, &[bool]),
) -> Option<f64> {
    let measure = book.measure(building.plan, true)?;
    let (origin, yaw) = ([building.at[0], building.at[1]], building.yaw);
    let half = [(measure.max[0] - measure.min[0]) / 2.0, (measure.max[2] - measure.min[2]) / 2.0];
    let ring = [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]]
        .map(|[across, deep]| town::standing::placed(origin, yaw, [across * half[0], deep * half[1]]));
    if !ring.iter().all(|&corner| holds(field, section, corner)) {
        return None;
    }
    let (lowest, highest) = under(ground, origin, yaw, half, 0.3)?;
    if highest - lowest > SEAT_RELIEF_M {
        return None;
    }
    let level = ((highest - SINK_M) * 20.0).round() / 20.0;
    if level - lowest > 0.12 {
        let base = lowest - FOOTING_M;
        let size = [2.0 * half[0] + 0.3, 2.0 * half[1] + 0.3, level - base];
        let plinth = Solid::upright(Shape::Block, [origin[0], origin[1], base], size, Material::Stone);
        seating.solids.push(plinth.turned(yaw.to_radians()));
    }
    let [east, south] = inscribed(half, yaw);
    seating.pads.push(Pad::flat([origin[0] - east, origin[1] - south, origin[0] + east, origin[1] + south], level));
    let print = footprint(measure, origin, yaw);
    seating.buildings.push(Seated {
        model: building.plan,
        at: [origin[0], origin[1], level],
        yaw,
        building: true,
        footprint: print,
        kind: building.kind.clone(),
        open: false,
        grounded: false,
    });
    Some(level)
}

/// How far a way's end keeps off every building, metres: a track's half-width and the metre a way keeps off a wall, so
/// a way leaving it never runs through a wall beside it.
const HUB_CLEAR_M: f64 = crate::paths::Tier::Track.width() / 2.0 + crate::paths::KEEP_OFF_M;

/// How far apart a village's ways are read for a hub, metres.
const HUB_STEP_M: f64 = 2.0;

/// Where a layout's paths end in a village of `reach` round `at`: the point of its ways nearest its middle that keeps a
/// track's way clear of its buildings (else the nearest), so a path runs on along its way: of its streets where it has
/// one (a hamlet's, wide enough for a track), else of its path in (a small place's, ending before its door). Where its
/// buildings stand round its middle (a coven's huts round its clearing), or it has no way, the middle itself: a way
/// stops at the rim of what stands there (`clearing::rim_of`).
#[must_use]
pub fn hub(seating: &Seating, (at, reach): ([f64; 2], f64)) -> [f64; 2] {
    let points_of = |street: bool| -> Vec<[f64; 2]> {
        seating
            .ways
            .iter()
            .filter(|way| (way.width >= crate::paths::Tier::Track.width()) == street)
            .flat_map(|way| way.points.windows(2))
            .flat_map(|pair| {
                let (from, to) = ([pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]]);
                let steps = (distance(from, to) / HUB_STEP_M).ceil().max(1.0);
                (0..=steps as u32).map(move |step| {
                    let share = f64::from(step) / steps;
                    [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]
                })
            })
            .filter(|&point| distance(point, at) <= reach)
            .collect()
    };
    let mut points = points_of(true);
    let ringed =
        seating.buildings.iter().filter(|seated| seated.gap(at) <= crate::clearing::MIDDLE_BUILDINGS_M).count() > 1;
    if points.is_empty() && !ringed {
        points = points_of(false);
    }
    let clear = |point: &&[f64; 2]| seating.buildings.iter().all(|seated| seated.gap(**point) >= HUB_CLEAR_M);
    let nearest = |first: &&[f64; 2], second: &&[f64; 2]| distance(**first, at).total_cmp(&distance(**second, at));
    points.iter().filter(clear).min_by(nearest).or_else(|| points.iter().min_by(nearest)).copied().unwrap_or(at)
}

/// The villages' ways as paths, of their own tiers, for what keeps off every way.
#[must_use]
pub fn streets(seating: &Seating) -> Vec<crate::paths::Path> {
    use crate::paths::{Path, Tier};
    seating
        .ways
        .iter()
        .map(|way| Path {
            tier: if way.width >= Tier::Street.width() { Tier::Street } else { Tier::Lane },
            points: way.points.iter().map(|&[x, y, _]| [x, y]).collect(),
            crossings: Vec::new(),
            heights: Vec::new(),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_way_ends_on_the_village_s_street_nearest_the_middle_that_keeps_a_track_off_every_building() {
        let way = |width: f64, points: Vec<[f64; 3]>| Way { kind: town::grown::WayKind::Street, width, points };
        let house = |footprint: [f64; 4]| Seated {
            model: 1,
            at: [0.0; 3],
            yaw: 0.0,
            building: true,
            footprint,
            kind: "house".to_owned(),
            open: true,
            grounded: true,
        };
        // The street's nearest point half a metre off a house's wall, its point 10 m on well clear of it; a lane
        // through the middle comes after a street.
        let mut seating = Seating {
            ways: vec![
                way(6.0, vec![[1.0, 0.0, 0.0], [1.0, 10.0, 0.0]]),
                way(3.5, vec![[-5.0, 0.0, 0.0], [5.0, 0.0, 0.0]]),
            ],
            buildings: vec![house([1.5, -5.0, 10.0, 5.0])],
            ..Seating::default()
        };
        assert_eq!(hub(&seating, ([0.0, 0.0], 50.0)), [1.0, 10.0]);
        // None clear: the nearest all the same; none within reach or no way: the middle.
        seating.buildings.push(house([-6.0, 5.5, 6.0, 14.0]));
        assert_eq!(hub(&seating, ([0.0, 0.0], 50.0)), [1.0, 0.0]);
        assert_eq!(hub(&seating, ([100.0, 0.0], 50.0)), [100.0, 0.0]);
        // A lane alone: its point nearest the middle clear of the house; ringed by buildings, the middle.
        seating.ways.remove(0);
        seating.buildings.truncate(1);
        assert_eq!(hub(&seating, ([0.0, 0.0], 50.0)), [-3.0, 0.0]);
        seating.buildings.push(house([-6.0, -6.0, -4.0, -4.0]));
        assert_eq!(hub(&seating, ([0.0, 0.0], 50.0)), [0.0, 0.0]);
        assert_eq!(hub(&Seating::default(), ([3.0, 4.0], 50.0)), [3.0, 4.0]);
    }

    #[test]
    fn a_turned_box_holds_the_largest_square_rectangle_inside_it() {
        assert_eq!(inscribed([5.0, 2.0], 0.0), [5.0, 2.0]);
        let quarter = inscribed([5.0, 2.0], 90.0);
        assert!((quarter[0] - 2.0).abs() < 1e-9 && (quarter[1] - 5.0).abs() < 1e-9, "{quarter:?}");
        // At 45 degrees a square's inscribed square is half its area, each of its corners on the turned edges.
        let [east, south] = inscribed([4.0, 4.0], 45.0);
        assert!((east * south - 8.0).abs() < 0.1 && east > 2.5 && south > 2.5, "{east} {south}");
        let (sine, cosine) = land::exact::sin_cos(45_f64.to_radians());
        assert!(east * cosine + south * sine <= 4.0 + 1e-9 && east * sine + south * cosine <= 4.0 + 1e-9);
    }

    #[test]
    fn a_footprint_turned_a_quarter_swaps_its_width_and_depth() {
        let measure = crate::book::Measure {
            min: [-5.0, 0.0, -2.0],
            max: [5.0, 4.0, 2.0],
            grid: None,
            plan: Vec::new(),
            doors: Vec::new(),
        };
        let straight = footprint(&measure, [0.0, 0.0], 0.0);
        let quarter = footprint(&measure, [0.0, 0.0], 90.0);
        assert!((straight[2] - straight[0] - 10.0).abs() < 1e-9 && (straight[3] - straight[1] - 4.0).abs() < 1e-9);
        assert!((quarter[2] - quarter[0] - 4.0).abs() < 1e-9 && (quarter[3] - quarter[1] - 10.0).abs() < 1e-9);
    }
}
