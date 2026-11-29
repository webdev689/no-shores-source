//! What a fight and the land give a player: a kill's XP and Aurem and the chance of a Vestige, for each player who
//! struck the foe; and a resource node's yield. Each foe is worth its kind's own times its rank's, more at a higher
//! level.

use crate::character::{At, CARRIED_MOST, Character, Stuff, VAULT_MOST, Vestige};
use crate::dice::Dice;
use crate::guild::Boons;
use crate::item::{Item, NAMED_LEVEL};
use crate::kinds::Slot;
use crate::rarity::Rarity;
use crate::source::Source;
use crate::vestige;
use crate::world::Difficulty;

/// The stream a Normal Vestige's item is rolled on (`unsealed`), apart from the roll of its colour.
const COMMON_STREAM: u64 = 0x636f_6d6d_6f6e;

/// The foes that give loot, as rewards know them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Foe {
    Skirmisher,
    Swordsman,
    Brute,
    Archer,
    Captain,
}

/// What a foe of its kind and rank is worth at level 5: XP, Aurem and its chance of a Vestige.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Worth {
    pub xp: u32,
    pub aurem: u32,
    pub vestige: f64,
}

/// What a resource node gives, and one more with Forager worn.
pub const NODE_YIELD: u16 = 3;
/// How long a player must have struck a foe before its death to share its kill, in the room's ticks of 1/60 s.
pub const SHARE_TICKS: u64 = 600;
/// A kill's pay by the foe's rank, Minor to Boss: its rank's health against a Major's (`foes::ranks`), so a kill pays
/// as it took to bring down. The kinds' own pay spans less than one rank's step, and their Aurem so little that a
/// higher rank pays more even at level 0, where a kill pays half.
pub const RANK_PAY: [f64; 5] = [0.6, 1.0, 2.2, 4.0, 7.0];

/// What a foe of its kind and rank (1 Minor to 5 Boss) is worth at level 5: its kind's XP and Aurem as a Major, times
/// its rank's pay, and its rank's chance of a Vestige.
#[must_use]
pub fn worth(foe: Foe, rank: u8) -> Worth {
    let (xp, aurem) = match foe {
        Foe::Skirmisher => (80.0, 7.0),
        Foe::Archer => (85.0, 7.0),
        Foe::Swordsman => (95.0, 7.0),
        Foe::Brute => (110.0, 8.0),
        Foe::Captain => (120.0, 8.0),
    };
    let pay = RANK_PAY[usize::from(rank.clamp(1, 5) - 1)];
    let rounded = |amount: f64| libm::round(amount * pay) as u32;
    Worth { xp: rounded(xp), aurem: rounded(aurem), vestige: vestige::chance(rank) }
}

/// A worth at the foe's level: times (5 + its level) ÷ 10.
pub(crate) fn at_level(amount: u32, foe_level: u8) -> u32 {
    amount * (5 + u32::from(foe_level)) / 10
}

/// What one player was paid for a kill.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Reward {
    pub xp: u32,
    pub aurem: u32,
}

/// A node whose garrison, cleared, pays each player who fought it, as Destiny 1's strikes paid on completion: a
/// mission's, a dungeon's or a world boss's, each more than the last, so a node's pay keeps the content's order where
/// its foes alone would not.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Clear {
    Mission,
    Dungeon,
    WorldBoss,
}

impl Clear {
    /// Its XP and Aurem at level 5: at level 20 a mission's 1,000 and 75, a dungeon's twice that, a world boss's four
    /// times.
    #[must_use]
    pub fn worth(self) -> (u32, u32) {
        match self {
            Clear::Mission => (400, 30),
            Clear::Dungeon => (800, 60),
            Clear::WorldBoss => (1_600, 120),
        }
    }
}

/// A Miniboss's rank, whose colours a dungeon's clear gives.
const MINIBOSS: u8 = 4;
/// A dungeon clear's chance of a Vestige on a Normal voyage, apart from its Miniboss's own.
pub(crate) const CLEAR_VESTIGE: f64 = 0.35;

impl Character {
    /// Rewards a kill of a foe of this kind and rank (1 Minor to 5 Boss) this player had a hand in: the XP, to them
    /// and to the weapon whose blow last landed (`weapon`) and their armour, to their worn Art, and as reputation to
    /// the faction pledged while its cape is worn; and the Aurem. A harder voyage pays more of each, and a guild's
    /// outposts more again (`guild::Boons`). What it drops is `loot_kill`'s.
    pub fn reward_kill(
        &mut self,
        foe: Foe,
        rank: u8,
        foe_level: u8,
        weapon: Option<Slot>,
        difficulty: Difficulty,
    ) -> Reward {
        self.reward_share(foe, (rank, foe_level), weapon, (difficulty, 1.0))
    }

    /// `reward_kill` at `share` of its XP and Aurem, as a passage zone's foe pays (`lamps::KILL_SHARE`).
    pub fn reward_share(
        &mut self,
        foe: Foe,
        (rank, foe_level): (u8, u8),
        weapon: Option<Slot>,
        (difficulty, share): (Difficulty, f64),
    ) -> Reward {
        let worth = worth(foe, rank);
        let shared = |amount: u32| libm::round(f64::from(amount) * share) as u32;
        self.pay((shared(worth.xp), shared(worth.aurem)), foe_level, weapon, difficulty)
    }

    /// What a kill of a foe of this rank and level leaves this player: Vestiges by its rank's chance, and from a
    /// Miniboss or a Boss items as themselves, each chance raised by a harder voyage, all from `source`, the content
    /// the kill was in. The items are kept (`keep_found`), or set aside to be laid while `laying`; the Vestiges, with
    /// any item there was no room for, are numbered here and returned to be laid.
    pub fn loot_kill(
        &mut self,
        rank: u8,
        foe_level: u8,
        difficulty: Difficulty,
        source: Source,
        dice: &Dice,
    ) -> Vec<Vestige> {
        self.loot_share((rank, foe_level), (difficulty, 1.0), source, dice)
    }

    /// `loot_kill` at `share` of its chances, as a passage zone's foe drops (`lamps::KILL_SHARE`).
    pub fn loot_share(
        &mut self,
        (rank, foe_level): (u8, u8),
        (difficulty, share): (Difficulty, f64),
        source: Source,
        dice: &Dice,
    ) -> Vec<Vestige> {
        let raised = difficulty.reward() * share;
        let chances = (vestige::chance(rank) * raised, vestige::item_chance(rank) * raised);
        self.loot(chances, rank, foe_level, source, dice)
    }

    /// More Vestiges of a kill, as a passage's Bountiful gives: its rank's chance times `share`, on dice apart from
    /// the kill's own.
    pub fn loot_more(&mut self, share: f64, rank: u8, foe_level: u8, source: Source, dice: &Dice) -> Vec<Vestige> {
        let dice = Dice { seed: dice.seed ^ 0x6d6f_7265, ..*dice };
        self.loot((vestige::chance(rank) * share, 0.0), rank, foe_level, source, &dice)
    }

    /// Pays a cleared node to a player who fought it: its clear's XP and Aurem at its level, raised by a harder voyage
    /// as a kill's are; and from a dungeon an item as itself, coloured as its Miniboss's, and a Vestige by
    /// `CLEAR_VESTIGE`, returned to be laid as `loot_kill`'s are, both from `source`.
    pub fn reward_clear(
        &mut self,
        clear: Clear,
        level: u8,
        difficulty: Difficulty,
        source: Source,
        dice: &Dice,
    ) -> Vec<Vestige> {
        self.reward_clear_share(clear, level, (difficulty, 1.0), source, dice)
    }

    /// `reward_clear` at `share` of its XP, Aurem and chances, as the week's dungeon run again pays
    /// (`Weekly::run_again_share`).
    pub fn reward_clear_share(
        &mut self,
        clear: Clear,
        level: u8,
        (difficulty, share): (Difficulty, f64),
        source: Source,
        dice: &Dice,
    ) -> Vec<Vestige> {
        let (xp, aurem) = clear.worth();
        let shared = |amount: u32| libm::round(f64::from(amount) * share) as u32;
        self.pay((shared(xp), shared(aurem)), level, None, difficulty);
        if clear != Clear::Dungeon {
            return Vec::new();
        }
        let raised = difficulty.reward() * share;
        self.loot((CLEAR_VESTIGE * raised, raised), MINIBOSS, level, source, dice)
    }

    /// Pays XP and Aurem worth so much at level 5, at `level` and the voyage's tier, as `earn_play_xp` takes XP.
    pub(crate) fn pay(
        &mut self,
        (xp, aurem): (u32, u32),
        level: u8,
        weapon: Option<Slot>,
        difficulty: Difficulty,
    ) -> Reward {
        let times = |amount: u32| {
            let raised = libm::round(f64::from(at_level(amount, level)) * difficulty.reward());
            u32::try_from(raised as u64).unwrap_or(u32::MAX)
        };
        let (base, aurem) = (times(xp), times(aurem));
        let boons = self.boons;
        let (xp, aurem) = (Boons::more(base, boons.xp), Boons::more(aurem, boons.aurem));
        // Reputation grows by the XP before the guild's XP boon: its own boon is applied as it is earned.
        self.earn_art_xp(xp);
        self.earn_reputation(base);
        self.earn_xp(xp, weapon);
        self.materials.add_aurem(aurem);
        Reward { xp, aurem }
    }

    /// XP earned by play, from a kill, a clear, a chest, a sinking or a bounty: the worn Art and the faction pledged
    /// (while its cape is worn) grow by it before Scholar's share, which is the gear's; then the character, their
    /// armour and `weapon`, as Destiny 1's every activity paid its reputation beside its XP.
    pub fn earn_play_xp(&mut self, xp: u32, weapon: Option<Slot>) {
        self.earn_art_xp(xp);
        self.earn_reputation(xp);
        self.earn_xp(xp, weapon);
    }

    /// Vestiges and items by their chances, coloured by `rank` at `level`, from `source`: the items kept, the
    /// Vestiges returned, a Normal one's item among the kept (`unsealed`).
    pub(crate) fn loot(
        &mut self,
        (vestiges, items): (f64, f64),
        rank: u8,
        level: u8,
        source: Source,
        dice: &Dice,
    ) -> Vec<Vestige> {
        let rolled = vestige::dropped(vestiges, rank, level, dice);
        let mut laid: Vec<Vestige> = rolled.into_iter().filter_map(|drop| self.unsealed(drop, source, dice)).collect();
        // An item there is no room for is laid as a Vestige of the content it dropped in, as a kill's own are.
        for item in vestige::found_items(items, rank, level, source, dice) {
            laid.extend(self.found(item, level.clamp(1, NAMED_LEVEL)).map(|vestige| vestige.from(source)));
        }
        laid
    }

    /// Keeps an item found as itself, numbered as it is taken: carried with its slot's, else in the vault. With both
    /// full a Normal one is posted as itself, as no common is ever sealed; anything finer comes back as a Vestige of
    /// its colour and slot at `level`, its foe's, to be laid, so nothing found is lost and none opens above what that
    /// foe could drop (a named item stands at 20, a cloak at 1, whatever its foe).
    pub fn keep_found(&mut self, item: Item, level: u8) -> Option<Vestige> {
        // In a passage zone it goes into the dive's haul, kept only once a lamp is lit (`dive.rs`).
        if self.haul_item(&item) {
            return None;
        }
        match self.stow(item) {
            None => None,
            Some(item) if item.rarity == Rarity::Normal => {
                self.post(crate::mail::Source::Found, crate::mail::Posted::Item(item));
                None
            }
            Some(item) => Some(Vestige::new(self.take_id(), item.rarity, item.bucket, level).from(item.source)),
        }
    }

    /// An item a kill, a clear or a find gives: set aside with `level`, its foe's, while `laying`, numbered as it goes
    /// so the next common's dice are its own (`unsealed`); else kept (`keep_found`). The haul takes it first.
    fn found(&mut self, item: Item, level: u8) -> Option<Vestige> {
        if self.laid.is_none() || self.passage.as_ref().is_some_and(|dive| dive.here) {
            return self.keep_found(item, level);
        }
        let id = self.take_id();
        self.laid.get_or_insert_default().push((Item { id, ..item }, level));
        None
    }

    /// Runs `find` with every item a kill, a clear or a find gives as itself set aside rather than kept, and answers
    /// them, each with its foe's level, beside what it answers: the room lays them on the ground for their player, as
    /// it lays a Vestige. A gift paid on the way is kept as ever.
    pub fn laying<T>(&mut self, find: impl FnOnce(&mut Self) -> T) -> (T, Vec<(Item, u8)>) {
        self.laid = Some(Vec::new());
        let found = find(self);
        (found, self.laid.take().unwrap_or_default())
    }

    /// Takes an item lying for this player off the ground into its slot's nine, else the vault; refused, leaving it
    /// lying, when both are full.
    pub fn pick_up_item(&mut self, item: Item) -> bool {
        self.stow(item).is_none()
    }

    /// Puts an item in its slot's nine, else the vault, numbered as it goes in; handed back when both are full.
    pub(crate) fn stow(&mut self, item: Item) -> Option<Item> {
        let at = if self.carried_in(item.bucket) < CARRIED_MOST {
            At::Carried
        } else if self.vaulted(item.kind.stock()) < VAULT_MOST {
            At::Vault
        } else {
            return Some(item);
        };
        let id = self.take_id();
        self.items.insert(id, (Item { id, ..item }, at));
        None
    }

    /// A Vestige rolled for this player, its colour, slot and level, from `source`: Magic or finer comes sealed,
    /// numbered and returned; a Normal one comes as the item it would have opened to, kept as a found item is
    /// (`keep_found`), so no common is ever sealed.
    pub fn unsealed(
        &mut self,
        (rarity, slot, level): (Rarity, Slot, u8),
        source: Source,
        dice: &Dice,
    ) -> Option<Vestige> {
        if rarity > Rarity::Normal {
            return Some(Vestige::new(self.take_id(), rarity, slot, level).from(source));
        }
        // Each on dice of its own, by the number it will take, so two commons of one kill are never one twice, and
        // apart from the kill's found items' stream.
        let seed = dice.seed ^ COMMON_STREAM ^ u64::from(self.id_to_take()).wrapping_mul(0x9E37_79B9_7F4A_7C15);
        let item = vestige::make(0, Rarity::Normal, slot, level, source, &Dice { seed, ..*dice })?;
        self.found(item, level)
    }

    /// Takes a Vestige off the ground into the carried ten; refused, leaving it lying, when they are full.
    pub fn pick_up(&mut self, vestige: Vestige) -> bool {
        if self.haul_vestige(&vestige) {
            return true;
        }
        if self.vestiges_held(false) >= crate::character::VESTIGES_MOST {
            return false;
        }
        // Numbered as it is taken, so a Vestige that fell for a character since replaced takes no number in use.
        let id = self.take_id();
        self.vestiges.insert(id, (Vestige { id, ..vestige }, false));
        true
    }

    /// Gathers a resource node of an island's resource (its place in the catalogue's list): three, four with Forager
    /// worn; what was taken under the stock's most. It counts toward the triumphs once a node, and goes in the
    /// Compendium's record as it is held, though spent before anything else keeps the record.
    pub fn gather(&mut self, resource: usize) -> u16 {
        let count = NODE_YIELD + u16::from(self.has_trait("forager"));
        if let Some(found) = crate::catalogue::catalogue().resources.get(resource) {
            self.count(&crate::triumphs::Moment::new("gathered", &[("resource", found.id.as_str())]));
        }
        let taken = self
            .haul_material(Stuff::Resource(resource), count)
            .unwrap_or_else(|| self.materials.add(Stuff::Resource(resource), count));
        self.collect_due();
        taken
    }
}
