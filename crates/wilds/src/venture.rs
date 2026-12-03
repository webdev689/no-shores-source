//! A trip into a region's forest: from its hub's Pathway Gate, one tract after another without end, drawn from the
//! region and the week alone, so every player riding it that week rides the same forest. In each round of as many
//! depths as the forest has tracts, every tract stands once, in an order drawn for the round, and none follows itself
//! across two rounds; a tract's name is one of its own, turning each round it comes round again; and its seed is the
//! week's and the depth's.

use crate::forest::Forest;
use crate::tract::Tract;
use isle::draws::{Draws, mix};

/// A week's forest of a region.
#[derive(Clone, Copy, Debug)]
pub struct Venture {
    pub forest: &'static Forest,
    seed: u64,
}

/// One depth of a trip: how deep (1, the first tract past the gate), its tract's kind (its place in the forest's
/// list), the name it is shown by on arriving, and the seed it is laid from.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Stop {
    pub depth: u32,
    pub kind: usize,
    pub name: String,
    pub seed: u64,
}

/// A text's seed: its bytes folded into one number.
fn named(text: &str) -> u64 {
    text.bytes().fold(0x6578_706c_6f72_6521, |seed, byte| mix(seed, u64::from(byte)))
}

impl Venture {
    /// The forest of `forest` in `week` (`gear::clock::week_of`).
    #[must_use]
    pub fn of(forest: &'static Forest, week: u64) -> Self {
        Venture { forest, seed: mix(named(&format!("explore:{}", forest.region)), week) }
    }

    /// The order the tracts stand in through a round of depths: drawn for the round, its first never the last
    /// round's last.
    fn round(&self, round: u32) -> Vec<usize> {
        let count = self.forest.tracts.len();
        let shuffled = |round: u32| {
            let mut draws = Draws::of(self.seed, u64::from(round));
            let mut order: Vec<usize> = (0..count).collect();
            for at in (1..count).rev() {
                order.swap(at, draws.index(at + 1));
            }
            order
        };
        let mut order = shuffled(round);
        if round > 0 && order.first() == shuffled(round - 1).last() {
            order.swap(0, 1);
        }
        order
    }

    /// The stop at `depth` (1 and on).
    #[must_use]
    pub fn stop(&self, depth: u32) -> Stop {
        let depth = depth.max(1);
        let count = self.forest.tracts.len() as u32;
        let (round, place) = ((depth - 1) / count, (depth - 1) % count);
        let kind = self.round(round)[place as usize];
        let names = &self.forest.tracts[kind].names;
        let turn = Draws::of(self.seed, 0xa000 + kind as u64).index(names.len());
        let name = names[(turn + round as usize) % names.len()].clone();
        Stop { depth, kind, name, seed: mix(self.seed, 0x1_0000 + u64::from(depth)) }
    }

    /// The tract at a stop, laid.
    #[must_use]
    pub fn tract(&self, stop: &Stop) -> Tract {
        Tract::lay(self.forest, &self.forest.tracts[stop.kind], stop.seed)
    }
}
