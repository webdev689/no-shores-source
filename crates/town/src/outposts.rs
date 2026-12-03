//! The small places at a village's scale, each grown at the end of its path in from its first way in: a farm (its
//! farmhouse, its barn beside the path and its fields fenced along it), a keep (its tower inside a curtain wall, its
//! yard between), a graveyard (its chapel, its graves in rows along the contour behind it), a coven (its huts round a
//! clearing, their doors facing in), a shrine (its offerings beside it) and a ruin (its broken stones).

use crate::Draws;
use crate::districts::District;
use crate::footings::{Stand, StandKind};
use crate::kinds::Kind;
use crate::plots::{corners, gap};
use crate::props::{COVEN, KEEP_YARD, RUBBLE, SHRINE};
use crate::site::{Land, Settlement};
use crate::standing::{Anchor, Front, Lot, Works, along, hypot, placed};
use crate::ways::{Way, resampled};
use crate::yards::{SquareKind, middle};

/// How far back a small place's door may stand for its stairs' room, metres.
const DOOR_ROOM_M: f64 = 4.0;
/// How far past a way's edge a lot at its end stands, metres.
const END_GAP_M: f64 = 0.5;
/// A keep's curtain wall: how far it stands out from its tower, a piece's most length, its thickness and height.
const CURTAIN_OUT_M: f64 = 8.0;
const CURTAIN_PIECE_M: f64 = 4.0;
const CURTAIN_M: [f64; 2] = [1.2, 5.0];
/// How far from a coven's middle its huts' fronts stand, and its huts' number.
const CLEARING_M: f64 = 12.0;
const HUTS: usize = 6;
/// A ruin's stones' reach about its middle, and how many are tried.
const RUIN_M: f64 = 18.0;
const RUIN_TRIES: usize = 40;

/// A unit vector.
fn unit(vector: [f64; 2]) -> [f64; 2] {
    let length = (vector[0] * vector[0] + vector[1] * vector[1]).sqrt();
    [vector[0] / length, vector[1] / length]
}

/// A path's end and its heading there (from a point at least 5 m back).
fn end_of(way: &Way) -> ([f64; 2], [f64; 2]) {
    let last = way.points[way.points.len() - 1];
    let end = [last[0], last[1]];
    let back = way
        .points
        .iter()
        .rev()
        .find(|point| hypot(point[0] - end[0], point[1] - end[1]) >= 5.0)
        .unwrap_or(&way.points[0]);
    (end, unit([end[0] - back[0], end[1] - back[1]]))
}

/// A lot for a kind at a point, facing back along `facing`, sized for the kind's largest plan and deep enough that
/// its door may stand back from its way as far as it may, so stairs have room.
fn lot_for(kind: Kind, front: [f64; 2], facing: [f64; 2], gap: f64, fronts: Front, sample: usize, side: i8) -> Lot {
    let size = kind.size();
    Lot {
        front,
        facing,
        width: size.width[1] + 1.0,
        depth: size.depth[1] + 1.0 + 2.0 * DOOR_ROOM_M,
        gap,
        fronts,
        anchor: Anchor { district: District::Residential, way: 0, sample, side },
        abut: false,
    }
}

impl<L: Land> Works<'_, L> {
    /// The small place `kind` at the end of the first way.
    pub fn outpost(&mut self, kind: Settlement) {
        let Some(path) = self.ways.list.first() else { return };
        let (end, heading) = end_of(path);
        let half = path.width / 2.0;
        let mut draws = Draws::new(land::exact::hash32(&[i64::from(self.site.seed), 41]));
        let back = [-heading[0], -heading[1]];
        let at_end =
            |kind: Kind| lot_for(kind, along(end, heading, half + END_GAP_M), back, END_GAP_M, Front::Way(0), 0, 0);
        match kind {
            Settlement::Farm => {
                self.stand(&at_end(Kind::Farmhouse), Kind::Farmhouse, &mut draws);
                self.farmyard(path, &mut draws);
            }
            Settlement::Keep => {
                if let Some(tower) = self.stand(&at_end(Kind::Tower), Kind::Tower, &mut draws) {
                    self.curtain(tower, &mut draws);
                }
            }
            Settlement::Graveyard => {
                if let Some(chapel) = self.stand(&at_end(Kind::Chapel), Kind::Chapel, &mut draws) {
                    let (building, yaw) = (&self.buildings[chapel], self.buildings[chapel].yaw);
                    let ring = building.corners;
                    let deep = hypot(ring[0][0] - ring[1][0], ring[0][1] - ring[1][1]);
                    let (sine, cosine) = land::exact::sin_cos(yaw.to_radians());
                    let look = [-sine, cosine];
                    let centre = along(middle(&ring), look, -(deep / 2.0 + 2.0 + 9.0));
                    self.graves(corners(centre, look, 11.0, 9.0), &mut draws);
                }
            }
            Settlement::Coven => self.coven(end, heading, half, &mut draws),
            Settlement::Shrine => {
                if let Some(shrine) = self.stand(&at_end(Kind::Shrine), Kind::Shrine, &mut draws) {
                    self.offerings(shrine);
                }
            }
            Settlement::Ruin => {
                let centre = along(end, heading, RUIN_M / 2.0);
                let mut laid = 0;
                for _ in 0..RUIN_TRIES {
                    let at = [centre[0] + draws.between(-RUIN_M, RUIN_M), centre[1] + draws.between(-RUIN_M, RUIN_M)];
                    let model = RUBBLE[(draws.draw() * RUBBLE.len() as f64) as usize % RUBBLE.len()];
                    if self.prop(model, at, draws.between(0.0, 360.0), true) {
                        laid += 1;
                    }
                    if laid == 12 {
                        break;
                    }
                }
            }
            Settlement::Town | Settlement::Hamlet | Settlement::Cave => {}
        }
    }

    /// A farm's barn beside its path and its fields fenced along it, back from the farmhouse toward the way in.
    fn farmyard(&mut self, path: &Way, draws: &mut Draws) {
        let reversed: Vec<[f64; 3]> = path.points.iter().rev().copied().collect();
        let half = path.width / 2.0;
        let samples = resampled(&reversed, 4.0);
        let normal = |heading: [f64; 2], side: f64| [-heading[1] * side, heading[0] * side];
        'barn: for (k, &(at, heading)) in samples.iter().enumerate().skip(4).take(6) {
            for side in [1.0, -1.0] {
                let out = normal(heading, side);
                let lot = lot_for(
                    Kind::Barn,
                    along(at, out, half + END_GAP_M),
                    [-out[0], -out[1]],
                    END_GAP_M,
                    Front::Way(0),
                    k,
                    side as i8,
                );
                if self.stand(&lot, Kind::Barn, draws).is_some() {
                    break 'barn;
                }
            }
        }
        let mut next = 0;
        for (k, &(at, heading)) in samples.iter().enumerate().skip(9) {
            if k < next {
                continue;
            }
            let wide = draws.between(20.0, 28.0);
            for side in [1.0, -1.0] {
                let out = normal(heading, side);
                let deep = draws.between(24.0, 34.0);
                let front = along(along(at, heading, wide / 2.0), out, half + 3.0);
                let centre = along(front, out, deep / 2.0);
                self.field(corners(centre, [-out[0], -out[1]], wide / 2.0, deep / 2.0));
            }
            next = k + libm::ceil((wide + 4.0) / 4.0) as usize;
        }
    }

    /// A keep's curtain wall round its tower, open where its path comes through, and its yard's pieces inside.
    fn curtain(&mut self, tower: usize, draws: &mut Draws) {
        let building = &self.buildings[tower];
        let (origin, yaw, ring) = ([building.at[0], building.at[1]], building.yaw, building.corners);
        let wide = hypot(ring[0][0] - ring[3][0], ring[0][1] - ring[3][1]);
        let deep = hypot(ring[0][0] - ring[1][0], ring[0][1] - ring[1][1]);
        let (a, b) = (wide / 2.0 + CURTAIN_OUT_M, deep / 2.0 + CURTAIN_OUT_M);
        let turns = [[-a, -b], [a, -b], [a, b], [-a, b]].map(|corner| placed(origin, yaw, corner));
        for k in 0..4 {
            let (from, to) = (turns[k], turns[(k + 1) % 4]);
            let length = hypot(to[0] - from[0], to[1] - from[1]);
            let run = unit([to[0] - from[0], to[1] - from[1]]);
            let pieces = libm::ceil(length / CURTAIN_PIECE_M);
            let step = length / pieces;
            for piece in 0..pieces as usize {
                let mid = along(from, run, step * (piece as f64 + 0.5));
                let wall = corners(mid, [-run[1], run[0]], step / 2.0, CURTAIN_M[0] / 2.0);
                // open where a way passes: its gate
                let on_way = self.ways.list.iter().any(|way| {
                    way.points.windows(2).any(|pair| {
                        gap(&wall, [pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]]) < way.width / 2.0 + 0.3
                    })
                });
                if on_way || !crate::plots::dry_under(self.land, &wall) {
                    continue;
                }
                let low = self.land.height(mid[0], mid[1]);
                let turn = libm::atan2(run[1], run[0]).to_degrees().rem_euclid(360.0);
                self.stands.push(Stand::new(
                    StandKind::Wall,
                    [mid[0], mid[1], low],
                    [step, CURTAIN_M[0], CURTAIN_M[1]],
                    turn,
                ));
                self.take(wall);
            }
        }
        let mut laid = 0;
        for _ in 0..40 {
            let local = [draws.between(-a + 2.5, a - 2.5), draws.between(-b + 2.5, b - 2.5)];
            let model = KEEP_YARD[(draws.draw() * KEEP_YARD.len() as f64) as usize % KEEP_YARD.len()];
            if self.prop(model, placed(origin, yaw, local), yaw + 90.0 * f64::from(draws.whole(0, 3)), true) {
                laid += 1;
            }
            if laid == 6 {
                break;
            }
        }
    }

    /// A coven's clearing past its path's end, its huts round it with their doors facing in, its pieces in it.
    fn coven(&mut self, end: [f64; 2], heading: [f64; 2], half: f64, draws: &mut Draws) {
        let centre = along(end, heading, half + CLEARING_M + 1.0);
        // its square inside the ring its huts' fronts stand on
        let inner = CLEARING_M * std::f64::consts::FRAC_1_SQRT_2;
        let ring = corners(centre, heading, inner, inner);
        self.squares.push(crate::yards::Square {
            kind: SquareKind::Clearing,
            ring: ring.map(|corner| corner.map(crate::hundredth)),
            level: crate::hundredth(self.land.height(centre[0], centre[1])),
        });
        let toward_path = libm::atan2(-heading[1], -heading[0]);
        for hut in 0..HUTS {
            let turn = toward_path + std::f64::consts::TAU * (hut as f64 + 0.5) / HUTS as f64;
            let (sine, cosine) = land::exact::sin_cos(turn);
            let out = [cosine, sine];
            let lot =
                lot_for(Kind::Hut, along(centre, out, CLEARING_M), [-out[0], -out[1]], 0.0, Front::Clearing, hut, 0);
            self.stand(&lot, Kind::Hut, draws);
        }
        let mut laid = 0;
        for _ in 0..30 {
            let at = [centre[0] + draws.between(-7.0, 7.0), centre[1] + draws.between(-7.0, 7.0)];
            let model = COVEN[(draws.draw() * COVEN.len() as f64) as usize % COVEN.len()];
            if self.prop(model, at, draws.between(0.0, 360.0), true) {
                laid += 1;
            }
            if laid == 5 {
                break;
            }
        }
    }

    /// A shrine's offerings beside it and before it.
    fn offerings(&mut self, shrine: usize) {
        let building = &self.buildings[shrine];
        let (origin, yaw, ring) = ([building.at[0], building.at[1]], building.yaw, building.corners);
        let wide = hypot(ring[0][0] - ring[3][0], ring[0][1] - ring[3][1]);
        let deep = hypot(ring[0][0] - ring[1][0], ring[0][1] - ring[1][1]);
        let spots = [
            [wide / 2.0 + 3.5, 0.0],
            [-wide / 2.0 - 3.5, 0.0],
            [wide / 2.0 + 3.5, -deep / 2.0 - 2.0],
            [-wide / 2.0 - 3.5, -deep / 2.0 - 2.0],
        ];
        for model in SHRINE {
            for spot in spots {
                if self.prop(*model, placed(origin, yaw, spot), yaw, true) {
                    break;
                }
            }
        }
    }
}
