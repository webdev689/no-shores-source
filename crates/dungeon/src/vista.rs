//! What lies on a Chasm's floor far under its stones (`sights.rs`), drawn only: in the caverns, the mines and the
//! barrow a lake, dark still water over the floor but a shore of rock along the walls where crystals or fungus glow;
//! elsewhere a buried city, ruined buildings in dressed stone on a grid of streets, a few of its windows lit.

use crate::lane::Lane;
use crate::sights::{Building, CRYSTALS, FUNGUS, Measured, Pier, Vista, WINDOW, from_rect, gap, rect};
use crate::spectacle::on_face;
use crate::{BLOCK_M, CELL_M, Dungeon, LEDGE_THICK_M, SIDES, Space, Spectacle, storey_floor};

/// A lake's water over the floor, its shore's width along the walls, and its shore's glows: how many, how far out from
/// the wall and how high over the floor (m).
pub const LAKE_OVER_M: f64 = 0.3;
pub const SHORE_M: f64 = 2.0;
const SHORE_GLOWS: usize = 8;
const SHORE_OUT_M: f64 = 1.0;
const SHORE_UP_M: f64 = 0.6;
/// A buried city's plots, by the first cell of each in its block each way, each PLOT_CELLS square with a street
/// between; how far a building keeps from a pier's foot; and how far under the stones' undersides the tallest stays
/// (m).
const PLOTS: [usize; 4] = [2, 5, 8, 11];
const PLOT_CELLS: usize = 2;
pub const PIER_CLEAR_M: f64 = 0.8;
pub const CITY_UNDER_M: f64 = 6.0;
/// How far a building stands in from its plot's edge, least and most, and each kind's height, least and most (m).
const INSET_M: (f64, f64) = (0.3, 0.8);
const HOUSE_M: (f64, f64) = (4.0, 8.0);
const TOWER_M: (f64, f64) = (10.0, 16.0);
const DOME_M: (f64, f64) = (6.0, 9.0);
const COLONNADE_M: (f64, f64) = (3.5, 6.0);
/// The share of the plots left a house, a colonnade, or empty, past the one tower and the one dome; how many houses
/// show a lit window, fewest and most; how high up its house it burns, as a share of its height, and how far out (m).
const HOUSES: f64 = 0.7;
const COLONNADES: f64 = 0.18;
const WINDOWS: (usize, usize) = (3, 5);
const WINDOW_UP: f64 = 0.6;
const WINDOW_OUT_M: f64 = 0.3;

/// A number drawn evenly between two.
fn between(lane: &mut Lane, (low, high): (f64, f64)) -> f64 {
    low + lane.draw() * (high - low)
}

impl Dungeon {
    /// A Chasm's vista on its floor and the glows it adds, in its style, on lanes of its own.
    pub(crate) fn vista(
        &self,
        seed: u32,
        space: &Space,
        style: &str,
        measured: &Measured,
        piers: &[Pier],
        spectacle: &Spectacle,
    ) -> (Vista, Vec<[f64; 4]>) {
        let Measured { interior, floor, .. } = *measured;
        // A flood's water is its lake whatever its style.
        let flood = space.crossing.as_ref().is_some_and(|crossing| crossing.kind == crate::CrossingKind::Flood);
        if flood || matches!(style, "caverns" | "mines" | "barrow") {
            let kind = if style == "barrow" { FUNGUS } else { CRYSTALS };
            let mut lane = Lane::named(&format!("shore:{seed}:{}", space.block));
            let run = interior[2] - interior[0];
            let round = 4.0 * run;
            let shift = lane.draw() * round / SHORE_GLOWS as f64;
            let glows = (0..SHORE_GLOWS)
                .map(|nth| {
                    let at = (shift + nth as f64 * round / SHORE_GLOWS as f64).rem_euclid(round);
                    let wall = ((at / run) as usize).min(3);
                    let [x, y] = on_face(interior, SIDES[wall], SHORE_OUT_M, at - wall as f64 * run);
                    [x, y, floor + SHORE_UP_M, f64::from(kind)]
                })
                .collect();
            return (Vista::Lake { level: floor + LAKE_OVER_M }, glows);
        }
        self.city(seed, space, measured, piers, spectacle)
    }

    /// A buried city: a building on each plot clear of the piers' feet and of a shaft of light, which falls on a square
    /// of its own; one a tower and one a dome, the rest houses,
    /// colonnades of broken columns or empty, each its kind's height on its lane but never within CITY_UNDER_M of the
    /// stones; a few of its houses with a window lit, on the face toward the doorway in.
    fn city(
        &self,
        seed: u32,
        space: &Space,
        measured: &Measured,
        piers: &[Pier],
        spectacle: &Spectacle,
    ) -> (Vista, Vec<[f64; 4]>) {
        let Measured { floor, ref eyes, .. } = *measured;
        let (column, row) = self.squares[space.block];
        let (west, north) = (column as f64 * BLOCK_M, row as f64 * BLOCK_M);
        let mut lane = Lane::named(&format!("city:{seed}:{}", space.block));
        let highest = storey_floor(0) - LEDGE_THICK_M - 0.4 - CITY_UNDER_M;
        let plots: Vec<[f64; 4]> = PLOTS
            .iter()
            .flat_map(|&down| PLOTS.iter().map(move |&across| (across, down)))
            .map(|(across, down)| {
                let (x, y) = (west + across as f64 * CELL_M, north + down as f64 * CELL_M);
                [x, y, x + PLOT_CELLS as f64 * CELL_M, y + PLOT_CELLS as f64 * CELL_M]
            })
            .filter(|plot| piers.iter().all(|pier| gap(rect(&pier.foot), *plot) >= PIER_CLEAR_M))
            .filter(|plot| match *spectacle {
                Spectacle::Beam { at, radius, .. } => from_rect(at, *plot) >= radius,
                _ => true,
            })
            .collect();
        if plots.is_empty() {
            return (Vista::City { buildings: Vec::new() }, Vec::new());
        }
        let tower = lane.below(plots.len());
        let dome = (tower + 1 + lane.below(plots.len().max(2) - 1)) % plots.len();
        let mut buildings = Vec::new();
        for (nth, plot) in plots.iter().enumerate() {
            let kind = if nth == tower {
                Some(Building::Tower)
            } else if nth == dome {
                Some(Building::Dome)
            } else {
                let draw = lane.draw();
                (draw < HOUSES + COLONNADES).then_some(if draw < HOUSES {
                    Building::House
                } else {
                    Building::Colonnade
                })
            };
            let insets = [0; 4].map(|_| between(&mut lane, INSET_M));
            let tall = between(
                &mut lane,
                match kind {
                    Some(Building::Tower) => TOWER_M,
                    Some(Building::Dome) => DOME_M,
                    Some(Building::Colonnade) => COLONNADE_M,
                    _ => HOUSE_M,
                },
            );
            let Some(kind) = kind else { continue };
            let footprint = [plot[0] + insets[0], plot[1] + insets[1], plot[2] - insets[2], plot[3] - insets[3]];
            buildings.push((kind, footprint, (floor + tall).min(highest)));
        }
        let houses: Vec<usize> = (0..buildings.len()).filter(|&nth| buildings[nth].0 == Building::House).collect();
        let mut lit = houses.clone();
        for last in (1..lit.len()).rev() {
            lit.swap(last, lane.below(last + 1));
        }
        lit.truncate(lane.int(WINDOWS.0, WINDOWS.1).min(houses.len()));
        lit.sort_unstable();
        let toward = eyes.first().map_or([west + BLOCK_M / 2.0, north + BLOCK_M / 2.0], |eye| [eye[0], eye[1]]);
        let glows = lit
            .into_iter()
            .map(|nth| {
                let (_, [min_x, min_y, max_x, max_y], top) = buildings[nth];
                let [x, y] = [(min_x + max_x) / 2.0, (min_y + max_y) / 2.0];
                let side = crate::colossus::facing([x, y], toward);
                let [east, south] = side.unit();
                let (half_x, half_y) = ((max_x - min_x) / 2.0, (max_y - min_y) / 2.0);
                let (out_x, out_y) = (east * (half_x + WINDOW_OUT_M), south * (half_y + WINDOW_OUT_M));
                [x + out_x, y + out_y, floor + (top - floor) * WINDOW_UP, f64::from(WINDOW)]
            })
            .collect();
        (Vista::City { buildings }, glows)
    }
}
