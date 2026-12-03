//! Stage C: World 2.0's districts, each kind seeded where its rule wants it over the city's surveyed cells, and every
//! point given to the nearest seed, the borders wandering. The town grown on the city's ground (`town::grown`) stands
//! each district's own buildings on its plots.

use crate::Use;
use crate::footprint::{Footprint, Stop};
use crate::grid::{CELL_M, Grid, REACH_CELLS, SIDE_CELLS, index};
use crate::terraces::Footing;
use land::exact::{noise2, rand01};
pub use town::districts::District;

/// How many seeds each kind sows in a city.
const SEEDS: [(District, usize); 6] = [
    (District::Market, 3),
    (District::Noble, 2),
    (District::Temple, 3),
    (District::Guild, 3),
    (District::Harbour, 3),
    (District::Residential, 12),
];

/// The city's district seeds: each kind sown on the surveyed cells its rule scores best, spaced apart.
#[derive(Debug, Clone, PartialEq)]
pub struct Districts {
    seeds: Vec<(District, [f64; 2])>,
    radius: f64,
    seed: u32,
}

impl Districts {
    /// Sows the seeds over the open level cells, scored by how far out each lies, how high it stands over the middle,
    /// how near the avenues (`avenues`, cell centres) and the shore.
    #[must_use]
    pub fn sow(
        grid: &Grid,
        footings: &[Footing],
        uses: &[Use],
        footprint: &Footprint,
        avenues: &[[f64; 2]],
        seed: u32,
    ) -> Self {
        let middle = (REACH_CELLS, REACH_CELLS);
        let centre_level = match footings[index(middle.0, middle.1)] {
            Footing::Level { level } => level,
            _ => 0.0,
        };
        let radius = footprint.rays.iter().map(|ray| ray.reach).fold(CELL_M, f64::max);
        let shore: Vec<[f64; 2]> = footprint
            .rays
            .iter()
            .filter(|ray| ray.stop == Stop::Shore)
            .map(|ray| {
                [footprint.centre[0] + ray.direction[0] * ray.reach, footprint.centre[1] + ray.direction[1] * ray.reach]
            })
            .collect();
        let nearest = |points: &[[f64; 2]], at: [f64; 2]| {
            points
                .iter()
                .map(|point| ((point[0] - at[0]) * (point[0] - at[0]) + (point[1] - at[1]) * (point[1] - at[1])).sqrt())
                .fold(f64::MAX, f64::min)
        };
        let open: Vec<(usize, [f64; 2], f64)> = (0..SIDE_CELLS * SIDE_CELLS)
            .filter_map(|at| match (&uses[at], footings[at]) {
                (Use::Open, Footing::Level { level }) => {
                    Some((at, grid.centre(at % SIDE_CELLS, at / SIDE_CELLS), level))
                }
                _ => None,
            })
            .collect();
        let mut seeds: Vec<(District, [f64; 2])> = Vec::new();
        for (district, count) in SEEDS {
            let score = |&(at, point, level): &(usize, [f64; 2], f64)| {
                let out = ((point[0] - footprint.centre[0]) * (point[0] - footprint.centre[0])
                    + (point[1] - footprint.centre[1]) * (point[1] - footprint.centre[1]))
                    .sqrt()
                    / radius;
                let rise = (level - centre_level) / 40.0;
                match district {
                    District::Market => -out - nearest(avenues, point) / 600.0,
                    District::Noble => rise - out,
                    District::Temple => rise - 0.5 * out,
                    District::Guild => -(out - 0.45).abs() - nearest(avenues, point) / 800.0,
                    District::Harbour => -nearest(&shore, point) / radius,
                    District::Residential => rand01(seed, &[9, at as i64]),
                }
            };
            let mut ranked: Vec<&(usize, [f64; 2], f64)> = open.iter().collect();
            ranked.sort_by(|first, second| score(second).total_cmp(&score(first)).then(first.0.cmp(&second.0)));
            let spacing = radius / 6.0;
            let mut sown = 0;
            for &&(_, point, _) in &ranked {
                if sown == count {
                    break;
                }
                let apart = seeds.iter().all(|(_, seeded)| {
                    ((seeded[0] - point[0]) * (seeded[0] - point[0]) + (seeded[1] - point[1]) * (seeded[1] - point[1]))
                        .sqrt()
                        >= spacing
                });
                if apart {
                    seeds.push((district, point));
                    sown += 1;
                }
            }
        }
        Self { seeds, radius, seed }
    }

    /// The district a point stands in: its nearest seed's, the point first wandered a little, as World 2.0's borders
    /// wander, so no district is straight-edged; residential where nothing was sown.
    #[must_use]
    pub fn at(&self, point: [f64; 2]) -> District {
        let warp = |salt: u32| {
            0.4 * self.radius / 6.0 * noise2(self.seed.wrapping_add(salt), point[0] / 900.0, point[1] / 900.0)
        };
        let (warped_x, warped_y) = (point[0] + warp(3), point[1] + warp(4));
        self.seeds
            .iter()
            .min_by(|first, second| {
                let distance = |seeded: &[f64; 2]| {
                    (seeded[0] - warped_x) * (seeded[0] - warped_x) + (seeded[1] - warped_y) * (seeded[1] - warped_y)
                };
                distance(&first.1).total_cmp(&distance(&second.1))
            })
            .map_or(District::Residential, |seeded| seeded.0)
    }
}
