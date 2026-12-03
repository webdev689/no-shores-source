//! A city's dense middle built in rows: along both sides of every way within `dense_reach` of its heart, each building
//! laid to its plan's width against the last, so their side walls stand together in one frontage, two storeys or
//! more where a plan of the kind stands so. The plots there then fill whatever the rows left (`built`).

use crate::Draws;
use crate::districts::{District, Use};
use crate::kinds::{Kind, Trade};
use crate::plots::{SAMPLE_M, SETBACK_M, corners};
use crate::site::{Land, Settlement, Site};
use crate::standing::{Anchor, Front, Lot, Works, along, hypot, plan_for, side_inset, storeyed, yaw_of};
use crate::ways::to_segment;

/// How far from its heart's middle a city stands in rows, as a share of its reach: some 615 m in a port city.
const DENSE_SHARE: f64 = 0.22;
/// The most a row's building spans along its way and runs back from it, drawn a building at a time, metres.
const ROW_WIDTH_M: [f64; 2] = [8.2, 12.5];
const ROW_DEPTH_M: [f64; 2] = [11.0, 16.0];
/// The shallower most a row's building runs back where the deeper does not stand, metres.
const SHALLOWER_M: [f64; 2] = [11.5, 9.0];
/// How far on a row looks again where a building does not stand, metres: a little the first few times past where one
/// stood, then further.
const ROW_STEP_M: f64 = 0.5;
const CLOSE_MISSES: u32 = 8;
const FAR_STEP_M: f64 = 1.0;
/// Half the width of the strip along a row's front read for taken ground before any plan is drawn, metres: within the
/// narrowest building's walls.
const FOOT_HALF_M: f64 = 3.0;
/// What a row's building's doorstep holds, by a draw under each share in turn: a bench, a trough, or nothing past the
/// last. A crate's model draws 130 triangles to a bench's 40, so the crates stand in the markets' carts alone.
const FRONTAGE: &[(f64, u32)] = &[(0.18, 41105), (0.3, TROUGH)];
const TROUGH: u32 = 41209;
/// How far in from the end of a row's building's front its doorstep's prop stands, and how far out from its front
/// toward its way, metres: within the metre it stands back from the way, off the way's edge.
const DOORSTEP_END_M: f64 = 1.3;
const DOORSTEP_OUT_M: f64 = 0.36;
/// The least room behind a row's front for two rows back to back, and the most read, metres.
const TWO_ROWS_M: f64 = 20.0;
const ROOM_MOST_M: f64 = 40.0;
/// How far round a point the ways are gathered to find the room behind a row: the widest way's half width, metres.
const ROOM_READ_M: f64 = 8.0;
/// The most buildings a terrace runs to, the most its row turns from its first building, degrees, and the widest gap
/// along it, metres: the page draws a terrace far off as one mass, straight along its first.
const TERRACE_MOST: usize = 14;
const TERRACE_TURN_DEGREES: f64 = 14.0;
const TERRACE_GAP_M: f64 = 2.6;
/// How many of a kind's plans are drawn looking for one of two storeys or more.
const STOREY_TRIES: i64 = 3;

/// A way's points on the ground and how far along it each stands.
struct Run {
    points: Vec<[f64; 2]>,
    along: Vec<f64>,
}

impl Run {
    fn new(points: &[[f64; 3]]) -> Self {
        let points: Vec<[f64; 2]> = points.iter().map(|point| [point[0], point[1]]).collect();
        let mut along = vec![0.0];
        for pair in points.windows(2) {
            along.push(along[along.len() - 1] + hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]));
        }
        Self { points, along }
    }

    fn length(&self) -> f64 {
        self.along[self.along.len() - 1]
    }

    /// The point `distance` along it, held to its ends.
    fn at(&self, distance: f64) -> [f64; 2] {
        let next = self.along.partition_point(|&reached| reached < distance).clamp(1, self.points.len() - 1);
        let (from, to) = (self.points[next - 1], self.points[next]);
        let span = self.along[next] - self.along[next - 1];
        let share = if span > 0.0 { ((distance - self.along[next - 1]) / span).clamp(0.0, 1.0) } else { 0.0 };
        [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]
    }
}

/// How far from its heart's middle a site stands in rows, metres: a share of a city's reach, none for a village.
#[must_use]
pub fn dense_reach(site: &Site) -> f64 {
    if site.kind == Settlement::Town { DENSE_SHARE * site.reach.most() } else { 0.0 }
}

impl<L: Land> Works<'_, L> {
    /// Stands the rows of a city's dense middle round `heart`; their terraces, each a run of its buildings' numbers
    /// standing wall to wall in turn along a way, no longer than `TERRACE_MOST` and turning no more than
    /// `TERRACE_TURN_DEGREES` from its first.
    pub fn rows(&mut self, heart: [f64; 2], district_at: &impl Fn([f64; 2]) -> District) -> Vec<Vec<usize>> {
        let mut terraces: Vec<Vec<usize>> = Vec::new();
        let dense = dense_reach(self.site);
        for number in 0..self.ways.list.len() {
            let run = Run::new(&self.ways.list[number].points);
            if run.points.len() < 2 {
                continue;
            }
            for side in [1_i8, -1] {
                // where the next building's near wall stands along the way
                let mut wall = 0.0;
                let mut tried = 0_i64;
                let mut missed = 0;
                let mut terrace: Vec<usize> = Vec::new();
                // where the terrace's last building's far wall stands along the way
                let mut last_far = f64::NEG_INFINITY;
                while wall < run.length() {
                    let at = run.at(wall);
                    if hypot(at[0] - heart[0], at[1] - heart[1]) > dense {
                        wall += ROW_STEP_M;
                        continue;
                    }
                    tried += 1;
                    match self.row_building(number, side, &run, wall, district_at(at), tried) {
                        Some((building, far)) => {
                            if let Some(&first) = terrace.first() {
                                let turn = (self.buildings[building].yaw - self.buildings[first].yaw).abs();
                                let broken = wall - last_far > TERRACE_GAP_M;
                                let turned = turn.min(360.0 - turn) > TERRACE_TURN_DEGREES;
                                if broken || turned || terrace.len() >= TERRACE_MOST {
                                    terraces.push(std::mem::take(&mut terrace));
                                }
                            }
                            terrace.push(building);
                            (wall, last_far) = (far, far);
                            missed = 0;
                        }
                        None => {
                            // a hair on just past a row's end, further on once the ground has refused a few times
                            missed += 1;
                            wall += if missed <= CLOSE_MISSES { ROW_STEP_M } else { FAR_STEP_M };
                        }
                    }
                }
                if !terrace.is_empty() {
                    terraces.push(terrace);
                }
            }
        }
        terraces
    }

    /// What stands before a row's building, in the strip between its front and its way, at the end of its front
    /// away from its door: now and then a bench or a trough, as a street's doorsteps hold them.
    fn dress(&mut self, lot: &Lot, wide: f64, building: usize, draws: &mut Draws) {
        let draw = draws.draw();
        let Some(&(_, model)) = FRONTAGE.iter().find(|&&(share, _)| draw < share) else {
            return;
        };
        let across = [-lot.facing[1], lot.facing[0]];
        let door = self.buildings[building].door;
        let toward_door = (door[0] - lot.front[0]) * across[0] + (door[1] - lot.front[1]) * across[1];
        let end = along(lot.front, across, -toward_door.signum() * (wide / 2.0 - DOORSTEP_END_M));
        // a trough runs along the front, the rest face the way
        let yaw = if model == TROUGH { yaw_of(across) } else { yaw_of(lot.facing) };
        self.prop(model, along(end, lot.facing, DOORSTEP_OUT_M), yaw, true);
    }

    /// How far from a row's front, going `back` (a unit heading), the edge of the nearest other way stands, metres;
    /// `ROOM_MOST_M` where none stands nearer.
    fn room_behind(&self, front: [f64; 2], back: [f64; 2], own: usize) -> f64 {
        let end = along(front, back, ROOM_MOST_M);
        let low = [front[0].min(end[0]) - ROOM_READ_M, front[1].min(end[1]) - ROOM_READ_M];
        let high = [front[0].max(end[0]) + ROOM_READ_M, front[1].max(end[1]) + ROOM_READ_M];
        let near: Vec<_> = self.ways.segments_near(low, high).filter(|&(way, ..)| way != own).collect();
        let mut out = 0.0;
        while out < ROOM_MOST_M {
            let at = along(front, back, out);
            if near.iter().any(|&(way, from, to)| to_segment(at, from, to) <= self.ways.list[way].width / 2.0) {
                return out;
            }
            out += 1.0;
        }
        ROOM_MOST_M
    }

    /// A row's building with its near wall `wall` along its way: its number and where its far wall stands along the
    /// way, or None where none stands there. Its kind by its district's shares, a house where none of that kind fits.
    fn row_building(
        &mut self,
        number: usize,
        side: i8,
        run: &Run,
        wall: f64,
        district: District,
        tried: i64,
    ) -> Option<(usize, f64)> {
        let width = self.ways.list[number].width;
        let (from, to) = (run.at(wall), run.at(wall + ROW_WIDTH_M[0]));
        let length = hypot(to[0] - from[0], to[1] - from[1]).max(1e-9);
        let back = [f64::from(side) * -(to[1] - from[1]) / length, f64::from(side) * (to[0] - from[0]) / length];
        let front = along([(from[0] + to[0]) / 2.0, (from[1] + to[1]) / 2.0], back, width / 2.0 + SETBACK_M);
        // ground already taken or another way at its front: nothing stands here, found before any plan is drawn
        let foot = along(front, back, 0.5);
        if self.taken(&corners(foot, back, FOOT_HALF_M, 0.5)) || self.room_behind(foot, back, number) < 1.0 {
            return None;
        }
        let seed = i64::from(self.site.seed);
        let mut draws = Draws::new(land::exact::hash32(&[seed, 33, number as i64, i64::from(side), tried]));
        let kind = match district.draw_use(draws.draw()) {
            Use::Build(Kind::Shop(_)) => Kind::Shop(Trade::ALL[draws.whole(0, Trade::ALL.len() as u32 - 1) as usize]),
            Use::Build(kind) => kind,
            Use::Graves => Kind::House,
        };
        let (most_wide, drawn_deep) =
            (draws.between(ROW_WIDTH_M[0], ROW_WIDTH_M[1]), draws.between(ROW_DEPTH_M[0], ROW_DEPTH_M[1]));
        // the room behind: too little for two rows back to back, one runs through to the way behind; else each half
        let room = self.room_behind(front, back, number);
        let drawn_deep = if room < TWO_ROWS_M { room - 0.3 } else { drawn_deep.min((room - SETBACK_M) / 2.0) };
        let kinds = if kind == Kind::House { vec![kind] } else { vec![kind, Kind::House] };
        // shallower where the rows behind or another way leave less room
        let depths = [drawn_deep, SHALLOWER_M[0], SHALLOWER_M[1]].into_iter().filter(|&deep| deep <= drawn_deep);
        for (try_deep, most_deep) in depths.enumerate() {
            for &kind in &kinds {
                for attempt in 0..STOREY_TRIES {
                    let key = [seed, 34, number as i64, i64::from(side), tried, try_deep as i64, attempt];
                    let drawn = Draws::new(land::exact::hash32(&key));
                    let Some((plan, [wide, deep], _)) =
                        plan_for(self.site.look, kind, most_wide, most_deep, &mut drawn.clone())
                    else {
                        break;
                    };
                    if !storeyed(plan) && attempt + 1 < STOREY_TRIES {
                        continue;
                    }
                    // its box laid from a wall's inset before its near wall, square to the way between its ends
                    let inset = side_inset(plan);
                    let (from, to) = (run.at(wall - inset), run.at(wall - inset + wide));
                    let chord = [to[0] - from[0], to[1] - from[1]];
                    let length = hypot(chord[0], chord[1]);
                    if length < wide / 2.0 {
                        return None;
                    }
                    let heading = [chord[0] / length, chord[1] / length];
                    let normal = [f64::from(side) * -heading[1], f64::from(side) * heading[0]];
                    // set back from the way itself where it bows toward the building between its ends
                    let (chord_middle, way_middle) =
                        ([(from[0] + to[0]) / 2.0, (from[1] + to[1]) / 2.0], run.at(wall - inset + wide / 2.0));
                    let bow =
                        (way_middle[0] - chord_middle[0]) * normal[0] + (way_middle[1] - chord_middle[1]) * normal[1];
                    let out = width / 2.0 + SETBACK_M + bow.max(0.0);
                    let lot = Lot {
                        front: along(chord_middle, normal, out),
                        facing: [-normal[0], -normal[1]],
                        width: wide + 0.001,
                        depth: deep + 0.001,
                        gap: SETBACK_M,
                        fronts: Front::Way(number),
                        anchor: Anchor { district, way: number, sample: (wall / SAMPLE_M) as usize, side },
                        abut: true,
                    };
                    if let Some(building) = self.stand(&lot, kind, &mut drawn.clone()) {
                        self.dress(&lot, wide, building, &mut draws);
                        return Some((building, wall - 2.0 * inset + wide));
                    }
                    break;
                }
            }
        }
        None
    }
}
