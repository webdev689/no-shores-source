//! Charts that lead to buried caches, as Sea of Thieves' treasure maps do: each names its island by the seed it is
//! built from, the place at sea it stands (set by the sea once the chart reaches it), and whether it lies, as old maps
//! do. A character holds `CHARTS_MOST`; one found past them goes to the mail, as found loot does. Where a chart is
//! found is the room's (`room::isle_charts`); the island stands, and is dug, at sea and ashore.

use crate::character::Character;
use crate::mail::{Posted, Source};
use serde::{Deserialize, Serialize};

/// How many charts a character holds at once.
pub const CHARTS_MOST: usize = 3;
/// How many storehouses' hoards a character keeps as opened, the latest: far more than stand in ten minutes' fading,
/// so none opens twice, kept apart from the 16 islands' scavenged wrecks.
pub const HOARDS_KEPT: usize = 256;

/// Whether a chart tells true: its island stands with a cache buried at its mark, or it is wrong, marking an island
/// that is not there, or a spot where nothing is buried.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Truth {
    True,
    NoIsland,
    NothingBuried,
}

/// A chart: the seed its island is built from, whether it tells true, and where at sea it marks, to the whole metre;
/// none until the sea has set it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
pub struct Chart {
    pub seed: u64,
    pub truth: Truth,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub at: Option<[i64; 2]>,
}

impl Character {
    /// Takes a chart found: held, or with `CHARTS_MOST` held already, posted as found loot is. A chart of a seed held
    /// already is the same chart, kept once. Whether it was held.
    pub fn take_chart(&mut self, chart: Chart) -> bool {
        if self.charts.iter().any(|held| held.seed == chart.seed) {
            return true;
        }
        if self.charts.len() >= CHARTS_MOST {
            self.post(Source::Chart, Posted::Chart(chart));
            return false;
        }
        self.charts.push(chart);
        true
    }

    /// Whether they opened the hoard of the storehouse of `seed`.
    #[must_use]
    pub fn opened_hoard(&self, seed: u64) -> bool {
        self.hoards.contains(&seed)
    }

    /// Notes the hoard of the storehouse of `seed` opened, the latest `HOARDS_KEPT` kept.
    pub fn open_hoard(&mut self, seed: u64) {
        if !self.opened_hoard(seed) {
            self.hoards.push(seed);
        }
        let over = self.hoards.len().saturating_sub(HOARDS_KEPT);
        self.hoards.drain(..over);
    }

    /// The chart of an island's seed, if held.
    #[must_use]
    pub fn chart_of(&self, seed: u64) -> Option<&Chart> {
        self.charts.iter().find(|chart| chart.seed == seed)
    }

    /// Spends the chart of an island's seed: dug, or found wrong. Whether one was held.
    pub fn spend_chart(&mut self, seed: u64) -> bool {
        let held = self.charts.len();
        self.charts.retain(|chart| chart.seed != seed);
        self.charts.len() < held
    }
}
