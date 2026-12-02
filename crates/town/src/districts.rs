//! A town's districts (the city's six, so the city can use the town's), and what each stands on its plots.

use serde::Serialize;

use crate::kinds::{Kind, Trade};

/// A district's kind. A village stands in one, residential.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum District {
    Market,
    Noble,
    Temple,
    Guild,
    Harbour,
    Residential,
}

/// What a plot is given: a building of a kind (a shop's trade drawn when it stands), or graves.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Use {
    Build(Kind),
    Graves,
}

const SHOP: Use = Use::Build(Kind::Shop(Trade::General));
const HOUSE: Use = Use::Build(Kind::House);
const TAVERN: Use = Use::Build(Kind::Tavern);

impl District {
    pub const ALL: [Self; 6] = [Self::Market, Self::Noble, Self::Temple, Self::Guild, Self::Harbour, Self::Residential];

    #[must_use]
    pub fn key(self) -> &'static str {
        match self {
            Self::Market => "market",
            Self::Noble => "noble",
            Self::Temple => "temple",
            Self::Guild => "guild",
            Self::Harbour => "harbour",
            Self::Residential => "residential",
        }
    }

    /// What its plots stand, as shares out of ten, a plot at a time: the shops, taverns and houses of a market, the
    /// palaces, manors, banks and libraries of the nobles, and so on, each with houses among them. A market's square
    /// and the shops round it come first, as a town's services do; a kind no plot holds even grown stands as a house.
    #[must_use]
    pub fn mix(self) -> &'static [(u32, Use)] {
        use Kind::{Bank, Chapel, Hall, Library, Manor, Palace, Temple, Warehouse};
        match self {
            Self::Market => &[(5, SHOP), (2, TAVERN), (3, HOUSE)],
            Self::Noble => &[
                (1, Use::Build(Palace)),
                (3, Use::Build(Manor)),
                (1, Use::Build(Bank)),
                (1, Use::Build(Library)),
                (4, HOUSE),
            ],
            Self::Temple => &[(1, Use::Build(Temple)), (1, Use::Build(Chapel)), (2, Use::Graves), (6, HOUSE)],
            Self::Guild => &[(3, Use::Build(Hall)), (3, SHOP), (4, HOUSE)],
            Self::Harbour => &[(2, TAVERN), (2, SHOP), (3, Use::Build(Warehouse)), (3, HOUSE)],
            Self::Residential => &[(7, HOUSE), (2, SHOP), (1, TAVERN)],
        }
    }

    /// A use drawn from its mix by a draw in [0, 1).
    #[must_use]
    pub fn draw_use(self, draw: f64) -> Use {
        let mix = self.mix();
        let mut left = draw * f64::from(mix.iter().map(|(share, _)| share).sum::<u32>());
        for &(share, use_) in mix {
            if left < f64::from(share) {
                return use_;
            }
            left -= f64::from(share);
        }
        mix[mix.len() - 1].1
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_district_s_shares_make_ten() {
        for district in District::ALL {
            assert_eq!(district.mix().iter().map(|(share, _)| share).sum::<u32>(), 10, "{district:?}");
            assert_eq!(district.draw_use(0.0), district.mix()[0].1);
            assert_eq!(district.draw_use(0.999), district.mix()[district.mix().len() - 1].1);
        }
    }
}
