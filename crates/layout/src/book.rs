//! What a layout builds with: the models' boxes, which say how much ground each one stands on (the town's plan library,
//! `town::plans_library`, made in memory; the forged `props.json`), and the boxes each prop's drawn shape fills
//! (`parts.json`). The browser hands the same props' texts to its worker, so both read the same numbers.

use serde::Deserialize;
use std::collections::BTreeMap;
use std::sync::OnceLock;

/// A model's box in its own frame (x right, y up, z forward), metres; for a building, its plan and doors too.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct Measure {
    pub min: [f64; 3],
    pub max: [f64; 3],
    /// The plan's grid, columns along x and rows along z, each cell 0.4 m or so.
    #[serde(default)]
    pub grid: Option<[u32; 2]>,
    #[serde(default)]
    pub plan: Vec<Wing>,
    #[serde(default)]
    pub doors: Vec<Door>,
}

/// One wing of a building's plan: its eaves and ridge, the floor it stands on if not the ground (`low`), whether it
/// is outdoor steps or a platform, and its rectangles of grid cells `[column0, row0, column1, row1]`, each with its
/// own top as a fifth number where it steps.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct Wing {
    pub eaves: f64,
    pub ridge: f64,
    #[serde(default)]
    pub low: Option<f64>,
    #[serde(default)]
    pub steps: bool,
    #[serde(default)]
    pub platform: bool,
    pub rects: Vec<Vec<f64>>,
}

/// A door as measured: its top corner over its sill's start, its sill's two corners, and the way out of the building.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
pub struct Door {
    #[serde(rename = "a")]
    pub top: [f64; 3],
    #[serde(rename = "b")]
    pub sill: [f64; 3],
    #[serde(rename = "c")]
    pub sill_end: [f64; 3],
    #[serde(rename = "n")]
    pub out: [f64; 3],
}

/// The models' boxes by id: the town's plans, and the props.
#[derive(Debug, Clone, PartialEq)]
pub struct Book {
    pub buildings: BTreeMap<u32, Measure>,
    pub props: BTreeMap<u32, Measure>,
    /// The boxes of its own frame (low x, y, z, then high) a prop's drawn shape fills, for each prop its box alone
    /// does not keep to.
    pub parts: BTreeMap<u32, Vec<[f64; 6]>>,
}

impl Default for Book {
    /// The town's plans, and no props.
    fn default() -> Self {
        Self { buildings: plans().clone(), props: BTreeMap::new(), parts: BTreeMap::new() }
    }
}

/// The plan library's plans as boxes, read once.
#[must_use]
pub fn plans() -> &'static BTreeMap<u32, Measure> {
    static PLANS: OnceLock<BTreeMap<u32, Measure>> = OnceLock::new();
    PLANS.get_or_init(|| {
        town::plans_library()
            .plans
            .iter()
            .map(|(&id, plan)| {
                let measure = serde_json::to_value(plan).and_then(serde_json::from_value);
                (id, measure.expect("a plan reads as a box"))
            })
            .collect()
    })
}

impl Book {
    /// Reads a forged table's boxes (the town's `plans.json` or `props.json`): every entry's `min` and `max`, by model
    /// id.
    pub fn measures(text: &str) -> Result<BTreeMap<u32, Measure>, String> {
        let table: BTreeMap<String, Measure> =
            serde_json::from_str(text).map_err(|error| format!("a forged table: {error}"))?;
        table
            .into_iter()
            .map(|(id, measure)| id.parse::<u32>().map(|id| (id, measure)).map_err(|_| format!("a model id {id}")))
            .collect()
    }

    /// Reads the props' parts (`parts.json`): each prop's list of boxes, by model id.
    pub fn parts(text: &str) -> Result<BTreeMap<u32, Vec<[f64; 6]>>, String> {
        let table: BTreeMap<String, Vec<[f64; 6]>> =
            serde_json::from_str(text).map_err(|error| format!("the props' parts: {error}"))?;
        table
            .into_iter()
            .map(|(id, parts)| id.parse::<u32>().map(|id| (id, parts)).map_err(|_| format!("a model id {id}")))
            .collect()
    }

    /// A model's box: a building's from the buildings' table, falling back to the props', as the city draws them.
    #[must_use]
    pub fn measure(&self, model: u32, building: bool) -> Option<&Measure> {
        let (first, second) = if building { (&self.buildings, &self.props) } else { (&self.props, &self.buildings) };
        first.get(&model).or_else(|| second.get(&model))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_plans_and_measures_are_read_from_their_tables() {
        let mut book = Book::default();
        let first = town::plan_library::FIRST_PLAN_ID;
        assert_eq!(book.buildings.len(), town::plans_library().plans.len());
        assert!(book.measure(first, true).is_some_and(|measure| !measure.doors.is_empty() && measure.grid.is_some()));
        book.props = Book::measures(r#"{"520": {"min":[-5,0,-3],"max":[5,4,3]}}"#).unwrap();
        assert_eq!(book.measure(520, false).map(|measure| measure.max[0]), Some(5.0));
    }
}
