//! A captain's deck crew, whom players who board it fight on foot: the Grey Tithe's deck types by its rank. A Minor's
//! is three Minors; a Major's four, one of them a Major; an Elite's five, one an Elite; a Miniboss's five; a Boss's
//! six. The plain hands are the three plain deck types in turn, the Deckhand, the Hookman and the Pistoleer; the one of
//! rank a Major's or an Elite's is the Bosun. Its captain waits below deck: the Tithe-Mate at the ship's rank, a
//! Major's at least, and Captain Brannoc Thule a Boss's.

use crate::factions::GREY_TITHE;
use crate::ranks::Rank;

/// The Tithe's deck types: its three plain hands, its heavy, its mate and its Boss.
struct Deck {
    hands: [u8; 3],
    heavy: u8,
    mate: u8,
    boss: u8,
}

const TITHE_DECK: Deck = Deck { hands: [7, 8, 9], heavy: 10, mate: 11, boss: 12 };

/// The deck crew of a captain of `faction` at `rank`: each one's type (the roster's number) and rank, its own first
/// where it has one; none for a faction other than the Grey Tithe, whose decks alone are met.
#[must_use]
pub fn deck_crew(faction: u8, rank: Rank) -> Vec<(u8, Rank)> {
    if faction != GREY_TITHE {
        return Vec::new();
    }
    let deck = TITHE_DECK;
    let (lead, hands) = match rank {
        Rank::Minor => (None, 3),
        Rank::Major => (Some((deck.heavy, Rank::Major)), 3),
        Rank::Elite => (Some((deck.heavy, Rank::Elite)), 4),
        Rank::Miniboss => (None, 5),
        Rank::Boss => (None, 6),
    };
    let plain = (0..hands).map(|nth| (deck.hands[nth % deck.hands.len()], Rank::Minor));
    lead.into_iter().chain(plain).collect()
}

/// The captain of a captain's deck, who comes up from below once enough of its crew have fallen: its type and rank;
/// none for a faction other than the Grey Tithe.
#[must_use]
pub fn deck_captain(faction: u8, rank: Rank) -> Option<(u8, Rank)> {
    let deck = TITHE_DECK;
    let captain = match rank {
        Rank::Minor | Rank::Major => (deck.mate, Rank::Major),
        Rank::Elite | Rank::Miniboss => (deck.mate, rank),
        Rank::Boss => (deck.boss, Rank::Boss),
    };
    (faction == GREY_TITHE).then_some(captain)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::factions::{CREW, LATTICE};
    use crate::roster::foe_type;

    #[test]
    fn each_rank_brings_its_crew_and_every_hand_is_a_deck_type_of_its_faction_at_a_rank_it_comes_in() {
        {
            let faction = GREY_TITHE;
            let sizes: Vec<usize> = [Rank::Minor, Rank::Major, Rank::Elite, Rank::Miniboss]
                .map(|rank| deck_crew(faction, rank).len())
                .to_vec();
            assert_eq!(sizes, vec![3, 4, 5, 5]);
            for rank in [Rank::Minor, Rank::Major, Rank::Elite, Rank::Miniboss, Rank::Boss] {
                for (number, hand) in deck_crew(faction, rank).into_iter().chain(deck_captain(faction, rank)) {
                    let found = foe_type(number).expect("a type of the roster");
                    assert_eq!((found.faction, found.domain), (faction, crate::roster::Domain::Deck));
                    assert!(found.ranks.contains(&hand), "{} as a {hand:?}", found.name);
                }
            }
        }
    }

    #[test]
    fn a_major_and_an_elite_lead_with_a_bosun_and_every_deck_keeps_its_captain_below() {
        assert_eq!(deck_crew(GREY_TITHE, Rank::Elite)[0], (10, Rank::Elite));
        assert_eq!(deck_crew(GREY_TITHE, Rank::Boss).len(), 6);
        let captains = Rank::ALL.map(|rank| deck_captain(GREY_TITHE, rank));
        let mate = |rank| Some((11, rank));
        assert_eq!(
            captains,
            [mate(Rank::Major), mate(Rank::Major), mate(Rank::Elite), mate(Rank::Miniboss), Some((12, Rank::Boss))]
        );
        for faction in [CREW, 2, LATTICE] {
            assert!(
                Rank::ALL
                    .iter()
                    .all(|&rank| deck_crew(faction, rank).is_empty() && deck_captain(faction, rank).is_none()),
                "only the Tithe's decks are met"
            );
        }
        assert!(deck_crew(GREY_TITHE, Rank::Minor).iter().all(|(_, rank)| *rank == Rank::Minor));
    }
}
