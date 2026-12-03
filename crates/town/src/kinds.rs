//! What a town's buildings are, under our own keys (never Daggerfall's building numbers): each kind's key, whether a
//! body walks into it, whether it wears its town's halls' walls or its houses', and the ground and storeys its plans
//! take, metres, from World 2.0's prefab roles.

/// A shop's trade.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Trade {
    Alchemist,
    Armourer,
    Bookseller,
    Clothier,
    Furniture,
    General,
    Gems,
    Pawnbroker,
    Weaponsmith,
}

impl Trade {
    pub const ALL: [Self; 9] = [
        Self::Alchemist,
        Self::Armourer,
        Self::Bookseller,
        Self::Clothier,
        Self::Furniture,
        Self::General,
        Self::Gems,
        Self::Pawnbroker,
        Self::Weaponsmith,
    ];

    #[must_use]
    pub fn key(self) -> &'static str {
        match self {
            Self::Alchemist => "alchemist",
            Self::Armourer => "armourer",
            Self::Bookseller => "bookseller",
            Self::Clothier => "clothier",
            Self::Furniture => "furniture",
            Self::General => "general",
            Self::Gems => "gems",
            Self::Pawnbroker => "pawnbroker",
            Self::Weaponsmith => "weaponsmith",
        }
    }
}

/// A building's kind. A shop's plans are its kind's whatever its trade.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Kind {
    House,
    Tavern,
    Shop(Trade),
    Temple,
    Chapel,
    Hall,
    Bank,
    Library,
    Palace,
    Manor,
    Farmhouse,
    Barn,
    Tower,
    Shrine,
    Hut,
    Warehouse,
}

/// A kind's plans: their width's least and most and their depth's, metres; their storeys' least and most, before the
/// look caps them; and how much higher a top storey stands than a storey (a nave's, a barn's).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Size {
    pub width: [f64; 2],
    pub depth: [f64; 2],
    pub storeys: [u8; 2],
    pub lofty: f64,
}

impl Kind {
    /// Every kind the plan library keeps plans for, a shop once.
    pub const PLANNED: [Self; 16] = [
        Self::House,
        Self::Tavern,
        Self::Shop(Trade::General),
        Self::Temple,
        Self::Chapel,
        Self::Hall,
        Self::Bank,
        Self::Library,
        Self::Palace,
        Self::Manor,
        Self::Farmhouse,
        Self::Barn,
        Self::Tower,
        Self::Shrine,
        Self::Hut,
        Self::Warehouse,
    ];

    /// The key its plans are kept under: a shop's is "shop" whatever its trade.
    #[must_use]
    pub fn plans_key(self) -> &'static str {
        match self {
            Self::House => "house",
            Self::Tavern => "tavern",
            Self::Shop(_) => "shop",
            Self::Temple => "temple",
            Self::Chapel => "chapel",
            Self::Hall => "hall",
            Self::Bank => "bank",
            Self::Library => "library",
            Self::Palace => "palace",
            Self::Manor => "manor",
            Self::Farmhouse => "farmhouse",
            Self::Barn => "barn",
            Self::Tower => "tower",
            Self::Shrine => "shrine",
            Self::Hut => "hut",
            Self::Warehouse => "warehouse",
        }
    }

    /// Its own key: a shop's names its trade, as "shop:alchemist".
    #[must_use]
    pub fn key(self) -> String {
        match self {
            Self::Shop(trade) => format!("shop:{}", trade.key()),
            other => other.plans_key().to_owned(),
        }
    }

    /// Whether a body walks into it: a barn, a tower and a warehouse stay shut.
    #[must_use]
    pub fn walked_into(self) -> bool {
        !matches!(self, Self::Barn | Self::Tower | Self::Warehouse)
    }

    /// Whether it wears its town's halls' walls rather than its houses'.
    #[must_use]
    pub fn civic(self) -> bool {
        matches!(
            self,
            Self::Temple
                | Self::Chapel
                | Self::Hall
                | Self::Bank
                | Self::Library
                | Self::Palace
                | Self::Tower
                | Self::Shrine
        )
    }

    #[must_use]
    pub fn size(self) -> Size {
        let size =
            |width: [f64; 2], depth: [f64; 2], storeys: [u8; 2], lofty: f64| Size { width, depth, storeys, lofty };
        match self {
            Self::House => size([7.2, 11.2], [8.0, 12.8], [1, 3], 0.0),
            Self::Tavern => size([12.0, 15.2], [12.0, 15.2], [2, 2], 0.0),
            Self::Shop(_) => size([8.0, 11.2], [9.6, 12.8], [2, 2], 0.0),
            Self::Temple => size([11.2, 14.4], [17.6, 24.0], [2, 2], 1.2),
            Self::Chapel => size([8.0, 9.6], [12.0, 15.2], [1, 1], 1.6),
            Self::Hall => size([13.6, 16.8], [14.4, 19.2], [3, 3], 0.0),
            Self::Bank | Self::Library => size([11.2, 13.6], [12.0, 14.4], [2, 2], 0.4),
            Self::Palace => size([20.0, 27.2], [18.4, 24.0], [3, 3], 0.8),
            Self::Manor => size([13.6, 17.6], [12.0, 15.2], [3, 3], 0.0),
            Self::Farmhouse => size([8.8, 11.2], [9.6, 12.0], [1, 2], 0.0),
            Self::Barn => size([10.4, 13.6], [14.4, 17.6], [1, 1], 1.4),
            Self::Tower => size([8.8, 10.4], [8.8, 10.4], [5, 5], 0.0),
            Self::Shrine => size([5.6, 6.4], [6.4, 7.2], [1, 1], 0.4),
            Self::Hut => size([5.6, 6.8], [5.6, 6.8], [1, 1], 0.0),
            Self::Warehouse => size([12.0, 16.0], [16.0, 22.4], [2, 2], 0.4),
        }
    }
}
