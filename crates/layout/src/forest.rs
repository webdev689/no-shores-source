//! The woods an explore hub's town stands shrouded in, of the trees its climate's nature grows in its groves
//! (`plantings::woods_of`): close on the banks and the rim all round its dell, off every floor as laid (on the level
//! ground where a floor's edge wanders out too), on the banks' ledges and up their rocky risers so their crowns close
//! over the faces, thinning out past its claim's edge into the land round it; and at the foot of the banks along its
//! lanes, clear of its houses, great ones whose crowns reach out over the lanes. Every crown, at its kind's reach,
//! keeps clear of all the town stands, roofs and walls up the banks too, so none grows into one.

use crate::field::{distance, ring_holds};
use crate::paths::off_line;
use crate::plantings::{Planting, woods_of};
use land::exact::{rand01, smooth};
use land::ground::{Ground, WaterAt};
use land::sculpts::Sculpts;

/// How far apart the woods' trees stand, metres: a crown's width, so their crowns close over the banks. Each stands
/// somewhere in its own square of that grid, a share of its side from the square's middle at most.
const TREE_EVERY_M: f64 = 7.0;
const SHAKEN: f64 = 0.8;
/// The share of the grid's squares a tree stands in over the claim, and how far past its edge the woods thin to none,
/// metres: down the banks' outer slopes into the land round them.
const KEPT: f64 = 0.9;
const THIN_M: f64 = 120.0;
/// How far off the dell's floors as laid a tree's foot stands at least, metres: where a floor's edge wanders out, on
/// the level foot of a bank, up its face or on its top; a great tree, off the floor's wandered edge.
const OFF_FLOOR_M: f64 = 2.5;
/// Half the run the ground's slope is read across, metres, and the steepest a great tree stands on: the level foot of
/// a bank, not its riser.
const LEVEL_M: f64 = 0.75;
const STEEPEST: f64 = 0.5;
/// How far apart the great trees stand along a lane, the least floor a lane has to be one (not the gate's wall
/// line), and how much each is grown over its kind.
const GREAT_EVERY_M: f64 = 24.0;
const LANE_HALF_M: f64 = 5.0;
const GREAT_SCALE: f64 = 1.7;
/// How far past a lane's floor's edge its great trees are looked for, metres, and as far again as the floor is half
/// wide, since a wider floor's level edge wanders further out: out to the level foot of the bank beside it.
const GREAT_PAST_M: f64 = 16.0;

/// The ground the woods stand on: the land, carved by the hub's own sculpt.
type Land<'a> = (&'a Ground, &'a Sculpts);

/// The woods round a dell whose floors are capsules `[x1, y1, x2, y2, half]`, in its claim `claim`, on `land`, each
/// crown clear of `standing` (the ground what the town stands covers: west, north, east, south), in a climate of
/// `biome` drawn from `seed`: a planting of each kind its woods hold, and the great trees along its lanes.
#[must_use]
pub fn woods(
    claim: &[[f64; 2]],
    floors: &[[f64; 5]],
    (ground, carved): Land,
    standing: &[[f64; 4]],
    (biome, seed): (Option<&str>, u32),
) -> Vec<Planting> {
    let trees = woods_of(biome);
    let Some(&(commonest, _, reach)) = trees.first() else { return Vec::new() };
    let great_reach = reach * GREAT_SCALE;
    let height = |x: f64, y: f64| ground.height_at(x, y) + carved.raise(x, y, ground.coast.at(x, y));
    let level = |[x, y]: [f64; 2]| {
        let east = height(x + LEVEL_M, y) - height(x - LEVEL_M, y);
        let south = height(x, y + LEVEL_M) - height(x, y - LEVEL_M);
        let most = STEEPEST * 2.0 * LEVEL_M;
        east * east + south * south <= most * most
    };
    // Clear of every piece the town stands by a crown's reach, however far off its floor: its walls run up the banks.
    let clear_of_town = |at: [f64; 2], reach: f64| {
        standing.iter().all(|&[west, north, east, south]| {
            let (across, down) =
                ((west - at[0]).max(at[0] - east).max(0.0), (north - at[1]).max(at[1] - south).max(0.0));
            across * across + down * down > reach * reach
        })
    };
    let stands = |at: [f64; 2], reach: f64, off_floor: f64| {
        off_floor > OFF_FLOOR_M && ground.water_at(at[0], at[1]) == WaterAt::Dry && clear_of_town(at, reach)
    };
    // Off the floors as laid: the woods also stand where a floor's edge wanders out, level ground with nothing on it.
    let off_floors = |at: [f64; 2]| {
        floors
            .iter()
            .map(|&[x1, y1, x2, y2, half]| off_line(at, [x1, y1], [x2, y2]) - half)
            .fold(f64::INFINITY, f64::min)
    };
    let great = great_trees(floors, claim, great_reach, &|at| {
        let off_floor = carved.floor_distance(at[0], at[1]);
        stands(at, great_reach, off_floor) && off_floor < OFF_FLOOR_M + 2.0 && level(at)
    });
    let mut planted: Vec<Vec<[f64; 2]>> = vec![Vec::new(); trees.len()];
    let start = [f64::INFINITY, f64::INFINITY, f64::NEG_INFINITY, f64::NEG_INFINITY];
    let [west, north, east, south] = claim
        .iter()
        .fold(start, |[west, north, east, south], &[x, y]| [west.min(x), north.min(y), east.max(x), south.max(y)]);
    let (columns, rows) =
        (((east - west + 2.0 * THIN_M) / TREE_EVERY_M) as i64, ((south - north + 2.0 * THIN_M) / TREE_EVERY_M) as i64);
    for row in 0..=rows {
        for column in 0..=columns {
            let draw = |salt: i64| rand01(seed, &[column, row, salt]);
            let shake = |salt: i64| (draw(salt) - 0.5) * SHAKEN * TREE_EVERY_M;
            let at = [
                west - THIN_M + (column as f64 + 0.5) * TREE_EVERY_M + shake(1),
                north - THIN_M + (row as f64 + 0.5) * TREE_EVERY_M + shake(2),
            ];
            let past = if ring_holds(claim, at[0], at[1]) { 0.0 } else { off_ring(claim, at) };
            if draw(3) >= KEPT * (1.0 - smooth(0.0, THIN_M, past)) {
                continue;
            }
            if great.iter().any(|&tree| distance(tree, at) < great_reach) {
                continue;
            }
            let pick = draw(4);
            let kind = trees.iter().scan(0.0, |sum, &(_, share, _)| {
                *sum += share;
                Some(*sum)
            });
            let chosen = kind.take_while(|&sum| sum <= pick).count().min(trees.len() - 1);
            if stands(at, trees[chosen].2, off_floors(at)) {
                planted[chosen].push(at);
            }
        }
    }
    let mut woods: Vec<Planting> = trees
        .iter()
        .zip(planted)
        .filter(|(_, points)| !points.is_empty())
        .map(|(&(kind, _, _), points)| Planting { kind: kind.to_owned(), points, scale: None })
        .collect();
    if !great.is_empty() {
        woods.push(Planting { kind: commonest.to_owned(), points: great, scale: Some(GREAT_SCALE) });
    }
    woods
}

/// How far a point lies outside a ring, metres.
fn off_ring(ring: &[[f64; 2]], at: [f64; 2]) -> f64 {
    (0..ring.len()).map(|edge| off_line(at, ring[edge], ring[(edge + 1) % ring.len()])).fold(f64::INFINITY, f64::min)
}

/// The great trees at the foot of the banks along a dell's lanes (each floor run along a line, wide enough to be a
/// lane), either side of it, every `GREAT_EVERY_M` along it: each the first point out from the lane's line, past its
/// floor, that `foot` takes, and none nearer another than its crown spans, each reaching `reach`.
fn great_trees(floors: &[[f64; 5]], claim: &[[f64; 2]], reach: f64, foot: &dyn Fn([f64; 2]) -> bool) -> Vec<[f64; 2]> {
    let mut great: Vec<[f64; 2]> = Vec::new();
    for &[x1, y1, x2, y2, half] in floors {
        let length = distance([x1, y1], [x2, y2]);
        if length < GREAT_EVERY_M || half < LANE_HALF_M {
            continue;
        }
        let (along, across) = ([(x2 - x1) / length, (y2 - y1) / length], [(y1 - y2) / length, (x2 - x1) / length]);
        let count = (length / GREAT_EVERY_M).floor() as u32;
        for step in 0..count {
            let out_along = (f64::from(step) + 0.5) * length / f64::from(count);
            let middle = [x1 + along[0] * out_along, y1 + along[1] * out_along];
            for side in [-1.0, 1.0] {
                let found = (0..((GREAT_PAST_M + half) * 2.0) as u32)
                    .map(|half_metre| half + f64::from(half_metre) * 0.5)
                    .find_map(|out| {
                        let at = [middle[0] + across[0] * side * out, middle[1] + across[1] * side * out];
                        (ring_holds(claim, at[0], at[1]) && foot(at)).then_some(at)
                    });
                if let Some(at) = found.filter(|&at| great.iter().all(|&tree| distance(tree, at) >= reach * 2.0)) {
                    great.push(at);
                }
            }
        }
    }
    great
}

#[cfg(test)]
mod tests {
    use super::*;
    use land::sculpts::Sculpt;

    const CLAIM: [[f64; 2]; 4] = [[600.0, 600.0], [1_000.0, 600.0], [1_000.0, 1_000.0], [600.0, 1_000.0]];
    /// A round square and a lane east from it, and a house standing on the lane's south edge.
    const FLOORS: [[f64; 5]; 2] = [[800.0, 800.0, 800.0, 800.0, 40.0], [840.0, 800.0, 960.0, 800.0, 6.0]];
    const HOUSE: [f64; 4] = [880.0, 799.0, 892.0, 806.0];

    fn woods_round_a_dell() -> Vec<Planting> {
        let land = land::grid::Grid::new(40, 40, 0.0, 0.0, 50.0).like(10.0);
        let coast = land.like(land::relief::COAST_REACH_M);
        let edits = land::edits::Edits::default();
        let ground = Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &edits, 1);
        let sculpt = Sculpt {
            claim: CLAIM.to_vec(),
            floors: FLOORS.to_vec(),
            outcrops: Vec::new(),
            rise: 18.0,
            seed: 7,
            climbs: Vec::new(),
            runs: Vec::new(),
            wings: Vec::new(),
            levels: Vec::new(),
            terraced: false,
            roofed: Vec::new(),
        };
        woods(&CLAIM, &FLOORS, (&ground, &Sculpts::from(vec![sculpt])), &[HOUSE], (Some("temperate-coast"), 7))
    }

    /// How far a kind of the dell's woods reaches.
    fn reach_of(kind: &str) -> f64 {
        woods_of(Some("temperate-coast")).iter().find(|(name, ..)| *name == kind).map_or(0.0, |&(_, _, reach)| reach)
    }

    fn off_floors(at: [f64; 2]) -> f64 {
        FLOORS
            .iter()
            .map(|&[x1, y1, x2, y2, half]| off_line(at, [x1, y1], [x2, y2]) - half)
            .fold(f64::INFINITY, f64::min)
    }

    #[test]
    fn the_woods_are_of_the_trees_its_climate_grows_and_none_stands_on_a_floor_or_crowds_a_house() {
        let woods = woods_round_a_dell();
        let kinds: Vec<&str> = woods.iter().map(|planting| planting.kind.as_str()).collect();
        assert_eq!(kinds, ["oak", "pine", "oak"], "its woods' kinds, then its great trees");
        for planting in &woods {
            let crown = reach_of(&planting.kind) * planting.scale.unwrap_or(1.0);
            for &at in &planting.points {
                assert!(
                    off_floors(at) > OFF_FLOOR_M,
                    "{} at {at:?} stands {:.1} m off a floor",
                    planting.kind,
                    off_floors(at)
                );
                let [west, north, east, south] = HOUSE;
                let (across, down) =
                    ((west - at[0]).max(at[0] - east).max(0.0), (north - at[1]).max(at[1] - south).max(0.0));
                assert!((across * across + down * down).sqrt() > crown, "a crown at {at:?} reaches into the house");
            }
        }
        let (oaks, pines) = (woods[0].points.len() as f64, woods[1].points.len() as f64);
        assert!((oaks / (oaks + pines) - 0.6).abs() < 0.05, "oaks are {oaks} of {} trees", oaks + pines);
    }

    #[test]
    fn the_woods_stand_close_over_the_claim_and_thin_to_none_past_its_edge() {
        let woods = woods_round_a_dell();
        let trees: Vec<[f64; 2]> = woods
            .iter()
            .filter(|planting| planting.scale.is_none())
            .flat_map(|planting| planting.points.clone())
            .collect();
        let past = |at: [f64; 2]| if ring_holds(&CLAIM, at[0], at[1]) { 0.0 } else { off_ring(&CLAIM, at) };
        assert!(trees.iter().all(|&at| past(at) < THIN_M), "none past where the woods thin to none");
        // Trees to a square of the grid, over the claim off the floors, and in bands out from its edge.
        let squares = |area: f64| area / (TREE_EVERY_M * TREE_EVERY_M);
        let banks = trees.iter().filter(|&&at| past(at) == 0.0 && off_floors(at) > 30.0).count() as f64;
        let banks_area = 400.0 * 400.0 - std::f64::consts::PI * 70.0 * 70.0 - 120.0 * 72.0;
        let near = trees.iter().filter(|&&at| past(at) > 0.0 && past(at) <= 30.0).count() as f64;
        let far = trees.iter().filter(|&&at| past(at) > 70.0).count() as f64;
        let band = |from: f64, to: f64| 4.0 * 400.0 * (to - from) + std::f64::consts::PI * (to * to - from * from);
        let (on_banks, close_by, far_off) =
            (banks / squares(banks_area), near / squares(band(0.0, 30.0)), far / squares(band(70.0, THIN_M)));
        assert!(on_banks > 0.8, "a tree in {on_banks:.2} of the squares over the banks");
        assert!(close_by > 0.6 && close_by < on_banks, "{close_by:.2} just past the claim");
        assert!(far_off < 0.15, "{far_off:.2} far past it");
    }

    #[test]
    fn great_trees_stand_either_side_of_a_lane_at_the_foot_of_its_banks_apart_and_clear_of_its_house() {
        let woods = woods_round_a_dell();
        let great = woods.iter().find(|planting| planting.scale == Some(GREAT_SCALE)).expect("great trees");
        let [x1, y1, x2, y2, half] = FLOORS[1];
        let by_lane: Vec<[f64; 2]> = great
            .points
            .iter()
            .copied()
            .filter(|&at| off_line(at, [x1, y1], [x2, y2]) - half < OFF_FLOOR_M + 2.0 + half * 0.35)
            .collect();
        assert!(by_lane.iter().any(|at| at[1] < y1) && by_lane.iter().any(|at| at[1] > y1), "either side: {by_lane:?}");
        for (number, &at) in great.points.iter().enumerate() {
            let spans = reach_of(&great.kind) * GREAT_SCALE;
            assert!(great.points[number + 1..].iter().all(|&other| distance(at, other) >= spans * 2.0));
            assert!(
                woods
                    .iter()
                    .filter(|planting| planting.scale.is_none())
                    .all(|planting| { planting.points.iter().all(|&tree| distance(tree, at) >= spans) }),
                "a tree grows inside the great crown at {at:?}"
            );
        }
    }
}
