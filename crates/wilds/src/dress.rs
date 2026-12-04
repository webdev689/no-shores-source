//! A tract's dressing, after Red Dead 2's Tall Trees: towering trees over its floor and up its banks, and on past where
//! its ground ends, so the forest seems to go on; trees beneath them, ferns over the floor, cliffs facing in along the
//! stretches of its walls its kind names, its stacks and elders where written, outcrops and boulders over its floor.
//! Its set pieces stand where written, and its caves roof the trail where written, after Skyrim's: a mouth at either
//! end, a tunnel winding along the trail between, a chamber where it opens out. Nothing with a solid stands in a
//! rider's way along the trail, by its doors or where a body arrives. Each part is drawn from a stream of its own, so a
//! part drawn more or less leaves the others as they were (`Stream`).

use crate::forest::{Cave, Forest, TractKind};
use crate::shape::{Shape, VERGE_M};
use crate::tract::{Door, Ground, bearing};
use core::f64::consts::TAU;
use isle::Placement;
use isle::catalog::{Role, catalog};
use isle::draws::Draws;
use movement::{Terrain, heights::Heights};

/// How far apart cliffs stand along a wall, how far a cliff stands into its bank past the floor's edge, and how far a
/// bank is looked for out from the trail, metres; and the height a cliff module stands, which its lift stretches to
/// its bank's rise.
const CLIFF_EVERY_M: f64 = 9.0;
const CLIFF_INTO_M: f64 = 2.5;
const CLIFF_REACH_M: f64 = 90.0;
const CLIFF_TALL_M: f64 = 12.0;
/// How far a great tree is grown over its kind, least and most, and a tree beneath them; how far round a great tree no
/// other stands, metres.
pub(crate) const GREAT_SCALE: (f64, f64) = (2.4, 3.4);
/// The widest trunk the page grows a kit's tree as, metres at size 1 (an oak's, `client/src/nature/coolCasts.ts`
/// `footM`): the ground is read round a tree this far out to stand it in, wider than the kit's own trunk.
pub(crate) const DRAWN_TRUNK_M: f64 = 0.6;
const TREE_SCALE: (f64, f64) = (1.1, 1.8);
const GREAT_CROWN_M: f64 = 7.0;
/// How far a grid's point is shaken in its square, a share of the square's side.
const SHAKEN: f64 = 0.8;
/// The share of the points over a bank, and past its top, that stand a tree; and of the floor's points a fern.
const BANK_KEPT: f64 = 0.9;
const PAST_KEPT: f64 = 0.85;
const FERN_KEPT: f64 = 0.75;
/// How far from a door's middle, and from where a body arrives, nothing with a solid stands, and no fern grows, metres.
const DOOR_CLEAR_M: f64 = 9.0;
const FERN_DOOR_CLEAR_M: f64 = 2.0;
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

/// The wilds' cave pieces: a cave's mouth, a stretch of its tunnel, and a chamber.
const MOUTH: &str = "wilds.cave.mouth";
const TUNNEL: &str = "wilds.cave.tunnel";
const CHAMBER: &str = "wilds.cave.chamber";
/// How far a tunnel's stretches run into a mouth, metres; how far apart their middles stand at most, so they overlap
/// as the trail winds; and how far from a chamber's middle a tunnel ends: under the roof over the chamber's door
/// (tools/islands/kits/wilds.py `chamber`), which runs from 9.5 m out to past 12.5 m, so no sky shows between them
/// even where the tunnel turns off the chamber's way.
const TUNNEL_INTO_M: f64 = 2.0;
const TUNNEL_EVERY_M: f64 = 5.0;
const CHAMBER_DOOR_M: f64 = 11.5;
/// How far in from a cave piece's sides its roof covers, metres: no fern or grass grows under it; how far in from a
/// tunnel's or a mouth's sides a tree may stand, its trunk through the rock's flank and its crown over the rock, as on
/// the banks; and how far past a chamber's outer face a tree stands, so its crown keeps out of the dome.
const ROOF_IN_M: f64 = 3.0;
const ROCK_IN_M: f64 = 2.0;
const CROWN_OFF_M: f64 = 4.0;

/// Where a thing stands, and how far its footprint reaches.
type Footprint = ([f64; 2], f64);

/// The streams the dressing's parts are drawn from, one a part, salted into the tract's seed.
#[derive(Clone, Copy)]
#[repr(u64)]
enum Stream {
    Cliffs = 0x7b1,
    Stacks = 0x7b2,
    GreatTrees = 0x7b3,
    Trees = 0x7b4,
    Ferns = 0x7b5,
    Grass = 0x7b6,
    Elders = 0x7b7,
    Rocks = 0x7b8,
}

impl Stream {
    fn of(self, seed: u64) -> Draws {
        Draws::of(seed, self as u64)
    }
}

/// What is wrong with a cave as written on a trail `length` metres long, if anything: it lies inside the trail, holds
/// its two mouths, and each chamber, in order along it, keeps its doors clear of the mouths and the chamber before, so
/// a stretch of tunnel can join them.
pub(crate) fn cave_fault(cave: &Cave, length: f64) -> Option<String> {
    let book = catalog();
    let mouth_long = book.number(MOUTH).map_or(0.0, |mouth| book.module(mouth).size[1]);
    if !(0.0 < cave.from && cave.from < cave.to && cave.to < 1.0) {
        return Some(format!("a cave from {} to {} inside its trail", cave.from, cave.to));
    }
    // Each stretch the tunnel runs along, from a mouth or a chamber's door to the next, may be none, not less.
    let mut start = cave.from * length + mouth_long - TUNNEL_INTO_M;
    for &share in &cave.chambers {
        let middle = share * length;
        if middle - CHAMBER_DOOR_M < start {
            return Some(format!(
                "a chamber at {share} {CHAMBER_DOOR_M} m clear of its cave's mouth or chamber before"
            ));
        }
        start = middle + CHAMBER_DOOR_M;
    }
    let end = cave.to * length - mouth_long + TUNNEL_INTO_M;
    (end < start).then(|| format!("a cave to {} long enough to hold its mouths and chambers", cave.to))
}

/// A cave's pieces along the trail, each its module, its middle, the bearing its front faces and how far from its
/// middle a tree stands: its mouths facing out at either end, its chambers, and the tunnel's stretches between,
/// overlapping.
fn cave_pieces(shape: &Shape) -> Vec<(u16, [f64; 2], f64, f64)> {
    let book = catalog();
    let (Some(mouth), Some(tunnel), Some(chamber)) = (book.number(MOUTH), book.number(TUNNEL), book.number(CHAMBER))
    else {
        return Vec::new();
    };
    let (mouth_long, tunnel_long) = (book.module(mouth).size[1], book.module(tunnel).size[1]);
    let flank = |module: u16| book.module(module).size[0] / 2.0 - ROCK_IN_M;
    let dome = book.module(chamber).size[0] / 2.0 + CROWN_OFF_M;
    let length = shape.length();
    let at = |metres: f64| {
        let (point, way) = shape.along(metres / length);
        (point, bearing([0.0, 0.0], way))
    };
    let mut pieces = Vec::new();
    for cave in &shape.caves {
        let (from, to) = (cave.from * length, cave.to * length);
        let (inward, outward) = (at(from + mouth_long / 2.0), at(to - mouth_long / 2.0));
        pieces.push((mouth, inward.0, inward.1 + core::f64::consts::PI, flank(mouth)));
        pieces.push((mouth, outward.0, outward.1, flank(mouth)));
        let mut runs = Vec::new();
        let mut start = from + mouth_long - TUNNEL_INTO_M;
        for &share in &cave.chambers {
            let middle = share * length;
            // Its doors face where the trail comes in and goes on, though it turns inside.
            let ((point, _), (into, _), (onto, _)) =
                (at(middle), at(middle - CHAMBER_DOOR_M), at(middle + CHAMBER_DOOR_M));
            let facing = bearing(into, onto);
            pieces.push((chamber, point, facing, dome));
            runs.push((start, middle - CHAMBER_DOOR_M));
            start = middle + CHAMBER_DOOR_M;
        }
        runs.push((start, to - mouth_long + TUNNEL_INTO_M));
        for (first, last) in runs {
            let (first, last) = (first + tunnel_long / 2.0, last - tunnel_long / 2.0);
            let count = ((last - first) / TUNNEL_EVERY_M).ceil().max(0.0) as u32;
            for step in 0..=count {
                let metres = if count == 0 {
                    (first + last) / 2.0
                } else {
                    first + (last - first) * f64::from(step) / f64::from(count)
                };
                let (point, facing) = at(metres);
                pieces.push((tunnel, point, facing, flank(tunnel)));
            }
        }
    }
    pieces
}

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

/// The tract's dressing: every module set in it, and where nothing grows (under a cave's roof), each a middle and a
/// reach.
pub(crate) fn dress(
    ground: &Ground,
    drawn: &Heights,
    forest: &Forest,
    kind: &TractKind,
    (way_in, way_on, arrive): (&Door, &Door, [f64; 2]),
    seed: u64,
) -> (Vec<Placement>, Vec<Footprint>) {
    let shape = &ground.shape;
    let kit = forest.kit.as_str();
    let from_doors =
        |at: [f64; 2]| [way_in.at, way_on.at, arrive].iter().map(|&door| apart(door, at)).fold(f64::INFINITY, f64::min);
    let clear_of_doors = |at: [f64; 2], reach: f64| from_doors(at) - reach >= DOOR_CLEAR_M;
    // Off the trail's bare ground and its verge by a solid's reach.
    let off_trail = |at: [f64; 2], reach: f64| shape.trail_distance(at) - reach >= shape.trail_half + VERGE_M;
    let mut placements = Vec::new();
    let mut rocks: Vec<Footprint> = Vec::new();
    let clear_of_rocks =
        |rocks: &[Footprint], at: [f64; 2], reach: f64| rocks.iter().all(|&(rock, its)| apart(rock, at) >= its + reach);
    let on_ground = |at: [f64; 2]| ground.height(at);
    // The lowest of the ground as drawn, from its grid, under a trunk and round it out to the trunk the page draws: on
    // a bank a tree stands with its downhill side in the ground, not over it.
    let foot = |at: [f64; 2], scale: f64, height: f64| {
        let trunk = DRAWN_TRUNK_M * scale;
        (0..16u32)
            .map(|step| f64::from(step) * TAU / 16.0)
            .map(|angle| [at[0] + trunk * libm::cos(angle), at[1] + trunk * libm::sin(angle)])
            .chain([at])
            .map(|round| drawn.height_at(round[0], round[1]))
            .filter(|height| height.is_finite())
            .fold(height, f64::min)
    };

    // Its set pieces where written, and its caves along the trail; nothing else stands in them.
    let mut roofed: Vec<Footprint> = Vec::new();
    for piece in &shape.pieces {
        let reach = reach_of(piece.module, 1.0);
        let [x, y] = piece.at;
        let corners = [[x, y], [x - reach * 0.6, y], [x + reach * 0.6, y], [x, y - reach * 0.6], [x, y + reach * 0.6]];
        let base = corners.iter().map(|&corner| shape.floor(corner)).fold(f64::INFINITY, f64::min);
        placements.push(Placement {
            module: piece.module,
            at: [x, y, base - 0.15],
            turn: piece.facing,
            scale: 1.0,
            lift: 1.0,
        });
        rocks.push((piece.at, reach));
    }
    for (module, at, facing, trees_off) in cave_pieces(shape) {
        placements.push(Placement {
            module,
            at: [at[0], at[1], shape.floor(at) - 0.1],
            turn: facing,
            scale: 1.0,
            lift: 1.0,
        });
        rocks.push((at, trees_off));
        roofed.push((at, catalog().module(module).size[0] / 2.0 - ROOF_IN_M));
    }
    let under_roof = |at: [f64; 2]| roofed.iter().any(|&(middle, reach)| apart(middle, at) < reach);

    // Cliffs facing in along the stretches of wall its kind names.
    let mut draws = Stream::Cliffs.of(seed);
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
            // Where the trail doubles back, a cliff on one leg's bank may stand over the other leg.
            if !clear_of_doors(at, reach_of(module, 1.0)) || !off_trail(at, reach_of(module, 1.0)) {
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
    let mut draws = Stream::Stacks.of(seed);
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
    let mut draws = Stream::Rocks.of(seed);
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
            Some(height) if shape.inside(at) >= 0.0 => (foot(at, scale, height), kind.floor_trees),
            Some(height) => (foot(at, scale, height), BANK_KEPT),
            None => (foot(at, scale, ground.top(at)), PAST_KEPT),
        };
        let turn = draws.between(0.0, TAU);
        let kept = draws.unit() < keep;
        (kept && off_trail(at, trunk) && clear_of_doors(at, trunk) && clear_of_rocks(&rocks, at, trunk))
            .then_some(Placement { module, at: [at[0], at[1], z - 0.2], turn, scale, lift: 1.0 })
    };
    let tallest = trees
        .iter()
        .copied()
        .max_by(|one, other| catalog().module(*one).size[2].total_cmp(&catalog().module(*other).size[2]));
    if let Some(module) = tallest {
        let mut draws = Stream::Elders.of(seed);
        for &[x, y, scale] in &shape.elders {
            let turn = draws.between(0.0, TAU);
            let z = foot([x, y], scale, shape.floor([x, y])) - 0.2;
            placements.push(Placement { module, at: [x, y, z], turn, scale, lift: 1.0 });
            great.push([x, y]);
        }
    }
    if !trees.is_empty() {
        let mut draws = Stream::GreatTrees.of(seed);
        for at in grid(ground, kind.great_every, &mut draws) {
            let (module, scale) = (trees[draws.index(trees.len())], draws.between(GREAT_SCALE.0, GREAT_SCALE.1));
            if great.iter().all(|&tree| apart(tree, at) >= GREAT_CROWN_M * 1.6)
                && let Some(tree) = stand_tree(at, scale, module, &mut draws)
            {
                placements.push(tree);
                great.push(at);
            }
        }
        let mut draws = Stream::Trees.of(seed);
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
    let mut draws = Stream::Ferns.of(seed);
    let shrubs = modules(kit, Role::Shrub);
    for at in grid(ground, kind.ferns_every, &mut draws) {
        let keep = draws.unit() < FERN_KEPT;
        let Some(height) = on_ground(at).filter(|_| keep && !shrubs.is_empty()) else { continue };
        if shape.trail_distance(at) < shape.trail_half || from_doors(at) < FERN_DOOR_CLEAR_M || under_roof(at) {
            continue;
        }
        let module = shrubs[draws.index(shrubs.len())];
        let (turn, scale) = (draws.between(0.0, TAU), draws.between(0.9, 1.6));
        placements.push(Placement { module, at: [at[0], at[1], height], turn, scale, lift: 1.0 });
    }
    if let Some(&grass) = modules(kit, Role::Grass).first() {
        let mut draws = Stream::Grass.of(seed);
        for at in grid(ground, GRASS_EVERY_M, &mut draws) {
            let off = shape.trail_distance(at) - shape.trail_half;
            if !(0.0..GRASS_BAND_M).contains(&off) || draws.unit() < 0.5 || under_roof(at) {
                continue;
            }
            let Some(height) = on_ground(at) else { continue };
            let (turn, scale) = (draws.between(0.0, TAU), draws.between(0.8, 1.3));
            placements.push(Placement { module: grass, at: [at[0], at[1], height], turn, scale, lift: 1.0 });
        }
    }
    (placements, roofed)
}
