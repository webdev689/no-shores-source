//! A great space's spectacle (`sights.rs`), by its style: a shaft of light from a crack in the roof down to the floor
//! (the crypt, the halls, the sanctum, the chalk and the barrow), a waterfall from a cleft high in a wall into a pool
//! on the floor (the caverns and the mines), or giant fires in iron cressets on the walls (the cells). Each is in view
//! from both doorways and stands off every ledge, so nothing of it is ever on a body's way; none of it is solid.

use crate::colossus::PartKind;
use crate::lane::Lane;
use crate::sights::{
    FALLS, FIRE_OVER_M, GREAT_FIRE, Measured, SUNBEAM, Sights, Spectacle, from_rect, gap, middle_of, rect,
    rect_from_segment, seen,
};
use crate::{CELL_M, Dungeon, SIDES, SPACE_ROOF_M, Side, Space, storey_floor};

/// A shaft of light's radius, how far it keeps from a ledge and from a solid, and the grid it is tried on (m).
pub const BEAM_RADIUS_M: f64 = 2.0;
pub const BEAM_LEDGE_CLEAR_M: f64 = 1.0;
pub const SOLID_CLEAR_M: f64 = 0.4;
const GRID_M: f64 = 0.8;
/// A waterfall's sheet's half width, how far it reaches out from its wall as it falls, how far it keeps from a ledge,
/// how far under the roof its cleft opens, its pool's middle out from the wall and its radius, most and least, and the
/// step its stretch of wall is tried at (m); and how squarely at the least its face turns to each doorway's eye, or,
/// where no stretch does, to the one that sees it the least squarely, so long as it sees it.
pub const FALLS_HALF_M: f64 = 1.2;
pub const FALLS_OUT_M: f64 = 2.4;
pub const FALLS_CLEAR_M: f64 = 1.2;
const FALLS_UNDER_ROOF_M: f64 = 1.2;
const POOL_OUT_M: f64 = 2.6;
pub const POOL_M: (f64, f64) = (2.4, 1.2);
const FALLS_STEP_M: f64 = 0.4;
const SQUARELY: [f64; 2] = [0.15, -0.5];
/// How many cressets burn in a space, how far one keeps from a ledge near its height (those within NEAR_M under or
/// over it), how far out from its wall its fire burns, how far apart two burn at the least, how high the highest burns
/// over the top storey's floor and the lowest over the floor, and the step one slides along the walls by (m).
pub const CRESSETS: usize = 6;
pub const CRESSET_LEDGE_CLEAR_M: f64 = 2.4;
pub const NEAR_M: (f64, f64) = (4.0, 3.0);
pub const CRESSET_OUT_M: f64 = 0.8;
pub const CRESSETS_APART_M: f64 = 6.0;
const CRESSETS_HIGH_M: (f64, f64) = (4.0, 3.5);
const SLIDE_M: f64 = 0.4;
/// How far a doorway's landing keeps clear of a waterfall or a cresset, and a torch of either (m).
pub const LANDING_CLEAR_M: f64 = 4.4;
pub const TORCH_CLEAR_M: f64 = 2.0;
/// How near a wall's corner a cresset never burns (m).
const CORNER_M: f64 = 1.6;

/// Where a point on a wall's face lies: `out` into the space from the face on `wall`'s side of `interior`, `along` it
/// from the corner the loop round the walls starts that wall at (x, y).
pub(crate) fn on_face(interior: [f64; 4], wall: Side, out: f64, along: f64) -> [f64; 2] {
    let [in_x, in_y] = wall.opposite().unit();
    let [along_x, along_y] = wall.clockwise().unit();
    let (face_x, face_y) = match wall {
        Side::East => (interior[2], interior[1]),
        Side::South => (interior[2], interior[3]),
        Side::West => (interior[0], interior[3]),
        Side::North => (interior[0], interior[1]),
    };
    [face_x + in_x * out + along_x * along, face_y + in_y * out + along_y * along]
}

/// How squarely a wall's face at a point turns to an eye: 1 head on, 0 along the wall, less behind it.
fn squarely(wall: Side, [x, y]: [f64; 2], eye: [f64; 3]) -> f64 {
    let [in_x, in_y] = wall.opposite().unit();
    let (east, south) = (eye[0] - x, eye[1] - y);
    (east * in_x + south * in_y) / (east * east + south * south).sqrt().max(1e-6)
}

/// A shaft of light down from a crack in the roof to the floor: BEAM_RADIUS_M round, its middle on the grid nearest
/// where it falls best (before a standing colossus's face, by a toppled one's head, or the space's middle), kept
/// BEAM_LEDGE_CLEAR_M from every ledge and SOLID_CLEAR_M from every solid, and seen from both doorways where it can.
pub(crate) fn beam(
    measured: &Measured,
    sights: &Sights,
    whole: &[[f64; 6]],
    blockers: &[[f64; 6]],
    ledges: &[[f64; 6]],
) -> Spectacle {
    let radius = BEAM_RADIUS_M;
    let (top, foot) = (storey_floor(0) + SPACE_ROOF_M, measured.floor);
    let target = sights.colossus.as_ref().map_or(measured.middle, |colossus| {
        let plinth = colossus.parts[0].solid;
        let [x, y] = middle_of(&plinth);
        if colossus.standing {
            let [east, south] = colossus.parts[0].front.unit();
            let reach = (plinth[2] - plinth[0]) / 2.0 + radius;
            [x + east * reach, y + south * reach]
        } else {
            colossus.parts.iter().find(|part| part.kind == PartKind::Head).map_or([x, y], |head| middle_of(&head.solid))
        }
    });
    let [min_x, min_y, max_x, max_y] = measured.interior;
    let inset = radius + SOLID_CLEAR_M;
    let steps = |low: f64, high: f64| ((high - low - 2.0 * inset) / GRID_M) as usize;
    let mut spots: Vec<[f64; 2]> = (0..=steps(min_y, max_y))
        .flat_map(|row| {
            (0..=steps(min_x, max_x))
                .map(move |column| [min_x + inset + column as f64 * GRID_M, min_y + inset + row as f64 * GRID_M])
        })
        .collect();
    let far = |[x, y]: &[f64; 2]| (x - target[0]) * (x - target[0]) + (y - target[1]) * (y - target[1]);
    spots.sort_by(|one, two| far(one).total_cmp(&far(two)));
    let clear = |spot: &&[f64; 2]| {
        ledges.iter().all(|ledge| from_rect(**spot, rect(ledge)) >= radius + BEAM_LEDGE_CLEAR_M)
            && whole.iter().all(|solid| from_rect(**spot, rect(solid)) >= radius + SOLID_CLEAR_M)
    };
    let heights = [0.05, 0.25, 0.5, 0.75, 0.95].map(|share| foot + (top - foot) * share);
    let viewed = |spot: &&[f64; 2]| {
        measured.eyes.iter().all(|&eye| heights.iter().any(|&z| seen(eye, [spot[0], spot[1], z], blockers)))
    };
    let chosen = spots.iter().filter(clear).find(viewed).or_else(|| spots.iter().find(clear));
    chosen.map_or(Spectacle::None, |&at| Spectacle::Beam { at, radius, top, foot })
}

/// The glows of a spectacle: a shaft of light's at its foot, half way up and near the roof; a waterfall's at its
/// cleft, half way down and over its pool; a cresset's at its fire.
pub(crate) fn spectacle_glows(spectacle: &Spectacle) -> Vec<[f64; 4]> {
    match spectacle {
        Spectacle::None => Vec::new(),
        &Spectacle::Beam { at: [x, y], top, foot, .. } => {
            [foot + 1.2, (foot + top) / 2.0, top - 2.5].map(|z| [x, y, z, f64::from(SUNBEAM)]).to_vec()
        }
        &Spectacle::Falls { wall, from, to, top, foot, pool } => {
            let [in_x, in_y] = wall.opposite().unit();
            let [x, y] = [(from[0] + to[0]) / 2.0, (from[1] + to[1]) / 2.0];
            vec![
                [x + in_x, y + in_y, top - 0.6, f64::from(FALLS)],
                [x + in_x * 1.5, y + in_y * 1.5, (top + foot) / 2.0, f64::from(FALLS)],
                [pool[0], pool[1], foot + 0.8, f64::from(FALLS)],
            ]
        }
        Spectacle::Fires { cressets } => {
            cressets.iter().map(|&([x, y, z], _)| [x, y, z + FIRE_OVER_M, f64::from(GREAT_FIRE)]).collect()
        }
    }
}

impl Dungeon {
    /// The torches and the landings of a space's block, as a waterfall or a cresset keeps clear of them.
    fn kept_clear(&self, space: &Space, interior: [f64; 4]) -> (Vec<[f64; 3]>, Vec<[f64; 2]>) {
        let near = |at: &&[f64; 3]| from_rect([at[0], at[1]], interior) <= CELL_M;
        let torches = self.torches.iter().map(|torch| &torch.at).filter(near).copied().collect();
        let landings = [space.entry, space.exit].into_iter().filter(|&cell| cell < self.cells.len());
        (torches, landings.map(|cell| self.centre(cell)).collect())
    }

    /// A caverns' or a mines' waterfall, down the stretch of wall whose sheet, reaching out as it falls, keeps
    /// FALLS_CLEAR_M from every ledge and clear of the landings, its pool as wide as stays clear of every solid, seen
    /// from both doorways and turned the most squarely to the doorway it turns the least to: turned SQUARELY to both
    /// where it can be, and clear of the torches where it can be, else over them, and those it runs over are not laid
    /// (`lay_sights`).
    pub(crate) fn falls(
        &self,
        space: &Space,
        measured: &Measured,
        whole: &[[f64; 6]],
        blockers: &[[f64; 6]],
    ) -> Spectacle {
        let (torches, landings) = self.kept_clear(space, measured.interior);
        let tries = SQUARELY.into_iter().flat_map(|least| [(least, true), (least, false)]);
        let found = tries.into_iter().find_map(|(least, keep_torches)| {
            let torches: &[[f64; 3]] = if keep_torches { &torches } else { &[] };
            falls_on(space, measured, (whole, blockers), (torches, &landings), least)
        });
        found.unwrap_or_default()
    }

    /// The cells' giant fires: CRESSETS cressets spread round the walls, each from its share of the way round
    /// (shifted a little on its lane) slid along the walls to the nearest spot that keeps CRESSET_LEDGE_CLEAR_M from
    /// every ledge near its height, clear of the landings, the torches near its height and the corners, and
    /// CRESSETS_APART_M from the others; their heights, from near the roof to near the floor, shared out on the lane.
    pub(crate) fn cressets(&self, seed: u32, space: &Space, measured: &Measured) -> Spectacle {
        let Measured { interior, floor, .. } = *measured;
        let (torches, landings) = self.kept_clear(space, interior);
        let mut lane = Lane::named(&format!("cressets:{seed}:{}", space.block));
        let run = interior[2] - interior[0];
        let round = 4.0 * run;
        // Over a flood's risen water, so no fire burns under it.
        let water = space.crossing.as_ref().and_then(crate::Crossing::risen_water).unwrap_or(floor);
        let (highest, lowest) = (storey_floor(0) + CRESSETS_HIGH_M.0, floor.max(water) + CRESSETS_HIGH_M.1);
        let mut heights: Vec<f64> =
            (0..CRESSETS).map(|nth| highest - (highest - lowest) * nth as f64 / (CRESSETS - 1) as f64).collect();
        for last in (1..heights.len()).rev() {
            heights.swap(last, lane.below(last + 1));
        }
        let shift = lane.draw() * round / CRESSETS as f64;
        let mut laid: Vec<([f64; 3], Side)> = Vec::new();
        for (nth, &z) in heights.iter().enumerate() {
            let start = shift + nth as f64 * round / CRESSETS as f64;
            let slides = (round / (2.0 * CRESSETS as f64 * SLIDE_M)) as usize;
            let tried = (0..=slides).flat_map(|slide| [start + slide as f64 * SLIDE_M, start - slide as f64 * SLIDE_M]);
            let found = tried.map(|at| at.rem_euclid(round)).find_map(|at| {
                let wall = SIDES[((at / run) as usize).min(3)];
                let along = at - ((at / run) as usize).min(3) as f64 * run;
                let [x, y] = on_face(interior, wall, CRESSET_OUT_M, along);
                let near = |height: f64| height > z - NEAR_M.0 && height < z + NEAR_M.1;
                let fits = (CORNER_M..=run - CORNER_M).contains(&along)
                    && (space.crossing_walk().iter().filter(|ledge| near(ledge[5])))
                        .all(|ledge| from_rect([x, y], rect(ledge)) >= CRESSET_LEDGE_CLEAR_M)
                    && landings.iter().all(|&landing| from_rect(landing, [x, y, x, y]) >= LANDING_CLEAR_M)
                    && (torches.iter().filter(|torch| near(torch[2])))
                        .all(|torch| from_rect([torch[0], torch[1]], [x, y, x, y]) >= TORCH_CLEAR_M)
                    && laid.iter().all(|(other, _)| {
                        let apart = [other[0] - x, other[1] - y, other[2] - z];
                        (apart[0] * apart[0] + apart[1] * apart[1] + apart[2] * apart[2]).sqrt() >= CRESSETS_APART_M
                    });
                fits.then_some(([x, y, z], wall))
            });
            laid.extend(found);
        }
        Spectacle::Fires { cressets: laid }
    }
}

/// The waterfall `Dungeon::falls` lays, clear of `whole` (the solids) and seen past `blockers`, keeping clear of `kept`
/// (the torches, then the landings) and turned `squarely_least` to both doorways or more; none where no stretch is.
fn falls_on(
    space: &Space,
    measured: &Measured,
    (whole, blockers): (&[[f64; 6]], &[[f64; 6]]),
    (torches, landings): (&[[f64; 3]], &[[f64; 2]]),
    squarely_least: f64,
) -> Option<Spectacle> {
    let Measured { interior, floor, ref eyes, .. } = *measured;
    let top = storey_floor(0) + SPACE_ROOF_M - FALLS_UNDER_ROOF_M;
    let run = interior[2] - interior[0];
    let mut best: Option<(f64, Spectacle)> = None;
    for wall in SIDES {
        let steps = ((run - 4.0 * FALLS_HALF_M) / FALLS_STEP_M) as usize;
        for step in 0..=steps {
            let along = 2.0 * FALLS_HALF_M + step as f64 * FALLS_STEP_M;
            let corners = [
                on_face(interior, wall, 0.0, along - FALLS_HALF_M - FALLS_CLEAR_M),
                on_face(interior, wall, FALLS_OUT_M + FALLS_CLEAR_M, along + FALLS_HALF_M + FALLS_CLEAR_M),
            ];
            let [[one_x, one_y], [two_x, two_y]] = corners;
            let reach = [one_x.min(two_x), one_y.min(two_y), one_x.max(two_x), one_y.max(two_y)];
            let sheet = [
                on_face(interior, wall, 0.0, along - FALLS_HALF_M),
                on_face(interior, wall, 0.0, along + FALLS_HALF_M),
            ];
            let pool = on_face(interior, wall, POOL_OUT_M, along);
            let pool_m =
                whole.iter().fold(POOL_M.0, |most, solid| most.min(from_rect(pool, rect(solid)) - SOLID_CLEAR_M));
            let near_sheet = |[x, y]: [f64; 2], keep: f64| rect_from_segment([x, y, x, y], sheet[0], sheet[1]) < keep;
            let clear = space.crossing_walk().iter().all(|ledge| gap(rect(ledge), reach) > 0.0)
                && landings.iter().all(|&landing| !near_sheet(landing, LANDING_CLEAR_M))
                && torches.iter().all(|torch| !near_sheet([torch[0], torch[1]], TORCH_CLEAR_M))
                && pool_m >= POOL_M.1;
            if !clear {
                continue;
            }
            let [x, y] = on_face(interior, wall, 0.6, along);
            let points = [0.9, 0.5, 0.1].map(|share| [x, y, floor + (top - floor) * share]);
            let squarely_seen = |&eye: &[f64; 3]| {
                if points.iter().any(|&point| seen(eye, point, blockers)) { squarely(wall, [x, y], eye) } else { -1.0 }
            };
            let least = eyes.iter().map(squarely_seen).fold(f64::MAX, f64::min);
            if least > squarely_least && best.as_ref().is_none_or(|(most, _)| least > *most) {
                let pool = [pool[0], pool[1], pool_m];
                best = Some((least, Spectacle::Falls { wall, from: sheet[0], to: sheet[1], top, foot: floor, pool }));
            }
        }
    }
    best.map(|(_, falls)| falls)
}
