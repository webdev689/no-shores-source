//! A region's forest as written by hand (`content/explore/`): its climate, the kit its rocks and cliffs come from, and
//! its tracts, each one's trail, floors, rises, walls, cliffs, stacks and trees, in the tract's own frame (metres from
//! its middle, x east, y south, its trail running west to east).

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

/// A region's forest.
#[derive(Clone, Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Forest {
    pub region: String,
    /// The climate its plants are drawn in, as the land's nature names it.
    pub climate: String,
    /// The islands' kit its rocks, cliffs and stacks come from.
    pub kit: String,
    /// The height over the sea its tracts' heights are written from, metres: their floors stand clear of the shore
    /// the islands' drawing paints on ground under 3 m.
    pub level: f64,
    pub tracts: Vec<TractKind>,
}

/// Every region's forest file.
const FILES: [&str; 1] = [include_str!("../../../content/explore/beacon-shore.json")];

/// A forest read from its file, checked for what laying it needs.
pub(crate) fn read(text: &str) -> Result<Forest, String> {
    let forest: Forest = serde_json::from_str(text).map_err(|error| error.to_string())?;
    for tract in &forest.tracts {
        let named = format!("{}: {}", forest.region, tract.key);
        if tract.trail.len() < 2 {
            return Err(format!("{named}: a trail of two turns at least"));
        }
        if tract.names.is_empty() {
            return Err(format!("{named}: a name at least"));
        }
        if tract.wall[0] > tract.wall[1] || tract.great_every <= 0.0 || tract.trees_every <= 0.0 {
            return Err(format!("{named}: walls least to most, and trees standing apart"));
        }
        if let Some(piece) = tract.pieces.iter().find(|piece| isle::catalog::catalog().number(&piece.module).is_none())
        {
            return Err(format!("{named}: no island module {}", piece.module));
        }
        let inside = |cave: &Cave| {
            0.0 < cave.from
                && cave.from < cave.to
                && cave.to < 1.0
                && cave.chambers.iter().all(|&chamber| cave.from < chamber && chamber < cave.to)
        };
        if !tract.caves.iter().all(inside) {
            return Err(format!("{named}: a cave inside its trail, its chambers inside it"));
        }
    }
    if !forest.level.is_finite() || forest.level < 0.0 {
        return Err(format!("{}: a level over the sea", forest.region));
    }
    if forest.tracts.len() < 2 {
        return Err(format!("{}: two tracts at least, so no tract follows itself", forest.region));
    }
    Ok(forest)
}

/// Every region's forest.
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

/// The forest of a region, by its name.
#[must_use]
pub fn forest(region: &str) -> Option<&'static Forest> {
    forests().iter().find(|forest| forest.region == region)
}
