//! What a kill lays on the ground for each player who earned it, seen by them alone for two minutes: their Vestige and
//! an Ammo box by the foe's rank. Each is thrown out of the fallen foe in a fan toward the player, comes to rest where
//! the fan puts it, and is taken by walking within reach once it rests. An item found as itself lies as a Vestige does.
//! A chest's Vestige is poured out of it as its lid opens, as project-final's cache pours its loot. A Vestige not taken
//! goes to its player's mail as its time runs out or as they leave, an item where a found item goes. And the shots a
//! player spends, kept with their gear.

use crate::{PlayerId, Room};
use gear::activities::Modifier;
use gear::dice::{Dice, Purpose};
use gear::mail::{Posted, Source};
use gear::{Character, Item, Vestige};
use movement::TUNING;
use movement::blocks::ground_at;

/// How long a drop lies for its player, in the room's ticks of 1/60 s: two minutes.
pub const DROP_TICKS: u64 = 7_200;
/// How long a Vestige may be in the air before it can be taken: the longest its crystal bounces, about 1.6 s.
pub const VESTIGE_REST_TICKS: u64 = 94;
/// How long an Ammo box or a chest may be in the air before it can be taken: the longest it bounces, 1 s.
pub const AMMO_REST_TICKS: u64 = 60;
/// How long a Vestige poured out of a chest may be before it can be taken: the 0.22 s the lid takes to open its mouth,
/// then the longest its higher pop bounces, about 1.8 s.
pub const POURED_REST_TICKS: u64 = 122;
/// How near a player walks to a drop to take it, across, in metres; how far up or down is
/// `combat::sight::REACH_HEIGHT`, with nothing solid between (`Room::within_reach`).
pub const PICK_UP_REACH: f64 = 1.5;
/// How far from the body a drop comes to rest, metres, and how far either side of the way to the player its fan opens,
/// radians.
pub const THROW_M: f64 = 2.0;
pub const FAN_HALF: f64 = 1.2;

/// What lies on the ground.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Dropped {
    Vestige(Vestige),
    /// An item found as itself, laid for its player as a Vestige is, and its foe's level: a finer one let go with no
    /// room comes as a Vestige of that level (`keep_found`).
    Item(Item, u8),
    AmmoBox,
    /// A won public event's chest, of its tier (1 to 4), from an event at its level.
    Chest {
        tier: u8,
        level: u8,
    },
    /// An Atheric a hidden mission gives, by its quest's id, laid for one who has not had it: taken, left lying or left
    /// behind, its quest is finished and the Atheric kept (`gear::Character::finish_quest`), so it is never lost.
    Quest(String, Item),
}

/// A drop lying for one player: their number for it, what it is, where it rests and where it was thrown from (the
/// foot of the chest it was poured out of, if it was), the tick it comes to rest and the tick it is gone.
#[derive(Clone, Debug, PartialEq)]
pub struct Drop {
    pub player: PlayerId,
    pub id: u32,
    pub what: Dropped,
    pub at: [f64; 3],
    pub from: [f64; 3],
    pub poured: bool,
    pub rests: u64,
    pub until: u64,
}

impl Room {
    /// Lays what a kill at `from` left one player: their Vestiges and items (`laid`) and an Ammo box by the foe's rank
    /// (the foes crate's number).
    pub(crate) fn drop_spoils(
        &mut self,
        player: PlayerId,
        mut spoils: Vec<Dropped>,
        rank: u8,
        from: [f64; 3],
        dice: &Dice,
    ) {
        // Juggler leaves no ammunition: no box.
        let juggling = self.modded(Modifier::Juggler);
        let Some(found) = self.players.get(&player) else { return };
        if !juggling && dice.roll(Purpose::AmmoBox, 0) < gear::ammo::box_chance(rank) {
            spoils.push(Dropped::AmmoBox);
        }
        let body = [found.fighter.body.x, found.fighter.body.y];
        for (what, angle) in spoils.iter().cloned().zip(fan(from, body, spoils.len())) {
            let at = self.rest_at(from, angle);
            self.lay(player, what, at, from);
        }
    }

    /// Pours a chest's Vestiges and items out of it for the player who opened it, standing at its foot `from`: up
    /// out of its mouth as its lid opens, onto the floor `onto` where the chest keeps it clear, else fanned toward
    /// them as a kill's are, each where its throw puts it.
    pub(crate) fn pour(&mut self, player: PlayerId, spoils: Vec<Dropped>, from: [f64; 3], onto: Option<[f64; 3]>) {
        let Some(found) = self.players.get(&player) else { return };
        let body = [found.fighter.body.x, found.fighter.body.y];
        for (what, angle) in spoils.iter().cloned().zip(fan(from, body, spoils.len())) {
            let at = onto.unwrap_or_else(|| self.rest_at(from, angle));
            self.put(player, what, (at, from), true);
        }
    }

    /// Where a drop thrown from `from` along `angle` rests: on the ground or a block's top there; or where it was
    /// thrown from when a block more than a step high or a wall of the floor stands anywhere in the throw's way, the
    /// ground there lies more than a step below, there is past the section's ring, or it lies so deep in a solid no
    /// body may stand on (a dungeon's lake, dais or pool) that no body standing off it can reach it, so a drop is
    /// never out of its player's reach.
    fn rest_at(&self, from: [f64; 3], angle: f64) -> [f64; 3] {
        let (x, y) = (from[0] + libm::sin(angle) * THROW_M, from[1] - libm::cos(angle) * THROW_M);
        let high = from[2] + TUNING.step;
        let walled = !combat::sight::clear_line(&self.blocks, &self.floor, [from[0], from[1], high], [x, y, high]);
        let outside = self.section.as_ref().is_some_and(|section| !reach::inside(&section.ring, x, y));
        let buried = self.floor.depth_in_solid(x, y, from[2]) > PICK_UP_REACH - TUNING.radius;
        let ground = ground_at(&self.blocks, &self.floor, x, y, from[2]);
        if walled || outside || buried || ground < from[2] - TUNING.step { from } else { [x, y, ground] }
    }

    /// Whether a body reaches a thing lying or standing here with its foot at `foot`, on its level and with nothing
    /// solid between (`combat::sight::reaches`): what every take, open, search, gather, read and use asks.
    pub(crate) fn within_reach(&self, body: &movement::Body, foot: [f64; 3]) -> bool {
        combat::sight::reaches(&self.blocks, &self.floor, [body.x, body.y, body.z], foot)
    }

    /// Whether a body reaches a thing standing here as a box (west, north, east, south, foot, top), which may stand as
    /// a block itself (`combat::sight::reaches_box`).
    pub(crate) fn within_reach_box(&self, body: &movement::Body, held: [f64; 6]) -> bool {
        combat::sight::reaches_box(&self.blocks, &self.floor, [body.x, body.y, body.z], held)
    }

    /// Whether a body reaches a thing here whose own solids stand over its foot, as a wreck's hull or a passage's
    /// piece does (`combat::sight::reaches_solid`).
    pub(crate) fn within_reach_solid(&self, body: &movement::Body, foot: [f64; 3]) -> bool {
        combat::sight::reaches_solid(&self.blocks, &self.floor, [body.x, body.y, body.z], foot)
    }

    /// Lays a drop for a player where it lies already, thrown from nowhere: a public event's chest, and the drops of
    /// this crate's and the door's tests.
    pub fn lay_drop(&mut self, player: PlayerId, what: Dropped, at: [f64; 3]) {
        self.lay(player, what, at, at);
    }

    /// Lays a drop for a player, numbered as their own: a Vestige by its number, anything else a fresh one.
    pub(crate) fn lay(&mut self, player: PlayerId, what: Dropped, at: [f64; 3], from: [f64; 3]) {
        self.put(player, what, (at, from), false);
    }

    /// Lays a drop for a player thrown from `from` to rest at `at`, `poured` out of a chest or not.
    fn put(&mut self, player: PlayerId, what: Dropped, (at, from): ([f64; 3], [f64; 3]), poured: bool) {
        let Some(found) = self.players.get_mut(&player) else { return };
        let (id, flies) = match &what {
            Dropped::Vestige(vestige) if poured => (vestige.id, POURED_REST_TICKS),
            Dropped::Vestige(vestige) => (vestige.id, VESTIGE_REST_TICKS),
            // An item flies as a Vestige does.
            Dropped::Item(..) if poured => (found.character.take_id(), POURED_REST_TICKS),
            Dropped::Item(..) | Dropped::Quest(..) => (found.character.take_id(), VESTIGE_REST_TICKS),
            Dropped::AmmoBox | Dropped::Chest { .. } => (found.character.take_id(), AMMO_REST_TICKS),
        };
        found.gear_changed = true;
        let (rests, until) = (self.clock + flies, self.clock + DROP_TICKS);
        self.drops.push(Drop { player, id, what, at, from, poured, rests, until });
    }

    /// Takes every drop at rest a player has walked over, on their level with nothing solid between, and has room
    /// for, and lets go of those that have lain their time, a Vestige to their mail and an item kept as a found item
    /// is, telling their player so their page stops showing them.
    pub(crate) fn pick_up_drops(&mut self) {
        let clock = self.clock;
        let mut kept = Vec::with_capacity(self.drops.len());
        let mut expired = Vec::new();
        for drop in std::mem::take(&mut self.drops) {
            let Some(body) = self.players.get(&drop.player).map(|found| found.fighter.body) else { continue };
            let near = libm::hypot(body.x - drop.at[0], body.y - drop.at[1]) <= PICK_UP_REACH
                && self.within_reach(&body, drop.at);
            let Some(found) = self.players.get_mut(&drop.player) else { continue };
            if clock >= drop.until {
                found.gear_changed = true;
                match drop.what {
                    Dropped::Vestige(vestige) => found.character.post(Source::LeftLying, Posted::Vestige(vestige)),
                    Dropped::Item(item, level) => keep_lying(&mut found.character, (item, level), Source::LeftLying),
                    // A chest never goes unopened: it pays its player as it goes.
                    Dropped::Chest { tier, level } => expired.push((drop.player, (tier, level), drop.at)),
                    Dropped::Quest(quest, _) => _ = found.character.finish_quest(&quest),
                    Dropped::AmmoBox => {}
                }
                continue;
            }
            let character = &mut found.character;
            let taken = clock >= drop.rests
                && near
                && match &drop.what {
                    Dropped::Vestige(vestige) => character.pick_up(vestige.clone()),
                    // A quest's Atheric is taken up as its quest finished, which gives it, once a character.
                    Dropped::Item(item, _) => match quest_of(item) {
                        Some(quest) => {
                            character.finish_quest(quest);
                            true
                        }
                        None => character.pick_up_item(item.clone()),
                    },
                    Dropped::AmmoBox => character.take_ammo_box(),
                    Dropped::Chest { .. } => false,
                    // Never refused: a quest's Atheric is kept over the vault's limit if it must be.
                    Dropped::Quest(quest, _) => {
                        character.finish_quest(quest);
                        true
                    }
                };
            if taken {
                found.gear_changed = true;
                found.character.boxes_taken += u32::from(drop.what == Dropped::AmmoBox);
                found.fighter = found.armed(found.fighter);
            } else {
                kept.push(drop);
            }
        }
        self.drops = kept;
        for (player, chest, at) in expired {
            self.pay_chest(player, chest, at, crate::public::Paid::Lapsed);
        }
    }

    /// Sends every Vestige still lying for a player to their mail, keeps every item as a found item is, and takes all
    /// their drops off the ground. Their host calls it as they leave, before it reads their character for its last
    /// save, so the save keeps the Vestiges and items.
    pub fn mail_lying(&mut self, player: PlayerId) {
        // A chest is never lost: opened for them first, whatever their host called before.
        self.open_chests_of(player);
        let Some(found) = self.players.get_mut(&player) else { return };
        let (theirs, others) = std::mem::take(&mut self.drops).into_iter().partition(|drop| drop.player == player);
        self.drops = others;
        for drop in theirs {
            found.gear_changed = true;
            match drop.what {
                Dropped::Vestige(vestige) => found.character.post(Source::LeftBehind, Posted::Vestige(vestige)),
                Dropped::Item(item, level) => keep_lying(&mut found.character, (item, level), Source::LeftBehind),
                Dropped::Quest(quest, _) => _ = found.character.finish_quest(&quest),
                Dropped::AmmoBox | Dropped::Chest { .. } => {}
            }
        }
    }

    /// Takes every drop off the ground, each Vestige still lying to its player's mail and each item kept as a found
    /// item is, as a wipe starts a run over.
    pub(crate) fn mail_all_lying(&mut self) {
        for drop in std::mem::take(&mut self.drops) {
            let Some(found) = self.players.get_mut(&drop.player) else { continue };
            found.gear_changed = true;
            match drop.what {
                Dropped::Vestige(vestige) => found.character.post(Source::LeftLying, Posted::Vestige(vestige)),
                Dropped::Item(item, level) => keep_lying(&mut found.character, (item, level), Source::LeftLying),
                Dropped::Quest(quest, _) => _ = found.character.finish_quest(&quest),
                Dropped::AmmoBox | Dropped::Chest { .. } => {}
            }
        }
    }

    /// The drops lying for a player.
    pub fn drops_for(&self, player: PlayerId) -> impl Iterator<Item = &Drop> {
        self.drops.iter().filter(move |drop| drop.player == player)
    }

    /// A shot a player's fighter loosed, spent from their Ranged weapon's ammunition; a foe's spends nothing.
    pub(crate) fn spent_shot(&mut self, shooter: PlayerId) {
        if let Some(found) = self.players.get_mut(&shooter) {
            found.character.spend_shot();
            found.gear_changed = true;
        }
    }
}

/// What `find` gives a player to lay on the ground: the Vestiges it answers, then the items it finds as themselves.
pub(crate) fn laid(character: &mut Character, find: impl FnOnce(&mut Character) -> Vec<Vestige>) -> Vec<Dropped> {
    let (vestiges, items) = character.laying(find);
    spoils(vestiges, items)
}

/// Vestiges, then items each with its foe's level, as drops to lay.
pub(crate) fn spoils(vestiges: impl IntoIterator<Item = Vestige>, items: Vec<(Item, u8)>) -> Vec<Dropped> {
    let items = items.into_iter().map(|(item, level)| Dropped::Item(item, level));
    vestiges.into_iter().map(Dropped::Vestige).chain(items).collect()
}

/// An item left lying, kept as a found item is (its nine, else the vault, else a Normal one posted); a finer one
/// with no room comes as a Vestige of its colour, posted as a Vestige left lying is, so nothing found is lost; a
/// quest's Atheric is kept as its quest finished.
fn keep_lying(character: &mut Character, (item, level): (Item, u8), source: Source) {
    if let Some(quest) = quest_of(&item) {
        character.finish_quest(quest);
        return;
    }
    if let Some(vestige) = character.keep_found(item, level) {
        character.post(source, Posted::Vestige(vestige));
    }
}

/// The quest an item laid as itself finishes when taken: a quest's Atheric, as a hidden mission lays it
/// (`widows_walk.rs`).
fn quest_of(item: &Item) -> Option<&'static str> {
    let named = item.named.as_deref()?;
    gear::atheric_bounty::bounties().iter().find(|bounty| bounty.item == named).map(|bounty| bounty.id.as_str())
}

/// The way each of `count` drops thrown from `from` goes: in a fan toward `body`, `FAN_HALF` either side.
fn fan(from: [f64; 3], body: [f64; 2], count: usize) -> impl Iterator<Item = f64> {
    let toward = combat::sight::bearing([from[0], from[1]], body);
    (0..count).map(move |place| toward + ((place as f64 + 0.5) / count as f64 * 2.0 - 1.0) * FAN_HALF)
}

#[cfg(test)]
#[path = "drops_tests.rs"]
pub(crate) mod drops_tests;
