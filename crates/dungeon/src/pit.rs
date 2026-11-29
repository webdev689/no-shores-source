//! A story mission's pit: the hollow the Grey Tithe digs in the end room of a linear way (`Dungeon::forge_linear`).
//! It stands on whole cells of that room nearest its middle, as big as fits (two cells by two at most): off the room's
//! rim where it can, its portal and its torches, with the room's other cells still one walk. Its footprint is one
//! solid from edge to edge, so no body walks over it, no foe's path runs through it, and nothing is furnished or
//! stands on it; the page raises its canvas over the same cells.

use crate::landmarks::Spot;
use crate::{CELL_M, Cell, Dungeon, PILLAR_HALF_M, SIDES};

/// How high the pit's solid stands over its floor (m): its kerb of spoil and timber, too high to step onto.
pub const PIT_KERB_M: f64 = 0.5;

/// The footprints a pit is tried at, in cells across and down, the biggest first.
const SIZES: [(usize, usize); 4] = [(2, 2), (2, 1), (1, 2), (1, 1)];

/// The names a mission's rooms never wear, each with the one it wears instead: the mines' store and the landmark's
/// cart both name the ore.
const PLAIN_NAMES: [(&str, &str); 2] = [("Ore Store", "Tithe's Store"), ("Ore Cart", "Spoil Cart")];

/// A pit as it lies: its room, the cells it covers (row by row), its span (west, north, east and south, m) and the
/// floor it is dug into (m).
#[derive(Clone, Debug, PartialEq)]
pub struct Pit {
    pub room: usize,
    pub cells: Vec<usize>,
    pub span: [f64; 4],
    pub floor: f64,
}

impl Pit {
    /// Its solid: its span, up to its kerb.
    #[must_use]
    pub const fn solid(&self) -> [f64; 5] {
        let [west, north, east, south] = self.span;
        [west, north, east, south, self.floor + PIT_KERB_M]
    }
}

impl Dungeon {
    /// Digs the pit in the end room, on the biggest footprint that stands there nearest the room's middle, and takes
    /// away the pillars inside it; none where no footprint stands. A footprint stands on the room's own cells off its
    /// rim (in a room with none, on its rim but in no doorway), on no torch's cell, the way in's or the portal's, with
    /// the room's other cells one walk and enough.
    pub(crate) fn dig_pit(&mut self) {
        let room = self.end;
        let found = &self.rooms[room];
        let (storey, plane) = (found.storey, self.plane());
        let middle = [found.x as f64 + found.width as f64 / 2.0, found.y as f64 + found.depth as f64 / 2.0];
        let torches: Vec<usize> = self.torches.iter().map(|torch| self.cell_at(torch.at)).collect();
        let doorway = |cell: usize| {
            SIDES.into_iter().any(|side| self.beside(cell, side).is_some_and(|next| self.cells[next] == Cell::Corridor))
        };
        // Off the rim, or where the room has no cell off it, on the rim but never in a doorway.
        let stands = |cells: &[usize], inner: bool| {
            let own = |cell: usize| self.room_at(cell) == Some(room);
            cells.iter().all(|&cell| {
                own(cell)
                    && (if inner {
                        SIDES.into_iter().all(|side| self.beside(cell, side).is_some_and(own))
                    } else {
                        !doorway(cell)
                    })
                    && !torches.contains(&cell)
                    && cell != self.portal.cell
                    && cell != self.way_in.cell
            }) && self.walk_round(room, cells)
        };
        let off = |spot: &Spot| {
            let [x, y] = [spot.column as f64 + spot.across as f64 / 2.0, spot.row as f64 + spot.down as f64 / 2.0];
            (x - middle[0]) * (x - middle[0]) + (y - middle[1]) * (y - middle[1])
        };
        let tries = [true, false].into_iter().flat_map(|inner| SIZES.iter().map(move |&size| (inner, size)));
        let spot = tries.into_iter().find_map(|(inner, (across, down))| {
            let mut fits: Vec<Spot> = found
                .cells
                .iter()
                .map(|&cell| {
                    let at = cell - storey * plane;
                    Spot::free(at % self.columns, at / self.columns, across, down, storey)
                })
                .filter(|spot| stands(&self.covered(spot), inner))
                .collect();
            fits.sort_by(|first, second| off(first).total_cmp(&off(second)));
            fits.into_iter().next()
        });
        let Some(spot) = spot else { return };
        let (west, north) = (spot.column as f64 * CELL_M, spot.row as f64 * CELL_M);
        let span = [west, north, west + spot.across as f64 * CELL_M, north + spot.down as f64 * CELL_M];
        let floor = crate::storey_floor(storey);
        let pit = Pit { room, cells: self.covered(&spot), span, floor };
        let storeys = self.storeys;
        self.pillars.retain(|&[x, y, top]| {
            crate::storey_under(storeys, top) != storey
                || x + PILLAR_HALF_M <= span[0]
                || x - PILLAR_HALF_M >= span[2]
                || y + PILLAR_HALF_M <= span[1]
                || y - PILLAR_HALF_M >= span[3]
        });
        self.pit = Some(pit);
    }

    /// Names a mission's rooms so none says what the Tithe digs for: its end the Tithe's dig, and a name that tells
    /// of ore named for what stands there (`PLAIN_NAMES`).
    pub(crate) fn name_the_dig(&mut self) {
        for found in &mut self.rooms {
            if let Some(&(told, plain)) = PLAIN_NAMES.iter().find(|(told, _)| found.name.ends_with(told)) {
                found.name = format!("{}{plain}", &found.name[..found.name.len() - told.len()]);
            }
        }
        self.rooms[self.end].name = "the Tithe's Dig".to_owned();
    }
}
