//! A town's look, one a town, by its climate (the decision "Each Town Keeps One Look, Suited to Its Climate"): its
//! houses' walls and its halls' (wall sets from `plans::WALL_SETS`), its roofs (records of `plans::ROOFS`), how steep
//! they rise and how many storeys its buildings stand.

/// A town's look.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Look {
    Temperate,
    Mountain,
    Desert,
    Swamp,
}

/// What a look wears: its houses' wall set and its halls' (as offsets from `plans::WALL_SETS`), its roofs' records,
/// the share of its roofs laid flat, its pitched roofs' rise over their half-span, least and most, its storeys' least
/// and most, and the continents' biomes that take it.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Wears {
    pub houses: u32,
    pub halls: u32,
    pub roofs: [u32; 2],
    pub flat: f64,
    pub pitch: [f64; 2],
    pub storeys: [u8; 2],
    pub biomes: &'static [&'static str],
}

impl Look {
    pub const ALL: [Self; 4] = [Self::Temperate, Self::Mountain, Self::Desert, Self::Swamp];

    #[must_use]
    pub fn key(self) -> &'static str {
        match self {
            Self::Temperate => "temperate",
            Self::Mountain => "mountain",
            Self::Desert => "desert",
            Self::Swamp => "swamp",
        }
    }

    /// Walls 0 plaster and timber, 1 stone blocks, 3 stucco, 4 rubble, 5 planks, 6 brick and timber, 7 sandstone;
    /// roofs 0 slate, 1 tiles, 2 shingles, 3 thatch (`client/src/textures/catalog.ts`).
    #[must_use]
    pub fn wears(self) -> Wears {
        match self {
            Self::Temperate => Wears {
                houses: 0,
                halls: 1,
                roofs: [0, 1],
                flat: 0.0,
                pitch: [0.55, 0.9],
                storeys: [1, 3],
                biomes: &["temperate-coast", "woodland"],
            },
            Self::Mountain => Wears {
                houses: 4,
                halls: 1,
                roofs: [0, 2],
                flat: 0.0,
                pitch: [0.8, 1.0],
                storeys: [1, 2],
                biomes: &["highland", "steppe", "tundra"],
            },
            Self::Desert => Wears {
                houses: 7,
                halls: 3,
                roofs: [1, 1],
                flat: 0.75,
                pitch: [0.4, 0.6],
                storeys: [1, 2],
                biomes: &["desert", "savanna"],
            },
            Self::Swamp => Wears {
                houses: 5,
                halls: 6,
                roofs: [3, 2],
                flat: 0.0,
                pitch: [0.8, 1.0],
                storeys: [1, 2],
                biomes: &["rainforest", "swamp"],
            },
        }
    }

    /// The look a continent's biome takes, if any.
    #[must_use]
    pub fn of_biome(biome: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|look| look.wears().biomes.contains(&biome))
    }
}
