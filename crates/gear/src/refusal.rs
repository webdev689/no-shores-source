//! Why an ask is refused, each by its number: the room answers a refusal as its number plus one (`answer_code`), which
//! the page reads in its own list (`refusals.ts` `REFUSALS`), so a refusal's number never moves and a new one goes
//! last.

/// Why an ask was refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refusal {
    NoSuchItem,
    NoSuchVestige,
    /// The item does not go in that slot.
    DoesNotFit,
    /// The player's level is below the item's.
    TooLow,
    /// An Atheric is already worn in a loadout, or in the armour.
    OneAtheric,
    /// The slot it would be carried in already holds nine.
    CarriedFull,
    VaultFull,
    VestigesFull,
    /// Only in a social space.
    NotHere,
    /// Where the item is does not allow it: worn, or in the vault.
    WrongPlace,
    /// The item's XP has not reached the column.
    Locked,
    NoSuchNode,
    AlreadyBought,
    NotBought,
    /// Not enough of what it costs.
    Short,
    NoFruit,
    FullOfXp,
    NoSuchEmblem,
    /// The player does not keep that emblem or cosmetic.
    NotKept,
    /// The player keeps that emblem, cosmetic or cape already.
    Kept,
    /// The Tailor or the Tack does not sell it that day.
    NotSold,
    NoSuchFaction = 24,
    /// The player is not pledged to the faction.
    NotPledged,
    /// The player is pledged to the faction already.
    Pledged,
    /// The player's rank with the faction is too low.
    RankTooLow,
    /// The faction holds no package for the player.
    NoPackage,
    /// The Art's bar is not full.
    NotReady,
    /// The Art is at its highest level.
    LevelMost,
    /// The player owns the fragment already.
    Owned,
    NoSuchCosmetic,
    /// An Art has no fragment at that place.
    NoSuchFragment,
    /// The bounty board opens after the prologue. The board's refusals are numbered apart, answered 81 to 85, so a list
    /// growing above them never moves them.
    BoardShut = 80,
    /// No such place, a board of another day than the room's, or a room whose day is behind the character's record.
    NoSuchBounty,
    BountyHeld,
    /// Not held, or its count short of its target.
    BountyNotDone,
    BountyPaid,
    NoSuchOfficer = 130,
    /// The player is pledged to no faction, whose counter signs officers on.
    NoPledge = 131,
    /// Eight officers are kept already.
    CrewFull = 132,
    /// Two officers are ashore already.
    AshoreFull = 133,
    /// The officer offered is in the crew already.
    OfficerKept = 134,
    /// No keeper has that number.
    NoSuchKeeper = 135,
    /// No goal of the player's task asks a word with that keeper.
    NothingToSay = 136,
    /// No fragment choice waits for that Art.
    NoChoice = 137,
    /// The keeper offers no quest waiting to be acquired.
    NothingOffered = 138,
    /// No letter of that number waits in the mail, or none at all: answered as 141.
    NoSuchLetter = 140,
    /// The guild's asks: no such guild bounty this week, one the guild has not finished, one claimed already this
    /// week, a member who joined since the week turned, and a player in no guild (the room's).
    NoSuchGuildBounty = 150,
    GuildBountyNotDone = 151,
    GuildBountyClaimed = 152,
    JoinedThisWeek = 153,
    NotInGuild = 154,
    /// An outpost's asks (`room::outpost`): asked off its guild's outpost; the treasury is full; nothing being built
    /// needs that; the stores hold none for the player today; the horn sounded this week; the accounts did not
    /// answer; the guild boss stands; the last ask is unanswered; not the founder or an admin; no horn stands.
    NotAtOutpost = 155,
    TreasuryFull = 156,
    NothingNeeds = 157,
    StoresEmpty = 158,
    HornSounded = 159,
    OutpostTrouble = 160,
    HornFoeStands = 161,
    AskInFlight = 162,
    HornNotLeader = 163,
    NoHorn = 164,
    /// Past the account's limit on outpost asks, which the accounts answer so: never a refusal of the ask itself.
    TooManyAsks = 165,
    /// The Harbourmaster's asks: the shipyard has no hull of that number (answered as 167); the player keeps no ship
    /// of that hull, or none at all; no such dress; no word of the shipyard's lists has that place; the ship asked to
    /// be sailed is the one sailed; the ship asked to be named bears that name already; and a free name asked for a
    /// ship named already, which is the shipyard's renaming, asked as one.
    NoSuchShip = 166,
    NoShip = 167,
    NoSuchDress = 168,
    NoSuchName = 169,
    Sailed = 170,
    Called = 171,
    Named = 172,
    /// The passages' asks (`dive.rs`): no dive under way, or one of another island or week; no onward mouth of that
    /// number; the zone's deal not done while the player was in it; no lamp to light here, or none lit this week to
    /// begin at; the lamp not lit for the player; the lamp's guard still standing; out of reach of the lamp or a
    /// mouth; asked outside a passage zone or its patrol zone (the room's); asked of a zone whose week's web has
    /// turned, but Home at a lamp already lit; a dead lamp or the lamp lit already; asked while fallen; a hold begun
    /// while a foe stands near its piece.
    NoDive = 173,
    NoSuchMouth = 174,
    DealNotDone = 175,
    NoLamp = 176,
    LampNotLit = 177,
    LampGuarded = 178,
    NotAtMouth = 179,
    NotInPassage = 180,
    Shifted = 181,
    AlreadyLit = 182,
    Fallen = 183,
    FoesNear = 184,
    /// The Cabinetmaker's: the most of a piece of furniture is held already (`furniture.rs`).
    FurnitureFull = 185,
    /// An Atheric the character has never held, which the Compendium cannot give back.
    NeverHeld = 186,
    /// A cast refused (`room::angling`): no rod held; no water where the look meets it, or too far under it; a room
    /// fished nowhere in (a dungeon, a port city's streets, a social space); in a fight; on horseback; fallen; with the
    /// menu open; and off a deck while the ship is under way or fighting.
    NoRod = 187,
    NoWater = 188,
    NoFishingHere = 189,
    FishingInFight = 190,
    FishingMounted = 191,
    FishingFallen = 192,
    FishingMenuOpen = 193,
    ShipNotAtRest = 194,
    /// A storehouse's hoard, while a guard of its storehouse still stands (the room's).
    HoardGuarded = 195,
    /// A storehouse's hoard this character has opened already.
    HoardOpened = 196,
    /// Digging where no chart this character holds marks a cache.
    NoChart = 197,
    /// A dig at a chart's mark that turned up nothing: the chart was wrong, and is spent.
    NothingBuried = 198,
    /// A chart in the mail, while the character holds the most charts.
    ChartsFull = 199,
    /// The Angler's: fewer of a kind of fish held than a ware costs (`angler.rs`).
    FishShort = 203,
}
