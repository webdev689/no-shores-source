//! The body a player leaves a room with, kept with their character (`gear::left`): their health and healing charges
//! for two minutes, their Anima and Tenets for ten, so leaving and coming back, to this room or another, heals nothing
//! and readies nothing. One who left fallen comes back fallen, to stand again at a spawn; once the body no longer
//! holds, whole, but in a passage zone without its haul.

use crate::players::Player;
use crate::{PlayerId, Room};

/// How near a way out of a dungeon a player stands as they leave by it, metres: the page's `DOOR_REACH_M` and a metre
/// for the view it saw them by.
const WAY_OUT_REACH: f64 = 3.5;
use gear::left::{Left, share, whole_of};

impl Room {
    /// A player's character as it is kept between sessions, with the body they would leave with now and, in a social
    /// space, where they stand in it, to log back in there.
    #[must_use]
    pub fn kept_character(&self, player: PlayerId) -> Option<String> {
        let found = self.players.get(&player)?;
        let mut character = found.character.clone();
        character.left = Some(self.left_of(player, found));
        character.last = self.social_spot(found).or(character.last);
        Some(character.to_json())
    }

    /// Each tick, in a social space, each player's spot as they stand in it is kept on their character, so a save
    /// made mid-jump or after a fall keeps the last spot they stood at, not where they came from.
    pub(crate) fn keep_spots(&mut self) {
        if self.place != Some(gear::gate::Place::Social) {
            return;
        }
        let spots: Vec<_> =
            self.players.iter().filter_map(|(&id, found)| Some((id, self.social_spot(found)?))).collect();
        for (id, spot) in spots {
            if let Some(found) = self.players.get_mut(&id) {
                found.character.last = Some(spot);
            }
        }
    }

    /// Where a player stands in a social space's room, as their character keeps it to log back in there: only while
    /// they stand alive on their feet inside it, so none is kept from a fall, a jump or a death.
    fn social_spot(&self, found: &Player) -> Option<gear::last::Last> {
        let node = self.quests.node.as_deref().filter(|_| self.place == Some(gear::gate::Place::Social))?;
        let body = found.fighter.body;
        let standing = body.mode == movement::Mode::Ground && found.standing == crate::Standing::Inside;
        (standing && found.living()).then(|| gear::last::Last::social(node, [body.x, body.y, body.z], body.facing))
    }

    /// A player whose character, as it was claimed (`left_at`), last stood in this very social space stands where they
    /// left it, facing as they did, so logging back in takes them there; elsewhere, or where a body no longer fits
    /// there, as they joined.
    pub fn stand_where_left(&mut self, player: PlayerId) -> bool {
        let Some(node) = self.quests.node.clone().filter(|_| self.place == Some(gear::gate::Place::Social)) else {
            return false;
        };
        let Some(found) = self.players.get(&player) else { return false };
        let Some(([x, y, z], facing)) = found.left_at.as_ref().and_then(|last| last.stood_in(&node)) else {
            return false;
        };
        let inside = self.section.as_ref().is_some_and(|section| reach::inside(&section.ring, x, y));
        // On the floor they stood on, a stair's or a bridge's over the ground among them.
        let floor = movement::blocks::ground_at(&self.blocks, &self.floor, x, y, z);
        let body = movement::Body { facing, z: floor, ..movement::standing(x, y) };
        let fits = movement::blocks::room_at(&self.blocks, x, y, body.z, combat::tuning::BODY_HEIGHT);
        let Some(found) = self.players.get_mut(&player).filter(|_| inside && fits) else { return false };
        (found.fighter.body, found.stood) = (body, body.z);
        true
    }

    /// The body a player would leave with now, `found` being theirs.
    pub(crate) fn left_of(&self, player: PlayerId, found: &Player) -> Left {
        let fighter = found.fighter;
        let fallen = fighter.dead() || matches!(found.standing, crate::Standing::Dead { .. });
        let health =
            if fallen || fighter.health_max <= 0.0 { 0 } else { share(fighter.health / fighter.health_max).max(1) };
        Left {
            minute: self.minute,
            health,
            charges: fighter.charges,
            art: found.character.arts.worn,
            // An Anima the story's Storm owes, theirs ending as they go, kept full, as `keep_casting` keeps it.
            anima: share(if self.spells.owed.contains(&player) { 1.0 } else { found.casting.anima }),
            tenets: found.casting.tenets.map(share),
            out: !fallen && self.at_way_out([fighter.body.x, fighter.body.y, fighter.body.z]),
        }
    }

    /// Whether a body standing at `at` stands at one of a dungeon's ways out, within WAY_OUT_REACH of its exit door or
    /// of its return portal while that stands open, on its storey, as the page offers "Leave" there.
    fn at_way_out(&self, at: [f64; 3]) -> bool {
        let open = self.cache.is_some_and(|cache| cache.open);
        let near = crate::encounters::seals::near;
        self.ways_out.is_some_and(|(door, portal)| {
            near(at, door) <= WAY_OUT_REACH || (open && near(at, portal) <= WAY_OUT_REACH)
        })
    }

    /// What a returning player's character brings back into the room: the body it left with, and on a sea island the
    /// nodes it gathered there today (`spent_today`).
    pub(crate) fn given_back(&mut self, player: PlayerId) {
        self.give_left_back(player);
        self.spent_today(player);
    }

    /// Gives a returning player the body their character left with, what of it still holds at the room's minute; a
    /// boarder comes onto a hostile's deck from their own ship, unhurt; one left fallen whose body no longer holds
    /// loses a passage zone's haul.
    fn give_left_back(&mut self, player: PlayerId) {
        let (minute, on_deck) = (self.minute, matches!(self.floor, crate::Floor::Deck(_)));
        let Some(found) = self.players.get_mut(&player) else { return };
        let Some(left) = found.character.left else { return };
        if left.body_holds(minute) && !on_deck {
            let fighter = &mut found.fighter;
            fighter.charges = left.charges.min(combat::tuning::CHARGES);
            fighter.health = fighter.health_max * whole_of(left.health);
            if left.health == 0 {
                fighter.action = combat::Action::Dead { elapsed: 0 };
            }
        }
        if left.arts_hold(minute) && found.character.arts.worn == left.art {
            found.casting.anima = whole_of(left.anima);
            found.casting.tenets = left.tenets.map(whole_of);
        }
        // One who left fallen and comes back whole, the body no longer kept, stood again as a respawn does.
        if left.health == 0 && !left.body_holds(minute) {
            self.lose_haul(player);
        }
    }
}

#[cfg(test)]
#[path = "left_tests.rs"]
mod left_tests;
