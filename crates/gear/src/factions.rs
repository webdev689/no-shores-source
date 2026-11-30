//! The factions, after Destiny 1's: three, each keeping one of the Arts. A player pledges to one at a time at its
//! counter, the first time freely and after that for Aurem; while pledged and wearing its cape, every kill earns the
//! faction reputation as well as XP, without end. Ranks earn a Legendary Vestige at the second and from the third a
//! package to collect at its counter, which now and then holds the faction's emblem, and very rarely its dye. Like
//! Destiny's, each sells gear of its own,
//! armour from the second rank and weapons from the third, Legendary and drawn in a colour no other gear wears. The
//! faction of an Art also raises it and sells its Core fragments (`art_levels.rs`). Its numbers are
//! `content/gear/factions.json`'s, which the client reads too.

use crate::asks::{Done, Here, Refusal};
use crate::catalogue::{NamedDef, catalogue};
use crate::character::{CARRIED_MOST, Character, VESTIGES_MOST, Vestige};
use crate::dice::{Dice, Purpose};
use crate::emblems::EmblemSource;
use crate::furniture::{PACKAGE_UNIQUE, UniqueSource};
use crate::item::NAMED_LEVEL;
use crate::kinds::Slot;
use crate::rarity::Rarity;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

/// One faction: its number on the wire (from 1), key, name, the Art it keeps (by the Art's number), its cape (a named
/// item's id), its emblem (a rare drop from its packages) and its dye (a very rare one from them).
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
pub struct FactionDef {
    pub id: u8,
    pub key: String,
    pub name: String,
    pub art: u8,
    pub cape: String,
    pub emblem: String,
    pub dye: String,
    /// The armour set and weapon metal its armour and weapons are drawn in, which the room lets others see.
    pub gear: FactionGear,
}

/// A faction's own look: its armour set and its weapon metal.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
pub struct FactionGear {
    pub armour: String,
    pub metal: String,
}

/// Everything in `content/gear/factions.json` the rules read.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FactionsDef {
    pub pledge_switch_aurem: u32,
    pub reputation_per_rank: u64,
    /// The rank at which a faction gives its Legendary Vestige, once (the owner's, in place of its dye).
    pub vestige_rank: u32,
    pub packages_from_rank: u32,
    pub package_aurem: u32,
    pub package_legendary_from_level: u8,
    pub package_legendary_share: f64,
    pub cape_aurem: u32,
    pub armour_rank: u32,
    pub armour_aurem: u32,
    pub weapon_rank: u32,
    pub weapon_aurem: u32,
    pub fragment_aurem: u32,
    pub fragment_rank: u32,
    /// What a faction's first-tier bounty pays in its reputation, whatever the player's level (`bounties`).
    pub bounty_reputation: u32,
    pub factions: Vec<FactionDef>,
}

impl FactionsDef {
    /// A faction by its number.
    #[must_use]
    pub fn faction(&self, id: u8) -> Option<&FactionDef> {
        self.factions.iter().find(|faction| faction.id == id)
    }

    /// The faction that keeps an Art, by the Art's number.
    #[must_use]
    pub fn of_art(&self, art: u8) -> Option<&FactionDef> {
        self.factions.iter().find(|faction| faction.art == art)
    }

    /// The faction whose cape a named item is.
    #[must_use]
    pub fn of_cape(&self, named: &str) -> Option<&FactionDef> {
        self.factions.iter().find(|faction| faction.cape == named)
    }

    /// What a faction's piece costs in Aurem, and the rank it is sold from: the cape from none, to the pledged alone.
    #[must_use]
    pub fn terms(&self, named: &NamedDef) -> (u32, u32) {
        if named.kind.weapon() {
            (self.weapon_aurem, self.weapon_rank)
        } else if named.kind.armour() {
            (self.armour_aurem, self.armour_rank)
        } else {
            (self.cape_aurem, 0)
        }
    }
}

/// A faction's wares, by its number: the named items the catalogue says it sells, in the catalogue's order, which
/// numbers them on the wire; the cape first.
#[must_use]
pub fn wares(faction: u8) -> Vec<&'static NamedDef> {
    let Some(def) = factions().faction(faction) else { return Vec::new() };
    catalogue().items.iter().filter(|named| named.faction.as_deref() == Some(def.key.as_str())).collect()
}

/// The factions' file built into the rules, read once.
///
/// # Panics
///
/// Never for the file in the repository, which `the_factions_file_reads_whole` reads.
#[must_use]
pub fn factions() -> &'static FactionsDef {
    static READ: OnceLock<FactionsDef> = OnceLock::new();
    READ.get_or_init(|| {
        serde_json::from_str(include_str!("../../../content/gear/factions.json"))
            .expect("content/gear/factions.json reads: its test says so")
    })
}

/// Where a player stands with the factions: the one they are pledged to (0 none), and for each faction by its number
/// less one, the reputation earned with it and how many of its packages they have collected.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(default)]
pub struct Allegiance {
    pub pledge: u8,
    pub reputation: Vec<u64>,
    pub collected: Vec<u32>,
    /// Keys this room does not know, from a later room's save, written back as read, so a room rolled back to
    /// this one or later keeps them.
    #[serde(flatten)]
    pub unknown: crate::character::UnknownKeys,
}

impl Allegiance {
    /// As kept, made whole: a pledge to no faction the rules know is none, and a count for every faction.
    #[must_use]
    pub fn kept(mut self) -> Self {
        let count = factions().factions.len();
        if factions().faction(self.pledge).is_none() {
            self.pledge = 0;
        }
        self.reputation.resize(count, 0);
        self.collected.resize(count, 0);
        self
    }
}

/// A faction's place in the lists, by its number.
fn place(faction: u8) -> Option<usize> {
    factions().factions.iter().position(|found| found.id == faction)
}

impl Character {
    /// The reputation earned with a faction.
    #[must_use]
    pub fn reputation(&self, faction: u8) -> u64 {
        place(faction).and_then(|at| self.allegiance.reputation.get(at)).copied().unwrap_or(0)
    }

    /// The rank reached with a faction: one for each whole share of reputation, without end.
    #[must_use]
    pub fn rank(&self, faction: u8) -> u32 {
        u32::try_from(self.reputation(faction) / factions().reputation_per_rank.max(1)).unwrap_or(u32::MAX)
    }

    /// The packages a faction holds for the player to collect: one for each rank from the first that gives one, less
    /// those collected.
    #[must_use]
    pub fn packages(&self, faction: u8) -> u32 {
        let earned = self.rank(faction).saturating_sub(factions().packages_from_rank.saturating_sub(1));
        let collected = place(faction).and_then(|at| self.allegiance.collected.get(at)).copied().unwrap_or(0);
        earned.saturating_sub(collected)
    }

    /// The faction whose cape the player wears, if any.
    #[must_use]
    pub fn cape_worn(&self) -> Option<u8> {
        let cloak = self.worn(Slot::Cloak)?;
        factions().of_cape(cloak.named.as_deref()?).map(|faction| faction.id)
    }

    /// Reputation as much as `xp`, raised by the guild's reputation boon, to the faction pledged, while its cape is
    /// worn. Every source passes its base, so the boon raises each once.
    pub(crate) fn earn_reputation(&mut self, xp: u32) {
        let pledge = self.allegiance.pledge;
        if pledge == 0 || self.cape_worn() != Some(pledge) {
            return;
        }
        self.add_reputation(pledge, crate::guild::Boons::more(xp, self.boons.reputation));
    }

    /// Reputation with a faction, cape or none, as it is: a deed's raised already, and a faction's bounty its own.
    pub(crate) fn add_reputation(&mut self, faction: u8, amount: u32) {
        self.allegiance = std::mem::take(&mut self.allegiance).kept();
        if let Some(reputation) = place(faction).and_then(|at| self.allegiance.reputation.get_mut(at)) {
            *reputation = reputation.saturating_add(u64::from(amount));
        }
    }

    /// Whether a faction's bounty counts now: while the player is pledged to it and wears its cape, as its reputation
    /// is earned in the world.
    #[must_use]
    pub fn serves(&self, faction: u8) -> bool {
        faction != 0 && self.allegiance.pledge == faction && self.cape_worn() == Some(faction)
    }

    /// Pledges to a faction at its counter: freely the first time, for Aurem after; reputation with each is kept, the
    /// opening is told of it, and the house gives its own torso piece at Magic the first time the character pledges to
    /// it (`give_house_piece`).
    pub(crate) fn pledge(&mut self, faction: u8, here: Here, dice: &Dice) -> Result<Option<Done>, Refusal> {
        factions().faction(faction).ok_or(Refusal::NoSuchFaction)?;
        if !here.social {
            return Err(Refusal::NotHere);
        }
        if self.allegiance.pledge == faction {
            return Err(Refusal::Pledged);
        }
        let cost = if self.allegiance.pledge == 0 { 0 } else { factions().pledge_switch_aurem };
        if self.materials.aurem < cost {
            return Err(Refusal::Short);
        }
        self.materials.aurem -= cost;
        // Before the pledge changes the quest walked: the keepers' gifts the opening still held are given, and it is
        // told, its last goal being this pledge.
        self.give_gifts_ahead();
        self.tell(&crate::quests::Event::Pledge);
        self.allegiance = std::mem::take(&mut self.allegiance).kept();
        self.allegiance.pledge = faction;
        self.give_house_piece(faction, dice);
        Ok(None)
    }

    /// Buys one of a faction's wares at its counter, by its place among them, carried with its slot's items: the cape
    /// pledged to it, one kept at a time, at any level; its armour and weapons from their ranks, pledged or not, as a
    /// switch keeps the reputation earned, and from level 20, the level they are made at. Its armour and weapons roll
    /// their traits, one always the faction's own, and a weapon may roll an element, as every weapon made does
    /// (`vestige::made_named`).
    pub(crate) fn buy_faction_ware(
        &mut self,
        faction: u8,
        ware: u8,
        here: Here,
        dice: &Dice,
    ) -> Result<Option<Done>, Refusal> {
        factions().faction(faction).ok_or(Refusal::NoSuchFaction)?;
        if !here.social {
            return Err(Refusal::NotHere);
        }
        let named = *wares(faction).get(usize::from(ware)).ok_or(Refusal::NoSuchItem)?;
        let (aurem, rank) = factions().terms(named);
        let slot = named.kind.slot();
        if slot == Slot::Cloak {
            if self.allegiance.pledge != faction {
                return Err(Refusal::NotPledged);
            }
            if self.items.values().any(|(item, _)| item.named.as_deref() == Some(named.id.as_str())) {
                return Err(Refusal::Kept);
            }
        } else if self.rank(faction) < rank {
            return Err(Refusal::RankTooLow);
        } else if self.level() < NAMED_LEVEL {
            return Err(Refusal::TooLow);
        }
        if self.carried_in(slot) >= CARRIED_MOST {
            return Err(Refusal::CarriedFull);
        }
        if self.materials.aurem < aurem {
            return Err(Refusal::Short);
        }
        self.materials.aurem -= aurem;
        let id = self.take_id();
        let item = crate::vestige::made_named(id, named, slot, dice);
        self.items.insert(id, (item, crate::character::At::Carried));
        Ok(None)
    }

    /// Collects one of a faction's packages at its counter: a Vestige at the player's level for a slot of the dice's,
    /// Rare or now and then Legendary, and Aurem; and now and then the faction's emblem, until it is kept, and one of
    /// the faction's unique pieces of furniture not yet found.
    pub(crate) fn collect_package(&mut self, faction: u8, here: Here, dice: &Dice) -> Result<Option<Done>, Refusal> {
        let at = place(faction).ok_or(Refusal::NoSuchFaction)?;
        if !here.social {
            return Err(Refusal::NotHere);
        }
        if self.packages(faction) == 0 {
            return Err(Refusal::NoPackage);
        }
        self.give_package(Purpose::Package, dice)?;
        self.allegiance = std::mem::take(&mut self.allegiance).kept();
        self.allegiance.collected[at] += 1;
        let of = |source: &EmblemSource| *source == EmblemSource::Faction { faction };
        self.keep_by_chance(of, crate::emblems::PACKAGE_CHANCE, dice.roll(Purpose::EmblemDrop, 2));
        self.package_dye(faction, dice);
        let source = UniqueSource::Faction(&factions().factions[at].key);
        self.earn_unique(source, PACKAGE_UNIQUE, dice);
        Ok(None)
    }

    /// Gives each faction's Legendary Vestige at the player's level once its rank (`vestige_rank`) is reached, once
    /// ever, kept given by the faction's key beside the keepers' gifts. Kept as a first clear's is (`keep_paid`).
    pub(crate) fn give_rank_vestiges_due(&mut self) {
        let numbers = factions();
        for faction in &numbers.factions {
            let given = format!("rank-vestige:{}", faction.key);
            if self.rank(faction.id) < numbers.vestige_rank || self.quests.gifts.contains(&given) {
                continue;
            }
            self.quests.gifts.push(given);
            // No room's dice where it falls due, so its slot is rolled on the faction and the reputation reached.
            let dice = Dice { seed: u64::from(faction.id), tick: self.reputation(faction.id), player: 0 };
            let slot = Slot::VESTIGE[dice.pick(Purpose::Package, 1, Slot::VESTIGE.len())];
            let level = self.level().clamp(1, NAMED_LEVEL);
            self.keep_paid(Vestige { sure: true, ..Vestige::new(0, Rarity::Legendary, slot, level) });
        }
    }

    /// Gives a package, a faction's or a guild's, rolled by `purpose`: a Vestige at the player's level for a random
    /// slot, Rare or now and then Legendary from a level, and its Aurem.
    ///
    /// # Errors
    /// When ten Vestiges are carried already.
    pub(crate) fn give_package(&mut self, purpose: Purpose, dice: &Dice) -> Result<(), Refusal> {
        if self.vestiges_held(false) >= VESTIGES_MOST {
            return Err(Refusal::VestigesFull);
        }
        self.keep_package(purpose, dice);
        Ok(())
    }

    /// Gives a package that is paid once and never asked for again, whatever is carried: its Vestige kept as a first
    /// clear's is (`keep_paid`: carried, else the vault, else the mail).
    pub(crate) fn keep_package(&mut self, purpose: Purpose, dice: &Dice) {
        let numbers = factions();
        let level = self.level().clamp(1, NAMED_LEVEL);
        let legendary =
            level >= numbers.package_legendary_from_level && dice.roll(purpose, 0) < numbers.package_legendary_share;
        let rarity = if legendary { Rarity::Legendary } else { Rarity::Rare };
        let slot = Slot::VESTIGE[dice.pick(purpose, 1, Slot::VESTIGE.len())];
        self.keep_paid(Vestige::new(0, rarity, slot, level));
        self.materials.add_aurem(numbers.package_aurem);
    }
}

/// Whether a named item is one a faction sells, which no Vestige or Shape offers.
#[must_use]
pub fn sold_by_faction(named: &str) -> bool {
    catalogue().named(named).is_some_and(|found| found.faction.is_some())
}
