//! A tract's dressing, after Red Dead 2's Tall Trees: towering trees over its floor and up its banks, and on past where
//! its ground ends, so the forest seems to go on; trees beneath them, ferns over the floor, cliffs facing in along the
//! stretches of its walls its kind names, its stacks and elders where written, outcrops and boulders over its floor.
//! Nothing with a solid stands in a rider's way along the trail, by its doors or where a body arrives. Each part is
//! drawn from a stream of its own, so a part drawn more or less leaves the others as they were.

use crate::forest::{Forest, TractKind};
use crate::shape::VERGE_M;
use crate::tract::{Door, Ground, bearing};
use core::f64::consts::TAU;
use isle::Placement;
use isle::catalog::{Role, catalog};
use isle::draws::Draws;

/// How far apart cliffs stand along a wall, how far a cliff stands into its bank past the floor's edge, and how far a
/// bank is looked for out from the trail, metres; and the height a cliff module stands, which its lift stretches to
/// its bank's rise.
const CLIFF_EVERY_M: f64 = 9.0;
const CLIFF_INTO_M: f64 = 2.5;
const CLIFF_REACH_M: f64 = 90.0;
const CLIFF_TALL_M: f64 = 12.0;
/// How far a great tree is grown over its kind, least and most, and a tree beneath them; how far round a great tree no
/// other stands, metres.
const GREAT_SCALE: (f64, f64) = (2.4, 3.4);
const TREE_SCALE: (f64, f64) = (1.1, 1.8);
const GREAT_CROWN_M: f64 = 7.0;
/// How far a grid's point is shaken in its square, a share of the square's side.
const SHAKEN: f64 = 0.8;
/// The share of the points over a bank, and past its top, that stand a tree; and of the floor's points a fern.
const BANK_KEPT: f64 = 0.9;
const PAST_KEPT: f64 = 0.85;
const FERN_KEPT: f64 = 0.75;
/// How far from a door's middle, and from where a body arrives, nothing with a solid stands, metres.
const DOOR_CLEAR_M: f64 = 9.0;
/// How far inside the floor's edge an outcrop stands at least, and how far its footprint keeps off the trail's verge,
/// metres.
const OUTCROP_IN_M: f64 = 6.0;
const ROCK_OFF_TRAIL_M: f64 = 3.0;
/// How many places a rock is tried at before it is left out.
const PLACE_TRIES: usize = 12;
/// A boulder to so many square metres of floor.
const BOULDER_EVERY_M2: f64 = 700.0;
/// How far round its foot grass grows along the trail's edge, metres, and how far apart its tufts are.
const GRASS_BAND_M: f64 = 3.0;
const GRASS_EVERY_M: f64 = 2.5;

/// Where a thing stands, and how far its footprint reaches.
type Footprint = ([f64; 2], f64);

/// The kit's modules of a role, the stacked small boulder left out: at a wall's foot it reads as boxes left there.
fn modules(kit: &str, role: Role) -> Vec<u16> {
    let book = catalog();
    let mut found = book.of(kit, role);
    found.retain(|&module| !book.names[usize::from(module)].ends_with(".boulder.c"));
    found
}

/// How far a module's footprint reaches from its middle at `scale`.
fn reach_of(module: u16, scale: f64) -> f64 {
    let size = catalog().module(module).size;
    libm::hypot(size[0], size[1]) / 2.0 * scale
}

fn apart(one: [f64; 2], other: [f64; 2]) -> f64 {
    libm::hypot(one[0] - other[0], one[1] - other[1])
}

/// The points of a grid `every` metres apart over the ground's square, each shaken in its square, drawn from `draws`.
fn grid(ground: &Ground, every: f64, draws: &mut Draws) -> Vec<[f64; 2]> {
    let [west, north, east, south] = ground.shape.reach();
    let past = crate::tract::PAST_M;
    let (west, north, east, south) = (west - past, north - past, east + past, south + past);
    let (columns, rows) = (((east - west) / every) as i64, ((south - north) / every) as i64);
    let mut points = Vec::new();
    for row in 0..=rows {
        for column in 0..=columns {
            let shake = (draws.between(-0.5, 0.5) * SHAKEN, draws.between(-0.5, 0.5) * SHAKEN);
            points.push([west + (column as f64 + 0.5 + shake.0) * every, north + (row as f64 + 0.5 + shake.1) * every]);
        }
    }
    points
}

/// The tract's dressing.
pub(crate) fn dress(
    ground: &Ground,
    forest: &Forest,
    kind: &TractKind,
    (way_in, way_on, arrive): (&Door, &Door, [f64; 2]),
    seed: u64,
) -> Vec<Placement> {
    let shape = &ground.shape;
    let kit = forest.kit.as_str();
    let clear_of_doors = |at: [f64; 2], reach: f64| {
        [way_in.at, way_on.at, arrive].iter().all(|&door| apart(door, at) - reach >= DOOR_CLEAR_M)
    };
    // Off the trail's bare ground and its verge by a solid's reach.
    let off_trail = |at: [f64; 2], reach: f64| shape.trail_distance(at) - reach >= shape.trail_half + VERGE_M;
    let mut placements = Vec::new();
    let mut rocks: Vec<Footprint> = Vec::new();
    let clear_of_rocks =
        |rocks: &[Footprint], at: [f64; 2], reach: f64| rocks.iter().all(|&(rock, its)| apart(rock, at) >= its + reach);
    let on_ground = |at: [f64; 2]| ground.height(at);

    // Cliffs facing in along the stretches of wall its kind names.
    let mut draws = Draws::of(seed, 0x7b1);
    let cliffs = modules(kit, Role::Cliff);
    let length = shape.length();
    for &[from, to, side] in &shape.cliffs {
        let mut share = from;
        while share <= to && !cliffs.is_empty() {
            let (on_trail, way) = shape.along(share);
            share += CLIFF_EVERY_M / length;
            let across = [-way[1] * side, way[0] * side];
            let edge =
                (0..(CLIFF_REACH_M * 2.0) as u32).map(|half_metres| f64::from(half_metres) * 0.5).find_map(|out| {
                    let at = [on_trail[0] + across[0] * out, on_trail[1] + across[1] * out];
                    (shape.inside(at) < 0.0).then_some(at)
                });
            let Some(edge) = edge else { continue };
            let at = [edge[0] + across[0] * CLIFF_INTO_M, edge[1] + across[1] * CLIFF_INTO_M];
            let module = cliffs[draws.index(cliffs.len())];
            if !clear_of_doors(at, reach_of(module, 1.0)) {
                continue;
            }
            let lift = ground.rise_at(at) / CLIFF_TALL_M;
            let base = shape.floor(edge) - 1.0;
            placements.push(Placement {
                module,
                at: [at[0], at[1], base],
                turn: bearing(at, on_trail),
                scale: 1.0,
                lift,
            });
        }
    }

    // Stacks where written, standing on the floor.
    let mut draws = Draws::of(seed, 0x7b2);
    if let Some(&stack) = modules(kit, Role::Stack).first() {
        for &[x, y, scale] in &shape.stacks {
            let at = [x, y];
            let turn = draws.between(0.0, TAU);
            placements.push(Placement { module: stack, at: [x, y, shape.floor(at) - 0.5], turn, scale, lift: 1.0 });
            rocks.push((at, reach_of(stack, scale)));
        }
    }

    // Outcrops and boulders over the floor, off the trail.
    let outcrops = modules(kit, Role::Outcrop);
    let boulders = modules(kit, Role::Boulder);
    let [west, north, east, south] = shape.reach();
    let floor_area = {
        let samples = 40;
        let inside = (0..samples * samples)
            .filter(|&number| {
                let at = [
                    west + (east - west) * ((number % samples) as f64 + 0.5) / samples as f64,
                    north + (south - north) * ((number / samples) as f64 + 0.5) / samples as f64,
                ];
                shape.inside(at) >= 0.0
            })
            .count();
        (east - west) * (south - north) * inside as f64 / (samples * samples) as f64
    };
    let boulder_count = (floor_area / BOULDER_EVERY_M2) as usize;
    for (wanted, kinds, inward, scales) in
        [(kind.outcrops, &outcrops, OUTCROP_IN_M, (0.8, 1.5)), (boulder_count, &boulders, 1.0, (0.8, 1.4))]
    {
        let laid = placements.len();
        for _ in 0..wanted * PLACE_TRIES {
            if placements.len() >= laid + wanted || kinds.is_empty() {
                break;
            }
            let module = kinds[draws.index(kinds.len())];
            let scale = draws.between(scales.0, scales.1);
            let at = [draws.between(west, east), draws.between(north, south)];
            let reach = reach_of(module, scale);
            if shape.inside(at) >= inward
                && shape.trail_distance(at) - reach >= shape.trail_half + VERGE_M + ROCK_OFF_TRAIL_M
                && clear_of_doors(at, reach)
                && clear_of_rocks(&rocks, at, reach)
            {
                let turn = draws.between(0.0, TAU);
                placements.push(Placement {
                    module,
                    at: [at[0], at[1], shape.floor(at) - 0.3],
                    turn,
                    scale,
                    lift: 1.0,
                });
                rocks.push((at, reach));
            }
        }
    }

    // The trees: its elders where written, great trees over it all, trees beneath them.
    let trees = modules(kit, Role::Tree);
    let mut great: Vec<[f64; 2]> = Vec::new();
    // A tree where it stands clear, on the floor as often as its kind's share, on a bank or past its top most often.
    let stand_tree = |at: [f64; 2], scale: f64, module: u16, draws: &mut Draws| {
        let trunk = catalog().module(module).solids.first().map_or(0.5, |solid| solid[2]) * scale;
        let (z, keep) = match on_ground(at) {
            Some(height) if shape.inside(at) >= 0.0 => (height, kind.floor_trees),
            Some(height) => (height, BANK_KEPT),
            None => (ground.top(at), PAST_KEPT),
        };
        let turn = draws.between(0.0, TAU);
        let kept = draws.unit() < keep;
        (kept && off_trail(at, trunk) && clear_of_doors(at, trunk) && clear_of_rocks(&rocks, at, trunk))
            .then_some(Placement { module, at: [at[0], at[1], z - 0.2], turn, scale, lift: 1.0 })
    };
    let mut draws = Draws::of(seed, 0x7b3);
    let tallest = trees
        .iter()
        .copied()
        .max_by(|one, other| catalog().module(*one).size[2].total_cmp(&catalog().module(*other).size[2]));
    for (&[x, y, scale], module) in shape.elders.iter().zip(core::iter::repeat(tallest).flatten()) {
        let turn = draws.between(0.0, TAU);
        placements.push(Placement { module, at: [x, y, shape.floor([x, y]) - 0.2], turn, scale, lift: 1.0 });
        great.push([x, y]);
    }
    if !trees.is_empty() {
        for at in grid(ground, kind.great_every, &mut draws) {
            let (module, scale) = (trees[draws.index(trees.len())], draws.between(GREAT_SCALE.0, GREAT_SCALE.1));
            if great.iter().all(|&tree| apart(tree, at) >= GREAT_CROWN_M * 1.6)
                && let Some(tree) = stand_tree(at, scale, module, &mut draws)
            {
                placements.push(tree);
                great.push(at);
            }
        }
        let mut draws = Draws::of(seed, 0x7b4);
        for at in grid(ground, kind.trees_every, &mut draws) {
            let (module, scale) = (trees[draws.index(trees.len())], draws.between(TREE_SCALE.0, TREE_SCALE.1));
            if great.iter().all(|&tree| apart(tree, at) >= GREAT_CROWN_M)
                && let Some(tree) = stand_tree(at, scale, module, &mut draws)
            {
                placements.push(tree);
            }
        }
    }

    // Ferns over the floor and the banks, off the trail's bare ground, and grass along its edge.
    let mut draws = Draws::of(seed, 0x7b5);
    let shrubs = modules(kit, Role::Shrub);
    for at in grid(ground, kind.ferns_every, &mut draws) {
        let keep = draws.unit() < FERN_KEPT;
        let Some(height) = on_ground(at).filter(|_| keep && !shrubs.is_empty()) else { continue };
        if shape.trail_distance(at) < shape.trail_half || !clear_of_doors(at, -DOOR_CLEAR_M + 2.0) {
            continue;
        }
        let module = shrubs[draws.index(shrubs.len())];
        let (turn, scale) = (draws.between(0.0, TAU), draws.between(0.9, 1.6));
        placements.push(Placement { module, at: [at[0], at[1], height], turn, scale, lift: 1.0 });
    }
    if let Some(&grass) = modules(kit, Role::Grass).first() {
        for at in grid(ground, GRASS_EVERY_M, &mut draws) {
            let off = shape.trail_distance(at) - shape.trail_half;
            if !(0.0..GRASS_BAND_M).contains(&off) || draws.unit() < 0.5 {
                continue;
            }
            let Some(height) = on_ground(at) else { continue };
            let (turn, scale) = (draws.between(0.0, TAU), draws.between(0.8, 1.3));
            placements.push(Placement { module: grass, at: [at[0], at[1], height], turn, scale, lift: 1.0 });
        }
    }
    placements
}
