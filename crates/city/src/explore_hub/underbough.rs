//! Underbough, the hub town of Overlook's region: a villa shrouded in forest, built round a great old oak whose roots
//! run through its square. From the arrival green in the west, West Lane runs east between its houses to Oak Square,
//! where the Mage's stall and the vault's stand with the Hall, the Bough inn with its tables out, and the Post House
//! with the mail counter before it: its only keepers. Gate Lane leaves the square north-east to the Breach's gate, the
//! Sunken Gate, in a hollow of its own whose cliff stands into the bank; Pathway Lane runs east to the Pathway Gate,
//! standing open onto a ride through the forest, and an alley runs south to the Well Green and its cottages. The horse
//! has its stable beside the green. Laid in the oak's frame: metres east and south of it.

use super::gate::{GATE_X, GATE_Y};
use super::houses::{House, house, share_of};
use super::{ExploreHub, moved, polar, ring_bounds, spliced, west_of, with_arm, yards};
use crate::hub::homes::{HomeDoor, STAND_BEFORE_M};
use crate::hub::plants::{Growth, Plant, plants};
use crate::hub::{Laid, stand_at};
use crate::landmarks::turn_toward;
use crate::life::Ways;
use crate::social::{Grain, NamedPlace, Social};
use crate::solids::{Material, Shape, Solid};
use crate::stations::StationKind;
use land::ground::Ground;
use town::grown::{Way, WayKind};

/// The dell's floors, `[x1, y1, x2, y2, half]`: the villa's basin, West Lane, the arrival green, the stable yard and
/// the lane to it, Gate Lane and its foot before the Breach's hollow, the hollow in bands hugging the gate's yard (so
/// the banks close round it and its cliff stands into them), Pathway Lane to the gate, and the wall's line, so the
/// gatehouse and its wall stand on the floor from bank to bank.
pub(crate) const FLOORS: [[f64; 5]; 14] = [
    [0.0, 0.0, 0.0, 0.0, 95.0],
    [-90.0, 0.0, -185.0, 0.0, 16.0],
    [-185.0, 0.0, -185.0, 0.0, 30.0],
    [-150.0, 42.0, -150.0, 42.0, 22.0],
    [-150.0, 0.0, -150.0, 42.0, 10.0],
    [40.0, -40.0, 118.0, -104.0, 11.0],
    [118.0, -104.0, 150.0, -112.0, 11.0],
    [118.0, -170.0, 182.0, -170.0, 6.2],
    [118.0, -158.0, 182.0, -158.0, 6.2],
    [118.0, -146.0, 182.0, -146.0, 6.2],
    [118.0, -134.0, 182.0, -134.0, 6.2],
    [118.0, -122.0, 182.0, -122.0, 6.2],
    [92.0, 10.0, 150.0, 12.0, 10.0],
    [150.0, -16.0, 150.0, 40.0, 4.0],
];
/// The ride out through the Pathway Gate, due east through the forest: its floor, at the land's own height (no pad),
/// running on past the section's end so the eye never sees it stop; how far east of the oak the town's section reaches
/// along it, and how far either side of its middle; and, nearer, how far east it holds only the ride, and how far
/// either side, so no body walks up the dell's banks where they fall away beside the ride and in over their tops.
pub(crate) const RIDE: [f64; 5] = [GATE_X, GATE_Y, 2450.0, GATE_Y, 7.0];
pub(crate) const RIDE_SECTION_M: [f64; 2] = [2150.0, 40.0];
pub(crate) const RIDE_NARROW_M: [f64; 2] = [400.0, 10.0];
/// How far short of the section's end along the ride its end into the forest stands, metres.
const RIDE_END_SHORT_M: f64 = 8.0;
/// How far past the Pathway Gate's line the dell's banks stand before they fall away to the forest, metres, and the
/// wing (`[x1, y1, x2, y2, half]`) carrying them on round the Breach's hollow, which reaches past that line.
const BANKS_PAST_GATE_M: f64 = 10.0;
const HOLLOW_WING: [f64; 5] = [150.0, -150.0, 200.0, -150.0, 50.0];
/// The path down the ride's middle, metres wide.
const RIDE_PATH_M: f64 = 4.0;
/// Where the Breach's gate stands, the middle of its yard's foot: entered from the south off Gate Lane's foot, its
/// cliff across the hollow's north set into the bank.
pub(crate) const BREACH_AT: [f64; 2] = [150.0, -150.0];
/// Oak Square's radius, metres.
pub(crate) const SQUARE_M: f64 = 30.0;
/// Bearings round the oak (degrees from east toward south) of the square's benches and its lamp posts, between the
/// ways that cross it; and how far out each stands.
const BENCHES: [f64; 6] = [22.5, 67.5, 157.5, -157.5, -112.5, -22.5];
const LAMPS: [f64; 8] = [22.5, 67.5, 106.0, 157.5, -157.5, -112.5, -67.5, -22.5];
const BENCH_OUT_M: f64 = 19.5;
const LAMP_OUT_M: f64 = 28.0;
/// Where the keepers stand: the Mage's stall and the vault's (bearing and how far out), and the mail counter.
const MAGE_AT: [f64; 2] = [-135.0, 38.0];
const VAULT_AT: [f64; 2] = [135.0, 37.0];
pub(crate) const MAIL_AT: [f64; 2] = [0.0, 27.0];
/// The lanes' houses: where the lane starts, the way it runs, how far out of its middle the houses' fronts stand, and
/// each house: how far along the lane, its side (1 the lane's left, -1 its right), its width and depth.
type Lane = ([f64; 2], [f64; 2], f64, &'static [[f64; 4]]);
const LANES: [Lane; 3] = [
    (
        [0.0, 0.0],
        [-1.0, 0.0],
        5.0,
        &[
            [40.25, -1.0, 10.5, 9.0],
            [52.75, -1.0, 11.5, 10.0],
            [63.9, -1.0, 8.2, 8.0],
            [76.5, -1.0, 13.0, 9.5],
            [89.0, -1.0, 9.0, 8.5],
            [101.0, -1.0, 11.0, 9.0],
            [112.5, -1.0, 9.0, 8.5],
            [40.5, 1.0, 11.0, 9.0],
            [51.75, 1.0, 8.5, 8.5],
            [80.5, 1.0, 13.0, 9.5],
            [92.75, 1.0, 8.5, 8.0],
            [104.0, 1.0, 11.0, 9.0],
            [115.0, 1.0, 8.0, 8.0],
        ],
    ),
    (
        [40.0, -40.0],
        [0.7731, -0.6343],
        4.5,
        &[[8.0, 1.0, 10.0, 9.0], [21.0, 1.0, 11.0, 9.0], [9.0, -1.0, 9.0, 8.0], [21.5, -1.0, 10.0, 8.5]],
    ),
    (
        [30.0, 0.0],
        [0.9872, 0.1592],
        4.5,
        &[[30.0, 1.0, 11.0, 9.0], [44.0, 1.0, 10.0, 8.5], [28.0, -1.0, 10.0, 9.0], [41.0, -1.0, 9.0, 8.0]],
    ),
];
/// Houses round the square facing the oak, between its lanes: bearing, how far out, width and depth.
const ROUND_SQUARE: [[f64; 4]; 4] =
    [[-112.5, 45.0, 10.0, 9.0], [-67.5, 45.0, 10.0, 9.0], [-20.0, 42.0, 10.0, 9.0], [18.0, 43.0, 9.0, 8.0]];
/// The Well Green: its well, and its cottages round its lawn facing it (their middles, width and depth).
pub(crate) const WELL_AT: [f64; 2] = [0.0, 70.0];
const COTTAGES: [[f64; 4]; 5] = [
    [-20.5, 67.0, 8.5, 7.0],
    [-15.5, 84.0, 8.0, 7.0],
    [1.5, 89.5, 9.0, 7.0],
    [17.5, 83.5, 8.0, 7.0],
    [21.0, 66.5, 9.0, 7.0],
];
/// Trees over the lanes' edges and round the greens, where they stand clear of every way: West Lane's west end, the
/// arrival green, the stable yard, Pathway Lane to the gate, and Gate Lane past its houses: each where it stands and
/// how much it is grown over the world's own tree.
pub(crate) const TREES: [[f64; 3]; 31] = [
    [-124.9, -7.5, 1.3],
    [-129.0, 7.8, 1.5],
    [-136.0, -8.2, 1.4],
    [-141.0, 8.0, 1.2],
    [-147.0, -7.6, 1.6],
    [-158.0, -8.4, 1.3],
    [-160.0, 8.6, 1.4],
    [-173.0, -21.0, 1.5],
    [-190.0, -24.0, 1.3],
    [-205.0, -15.0, 1.6],
    [-209.0, 6.0, 1.4],
    [-199.0, 20.0, 1.5],
    [-182.0, 24.5, 1.3],
    [-165.0, 32.0, 1.3],
    [-135.5, 31.0, 1.2],
    [-164.0, 56.0, 1.5],
    [98.0, 3.0, 1.4],
    [104.0, 18.0, 1.6],
    [112.0, 4.0, 1.3],
    [121.0, 18.5, 1.5],
    [128.0, 4.6, 1.4],
    [136.0, 18.8, 1.3],
    [136.4, 3.6, 1.5],
    [65.8, -68.9, 1.3],
    [76.5, -60.1, 1.5],
    [72.9, -77.1, 1.4],
    [88.8, -70.4, 1.3],
    [86.2, -87.7, 1.6],
    [102.2, -80.8, 1.4],
    [99.5, -98.3, 1.5],
    [115.9, -92.5, 1.3],
];
/// How far a town tree's crown reaches from its trunk, metres, at the world's own size: the largest oak the land draws
/// (the town's trees are its climate's commonest), as far as the woods keep theirs from the town (`layout`'s woods
/// give an oak 5.5 m; a room test holds this to it).
pub const CROWN_M: f64 = 5.5;
/// How high a town tree's lowest leaves hang, metres, at the world's own size, on the smallest oak the land draws: a
/// lamp's head stands under a lane tree's, a house's eaves and the gatehouse rise into them.
pub(crate) const LEAVES_FROM_M: f64 = 3.7;
/// The places as the held map names them, at their middles.
const AREAS: [(&str, f64, f64); 9] = [
    ("Oak Square", 0.0, 0.0),
    ("West Lane", -78.0, 0.0),
    ("The Green", -185.0, 0.0),
    ("Stable Yard", -150.0, 38.0),
    ("Well Green", 0.0, 70.0),
    ("Gate Lane", 70.0, -64.0),
    ("Pathway Gate", 140.0, 12.0),
    ("The Sunken Gate", BREACH_AT[0], BREACH_AT[1]),
    ("The Bough's Yard", 24.0, 24.0),
];

/// Underbough on the node drawn with `ring` and `spawns`: laid round the middle of its ring's bounds, on the ground's
/// level there.
pub(super) fn underbough(ground: &Ground, ring: &[[f64; 2]], spawns: &[[f64; 2]]) -> ExploreHub {
    let bounds = ring_bounds(ring);
    let origin = [(bounds[0] + bounds[2]) / 2.0, (bounds[1] + bounds[3]) / 2.0];
    let level = ground.height_at(origin[0], origin[1]);
    let mut laid = Laid::default();
    let mut grown = Vec::new();
    let (mut ways, mut verges) = lanes(level, &mut laid);
    square(level, &mut laid);
    super::oak::oak(level, &mut laid.solids, &mut grown);
    laid.piece(stand_at("breach-gate", "way", BREACH_AT, level, [0.0, 1.0]));
    let houses = houses();
    for each in &houses {
        laid.solids.extend(house(each, level));
    }
    yards::dress(level, &houses, &mut laid);
    let (walked, posts) = super::underbough_folk::life(&laid);
    grown.extend(plants(&laid.solids));
    grown.extend(trees(level, &houses, &walked, &laid.solids, &grown));
    let mut social = Social {
        bounds,
        level,
        ring: ring.to_vec(),
        spawns: spawns.to_vec(),
        solids: laid.solids,
        stations: laid.stations,
        board: None,
        visitor_spots: Vec::new(),
        ways: walked,
        posts,
        moorings: Vec::new(),
        plants: grown,
        areas: AREAS.iter().map(|&(name, x, y)| NamedPlace { name: name.to_owned(), at: [x, y] }).collect(),
        grains: laid.grains,
        homes: home_doors(&houses),
    };
    let (mut floors, mut rides) = (FLOORS.to_vec(), vec![RIDE]);
    moved(&mut social, (&mut floors, &mut rides), (&mut ways, &mut verges), origin);
    let ([reach, half], [narrow_to, narrow], cut) = (RIDE_SECTION_M, RIDE_NARROW_M, GATE_X + BANKS_PAST_GATE_M);
    let claim = west_of(ring, origin[0] + cut);
    let [x1, y1, x2, y2, wide] = HOLLOW_WING;
    let wings = vec![[x1 + origin[0], y1 + origin[1], x2 + origin[0], y2 + origin[1], wide]];
    // Past the cut, the hollow's yard to its wing's end, then the ride's arm.
    let past = [
        [cut, y1 - wide],
        [x2, y1 - wide],
        [x2, y1 + wide],
        [cut, y1 + wide],
        [cut, GATE_Y - narrow],
        [narrow_to, GATE_Y - narrow],
        [narrow_to, GATE_Y - half],
        [reach, GATE_Y - half],
        [reach, GATE_Y + half],
        [narrow_to, GATE_Y + half],
        [narrow_to, GATE_Y + narrow],
        [cut, GATE_Y + narrow],
    ]
    .map(|[x, y]| [x + origin[0], y + origin[1]]);
    let section = spliced(&claim, &past);
    let wooded = with_arm(ring, origin[1] + GATE_Y, half, origin[0] + RIDE[2]);
    let forest = [origin[0] + reach - RIDE_END_SHORT_M, origin[1] + GATE_Y];
    // The ride runs due east, so the way into the town through the gate is due west.
    let pathway = [origin[0] + GATE_X, origin[1] + GATE_Y, -core::f64::consts::FRAC_PI_2];
    ExploreHub { social, floors, rides, claim, wings, section, wooded, ways, verges, forest, pathway }
}

/// Every house of the town: West Lane's and the other lanes', those round the square, the Hall, the Bough, the Post
/// House, the alley's, and the Well Green's cottages.
pub(crate) fn houses() -> Vec<House> {
    let mut houses = Vec::new();
    for (start, way, front, placed) in LANES {
        for &[along, side, wide, deep] in placed {
            let normal = [way[1] * side, -way[0] * side];
            let out = front + share_of([along, side], 11) * 0.6 + deep / 2.0;
            let at = [start[0] + way[0] * along + normal[0] * out, start[1] + way[1] * along + normal[1] * out];
            houses.push(House::varied(at, [-normal[0], -normal[1]], wide, deep));
        }
    }
    for [bearing, out, wide, deep] in ROUND_SQUARE {
        houses.push(House::varied(polar(out, bearing), polar(1.0, bearing + 180.0), wide, deep));
    }
    let hall = House::varied([0.0, -44.0], [0.0, 1.0], 18.0, 12.0);
    houses.push(House { storeys: 2, gable_front: true, door: 0.0, stone_ground: true, thatched: false, ..hall });
    let inn = House::varied(polar(45.0, 45.0), polar(1.0, 225.0), 16.0, 11.0);
    let stack = Some(4.3);
    houses.push(House { storeys: 2, gable_front: false, door: 0.0, thatched: false, flower_boxes: true, stack, ..inn });
    let post = House::varied([0.0, 41.0], [0.0, -1.0], 13.0, 9.0);
    houses.push(House { storeys: 2, gable_front: false, door: 3.0, thatched: false, ..post });
    houses.push(House::varied([-19.5, 42.0], [1.0, 0.0], 9.0, 8.0));
    for [x, y, wide, deep] in COTTAGES {
        let toward = [WELL_AT[0] - x, WELL_AT[1] - y];
        let long = libm::hypot(toward[0], toward[1]);
        let cottage = House::varied([x, y], [toward[0] / long, toward[1] / long], wide, deep);
        houses.push(House { storeys: 1, door: 0.0, ..cottage });
    }
    houses
}

/// The Hall, the Bough and the Post House, in `houses()`'s order: after the lanes' and the square's.
const NAMED: [&str; 3] = ["hall", "inn", "post"];
fn named_from() -> usize {
    LANES.iter().map(|lane| lane.3.len()).sum::<usize>() + ROUND_SQUARE.len()
}

pub(crate) fn named_house(houses: &[House], name: &str) -> House {
    houses[named_from() + NAMED.iter().position(|own| *own == name).unwrap_or(0)]
}

/// The houses a player may buy, in `houses()`'s order: every one but the Hall, the Bough and the Post House.
pub(crate) fn for_sale(houses: &[House]) -> Vec<House> {
    let named = named_from()..named_from() + NAMED.len();
    houses.iter().enumerate().filter(|(nth, _)| !named.contains(nth)).map(|(_, house)| *house).collect()
}

/// Each house for sale by its door, as Overlook's homes are (`hub::homes`), numbered `villa-1` on: the middle of its
/// door's foot on its front, where one stands before it, and the way they face to it.
fn home_doors(houses: &[House]) -> Vec<HomeDoor> {
    let doors = for_sale(houses).into_iter().zip(1..).map(|(house, number)| {
        let door = house.point(house.door, house.deep / 2.0);
        let long = libm::hypot(house.facing[0], house.facing[1]);
        let out = [house.facing[0] / long, house.facing[1] / long];
        HomeDoor {
            key: format!("villa-{number}"),
            door,
            stand: [door[0] + out[0] * STAND_BEFORE_M, door[1] + out[1] * STAND_BEFORE_M],
            facing: libm::atan2(-out[0], out[1]),
        }
    });
    doors.collect()
}

/// A lane's flagstones from `from` to `to`, `wide` across, each with its grain running along it, in pieces short
/// enough that the city's drawing a few centimetres nearer than it stands bends none.
pub(crate) fn strip(laid: &mut Laid, level: f64, (from, to): ([f64; 2], [f64; 2]), wide: f64) {
    let along = [to[0] - from[0], to[1] - from[1]];
    let long = libm::hypot(along[0], along[1]);
    let pieces = (long / 4.0).ceil().max(1.0);
    let turn = turn_toward([along[0] / long, along[1] / long]);
    for piece in 0..pieces as u32 {
        let share = (f64::from(piece) + 0.5) / pieces;
        let middle = [from[0] + along[0] * share, from[1] + along[1] * share, level];
        let grain =
            Grain { solid: laid.solids.len(), turn: turn.rem_euclid(std::f64::consts::PI), middle: from, width: wide };
        laid.grains.push(grain);
        laid.solids
            .push(Solid::upright(Shape::Block, middle, [wide, long / pieces, 0.06], Material::Path).turned(turn));
    }
}

/// A round of ground at `at`, `radius` across, standing `high` over the level.
pub(crate) fn round(at: [f64; 2], level: f64, radius: f64, high: f64, material: Material) -> Solid {
    let disc = Shape::Column { sides: 48, top: 1.0 };
    Solid::upright(disc, [at[0], at[1], level], [2.0 * radius, 2.0 * radius, high], material)
}

/// The flagstone walks, each its turns and its width: West Lane, Gate Lane, Pathway Lane to the gate, the alley to the
/// Well Green, and the Hall's walk.
pub(crate) const WALKS: [(&[[f64; 2]], f64); 5] = [
    (&[[-29.6, 0.0], [-160.0, 0.0]], 7.0),
    (&[[20.9, -20.9], [40.0, -40.0], [122.0, -107.3], [150.0, -114.5]], 5.0),
    (&[[29.6, 0.0], [92.0, 10.0], [GATE_X + 3.0, GATE_Y]], 5.0),
    (&[[-10.5, 27.8], [-10.5, 50.0], [-4.5, 59.0], [-1.2, 63.8]], 3.2),
    (&[[0.0, -29.8], [0.0, -36.0]], 3.0),
];

/// The town's trodden earth, each its turns and its width: the path down the ride from the gate's far mouth, the
/// stable's lane and its yard (a round, its one point twice), and the smiths' yard, its far end short so its round end
/// keeps to the yard.
const EARTH: [(&[[f64; 2]], f64); 4] = [
    (&[[GATE_X + 3.0, GATE_Y], [RIDE[2], GATE_Y]], RIDE_PATH_M),
    (&[[-150.0, 3.6], [-150.0, 38.0]], 4.0),
    (&[[-150.0, 38.0], [-150.0, 38.0]], 24.0),
    (&[[-65.25, 3.6], [-65.25, 15.75]], 15.5),
];

/// How far trodden earth spreads from the flagstones' sides and the square's rim into the grass, metres.
pub(crate) const VERGE_M: f64 = 1.4;

/// The lanes laid as flagstones, a round at each bend; the Well Green's lawn and the paving round its well; the
/// Bough's flagged yard before its door, from the square's rim. Returns the town's earth paths and yards, painted on
/// the ground as a village's lanes are, and the trodden earth fraying from its flagstones and the square's rim.
fn lanes(level: f64, laid: &mut Laid) -> (Vec<Way>, Vec<Way>) {
    let path = Material::Path;
    for (points, wide) in WALKS {
        for pair in points.windows(2) {
            strip(laid, level, (pair[0], pair[1]), wide);
        }
        // A bend's round runs its flagstones on as the way into it runs.
        for pair in points.windows(2).take(points.len() - 2) {
            let along = [pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]];
            let turn = turn_toward([along[0], along[1]]).rem_euclid(std::f64::consts::PI);
            laid.grains.push(Grain { solid: laid.solids.len(), turn, middle: pair[0], width: wide });
            laid.solids.push(round(pair[1], level, wide / 2.0, 0.065, path));
        }
    }
    laid.solids.push(round(WELL_AT, level, 13.0, 0.04, Material::Lawn));
    laid.grains.push(Grain { solid: laid.solids.len(), turn: 0.0, middle: WELL_AT, width: 13.0 });
    laid.solids.push(round(WELL_AT, level, 6.5, 0.07, Material::Paving));
    let (yard_from, yard_to, yard_wide) = (polar(29.1, 45.0), polar(39.6, 45.0), 19.0);
    strip(laid, level, (yard_from, yard_to), yard_wide);
    let way = |points: &[[f64; 2]], width: f64| Way {
        kind: WayKind::Lane,
        width,
        points: points.iter().map(|&[x, y]| [x, y, level]).collect(),
    };
    let earth = EARTH.iter().map(|&(points, wide)| way(points, wide)).collect();
    let mut verges: Vec<Way> = WALKS.iter().map(|&(points, wide)| way(points, wide + 2.0 * VERGE_M)).collect();
    // The yard's verge stops short of the door by as far as its round end reaches past the yard's far corners.
    let (half, reach) = (yard_wide / 2.0, yard_wide / 2.0 + VERGE_M);
    let short = polar(39.6 - (reach * reach - half * half).sqrt(), 45.0);
    verges.push(way(&[yard_from, short], yard_wide + 2.0 * VERGE_M));
    let rim: Vec<[f64; 2]> = (0..=48).map(|step| polar(SQUARE_M, f64::from(step) * 7.5)).collect();
    verges.push(way(&rim, 2.0 * VERGE_M));
    (earth, verges)
}

/// Oak Square: its paving, benches facing the oak, lamp posts round its rim, the Mage's stall and the vault's facing
/// the oak each with its sign and a potted tree either side, and the mail counter before the Post House.
fn square(level: f64, laid: &mut Laid) {
    let disc = Shape::Column { sides: 64, top: 1.0 };
    laid.grains.push(Grain { solid: laid.solids.len(), turn: 0.0, middle: [0.0, 0.0], width: 2.0 * SQUARE_M });
    let size = [2.0 * SQUARE_M, 2.0 * SQUARE_M, 0.28];
    laid.solids.push(Solid::upright(disc, [0.0, 0.0, level - 0.25], size, Material::Paving));
    let inward = |bearing: f64| polar(1.0, bearing + 180.0);
    for bearing in BENCHES {
        laid.piece(stand_at("bench", "front", polar(BENCH_OUT_M, bearing), level, inward(bearing)));
    }
    for bearing in LAMPS {
        laid.piece(stand_at("lamp-post", "front", polar(LAMP_OUT_M, bearing), level, inward(bearing)));
    }
    for (kind, name, [bearing, out], [half_wide, half_deep]) in [
        (StationKind::Mage, "stall-mage", MAGE_AT, [5.25, 4.3]),
        (StationKind::Vault, "stall-vault", VAULT_AT, [3.7, 3.2]),
    ] {
        laid.stall(kind, stand_at(name, "counter", polar(out, bearing), level, inward(bearing)));
        let front = polar(out - half_deep + 0.7, bearing);
        let across = polar(1.0, bearing + 90.0);
        for side in [-1.0, 1.0] {
            let at = [front[0] + across[0] * side * (half_wide + 1.1), front[1] + across[1] * side * (half_wide + 1.1)];
            laid.piece(stand_at("potted-tree", "front", at, level, inward(bearing)));
        }
    }
    crate::hub::adorn::signs(laid);
    let (mail, pieces) = crate::mail::mail_counter(MAIL_AT, level, [0.0, -1.0]);
    laid.solids.extend(pieces);
    laid.stations.push(mail);
}

/// Whether a point stands on the town's floors, `margin` in from their edges.
pub(crate) fn on_floor(point: [f64; 2], margin: f64) -> bool {
    FLOORS.iter().any(|&[x1, y1, x2, y2, half]| {
        crate::hub::dress::point_to_segment(point, [[x1, y1], [x2, y2]]) <= half - margin
    })
}

/// The town's trees and bushes, clear of every way, house and piece: those over the lanes and greens, garden trees
/// behind each house where there is room, and a bush either side of each door.
fn trees(level: f64, houses: &[House], ways: &Ways, solids: &[Solid], grown: &[Plant]) -> Vec<Plant> {
    let links: Vec<[[f64; 2]; 2]> =
        ways.links.iter().map(|&[one, two]| [ways.points[one as usize].at, ways.points[two as usize].at]).collect();
    // Each solid's footprint, whether it stands low enough to meet a bush (not a roof or an eave over one), and how far
    // over the town it rises.
    let boxes: Vec<([f64; 4], bool, f64)> = solids
        .iter()
        .filter(|solid| !matches!(solid.material, Material::Paving | Material::Path | Material::Lawn | Material::Earth))
        .filter(|solid| !matches!(solid.shape, Shape::Module { group, .. } if group > 0))
        .map(|solid| {
            let [west, north, east, south, bottom, top] = solid.bounds();
            ([west, north, east, south], bottom < level + 1.2, top - level)
        })
        .collect();
    let mut planted: Vec<Plant> = Vec::new();
    let try_plant = |growth: Growth, at: [f64; 2], scale: f64, planted: &mut Vec<Plant>| {
        let (from_way, apart) = if growth == Growth::Tree { (3.0, 5.5) } else { (1.6, 1.0) };
        let clear = on_floor(at, if growth == Growth::Tree { 2.0 } else { 0.5 })
            && links.iter().all(|&link| crate::hub::dress::point_to_segment(at, link) > from_way)
            && boxes.iter().filter(|(_, low, _)| growth == Growth::Tree || *low).all(
                |&([west, north, east, south], _, rises)| {
                    // A tree's crown keeps clear of what rises into its leaves, as its trunk does of the rest.
                    let reach =
                        if growth == Growth::Tree && rises > LEAVES_FROM_M * scale { CROWN_M * scale } else { 0.4 };
                    let across = (west - at[0]).max(at[0] - east).max(0.0);
                    libm::hypot(across, (north - at[1]).max(at[1] - south).max(0.0)) >= reach
                },
            )
            && grown
                .iter()
                .chain(planted.iter())
                .all(|plant| plant.growth != growth || libm::hypot(plant.at[0] - at[0], plant.at[1] - at[1]) > apart);
        if clear {
            let turn = share_of(at, 21) * std::f64::consts::TAU;
            planted.push(Plant { growth, at: [at[0], at[1], level], turn, scale });
        }
    };
    for [x, y, scale] in TREES {
        try_plant(Growth::Tree, [x, y], scale, &mut planted);
    }
    for each in houses {
        for (along, out) in [(-0.3, 7.5), (0.3, 7.5), (-0.45, 11.5), (0.45, 11.5), (0.0, 14.0)] {
            let at = each.point(along * each.wide, -each.deep / 2.0 - out);
            try_plant(Growth::Tree, at, 0.85 + share_of(at, 22) * 0.45, &mut planted);
        }
        for side in [-1.0, 1.0] {
            let at = each.point(each.door + side * 1.5, each.deep / 2.0 + 0.6);
            try_plant(Growth::Bush, at, 0.35 + share_of(at, 23) * 0.2, &mut planted);
        }
    }
    planted
}
