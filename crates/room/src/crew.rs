//! The crew as a room serves it: whom a player's officers are signed on through, and where. Officers are signed on
//! at the counter of the faction a player is pledged to; the pledge and their rank with it are read here, in one
//! place, so the faction rules decide them.

use crate::{PlayerId, Room};
use gear::{Ask, Character};

/// The faction a player is pledged to (0 none) and their rank with it.
#[must_use]
pub fn pledge_of(character: &Character) -> (u8, u32) {
    let pledge = character.allegiance.pledge;
    (pledge, character.rank(pledge))
}

/// Whether an ask is of the ship's: its modules, its materials or its crew. The sea keeps those while their player
/// fights on a boarded deck, so a deck refuses them.
#[must_use]
pub fn of_the_ship(ask: &Ask, character: &Character) -> bool {
    let module = |item: &u32| character.item(*item).is_some_and(|held| held.kind.module());
    match ask {
        Ask::Wear { slot, .. } | Ask::TakeOff { slot } => slot.ship(),
        Ask::Buy { item, .. } | Ask::Choose { item, .. } | Ask::Dismantle { item } => module(item),
        Ask::Infuse { .. }
        | Ask::Recruit { .. }
        | Ask::Station { .. }
        | Ask::Dismiss { .. }
        | Ask::Train { .. }
        | Ask::ChooseOfficer { .. } => true,
        Ask::Vend { vendor, .. } => vendor.for_ship(),
        // A ship's module taken back out of the Compendium is the ship's, as one bought is.
        Ask::TakeOut { named } => {
            gear::catalogue::catalogue().items.get(usize::from(*named)).is_some_and(|found| found.kind.module())
        }
        _ => false,
    }
}

impl Room {
    /// The pledged faction, rank with it and the day, where a player stands at the counter that signs its officers
    /// on; none elsewhere, or with no pledge.
    #[must_use]
    pub fn recruiting_at(&self, player: PlayerId) -> Option<(u8, u32, u64)> {
        let faction = self.player(player).map_or(0, |found| found.character.allegiance.pledge);
        let here = self.here(player, &Ask::Recruit { faction, offer: 0 });
        (here.social && here.pledge != 0).then_some((here.pledge, here.rank, here.day))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::asks::{Counter, CounterKind, answer_code, counter_for};

    #[test]
    fn officers_are_signed_on_at_the_counter_of_the_faction_named() {
        assert_eq!(counter_for(&Ask::Recruit { faction: 2, offer: 0 }), Some(CounterKind::Faction(2)));
    }

    #[test]
    fn a_pledged_characters_faction_counter_offers_officers() {
        let mut room = Room::new(Vec::new(), (0.0, 0.0));
        let player = room.join().expect("a room with space");
        let fighter = *room.fighter(player).expect("in");
        let at = [fighter.body.x, fighter.body.y];
        room.counters = Some(vec![Counter { kind: CounterKind::Faction(2), at }]);
        assert_eq!(room.recruiting_at(player), None, "no pledge, no officers");
        let character = &mut room.players.get_mut(&player).expect("in").character;
        character.allegiance.pledge = 2;
        character.allegiance.reputation = vec![0, 35_000, 0];
        let rank = character.rank(2);
        let (pledge, ranked, day) = room.recruiting_at(player).expect("at the Lamplighters' counter, pledged");
        assert_eq!((pledge, ranked), (2, rank));
        assert!(!gear::crew::recruit::offers(pledge, day, 1, ranked).is_empty(), "the officers of the day");
        room.counters = Some(vec![Counter { kind: CounterKind::Faction(3), at }]);
        assert_eq!(room.recruiting_at(player), None, "another faction's counter signs none on for them");
    }

    #[test]
    fn an_atheric_is_taken_back_out_anywhere_on_foot_and_a_ships_module_not_on_a_deck() {
        use crate::asks::Asked;
        use gear::compendium::named_number;
        let mut room = Room::new(Vec::new(), (0.0, 0.0));
        let player = room.join().expect("a room with space");
        let character = &mut room.players.get_mut(&player).expect("in").character;
        character.materials.aurem = 50_000;
        character.materials.weapon_essence = 9;
        character.materials.ship.heartwood = 9;
        character.collected.extend(["named:the_last_bell".to_owned(), "named:krakens_roar".to_owned()]);
        let take_out = |room: &mut Room, id: &str| {
            room.answer(player, Asked::Gear(Ask::TakeOut { named: named_number(id).expect("in the catalogue") }));
            room.player(player).expect("in").answer
        };
        assert_eq!(take_out(&mut room, "the_last_bell"), 0, "no counter asked");
        assert_eq!(take_out(&mut room, "wreckhide"), answer_code(Err(gear::Refusal::NeverHeld)));
        room.floor = crate::Floor::Deck(Box::new(crate::deck::test_deck().heights.clone()));
        assert_eq!(take_out(&mut room, "krakens_roar"), answer_code(Err(gear::Refusal::NotHere)), "the sea's");
        assert_eq!(take_out(&mut room, "the_last_bell"), 0, "a weapon is the player's own, on a deck too");
        let held = room.player(player).expect("in").character.items.values();
        assert_eq!(held.filter(|(item, _)| item.named.as_deref() == Some("the_last_bell")).count(), 2);
    }
}
