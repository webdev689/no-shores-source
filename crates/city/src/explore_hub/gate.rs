//! The Pathway Gate, where Pathway Lane meets the forest, shut until the forest past it exists: a lychgate across the
//! lane (two stout posts under a gabled roof, its two leaves closed and barred with iron, a lantern and a notice on
//! its posts) and a palisade of sharpened stakes running from it up either bank, so no body walks past it.

use crate::hub::{Laid, stand_by_socket};
use crate::landmarks::turn_toward;
use crate::solids::{Material, Shape, Solid};

/// The gate's line across the lane (metres east of the oak), and the lane's middle there (metres south).
pub(crate) const GATE_X: f64 = 150.0;
pub(crate) const GATE_Y: f64 = 12.0;
/// How far either side of the lane's middle the posts stand, and how wide and tall they are over the level.
const POST_OUT_M: f64 = 2.35;
const POST_M: [f64; 2] = [0.45, 3.0];
/// How far the palisade runs north and south of the lane's middle: up either bank to the floor's ends.
pub(crate) const PALISADE_M: [f64; 2] = [-30.2, 30.2];
/// A stake's width (each touching the next) and how far it is sunk.
const STAKE_M: f64 = 0.36;
const STAKE_SUNK_M: f64 = 0.5;

/// A timber in the gate's line from `from` to `to` (metres south, and up over the level), `wide` across and `thick`
/// east and west, `west` of the line: a leaf's brace, a bracket under the roof.
fn timber(level: f64, west: f64, from: [f64; 2], to: [f64; 2], wide: f64, thick: f64) -> Solid {
    let (run, rise) = (to[0] - from[0], to[1] - from[1]);
    // Its own +y faces east, so its own +x runs north: a run south leans it the other way.
    let solid = Solid::upright(
        Shape::Block,
        [GATE_X - west, GATE_Y + from[0], level + from[1]],
        [wide, thick, libm::hypot(run, rise)],
        Material::Timber,
    );
    Solid { roll: libm::atan2(-run, rise), ..solid.turned(turn_toward([1.0, 0.0])) }
}

/// The gate and its palisade on `level`.
pub(crate) fn gate(level: f64, laid: &mut Laid) {
    let solids = &mut laid.solids;
    let block = |at: [f64; 3], size: [f64; 3], material| {
        Solid::upright(Shape::Block, [GATE_X + at[0], GATE_Y + at[1], level + at[2]], size, material)
    };
    let [post_wide, post_high] = POST_M;
    for side in [-1.0, 1.0] {
        let out = side * POST_OUT_M;
        solids.push(block([0.0, out, -0.4], [post_wide, post_wide, post_high + 0.4], Material::Timber));
        solids.push(block([0.0, out, post_high + 0.35], [3.4, 0.25, 0.25], Material::Timber));
        solids.push(timber(level, 0.0, [out - side * 0.25, 2.2], [out - side * 1.1, post_high], 0.16, 0.2));
        // A leaf: its planks, three ledges and a brace on the town's side, two iron straps from its hinge.
        let middle = side * (POST_OUT_M - post_wide / 2.0) / 2.0;
        let leaf = POST_OUT_M - post_wide / 2.0 - 0.02;
        solids.push(block([0.0, middle, 0.05], [0.12, leaf, 2.5], Material::Timber));
        for up in [0.4, 1.3, 2.15] {
            solids.push(block([-0.09, middle, up], [0.06, leaf - 0.1, 0.16], Material::Timber));
        }
        let hinge = side * (POST_OUT_M - post_wide / 2.0 - 0.15);
        solids.push(timber(level, 0.09, [hinge, 0.55], [side * 0.15, 2.15], 0.14, 0.06));
        for up in [0.5, 2.0] {
            solids.push(block([-0.13, hinge - side * 0.4, up], [0.03, 0.8, 0.07], Material::Iron));
        }
        solids.push(block([-0.3, side * (POST_OUT_M - 0.1), 1.15], [0.18, 0.12, 0.28], Material::Iron));
    }
    solids.push(block([0.0, 0.0, post_high], [0.5, 2.0 * POST_OUT_M + 0.9, 0.35], Material::Timber));
    solids.push(block([-0.2, 0.0, 1.22], [0.1, 2.0 * POST_OUT_M - 0.1, 0.14], Material::Iron));
    solids.push(block([0.0, 0.0, -0.05], [0.6, 2.0 * POST_OUT_M, 0.15], Material::Stone));
    // The roof: its ridge along the lane, its gable ends boarded.
    let ridge = turn_toward([1.0, 0.0]);
    let roof_foot = post_high + 0.6;
    let roof = Solid::upright(Shape::Gable, [GATE_X, GATE_Y, level + roof_foot], [6.4, 3.6, 2.0], Material::Roof);
    solids.push(roof.turned(ridge));
    for end in [-1.83, 1.83] {
        let boards =
            Solid::upright(Shape::Gable, [GATE_X + end, GATE_Y, level + roof_foot], [5.4, 0.05, 1.7], Material::Timber);
        solids.push(boards.turned(ridge));
    }
    solids.push(block([-0.26, POST_OUT_M, 1.6], [0.04, 0.9, 0.6], Material::Timber));
    let lantern = [GATE_X - post_wide / 2.0, GATE_Y - POST_OUT_M, level + 2.55];
    laid.piece(stand_by_socket("lantern-hung", "wall", lantern, [-1.0, 0.0]));
    palisade(level, &mut laid.solids);
}

/// The palisade either side of the gate: stakes touching, sharpened, of uneven height, on two rails on the town's
/// side, propped every few metres.
fn palisade(level: f64, solids: &mut Vec<Solid>) {
    let [north, south] = PALISADE_M;
    let gap = POST_OUT_M + POST_M[0] / 2.0 + STAKE_M / 2.0;
    for (from, to) in [(north, -gap), (gap, south)] {
        let count = ((to - from) / STAKE_M).round() as u32;
        for nth in 0..=count {
            let along = from + (to - from) * f64::from(nth) / f64::from(count);
            let place = [GATE_X, GATE_Y + along];
            let high = 3.2 + 0.5 * super::houses::share_of(place, 31);
            let shaft = Shape::Column { sides: 7, top: 1.0 };
            let foot = [place[0], place[1], level - STAKE_SUNK_M];
            solids.push(Solid::upright(shaft, foot, [STAKE_M, STAKE_M, high], Material::Timber));
            let point = Shape::Column { sides: 7, top: 0.0 };
            let tip = [place[0], place[1], foot[2] + high];
            solids.push(Solid::upright(point, tip, [STAKE_M, STAKE_M, 0.5], Material::Timber));
        }
        let (middle, long) = ((from + to) / 2.0, to - from);
        for up in [0.9, 2.4] {
            let rail = [GATE_X - 0.25, GATE_Y + middle, level + up];
            solids.push(Solid::upright(Shape::Block, rail, [0.14, long, 0.16], Material::Timber));
        }
        let props = (long / 7.0).floor() as u32;
        for nth in 1..=props {
            let along = from + long * f64::from(nth) / f64::from(props + 1);
            let pole = Shape::Column { sides: 6, top: 0.85 };
            let foot = [GATE_X - 2.3, GATE_Y + along, level - 0.2];
            let solid = Solid::upright(pole, foot, [0.22, 0.22, 3.6], Material::Timber);
            solids.push(Solid { lean: libm::atan2(2.1, 2.8), ..solid.turned(turn_toward([1.0, 0.0])) });
        }
    }
}
