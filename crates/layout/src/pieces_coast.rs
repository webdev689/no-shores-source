//! The set pieces of the shore: the landing players come ashore at, a jetty and its stores, a wreck heeled over on
//! the strand, and a lighthouse on the point.

use crate::areas::Area;
use crate::pieces::{Kit, ahead, fire, lantern, model, turn_along, yaw_toward};
use city::solids::{Material, Shape, Solid};

/// How far a jetty or the landing's boardwalk reaches toward the sea at most, metres.
const JETTY_M: f64 = 34.0;

/// A boardwalk of planks on piles from a point toward the sea, as far as `reach` or the first deep water: a deck at
/// the height of its first plank, piles driven into the ground or the seabed under it. Answers its far end.
fn boardwalk(kit: &mut Kit, from: [f64; 2], seaward: [f64; 2], reach: f64, width: f64) -> [f64; 2] {
    let deck = kit.height(from).max(0.0) + 1.1;
    let turn = turn_along(seaward);
    let mut end = from;
    let steps = (reach / 2.0) as u32;
    for step in 0..steps {
        let at = ahead(from, seaward, f64::from(step) * 2.0 + 1.0, 0.0);
        let below = kit.height(at);
        if below < -3.0 {
            break;
        }
        kit.solid(
            Solid::upright(Shape::Block, [at[0], at[1], deck - 0.25], [width, 2.05, 0.25], Material::Timber)
                .turned(turn),
        );
        if step % 2 == 0 {
            let across = [-seaward[1], seaward[0]];
            for side in [-0.5, 0.5] {
                let pile = [at[0] + across[0] * width * side, at[1] + across[1] * width * side];
                let bottom = below.min(deck) - 1.0;
                kit.solid(Solid::upright(
                    Shape::Column { sides: 6, top: 1.0 },
                    [pile[0], pile[1], bottom],
                    [0.35, 0.35, deck + 0.9 - bottom],
                    Material::Timber,
                ));
            }
        }
        end = at;
    }
    end
}

/// The landing: open ground by the shore, a boardwalk out over the water where the sea is near, a signal lantern,
/// stores stacked by the path inland and a boat drawn up on the shingle.
pub fn landing(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let middle = area.at;
    let toward = if seaward == [0.0, 0.0] { [0.0, -1.0] } else { seaward };
    let shore = (0..40).map(|step| ahead(middle, toward, f64::from(step) * 4.0, 0.0)).find(|&at| !kit.dry(at));
    if let Some(water) = shore {
        let start = ahead(water, toward, -6.0, 0.0);
        boardwalk(kit, start, toward, JETTY_M, 3.0);
        let yaw = yaw_toward(toward);
        kit.prop(model::SHIP, ahead(water, toward, -14.0, 0.55), yaw + 70.0);
    }
    lantern(kit, ahead(middle, toward, 6.0, 0.9), 4.2);
    lantern(kit, ahead(middle, toward, 6.0, -0.9), 4.2);
    for crate_number in 0..6 {
        let at =
            ahead(middle, toward, -9.0 - f64::from(crate_number % 3) * 0.9, 1.6 + f64::from(crate_number / 3) * 0.12);
        let model = kit.pick(&model::CRATES);
        let yaw = kit.draw() * 30.0;
        kit.prop(model, at, yaw);
    }
    let sign = kit.pick(&model::SIGNPOSTS);
    kit.prop(sign, ahead(middle, toward, -12.0, -0.5), yaw_toward(toward));
}

/// A jetty and its stores: a long boardwalk out over the water, a lantern at its end, crates and carts on the shore.
pub fn dock(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let middle = area.at;
    let toward = if seaward == [0.0, 0.0] { [0.0, -1.0] } else { seaward };
    let end = boardwalk(kit, middle, toward, JETTY_M * 1.4, 4.0);
    lantern(kit, end, 3.0);
    for crate_number in 0..10 {
        let at =
            ahead(middle, toward, -5.0 - f64::from(crate_number % 4) * 0.9, -1.2 + f64::from(crate_number / 4) * 0.3);
        let model = kit.pick(&model::CRATES);
        let yaw = kit.draw() * 90.0;
        kit.prop(model, at, yaw);
    }
    let cart = kit.pick(&model::CARTS);
    kit.prop(cart, ahead(middle, toward, -9.0, 0.8), yaw_toward(toward) + 90.0);
}

/// A wreck: a ship driven up the strand and broken, its hull sunk in the sand, its ribs and a snapped mast lying
/// about it, a fire where the wreckers picked it over.
pub fn wreck(kit: &mut Kit, area: &Area, seaward: [f64; 2]) {
    let middle = area.at;
    let toward = if seaward == [0.0, 0.0] { [0.0, -1.0] } else { seaward };
    let yaw = yaw_toward(toward) + 35.0 + kit.draw() * 30.0;
    kit.prop(model::SHIP, middle, yaw);
    let along = turn_along([-toward[1], toward[0]]);
    for rib in 0..6 {
        let at = ahead(middle, toward, 16.0 + f64::from(rib) * 2.4, -0.4);
        let base = kit.height(at) - 0.6;
        let rib_solid = Solid {
            roll: 0.5,
            ..Solid::upright(Shape::Arch { opening: 0.9 }, [at[0], at[1], base], [6.0, 0.4, 3.0], Material::Timber)
        };
        kit.solid(rib_solid.turned(along));
    }
    let mast = ahead(middle, toward, -14.0, 0.7);
    let base = kit.height(mast) - 0.2;
    kit.solid(
        Solid {
            lean: 1.35,
            ..Solid::upright(
                Shape::Column { sides: 8, top: 0.8 },
                [mast[0], mast[1], base],
                [0.6, 0.6, 16.0],
                Material::Timber,
            )
        }
        .turned(along + 0.6),
    );
    fire(kit, ahead(middle, toward, -18.0, -0.6), 1.4);
}

/// A lighthouse on the point: a tall tapering stone tower, a gallery, a lantern room that glows, a keeper's hut.
/// `ROOMS_LAMP` is built so too while the ways are planned round it, and made over once they are (`widows_light`).
pub fn lighthouse(kit: &mut Kit, area: &Area) {
    let middle = area.at;
    let base = kit.height(middle) - 1.0;
    let height = 22.0 + kit.draw() * 6.0;
    kit.solid(Solid::upright(
        Shape::Column { sides: 16, top: 0.7 },
        [middle[0], middle[1], base],
        [7.0, 7.0, height],
        Material::Plaster,
    ));
    let top = base + height;
    kit.solid(Solid::upright(
        Shape::Column { sides: 16, top: 1.0 },
        [middle[0], middle[1], top],
        [6.2, 6.2, 0.4],
        Material::Stone,
    ));
    kit.solid(Solid::upright(
        Shape::Column { sides: 8, top: 1.0 },
        [middle[0], middle[1], top + 0.4],
        [3.0, 3.0, 2.6],
        Material::Glow,
    ));
    kit.solid(Solid::upright(
        Shape::Dome { sides: 12 },
        [middle[0], middle[1], top + 3.0],
        [3.6, 3.6, 1.8],
        Material::Iron,
    ));
    let hut = ahead(middle, [0.0, 1.0], 9.0, kit.draw() * 6.0);
    let hut_base = kit.height(hut) - 0.3;
    kit.solid(Solid::upright(Shape::Block, [hut[0], hut[1], hut_base], [5.0, 4.0, 2.8], Material::Stone));
    kit.solid(Solid::upright(Shape::Gable, [hut[0], hut[1], hut_base + 2.8], [5.4, 4.4, 1.8], Material::Roof));
}

/// Grey Point Light made over for Widow's Walk once the ways are laid round it as round any lighthouse, so the plan
/// (its ways, their grading and the ground they carve) is the same as it would be: its gallery widened and railed, its
/// lantern room opened between iron posts for the lamp its room lights, and a stair winding up outside the tower to
/// the gallery through a door at its foot. Its tower, dome and hut stand as the plan built them.
pub fn widows_light(kit: &mut Kit, area: &Area) {
    let middle = area.at;
    let at_middle = |solid: &Solid| (solid.at[0] - middle[0]).abs() < 1e-9 && (solid.at[1] - middle[1]).abs() < 1e-9;
    let Some(tower) = kit.into.solids.iter().find(|solid| at_middle(solid) && solid.material == Material::Plaster)
    else {
        return;
    };
    let top = tower.at[2] + tower.size[2];
    // The plan's gallery and glowing lantern room give way to the widened gallery and the open one.
    kit.into.solids.retain(|solid| !(at_middle(solid) && matches!(solid.material, Material::Stone | Material::Glow)));
    kit.solid(Solid::upright(
        Shape::Column { sides: 16, top: 1.0 },
        [middle[0], middle[1], top],
        [GALLERY_M, GALLERY_M, GALLERY_DEPTH_M],
        Material::Stone,
    ));
    for nth in 0..LANTERN_POSTS {
        let angle = std::f64::consts::TAU * f64::from(nth) / f64::from(LANTERN_POSTS);
        let at = ahead(middle, [0.0, -1.0], 1.35, angle);
        let post =
            Solid::upright(Shape::Block, [at[0], at[1], top + GALLERY_DEPTH_M], [0.14, 0.14, 2.5], Material::Iron);
        kit.solid(post.turned(angle));
    }
    let landed = light_stair(kit, middle, top + GALLERY_DEPTH_M);
    gallery_rail(kit, middle, top + GALLERY_DEPTH_M, landed);
}

/// The light whose lamp its room lights, by night and while the mission it begins is fought (the room's
/// `widows_walk.rs`, the page's `widowsWalk.ts`): its lantern room is open between iron posts, and only the page's lamp
/// burns in it.
pub const ROOMS_LAMP: &str = "Grey Point Light";
/// The iron posts its open lantern room stands on.
const LANTERN_POSTS: u32 = 8;
/// The lighthouse's gallery across and its depth, metres: a walk round the lantern room, wide enough for a fight, and
/// deep enough to be a box a body stands on (`collide::STEPPED_OVER_M`).
pub const GALLERY_M: f64 = 8.4;
const GALLERY_DEPTH_M: f64 = 0.5;
/// Its rail: how far out from the tower's middle it stands, how high, and in how many lengths round, metres.
pub const RAIL_OUT_M: f64 = 3.95;
const RAIL_HIGH_M: f64 = 1.0;
const RAIL_LENGTHS: u32 = 32;
/// How far either side of where the stair lands the rail is left open, metres: wide enough that a foe's navmesh,
/// eroded by its body, still finds the way through.
pub const RAIL_OPEN_M: f64 = 1.15;
/// The stair: the half-width of the square it winds round (clear of the gallery's edge), its width, and the
/// steepest it climbs (rise over run), metres.
pub const STAIR_IN_M: f64 = 4.3;
pub const STAIR_WIDTH_M: f64 = 1.4;
const STAIR_STEEPEST: f64 = 0.65;
/// The door at the stair's foot: its arch's width, depth and height, and how high its opening reaches of that,
/// metres.
pub const DOOR: [f64; 3] = [STAIR_WIDTH_M + 0.8, 0.5, 2.9];
const DOOR_OPENING: f64 = 0.85;
/// The door's leaf shut, as the room keeps it shut by day and opens it by night (`room::sighting::widows_walk`): a box
/// a body runs into and nothing drawn (the page draws the leaf), across the arch's opening (0.8 of its width, as
/// `city::collision` opens an arch), this far up the way from the arch's middle, this thick, and from the arch's foot
/// to its crown. Metres.
pub const DOOR_LEAF_OUT_M: f64 = 0.2;
pub const DOOR_LEAF_THICK_M: f64 = 0.1;
pub const DOOR_LEAF_ACROSS_M: f64 = DOOR[0] * 0.8;
pub const DOOR_LEAF_HIGH_M: f64 = DOOR[2] * DOOR_OPENING;
/// Each corner's post: how thick, and how far out from the corner's middle along each axis, metres: in the landing's
/// outer corner, which it holds up, and off the door's way past the first.
const POST_M: f64 = 0.25;
const POST_OUT_M: f64 = (STAIR_WIDTH_M - POST_M) / 2.0;
/// A flight's carriage's depth, metres.
const CARRIAGE_M: f64 = 0.15;

/// The corners of the square the stair winds round, as it climbs them: north-west, north-east, south-east, south-west,
/// each at the middle of the stair's width.
fn stair_corner(middle: [f64; 2], nth: usize) -> [f64; 2] {
    let out = STAIR_IN_M + STAIR_WIDTH_M / 2.0;
    let [east, south] = [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]][nth % 4];
    [middle[0] + east * out, middle[1] + south * out]
}

/// The unit way from one corner of the stair's square to the next.
fn along(from: [f64; 2], to: [f64; 2]) -> [f64; 2] {
    let length = libm::hypot(to[0] - from[0], to[1] - from[1]);
    [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
}

/// Where the door at the light's foot stands and the way through it: at the stair's first step, facing up it.
#[must_use]
pub fn light_door(middle: [f64; 2]) -> ([f64; 2], [f64; 2]) {
    let (from, to) = (stair_corner(middle, 0), stair_corner(middle, 1));
    let way = along(from, to);
    (ahead(from, way, STAIR_WIDTH_M / 2.0, 0.0), way)
}

/// A stair winding up outside the tower from a door at its foot to the gallery's floor at `floor`: flights square to
/// the world round a square clear of the gallery's edge, a landing at each corner held up by a post from the ground,
/// the last flight half a side, ending at the gallery's edge. Answers the way out from the middle to where it lands.
fn light_stair(kit: &mut Kit, middle: [f64; 2], floor: f64) -> [f64; 2] {
    let foot = kit.height(stair_corner(middle, 0));
    let rise = (floor - foot).max(1.0);
    let side = 2.0 * STAIR_IN_M;
    let half = side / 2.0;
    let full = ((rise / STAIR_STEEPEST - half) / side).ceil().max(0.0) as usize;
    let slope = rise / (full as f64 * side + half);
    let mut built = Vec::new();
    let level = |nth: usize| foot + slope * side * nth as f64;
    for nth in 0..=full {
        let (corner, next) = (stair_corner(middle, nth), stair_corner(middle, nth + 1));
        let way = along(corner, next);
        let start = ahead(corner, way, STAIR_WIDTH_M / 2.0, 0.0);
        let (run, to) = if nth == full { (half, floor) } else { (side, level(nth + 1)) };
        let end = ahead(start, way, run, 0.0);
        crate::halls::stair(
            &mut built,
            [start[0], start[1], level(nth)],
            [end[0], end[1], to],
            STAIR_WIDTH_M,
            Material::Timber,
        );
        let landing = Solid::upright(
            Shape::Block,
            [corner[0], corner[1], level(nth) - GALLERY_DEPTH_M],
            [STAIR_WIDTH_M, STAIR_WIDTH_M, GALLERY_DEPTH_M],
            Material::Timber,
        );
        built.push(landing);
        // A carriage under the flight, laid on from its landing, that its steps rest on.
        let middle_of = [(start[0] + end[0]) / 2.0, (start[1] + end[1]) / 2.0];
        let across = if way[0] == 0.0 { [STAIR_WIDTH_M, run] } else { [run, STAIR_WIDTH_M] };
        let carriage = [middle_of[0], middle_of[1], level(nth) - GALLERY_DEPTH_M + 0.05];
        built.push(Solid::upright(Shape::Block, carriage, [across[0], across[1], CARRIAGE_M], Material::Timber));
        if nth == full {
            // The last step's landing reaches in over the gallery's edge.
            let (out, inner) = (along(middle, end), RAIL_OUT_M - 0.1);
            let (from_middle, reach) = ((inner + STAIR_IN_M + STAIR_WIDTH_M) / 2.0, STAIR_IN_M + STAIR_WIDTH_M - inner);
            let at = ahead(middle, out, from_middle, 0.0);
            let size = if way[0] == 0.0 {
                [reach, STAIR_WIDTH_M, GALLERY_DEPTH_M]
            } else {
                [STAIR_WIDTH_M, reach, GALLERY_DEPTH_M]
            };
            built.push(Solid::upright(Shape::Block, [at[0], at[1], floor - GALLERY_DEPTH_M], size, Material::Timber));
        }
    }
    for nth in 0..4 {
        let corner = stair_corner(middle, nth);
        let out = [(corner[0] - middle[0]).signum(), (corner[1] - middle[1]).signum()];
        // In the landing's outer corner, so the first corner's post stands clear of the door's way.
        let post = [corner[0] + out[0] * POST_OUT_M, corner[1] + out[1] * POST_OUT_M];
        let ground = kit.height(post) - 0.5;
        let column = Shape::Column { sides: 6, top: 1.0 };
        built.push(Solid::upright(
            column,
            [post[0], post[1], ground],
            [POST_M, POST_M, floor - ground],
            Material::Timber,
        ));
    }
    let (door, way) = light_door(middle);
    let arch = Shape::Arch { opening: DOOR_OPENING };
    built.push(Solid::upright(arch, [door[0], door[1], foot - 0.3], DOOR, Material::Stone).turned(turn_along(way)));
    // The stair runs east from its foot, so the leaf's box is square to the world.
    let leaf = ahead(door, way, DOOR_LEAF_OUT_M, 0.0);
    let (half_thick, half_across) = (DOOR_LEAF_THICK_M / 2.0, DOOR_LEAF_ACROSS_M / 2.0);
    kit.into.walls.push([
        leaf[0] - half_thick,
        leaf[1] - half_across,
        leaf[0] + half_thick,
        leaf[1] + half_across,
        foot - 0.3 + DOOR_LEAF_HIGH_M,
        foot - 0.3,
    ]);
    for solid in built {
        kit.solid(solid);
    }
    let last = full % 4;
    let (corner, next) = (stair_corner(middle, last), stair_corner(middle, last + 1));
    let landed = [(corner[0] + next[0]) / 2.0 - middle[0], (corner[1] + next[1]) / 2.0 - middle[1]];
    let length = libm::hypot(landed[0], landed[1]);
    [landed[0] / length, landed[1] / length]
}

/// The gallery's rail, in lengths round its edge on the gallery's floor at `floor`, open where the stair lands.
fn gallery_rail(kit: &mut Kit, middle: [f64; 2], floor: f64, landed: [f64; 2]) {
    let step = std::f64::consts::TAU / f64::from(RAIL_LENGTHS);
    let length = 2.0 * RAIL_OUT_M * libm::sin(step / 2.0);
    for nth in 0..RAIL_LENGTHS {
        let angle = step * f64::from(nth);
        let out = [libm::sin(angle), -libm::cos(angle)];
        // The lengths the stair lands among are left open.
        let across = (out[0] * landed[1] - out[1] * landed[0]).abs() * RAIL_OUT_M;
        if out[0] * landed[0] + out[1] * landed[1] > 0.0 && across < RAIL_OPEN_M {
            continue;
        }
        let at = [
            middle[0] + out[0] * RAIL_OUT_M * libm::cos(step / 2.0),
            middle[1] + out[1] * RAIL_OUT_M * libm::cos(step / 2.0),
        ];
        let rail = Solid::upright(Shape::Block, [at[0], at[1], floor], [length, 0.12, RAIL_HIGH_M], Material::Iron);
        kit.solid(rail.turned(turn_along(out)));
    }
}

/// A graveyard of ships: great hulls and smaller ones driven up and left at every angle, half sunk in the ground,
/// their masts snapped and their timbers, crates and rigging strewn between them, a fire where scavengers camp. Its
/// middle, where its way ends, holds the salvage heaped there and the scavengers' fire, and the greatest hull lies
/// behind it from the way in.
pub fn hulks(kit: &mut Kit, area: &Area, toward: [f64; 2]) {
    let middle = area.at;
    let salvage = kit.pick(&model::CRATES);
    kit.prop(salvage, middle, yaw_toward(toward));
    // Out round the open middle, where its way ends and the way round it runs (`clearing::round_rim`).
    let hulls: [(u32, f64, f64); 5] = [
        (model::GREAT_SHIP, 60.0, 2.8),
        (model::SHIP, 46.0, 1.1),
        (model::SHIP, 50.0, 3.4),
        (model::GREAT_SHIP, 64.0, 4.9),
        (model::SHIP, 44.0, 2.3),
    ];
    for (number, &(hull, out, angle)) in hulls.iter().enumerate() {
        let at = ahead(middle, toward, out.min(area.radius * 0.7), angle + kit.draw() * 0.3);
        let yaw = yaw_toward(toward) + 40.0 * number as f64 + kit.draw() * 50.0;
        kit.prop(hull, at, yaw);
        // Its snapped mast stands askew by it, within the ground the hull covers, which every way goes round: one
        // lying its length along the ground would lie across a way that keeps off only its foot.
        let mast = [at[0] + kit.draw() * 4.0 - 2.0, at[1] + kit.draw() * 4.0 - 2.0];
        let base = kit.height(mast) - 0.3;
        let (lean, turn, length) =
            (0.15 + kit.draw() * 0.3, kit.draw() * std::f64::consts::TAU, 7.0 + kit.draw() * 5.0);
        let column = Shape::Column { sides: 8, top: 0.8 };
        let upright = Solid::upright(column, [mast[0], mast[1], base], [0.55, 0.55, length], Material::Timber);
        kit.solid(Solid { lean, ..upright }.turned(turn));
    }
    for plank in 0..24 {
        let at = ahead(middle, toward, kit.draw() * area.radius * 0.8, f64::from(plank) * 0.27);
        if kit.draw() < 0.5 {
            let model = kit.pick(&model::CRATES);
            let yaw = kit.draw() * 360.0;
            kit.prop(model, at, yaw);
        } else {
            let spin = kit.draw() * 3.0;
            let size = [0.35, 3.0 + kit.draw() * 4.0, 0.12];
            kit.stand(Shape::Block, at, size, spin, Material::Timber, 0.02);
        }
    }
    // The scavengers' fire beside the salvage at the middle, in the open ground the hulls leave there.
    fire(kit, ahead(middle, toward, 10.0, 1.6), 1.6);
}

#[cfg(test)]
#[path = "lighthouse_tests.rs"]
mod lighthouse_tests;
