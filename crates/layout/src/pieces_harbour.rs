//! A harbour's set pieces, laid square to the world along its shore (`areas::harbour_frame` stands their areas): its
//! stone quay, the berth dredged before it and the ship that lies there; the roads off it, dredged out to the sea's own
//! depth, where the rest ride at anchor and the ship at the berth sails out; its timber wharf on piles out over the
//! water, its crane and the sealed cargo stacked on it to go aboard; its bonded stores; and its battery, a stone fort
//! out over the water at the end of a mole from the strand. Every deck is level with the ground where it is walked onto
//! or a step over it, the ground under the quay and the fort is made level with their tops, and each deck is held in
//! the section (`Seating::decks`).

use crate::areas::Area;
use crate::brief::AreaKind;
use crate::modules;
use crate::pieces::{Kit, ahead, lantern_on, model, turn_along};
use city::solids::{Material, Shape, Solid};
use land::pads::{Fall, Pad};

/// How far in from the waterline a harbour's pieces stand, metres (out past it, negative): the quay's middle, its face
/// a few metres inside the claim's seaward edge; the row on the strand where the wharf's deck and the fort's mole leave
/// it; and the fort's middle, out over the water.
pub(crate) const QUAY_IN_M: f64 = 36.0;
pub(crate) const STRAND_IN_M: f64 = 36.0;
pub(crate) const FORT_IN_M: f64 = -22.0;
/// How deep the quay's deck is, from its back to its face, metres.
const QUAY_DEEP_M: f64 = 16.0;
/// How far out past the waterline the wharf reaches and the roads start, metres: the berth's basin runs out to them.
const WHARF_OUT_M: f64 = 24.0;
const ROADS_OUT_M: f64 = 40.0;
/// How far out from the quay's face the ship at the berth lies, metres, and how much of the quay's length the berth's
/// basin takes: as she gets away she turns out to sea on a 20 m turn, her 38 m hull swinging its stern some 10 m back
/// toward the face and its bow some 28 m along to either side of where she lay, clear of the stone.
const BERTH_OUT_M: f64 = 11.0;
const BASIN_LONG: f64 = 0.92;
/// How deep the berth and the roads are dredged, metres under the sea's level: the frigate at the berth draws 2.4 m,
/// and the swell lifts and drops her.
const BERTH_M: f64 = -4.5;
/// How far the roads reach along the shore from the berth's mouth, metres: to its left, looking out to sea, and to its
/// right, round the ships at anchor.
const ROADS_ALONG_M: [f64; 2] = [-110.0, 180.0];
/// The ships at anchor in the roads: how far out past the berth's mouth each lies and how far along the shore from it,
/// metres, and how far she swings off the shore's line, radians. All lie clear of the way the ship at the berth sails
/// out, a turn's 20 m along from her.
const ANCHORED: [[f64; 3]; 3] = [[45.0, -70.0, 0.3], [60.0, 60.0, -0.2], [40.0, 140.0, 0.5]];
/// How far under a deck's top the ground made level under it lies, metres: the deck drawn over it.
const UNDER_M: f64 = 0.03;
/// How far inside a deck's edge the ground under it is made level, metres: past where the land blends into it.
const INSET_M: f64 = land::pads::EDGE_M + 0.2;
/// The wharf's width, how far its deck stands over the strand at its foot, its thickness and how far apart its piles
/// stand, metres.
const WHARF_WIDE_M: f64 = 12.0;
const WHARF_OVER_M: f64 = 0.3;
const PLANKS_M: f64 = 0.4;
const PILES_M: f64 = 4.0;
/// The fort's side and its top over the sea's level, and its mole's width, metres.
const FORT_M: f64 = 32.0;
const FORT_TOP_M: f64 = 2.4;
const MOLE_M: f64 = 8.0;

/// The way out to sea square to the world: the nearest of north, east, south and west to `seaward`, north where the
/// coast gives none. A harbour is laid square, so its decks, pads and basins fit one another exactly.
#[must_use]
pub fn square(seaward: [f64; 2]) -> [f64; 2] {
    if seaward[0].abs() > seaward[1].abs() {
        [seaward[0].signum(), 0.0]
    } else if seaward[1] != 0.0 {
        [0.0, seaward[1].signum()]
    } else {
        [0.0, -1.0]
    }
}

/// Where a way comes to a water-side piece, off its decks on the strand: behind the quay's deck in the middle of its
/// back, and at the root of the fort's mole. None for any other piece, which its way comes to at its middle.
#[must_use]
pub fn way_in(area: &Area, seaward: [f64; 2]) -> Option<[f64; 2]> {
    let seaward = square(seaward);
    match area.kind {
        AreaKind::Quay => Some(at_shore(area.at, seaward, -QUAY_DEEP_M / 2.0 - 2.0, 0.0)),
        AreaKind::Battery => Some(at_shore(area.at, seaward, FORT_IN_M - STRAND_IN_M, 0.0)),
        _ => None,
    }
}

/// A point `out` metres seaward of `from` and `along` metres along the shore (to its right, looking out to sea).
fn at_shore(from: [f64; 2], seaward: [f64; 2], out: f64, along: f64) -> [f64; 2] {
    let across = [-seaward[1], seaward[0]];
    [from[0] + seaward[0] * out + across[0] * along, from[1] + seaward[1] * out + across[1] * along]
}

/// The bearing a ship's bow points along `toward`, radians clockwise from north.
fn bearing_of(toward: [f64; 2]) -> f64 {
    libm::atan2(toward[0], -toward[1])
}

/// The bounds (west, north, east, south) of a rect `long` along the shore and `deep` out to sea round `middle`.
fn rect(middle: [f64; 2], seaward: [f64; 2], long: f64, deep: f64) -> [f64; 4] {
    let [east, south] = if seaward[0] == 0.0 { [long / 2.0, deep / 2.0] } else { [deep / 2.0, long / 2.0] };
    [middle[0] - east, middle[1] - south, middle[0] + east, middle[1] + south]
}

/// Bounds drawn in by `by` metres each side.
const fn inset([west, north, east, south]: [f64; 4], by: f64) -> [f64; 4] {
    [west + by, north + by, east - by, south - by]
}

/// Holds a deck in the section: from `from` to `to`, reaching `half` metres either side.
fn hold(kit: &mut Kit, from: [f64; 2], to: [f64; 2], half: f64) {
    kit.into.decks.push([from[0], from[1], to[0], to[1], half]);
}

/// Sealed cargo stacked `rows` by `columns` from `corner` along the shore and inland, each a Tithe store's crate,
/// standing on `floor`.
fn cargo(kit: &mut Kit, corner: [f64; 2], seaward: [f64; 2], (rows, columns): (u32, u32), floor: f64) {
    const STORES: [&str; 3] = ["tithe-stores-a", "tithe-stores-b", "tithe-stores-c"];
    for row in 0..rows {
        for column in 0..columns {
            let at = at_shore(corner, seaward, -f64::from(row) * 2.6, f64::from(column) * 3.0);
            let name = STORES[((kit.draw() * 3.0) as usize).min(2)];
            modules::stand(kit, name, [at[0], at[1], floor], ("", seaward));
        }
    }
}

/// The long quay: a stone quay its place's middle stands on, its top level with the strand at its back, a dressed
/// edge along its face, bollards along it, sealed cargo waiting by them, the Grey Tithe's banners at its ends and lamps
/// along its back. The berth before it is dredged out of the strand, walled at its ends, open to the roads; the ship
/// lies there, her bow along the shore, and three more lie at anchor in the roads.
pub fn quay(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let seaward = square(seaward);
    let turn = turn_along(seaward);
    let (middle, long, deep) = (area.at, area.radius * 1.9, QUAY_DEEP_M);
    let corners = [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5), (0.0, 0.0)];
    let heights = corners.map(|(along, out)| kit.height(at_shore(middle, seaward, out * deep, along * long)));
    let top = heights.iter().copied().fold(0.0_f64, f64::max);
    let bottom = BERTH_M - 0.5;
    let block =
        Solid::upright(Shape::Block, [middle[0], middle[1], bottom], [long, deep, top - bottom], Material::Stone);
    kit.solid(block.turned(turn));
    kit.into.pads.push(Pad::flat(inset(rect(middle, seaward, long, deep), INSET_M), top - UNDER_M));
    hold(kit, at_shore(middle, seaward, 0.0, -long / 2.0), at_shore(middle, seaward, 0.0, long / 2.0), deep / 2.0);
    let face = at_shore(middle, seaward, deep / 2.0, 0.0);
    let edge = at_shore(face, seaward, -0.3, 0.0);
    kit.solid(Solid::upright(Shape::Block, [edge[0], edge[1], top], [long, 0.6, 0.18], Material::Trim).turned(turn));
    for post in 0..4 {
        let at = at_shore(face, seaward, -1.6, (f64::from(post) - 1.5) * long / 4.2);
        modules::stand(kit, "bollards", [at[0], at[1], top], ("front", seaward));
    }
    cargo(kit, at_shore(middle, seaward, 1.5, -long / 2.0 + 6.0), seaward, (2, 3), top);
    cargo(kit, at_shore(middle, seaward, 1.5, long / 2.0 - 14.0), seaward, (2, 2), top);
    for side in [-1.0, 1.0] {
        let at = at_shore(middle, seaward, -2.0, side * (long / 2.0 - 2.5));
        modules::stand(kit, "tithe-banner", [at[0], at[1], top], ("", seaward));
        // Its lamps clear of the middle of its back, where its way comes on.
        let lamp = at_shore(middle, seaward, -deep / 2.0 + 0.6, side * long / 3.0);
        lantern_on(kit, [lamp[0], lamp[1], top], 4.6);
    }
    // The berth: dredged from the face out to the roads past the waterline, between two walls.
    let (basin_long, basin_out) = (long * BASIN_LONG, QUAY_IN_M - deep / 2.0 + ROADS_OUT_M);
    let basin = at_shore(face, seaward, basin_out / 2.0, 0.0);
    kit.into.pads.push(Pad::flat(rect(basin, seaward, basin_long, basin_out), BERTH_M));
    for side in [-0.5, 0.5] {
        let wall = at_shore(basin, seaward, 0.0, side * (basin_long + 1.2));
        let size = [1.2, basin_out, top - bottom];
        kit.solid(Solid::upright(Shape::Block, [wall[0], wall[1], bottom], size, Material::Stone).turned(turn));
    }
    let mouth = at_shore(face, seaward, basin_out, 0.0);
    roads(kit, mouth, seaward);
    let along = [-seaward[1], seaward[0]];
    let berth = at_shore(face, seaward, BERTH_OUT_M, 0.0);
    kit.into.moorings.push([berth[0], berth[1], bearing_of(along)]);
    for [out, across, swing] in ANCHORED {
        let at = at_shore(mouth, seaward, out, across);
        kit.into.moorings.push([at[0], at[1], bearing_of(along) + swing]);
    }
}

/// The roads off a berth's `mouth`: dredged to the berth's depth from the mouth out to where the seabed lies as deep
/// of itself, so the ship at the berth sails out on into deeper water and those at anchor ride clear of the bottom.
fn roads(kit: &mut Kit, mouth: [f64; 2], seaward: [f64; 2]) {
    let deep = (1..150)
        .map(|step| f64::from(step) * 4.0)
        .find(|&out| kit.height(at_shore(mouth, seaward, out, 0.0)) <= BERTH_M);
    let out = deep.unwrap_or(600.0);
    let [left, right] = ROADS_ALONG_M;
    let middle = at_shore(mouth, seaward, out / 2.0, (left + right) / 2.0);
    kit.into.pads.push(Pad::flat(rect(middle, seaward, right - left, out), BERTH_M));
}

/// The crane wharf: a timber deck on piles from its foot on the strand out over the water, a step over the strand
/// where it leaves it; a crane at its seaward end with a crate hung from its jib over the water, sealed cargo stacked
/// in rows down one side to go aboard, barrels, a cart on the strand beside it and a lamp at its end.
pub fn wharf(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let seaward = square(seaward);
    let turn = turn_along(seaward);
    let root = at_shore(area.at, seaward, 2.0, 0.0);
    let length = STRAND_IN_M - 2.0 + WHARF_OUT_M;
    let middle = at_shore(root, seaward, length / 2.0, 0.0);
    let end = at_shore(root, seaward, length, 0.0);
    let half = WHARF_WIDE_M / 2.0;
    let sides = [-half, half].map(|along| kit.height(at_shore(root, seaward, 0.0, along)));
    let top = sides.iter().copied().fold(kit.height(root), f64::max) + WHARF_OVER_M;
    let planks = Solid::upright(
        Shape::Block,
        [middle[0], middle[1], top - PLANKS_M],
        [WHARF_WIDE_M, length, PLANKS_M],
        Material::Timber,
    );
    kit.solid(planks.turned(turn));
    hold(kit, root, end, half);
    // Its piles in two rows under its sides, from the bed to its planks, wherever the strand falls away under it.
    for row in 0..=((length / PILES_M) as u32) {
        for side in [-half + 0.6, half - 0.6] {
            let at = at_shore(root, seaward, f64::from(row) * PILES_M + 1.0, side);
            let (ground, under) = (kit.height(at), top - PLANKS_M);
            if ground > under - 0.2 {
                continue;
            }
            let bottom = ground.min(0.0) - 1.0;
            let pile = Shape::Column { sides: 6, top: 1.0 };
            kit.solid(Solid::upright(pile, [at[0], at[1], bottom], [0.45, 0.45, under - bottom], Material::Timber));
        }
    }
    // The crane: a post, a jib leaning out over the water, its rope and the crate it holds.
    let foot = at_shore(end, seaward, -2.0, -half + 2.0);
    let post = Shape::Column { sides: 8, top: 0.8 };
    kit.solid(Solid::upright(post, [foot[0], foot[1], top], [1.0, 1.0, 8.5], Material::Timber));
    let arm = Shape::Column { sides: 6, top: 0.6 };
    let jib =
        Solid { lean: 0.9, ..Solid::upright(arm, [foot[0], foot[1], top + 7.5], [0.6, 0.6, 9.0], Material::Timber) };
    kit.solid(jib.turned(turn));
    let hook = at_shore(foot, seaward, 9.0 * libm::sin(0.9), 0.0);
    let hook_top = top + 7.5 + 9.0 * libm::cos(0.9);
    let rope = Shape::Column { sides: 4, top: 1.0 };
    kit.solid(Solid::upright(rope, [hook[0], hook[1], hook_top - 5.0], [0.08, 0.08, 5.0], Material::Iron));
    kit.solid(Solid::upright(Shape::Block, [hook[0], hook[1], hook_top - 6.6], [1.6, 1.6, 1.6], Material::Timber));
    // The cargo down its right side, leaving its left clear to walk out along.
    cargo(kit, at_shore(end, seaward, -6.0, half - 4.5), seaward, (4, 2), top);
    let barrels = at_shore(middle, seaward, 0.0, half - 2.0);
    modules::stand(kit, "barrel-stack", [barrels[0], barrels[1], top], ("front", seaward));
    let cart = kit.pick(&model::CARTS);
    kit.prop(cart, at_shore(area.at, seaward, 1.0, -half - 3.5), crate::pieces::yaw_toward(seaward) + 90.0);
    let lamp = at_shore(end, seaward, -1.0, half - 1.0);
    lantern_on(kit, [lamp[0], lamp[1], top], 4.4);
}

/// The bonded stores: two warehouses either side of the way through, down from the yard to the water, plastered,
/// timber-doored and roofed, sealed cargo stacked along their outer walls, a brazier and the Grey Tithe's banner over
/// it.
pub fn stores(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let toward = square(seaward);
    let across = [-toward[1], toward[0]];
    let turn = turn_along(toward);
    for side in [-1.0, 1.0] {
        let at = [area.at[0] + across[0] * side * 17.0, area.at[1] + across[1] * side * 17.0];
        let base = kit.height(at) - 0.6;
        let (wide, deep, high) = (7.0, 12.0, 5.4);
        kit.solid(
            Solid::upright(Shape::Block, [at[0], at[1], base], [wide, deep, high], Material::Plaster).turned(turn),
        );
        kit.solid(
            Solid::upright(Shape::Gable, [at[0], at[1], base + high], [wide + 0.8, deep + 0.8, 3.2], Material::Roof)
                .turned(turn),
        );
        // Its doors toward the way between them.
        let door = [at[0] - across[0] * side * (wide / 2.0 + 0.05), at[1] - across[1] * side * (wide / 2.0 + 0.05)];
        let doors = Solid::upright(Shape::Block, [door[0], door[1], base + 0.6], [0.25, 3.4, 3.4], Material::Timber);
        kit.solid(doors.turned(turn));
        // Its cargo against its outer wall, clear of the way between the two.
        let stacked = [at[0] + across[0] * side * (wide / 2.0 + 1.8), at[1] + across[1] * side * (wide / 2.0 + 1.8)];
        cargo(kit, ahead(stacked, toward, 5.0, 0.0), toward, (4, 1), kit.height(stacked));
    }
    let banner = ahead(area.at, toward, -8.0, 0.0);
    modules::stand(kit, "tithe-banner", [banner[0], banner[1], kit.height(banner)], ("", toward));
    crate::pieces::fire(kit, ahead(area.at, toward, 6.0, 0.0), 1.2);
}

/// The battery: a stone fort out over the water, its place's middle on its platform, reached along a mole from the
/// strand that rises gently to its top through a gate in its landward parapet; its parapet round its other sides
/// broken by embrasures over the sea, a gun on its carriage in each, powder by them, braziers at its gate and the Grey
/// Tithe's banner over it.
pub fn battery(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let seaward = square(seaward);
    let turn = turn_along(seaward);
    let (middle, side) = (area.at, FORT_M);
    let corners = [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5), (0.0, 0.0)];
    let heights = corners.map(|(along, out)| kit.height(at_shore(middle, seaward, out * side, along * side)));
    let bottom = heights.iter().copied().fold(0.0_f64, f64::min) - 2.0;
    let block = Solid::upright(
        Shape::Block,
        [middle[0], middle[1], bottom],
        [side, side, FORT_TOP_M - bottom],
        Material::Stone,
    );
    kit.solid(block.turned(turn));
    let floor = FORT_TOP_M - UNDER_M;
    kit.into.pads.push(Pad::flat(inset(rect(middle, seaward, side, side), INSET_M), floor));
    // The mole: the strand carried out to the fort's gate, rising from the strand at its root to the fort's top.
    let (root, gate) =
        (at_shore(middle, seaward, FORT_IN_M - STRAND_IN_M, 0.0), at_shore(middle, seaward, -side / 2.0, 0.0));
    let length = (FORT_IN_M - STRAND_IN_M).abs() - side / 2.0;
    let (low, high) = (kit.height(root), floor);
    // A pad falls east or south from its first level: the gate's where the sea lies north or west.
    let (first, last) = if seaward[0] + seaward[1] > 0.0 { (low, high) } else { (high, low) };
    let fall = if seaward[1] == 0.0 { Fall::East(last) } else { Fall::South(last) };
    let mole = rect(at_shore(root, seaward, length / 2.0, 0.0), seaward, MOLE_M, length);
    kit.into.pads.push(Pad { bounds: mole, level: first, fall: Some(fall) });
    hold(kit, root, gate, MOLE_M / 2.0);
    hold(kit, at_shore(middle, seaward, 0.0, -side / 4.0), at_shore(middle, seaward, 0.0, side / 4.0), side * 0.56);
    // Its parapet: the seaward face in four lengths with three embrasures between, its two sides whole, and its
    // landward face either side of its gate.
    let wall = |kit: &mut Kit, at: [f64; 2], size: [f64; 2]| {
        let length = Solid::upright(Shape::Block, [at[0], at[1], FORT_TOP_M], [size[0], size[1], 1.3], Material::Stone);
        kit.solid(length.turned(turn));
    };
    let (piece, spacing) = (6.0, (side - 6.0) / 3.0);
    for length in 0..4 {
        let at = at_shore(middle, seaward, side / 2.0 - 0.6, -side / 2.0 + piece / 2.0 + f64::from(length) * spacing);
        wall(kit, at, [piece, 1.2]);
    }
    for end in [-1.0, 1.0] {
        wall(kit, at_shore(middle, seaward, 0.0, end * (side / 2.0 - 0.6)), [1.2, side]);
        let open = MOLE_M - 2.0;
        let reach = (side - open) / 2.0;
        wall(kit, at_shore(middle, seaward, -side / 2.0 + 0.6, end * (open + reach) / 2.0), [reach, 1.2]);
    }
    for gun in 0..3 {
        let along = -side / 2.0 + piece + spacing / 2.0 - piece / 2.0 + f64::from(gun) * spacing;
        let at = at_shore(middle, seaward, side / 2.0 - 2.6, along);
        let carriage = Solid::upright(Shape::Block, [at[0], at[1], FORT_TOP_M], [1.5, 2.4, 0.8], Material::Timber);
        kit.solid(carriage.turned(turn));
        let bore = Shape::Column { sides: 10, top: 0.75 };
        let barrel = Solid {
            lean: 1.45,
            ..Solid::upright(bore, [at[0], at[1], FORT_TOP_M + 0.9], [0.62, 0.62, 3.2], Material::Iron)
        };
        kit.solid(barrel.turned(turn));
    }
    let powder = at_shore(middle, seaward, -3.0, side / 2.0 - 4.0);
    modules::stand(kit, "barrel-stack", [powder[0], powder[1], FORT_TOP_M], ("front", seaward));
    let banner = at_shore(middle, seaward, -side / 2.0 + 3.0, -side / 2.0 + 4.0);
    modules::stand(kit, "tithe-banner", [banner[0], banner[1], FORT_TOP_M], ("", seaward));
    for end in [-1.0, 1.0] {
        let at = at_shore(gate, seaward, 1.6, end * (MOLE_M / 2.0 + 0.6));
        let stand = Shape::Column { sides: 6, top: 0.7 };
        kit.solid(Solid::upright(stand, [at[0], at[1], FORT_TOP_M], [0.5, 0.5, 1.1], Material::Iron));
        let flame = Shape::Pyramid { top: 0.3 };
        kit.solid(Solid::upright(flame, [at[0], at[1], FORT_TOP_M + 1.1], [0.6, 0.6, 0.35], Material::Glow));
    }
}
