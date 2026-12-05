//! A village grown on open land (`town::grown::grow`), stood on it: each building seated on its own footprint, turned
//! to face its way, level with the highest ground under it and on a stone plinth turned with it where the ground falls
//! away, its pad strips square to the world under that whole footprint; a building the land cannot hold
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

impl Seating {
    /// The building nearest a point by its turned box: what a pad or a flight of stairs there belongs to.
    #[must_use]
    pub fn owner(&self, at: [f64; 2]) -> Option<&Seated> {
        self.buildings.iter().min_by(|first, second| first.gap(at).total_cmp(&second.gap(at)))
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
    /// With heights, its hamlets' lanes' ramps and terraces as their houses were seated for them (`hamlets::plan`),
    /// each with its hamlet's middle.
    #[serde(skip)]
    pub terraces: Vec<([f64; 2], [f64; 7])>,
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
    /// Each deck a body walks out over the water past the claim (a harbour's quay, wharf, mole and fort), from one end
    /// to the other and how far either side it reaches, so the section holds it.
    #[serde(skip)]
    pub decks: Vec<[f64; 5]>,
    /// Where a harbour's ships lie, each its middle and the bearing her bow points (radians clockwise from north): the
    /// first at its quay, the rest at anchor off it (`pieces_harbour`).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub moorings: Vec<[f64; 3]>,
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

/// Stands a grown village into `seating`: `section` says which of the field's cells it may stand on, and `keep` which
/// of its buildings stand. Each building is seated on the ground under it as above, the stairs up to its door with it;
/// each prop and wall stands where it holds.
pub fn seat(
    seating: &mut Seating,
    (book, town): (&Book, &Town),
    ground: &Ground,
    (field, section): (&Field, &[bool]),
    keep: &dyn Fn(&town::grown::Building) -> bool,
) {
    let mut kept: Vec<Option<f64>> = Vec::with_capacity(town.buildings.len());
    for building in &town.buildings {
        kept.push(keep(building).then(|| seat_building(seating, book, building, ground, (field, section))).flatten());
    }
    // A building's footing comes first of its stands, then its stairs: the stairs keep with their building, their
    // door's end at its floor as seated here.
    let (mut footings, mut footing) = (0, None);
    for stand in &town.stands {
        match stand.kind {
            StandKind::Plinth | StandKind::Podium => {
                footings += 1;
                footing = Some(*stand);
            }
            StandKind::Stairs => {
                let Some(level) = kept.get(footings.max(1) - 1).copied().flatten() else { continue };
                let Some(stairs) = footing.and_then(|footing| stairs_from(stand, &footing, level)) else { continue };
                let floor =
                    town::grown::Stand { at: [stand.at[0], stand.at[1], level - 1.0], size: [1.0; 3], ..*stand };
                seating.solids.push(city::grown::solid(&stairs, Some(&floor)));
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

/// A town's stairs from its door's sill, as its town stood the door on `footing`, moved so their door's end stands at
/// the floor's `level` as seated here, their far end where it was; none where that leaves them no rise.
fn stairs_from(stairs: &town::grown::Stand, footing: &town::grown::Stand, level: f64) -> Option<town::grown::Stand> {
    let ([x, y, low], [across, deep, high]) = (stairs.at, stairs.size);
    // As the city lays them: high at the door where the sill stands over the flight's middle, so the far end is the
    // other; the flight turns round where the floor as seated stands the other side of the far end.
    let far = if footing.at[2] + footing.size[2] > low + high / 2.0 { low } else { low + high };
    let rise = (level - far).abs();
    (rise > STAIRS_LEAST_M).then_some(town::grown::Stand {
        at: [x, y, level.min(far)],
        size: [across, deep, rise],
        ..*stairs
    })
}

/// The least a flight of stairs rises to be laid, metres: less is a door at its way's height.
const STAIRS_LEAST_M: f64 = 0.05;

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
    // Its pad levels the ground under its whole turned footprint: strips square to the world, each within
    // `STRIPS_KEEP_M` of it, as its boxes are.
    let strips = city::hug::strips(ring, 0.0, 1.0, crate::collide::STRIPS_KEEP_M);
    seating
        .pads
        .extend(strips.iter().map(|&[west, north, east, south, ..]| Pad::flat([west, north, east, south], level)));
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

/// Where a layout's paths end in a village of `reach` round `at`: the point of its streets (ways a track fits along, a
/// hamlet's) nearest its middle that keeps a track's way clear of its buildings (else the nearest), so a path runs on
/// along its street. A small place's path in is a lane narrower than a track: its paths end at its middle as every
/// other area's do, the open ground its lane runs through to its building beyond (`compose`), stopping at the rim of a
/// ring of buildings there (`clearing::rim_of`).
#[must_use]
pub fn hub(seating: &Seating, (at, reach): ([f64; 2], f64)) -> [f64; 2] {
    let points: Vec<[f64; 2]> = seating
        .ways
        .iter()
        .filter(|way| way.width >= crate::paths::Tier::Track.width())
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
        .collect();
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

    /// Ground rising 0.2 m a metre east, and a section holding it all.
    fn sloped() -> (Ground, Field) {
        let mut land = land::grid::Grid::new(40, 40, -1000.0, -1000.0, 50.0).like(100.0);
        for (at, height) in land.data.iter_mut().enumerate() {
            *height = 100.0 + 0.2 * (-1000.0 + 50.0 * (at % 40) as f64);
        }
        let coast = land.like(land::relief::COAST_REACH_M);
        let edits = land::edits::Edits::default();
        let ground = Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &edits, 1);
        (ground, Field::level(-96.0, -96.0, 24, 24))
    }

    /// A house of the plan library standing at the origin, turned `yaw`.
    fn house(yaw: f64) -> town::grown::Building {
        use town::districts::District;
        let anchor = town::grown::Anchor { district: District::Residential, way: 0, sample: 0, side: 1 };
        town::grown::Building {
            anchor,
            plan: town::plan_library::FIRST_PLAN_ID,
            kind: "house".to_owned(),
            at: [0.0, 0.0, 0.0],
            yaw,
            corners: [[0.0; 2]; 4],
            door: [0.0; 3],
            front: town::grown::Front::Clearing,
            district: District::Residential,
            footing: town::grown::Footing::Plinth { low: 0.0 },
        }
    }

    #[test]
    fn a_turned_building_s_pads_level_the_ground_under_its_whole_footprint_on_a_slope() {
        for yaw in [30.0, 45.0] {
            let (mut ground, field) = sloped();
            let section = vec![true; field.columns * field.rows];
            let town = Town { buildings: vec![house(yaw)], ..Town::default() };
            let mut seating = Seating::default();
            seat(&mut seating, (&Book::default(), &town), &ground, (&field, &section), &|_| true);
            let building = &seating.buildings[0];
            ground.pads = seating.pads.clone().into();
            let (_, _, half) = building.frame();
            // Every point inside its walls, a quarter metre apart: the ground there no higher than its floor.
            let steps = |half: f64| (-(half / 0.25) as i32..=(half / 0.25) as i32).map(|step| f64::from(step) * 0.25);
            for across in steps(half[0]) {
                for deep in steps(half[1]) {
                    let [x, y] = building.world([across, deep]);
                    let over = ground.height_at(x, y) - building.at[2];
                    assert!(
                        over <= 1e-9,
                        "at {yaw} degrees the ground stands {over:.3} m over the floor at {x:.2},{y:.2}"
                    );
                }
            }
        }
    }

    #[test]
    fn a_flight_of_stairs_meets_the_floor_as_seated() {
        use town::grown::{Stand, StandKind};
        let footing = Stand::new(StandKind::Plinth, [0.0, 0.0, 9.0], [8.0, 8.0, 1.0], 30.0);
        // Up to a sill over its way: its door's end, once 10 m up, now at the seated floor; its foot where it was.
        let up = Stand::new(StandKind::Stairs, [0.0, 6.0, 9.0], [1.2, 3.0, 1.0], 30.0);
        let moved = stairs_from(&up, &footing, 10.15).expect("it rises");
        assert!((moved.at[2] - 9.0).abs() < 1e-9 && (moved.at[2] + moved.size[2] - 10.15).abs() < 1e-9, "{moved:?}");
        // Seated over its way after all: the flight turns round, up from the way to the floor.
        let crossed = stairs_from(&up, &footing, 8.5).expect("it rises");
        assert!((crossed.at[2] - 8.5).abs() < 1e-9 && (crossed.size[2] - 0.5).abs() < 1e-9, "{crossed:?}");
        // Down to a sill under its way: its door's end at the floor, its far end on the way where it was.
        let down = Stand::new(StandKind::Stairs, [0.0, 6.0, 10.0], [1.2, 3.0, 1.0], 30.0);
        let moved = stairs_from(&down, &footing, 9.9).expect("it rises");
        assert!((moved.at[2] - 9.9).abs() < 1e-9 && (moved.at[2] + moved.size[2] - 11.0).abs() < 1e-9, "{moved:?}");
        // A sill at its way's height: no flight.
        assert!(stairs_from(&up, &footing, 9.02).is_none());
    }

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
        // through the middle is too narrow for a track.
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
        // A lane alone (a small place's path in): the middle.
        seating.ways.remove(0);
        assert_eq!(hub(&seating, ([0.0, 0.0], 50.0)), [0.0, 0.0]);
        assert_eq!(hub(&Seating::default(), ([3.0, 4.0], 50.0)), [3.0, 4.0]);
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
