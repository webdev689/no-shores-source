//! A grid of buckets over the town: each thing put in every bucket its box touches, so what lies near a point is a few
//! lookups, never a scan of everything grown.

use std::collections::HashMap;
use std::hash::{BuildHasherDefault, Hasher};

/// A bucket's side, metres: about a plot's.
const BUCKET_M: f64 = 16.0;

/// FNV-1a over a key's bytes: a bucket's key is two small numbers, and a city looks up hundreds of thousands. What
/// `near` returns is sorted, so the map's order never shows.
#[derive(Debug, Default)]
struct Fnv(u64);

impl Hasher for Fnv {
    fn finish(&self) -> u64 {
        self.0
    }

    fn write(&mut self, bytes: &[u8]) {
        let start = if self.0 == 0 { 0xcbf2_9ce4_8422_2325 } else { self.0 };
        self.0 = bytes.iter().fold(start, |hash, &byte| (hash ^ u64::from(byte)).wrapping_mul(0x100_0000_01b3));
    }
}

#[derive(Debug, Default)]
pub struct Buckets {
    cells: HashMap<(i64, i64), Vec<usize>, BuildHasherDefault<Fnv>>,
}

impl Buckets {
    fn span(low: [f64; 2], high: [f64; 2]) -> impl Iterator<Item = (i64, i64)> {
        let cell = |value: f64| libm::floor(value / BUCKET_M) as i64;
        let (columns, rows) = (cell(low[0])..=cell(high[0]), cell(low[1])..=cell(high[1]));
        rows.flat_map(move |row| columns.clone().map(move |column| (column, row)))
    }

    /// Puts a thing in every bucket its box touches.
    pub fn insert(&mut self, low: [f64; 2], high: [f64; 2], item: usize) {
        for key in Self::span(low, high) {
            self.cells.entry(key).or_default().push(item);
        }
    }

    /// The things in the buckets a box touches, each once, in the order they were put in.
    #[must_use]
    pub fn near(&self, low: [f64; 2], high: [f64; 2]) -> Vec<usize> {
        let mut found: Vec<usize> =
            Self::span(low, high).filter_map(|key| self.cells.get(&key)).flatten().copied().collect();
        found.sort_unstable();
        found.dedup();
        found
    }
}

/// The box round some points.
#[must_use]
pub fn bounds(points: &[[f64; 2]]) -> ([f64; 2], [f64; 2]) {
    let mut low = [f64::INFINITY; 2];
    let mut high = [f64::NEG_INFINITY; 2];
    for point in points {
        for axis in 0..2 {
            low[axis] = low[axis].min(point[axis]);
            high[axis] = high[axis].max(point[axis]);
        }
    }
    (low, high)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_box_finds_what_touches_its_buckets_and_not_what_lies_far_off() {
        let mut buckets = Buckets::default();
        buckets.insert([0.0, 0.0], [40.0, 5.0], 0);
        buckets.insert([200.0, 200.0], [210.0, 210.0], 1);
        buckets.insert([-5.0, -5.0], [1.0, 1.0], 2);
        assert_eq!(buckets.near([30.0, 1.0], [31.0, 2.0]), vec![0]);
        assert_eq!(buckets.near([-1.0, -1.0], [2.0, 2.0]), vec![0, 2]);
        assert!(buckets.near([100.0, 100.0], [101.0, 101.0]).is_empty());
    }
}
