//! What the houses' quests and the opening give as their tasks are done (`quests.rs`): Aurem, a keeper's gift, the
//! first horse and ship, and of a house's Art the Art, its Tenets and fragments to choose; and the first ship and
//! horse handed to a save whose quest has passed or left the task that gives them; and a task's piece of gear.

use crate::arts::{EARNED_ART, EARNED_TENET_ONE, EARNED_TENET_TWO, FRAGMENTS, arts};
use crate::character::Character;
use crate::dice::Dice;
use crate::factions::factions;
use crate::horses::FIRST_HORSE;
use crate::item::NAMED_LEVEL;
use crate::mail::{Posted, Source};
use crate::quests::{PieceDef, QuestDef, RewardDef, quests};

/// The stream a task's piece rolls its traits from, apart from every drop's.
const PIECE_STREAM: u64 = 0x0070_6965_6365;

impl Character {
    /// A task's or a goal's reward: its Aurem, a keeper's gift (`give_gift`), the Bay, worn where no horse is (never a
    /// second: one horse of each coat), the Sloop to one who keeps no ship, and of its house's Art, the Art earned and
    /// worn at once, a Tenet earned, fragments to choose. A fragment beyond those the Art has left unowned and unchosen
    /// is its price at the counter in Aurem instead.
    pub(crate) fn reward(&mut self, faction: u8, reward: RewardDef) {
        self.materials.add_aurem(reward.aurem);
        if let Some(gift) = reward.gift {
            self.give_gift(gift);
        }
        if reward.ship {
            self.give_first_ship();
        }
        if reward.horse && !self.keeps_horse(FIRST_HORSE) {
            let worn = !self.may_ride();
            self.give_horse(FIRST_HORSE, worn);
        }
        let Some(art) = factions().faction(faction).map(|found| found.art) else { return };
        let Some(at) = arts().arts.iter().position(|found| found.id == art) else { return };
        self.arts = std::mem::take(&mut self.arts).kept();
        let earned = self.arts.earned.get_or_insert_with(Vec::new);
        let tenet = match reward.tenet {
            1 => EARNED_TENET_ONE,
            2 => EARNED_TENET_TWO,
            _ => 0,
        };
        if let Some(held) = earned.get_mut(at) {
            *held |= if reward.art { EARNED_ART } else { 0 } | tenet;
        }
        if reward.art {
            self.arts.worn = art;
        }
        let places = 0..u8::try_from(FRAGMENTS).unwrap_or(u8::MAX);
        let unowned = places.filter(|place| !self.owns_fragment(art, *place)).count();
        for _ in 0..reward.fragments {
            match self.quests.choices.get_mut(at) {
                Some(choices) if usize::from(*choices) < unowned => *choices += 1,
                _ => self.materials.add_aurem(factions().fragment_aurem),
            }
        }
    }

    /// Hands the Sloop to a player who keeps no ship but has walked past a task that gives it, as a save kept between
    /// its reward and the ship's coming, or a task moved, would leave them.
    pub(crate) fn give_ship_due(&mut self) {
        if self.has_ship() {
            return;
        }
        let passed = quests().quests.iter().enumerate().any(|(quest, def)| {
            let Some(place) = self.quests.place(quest) else { return false };
            let now = def.tasks.iter().position(|task| task.id == place.task);
            let given = def.tasks.iter().position(|task| task.reward.ship);
            given.is_some_and(|given| place.done || now.is_some_and(|now| now > given))
        });
        if passed {
            self.give_first_ship();
        }
    }

    /// Whether the task that hands over the first ship is off the player's quest: in a quest they no longer walk, as a
    /// pledge to a house before the Harbourmaster leaves the opening behind.
    pub(crate) fn ship_task_left(&self) -> bool {
        let giving = quests().quests.iter().position(|def| def.tasks.iter().any(|task| task.reward.ship));
        giving.is_some_and(|quest| self.quest_walked() != Some(quest))
    }

    /// Whether the player's quest no longer leads to the goal that gives the first horse (the round's Tack), as one
    /// who pledged before the round reached her has left it.
    pub(crate) fn horse_goal_left(&self) -> bool {
        let giving = |def: &QuestDef| def.tasks.iter().flat_map(|task| &task.goals).any(|goal| goal.reward.horse);
        quests().quests.iter().position(giving).is_some_and(|quest| self.quest_walked() != Some(quest))
    }

    /// Gives a task's piece of gear once a character, kept given by `key` ("quest/task") beside the keepers' gifts: of
    /// its kind and rarity at the player's level, its traits rolled from the number it takes, carried, else in the
    /// vault, else posted, never lost.
    pub(crate) fn give_quest_piece(&mut self, key: String, piece: PieceDef) {
        if self.quests.gifts.contains(&key) {
            return;
        }
        self.quests.gifts.push(key);
        let level = self.level().clamp(1, NAMED_LEVEL);
        let dice = Dice { seed: PIECE_STREAM, tick: u64::from(self.id_to_take()), player: 0 };
        let mut item = crate::vestige::rolled(0, piece.kind, piece.rarity, piece.kind.slot(), level, &dice);
        item.element = crate::element::rolled(item.kind, item.rarity, &dice);
        if !self.pick_up_item(item.clone()) {
            self.post(Source::Gift, Posted::Item(item));
        }
    }
}
