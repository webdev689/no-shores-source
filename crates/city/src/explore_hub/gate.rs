//! The Pathway Gate, where Pathway Lane leaves the town for the forest: a stone gatehouse across the lane (a round
//! arch between two square towers, battlements over all three, a slit in each tower's faces lit as the lamps come on),
//! its two iron-bound doors, cut to the arch, standing open, and a stone wall from its towers up either bank. Nothing
//! there is pressed: a body walks through under the arch and out along the ride.

use crate::hub::{Laid, stand_by_socket};
use crate::landmarks::turn_toward;
use crate::solids::{Material, Shape, Solid};

/// The gate's line across the lane (metres east of the oak), and the lane's middle there (metres south).
pub(crate) const GATE_X: f64 = 150.0;
pub(crate) const GATE_Y: f64 = 12.0;
/// The arch's width along the wall (its opening four fifths of it) and depth along the lane, and its top and its
/// crown over the level.
pub(crate) const ARCH_M: [f64; 2] = [8.0, 6.0];
const ARCH_TOP_M: f64 = 9.0;
pub(crate) const CROWN_M: f64 = 5.8;
/// A tower's width along the wall and depth along the lane, and its top over the level.
const TOWER_M: [f64; 2] = [6.0, 7.0];
const TOWER_TOP_M: f64 = 12.0;
/// The wall's thickness and top over the level, and how far it runs north and south of the lane's middle: on past its
/// floor's ends into either bank's first rise, so no body walks round it.
const WALL_M: [f64; 2] = [1.8, 6.0];
pub(crate) const WALL_ENDS_M: [f64; 2] = [-40.0, 40.0];
/// How far every stone foot is sunk, so no slope shows under it, metres.
const SUNK_M: f64 = 0.5;
/// A merlon's length along its parapet (the gap between two the same), its thickness and its height, metres.
const MERLON_M: [f64; 3] = [0.9, 0.6, 1.0];
/// How many upright boards a door leaf is of, and how far it stands open past square, degrees.
const BOARDS: u32 = 16;
const SPLAY_DEGREES: f64 = 12.0;

/// The gatehouse, its doors and its wall on `level`.
pub(crate) fn gate(level: f64, laid: &mut Laid) {
    let solids = &mut laid.solids;
    let stone = |at: [f64; 2], size: [f64; 3], material| {
        Solid::upright(Shape::Block, [at[0], at[1], level - SUNK_M], [size[0], size[1], size[2] + SUNK_M], material)
    };
    let at = |along: f64, across: f64| [GATE_X + along, GATE_Y + across];
    // The arch, its opening along the lane, and its coping.
    let [arch_wide, arch_deep] = ARCH_M;
    let opening = (CROWN_M + SUNK_M) / (ARCH_TOP_M + SUNK_M);
    let size = [arch_wide, arch_deep, ARCH_TOP_M + SUNK_M];
    let arch = Solid::upright(Shape::Arch { opening }, [GATE_X, GATE_Y, level - SUNK_M], size, Material::Trim);
    solids.push(arch.turned(turn_toward([1.0, 0.0])));
    let coping = [GATE_X, GATE_Y, level + ARCH_TOP_M - 0.3];
    solids.push(Solid::upright(Shape::Block, coping, [arch_deep + 0.3, arch_wide, 0.3], Material::Trim));
    for face in [-1.0, 1.0] {
        let x = face * (arch_deep / 2.0 - MERLON_M[1] / 2.0);
        merlons(solids, (at(x, -arch_wide / 2.0), at(x, arch_wide / 2.0)), level + ARCH_TOP_M);
    }
    // The towers either side, each with a course at the arch's top and its own, battlements, and its slits.
    let [tower_wide, tower_deep] = TOWER_M;
    let mut lanterns = Vec::new();
    for side in [-1.0, 1.0] {
        let middle = at(0.0, side * (arch_wide + tower_wide) / 2.0);
        solids.push(stone(middle, [tower_deep, tower_wide, TOWER_TOP_M], Material::Stone));
        for (up, grown) in [(ARCH_TOP_M, 0.3), (TOWER_TOP_M, 0.4)] {
            let course = [middle[0], middle[1], level + up - 0.3];
            solids.push(Solid::upright(
                Shape::Block,
                course,
                [tower_deep + grown, tower_wide + grown, 0.3],
                Material::Trim,
            ));
        }
        let (half_deep, half_wide) = (tower_deep / 2.0 - MERLON_M[1] / 2.0, tower_wide / 2.0 - MERLON_M[1] / 2.0);
        let top = level + TOWER_TOP_M;
        let corner = |along: f64, across: f64| [middle[0] + along * half_deep, middle[1] + across * half_wide];
        for (from, to) in [
            ((-1.0, -1.0), (1.0, -1.0)),
            ((-1.0, 1.0), (1.0, 1.0)),
            ((-1.0, -1.0), (-1.0, 1.0)),
            ((1.0, -1.0), (1.0, 1.0)),
        ] {
            merlons(solids, (corner(from.0, from.1), corner(to.0, to.1)), top);
        }
        for face in [-1.0, 1.0] {
            let slit = [middle[0] + face * (tower_deep / 2.0 + 0.04), middle[1], level + 6.6];
            solids.push(Solid::upright(Shape::Block, slit, [0.08, 0.3, 1.3], Material::Glow));
            let hung = [middle[0] + face * tower_deep / 2.0, GATE_Y + side * (arch_wide / 2.0 + 0.8), level + 3.8];
            lanterns.push((hung, [face, 0.0]));
        }
    }
    doors(level, solids);
    for (hung, facing) in lanterns {
        laid.piece(stand_by_socket("lantern-hung", "wall", hung, facing));
    }
    // The wall from each tower up its bank, battlements along its forest side.
    let [thick, high] = WALL_M;
    for (side, end) in [(-1.0, WALL_ENDS_M[0]), (1.0, WALL_ENDS_M[1])] {
        let inner = side * (arch_wide / 2.0 + tower_wide);
        let (middle, long) = ((inner + end) / 2.0, (end - inner).abs());
        laid.solids.push(stone(at(0.0, middle), [thick, long, high], Material::Stone));
        let x = thick / 2.0 - MERLON_M[1] / 2.0;
        merlons(&mut laid.solids, (at(x, inner), at(x, end)), level + high);
    }
}

/// Merlons along a parapet from `from` to `to` (along the lane or across it) standing on `top`, as many as fit with a
/// gap of a merlon's length between, the first and last at its ends.
fn merlons(solids: &mut Vec<Solid>, (from, to): ([f64; 2], [f64; 2]), top: f64) {
    let [long, thick, high] = MERLON_M;
    let run = [to[0] - from[0], to[1] - from[1]];
    let length = libm::hypot(run[0], run[1]);
    let count = ((length - long) / (2.0 * long)).floor().max(0.0) as u32 + 1;
    let size = if run[0].abs() > run[1].abs() { [long, thick, high] } else { [thick, long, high] };
    for nth in 0..count {
        let share = if count == 1 { 0.5 } else { f64::from(nth) / f64::from(count - 1) };
        let reach = (length - long) * share + long / 2.0;
        let at = [from[0] + run[0] / length * reach, from[1] + run[1] / length * reach, top];
        solids.push(Solid::upright(Shape::Block, at, size, Material::Stone));
    }
}

/// The two doors, hung in the arch's town mouth and swung open into the town past square, each of upright boards cut
/// to the arch's round head, so that swung shut the two would fill its opening, with three iron straps across either
/// face where its boards stand tall enough.
fn doors(level: f64, solids: &mut Vec<Solid>) {
    // A leaf spans half the opening (four fifths of the arch's width), clear of its hinge and over the ground.
    let radius = ARCH_M[0] * 0.4;
    let (gap, foot) = (0.05, 0.05);
    let wide = (radius - gap) / f64::from(BOARDS);
    // The opening's height a distance from its middle: straight jambs, then the half-round head under its crown.
    let head = |off_middle: f64| CROWN_M - radius + libm::sqrt((radius * radius - off_middle * off_middle).max(0.0));
    let splay = SPLAY_DEGREES.to_radians();
    for side in [-1.0, 1.0] {
        let hinge = [GATE_X - ARCH_M[1] / 2.0, GATE_Y + side * radius];
        let toward = [-libm::cos(splay), side * libm::sin(splay)];
        let across = [toward[1], -toward[0]];
        let turn = turn_toward(toward);
        let out = |along: f64, face: f64| {
            [hinge[0] + toward[0] * along + across[0] * face, hinge[1] + toward[1] * along + across[1] * face]
        };
        // Each board as tall as the opening over its middle would be, the leaf shut.
        let tops: Vec<f64> = (0..BOARDS).map(|board| head(radius - gap - (f64::from(board) + 0.5) * wide)).collect();
        for (board, top) in (0u32..).zip(&tops) {
            let [x, y] = out(gap + (f64::from(board) + 0.5) * wide, 0.0);
            let size = [0.18, wide, top - foot];
            solids.push(Solid::upright(Shape::Block, [x, y, level + foot], size, Material::Timber).turned(turn));
        }
        for up in [0.6, 2.3, 4.0] {
            // From the first board standing over the strap to the leaf's free edge.
            let first = tops.iter().position(|&top| top > up + 0.2).unwrap_or(tops.len());
            let (from, to) = (gap + f64::from(first as u32) * wide + 0.05, radius - 0.1);
            for face in [-1.0, 1.0] {
                let [x, y] = out((from + to) / 2.0, face * 0.11);
                let strap = Solid::upright(Shape::Block, [x, y, level + up], [0.04, to - from, 0.14], Material::Iron);
                solids.push(strap.turned(turn));
            }
        }
    }
}
