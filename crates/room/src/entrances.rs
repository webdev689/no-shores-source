//! A patrol's dungeon entrances: one for each of its dungeons, laid out from the node's id the same every time, clear
//! of its ways, where bodies land, what stands at its spots and every box; and an Elite Dungeon's node's one, drawn
//! the same way. Each is one of its dungeon style's among our six entrance models (`MODELS`), drawn from its
//! dungeon's seed, turned so its door faces the way it stands beside, or the node's middle where it stands by none. A
//! player may join the node's room before an entrance's door, as they come out of its dungeon.

use crate::{Floor, PlayerId, Room, standing_on};
use combat::sight::{apart, bearing};
use gear::dice::{Dice, Purpose};
use land::ground::WaterAt;
use movement::{Block, Body, Terrain};
use reach::{distance_to_ring, inside};

/// How far inside the ring's edge an entrance stands, and how far from every spawn and landing zone, every spot
/// something stands at (a resource, a foes' site, a patrol beacon) and every other entrance (m).
const FROM_EDGE_M: f64 = 60.0;
const FROM_SPAWNS_M: f64 = 60.0;
const FROM_SPOTS_M: f64 = 40.0;
const APART_M: f64 = 300.0;
/// How far a mission's mouth stands from every entrance laid before it, a dungeon's (m).
const LAID_APART_M: f64 = 100.0;
/// The ground round an entrance, out to this far, rises and falls by no more than this (m).
const LEVEL_ACROSS_M: f64 = 12.0;
const LEVEL_WITHIN_M: f64 = 3.0;
/// No box a body would run into stands within this far of an entrance, so it stands on open ground, never in a
/// building, a wall or a rock's part, with room before its door to come out on (m).
const CLEAR_OF_BOXES_M: f64 = 8.0;
/// How far a facade reaches round its door (`entranceFacades.ts`: a crypt's graves, a mine's rails and headframe, some
/// 9.5 m), so no box a body runs into stands within it; and how far an entrance and its door stand off the middle of
/// every way, the facade and half a track's 4.5 m clear of it, and a little over (m).
const FACADE_M: f64 = 10.0;
const OFF_WAYS_M: f64 = 15.0;
/// How high over the ground a box stands in a body's way, and in a facade's: its tallest, a mine's headframe and its
/// wheel, stands some 9.4 m (m).
const BODY_UP_M: f64 = 2.5;
const FACADE_UP_M: f64 = 9.5;
/// How near a way an entrance stands, its door facing it and the walk to it open, so a player on the ways sees it
/// (m); how far apart that walk's ground is looked at, so a brook narrower than a stride is seen (m); and how steeply
/// it may rise or fall, less than a body climbs (35 degrees, under the 45 it can).
const NEAR_WAY_M: f64 = 60.0;
const WALK_LOOK_M: f64 = 0.25;
const WALK_SLOPE: f64 = 0.7;
/// How many places are tried for a patrol's entrances in each draw beside its ways, and how many such draws, their
/// rolls begun past the ring's own; and how many in the ring's bounds, where a ring's shape leaves many outside it.
const TRIES: u32 = 2000;
const ORDERS: u32 = 4;
const RING_TRIES: u32 = 6000;
const BESIDE_ROLLS: u32 = 1 << 20;
/// How far round a mission's mouth's door its quest place reaches, where its guard stands (m).
pub(crate) const MOUTH_REACH_M: f64 = 20.0;
/// How far out a mouth that leads over into another region stands toward it: past this share of the way from the
/// ring's middle to its farthest reach that way, so it lies by the edge facing there.
const TOWARD_SHARE: f64 = 0.6;
/// How far before its door a player joins at an entrance (m).
pub const BEFORE_DOOR_M: f64 = 1.5;

/// An entrance model as the forged props hold it, in the forged frame (x right, y up, z forward): its id, its door's
/// quad by three corners in turn and the way it faces, and how far over the ground its origin stands.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Model {
    pub id: u32,
    pub door: [[f64; 3]; 3],
    pub normal: [f64; 3],
    pub lift: f64,
}

/// Which of `MODELS` a dungeon's entrance is: one of its style's (a mound with a door for a built dungeon, a cave mouth
/// for the caverns and the mines), drawn by its seed. The boulder (42000) and the great tree (42001) are never drawn
/// and stand only by their numbers on the wire.
pub(crate) fn model_of(style: &dungeon::Style, seed: u32) -> usize {
    let id = style.entrances.get(seed as usize % style.entrances.len().max(1)).copied().unwrap_or(0);
    MODELS.iter().position(|model| model.id == u32::from(id)).unwrap_or(2)
}

/// Our entrance models: the boulder and the great tree (on the wire only), the two mounds with a door a built
/// dungeon is entered by, and the two cave mouths of the caverns and the mines.
#[allow(clippy::approx_constant, reason = "the forged props' own numbers, as they are written there")]
pub(crate) const MODELS: [Model; 6] = [
    Model {
        id: 42000,
        door: [[-0.634, 0.045, -1.692], [-0.634, -2.205, -1.692], [0.616, -2.205, -1.692]],
        normal: [0.0, 0.0, -1.0],
        lift: 2.5,
    },
    Model {
        id: 42001,
        door: [[-0.598, -4.771, 3.167], [-1.823, -4.771, 2.842], [-1.823, -2.521, 2.842]],
        normal: [-0.2564, 0.0, 0.9666],
        lift: 4.8,
    },
    Model {
        id: 43601,
        door: [[-0.882, -0.787, 0.038], [-0.882, 1.16, 0.038], [-0.182, 1.159, 0.738]],
        normal: [-0.7071, 0.0, 0.7071],
        lift: 0.775,
    },
    Model {
        id: 43602,
        door: [[-0.589, -0.326, 1.213], [-0.589, 1.578, 0.232], [0.611, 1.578, 0.232]],
        normal: [0.0, 0.458, 0.8889],
        lift: 0.475,
    },
    Model {
        id: 43603,
        door: [[-0.562, -1.204, 0.442], [-0.785, 0.699, -0.215], [0.837, 0.699, -0.215]],
        normal: [0.0, 0.3261, 0.9453],
        lift: 1.2,
    },
    Model {
        id: 43604,
        door: [[-0.648, -1.226, 1.52], [-0.648, 0.974, 1.52], [0.552, 0.974, 1.52]],
        normal: [0.0, 0.0, 1.0],
        lift: 1.225,
    },
];

/// An entrance: where it stands (x, y and the ground's height there), its model's yaw (radians clockwise from north,
/// turning its +z as a town building's yaw does), and which of MODELS it is.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Entrance {
    pub at: [f64; 3],
    pub yaw: f64,
    pub model: usize,
}

impl Entrance {
    /// A model's point (forged frame) where the entrance stands it: x east, y south, z up.
    fn place(&self, point: [f64; 3]) -> [f64; 3] {
        let (sin, cos) = (libm::sin(self.yaw), libm::cos(self.yaw));
        let lift = MODELS[self.model].lift;
        [
            self.at[0] + point[0] * cos + point[2] * sin,
            self.at[1] + point[0] * sin - point[2] * cos,
            self.at[2] + lift + point[1],
        ]
    }

    /// The middle of its door at its foot, (x, y), and the way the door faces, outward.
    #[must_use]
    pub fn door(&self) -> ([f64; 2], f64) {
        let Model { door: [first, _, third], normal, .. } = MODELS[self.model];
        let middle = self.place([(first[0] + third[0]) / 2.0, 0.0, (first[2] + third[2]) / 2.0]);
        (([middle[0], middle[1]]), self.yaw + libm::atan2(normal[0], normal[2]))
    }
}

/// A number for a name, the same every time: FNV-1a.
fn named(name: &str) -> u64 {
    name.bytes().fold(0xcbf2_9ce4_8422_2325, |hash, byte| (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3))
}

/// Whether a point of a room's floor is dry ground: out of the sea, and out of any river or lake the land tells.
pub(crate) fn dry(floor: &Floor, x: f64, y: f64) -> bool {
    match floor {
        Floor::Land(ground, _) => ground.water_at(x, y) == WaterAt::Dry,
        Floor::Flat | Floor::Dark | Floor::Deck(_) | Floor::Island(_) | Floor::Dungeon(_) => {
            floor.height_at(x, y) >= 0.0
        }
        // The open sea under a course is water everywhere.
        Floor::Sea(_) => false,
    }
}

/// Whether the ground across LEVEL_ACROSS_M round a point, at its middle and at eight ways round it at half that and
/// at all of it, rises and falls by LEVEL_WITHIN_M at most.
fn level(floor: &dyn Terrain, x: f64, y: f64) -> bool {
    let ways = [(0.0, -1.0), (1.0, -1.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0), (-1.0, 1.0), (-1.0, 0.0), (-1.0, -1.0)];
    let heights = [LEVEL_ACROSS_M / 2.0, LEVEL_ACROSS_M].into_iter().flat_map(|across| {
        ways.into_iter().map(move |(east, south): (f64, f64)| {
            let along = if east != 0.0 && south != 0.0 { across * core::f64::consts::FRAC_1_SQRT_2 } else { across };
            floor.height_at(x + east * along, y + south * along)
        })
    });
    let (low, high) = core::iter::once(floor.height_at(x, y))
        .chain(heights)
        .fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), height| (low.min(height), high.max(height)));
    high - low <= LEVEL_WITHIN_M
}

/// Whether no box standing in the way of what is `up` high on the ground at `ground` (a body, a facade) comes within
/// `reach` of (x, y).
fn clear_of(blocks: &[Block], [ground, up]: [f64; 2], [x, y]: [f64; 2], reach: f64) -> bool {
    blocks.iter().all(|block| {
        let east = (block.min_x - x).max(x - block.max_x).max(0.0);
        let south = (block.min_y - y).max(y - block.max_y).max(0.0);
        let low_or_over = block.top <= ground + 0.5 || block.bottom >= ground + up;
        east * east + south * south > reach * reach || low_or_over
    })
}

/// The shares of the walk from `from` to `to` where it enters and leaves a box's ground, if it crosses it.
fn across_box(block: &Block, from: [f64; 2], to: [f64; 2]) -> Option<(f64, f64)> {
    let (mut enter, mut leave) = (0.0_f64, 1.0_f64);
    for (start, along, low, high) in
        [(from[0], to[0] - from[0], block.min_x, block.max_x), (from[1], to[1] - from[1], block.min_y, block.max_y)]
    {
        if along == 0.0 {
            if start < low || start > high {
                return None;
            }
            continue;
        }
        let (first, second) = ((low - start) / along, (high - start) / along);
        enter = enter.max(first.min(second));
        leave = leave.min(first.max(second));
    }
    (enter <= leave).then_some((enter, leave))
}

/// What a node's entrances keep clear of besides the ground: its boxes, its ring, where bodies land (its spawns and
/// landing zones), the spots things stand at (its resources, its foes' sites, its patrol beacons), its ways, and the
/// entrances laid before them; and the way they lie toward (east, south, of length 1), if any.
pub(crate) struct Keeps<'a> {
    pub blocks: &'a [Block],
    pub ring: &'a [[f64; 2]],
    pub landings: Vec<[f64; 2]>,
    pub spots: Vec<[f64; 2]>,
    pub ways: &'a [Vec<[f64; 2]>],
    pub laid: Vec<[f64; 2]>,
    pub toward: Option<[f64; 2]>,
}

/// The way from the region of the node `from` to the region of the node `to` (east, south, of length 1): from one's
/// centre to the other's, square to the edge between them; none where either lies in no region, or both in one.
fn toward(from: &str, to: &str) -> Option<[f64; 2]> {
    let (here, there) = (world::regions::of_node(from)?, world::regions::of_node(to)?);
    let [east, south] = [there.centre[0] - here.centre[0], there.centre[1] - here.centre[1]];
    let length = libm::hypot(east, south);
    (length > 0.0).then(|| [east / length, south / length])
}

/// The nearest point on any of `ways` to `at`, and how far it lies; none with no ways.
fn nearest_way(ways: &[Vec<[f64; 2]>], at: [f64; 2]) -> Option<([f64; 2], f64)> {
    let on = |from: [f64; 2], to: [f64; 2]| {
        let (east, south) = (to[0] - from[0], to[1] - from[1]);
        let length = east * east + south * south;
        let along = (at[0] - from[0]) * east + (at[1] - from[1]) * south;
        let share = if length > 0.0 { (along / length).clamp(0.0, 1.0) } else { 0.0 };
        let point = [from[0] + east * share, from[1] + south * share];
        (point, apart(at, point))
    };
    let pairs = ways.iter().flat_map(|way| way.windows(2)).map(|pair| on(pair[0], pair[pair.len() - 1]));
    pairs.min_by(|one, other| one.1.total_cmp(&other.1))
}

/// Whether a body walks straight from `from` to `to`: across no box it would run into, however thin, where the walk
/// crosses it; and on dry ground every WALK_LOOK_M, rising or falling no more steeply than WALK_SLOPE.
fn walked(floor: &dyn Terrain, dry: &dyn Fn(f64, f64) -> bool, blocks: &[Block], from: [f64; 2], to: [f64; 2]) -> bool {
    let at = |share: f64| [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    let blocked = blocks.iter().any(|block| {
        across_box(block, from, to).is_some_and(|(enter, leave)| {
            let [x, y] = at(f64::midpoint(enter, leave));
            let ground = floor.height_at(x, y);
            block.top > ground + 0.5 && block.bottom < ground + BODY_UP_M
        })
    });
    let steps = (apart(from, to) / WALK_LOOK_M).ceil().max(1.0) as u32;
    let rise = WALK_SLOPE * apart(from, to) / f64::from(steps);
    let mut last = floor.height_at(from[0], from[1]);
    !blocked
        && (1..=steps).all(|step| {
            let [x, y] = at(f64::from(step) / f64::from(steps));
            let ground = floor.height_at(x, y);
            let open = dry(x, y) && (ground - last).abs() <= rise;
            last = ground;
            open
        })
}

/// A point drawn beside one of `ways`, by `rolls` (each 0 to 1): a point along them all by their lengths, then out to
/// one side of its way by OFF_WAYS_M to NEAR_WAY_M; none with no ways.
fn beside_ways(ways: &[Vec<[f64; 2]>], [along, side, out]: [f64; 3]) -> Option<[f64; 2]> {
    let pairs = || ways.iter().flat_map(|way| way.windows(2)).map(|pair| (pair[0], pair[pair.len() - 1]));
    let total: f64 = pairs().map(|(from, to)| apart(from, to)).sum();
    let mut left = along * total;
    let (from, to) = pairs().find(|&(from, to)| {
        let length = apart(from, to);
        let here = left <= length;
        if !here {
            left -= length;
        }
        here
    })?;
    let length = apart(from, to).max(f64::EPSILON);
    let (east, south) = ((to[0] - from[0]) / length, (to[1] - from[1]) / length);
    let away = if side < 0.5 { -1.0 } else { 1.0 } * (OFF_WAYS_M + out * (NEAR_WAY_M - OFF_WAYS_M));
    Some([from[0] + east * left - south * away, from[1] + south * left + east * away])
}

/// A node's entrances to `dungeons` (each its seed and style), in their order, from the node's id: places drawn until
/// each dungeon has one or the tries run out, each FROM_EDGE_M inside the ring's edge, FROM_SPAWNS_M from where bodies
/// land, FROM_SPOTS_M from every spot and APART_M from the others, OFF_WAYS_M off every way, on dry ground that is
/// level, CLEAR_OF_BOXES_M from every box, its door FACADE_M from every box up to FACADE_UP_M, and past TOWARD_SHARE of
/// the ring's reach `toward` any way the keeps name. Where the node has ways, each is first sought beside one (within
/// NEAR_WAY_M, the walk from its door to it open), drawn along the ways in ORDERS orders; the dungeons the fullest
/// leaves are laid from RING_TRIES places drawn in the ring's bounds, or all of them so where that lays more. Each door
/// faces the way it stands beside, else the ring's middle (its corners' average).
pub(crate) fn laid(
    node: &str,
    dungeons: &[(u32, dungeon::Style)],
    floor: &dyn Terrain,
    dry: &dyn Fn(f64, f64) -> bool,
    keeps: &Keeps,
) -> Vec<Entrance> {
    let ring = keeps.ring;
    let (west, east) = ring.iter().fold((f64::MAX, f64::MIN), |(lo, hi), point| (lo.min(point[0]), hi.max(point[0])));
    let (north, south) = ring.iter().fold((f64::MAX, f64::MIN), |(lo, hi), point| (lo.min(point[1]), hi.max(point[1])));
    let corners = ring.len().max(1) as f64;
    let middle = ring.iter().fold([0.0, 0.0], |sum, point| [sum[0] + point[0] / corners, sum[1] + point[1] / corners]);
    let out = |[x, y]: [f64; 2], [east, south]: [f64; 2]| (x - middle[0]) * east + (y - middle[1]) * south;
    let toward = keeps.toward.map(|way| (way, ring.iter().map(|&point| out(point, way)).fold(0.0, f64::max)));
    let dice = Dice { seed: named(&format!("{node}:dungeons")), tick: 0, player: 0 };
    // The entrance a drawn point stands, turned to the way it stands beside, else to the middle; none where it may not
    // stand, or where `beside` asks for a way it does not stand beside.
    let stood = |[x, y]: [f64; 2], beside: bool, found: &[Entrance]| -> Option<Entrance> {
        let &(seed, style) = dungeons.get(found.len())?;
        // The cheapest first: a ring's edge has up to some two thousand corners.
        let clear = found.iter().all(|other| apart([other.at[0], other.at[1]], [x, y]) >= APART_M)
            && keeps.laid.iter().all(|&other| apart(other, [x, y]) >= LAID_APART_M)
            && keeps.landings.iter().all(|&landing| apart(landing, [x, y]) >= FROM_SPAWNS_M)
            && keeps.spots.iter().all(|&spot| apart(spot, [x, y]) >= FROM_SPOTS_M)
            && toward.is_none_or(|(way, most)| out([x, y], way) >= TOWARD_SHARE * most)
            && inside(ring, x, y)
            && distance_to_ring(ring, x, y) >= FROM_EDGE_M
            && dry(x, y)
            && level(floor, x, y)
            && clear_of(keeps.blocks, [floor.height_at(x, y), BODY_UP_M], [x, y], CLEAR_OF_BOXES_M);
        let way = if clear { nearest_way(keeps.ways, [x, y]) } else { None };
        if !clear || way.is_some_and(|(_, off)| off < OFF_WAYS_M) {
            return None;
        }
        let model = model_of(&style, seed);
        let Model { normal, .. } = MODELS[model];
        let at = [x, y, floor.height_at(x, y)];
        let turned =
            |to: [f64; 2]| Entrance { at, yaw: bearing([x, y], to) - libm::atan2(normal[0], normal[2]), model };
        // Its door off the ways too, and its facade round the door clear of every box.
        let door_clear = |entrance: &Entrance| {
            let door = entrance.door().0;
            nearest_way(keeps.ways, door).is_none_or(|(_, off)| off >= OFF_WAYS_M)
                && clear_of(keeps.blocks, [floor.height_at(door[0], door[1]), FACADE_UP_M], door, FACADE_M)
        };
        let by_way = way.filter(|&(_, off)| off <= NEAR_WAY_M).and_then(|(point, _)| {
            Some(turned(point))
                .filter(|entrance| door_clear(entrance) && walked(floor, dry, keeps.blocks, entrance.door().0, point))
        });
        if beside {
            return by_way;
        }
        by_way.or_else(|| Some(turned(middle)).filter(door_clear))
    };
    let in_bounds = |nth: u32| {
        let x = west + dice.roll(Purpose::Patrol, nth * 2) * (east - west);
        Some([x, north + dice.roll(Purpose::Patrol, nth * 2 + 1) * (south - north)])
    };
    let by_ways = |nth: u32| {
        let roll = |part: u32| dice.roll(Purpose::Patrol, BESIDE_ROLLS + nth * 3 + part);
        beside_ways(keeps.ways, [roll(0), roll(1), roll(2)])
    };
    let draw = |points: &dyn Fn(u32) -> Option<[f64; 2]>, [first, tries]: [u32; 2], beside, found: &mut Vec<_>| {
        for nth in first..first + tries {
            if found.len() >= dungeons.len() {
                break;
            }
            if let Some(entrance) = points(nth).and_then(|point| stood(point, beside, found)) {
                found.push(entrance);
            }
        }
    };
    let mut fullest: Vec<Entrance> = Vec::with_capacity(dungeons.len());
    if keeps.ways.is_empty() {
        draw(&in_bounds, [0, RING_TRIES], false, &mut fullest);
        return fullest;
    }
    for order in 0..ORDERS {
        let mut found = Vec::with_capacity(dungeons.len());
        draw(&by_ways, [order * TRIES, TRIES], true, &mut found);
        if found.len() > fullest.len() {
            fullest = found;
        }
        if fullest.len() == dungeons.len() {
            return fullest;
        }
    }
    let mut alone = Vec::with_capacity(dungeons.len());
    draw(&in_bounds, [0, RING_TRIES], false, &mut alone);
    draw(&in_bounds, [RING_TRIES, RING_TRIES], false, &mut fullest);
    if alone.len() > fullest.len() { alone } else { fullest }
}

impl Room {
    /// What this room's entrances keep clear of: its boxes, `ring`, `spawns` and its landing zones, `spots` and its
    /// foes' sites and patrol beacons, and its ways, as its node's file set them before its entrances.
    pub(crate) fn keeps<'a>(&'a self, ring: &'a [[f64; 2]], spawns: &[[f64; 2]], spots: &[[f64; 2]]) -> Keeps<'a> {
        let sites = self.foe_sites.iter().map(|site| site.at);
        Keeps {
            blocks: &self.blocks,
            ring,
            landings: spawns.iter().chain(&self.landings).copied().collect(),
            spots: spots.iter().copied().chain(sites).chain(self.beacons.iter().copied()).collect(),
            ways: &self.quests.paths,
            // A mouth held back still stands where it would, so the next keeps clear of it as well.
            laid: self
                .entrances
                .iter()
                .chain(self.unshipped.iter().map(|(mouth, _)| mouth))
                .map(|it| [it.at[0], it.at[1]])
                .collect(),
            toward: None,
        }
    }

    /// A patrol's entrances, its dungeons' in their order, or an Elite Dungeon's node's one; none in any other room.
    #[must_use]
    pub fn entrances(&self) -> &[Entrance] {
        &self.entrances
    }

    /// Lays the mouths of the story missions under this patrol zone after its dungeons' entrances, each drawn as theirs
    /// are from its mission's id, clear of them all: each a cave mouth (its style's), its door a quest place by the
    /// mission's `mouth`, which a guard's kill goal stands at; one whose run is on another region's land stands by the
    /// ring's edge facing that region. A mouth the ground leaves no room for is never laid, and
    /// neither is one after it, so each mouth keeps its number; and one of a mission not yet live, and every one after
    /// it, is held back until the room is a test room (`unshipped`).
    pub(crate) fn lay_mission_mouths(&mut self, node: &str, spots: &[[f64; 2]]) {
        let Some(section) = self.section.clone() else { return };
        let mut held = false;
        for mission in gear::missions::of_node(node) {
            let Some(style) = dungeon::style_of(&mission.style) else { return };
            let dry = |x: f64, y: f64| dry(&self.floor, x, y);
            // A mission run on another region's land is entered by the edge facing there.
            let toward = mission.land.as_deref().and_then(|land| toward(node, land));
            let keeps = Keeps { toward, ..self.keeps(&section.ring, &section.spawns, spots) };
            let Some(mouth) =
                laid(&format!("{node}:{}", mission.id), &[(mission.seed, style)], &self.floor, &dry, &keeps).pop()
            else {
                return;
            };
            let (door, _) = mouth.door();
            let place = gear::quests::Place { name: mission.mouth.clone(), at: door, radius: MOUTH_REACH_M };
            held |= !mission.live && !self.test;
            if held {
                self.unshipped.push((mouth, place));
            } else {
                self.entrances.push(mouth);
                self.quests.places.push(place);
            }
        }
    }

    /// Lays an Elite Dungeon's node's one entrance, drawn as a patrol's are from its id; none for a node that is none.
    pub fn lay_elite_entrance(&mut self, node: &str) {
        let (Some(section), Some(elite)) = (&self.section, crate::elite_laid(node)) else { return };
        let dry = |x: f64, y: f64| dry(&self.floor, x, y);
        let keeps = self.keeps(&section.ring, &section.spawns, &[]);
        self.entrances = laid(node, &[elite], &self.floor, &dry, &keeps);
    }

    /// A new player standing BEFORE_DOOR_M before the door of the entrance numbered `number`, facing away from it, as
    /// they come out of its dungeon, under a hub town's Pathway Gate as they come out of a mission's run begun there
    /// (`pathway.rs`), or at an outpost before its Delve Gate as 0; none when the room has no such entrance or is full.
    pub fn join_at(&mut self, number: usize) -> Option<PlayerId> {
        let ([x, y], facing) = match (self.entrances().get(number), self.pathway_mouth(number)) {
            (Some(entrance), _) => entrance.door(),
            (None, Some(gate)) => gate,
            (None, None) if number == 0 => self.outpost.as_ref()?.gate?,
            (None, None) => return None,
        };
        if self.players.len() >= crate::PLAYERS_MOST {
            return None;
        }
        let (x, y) = (x + libm::sin(facing) * BEFORE_DOOR_M, y - libm::cos(facing) * BEFORE_DOOR_M);
        let body = Body { facing, ..standing_on(&self.floor, &self.blocks, x, y) };
        Some(self.join_standing(body))
    }

    /// Stands a player joined before an entrance at the next spawn instead, as an ordinary join stands them: the
    /// server learns only once their character is kept whether they came out of its dungeon. False for no such player.
    pub fn stand_at_spawn(&mut self, player: PlayerId) -> bool {
        if !self.players.contains_key(&player) {
            return false;
        }
        let body = self.next_spawn();
        self.players.get_mut(&player).is_some_and(|found| {
            found.fighter.body = body;
            true
        })
    }
}

#[cfg(test)]
#[path = "entrance_tests.rs"]
mod entrance_tests;
