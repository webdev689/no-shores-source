//! A hub town's forest as written by hand (`content/explore/`): the hub its trips set out from, its climate, the kit
//! its rocks and cliffs come from, and its tracts, each one's trail, floors, rises, walls, cliffs, stacks and trees, in
//! the tract's own frame (metres from its middle, x east, y south, its trail running west to east).

use isle::catalog::{Role, catalog};
use serde::Deserialize;
use std::sync::OnceLock;

/// One handcrafted block of the forest, as written: laid anew each week by `Tract::lay`.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TractKind {
    pub key: String,
    /// The names it is shown by on arriving, one drawn each time it is laid.
    pub names: Vec<String>,
    /// The trail ridden through it, from its way in in the west to its way on in the east: each turn's x, y and the
    /// ground's height there, metres.
    pub trail: Vec<[f64; 3]>,
    /// How far either side of the trail's line nothing stands in a rider's way, metres.
    pub trail_half: f64,
    /// How far either side of the trail its floor runs where its floor follows the trail; 0 where its floors are
    /// written apart from it.
    #[serde(default)]
    pub trail_floor: f64,
    /// Its floors, each a capsule `[x1, y1, x2, y2, half]` (a disc where its ends meet), besides the trail's own.
    pub floors: Vec<[f64; 5]>,
    /// The ground's height away from the trail, each `[x, y, height]`.
    pub rises: Vec<[f64; 3]>,
    /// How high its walls rise over its floor, least and most, metres.
    pub wall: [f64; 2],
    /// Where cliffs face its walls: each a stretch of its trail (from and to, shares of the trail's length) and the
    /// side they stand on (-1 the left hand riding on, 1 the right).
    pub cliffs: Vec<[f64; 3]>,
    /// Stacks of rock standing on its floor, each `[x, y, scale]`.
    pub stacks: Vec<[f64; 3]>,
    /// How many outcrops of rock stand on its floor.
    pub outcrops: usize,
    /// Its elders, the greatest trees, each standing alone where written: `[x, y, scale]`.
    pub elders: Vec<[f64; 3]>,
    /// How far apart its great trees, its other trees and its ferns stand, metres.
    pub great_every: f64,
    pub trees_every: f64,
    pub ferns_every: f64,
    /// The share of the trees its banks hold that stand on its floor: an open glade's few, a stand's all.
    pub floor_trees: f64,
    /// Its set pieces, each standing where written: a village's houses, its well and its chapel.
    #[serde(default)]
    pub pieces: Vec<Piece>,
    /// The caves its trail runs through.
    #[serde(default)]
    pub caves: Vec<Cave>,
}

/// A set piece as written: an island module of the wilds' kit by name, where the middle of its base stands, and the
/// bearing its front faces, degrees clockwise from north.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Piece {
    pub module: String,
    pub at: [f64; 2],
    pub facing: f64,
}

/// A cave the trail runs through, after Skyrim's: the stretch of the trail it roofs over, from and to, shares of the
/// trail's length, and the shares along it where it opens into a chamber.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cave {
    pub from: f64,
    pub to: f64,
    #[serde(default)]
    pub chambers: Vec<f64>,
}

/// A hub town's forest: the wilderness past its Pathway Gate.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Forest {
    /// The node id of the hub town its trips set out from (`content/world/regions.json`), which keys it and seeds its
    /// weeks.
    pub hub: String,
    /// The climate its plants are drawn in, as the land's nature names it.
    pub climate: String,
    /// The islands' kit its rocks, cliffs and stacks come from.
    pub kit: String,
    /// The height over the sea its tracts' heights are written from, metres: their floors stand clear of the shore
    /// the islands' drawing paints on ground under 3 m.
    pub level: f64,
    pub tracts: Vec<TractKind>,
}

/// Every hub's forest file.
const FILES: [&str; 1] = [include_str!("../../../content/explore/beacon-shore.json")];
/// The closest its trees, ferns and great trees stand, metres: any closer and a tract's grid of them runs to millions.
const NEAREST_EVERY_M: f64 = 2.0;
/// The fewest tracts a forest holds: with two, a round's order could not change without one following itself.
const FEWEST_TRACTS: usize = 3;
/// The roles of its kit the dressing stands: a kit without one of them lays a tract with none.
const DRESSED: [Role; 7] =
    [Role::Tree, Role::Cliff, Role::Stack, Role::Outcrop, Role::Boulder, Role::Shrub, Role::Grass];

/// A forest read from its file, checked for what laying it needs.
pub(crate) fn read(text: &str) -> Result<Forest, String> {
    let forest: Forest = serde_json::from_str(text).map_err(|error| error.to_string())?;
    let book = catalog();
    if let Some(role) = DRESSED.iter().find(|&&role| book.of(&forest.kit, role).is_empty()) {
        return Err(format!("{}: kit {} holds no {role:?} module", forest.hub, forest.kit));
    }
    for (number, tract) in forest.tracts.iter().enumerate() {
        let named = format!("{}: {}", forest.hub, tract.key);
        if forest.tracts[..number].iter().any(|other| other.key == tract.key) {
            return Err(format!("{named}: a key of its own"));
        }
        let runs = tract.trail.windows(2).map(|pair| libm::hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]));
        if tract.trail.len() < 2
            || runs.clone().any(|run| run.is_nan() || run <= 0.0)
            || !tract.trail_half.is_finite()
            || tract.trail_half <= 0.0
        {
            return Err(format!("{named}: a trail of two turns at least, each apart, keeping its breadth clear"));
        }
        if tract.names.is_empty() {
            return Err(format!("{named}: a name at least"));
        }
        let spaced =
            [tract.great_every, tract.trees_every, tract.ferns_every].iter().all(|&every| every >= NEAREST_EVERY_M);
        if !tract.wall.iter().all(|wall| wall.is_finite()) || tract.wall[0] > tract.wall[1] || !spaced {
            return Err(format!(
                "{named}: walls least to most, and trees and ferns {NEAREST_EVERY_M} m apart at least"
            ));
        }
        if let Some(piece) = tract.pieces.iter().find(|piece| book.number(&piece.module).is_none()) {
            return Err(format!("{named}: no island module {}", piece.module));
        }
        let length: f64 = runs.sum();
        if let Some(fault) = tract.caves.iter().find_map(|cave| crate::dress::cave_fault(cave, length)) {
            return Err(format!("{named}: {fault}"));
        }
    }
    if !forest.level.is_finite() || forest.level < 0.0 {
        return Err(format!("{}: a level over the sea", forest.hub));
    }
    if forest.tracts.len() < FEWEST_TRACTS {
        return Err(format!("{}: {FEWEST_TRACTS} tracts at least, so no tract follows itself", forest.hub));
    }
    Ok(forest)
}

/// Every hub's forest.
///
/// # Panics
/// Only if a file in content/explore is not the shape this reads, which the crate's tests catch first.
#[must_use]
pub fn forests() -> &'static [Forest] {
    static FORESTS: OnceLock<Vec<Forest>> = OnceLock::new();
    FORESTS.get_or_init(|| {
        FILES.iter().map(|text| read(text).unwrap_or_else(|error| panic!("content/explore: {error}"))).collect()
    })
}

/// The forest past a hub town's Pathway Gate, by the hub's node id.
#[must_use]
pub fn forest(hub: &str) -> Option<&'static Forest> {
    forests().iter().find(|forest| forest.hub == hub)
}

/// The notes the forests' dead lie beside (`content/explore/notes.json`), each found by its place in the list.
///
/// # Panics
/// Only if the file is not the shape this reads, which the crate's tests catch first.
#[must_use]
pub fn notes() -> &'static [String] {
    #[derive(Deserialize)]
    struct File {
        notes: Vec<String>,
    }
    static NOTES: OnceLock<Vec<String>> = OnceLock::new();
    NOTES.get_or_init(|| {
        let text = include_str!("../../../content/explore/notes.json");
        serde_json::from_str::<File>(text).unwrap_or_else(|error| panic!("content/explore/notes.json: {error}")).notes
    })
}
