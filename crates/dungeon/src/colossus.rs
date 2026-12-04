//! A great space's colossus (`sights.rs`): a statue in its style's figure, standing in a Shaft from its floor to some
//! 4 m under the top storey's floor, or toppled on a Descent's floor, broken at the waist and the neck, its head apart.
//! Its parts are solids, each a box the page fits its drawing into, as near the space's middle as they stand clear of
//! the ledges and of the floor's walk between its doorway and its ledges.

use crate::lane::Lane;
use crate::sights::{Walk, gap, inside_by, rect_from_segment};
use crate::{SIDES, Side, storey_floor};

/// The figures, by the style a space is laid in: the crypt's hooded king, his sword point-down before him; the halls'
/// crowned king with his shield; the sanctum's robed saint, arms raised; the cells' gaoler with his keys and chain;
/// the caverns' squat stone idol; the mines' great drill engine, its toothed bore head on a frame; and the chalk's
/// and the barrow's barrow-king with his torc and spear.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Figure {
    King,
    Crowned,
    Saint,
    Gaoler,
    Idol,
    Engine,
    BarrowKing,
}

impl Figure {
    /// The figure of a style, by its key.
    #[must_use]
    pub fn of(style: &str) -> Self {
        match style {
            "crypt" => Self::King,
            "halls" => Self::Crowned,
            "sanctum" => Self::Saint,
            "cells" => Self::Gaoler,
            "caverns" => Self::Idol,
            "mines" => Self::Engine,
            _ => Self::BarrowKing,
        }
    }

    /// Its key on the wire.
    #[must_use]
    pub const fn key(self) -> &'static str {
        match self {
            Self::King => "king",
            Self::Crowned => "crowned",
            Self::Saint => "saint",
            Self::Gaoler => "gaoler",
            Self::Idol => "idol",
            Self::Engine => "engine",
            Self::BarrowKing => "barrowKing",
        }
    }

    /// Its measures as shares of its height: where its legs end (its waist) and its body (its neck), and its legs',
    /// its body's and its head's half width across and half depth front to back. An engine's are its frame's, its
    /// engine's and its bore head's.
    #[must_use]
    pub const fn measures(self) -> Measures {
        let (waist, neck, parts) = match self {
            Self::King => (0.44, 0.8, [[0.13, 0.13], [0.16, 0.12], [0.07, 0.08]]),
            Self::Crowned => (0.46, 0.82, [[0.12, 0.09], [0.17, 0.13], [0.07, 0.08]]),
            Self::Saint => (0.4, 0.7, [[0.12, 0.1], [0.15, 0.09], [0.16, 0.08]]),
            Self::Gaoler => (0.44, 0.82, [[0.14, 0.1], [0.18, 0.12], [0.075, 0.08]]),
            Self::Idol => (0.32, 0.58, [[0.2, 0.16], [0.22, 0.17], [0.2, 0.18]]),
            Self::Engine => (0.3, 0.68, [[0.2, 0.2], [0.18, 0.18], [0.14, 0.14]]),
            Self::BarrowKing => (0.44, 0.8, [[0.14, 0.1], [0.17, 0.1], [0.12, 0.08]]),
        };
        Measures { waist, neck, parts }
    }
}

/// A figure's measures (`Figure::measures`).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Measures {
    pub waist: f64,
    pub neck: f64,
    pub parts: [[f64; 2]; 3],
}

/// What a part of a colossus is: its plinth, or the figure's legs, body or head.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PartKind {
    Plinth,
    Legs,
    Body,
    Head,
}

/// A part of a colossus: its box, what it is, the share of the figure's height it holds (from its feet, 0, to its
/// top, 1; a plinth none), the side its head points to (none standing up) and the side its front faces.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Part {
    pub solid: [f64; 6],
    pub kind: PartKind,
    pub from: f64,
    pub to: f64,
    pub up: Option<Side>,
    pub front: Side,
}

/// A space's colossus: its figure, its height from its feet to its top (m), whether it stands, and its parts.
#[derive(Clone, Debug, PartialEq)]
pub struct Colossus {
    pub figure: Figure,
    pub height: f64,
    pub standing: bool,
    pub parts: Vec<Part>,
}

/// A plinth's height, and how far it stands out past the widest part of a standing figure (m).
pub const PLINTH_M: f64 = 1.2;
const PLINTH_PAST_M: f64 = 0.6;
/// How far under the top storey's floor a standing colossus's head comes (m).
pub const HEAD_UNDER_M: f64 = 4.0;
/// How high a toppled colossus lies at most, so a body that drops onto it from a ledge walks off it alive (m).
pub const LYING_M: f64 = 5.2;
/// How far a colossus keeps from a ledge, standing and toppled, and from the floor's walk and the walls (m).
pub const STANDING_CLEAR_M: f64 = 6.0;
pub const LYING_CLEAR_M: f64 = 3.2;
pub const WALK_CLEAR_M: f64 = 3.2;
const WALL_CLEAR_M: f64 = 1.6;
/// A toppled figure's feet left standing on its plinth, as a share of its height; the gaps it broke apart by, from
/// the plinth to its legs, at its waist and at its neck; and how far aside its head rolled past its body (m).
const STUB: f64 = 0.08;
const BROKEN_M: [f64; 3] = [0.4, 0.5, 1.1];
const ROLLED_M: f64 = 0.7;
/// The least height a colossus is laid at, how much smaller each try that does not fit is, and the grid its plinth's
/// middle is tried on (m).
const LEAST_M: f64 = 5.0;
const SMALLER: f64 = 0.92;
const GRID_M: f64 = 0.8;

/// A box round a middle on the plane, `along_x` and `along_y` either way, from `bottom` to `top`.
fn around([x, y]: [f64; 2], along_x: f64, along_y: f64, bottom: f64, top: f64) -> [f64; 6] {
    [x - along_x, y - along_y, x + along_x, y + along_y, bottom, top]
}

/// Half a part's extent along x and along y, by the side its across runs along: east or west along x.
fn halves(across: Side, half_across: f64, half_deep: f64) -> (f64, f64) {
    if matches!(across, Side::East | Side::West) { (half_across, half_deep) } else { (half_deep, half_across) }
}

/// The parts of a standing colossus `height` tall on its plinth at `middle` on a floor `floor`, facing `front`.
fn standing(figure: Figure, middle: [f64; 2], floor: f64, height: f64, front: Side) -> Vec<Part> {
    let Measures { waist, neck, parts } = figure.measures();
    let widest = parts.iter().fold(0.0_f64, |most, [across, deep]| most.max(*across).max(*deep));
    let plinth = widest * height + PLINTH_PAST_M;
    let feet = floor + PLINTH_M;
    let mut laid = vec![Part {
        solid: around(middle, plinth, plinth, floor, feet),
        kind: PartKind::Plinth,
        from: 0.0,
        to: 0.0,
        up: None,
        front,
    }];
    let spans = [(PartKind::Legs, 0.0, waist), (PartKind::Body, waist, neck), (PartKind::Head, neck, 1.0)];
    for (nth, (kind, from, to)) in spans.into_iter().enumerate() {
        let (along_x, along_y) = halves(front.clockwise(), parts[nth][0] * height, parts[nth][1] * height);
        let solid = around(middle, along_x, along_y, feet + from * height, feet + to * height);
        laid.push(Part { solid, kind, from, to, up: None, front });
    }
    laid
}

/// The parts of a colossus `height` tall toppled from its plinth at `middle` toward `up`, facing `front`, its head
/// rolled `roll` (1 or -1) along its front: its plinth with its feet on it, then its legs, its body and its head lying
/// on their side on the floor, one after another along the way it fell.
fn toppled(figure: Figure, middle: [f64; 2], floor: f64, height: f64, up: Side, front: Side, roll: f64) -> Vec<Part> {
    let Measures { waist, neck, parts } = figure.measures();
    let [legs_across, legs_deep] = parts[0];
    let plinth = legs_across.max(legs_deep) * height + PLINTH_PAST_M;
    let feet = floor + PLINTH_M;
    let (stub_x, stub_y) = halves(up, legs_across * height, legs_deep * height);
    let mut laid = vec![
        Part {
            solid: around(middle, plinth, plinth, floor, feet),
            kind: PartKind::Plinth,
            from: 0.0,
            to: 0.0,
            up: None,
            front,
        },
        Part {
            solid: around(middle, stub_x, stub_y, feet, feet + STUB * height),
            kind: PartKind::Legs,
            from: 0.0,
            to: STUB,
            up: None,
            front,
        },
    ];
    let [ux, uy] = up.unit();
    let [fx, fy] = front.unit();
    let mut along = plinth;
    let spans = [(PartKind::Legs, STUB, waist), (PartKind::Body, waist, neck), (PartKind::Head, neck, 1.0)];
    for (nth, (kind, from, to)) in spans.into_iter().enumerate() {
        along += BROKEN_M[nth];
        let length = (to - from) * height;
        let [across, deep] = parts[nth];
        let aside = if kind == PartKind::Head { roll * (parts[1][1] * height + ROLLED_M + deep * height) } else { 0.0 };
        let centre = [
            middle[0] + ux * (along + length / 2.0) + fx * aside,
            middle[1] + uy * (along + length / 2.0) + fy * aside,
        ];
        let (along_x, along_y) = halves(up, length / 2.0, deep * height);
        laid.push(Part {
            solid: around(centre, along_x, along_y, floor, floor + 2.0 * across * height),
            kind,
            from,
            to,
            up: Some(up),
            front,
        });
        along += length;
    }
    laid
}

/// Where a colossus may stand on a space's floor: inside `interior` (min x, min y, max x, max y) by WALL_CLEAR_M,
/// `clear` from every ledge, and WALK_CLEAR_M from the floor's walk.
pub(crate) struct Room<'a> {
    pub interior: [f64; 4],
    pub ledges: &'a [[f64; 6]],
    pub walk: &'a Walk,
    pub floor: f64,
}

impl Room<'_> {
    /// Whether every part stands where a colossus may, `clear` from the ledges.
    fn holds(&self, parts: &[Part], clear: f64) -> bool {
        parts.iter().all(|part| {
            let [min_x, min_y, max_x, max_y, _, _] = part.solid;
            let rect = [min_x, min_y, max_x, max_y];
            inside_by(rect, self.interior, WALL_CLEAR_M)
                && self.ledges.iter().all(|ledge| gap(rect, [ledge[0], ledge[1], ledge[2], ledge[3]]) >= clear)
                && self.walk.iter().all(|&(from, to)| rect_from_segment(rect, from, to) >= WALK_CLEAR_M)
        })
    }

    /// The middles a plinth is tried at, on GRID_M's grid inside the interior, the nearest `target` first.
    fn middles(&self, target: [f64; 2]) -> Vec<[f64; 2]> {
        let [min_x, min_y, max_x, max_y] = self.interior;
        let steps = |low: f64, high: f64| ((high - low) / GRID_M) as usize;
        let mut middles: Vec<[f64; 2]> = (0..=steps(min_y, max_y))
            .flat_map(|row| {
                (0..=steps(min_x, max_x))
                    .map(move |column| [min_x + column as f64 * GRID_M, min_y + row as f64 * GRID_M])
            })
            .collect();
        let far = |[x, y]: &[f64; 2]| (x - target[0]) * (x - target[0]) + (y - target[1]) * (y - target[1]);
        middles.sort_by(|one, two| far(one).total_cmp(&far(two)));
        middles
    }
}

/// A Shaft's colossus: standing on its plinth as near `target` as it stands clear, its head HEAD_UNDER_M under the
/// top storey's floor where it fits and smaller till it does, facing the side `toward` lies on; none where nothing
/// LEAST_M tall fits.
pub(crate) fn stand(figure: Figure, room: &Room, target: [f64; 2], toward: [f64; 2]) -> Option<Colossus> {
    let mut height = storey_floor(0) - HEAD_UNDER_M - room.floor - PLINTH_M;
    let middles = room.middles(target);
    while height >= LEAST_M {
        for &middle in &middles {
            let front = facing(middle, toward);
            let parts = standing(figure, middle, room.floor, height, front);
            if room.holds(&parts[..1], STANDING_CLEAR_M) {
                return Some(Colossus { figure, height, standing: true, parts });
            }
        }
        height *= SMALLER;
    }
    None
}

/// A Descent's colossus: toppled from its plinth as near `target` as it lies clear, as tall as a standing one and
/// no higher lying than LYING_M, smaller till it fits; the ways it fell and its head rolled tried in the order its
/// lane draws. None where nothing LEAST_M tall fits.
pub(crate) fn topple(figure: Figure, room: &Room, target: [f64; 2], lane: &mut Lane) -> Option<Colossus> {
    let widest = figure.measures().parts.iter().fold(0.0_f64, |most, part| most.max(part[0]));
    let standing_height = storey_floor(0) - HEAD_UNDER_M - room.floor - PLINTH_M;
    let mut height = standing_height.min(LYING_M / (2.0 * widest));
    let mut ways: Vec<(Side, Side, f64)> = Vec::new();
    for up in SIDES {
        for (front, roll) in [(up.clockwise(), 1.0), (up.clockwise().opposite(), -1.0)] {
            ways.push((up, front, roll));
        }
    }
    for last in (1..ways.len()).rev() {
        ways.swap(last, lane.below(last + 1));
    }
    let middles = room.middles(target);
    while height >= LEAST_M {
        for &middle in &middles {
            for &(up, front, roll) in &ways {
                let parts = toppled(figure, middle, room.floor, height, up, front, roll);
                if room.holds(&parts, LYING_CLEAR_M) {
                    return Some(Colossus { figure, height, standing: false, parts });
                }
            }
        }
        height *= SMALLER;
    }
    None
}

/// The side a point faces toward another, by the way it lies farthest.
pub(crate) fn facing(from: [f64; 2], toward: [f64; 2]) -> Side {
    let (east, south) = (toward[0] - from[0], toward[1] - from[1]);
    if east.abs() >= south.abs() {
        if east >= 0.0 { Side::East } else { Side::West }
    } else if south >= 0.0 {
        Side::South
    } else {
        Side::North
    }
}
