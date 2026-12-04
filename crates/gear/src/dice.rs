//! Gear's dice: a hash of the room's seed, its tick, the player and what the roll is for, so the same room gives the
//! same loot from the same seed and no two players, ticks or questions share a roll.

/// What a roll decides.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Purpose {
    /// Whether a kill leaves a Vestige.
    Drops = 1,
    /// The colour of a Vestige dropped.
    Colour = 2,
    /// The slot a Vestige holds an item for.
    Slot = 3,
    /// The colour a Vestige opens to.
    Opens = 4,
    /// The kind of item a lesser Vestige opens to, or which named item a Legendary or Atheric one does.
    Which = 5,
    /// A rolled item's look, or a ship module's name; past it (1), a rolled Legendary's island resource.
    Name = 6,
    /// A rolled item's traits, column by column (the column times 8 and the node added to the purpose's number).
    Traits = 16,
    /// The Essence a dismantled Legendary gives back.
    Essence = 7,
    /// Whether a weapon is made with an element, and which.
    Element = 8,
    /// Whether a foe stands with a shield, and its element (the foe's place, twice, added to the purpose's number).
    Shield = 9,
    /// Which emblems the Tailor sells on a day (the place in the list added to the purpose's number).
    Emblem = 10,
    /// Whether a kill leaves an Ammo box.
    AmmoBox = 11,
    /// Which cosmetics a seller shows on a day (the place in the list added to the purpose's number).
    Cosmetic = 12,
    /// A faction's package: whether its Vestige is Legendary, and its slot.
    Package = 40,
    /// A guild package, as a faction's: whether its Vestige is Legendary, and its slot.
    GuildPackage = 48,
    /// Where Shape stands in a week, and the order his wares are shuffled in.
    Shape = 44,
    /// Where a patrol stands a foe, what kind and its level (the try added to the purpose's number).
    Patrol = 64,
    /// Whether a source of the ship's salvage holds a module, its colour and its slot (the question added).
    ShipModule = 1_000,
    /// How much of each ship material salvage holds (the material added).
    ShipMaterial = 1_010,
    /// A port's officers of the day: post, name and traits (each offer on a dice of its own, its place the tick).
    Recruit = 1_100,
    /// Whether a boarded deck's officer joins the winner, and who it is.
    Taken = 1_900,
    /// A passage's cache: its fragments' stock and count, and whether a cold lantern is found (the question added).
    Passage = 1_200,
    /// A Breach's clear: its Vestiges' slots, and its last encounter's chances at the dye and the horse.
    Breach = 2_000,
    /// How much of the island's resource a chest or a search holds, and whether it holds any, an event's chest's at
    /// 20 (the question added); and, apart, which places a patrol's chests and which containers are searchable stand at
    /// (`room::finds`).
    Find = 2_100,
    /// Whether a world's or a dungeon's Vestige opens to a piece of the house pledged to, and which
    /// (`vestige::house_drop`).
    HouseDrop = 3_000,
    /// Which task a patrol beacon gives (`room::patrol_tasks`).
    PatrolTask = 3_100,
    /// Whether a rare emblem drops: an island's for a kill, a playlist's for a run, a faction's from a package (the
    /// kind added).
    EmblemDrop = 3_200,
    /// Whether a dye found in play drops: from a dungeon, a playlist, an event, a foe or a package (`cosmetics.rs`).
    CosmeticDrop = 3_300,
    /// Whether a source gives one of its unique pieces of furniture (`furniture::UniqueSource`, its number added).
    Furniture = 3_400,
    /// Whether an Atheric quest's find drops (the quest's place added).
    AthericQuest = 3_500,
    /// Whether a player's Craft crits: Crescendo's blow (the foe's number added) or Full Draw's arrow.
    Craft = 3_600,
    /// A life skill's gather: the material drawn, its yield and the chance of one more, and whether Aurem is found
    /// and how much (the question added).
    Gather = 3_700,
    /// A dead body searched in a block of a hub town's forest, or a questline's cache opened (`forest_week.rs`): the
    /// material drawn, its yield, whether Aurem is found and how much, and whether a material is (the question
    /// added).
    Dead = 3_800,
    /// A fishing line's catch as the fish bites (`fishing::catch`), its draws in turn added; and a weapon from the
    /// water's colour and slot are the world's own purposes.
    Fishing = 3_900,
}

/// One player's dice for one tick of one room.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Dice {
    pub seed: u64,
    pub tick: u64,
    pub player: u32,
}

/// SplitMix64's finaliser: every bit of the input moves every bit of the output.
fn mix(value: u64) -> u64 {
    let mut mixed = value.wrapping_add(0x9E37_79B9_7F4A_7C15);
    mixed = (mixed ^ (mixed >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    mixed = (mixed ^ (mixed >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    mixed ^ (mixed >> 31)
}

impl Dice {
    /// A number in [0, 1) for this purpose, and for the `nth` of several rolls with the same purpose.
    #[must_use]
    pub fn roll(&self, purpose: Purpose, nth: u32) -> f64 {
        self.roll_numbered(purpose as u32 + nth)
    }

    /// A number in [0, 1) for a roll numbered outside the purposes, for dice of a seed no room's dice share.
    #[must_use]
    pub fn roll_numbered(&self, number: u32) -> f64 {
        let asked = u64::from(self.player) << 32 | u64::from(number) << 8;
        let hashed = mix(mix(mix(self.seed) ^ self.tick) ^ asked);
        (hashed >> 11) as f64 / (1_u64 << 53) as f64
    }

    /// One of `count` choices, evenly; 0 when there are none.
    #[must_use]
    pub fn pick(&self, purpose: Purpose, nth: u32, count: usize) -> usize {
        let picked = (self.roll(purpose, nth) * count as f64) as usize;
        picked.min(count.saturating_sub(1))
    }

    /// The index of the weight the roll lands in, its chance by its share of the whole; the last when every weight
    /// is none.
    #[must_use]
    pub fn weighted(&self, purpose: Purpose, nth: u32, weights: &[u32]) -> usize {
        let total: u32 = weights.iter().sum();
        let mut landed = self.roll(purpose, nth) * f64::from(total);
        for (index, weight) in weights.iter().enumerate() {
            let weight = f64::from(*weight);
            if landed < weight {
                return index;
            }
            landed -= weight;
        }
        weights.len().saturating_sub(1)
    }
}
