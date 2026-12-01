//! The town library's families: what each kind of block holds, by World 2.0's settlement types and prefabs
//! (`gen2/data/settlementTypes.json`, `prefabs.json`) under our own names, at a town's, a village's or the wild's
//! scale. A family's key is what the cities' districts and the layouts' areas ask for.

/// A building's kind, by World 2.0's prefab roles: its size, storeys and the type a walk-in building's furniture
/// follows (`layout::interiors`: 0 to 13 shops and halls, 14 a temple, 15 a tavern, 16 a palace, 17 to 20 houses,
/// 21 a building of the dead or a barn, 22 a lone piece; 0 to 20 are walked into).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    House,
    Tavern,
    Temple,
    /// A shop of a building type: 0 alchemist, 2 armourer, 5 bookseller, 6 clothier, 7 furniture, 9 general store,
    /// 12 pawnbroker, 13 weaponsmith.
    Shop(u8),
    Hall,
    Bank,
    Library,
    Gems,
    Palace,
    Manor,
    Farmhouse,
    Barn,
    Tower,
    Chapel,
    Shrine,
    Hut,
}

/// A kind's ground, metres: its width's least and most, its depth's, and its storeys' least and most; how much
/// higher its top storey stands; and its roof's rise over its half-span (0 for flat).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Size {
    pub width: [f64; 2],
    pub depth: [f64; 2],
    pub storeys: [u8; 2],
    pub lofty: f64,
    pub pitch: [f64; 2],
}

impl Kind {
    /// The building type its door hands the game.
    #[must_use]
    pub fn building_type(self, house: u8) -> u8 {
        match self {
            Self::House | Self::Manor | Self::Farmhouse | Self::Hut => 17 + house % 4,
            Self::Tavern => 15,
            Self::Temple | Self::Chapel | Self::Shrine => 14,
            Self::Shop(own) => own,
            Self::Hall => 11,
            Self::Bank => 3,
            Self::Library => 10,
            Self::Gems => 8,
            Self::Palace => 16,
            Self::Barn => 21,
            Self::Tower => 22,
        }
    }

    #[must_use]
    pub fn size(self) -> Size {
        let size = |width: [f64; 2], depth: [f64; 2], storeys: [u8; 2], lofty: f64, pitch: [f64; 2]| Size {
            width,
            depth,
            storeys,
            lofty,
            pitch,
        };
        match self {
            Self::House => size([7.2, 11.2], [8.0, 12.8], [1, 3], 0.0, [0.55, 0.9]),
            Self::Tavern => size([12.0, 15.2], [12.0, 15.2], [2, 2], 0.0, [0.55, 0.8]),
            Self::Temple => size([11.2, 14.4], [17.6, 24.0], [2, 2], 1.2, [0.6, 0.9]),
            Self::Shop(_) => size([8.0, 11.2], [9.6, 12.8], [2, 2], 0.0, [0.55, 0.9]),
            Self::Hall => size([13.6, 16.8], [14.4, 19.2], [3, 3], 0.0, [0.5, 0.8]),
            Self::Bank | Self::Library => size([11.2, 13.6], [12.0, 14.4], [2, 2], 0.4, [0.0, 0.6]),
            Self::Gems => size([8.0, 9.6], [9.6, 11.2], [2, 2], 0.0, [0.55, 0.8]),
            Self::Palace => size([20.0, 27.2], [18.4, 24.0], [3, 3], 0.8, [0.0, 0.5]),
            Self::Manor => size([13.6, 17.6], [12.0, 15.2], [3, 3], 0.0, [0.5, 0.8]),
            Self::Farmhouse => size([8.8, 11.2], [9.6, 12.0], [1, 2], 0.0, [0.7, 0.9]),
            Self::Barn => size([10.4, 13.6], [14.4, 17.6], [1, 1], 1.4, [0.8, 0.9]),
            Self::Tower => size([8.8, 10.4], [8.8, 10.4], [5, 5], 0.0, [0.0, 0.0]),
            Self::Chapel => size([8.0, 9.6], [12.0, 15.2], [1, 1], 1.6, [0.8, 0.9]),
            Self::Shrine => size([5.6, 6.4], [6.4, 7.2], [1, 1], 0.4, [0.6, 0.8]),
            Self::Hut => size([5.6, 6.8], [5.6, 6.8], [1, 1], 0.0, [0.8, 0.9]),
        }
    }
}

/// A family's scale: its lanes' widths and how far a building stands back from them, and its houses' most storeys.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Scale {
    Town,
    Village,
    Wild,
}

impl Scale {
    /// The main lane's width, a side lane's, the setback, and the most storeys a house takes.
    #[must_use]
    pub fn lanes(self) -> ([f64; 2], f64, u8) {
        match self {
            Self::Town => ([6.0, 4.4], 1.0, 3),
            Self::Village => ([4.4, 3.6], 1.6, 2),
            Self::Wild => ([3.2, 3.2], 2.0, 1),
        }
    }
}

/// What a family lays besides its lanes and buildings.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Yard {
    /// Grass round the buildings.
    Gardens,
    /// A paved square in the middle, its stalls in rows.
    Market,
    /// Ploughed fields, fenced.
    Fields,
    /// Graves in rows round a chapel.
    Graves,
    /// A clearing of trodden dirt, its props in a ring.
    Clearing,
    /// Rubble in clusters over trodden dirt.
    Rubble,
    /// A keep's bare yard.
    Keep,
    /// A cave's mouth or a dungeon's way in, in the middle.
    Mouth,
}

/// The lanes a family's blocks lay: a lane through and side lanes to the block's edges, one lane through, or a path
/// to the middle.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Lanes {
    Crossed,
    Through,
    Path,
}

/// A family of the town library.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Family {
    pub key: &'static str,
    pub kind: &'static str,
    pub file: &'static str,
    pub variants: u32,
    pub scale: Scale,
    pub lanes: Lanes,
    /// The buildings each block stands first, one list a variant in turn, before its houses.
    pub named: &'static [&'static [Kind]],
    /// How many houses a block stands, least and most.
    pub houses: [u32; 2],
    pub yard: Yard,
    /// The forged props its yard stands, by model id (`content/forged/props.json`).
    pub props: &'static [u32],
}

#[allow(clippy::too_many_arguments, reason = "a family is one row of its table, written as one")]
const fn family(
    key: &'static str,
    kind: &'static str,
    file: &'static str,
    variants: u32,
    scale: Scale,
    lanes: Lanes,
    named: &'static [&'static [Kind]],
    houses: [u32; 2],
    yard: Yard,
    props: &'static [u32],
) -> Family {
    Family { key, kind, file, variants, scale, lanes, named, houses, yard, props }
}

use Kind::{
    Bank, Barn, Chapel, Farmhouse, Gems, Hall, Hut, Library, Manor, Palace, Shop, Shrine, Tavern, Temple, Tower,
};

/// Market stalls, crates and barrels.
const STALLS: &[u32] = &[43725, 41106, 43736, 43731, 43727, 43720, 43702, 43721, 43735];
/// A temple yard's offerings and benches.
const TEMPLE_YARD: &[u32] = &[41208, 41209, 41220, 41221, 41222];
/// Fences.
const FENCES: &[u32] = &[41206, 41207];
/// Ruins' broken pieces and rubble.
const RUBBLE: &[u32] = &[41723, 41722, 43402, 43404, 43410, 43405, 43409, 41726, 43413, 43403];
/// A keep's yard.
const KEEP_YARD: &[u32] = &[43503, 43502, 43509, 43506, 43508, 43504];
/// Gravestones and grave markers.
const GRAVES: &[u32] = &[43076, 43101, 43073, 43061, 43074, 43102, 43059, 43054, 43051, 43108];
/// A coven's clearing.
const COVEN: &[u32] = &[41723, 41217, 41722, 41704, 41706, 41710, 41713, 41712, 62324];
/// A shrine's offerings.
const SHRINE: &[u32] = &[41221, 41220, 41208];
/// The stones round a cave's mouth (the mouth itself is the dungeon's entrance: `lay::MOUTHS`).
const MOUTH: &[u32] = &[41711, 41710, 41712];

/// Every family of the town library, in the order it is written.
pub const FAMILIES: &[Family] = &[
    family(
        "HOME",
        "Houses along lanes",
        "homes.json",
        16,
        Scale::Town,
        Lanes::Crossed,
        &[&[]],
        [10, 18],
        Yard::Gardens,
        &[],
    ),
    family(
        "TAVN",
        "A tavern among houses",
        "taverns.json",
        10,
        Scale::Town,
        Lanes::Crossed,
        &[&[Tavern]],
        [7, 12],
        Yard::Gardens,
        &[],
    ),
    family(
        "SHOP",
        "Shops among houses",
        "shops.json",
        12,
        Scale::Town,
        Lanes::Crossed,
        &[&[Shop(9), Shop(0)], &[Shop(2), Shop(13)], &[Shop(6), Shop(12)], &[Shop(5), Shop(7)]],
        [6, 11],
        Yard::Gardens,
        &[],
    ),
    family(
        "MRKT",
        "A market square ringed by shops",
        "markets.json",
        8,
        Scale::Town,
        Lanes::Crossed,
        &[&[Shop(9), Shop(0), Tavern], &[Shop(6), Shop(2), Shop(12)], &[Shop(13), Shop(5), Gems]],
        [2, 5],
        Yard::Market,
        STALLS,
    ),
    family(
        "TMPL",
        "A temple and its yard",
        "temples.json",
        8,
        Scale::Town,
        Lanes::Through,
        &[&[Temple]],
        [4, 8],
        Yard::Gardens,
        TEMPLE_YARD,
    ),
    family(
        "HALL",
        "A guild hall among houses",
        "guilds.json",
        8,
        Scale::Town,
        Lanes::Crossed,
        &[&[Hall]],
        [5, 10],
        Yard::Gardens,
        &[],
    ),
    family(
        "MANR",
        "Great houses and their gardens",
        "manors.json",
        8,
        Scale::Town,
        Lanes::Through,
        &[&[Manor, Manor]],
        [0, 2],
        Yard::Gardens,
        &[],
    ),
    family(
        "PALC",
        "A palace and its gardens",
        "palaces.json",
        6,
        Scale::Town,
        Lanes::Through,
        &[&[Palace]],
        [0, 0],
        Yard::Gardens,
        TEMPLE_YARD,
    ),
    family(
        "BANK",
        "A bank, a library or a gem store among houses",
        "banks.json",
        6,
        Scale::Town,
        Lanes::Crossed,
        &[&[Bank], &[Library], &[Gems, Shop(9)]],
        [5, 9],
        Yard::Gardens,
        &[],
    ),
    family(
        "VILL",
        "A hamlet in one block: a tavern, a shop or a temple and houses",
        "villages.json",
        10,
        Scale::Village,
        Lanes::Through,
        &[&[Tavern, Shop(9)], &[Tavern, Temple], &[Tavern, Shop(2)]],
        [5, 9],
        Yard::Gardens,
        FENCES,
    ),
    family(
        "FARM",
        "A farmstead and its fields",
        "farms.json",
        8,
        Scale::Village,
        Lanes::Path,
        &[&[Farmhouse, Barn]],
        [0, 1],
        Yard::Fields,
        FENCES,
    ),
    family(
        "RUIN",
        "A ruin's broken stones",
        "ruins.json",
        8,
        Scale::Wild,
        Lanes::Path,
        &[&[]],
        [0, 0],
        Yard::Rubble,
        RUBBLE,
    ),
    family(
        "KEEP",
        "A keep's tower and its yard",
        "keeps.json",
        6,
        Scale::Wild,
        Lanes::Path,
        &[&[Tower]],
        [0, 0],
        Yard::Keep,
        KEEP_YARD,
    ),
    family(
        "GRVE",
        "A graveyard round its chapel",
        "graveyards.json",
        8,
        Scale::Village,
        Lanes::Path,
        &[&[Chapel]],
        [0, 0],
        Yard::Graves,
        GRAVES,
    ),
    family(
        "COVN",
        "A coven's clearing",
        "covens.json",
        6,
        Scale::Wild,
        Lanes::Path,
        &[&[Hut], &[Hut, Hut]],
        [0, 0],
        Yard::Clearing,
        COVEN,
    ),
    family(
        "SHRN",
        "A wayside shrine",
        "shrines.json",
        4,
        Scale::Wild,
        Lanes::Path,
        &[&[Shrine]],
        [0, 0],
        Yard::Clearing,
        SHRINE,
    ),
    family(
        "CAVE",
        "A cave's mouth or a dungeon's way in",
        "caves.json",
        8,
        Scale::Wild,
        Lanes::Path,
        &[&[]],
        [0, 0],
        Yard::Mouth,
        MOUTH,
    ),
];

/// A family by its key.
#[must_use]
pub fn family_of(key: &str) -> Option<&'static Family> {
    FAMILIES.iter().find(|family| family.key == key)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_family_has_a_key_of_four_capitals_and_a_file_of_its_own() {
        let mut files: Vec<&str> = FAMILIES.iter().map(|family| family.file).collect();
        files.sort_unstable();
        files.dedup();
        assert_eq!(files.len(), FAMILIES.len());
        for family in FAMILIES {
            assert!(
                family.key.len() == 4 && family.key.chars().all(|letter| letter.is_ascii_uppercase()),
                "{}",
                family.key
            );
            assert!(family.variants >= 2, "{}: a city never stands the same block beside itself", family.key);
        }
    }

    #[test]
    fn every_kind_but_the_lone_pieces_is_walked_into() {
        for kind in [
            Kind::House,
            Tavern,
            Temple,
            Shop(9),
            Hall,
            Bank,
            Library,
            Gems,
            Palace,
            Manor,
            Farmhouse,
            Chapel,
            Shrine,
            Hut,
        ] {
            assert!(kind.building_type(1) <= 20, "{kind:?}");
        }
        assert!(Barn.building_type(0) > 20 && Tower.building_type(0) > 20);
    }
}
