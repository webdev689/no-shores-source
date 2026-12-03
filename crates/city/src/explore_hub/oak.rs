//! The great oak the town is built round, its roots running through its square. Its trunk is stacked elliptical
//! rounds of bark flaring to the ground; buttress roots leave it in chains of leaning, tapering rounds (as the
//! whalebone gate's tusks are laid, `landmarks`) that arch over the paving and dive under it, with room to walk between
//! them; heavy low limbs reach out over the square and sweep up into its crown, a lantern hung on a chain from each to
//! light the trunk, its roots and the benches at night, which the square's lamps round its rim leave dark. Its crown is
//! one of the world's own trees grown three times over, its foot sunk in the trunk so its leaves spread from the bark's
//! head.

use super::houses::share_of;
use crate::hub::plants::{Growth, Plant};
use crate::landmarks::turn_toward;
use crate::solids::{Material, Shape, Solid};

/// The trunk's rounds from its sunk foot up: width, depth, height, its top's share of its foot, and its turn.
const TRUNK: [[f64; 5]; 4] =
    [[6.4, 5.8, 1.5, 0.72, 0.2], [4.7, 4.3, 3.6, 0.86, 0.6], [4.1, 3.75, 3.4, 0.8, 1.1], [3.4, 3.1, 2.8, 0.86, 1.6]];
/// How far under the level the trunk's flare is sunk, metres.
const SUNK_M: f64 = 0.3;
/// The roots: how many, where each leaves the flare (out from the middle and up), and how wide it is there and at
/// its tip, metres.
const ROOTS: u32 = 8;
const ROOT_FROM_M: [f64; 2] = [1.9, 1.6];
const ROOT_WIDE_M: [f64; 2] = [1.5, 0.35];
/// How much less a root stands than it is wide.
pub(super) const ROOT_FLAT: f64 = 0.8;
/// How far along a root a lesser one parts from it, a share of its length.
pub(super) const FORK_AT: f64 = 0.35;
/// The limbs: their bearing (degrees from east toward south), the height they leave the trunk at, how far they reach
/// and how much they rise to their elbows, metres; from there each sweeps a metre further out and up into the crown,
/// to `LIMB_TIP_M` over the level.
const LIMBS: [[f64; 4]; 3] = [[200.0, 4.6, 9.5, 2.4], [315.0, 5.4, 8.5, 2.8], [95.0, 5.0, 8.0, 2.2]];
const LIMB_TIP_M: f64 = 14.0;
/// How much the crown is grown over the world's own tree, and how far under the bark's head its foot is sunk, metres:
/// its own trunk stands inside the bark, and its leaves spread from about the bark's head.
const CROWN_SCALE: f64 = 3.3;
const CROWN_SUNK_M: f64 = 16.0;
/// Each limb's lantern: how far from the limb's middle toward its elbow it hangs, how long its chain is from under the
/// limb, and its glass, a lantern's (narrower than coals), across and high, metres.
const LANTERN_SHARE: f64 = 0.5;
const CHAIN_M: f64 = 1.1;
const GLASS_M: [f64; 2] = [0.36, 0.5];
/// How wide the bed of earth round the trunk is, metres.
pub(crate) const ROOT_BED_M: f64 = 9.0;

/// A round of bark from `from` to `to` (east, south, up), `wide` at its foot and `top` of that at its head: leaned
/// along its run as the whalebone's tusks are, and as long again as a third of its width so the next overlaps it.
fn limb(from: [f64; 3], to: [f64; 3], wide: f64, top: f64, flat: f64) -> Solid {
    let (east, south, up) = (to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    let run = libm::hypot(east, south).max(1e-9);
    let length = libm::hypot(run, up) + wide * 0.3;
    let shape = Shape::Column { sides: 10, top };
    let solid = Solid::upright(shape, from, [wide, wide * flat, length], Material::Bark);
    Solid { lean: libm::atan2(run, up), ..solid.turned(turn_toward([east / run, south / run])) }
}

/// A lantern hung from the limb whose middle runs through `limb`: its chain from inside the limb, an iron cap, the
/// glass and an iron foot.
fn lantern(limb: [f64; 3], solids: &mut Vec<Solid>) {
    let [glass, high] = GLASS_M;
    let chain = limb[2] - 0.25 - CHAIN_M;
    let (cap, lit) = (chain - 0.1, chain - 0.1 - high);
    let block =
        |foot: f64, size: [f64; 3], material| Solid::upright(Shape::Block, [limb[0], limb[1], foot], size, material);
    solids.push(block(chain, [0.05, 0.05, CHAIN_M], Material::Iron));
    solids.push(block(cap, [glass + 0.12, glass + 0.12, 0.1], Material::Iron));
    solids.push(block(lit, [glass, glass, high], Material::Glow));
    solids.push(block(lit - 0.06, [glass + 0.06, glass + 0.06, 0.06], Material::Iron));
}

/// A root: where it leaves the trunk or the root it parts from (metres out of the trunk's middle), its bearing there
/// (degrees from east toward south) and how far that turns by its tip, how far out it reaches, how high its top stands
/// where it leaves, how far it arches over the paving, how wide it is there and at its tip, and how many rounds it is
/// laid in.
pub(super) struct Root {
    from: f64,
    bearing: f64,
    bend: f64,
    reach: f64,
    rise: f64,
    arch: f64,
    pub(super) wide: [f64; 2],
    segments: u32,
}

impl Root {
    /// Its bearing a share of the way along it, degrees.
    pub(super) fn bearing_at(&self, share: f64) -> f64 {
        self.bearing + self.bend * share
    }

    /// Its top over the paving a share of the way along it: out of the flare, arched over the paving, and under the
    /// paving at its tip.
    fn top(&self, share: f64) -> f64 {
        let rest = 1.0 - share;
        rest * rest * self.rise + 2.0 * rest * share * self.arch * 1.35 - share * share * 0.12
    }

    pub(super) fn wide_at(&self, share: f64) -> f64 {
        self.wide[0] + (self.wide[1] - self.wide[0]) * share
    }

    /// The middle of its section a share of the way along it, on a town at `level`.
    pub(super) fn point(&self, level: f64, share: f64) -> [f64; 3] {
        let out = self.from + (self.reach - self.from) * share;
        let bearing = self.bearing_at(share).to_radians();
        let middle = level + self.top(share) - self.wide_at(share) * ROOT_FLAT / 2.0;
        [libm::cos(bearing) * out, libm::sin(bearing) * out, middle]
    }

    /// The root laid as its leaning rounds, each tapering into the next.
    fn lay(&self, level: f64, solids: &mut Vec<Solid>) {
        let segments = f64::from(self.segments);
        for segment in 0..self.segments {
            let (from, to) = (f64::from(segment) / segments, f64::from(segment + 1) / segments);
            let wide = self.wide_at(from);
            solids.push(limb(self.point(level, from), self.point(level, to), wide, self.wide_at(to) / wide, ROOT_FLAT));
        }
    }
}

/// The oak's roots, each with the lesser one parting from it where one does: a third of the way out it leaves the main
/// one's side and dives sooner.
pub(super) fn roots() -> Vec<(Root, Option<Root>)> {
    (0..ROOTS)
        .map(|nth| {
            let place = [f64::from(nth), 0.0];
            let bearing = 22.5 + 45.0 * f64::from(nth) + (share_of(place, 1) - 0.5) * 16.0;
            let root = Root {
                from: ROOT_FROM_M[0],
                bearing,
                bend: (share_of(place, 5) - 0.5) * 24.0,
                reach: 8.5 + 3.0 * share_of(place, 2),
                rise: ROOT_FROM_M[1],
                arch: 0.5 + 0.7 * share_of(place, 3),
                wide: ROOT_WIDE_M,
                segments: 2 + (share_of(place, 4) * 2.99) as u32,
            };
            let fork = (share_of(place, 6) < 0.5).then(|| {
                let side = if share_of(place, 7) < 0.5 { -1.0 } else { 1.0 };
                let [east, south, _] = root.point(0.0, FORK_AT);
                let out = libm::hypot(east, south);
                let wide = root.wide_at(FORK_AT) * 0.62;
                Root {
                    from: out,
                    bearing: root.bearing_at(FORK_AT),
                    bend: side * 18.0,
                    reach: out + 3.5 + 1.5 * share_of(place, 8),
                    // Its middle where it leaves is the main one's there, so it grows out of it.
                    rise: root.top(FORK_AT) - (root.wide_at(FORK_AT) - wide) * ROOT_FLAT / 2.0,
                    arch: root.arch * 0.55,
                    wide: [wide, 0.3],
                    segments: 2,
                }
            });
            (root, fork)
        })
        .collect()
}

/// The oak at the town's origin on `level`: its solids, and its crowns among `plants`.
pub(crate) fn oak(level: f64, solids: &mut Vec<Solid>, plants: &mut Vec<Plant>) {
    let bed = Shape::Column { sides: 40, top: 1.0 };
    solids.push(Solid::upright(bed, [0.0, 0.0, level], [2.0 * ROOT_BED_M, 2.0 * ROOT_BED_M, 0.06], Material::Earth));
    let mut foot = level - SUNK_M;
    for [wide, deep, high, top, turn] in TRUNK {
        let shape = Shape::Column { sides: 24, top };
        solids.push(Solid::upright(shape, [0.0, 0.0, foot], [wide, deep, high], Material::Bark).turned(turn));
        foot += high;
    }
    for (root, fork) in roots() {
        root.lay(level, solids);
        if let Some(fork) = fork {
            fork.lay(level, solids);
        }
    }
    for [bearing, high, reach, rise] in LIMBS {
        let way = [libm::cos(bearing.to_radians()), libm::sin(bearing.to_radians())];
        let at = |out: f64, up: f64| [way[0] * out, way[1] * out, level + high + up];
        let (from, middle, elbow) = (at(1.4, 0.0), at(reach * 0.5, rise * 0.35), at(reach, rise));
        solids.push(limb(from, middle, 1.25, 0.68, 0.9));
        solids.push(limb(middle, elbow, 0.85, 0.6, 0.9));
        solids.push(limb(elbow, at(reach + 1.0, LIMB_TIP_M - high), 0.55, 0.55, 0.9));
        let share = 0.5 + LANTERN_SHARE * 0.5;
        lantern(at(reach * share, rise * (0.35 + 0.65 * LANTERN_SHARE)), solids);
    }
    plants.push(Plant { growth: Growth::Tree, at: [0.0, 0.0, foot - CROWN_SUNK_M], turn: 0.4, scale: CROWN_SCALE });
}
