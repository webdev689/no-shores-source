//! A harbour's set pieces (`areas::harbour_frame` lays their areas): its stone quay along the water, the ship that lies
//! at it and those at anchor off it; its timber wharf and crane, the sealed cargo stacked on it to go aboard; its
//! bonded stores; and its battery, a stone bastion on the shore with its guns over the water. Each stands on the ground
//! round its area's middle, its decks a step over the strand as a landing's boardwalk is.

use crate::areas::Area;
use crate::modules;
use crate::pieces::{Kit, ahead, lantern, model, turn_along};
use city::solids::{Material, Shape, Solid};

/// How far over the strand a quay's or a wharf's deck stands, metres: a landing's boardwalk's.
const DECK_M: f64 = 1.1;
/// How deep a quay's berth is dredged, metres under the sea's level, and how far out from its face it reaches.
const BERTH_M: f64 = -4.5;
const BASIN_OUT_M: f64 = 26.0;
/// How far a berth's channel runs on out to sea, metres.
const CHANNEL_M: f64 = 180.0;
/// How high one of a battery's steps rises, metres.
const STEP_M: f64 = 0.55;

/// The way out to sea, north where the coast gives none.
fn out_to_sea(seaward: [f64; 2]) -> [f64; 2] {
    if seaward == [0.0, 0.0] { [0.0, -1.0] } else { seaward }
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

/// A deck: a block `long` along the shore and `deep` out to sea, its middle at `middle`, its top `over` metres over the
/// strand's highest under it and its foot sunk into the ground, of `material`; its top's height.
fn deck(kit: &mut Kit, middle: [f64; 2], seaward: [f64; 2], [long, deep, over]: [f64; 3], material: Material) -> f64 {
    let corners = [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5), (0.0, 0.0)];
    let heights = corners.map(|(east, out)| kit.height(at_shore(middle, seaward, out * deep, east * long)));
    let top = heights.iter().copied().fold(0.0_f64, f64::max) + over;
    let bottom = heights.iter().copied().fold(f64::INFINITY, f64::min).min(0.0) - 1.5;
    let block = Solid::upright(Shape::Block, [middle[0], middle[1], bottom], [long, deep, top - bottom], material);
    kit.solid(block.turned(turn_along(seaward)));
    top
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

/// The long quay: a stone quay along the water with a dressed edge, steps up from the strand behind it, bollards along
/// its face, sealed cargo waiting by them, the Grey Tithe's banners at its ends and lamps along it. The ship lies at
/// its face, her bow along the shore; three more lie at anchor off it.
pub fn quay(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let seaward = out_to_sea(seaward);
    // Its middle on the strand a few metres behind its steps, where the ways in end, its deck out past them.
    let middle = at_shore(area.at, seaward, 12.0, 0.0);
    let (long, deep) = (area.radius * 1.9, 14.0);
    let top = deck(kit, middle, seaward, [long, deep, DECK_M], Material::Stone);
    let turn = turn_along(seaward);
    let face = at_shore(middle, seaward, deep / 2.0 - 0.3, 0.0);
    kit.solid(Solid::upright(Shape::Block, [face[0], face[1], top], [long, 0.6, 0.18], Material::Trim).turned(turn));
    // Two steps up from the strand behind it, across its middle third.
    for step in 1..=2 {
        let at = at_shore(middle, seaward, -deep / 2.0 - f64::from(step) * 0.9 + 0.45, 0.0);
        let rise = top - f64::from(step) * DECK_M / 3.0;
        let below = kit.height(at).min(0.0) - 1.0;
        let block =
            Solid::upright(Shape::Block, [at[0], at[1], below], [long / 3.0, 0.9, rise - below], Material::Stone);
        kit.solid(block.turned(turn));
    }
    for post in 0..4 {
        let along = (f64::from(post) - 1.5) * long / 4.2;
        let at = at_shore(face, seaward, -1.6, along);
        modules::stand(kit, "bollards", [at[0], at[1], top], ("front", seaward));
    }
    cargo(kit, at_shore(middle, seaward, 1.5, -long / 2.0 + 6.0), seaward, (2, 3), top);
    cargo(kit, at_shore(middle, seaward, 1.5, long / 2.0 - 14.0), seaward, (2, 2), top);
    for side in [-1.0, 1.0] {
        let at = at_shore(middle, seaward, -2.0, side * (long / 2.0 - 2.5));
        modules::stand(kit, "tithe-banner", [at[0], at[1], top], ("", seaward));
    }
    for lamp in 0..3 {
        lantern(kit, at_shore(middle, seaward, -deep / 2.0 + 0.6, (f64::from(lamp) - 1.0) * long / 3.0), 4.6);
    }
    let along = [-seaward[1], seaward[0]];
    // A berth dredged out of the strand before its face, open to the sea, walled at its ends: deep enough for the ship.
    let (basin_long, basin_out) = (long * 0.8, BASIN_OUT_M);
    let corners = [(0.0, -0.5), (0.0, 0.5), (1.0, 0.5), (1.0, -0.5)]
        .map(|(out, across)| at_shore(face, seaward, out * basin_out, across * basin_long));
    let reach = |pick: fn(f64, f64) -> f64, axis: usize| corners.iter().map(|at| at[axis]).reduce(pick).unwrap_or(0.0);
    let bounds = [reach(f64::min, 0), reach(f64::min, 1), reach(f64::max, 0), reach(f64::max, 1)];
    kit.into.pads.push(land::pads::Pad::flat(bounds, BERTH_M));
    for side in [-0.5, 0.5] {
        let wall = at_shore(face, seaward, basin_out / 2.0, side * (basin_long + 1.2));
        let size = [1.2, basin_out, top - BERTH_M];
        kit.solid(Solid::upright(Shape::Block, [wall[0], wall[1], BERTH_M], size, Material::Stone).turned(turn));
    }
    channel(kit, at_shore(face, seaward, basin_out, 0.0), seaward, basin_long * 0.8);
    // Her side a body's reach off the face: a gangway's length, which a beaten man can leap.
    let berth = at_shore(face, seaward, 7.5, 0.0);
    kit.into.moorings.push([berth[0], berth[1], bearing_of(along)]);
    let anchored = [(280.0, -150.0, 0.3), (360.0, 60.0, -0.2), (310.0, 230.0, 0.5)];
    for (out, across, swing) in anchored {
        let at = at_shore(middle, seaward, out, across);
        kit.into.moorings.push([at[0], at[1], bearing_of(along) + swing]);
    }
}

/// A channel `wide` dredged on from a berth's `mouth` out to sea for CHANNEL_M, its floor rising from the berth's
/// depth to the seabed's own at its far end, so a ship that lies in the berth sails out to deep water.
fn channel(kit: &mut Kit, mouth: [f64; 2], seaward: [f64; 2], wide: f64) {
    let far = at_shore(mouth, seaward, CHANNEL_M, 0.0);
    let far_level = kit.height(far).min(BERTH_M);
    let corners = [(0.0, -0.5), (0.0, 0.5), (1.0, 0.5), (1.0, -0.5)]
        .map(|(out, across)| at_shore(mouth, seaward, out * CHANNEL_M, across * wide));
    let reach = |pick: fn(f64, f64) -> f64, axis: usize| corners.iter().map(|at| at[axis]).reduce(pick).unwrap_or(0.0);
    let bounds = [reach(f64::min, 0), reach(f64::min, 1), reach(f64::max, 0), reach(f64::max, 1)];
    // A pad falls east or south from its first level: the berth's end first where the sea lies that way.
    let southward = seaward[1].abs() >= seaward[0].abs();
    let outward = if southward { seaward[1] } else { seaward[0] } > 0.0;
    let (first, last) = if outward { (BERTH_M, far_level) } else { (far_level, BERTH_M) };
    let fall = if southward { land::pads::Fall::South(last) } else { land::pads::Fall::East(last) };
    kit.into.pads.push(land::pads::Pad { bounds, level: first, fall: Some(fall) });
}

/// The crane wharf: a timber wharf on piles, a crane at its seaward corner with a crate hung from its jib, sealed
/// cargo stacked in rows to go aboard, carts and barrels, and a lamp at its end.
pub fn wharf(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let seaward = out_to_sea(seaward);
    let middle = at_shore(area.at, seaward, 4.0, 0.0);
    let (long, deep) = (area.radius * 1.3, 16.0);
    let top = deck(kit, middle, seaward, [long, deep, DECK_M], Material::Timber);
    for pile in 0..((long / 4.0) as u32) {
        let at = at_shore(middle, seaward, deep / 2.0, -long / 2.0 + 2.0 + f64::from(pile) * 4.0);
        let bottom = kit.height(at).min(0.0) - 1.0;
        let size = [0.45, 0.45, top + 0.6 - bottom];
        kit.solid(Solid::upright(Shape::Column { sides: 6, top: 1.0 }, [at[0], at[1], bottom], size, Material::Timber));
    }
    // The crane: a post, a jib leaning out over the water, its rope and the crate it holds.
    let foot = at_shore(middle, seaward, deep / 2.0 - 2.0, long / 2.0 - 3.0);
    let post = Solid::upright(
        Shape::Column { sides: 8, top: 0.8 },
        [foot[0], foot[1], top],
        [1.0, 1.0, 8.5],
        Material::Timber,
    );
    kit.solid(post);
    let jib = Solid {
        lean: 0.9,
        ..Solid::upright(
            Shape::Column { sides: 6, top: 0.6 },
            [foot[0], foot[1], top + 7.5],
            [0.6, 0.6, 9.0],
            Material::Timber,
        )
    };
    kit.solid(jib.turned(turn_along(seaward)));
    let hook = at_shore(foot, seaward, 9.0 * libm::sin(0.9), 0.0);
    let hook_top = top + 7.5 + 9.0 * libm::cos(0.9);
    kit.solid(Solid::upright(
        Shape::Column { sides: 4, top: 1.0 },
        [hook[0], hook[1], hook_top - 5.0],
        [0.08, 0.08, 5.0],
        Material::Iron,
    ));
    kit.solid(Solid::upright(Shape::Block, [hook[0], hook[1], hook_top - 6.6], [1.6, 1.6, 1.6], Material::Timber));
    cargo(kit, at_shore(middle, seaward, 2.0, -long / 2.0 + 3.0), seaward, (3, 4), top);
    modules::stand(
        kit,
        "crates-barrels",
        {
            let at = at_shore(middle, seaward, -4.0, long / 2.0 - 8.0);
            [at[0], at[1], top]
        },
        ("front", seaward),
    );
    modules::stand(
        kit,
        "barrel-stack",
        {
            let at = at_shore(middle, seaward, -5.0, 4.0);
            [at[0], at[1], top]
        },
        ("front", seaward),
    );
    let cart = kit.pick(&model::CARTS);
    kit.prop(cart, at_shore(middle, seaward, -deep / 2.0 - 5.0, -3.0), crate::pieces::yaw_toward(seaward) + 90.0);
    lantern(kit, at_shore(middle, seaward, deep / 2.0 - 1.0, -long / 2.0 + 1.5), 4.4);
}

/// The bonded stores: two warehouses either side of the way through, down from the yard to the water, plastered,
/// timber-doored and roofed, sealed cargo stacked along their outer walls, a brazier and the Grey Tithe's banner over
/// it.
pub fn stores(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let toward = out_to_sea(seaward);
    let across = [-toward[1], toward[0]];
    let turn = turn_along(toward);
    for side in [-1.0, 1.0] {
        let at = [area.at[0] + across[0] * side * 17.0, area.at[1] + across[1] * side * 17.0];
        let base = kit.height(at) - 0.6;
        let (wide, deep, high) = (9.0, 15.0, 5.4);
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

/// The battery: a stone bastion on the shore, its platform reached by steps from behind, a parapet round its seaward
/// sides broken by embrasures, a gun on its carriage in each, powder by them and the Grey Tithe's banner over it.
pub fn battery(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let seaward = out_to_sea(seaward);
    let turn = turn_along(seaward);
    let middle = at_shore(area.at, seaward, 4.0, 0.0);
    let (long, deep) = (26.0, 18.0);
    let top = deck(kit, middle, seaward, [long, deep, DECK_M + 1.6], Material::Stone);
    // Its parapet: the seaward face in four lengths with three embrasures between, and its two ends whole.
    for length in 0..4 {
        let at = at_shore(middle, seaward, deep / 2.0 - 0.6, -long / 2.0 + 2.0 + f64::from(length) * 7.33);
        kit.solid(Solid::upright(Shape::Block, [at[0], at[1], top], [4.0, 1.2, 1.3], Material::Stone).turned(turn));
    }
    for side in [-1.0, 1.0] {
        let at = at_shore(middle, seaward, 0.0, side * (long / 2.0 - 0.6));
        kit.solid(Solid::upright(Shape::Block, [at[0], at[1], top], [1.2, deep, 1.3], Material::Stone).turned(turn));
    }
    for gun in 0..3 {
        let at = at_shore(middle, seaward, deep / 2.0 - 2.6, -long / 2.0 + 5.66 + f64::from(gun) * 7.33);
        kit.solid(Solid::upright(Shape::Block, [at[0], at[1], top], [1.5, 2.4, 0.8], Material::Timber).turned(turn));
        let barrel = Solid {
            lean: 1.45,
            ..Solid::upright(
                Shape::Column { sides: 10, top: 0.75 },
                [at[0], at[1], top + 0.9],
                [0.62, 0.62, 3.2],
                Material::Iron,
            )
        };
        kit.solid(barrel.turned(turn));
    }
    // Steps up its landward face, across its middle.
    let rises = ((top - kit.height(middle)) / STEP_M).ceil().max(1.0) as u32;
    for step in 1..=rises {
        let at = at_shore(middle, seaward, -deep / 2.0 - f64::from(step) * 0.8 + 0.4, 0.0);
        let rise = top - f64::from(step) * STEP_M;
        if rise <= kit.height(at) {
            break;
        }
        let below = kit.height(at).min(0.0) - 1.0;
        kit.solid(
            Solid::upright(Shape::Block, [at[0], at[1], below], [5.0, 0.8, rise - below], Material::Stone).turned(turn),
        );
    }
    let powder = at_shore(middle, seaward, -3.0, long / 2.0 - 4.0);
    modules::stand(kit, "barrel-stack", [powder[0], powder[1], top], ("front", seaward));
    let banner = at_shore(middle, seaward, -deep / 2.0 + 2.0, -long / 2.0 + 3.0);
    modules::stand(kit, "tithe-banner", [banner[0], banner[1], top], ("", seaward));
    for side in [-1.0, 1.0] {
        let at = at_shore(middle, seaward, -deep / 2.0 + 1.0, side * (long / 2.0 - 1.5));
        kit.solid(Solid::upright(
            Shape::Column { sides: 6, top: 0.7 },
            [at[0], at[1], top],
            [0.5, 0.5, 1.1],
            Material::Iron,
        ));
        kit.solid(Solid::upright(
            Shape::Pyramid { top: 0.3 },
            [at[0], at[1], top + 1.1],
            [0.6, 0.6, 0.35],
            Material::Glow,
        ));
    }
}
