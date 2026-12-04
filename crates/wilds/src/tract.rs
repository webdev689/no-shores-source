//! A tract laid whole: its ground, a grid of heights 2 m apart over its floors and the steep wooded banks round them,
//! ending a little past their top (a wall of the ground no body climbs, as a passage's hollow ends); its trail from its
//! way in to its way on; where a body arrives; its dressing (`dress`); and what a room takes of it (`sites`), all from
//! its kind and its seed.

use crate::dress::dress;
use crate::forest::{Forest, TractKind};
use crate::pond::{Pond, Room, dug, left, pond};
use crate::shape::Shape;
use crate::sites::sites;
use isle::Placement;
use isle::draws::{Draws, Noise, mix};
use isle::shape::smooth;
use movement::{Block, heights::Heights};

/// How far apart the ground's heights are, and how far past its floors' reach their grid is laid, metres: over the
/// banks, and past where the ground ends at their top, where its cells hold no height and the page draws the woods'
/// ground on at the height of the nearest cell that holds one.
pub const CELL_M: f64 = 2.0;
pub(crate) const PAST_M: f64 = 44.0;
/// How far out from the floor's edge a bank rises to its full height, and how far past that its ground runs before it
/// ends, metres. A body scrambling up a bank aslant is held on its top, inside the tract.
const BANK_RUN_M: f64 = 12.0;
const LIP_M: f64 = 2.0;
/// How much a bank's rise swings round the tract, a share either way, and over what breadth, metres.
const BANK_SWING: f64 = 0.3;
const BANK_BREADTH_M: f64 = 60.0;
/// How rough a bank's face is, metres, and over what breadth.
const FACE_M: f64 = 1.5;
const FACE_BREADTH_M: f64 = 6.0;
/// How far along the trail from its way in a body arrives, metres.
const ARRIVE_IN_M: f64 = 6.0;

/// A way into or out of a tract: its middle on the trail, and the way it faces, into the tract, in radians clockwise
/// from north.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Door {
    pub at: [f64; 2],
    pub facing: f64,
}

/// A tract laid: its frame its own, metres from its middle, x east, y south.
#[derive(Clone, Debug)]
pub struct Tract {
    /// Its kind's key in its forest, and the seed it was laid from, which draws what else stands in it.
    pub key: String,
    pub seed: u64,
    pub ground: Heights,
    /// Every module standing in it: its trees and ferns, its cliffs, stacks, outcrops and boulders.
    pub placements: Vec<Placement>,
    /// The blocks no body walks through: its placements' solids.
    pub blocks: Vec<Block>,
    /// Where nothing grows, each a middle and a reach, metres: under a cave's roof.
    pub bare: Vec<([f64; 2], f64)>,
    /// The square its ground is laid in, which holds every place a body stands.
    pub bounds: Vec<[f64; 2]>,
    /// The trail's line from its way in to its way on, and how far either side of it nothing stands in a rider's way.
    pub trail: Vec<[f64; 2]>,
    pub trail_half: f64,
    /// Where a body arrives, and the way it faces: along the trail.
    pub arrive: [f64; 2],
    pub facing: f64,
    /// The way it came in by, back to the tract before or home, and the way on to the next.
    pub way_in: Door,
    pub way_on: Door,
    /// The ring a little inside its floor's edge, which keeps its foes on the floor, and the ring round all its
    /// ground, where a body may stand.
    pub floor: Vec<[f64; 2]>,
    pub section: Vec<[f64; 2]>,
    /// Where its bands of foes stand, spread along its floor off the trail, and the other points of its floor off the
    /// trail where what comes stands in turn: waves, nodes and pieces.
    pub posts: Vec<[f64; 2]>,
    pub spots: Vec<[f64; 2]>,
    /// Its pond, where it holds one: its ground dug into a bowl there, nothing else of it standing in its way.
    pub pond: Option<Pond>,
}

/// A tract's ground before its dressing: its shape and its banks.
#[derive(Clone, Debug)]
pub(crate) struct Ground {
    pub shape: Shape,
    rise: f64,
    banks: Noise,
}

impl Ground {
    /// How high the bank rises over the floor near a point.
    pub(crate) fn rise_at(&self, at: [f64; 2]) -> f64 {
        let swing = self.banks.fractal(at[0] / BANK_BREADTH_M, at[1] / BANK_BREADTH_M, 2);
        self.rise * (1.0 + BANK_SWING * swing)
    }

    /// The ground's height at a point: the floor inside it, a bank rising past its edge, rough on its face, and none
    /// LIP_M past the bank's full rise.
    pub(crate) fn height(&self, at: [f64; 2]) -> Option<f64> {
        let inside = self.shape.inside(at);
        let floor = self.shape.floor(at);
        if inside >= 0.0 {
            return Some(floor);
        }
        let out = -inside;
        if out > BANK_RUN_M + LIP_M {
            return None;
        }
        let face = self.banks.fractal(at[0] / FACE_BREADTH_M + 40.0, at[1] / FACE_BREADTH_M, 2) * FACE_M;
        Some(floor + self.rise_at(at) * smooth(0.0, BANK_RUN_M, out) + face * smooth(0.0, 2.0, out))
    }

    /// The height of the woods past where the ground ends: the bank's top.
    pub(crate) fn top(&self, at: [f64; 2]) -> f64 {
        self.shape.floor(at) + self.rise_at(at)
    }
}

/// The bearing (clockwise from north, from 0 to a whole turn) from one point toward another.
pub(crate) fn bearing(from: [f64; 2], to: [f64; 2]) -> f64 {
    isle::shape::bearing_of([to[0] - from[0], to[1] - from[1]])
}

impl Tract {
    /// A tract of `forest` of `kind`, laid from `seed`.
    #[must_use]
    pub fn lay(forest: &Forest, kind: &TractKind, seed: u64) -> Self {
        let mut draws = Draws::of(seed, 0x7a1);
        let shape = Shape::of(kind, forest.level, &mut draws, Noise::new(mix(seed, 0x7a2)));
        let ground =
            Ground { shape, rise: draws.between(kind.wall[0], kind.wall[1]), banks: Noise::new(mix(seed, 0x7a3)) };
        let [west, north, east, south] = ground.shape.reach();
        let snap = |edge: f64, out: f64| ((edge + out) / CELL_M).round() * CELL_M;
        let (west, north, east, south) =
            (snap(west, -PAST_M), snap(north, -PAST_M), snap(east, PAST_M), snap(south, PAST_M));
        let (columns, rows) = (((east - west) / CELL_M) as usize, ((south - north) / CELL_M) as usize);
        let mut heights = Vec::with_capacity(columns * rows);
        for row in 0..rows {
            for column in 0..columns {
                let at = [west + (column as f64 + 0.5) * CELL_M, north + (row as f64 + 0.5) * CELL_M];
                heights.push(ground.height(at));
            }
        }
        let grid = Heights::new(west, north, CELL_M, columns, rows, heights);
        let grid = grid.unwrap_or_else(|| unreachable!("a grid of its own, every height finite"));
        let trail: Vec<[f64; 2]> = ground.shape.trail.iter().map(|&[x, y, _]| [x, y]).collect();
        let (first, last) = (trail[0], trail[trail.len() - 1]);
        let way_in = Door { at: first, facing: bearing(first, trail[1]) };
        let way_on = Door { at: last, facing: bearing(last, trail[trail.len() - 2]) };
        let (arrive, onward) = ground.shape.along(ARRIVE_IN_M / ground.shape.length());
        let facing = bearing([0.0, 0.0], [onward[0], onward[1]]);
        let (placements, bare) = dress(&ground, &grid, forest, kind, (&way_in, &way_on, arrive), seed);
        let blocks = isle::dressing::blocks(&placements);
        let doors = (arrive, &way_in, &way_on);
        let sites = sites(&ground.shape, BANK_RUN_M + LIP_M, (&blocks, &bare), doors, seed);
        let room = Room {
            shape: &ground.shape,
            ground: &grid,
            placements: &placements,
            bare: &bare,
            sites: [&sites.posts, &sites.spots],
            doors: [arrive, way_in.at, way_on.at],
        };
        let pond = pond(&room, seed);
        let (grid, placements, blocks) = match &pond {
            Some(pond) => {
                let placements = left(placements, pond);
                let blocks = isle::dressing::blocks(&placements);
                (dug(&grid, pond), placements, blocks)
            }
            None => (grid, placements, blocks),
        };
        Tract {
            key: kind.key.clone(),
            seed,
            ground: grid,
            placements,
            blocks,
            bare,
            bounds: vec![[west, north], [east, north], [east, south], [west, south]],
            trail,
            trail_half: kind.trail_half,
            arrive,
            facing,
            way_in,
            way_on,
            floor: sites.floor,
            section: sites.section,
            posts: sites.posts,
            spots: sites.spots,
            pond,
        }
    }
}
