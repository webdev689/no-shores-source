//! What makes a great space (`spaces.rs`) read as vast from its doorways, laid by the rules and drawn by the page. A
//! Chasm's stones are the broken spans of a great bridge, a pier under each that stands apart from the rest, and far
//! below on its floor a lake or a buried city; a Descent's floor holds a toppled colossus and two great braziers by its
//! doorway out; a Shaft holds a colossus standing in it (`colossus.rs`). Each space has its style's spectacle, in view
//! from both doorways and off every ledge: a shaft of light from a crack in the roof, a waterfall from a cleft high in
//! a wall, or giant fires in iron cressets. Piers, colossi and braziers are solids, split at the storey floors they
//! pass, so each walls the bodies of the storey it stands in; the rest is drawn only, its light the glows laid here.

use crate::colossus::{Colossus, Figure, PartKind, Room, stand, topple};
use crate::lane::Lane;
use crate::spectacle::{beam, spectacle_glows};
use crate::{BLOCK_M, CELL_M, Dungeon, SIDES, Side, Space, SpaceKind, storey_floor};

/// The kinds of the glows the sights add past the landmarks' (0 to 9, `landmarks.json` `glowKinds`): a great fire, the
/// light down a shaft from the roof, a waterfall's cold light, a drill engine's seams and a lit window. A lake's shore
/// glows as the fixtures' crystals (2) and fungus (5) do.
pub const GREAT_FIRE: u8 = 10;
pub const SUNBEAM: u8 = 11;
pub const FALLS: u8 = 12;
pub const ENGINE: u8 = 13;
pub const WINDOW: u8 = 14;
pub(crate) const CRYSTALS: u8 = 2;
pub(crate) const FUNGUS: u8 = 5;

/// A pier's side at most, how far apart its stone's middle stands from every other's, how far inside its stone's edge
/// it stays, and its flared foot's height and how far it stands out past the pier (m).
pub const PIER_M: f64 = 2.4;
pub const PIER_APART_M: f64 = 2.4;
const PIER_INSET_M: f64 = 0.15;
const FOOT_M: f64 = 1.2;
const FOOT_PAST_M: f64 = 0.45;
/// A great brazier's half width and top, how far along the wall either side of the doorway's middle it stands and how
/// far off the wall, and its fire's glow over its top, as a cresset's over its fire (m).
pub const GREAT_BRAZIER_HALF_M: f64 = 0.45;
pub const GREAT_BRAZIER_TOP_M: f64 = 1.3;
const GREAT_BRAZIER_ALONG_M: f64 = 1.25;
const GREAT_BRAZIER_OFF_WALL_M: f64 = 0.95;
pub const FIRE_OVER_M: f64 = 0.6;
/// Where a doorway's eye stands: out from the landing's middle to its threshold, and over its floor (m).
const THRESHOLD_M: f64 = 1.5;
const EYE_M: f64 = 1.6;

/// A path on the plane, each stretch from one point to the next.
pub(crate) type Walk = Vec<([f64; 2], [f64; 2])>;

/// A Chasm's pier: its shaft from the floor up to its stone's underside, its flared foot, and the ways (x, y, each a
/// unit) an arch's broken stub springs from its top, toward the ledges before and after its stone along the crossing.
#[derive(Clone, Debug, PartialEq)]
pub struct Pier {
    pub shaft: [f64; 6],
    pub foot: [f64; 6],
    pub arches: Vec<[f64; 2]>,
}

/// A space's spectacle.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum Spectacle {
    #[default]
    None,
    /// A shaft of light from a crack in the roof down to the floor: its middle (x, y), radius, top and foot.
    Beam { at: [f64; 2], radius: f64, top: f64, foot: f64 },
    /// A waterfall from a cleft high in the wall on `wall`'s side, down that wall's face from `from` to `to` (x, y),
    /// from its top to its foot on the floor, into a pool (x, y, radius).
    Falls { wall: Side, from: [f64; 2], to: [f64; 2], top: f64, foot: f64, pool: [f64; 3] },
    /// Giant fires in iron cressets, each on the wall on its side: where its fire burns (x, y, z), and the side.
    Fires { cressets: Vec<([f64; 3], Side)> },
}

/// What a buried city's building is.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Building {
    House,
    Tower,
    Dome,
    Colonnade,
}

/// What lies on a Chasm's floor, far under its stones.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum Vista {
    #[default]
    None,
    /// Dark still water over the floor but its shore, at `level`.
    Lake { level: f64 },
    /// Ruined buildings in dressed stone, each its kind, its plot (min x, min y, max x, max y) and its top.
    City { buildings: Vec<(Building, [f64; 4], f64)> },
}

/// A space's sights: its solids (every pier's, colossus's and great brazier's box, split at the storey floors it
/// passes), its piers, its colossus, its great braziers (whole), its spectacle, its vista, and its glows (x, y, z,
/// kind).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Sights {
    pub solids: Vec<[f64; 6]>,
    pub piers: Vec<Pier>,
    pub colossus: Option<Colossus>,
    pub braziers: Vec<[f64; 6]>,
    pub spectacle: Spectacle,
    pub vista: Vista,
    pub glows: Vec<[f64; 4]>,
}

/// The gap between two rectangles (min x, min y, max x, max y) on the plane, edge to edge, 0 where they meet.
pub(crate) fn gap(one: [f64; 4], two: [f64; 4]) -> f64 {
    let across = (two[0] - one[2]).max(one[0] - two[2]).max(0.0);
    let down = (two[1] - one[3]).max(one[1] - two[3]).max(0.0);
    (across * across + down * down).sqrt()
}

/// Whether a rectangle lies inside another by `by` or more on every side.
pub(crate) fn inside_by(rect: [f64; 4], outer: [f64; 4], by: f64) -> bool {
    rect[0] >= outer[0] + by && rect[1] >= outer[1] + by && rect[2] <= outer[2] - by && rect[3] <= outer[3] - by
}

/// How far a point lies from a rectangle, 0 inside it.
pub(crate) fn from_rect([x, y]: [f64; 2], rect: [f64; 4]) -> f64 {
    let across = (rect[0] - x).max(x - rect[2]).max(0.0);
    let down = (rect[1] - y).max(y - rect[3]).max(0.0);
    (across * across + down * down).sqrt()
}

/// How far a point lies from a stretch.
fn from_segment([x, y]: [f64; 2], from: [f64; 2], to: [f64; 2]) -> f64 {
    let (east, south) = (to[0] - from[0], to[1] - from[1]);
    let long = east * east + south * south;
    let share = if long > 0.0 { (((x - from[0]) * east + (y - from[1]) * south) / long).clamp(0.0, 1.0) } else { 0.0 };
    let (near_x, near_y) = (from[0] + east * share - x, from[1] + south * share - y);
    (near_x * near_x + near_y * near_y).sqrt()
}

/// The share along a line from `from` to `to` where it enters and leaves a box (lows and highs on each axis), if it
/// meets it between them.
fn met<const AXES: usize>(from: [f64; AXES], to: [f64; AXES], lows: [f64; AXES], highs: [f64; AXES]) -> bool {
    let (mut enter, mut leave) = (0.0_f64, 1.0_f64);
    for axis in 0..AXES {
        let span = to[axis] - from[axis];
        if span.abs() < 1e-12 {
            if from[axis] <= lows[axis] || from[axis] >= highs[axis] {
                return false;
            }
            continue;
        }
        let (one, two) = ((lows[axis] - from[axis]) / span, (highs[axis] - from[axis]) / span);
        enter = enter.max(one.min(two));
        leave = leave.min(one.max(two));
        if enter >= leave {
            return false;
        }
    }
    true
}

/// How far a rectangle lies from a stretch, 0 where they meet.
pub(crate) fn rect_from_segment(rect: [f64; 4], from: [f64; 2], to: [f64; 2]) -> f64 {
    if met(from, to, [rect[0], rect[1]], [rect[2], rect[3]]) {
        return 0.0;
    }
    let corners = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]];
    let ends = from_rect(from, rect).min(from_rect(to, rect));
    corners.iter().fold(ends, |least, &corner| least.min(from_segment(corner, from, to)))
}

/// Whether a line from `from` to `to` passes clear of every box (min x, min y, max x, max y, bottom, top).
pub(crate) fn seen(from: [f64; 3], to: [f64; 3], boxes: &[[f64; 6]]) -> bool {
    boxes.iter().all(|solid| !met(from, to, [solid[0], solid[1], solid[4]], [solid[2], solid[3], solid[5]]))
}

/// A box's rectangle on the plane.
pub(crate) const fn rect(solid: &[f64; 6]) -> [f64; 4] {
    [solid[0], solid[1], solid[2], solid[3]]
}

/// A box cut at every storey floor of `storeys` it passes, so each piece stands in one storey.
fn split(solid: [f64; 6], storeys: usize) -> Vec<[f64; 6]> {
    let mut cuts: Vec<f64> =
        (0..storeys).rev().map(storey_floor).filter(|&floor| floor > solid[4] && floor < solid[5]).collect();
    cuts.insert(0, solid[4]);
    cuts.push(solid[5]);
    cuts.windows(2).map(|pair| [solid[0], solid[1], solid[2], solid[3], pair[0], pair[1]]).collect()
}

/// A space's measures, as its sights are laid by: its interior (min x, min y, max x, max y), middle and floor, the
/// eyes at its two doorways and the side each looks into it from, and the floor's walk.
pub(crate) struct Measured {
    pub interior: [f64; 4],
    pub middle: [f64; 2],
    pub floor: f64,
    pub eyes: Vec<[f64; 3]>,
    pub walk: Walk,
}

impl Dungeon {
    /// Lays every space's sights, each on lanes of its own; a fixture whose solid meets one of them, and a torch a
    /// waterfall runs down over, are not laid.
    pub(crate) fn lay_sights(&mut self, seed: u32) {
        for number in 0..self.spaces.len() {
            let sights = self.sights_of(seed, &self.spaces[number]);
            self.spaces[number].sights = sights;
        }
        let solids: Vec<[f64; 6]> = self.spaces.iter().flat_map(|space| space.sights.solids.iter().copied()).collect();
        self.fixtures.retain(|fixture| {
            fixture.solid.is_none_or(|[min_x, min_y, max_x, max_y, top]| {
                solids.iter().all(|solid| solid[4] >= top || gap(rect(solid), [min_x, min_y, max_x, max_y]) > 0.0)
            })
        });
        let sheets: Vec<([f64; 2], [f64; 2])> = (self.spaces.iter())
            .filter_map(|space| match space.sights.spectacle {
                Spectacle::Falls { from, to, .. } => Some((from, to)),
                _ => None,
            })
            .collect();
        self.torches.retain(|torch| {
            let at = [torch.at[0], torch.at[1], torch.at[0], torch.at[1]];
            sheets.iter().all(|&(from, to)| rect_from_segment(at, from, to) >= crate::spectacle::TORCH_CLEAR_M)
        });
    }

    /// A space's measures (`Measured`).
    fn measured(&self, space: &Space) -> Measured {
        let (column, row) = self.squares[space.block];
        let (west, north) = (column as f64 * BLOCK_M, row as f64 * BLOCK_M);
        let interior = [west + CELL_M, north + CELL_M, west + BLOCK_M - CELL_M, north + BLOCK_M - CELL_M];
        let middle = [west + BLOCK_M / 2.0, north + BLOCK_M / 2.0];
        let floor = storey_floor(self.block_storeys[space.block] - 1);
        let eyes = [space.entry, space.exit]
            .into_iter()
            .filter(|&cell| cell < self.cells.len())
            .map(|cell| {
                let [x, y] = self.centre(cell);
                let into = SIDES.into_iter().find(|&side| {
                    self.beside(cell, side).is_some_and(|next| from_rect(self.centre(next), interior) == 0.0)
                });
                let [east, south] = into.map_or([0.0, 0.0], Side::unit);
                [x + east * THRESHOLD_M, y + south * THRESHOLD_M, self.floor_of(cell) + EYE_M]
            })
            .collect();
        Measured { interior, middle, floor, eyes, walk: self.floor_walk(space, interior, middle) }
    }

    /// The cell inside a doorway's landing on a space's floor.
    pub(crate) fn inner_of(&self, space: &Space, door: usize) -> Option<usize> {
        SIDES
            .into_iter()
            .filter_map(|side| self.beside(door, side))
            .find(|&next| self.room_at(next) == Some(space.floor))
    }

    /// The floor's walk across a Descent or a Shaft: from the cell inside its doorway on the floor to the middle, and
    /// from the middle to the floor before its lowest ledge, out from each wall the ledge stands against, as a body
    /// comes at its face. A Chasm's floor has none, nor a Crossing's.
    fn floor_walk(&self, space: &Space, interior: [f64; 4], middle: [f64; 2]) -> Walk {
        let (door, lowest) = match space.kind {
            SpaceKind::Chasm | SpaceKind::Crossing => return Vec::new(),
            SpaceKind::Descent => (space.exit, space.ledges.last()),
            SpaceKind::Shaft => (space.entry, space.ledges.first()),
        };
        let (Some(inner), Some(ledge)) = (self.inner_of(space, door), lowest) else { return Vec::new() };
        let mut walk = vec![(self.centre(inner), middle)];
        let touches = |one: f64, two: f64| f64::from(u8::from((one - two).abs() < 1e-6));
        let outs = [
            [touches(ledge[0], interior[0]) - touches(ledge[2], interior[2]), 0.0],
            [0.0, touches(ledge[1], interior[1]) - touches(ledge[3], interior[3])],
        ];
        let ([x, y], out) = ([(ledge[0] + ledge[2]) / 2.0, (ledge[1] + ledge[3]) / 2.0], 1.5);
        for [out_x, out_y] in outs.into_iter().filter(|out| out != &[0.0, 0.0]) {
            let face = |low: f64, high: f64, toward: f64| if toward > 0.0 { high } else { low };
            let spot_x = if out_x == 0.0 { x } else { face(ledge[0], ledge[2], out_x) + out_x * out };
            let spot_y = if out_y == 0.0 { y } else { face(ledge[1], ledge[3], out_y) + out_y * out };
            walk.push((middle, [spot_x, spot_y]));
        }
        walk
    }

    /// A space's sights, laid in its block's style.
    fn sights_of(&self, seed: u32, space: &Space) -> Sights {
        let style = self.looks[self.block_looks[space.block]].key;
        let measured = self.measured(space);
        let Measured { interior, middle, floor, .. } = measured;
        let mut sights = Sights::default();
        let room = Room { interior, ledges: &space.ledges, walk: &measured.walk, floor };
        let mut lane = Lane::named(&format!("colossus:{seed}:{}", space.block));
        match space.kind {
            SpaceKind::Chasm => sights.piers = piers(&space.ledges, floor),
            // A drawbridge's platforms stand on piers as a Chasm's stones do; a flood's floats on its water.
            SpaceKind::Crossing => {
                if space.crossing.as_ref().is_some_and(|crossing| crossing.kind == crate::CrossingKind::Drawbridge) {
                    sights.piers = piers(&space.ledges, floor);
                }
            }
            SpaceKind::Descent => {
                sights.colossus = topple(Figure::of(style), &room, middle, &mut lane);
                sights.braziers = self.great_braziers(space, floor);
            }
            SpaceKind::Shaft => {
                let toward = measured.walk.first().map_or(middle, |stretch| stretch.0);
                sights.colossus = stand(Figure::of(style), &room, middle, toward);
            }
        }
        let whole: Vec<[f64; 6]> = (sights.piers.iter().flat_map(|pier| [pier.shaft, pier.foot]))
            .chain(sights.colossus.iter().flat_map(|colossus| colossus.parts.iter().map(|part| part.solid)))
            .chain(sights.braziers.iter().copied())
            .collect();
        sights.solids = whole.iter().flat_map(|&solid| split(solid, self.storeys)).collect();
        let mut blockers = whole.clone();
        blockers.extend(space.ledges.iter().copied());
        blockers.extend(space.crossing.iter().flat_map(|crossing| crossing.opens.iter().copied()));
        sights.glows.extend(sights.braziers.iter().map(|solid| {
            let [x, y] = [(solid[0] + solid[2]) / 2.0, (solid[1] + solid[3]) / 2.0];
            [x, y, solid[5] + FIRE_OVER_M, f64::from(GREAT_FIRE)]
        }));
        if style == "mines" {
            sights.glows.extend(sights.colossus.iter().flat_map(engine_glows));
        }
        sights.spectacle = match style {
            "caverns" | "mines" => self.falls(space, &measured, &whole, &blockers),
            "cells" => self.cressets(seed, space, &measured),
            _ => beam(&measured, &sights, &whole, &blockers, &space.crossing_walk()),
        };
        sights.glows.extend(spectacle_glows(&sights.spectacle));
        if matches!(space.kind, SpaceKind::Chasm | SpaceKind::Crossing) {
            let (vista, glows) = self.vista(seed, space, style, &measured, &sights.piers, &sights.spectacle);
            sights.vista = vista;
            sights.glows.extend(glows);
        }
        sights
    }

    /// A Descent's two great braziers, either side of its doorway out inside it, each where no ledge stands.
    fn great_braziers(&self, space: &Space, floor: f64) -> Vec<[f64; 6]> {
        let Some(inner) = self.inner_of(space, space.exit) else { return Vec::new() };
        let Some(wall) = SIDES.into_iter().find(|&side| self.beside(inner, side) == Some(space.exit)) else {
            return Vec::new();
        };
        let ([x, y], [out_x, out_y], [along_x, along_y]) = (self.centre(inner), wall.unit(), wall.clockwise().unit());
        let off = CELL_M / 2.0 - GREAT_BRAZIER_OFF_WALL_M;
        let half = GREAT_BRAZIER_HALF_M;
        [-1.0, 1.0]
            .into_iter()
            .map(|way| {
                let along = way * GREAT_BRAZIER_ALONG_M;
                let (at_x, at_y) = (x + out_x * off + along_x * along, y + out_y * off + along_y * along);
                [at_x - half, at_y - half, at_x + half, at_y + half, floor, floor + GREAT_BRAZIER_TOP_M]
            })
            .filter(|solid| {
                space.ledges.iter().all(|ledge| ledge[4] >= solid[5] || gap(rect(ledge), rect(solid)) > 0.0)
            })
            .collect()
    }
}

/// The middle of a box on the plane.
pub(crate) fn middle_of(solid: &[f64; 6]) -> [f64; 2] {
    [(solid[0] + solid[2]) / 2.0, (solid[1] + solid[3]) / 2.0]
}

/// A Chasm's piers on its floor `floor`: under each stepping stone whose middle stands PIER_APART_M or more from every
/// other stone's, PIER_M square or as much less as keeps it PIER_INSET_M inside its stone's edges, so a body that leaps
/// short of a stone never lands on its pier; each springs an arch toward the ledges before and after its stone.
pub(crate) fn piers(ledges: &[[f64; 6]], floor: f64) -> Vec<Pier> {
    let last = ledges.len().saturating_sub(1);
    let apart = |one: [f64; 2], two: [f64; 2]| {
        ((one[0] - two[0]) * (one[0] - two[0]) + (one[1] - two[1]) * (one[1] - two[1])).sqrt()
    };
    (1..last)
        .filter_map(|nth| {
            let stone = &ledges[nth];
            let [x, y] = middle_of(stone);
            let alone = (1..last).all(|other| other == nth || apart(middle_of(&ledges[other]), [x, y]) >= PIER_APART_M);
            if !alone {
                return None;
            }
            let least = (stone[2] - stone[0]).min(stone[3] - stone[1]) / 2.0;
            let half = (PIER_M / 2.0).min(least - PIER_INSET_M);
            let foot = half + FOOT_PAST_M;
            let arches = [nth - 1, nth + 1]
                .map(|other| {
                    let [east, south] = middle_of(&ledges[other]);
                    let length = apart([east, south], [x, y]).max(1e-6);
                    [(east - x) / length, (south - y) / length]
                })
                .to_vec();
            Some(Pier {
                shaft: [x - half, y - half, x + half, y + half, floor, stone[4]],
                foot: [x - foot, y - foot, x + foot, y + foot, floor, floor + FOOT_M],
                arches,
            })
        })
        .collect()
}

/// A mines' drill engine's glows, in the seams of its engine and its bore head: over its front where it stands, over
/// its top where it lies.
fn engine_glows(colossus: &Colossus) -> Vec<[f64; 4]> {
    let glowing = colossus.parts.iter().filter(|part| matches!(part.kind, PartKind::Body | PartKind::Head));
    glowing
        .map(|part| {
            let [x, y] = middle_of(&part.solid);
            let [bottom, top] = [part.solid[4], part.solid[5]];
            if colossus.standing {
                let [east, south] = part.front.unit();
                let out = if east == 0.0 {
                    (part.solid[3] - part.solid[1]) / 2.0
                } else {
                    (part.solid[2] - part.solid[0]) / 2.0
                };
                [x + east * (out + 0.4), y + south * (out + 0.4), (bottom + top) / 2.0, f64::from(ENGINE)]
            } else {
                [x, y, top + 0.4, f64::from(ENGINE)]
            }
        })
        .collect()
}
