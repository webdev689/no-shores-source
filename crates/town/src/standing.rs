//! A town's buildings stood on their lots (World 2.0's stage F, settlementGen.js 427-490): a plan from the look's
//! library that fits the lot, its door (the plan's -z face) turned to what the lot fronts, the building drawn forward
//! until its door stands within `DOOR_STREET_M` of that edge (never past the lot's front), on its footing; and the
//! ground the town has taken so far, which nothing else stands on.

use serde::Serialize;

use crate::districts::District;
use crate::footings::{Footing, Stand, flight, seat, stairs, under};
use crate::index::{Buckets, bounds};
use crate::kinds::Kind;
use crate::plan_library::plans_library;
use crate::plans::CELL_M;
use crate::plots::{corners, dry_under, gap, overlap};
use crate::props::{Prop, foot_of};
use crate::site::{Land, Settlement, Site};
use crate::ways::Ways;
use crate::yards::Square;
use crate::{Draws, hundredth};

/// The farthest a door stands from the edge of what it fronts, metres (World 2.0's `DOOR_STREET_M`).
pub const DOOR_STREET_M: f64 = 4.5;

/// What a building's door fronts: a way (its number), a square (its number), or a coven's clearing.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum Front {
    Way(usize),
    Square(usize),
    Clearing,
}

/// Where a building stands in its town, a key that names it while the town grows the same: its district, its way, its
/// sample along that way and its side of it (1 left, -1 right); a lot round a square or a clearing has side 0 and
/// its number round it as its sample.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
pub struct Anchor {
    pub district: District,
    pub way: usize,
    pub sample: usize,
    pub side: i8,
}

/// A building: its anchor, its plan's model id, its kind's key, where its origin stands (x, y and its floor's
/// height), its yaw (degrees clockwise from north, turning the plan's +z toward east), its box's corners, its door's
/// sill (its middle), what it fronts, its district and its footing.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Building {
    pub anchor: Anchor,
    pub plan: u32,
    pub kind: String,
    pub at: [f64; 3],
    pub yaw: f64,
    pub corners: [[f64; 2]; 4],
    pub door: [f64; 3],
    pub front: Front,
    pub district: District,
    pub footing: Footing,
}

/// Ground a building may stand on: the middle of its front, the unit heading from it toward what it fronts, its
/// width and depth, how far its front stands from that edge, what it fronts, its anchor, and whether it stands in a
/// row (its ground then only its walls' width, so its neighbours' walls stand against its own).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Lot {
    pub front: [f64; 2],
    pub facing: [f64; 2],
    pub width: f64,
    pub depth: f64,
    pub gap: f64,
    pub fronts: Front,
    pub anchor: Anchor,
    pub abut: bool,
}

impl Lot {
    /// Its corners, as a plot's.
    #[must_use]
    pub fn ring(&self) -> [[f64; 2]; 4] {
        let centre = along(self.front, self.facing, -self.depth / 2.0);
        corners(centre, self.facing, self.width / 2.0, self.depth / 2.0)
    }
}

/// The length of a vector, by its two parts (`f64::hypot` is not the same on every machine).
#[must_use]
pub fn hypot(across: f64, down: f64) -> f64 {
    (across * across + down * down).sqrt()
}

/// A point `by` metres along a heading from another.
#[must_use]
pub fn along(at: [f64; 2], heading: [f64; 2], by: f64) -> [f64; 2] {
    [at[0] + heading[0] * by, at[1] + heading[1] * by]
}

/// The yaw that turns a model's -z face toward `facing`, degrees clockwise from north, to the hundredth in [0, 360).
#[must_use]
pub fn yaw_of(facing: [f64; 2]) -> f64 {
    let yaw = hundredth(libm::atan2(-facing[0], facing[1]).to_degrees().rem_euclid(360.0));
    if yaw >= 360.0 { 0.0 } else { yaw }
}

/// Where a model's point (its x and z) stands, its origin at `origin` turned by `yaw` degrees.
#[must_use]
pub fn placed(origin: [f64; 2], yaw: f64, local: [f64; 2]) -> [f64; 2] {
    let (sine, cosine) = land::exact::sin_cos(yaw.to_radians());
    [origin[0] + local[0] * cosine + local[1] * sine, origin[1] + local[0] * sine - local[1] * cosine]
}

/// The plan of a kind in a look that fits a width and a depth: the largest size that fits, a variant drawn; its model
/// id, its box's width and depth, and how far its door stands behind its box's front.
pub(crate) fn plan_for(
    look: crate::looks::Look,
    kind: Kind,
    width: f64,
    depth: f64,
    draws: &mut Draws,
) -> Option<(u32, [f64; 2], f64)> {
    let library = plans_library();
    let size_of = |id: u32| {
        let plan = &library.plans[&id];
        [plan.max[0] - plan.min[0], plan.max[2] - plan.min[2]]
    };
    let fits: Vec<_> = library
        .entries
        .iter()
        .filter(|entry| entry.look == look && entry.kind.plans_key() == kind.plans_key())
        .filter(|entry| {
            let [wide, deep] = size_of(entry.id);
            wide <= width && deep <= depth
        })
        .collect();
    let most = fits.iter().map(|entry| entry.size).max()?;
    let sized: Vec<_> = fits.into_iter().filter(|entry| entry.size == most).collect();
    let id = sized[(draws.draw() * sized.len() as f64) as usize % sized.len()].id;
    let plan = &library.plans[&id];
    Some((id, size_of(id), plan.doors[0].sill[2] - plan.min[2]))
}

/// How far a plan's walls stand in from either side of its box, metres: its wings' least (a ledge's left out). The
/// library's plans stand as far in on both sides.
#[must_use]
pub fn side_inset(plan: u32) -> f64 {
    let plan = &plans_library().plans[&plan];
    let cells = plan.plan.iter().filter(|wing| !wing.platform).flat_map(|wing| &wing.rects).map(|rect| rect[0]).min();
    f64::from(cells.unwrap_or(0)) * CELL_M
}

/// Whether a plan stands two storeys or more: its highest wing's eaves over two storeys.
pub(crate) fn storeyed(plan: u32) -> bool {
    let plan = &plans_library().plans[&plan];
    plan.plan.iter().any(|wing| !wing.platform && wing.eaves >= 2.0 * crate::plans::STOREY_M)
}

/// What a town has stood so far, and the ground it has taken.
pub(crate) struct Works<'a, L: Land> {
    pub site: &'a Site,
    pub land: &'a L,
    pub ways: &'a Ways,
    pub buildings: Vec<Building>,
    pub stands: Vec<Stand>,
    pub props: Vec<Prop>,
    pub squares: Vec<Square>,
    /// The plots left unbuilt, each its four corners.
    pub gardens: Vec<[[f64; 2]; 4]>,
    pub terraces: Vec<Vec<usize>>,
    taken: Vec<[[f64; 2]; 4]>,
    buckets: Buckets,
    /// The widest way's half width, metres.
    widest: f64,
}

impl<'a, L: Land> Works<'a, L> {
    pub fn new(site: &'a Site, land: &'a L, ways: &'a Ways) -> Self {
        Self {
            site,
            land,
            ways,
            buildings: Vec::new(),
            stands: Vec::new(),
            props: Vec::new(),
            squares: Vec::new(),
            gardens: Vec::new(),
            terraces: Vec::new(),
            taken: Vec::new(),
            buckets: Buckets::default(),
            widest: ways.list.iter().map(|way| way.width).fold(0.0, f64::max) / 2.0,
        }
    }

    /// Whether ground is free: within the reach, off what the town keeps off (and its heart, for a town's or a
    /// hamlet's buildings, where `heart` holds), dry, `off` metres past every way's edge, and on nothing taken.
    pub fn free(&self, ring: &[[f64; 2]; 4], off: f64, heart: bool) -> bool {
        self.clear(ring, ring, off, heart)
    }

    /// Whether ground is free as `free` asks, but only `claimed` within it kept off what is taken: a row's building
    /// keeps its box off the ways, water and kept ground, and only its walls off its neighbours'.
    fn clear(&self, ring: &[[f64; 2]; 4], claimed: &[[f64; 2]; 4], off: f64, heart: bool) -> bool {
        let site = self.site;
        let gathered = matches!(site.kind, Settlement::Town | Settlement::Hamlet);
        let kept: Vec<[[f64; 2]; 4]> = site
            .keep_off
            .iter()
            .chain((heart && gathered).then_some(&site.heart))
            .map(crate::site::Area::corners)
            .collect();
        if !ring.iter().all(|&corner| site.inside(corner, 0.0)) || kept.iter().any(|area| overlap(area, ring)) {
            return false;
        }
        if self.taken(claimed) {
            return false;
        }
        let (low, high) = bounds(ring);
        let widest = self.widest + off;
        let (near_low, near_high) = ([low[0] - widest, low[1] - widest], [high[0] + widest, high[1] + widest]);
        if self
            .ways
            .segments_near(near_low, near_high)
            .any(|(way, from, to)| gap(ring, from, to) < self.ways.list[way].width / 2.0 + off)
        {
            return false;
        }
        dry_under(self.land, ring)
    }

    /// Whether ground already taken lies under a ring.
    pub fn taken(&self, ring: &[[f64; 2]; 4]) -> bool {
        let (low, high) = bounds(ring);
        self.buckets.near(low, high).into_iter().any(|other| overlap(&self.taken[other], ring))
    }

    /// Takes ground, so nothing after stands on it.
    pub fn take(&mut self, ring: [[f64; 2]; 4]) {
        let (low, high) = bounds(&ring);
        self.buckets.insert(low, high, self.taken.len());
        self.taken.push(ring);
    }

    /// A building of `kind` stood on a lot, its plan drawn from the town's look; its number, or None where no plan
    /// fits, its door would stand too far from its front, its ground is not free or spans past a podium's.
    pub fn stand(&mut self, lot: &Lot, kind: Kind, draws: &mut Draws) -> Option<usize> {
        let length = hypot(lot.facing[0], lot.facing[1]);
        let lot = &Lot { facing: [lot.facing[0] / length, lot.facing[1] / length], ..*lot };
        let (plan, [wide, deep], recess) = plan_for(self.site.look, kind, lot.width, lot.depth, draws)?;
        // a hair inside the farthest, so its numbers to the hundredth keep within it
        let farthest = DOOR_STREET_M - 0.05;
        if lot.gap + recess > farthest {
            return None;
        }
        // centred in its lot, drawn forward as far as its door needs (World 2.0's pull)
        let slack = (lot.depth - deep) / 2.0;
        let back = slack.min((farthest - lot.gap - recess).max(0.0));
        let middle = along(lot.front, lot.facing, -(back + deep / 2.0));
        // a hair inside its walls, so two that meet do not overlap
        let half = if lot.abut { wide / 2.0 - side_inset(plan) - 0.01 } else { wide / 2.0 };
        let ring = corners(middle, lot.facing, half, deep / 2.0);
        let whole = corners(middle, lot.facing, wide / 2.0, deep / 2.0);
        if !self.clear(&whole, &ring, 0.2, true) {
            return None;
        }
        let walls = corners(middle, lot.facing, wide / 2.0 - CELL_M, deep / 2.0 - CELL_M);
        let (footing, floor) = seat(self.land, &walls)?;
        let yaw = yaw_of(lot.facing);
        let door = along(middle, lot.facing, deep / 2.0 - recess);
        // a sill too high or low over its ground for stairs before the edge it fronts: a garden
        let flight = flight(self.land, door, lot.facing, floor, back + recess + lot.gap)?;
        self.stands.push(under(footing, floor, middle, [wide - 2.0 * CELL_M, deep - 2.0 * CELL_M], yaw));
        self.stands.extend(stairs(door, lot.facing, floor, flight, yaw));
        self.take(ring);
        self.buildings.push(Building {
            anchor: lot.anchor,
            plan,
            kind: kind.key(),
            at: [hundredth(middle[0]), hundredth(middle[1]), floor],
            yaw,
            corners: whole.map(|corner| corner.map(hundredth)),
            door: [hundredth(door[0]), hundredth(door[1]), floor],
            front: lot.fronts,
            district: lot.anchor.district,
            footing,
        });
        Some(self.buildings.len() - 1)
    }

    /// A prop stood with its ground's middle at `middle`, turned `yaw`: where `check` holds, only on free ground off
    /// every way; its ground taken. Whether it stood.
    pub fn prop(&mut self, model: u32, middle: [f64; 2], yaw: f64, check: bool) -> bool {
        let foot = foot_of(model);
        let yaw = hundredth(yaw.rem_euclid(360.0));
        let centre = [(foot.x[0] + foot.x[1]) / 2.0, (foot.z[0] + foot.z[1]) / 2.0];
        let origin = {
            let shifted = placed([0.0, 0.0], yaw, centre);
            [middle[0] - shifted[0], middle[1] - shifted[1]]
        };
        let ring = [[foot.x[0], foot.z[0]], [foot.x[1], foot.z[0]], [foot.x[1], foot.z[1]], [foot.x[0], foot.z[1]]]
            .map(|corner| placed(origin, yaw, corner));
        if check && !self.free(&ring, 0.3, false) {
            return false;
        }
        let ground = self.land.height(middle[0], middle[1]);
        self.props.push(Prop {
            model,
            at: [hundredth(origin[0]), hundredth(origin[1]), hundredth(ground - foot.low)],
            yaw: if yaw >= 360.0 { 0.0 } else { yaw },
        });
        if check {
            self.take(ring);
        }
        true
    }
}
