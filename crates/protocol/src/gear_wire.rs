//! A player's gear on the wire: the ask an input carries, read into the room's and written back for tests, and the
//! player's own gear, written for them alone whenever it changes, with every column of every item's nodes spelled out
//! so a browser draws them without the rules.

use crate::finds_wire::OPEN_FIND;
use crate::lore_wire::FIND_LORE;
use crate::messages;
use crate::ship_wire::{BUY_SHIP, NAME_SHIP};
use flatbuffers::{FlatBufferBuilder, WIPOffset};
use gear::arts::ArtAsk;
use gear::{Ask, At, Kind, Rarity, Slot};
use room::{Asked, Grant, OutpostAsk};

pub use crate::gear_state_wire::gear_bytes;

pub(crate) use crate::item_wire::{column_number, item_offset};

/// The asks, by the number an input sends.
pub const WEAR: u8 = 1;
pub const TAKE_OFF: u8 = 2;
pub const BUY: u8 = 3;
pub const CHOOSE: u8 = 4;
pub const DISMANTLE: u8 = 5;
pub const IDENTIFY: u8 = 6;
pub const FEED: u8 = 7;
pub const STORE: u8 = 8;
pub const WITHDRAW: u8 = 9;
pub const STORE_VESTIGE: u8 = 10;
pub const WITHDRAW_VESTIGE: u8 = 11;
pub const VEND: u8 = 12;
pub const WEAR_EMBLEM: u8 = 13;
pub const BUY_EMBLEM: u8 = 14;
/// A module fed into another: the kept one in `item`, the fed one in `count`.
pub const INFUSE: u8 = 17;
/// The crew's asks: an officer of the day signed on (`column` the faction, `node` the offer), one stationed (`item` the
/// officer, `slot` the duty: 0 aboard, 1 at their post, 2 ashore), paid off, and their nodes bought and chosen
/// (`column`, `node`).
pub const RECRUIT: u8 = 58;
pub const STATION: u8 = 59;
pub const DISMISS: u8 = 60;
pub const TRAIN: u8 = 61;
pub const CHOOSE_OFFICER: u8 = 62;
pub const GATHER: u8 = 20;
/// One's chest from a public event opened, by its number among one's drops in `item`.
pub const OPEN_CHEST: u8 = 21;
pub const GRANT_VESTIGE: u8 = 30;
pub const GRANT_NAMED: u8 = 31;
pub const GRANT_ITEM: u8 = 32;
pub const GRANT_MATERIALS: u8 = 33;
pub const GRANT_XP: u8 = 34;
/// A status granted, never Tempest or Lashes, which come only with their Anima's cast: its number (combat's) in
/// `slot`, on the player (0) or every foe (1) in `node`, and its ticks in `count`, 0 for its own time.
pub const GRANT_STATUS: u8 = 35;
/// The Test Ground's grant of the Anima full, unless one is out, and both Tenets ready.
pub const GRANT_ARTS: u8 = 36;
/// The Ranged loadout's ammunition set to `count` parts of `gear::ammo::AMMO_FULL`.
pub const GRANT_AMMO: u8 = 37;
/// A loadout of `item_kind` worn: one carried, or a Normal one handed out.
pub const GRANT_WORN: u8 = 39;
/// An Art worn, by its number in `column`; a fragment set in its Core, the Art in `column`, the slot (0 to 2) in
/// `slot` and the fragment's place in its Art's list (0 to 5) in `node`.
pub const WEAR_ART: u8 = 40;
pub const SET_CORE: u8 = 41;
/// A First Mate and a Bosun of `level` signed on and sent ashore.
pub const GRANT_OFFICERS: u8 = 43;
/// A sea island's wreck scavenged, by its place in the island's list in `node`.
pub const SCAVENGE: u8 = 63;
/// A gather let go of before it is done: E released.
pub const STOP_GATHER: u8 = 67;
/// The prologue played, which the room keeps with the character.
pub const FINISH_PROLOGUE: u8 = 68;
/// A bounty taken or turned in: its place on the board in `node`, the day of the board shown in `item`, as the gear's
/// `day` sends it.
pub const TAKE_BOUNTY: u8 = 69;
pub const TURN_IN_BOUNTY: u8 = 70;
/// A letter taken from the mail, by its number in `item`; and every letter there is room for.
pub const TAKE_LETTER: u8 = 71;
pub const TAKE_ALL_LETTERS: u8 = 72;
/// An Art, its number in `column`, set at `level` owning all its fragments: the Test Ground's grant.
pub const GRANT_ART_LEVEL: u8 = 42;
/// A life skill, its number in `column`, set at `level`; and every node worked stood again: the Test Ground's grants.
pub const GRANT_SKILL_LEVEL: u8 = 44;
pub const GRANT_NODES_BACK: u8 = 45;
/// A Core slot with no fragment, as the gear message carries it.
pub const NO_FRAGMENT: u8 = 255;
/// A faction's asks, the faction's number in `column`: to pledge to it, to buy one of its wares (its place among
/// them in `node`), to collect a package.
pub const PLEDGE: u8 = 50;
pub const BUY_FACTION_WARE: u8 = 51;
pub const COLLECT_PACKAGE: u8 = 52;
/// An Art raised a level, or one of its fragments bought, at its faction's counter: the Art in `column`, the
/// fragment's place in `node`.
pub const RISE_ART: u8 = 53;
pub const BUY_FRAGMENT: u8 = 54;
/// A cosmetic worn, or bought from the Tailor or the Tack, by its number in `item`.
pub const WEAR_COSMETIC: u8 = 55;
pub const BUY_COSMETIC: u8 = 56;
/// One of the catalogue's ordinary pieces of furniture bought from the Cabinetmaker, by its place in `item`.
pub const BUY_FURNITURE: u8 = 103;
/// One of Shape's wares of the week bought, by its place in `node` and in `item` the number the room sent with it.
pub const BUY_FROM_SHAPE: u8 = 57;
/// A keeper spoken with, by their number in `column` (`gear::quests::keeper_key`), at their counter.
pub const SPEAK: u8 = 64;
/// A fragment chosen for a choice a house's road gave: the Art in `column`, the fragment's place in `node`.
pub const CHOOSE_FRAGMENT: u8 = 65;
/// A puzzle's point used, by its place among its goal's points in `column`.
pub const USE_POINT: u8 = 66;
/// Acquires the quest walked from the keeper who offers it (`column`: the keeper's number, as `SPEAK`'s).
pub const ACQUIRE: u8 = 85;
/// A return to the player's ship asked, which the room answers before the page leaves for the sea.
pub const TO_SHIP: u8 = 73;
/// A boarded deck's colours begun to be cut at their mast, E held; let go of by the gather's stop.
pub const CUT_COLOURS: u8 = 100;
/// A title kept worn, by its number plus one in `item`; 0 takes the worn one off.
pub const WEAR_TITLE: u8 = 101;
/// A whistle for the player's horse, which the room hears at once and answers with no word (`horses.rs`).
pub const WHISTLE: u8 = 102;
/// An Atheric ever held taken back out of the Compendium, by its catalogue id in `named`: anywhere.
pub const TAKE_OUT: u8 = 104;
/// The Atheric quest a keeper offers taken (`column`: the keeper's number, as `SPEAK`'s): at their counter.
pub const TAKE_QUEST: u8 = 105;
/// One of the Angler's wares bought for fish, by its place in content/fishing/angler.json's `wares` in `column`.
pub const BUY_FROM_ANGLER: u8 = 118;
/// A rod's skin worn, by its number in `column` (its place in content/fishing/angler.json's `skins` plus one; 0 the
/// plain rod).
pub const WEAR_ROD_SKIN: u8 = 119;
/// A node's act said done (`GATHER` began it), its number in `node` and `slot` 1 for a clean act, else 0.
pub const GATHER_DONE: u8 = 110;
/// A node's act half done, the tree creaking, which the room hears at once and answers with no word (`gather/`).
pub const CREAK: u8 = 112;
/// A guild bounty claimed, by its slot among the week's four in `column`.
pub const CLAIM_GUILD_BOUNTY: u8 = 75;
/// At a guild's outpost: Aurem deposited (`count`), a material delivered to a structure being built (`item` the
/// structure, `slot` the material, `count`), a material taken from the stores (`slot`, `count`), the War Horn sounded,
/// and the plot changed through the accounts.
pub const OUTPOST_DEPOSIT: u8 = 76;
pub const OUTPOST_DELIVER: u8 = 77;
pub const OUTPOST_TAKE: u8 = 78;
pub const OUTPOST_HORN: u8 = 79;
pub const OUTPOST_CHANGED: u8 = 80;
/// A Breach's asks: take up and set down the Lodestone, and ask at the gate whether it is open (`room::breach`).
pub const TAKE_LODESTONE: u8 = 82;
pub const DROP_LODESTONE: u8 = 83;
pub const ENTER_BREACH: u8 = 84;
pub use crate::field_wire::{FAST_TRAVEL, TAKE_PATROL};
/// Shape's place on the gear message while he is away.
pub const SHAPE_AWAY: u8 = 255;

/// An officer's duty by its number on the wire.
fn duty_of(number: u8) -> Option<gear::crew::Duty> {
    use gear::crew::Duty;
    [Duty::Aboard, Duty::Posted, Duty::Ashore].get(usize::from(number)).copied()
}

/// An officer's duty's number on the wire.
#[must_use]
pub fn duty_code(duty: gear::crew::Duty) -> u8 {
    use gear::crew::Duty;
    match duty {
        Duty::Aboard => 0,
        Duty::Posted => 1,
        Duty::Ashore => 2,
    }
}

/// An ask as the room takes it, or none for a number or a name it does not know.
#[must_use]
pub fn asked_of(ask: &messages::Ask<'_>) -> Option<Asked> {
    let item = ask.item();
    let slot = || Slot::from_number(ask.slot());
    let (column, node) = (ask.column(), ask.node());
    Some(match ask.kind() {
        WEAR => Asked::Gear(Ask::Wear { item, slot: slot()? }),
        TAKE_OFF => Asked::Gear(Ask::TakeOff { slot: slot()? }),
        BUY => Asked::Gear(Ask::Buy { item, column, node }),
        CHOOSE => Asked::Gear(Ask::Choose { item, column, node }),
        DISMANTLE => Asked::Gear(Ask::Dismantle { item }),
        IDENTIFY => Asked::Gear(Ask::Identify { vestige: item }),
        FEED => Asked::Gear(Ask::Feed),
        STORE => Asked::Gear(Ask::Store { item }),
        WITHDRAW => Asked::Gear(Ask::Withdraw { item }),
        STORE_VESTIGE => Asked::Gear(Ask::StoreVestige { vestige: item }),
        WITHDRAW_VESTIGE => Asked::Gear(Ask::WithdrawVestige { vestige: item }),
        VEND => Asked::Gear(Ask::Vend { vendor: gear::vendor::Vendor::from_number(column)?, ware: node, day: item }),
        WEAR_EMBLEM => Asked::Gear(Ask::WearEmblem { emblem: u16::try_from(item).ok()? }),
        BUY_EMBLEM => Asked::Gear(Ask::BuyEmblem { emblem: u16::try_from(item).ok()? }),
        WEAR_TITLE => Asked::Gear(Ask::WearTitle { title: u8::try_from(item).ok()? }),
        FINISH_PROLOGUE => Asked::Gear(Ask::FinishPrologue),
        TAKE_BOUNTY => Asked::Gear(Ask::TakeBounty { place: node, day: u64::from(item) }),
        TURN_IN_BOUNTY => Asked::Gear(Ask::TurnInBounty { place: node, day: u64::from(item) }),
        TAKE_LETTER => Asked::Gear(Ask::TakeLetter { letter: item }),
        TAKE_ALL_LETTERS => Asked::Gear(Ask::TakeAllLetters),
        INFUSE => Asked::Gear(Ask::Infuse { item, fed: ask.count() }),
        RECRUIT => Asked::Gear(Ask::Recruit { faction: column, offer: node }),
        STATION => Asked::Gear(Ask::Station { officer: item, duty: duty_of(ask.slot())? }),
        DISMISS => Asked::Gear(Ask::Dismiss { officer: item }),
        TRAIN => Asked::Gear(Ask::Train { officer: item, column, node }),
        CHOOSE_OFFICER => Asked::Gear(Ask::ChooseOfficer { officer: item, column, node }),
        GATHER => Asked::Gather { node },
        GATHER_DONE => Asked::GatherDone { node, clean: ask.slot() == 1 },
        CREAK => Asked::Creak,
        OPEN_CHEST => Asked::OpenChest { chest: item },
        STOP_GATHER => Asked::StopGather,
        SCAVENGE => Asked::Scavenge { wreck: node },
        GRANT_VESTIGE => Asked::Grant(Grant::Vestige {
            rarity: Rarity::from_number(ask.rarity())?,
            slot: slot()?,
            level: ask.level(),
        }),
        GRANT_NAMED => Asked::Grant(Grant::Named(ask.named()?.to_owned())),
        GRANT_ITEM => Asked::Grant(Grant::Item {
            kind: Kind::from_number(ask.item_kind())?,
            rarity: Rarity::from_number(ask.rarity())?,
            level: ask.level(),
        }),
        GRANT_MATERIALS => Asked::Grant(Grant::Materials(u16::try_from(ask.count()).unwrap_or(u16::MAX))),
        GRANT_XP => Asked::Grant(Grant::Xp(ask.count())),
        GRANT_STATUS => Asked::Grant(Grant::Status {
            status: combat::Status::from_number(ask.slot())?,
            on_foes: node == 1,
            ticks: Some(ask.count()).filter(|ticks| *ticks > 0),
        }),
        GRANT_ARTS => Asked::Grant(Grant::ArtsReady),
        WEAR_ART => Asked::Art(ArtAsk::Wear { art: column }),
        SET_CORE => Asked::Art(ArtAsk::SetCore { art: column, slot: ask.slot(), fragment: node }),
        GRANT_AMMO => Asked::Grant(Grant::Ammo(u16::try_from(ask.count()).unwrap_or(u16::MAX))),
        GRANT_OFFICERS => Asked::Grant(Grant::Officers(ask.level())),
        GRANT_WORN => Asked::Grant(Grant::Worn(Kind::from_number(ask.item_kind())?)),
        GRANT_ART_LEVEL => Asked::Grant(Grant::ArtLevel { art: column, level: ask.level() }),
        GRANT_SKILL_LEVEL => Asked::Grant(Grant::SkillLevel {
            skill: *gear::skills::Skill::ALL.get(usize::from(column))?,
            level: ask.level(),
        }),
        GRANT_NODES_BACK => Asked::Grant(Grant::NodesBack),
        PLEDGE => Asked::Gear(Ask::Pledge { faction: column }),
        BUY_FACTION_WARE => Asked::Gear(Ask::BuyFactionWare { faction: column, ware: node }),
        COLLECT_PACKAGE => Asked::Gear(Ask::CollectPackage { faction: column }),
        RISE_ART => Asked::Gear(Ask::RiseArt { art: column, fragment: node }),
        BUY_FRAGMENT => Asked::Gear(Ask::BuyFragment { art: column, fragment: node }),
        WEAR_COSMETIC => Asked::Gear(Ask::WearCosmetic { cosmetic: u16::try_from(item).ok()? }),
        BUY_COSMETIC => Asked::Gear(Ask::BuyCosmetic { cosmetic: u16::try_from(item).ok()? }),
        BUY_FURNITURE => Asked::Gear(Ask::BuyFurniture { piece: u16::try_from(item).ok()? }),
        BUY_FROM_SHAPE => Asked::Gear(Ask::BuyFromShape { ware: node, shown: item }),
        TAKE_OUT => Asked::Gear(Ask::TakeOut { named: gear::compendium::named_number(ask.named()?)? }),
        SPEAK => Asked::Gear(Ask::Speak { keeper: column }),
        ACQUIRE => Asked::Gear(Ask::Acquire { keeper: column }),
        TAKE_QUEST => Asked::Gear(Ask::TakeQuest { keeper: column }),
        BUY_FROM_ANGLER => Asked::Gear(Ask::BuyFromAngler { ware: column }),
        WEAR_ROD_SKIN => Asked::Gear(Ask::WearRodSkin { skin: column }),
        CHOOSE_FRAGMENT => Asked::Gear(Ask::ChooseFragment { art: column, fragment: node }),
        USE_POINT => Asked::UsePoint { point: column },
        FIND_LORE => Asked::FindLore { chapter: u16::try_from(item).ok()? },
        OPEN_FIND => Asked::Find { number: item },
        TO_SHIP => Asked::ToShip,
        CUT_COLOURS => Asked::CutColours,
        WHISTLE => Asked::Whistle,
        CLAIM_GUILD_BOUNTY => Asked::ClaimGuild { slot: column },
        OUTPOST_DEPOSIT => Asked::Outpost(OutpostAsk::Deposit { count: ask.count() }),
        OUTPOST_DELIVER => {
            Asked::Outpost(OutpostAsk::Deliver { structure: item, slot: ask.slot(), count: ask.count() })
        }
        OUTPOST_TAKE => Asked::Outpost(OutpostAsk::Take { slot: ask.slot(), count: ask.count() }),
        OUTPOST_HORN => Asked::Outpost(OutpostAsk::Horn),
        OUTPOST_CHANGED => Asked::Outpost(OutpostAsk::Changed),
        BUY_SHIP..=NAME_SHIP => Asked::Gear(Ask::Ship(crate::ship_wire::ship_asked(ask)?)),
        TAKE_LODESTONE => Asked::TakeLodestone,
        DROP_LODESTONE => Asked::DropLodestone,
        ENTER_BREACH => Asked::EnterBreach,
        _ => {
            let passage_or_forest = || crate::passage_wire::asked_of(ask).or_else(|| crate::forest_wire::asked_of(ask));
            return crate::field_wire::asked_of(ask.kind(), node).or_else(passage_or_forest);
        }
    })
}

/// An outpost's ask's fields, as a browser writes them.
fn outpost_args(ask: OutpostAsk, args: messages::AskArgs<'_>) -> messages::AskArgs<'_> {
    match ask {
        OutpostAsk::Deposit { count } => messages::AskArgs { kind: OUTPOST_DEPOSIT, count, ..args },
        OutpostAsk::Deliver { structure, slot, count } => {
            messages::AskArgs { kind: OUTPOST_DELIVER, item: structure, slot, count, ..args }
        }
        OutpostAsk::Take { slot, count } => messages::AskArgs { kind: OUTPOST_TAKE, slot, count, ..args },
        OutpostAsk::Horn => messages::AskArgs { kind: OUTPOST_HORN, ..args },
        OutpostAsk::Changed => messages::AskArgs { kind: OUTPOST_CHANGED, ..args },
    }
}

/// An ask written as an input carries it: for tests, as a browser writes it.
pub fn ask_offset<'built>(builder: &mut FlatBufferBuilder<'built>, asked: &Asked) -> WIPOffset<messages::Ask<'built>> {
    let mut args = messages::AskArgs::default();
    match asked {
        Asked::Gear(ask) => match *ask {
            Ask::Wear { item, slot } => args = messages::AskArgs { kind: WEAR, item, slot: slot as u8, ..args },
            Ask::TakeOff { slot } => args = messages::AskArgs { kind: TAKE_OFF, slot: slot as u8, ..args },
            Ask::Buy { item, column, node } => args = messages::AskArgs { kind: BUY, item, column, node, ..args },
            Ask::Choose { item, column, node } => args = messages::AskArgs { kind: CHOOSE, item, column, node, ..args },
            Ask::Dismantle { item } => args = messages::AskArgs { kind: DISMANTLE, item, ..args },
            Ask::Identify { vestige } => args = messages::AskArgs { kind: IDENTIFY, item: vestige, ..args },
            Ask::Feed => args = messages::AskArgs { kind: FEED, ..args },
            Ask::Store { item } => args = messages::AskArgs { kind: STORE, item, ..args },
            Ask::Withdraw { item } => args = messages::AskArgs { kind: WITHDRAW, item, ..args },
            Ask::StoreVestige { vestige } => args = messages::AskArgs { kind: STORE_VESTIGE, item: vestige, ..args },
            Ask::WithdrawVestige { vestige } => {
                args = messages::AskArgs { kind: WITHDRAW_VESTIGE, item: vestige, ..args };
            }
            Ask::Vend { vendor, ware, day } => {
                args = messages::AskArgs { kind: VEND, column: vendor as u8, node: ware, item: day, ..args };
            }
            Ask::WearEmblem { emblem } => {
                args = messages::AskArgs { kind: WEAR_EMBLEM, item: u32::from(emblem), ..args };
            }
            Ask::BuyEmblem { emblem } => args = messages::AskArgs { kind: BUY_EMBLEM, item: u32::from(emblem), ..args },
            Ask::WearTitle { title } => args = messages::AskArgs { kind: WEAR_TITLE, item: u32::from(title), ..args },
            Ask::Infuse { item, fed } => args = messages::AskArgs { kind: INFUSE, item, count: fed, ..args },
            Ask::Recruit { faction, offer } => {
                args = messages::AskArgs { kind: RECRUIT, column: faction, node: offer, ..args }
            }
            Ask::Station { officer, duty } => {
                args = messages::AskArgs { kind: STATION, item: officer, slot: duty_code(duty), ..args };
            }
            Ask::Dismiss { officer } => args = messages::AskArgs { kind: DISMISS, item: officer, ..args },
            Ask::Train { officer, column, node } => {
                args = messages::AskArgs { kind: TRAIN, item: officer, column, node, ..args };
            }
            Ask::ChooseOfficer { officer, column, node } => {
                args = messages::AskArgs { kind: CHOOSE_OFFICER, item: officer, column, node, ..args };
            }
            Ask::Pledge { faction } => args = messages::AskArgs { kind: PLEDGE, column: faction, ..args },
            Ask::BuyFactionWare { faction, ware } => {
                args = messages::AskArgs { kind: BUY_FACTION_WARE, column: faction, node: ware, ..args };
            }
            Ask::CollectPackage { faction } => {
                args = messages::AskArgs { kind: COLLECT_PACKAGE, column: faction, ..args };
            }
            Ask::RiseArt { art, fragment } => {
                args = messages::AskArgs { kind: RISE_ART, column: art, node: fragment, ..args };
            }
            Ask::BuyFragment { art, fragment } => {
                args = messages::AskArgs { kind: BUY_FRAGMENT, column: art, node: fragment, ..args };
            }
            Ask::WearCosmetic { cosmetic } => {
                args = messages::AskArgs { kind: WEAR_COSMETIC, item: u32::from(cosmetic), ..args };
            }
            Ask::BuyCosmetic { cosmetic } => {
                args = messages::AskArgs { kind: BUY_COSMETIC, item: u32::from(cosmetic), ..args };
            }
            Ask::BuyFurniture { piece } => {
                args = messages::AskArgs { kind: BUY_FURNITURE, item: u32::from(piece), ..args };
            }
            Ask::BuyFromShape { ware, shown } => {
                args = messages::AskArgs { kind: BUY_FROM_SHAPE, node: ware, item: shown, ..args };
            }
            Ask::Speak { keeper } => args = messages::AskArgs { kind: SPEAK, column: keeper, ..args },
            Ask::Acquire { keeper } => args = messages::AskArgs { kind: ACQUIRE, column: keeper, ..args },
            Ask::TakeQuest { keeper } => args = messages::AskArgs { kind: TAKE_QUEST, column: keeper, ..args },
            Ask::BuyFromAngler { ware } => args = messages::AskArgs { kind: BUY_FROM_ANGLER, column: ware, ..args },
            Ask::WearRodSkin { skin } => args = messages::AskArgs { kind: WEAR_ROD_SKIN, column: skin, ..args },
            Ask::ChooseFragment { art, fragment } => {
                args = messages::AskArgs { kind: CHOOSE_FRAGMENT, column: art, node: fragment, ..args };
            }
            Ask::FinishPrologue => args = messages::AskArgs { kind: FINISH_PROLOGUE, ..args },
            Ask::TakeLetter { letter } => args = messages::AskArgs { kind: TAKE_LETTER, item: letter, ..args },
            Ask::TakeAllLetters => args = messages::AskArgs { kind: TAKE_ALL_LETTERS, ..args },
            Ask::TakeBounty { place, day } => {
                let item = u32::try_from(day).unwrap_or(u32::MAX);
                args = messages::AskArgs { kind: TAKE_BOUNTY, item, node: place, ..args };
            }
            Ask::TurnInBounty { place, day } => {
                let item = u32::try_from(day).unwrap_or(u32::MAX);
                args = messages::AskArgs { kind: TURN_IN_BOUNTY, item, node: place, ..args };
            }
            Ask::Ship(ship) => args = crate::ship_wire::ship_ask_args(ship, args),
            Ask::TakeOut { named } => {
                let id = gear::catalogue::catalogue().items.get(usize::from(named)).map_or("", |found| &found.id);
                args = messages::AskArgs { kind: TAKE_OUT, named: Some(builder.create_string(id)), ..args };
            }
        },
        Asked::Gather { node } => args = messages::AskArgs { kind: GATHER, node: *node, ..args },
        Asked::GatherDone { node, clean } => {
            args = messages::AskArgs { kind: GATHER_DONE, node: *node, slot: u8::from(*clean), ..args };
        }
        Asked::OpenChest { chest } => args = messages::AskArgs { kind: OPEN_CHEST, item: *chest, ..args },
        Asked::Scavenge { wreck } => args = messages::AskArgs { kind: SCAVENGE, node: *wreck, ..args },
        Asked::StopGather => args = messages::AskArgs { kind: STOP_GATHER, ..args },
        Asked::UsePoint { point } => args = messages::AskArgs { kind: USE_POINT, column: *point, ..args },
        Asked::FindLore { chapter } => args = messages::AskArgs { kind: FIND_LORE, item: u32::from(*chapter), ..args },
        Asked::ToShip => args = messages::AskArgs { kind: TO_SHIP, ..args },
        Asked::CutColours => args = messages::AskArgs { kind: CUT_COLOURS, ..args },
        Asked::Whistle => args = messages::AskArgs { kind: WHISTLE, ..args },
        Asked::Creak => args = messages::AskArgs { kind: CREAK, ..args },
        Asked::Find { number } => args = messages::AskArgs { kind: OPEN_FIND, item: *number, ..args },
        Asked::ClaimGuild { slot } => args = messages::AskArgs { kind: CLAIM_GUILD_BOUNTY, column: *slot, ..args },
        Asked::Outpost(outpost) => args = outpost_args(*outpost, args),
        Asked::Passage(ask) => args = crate::passage_wire::ask_args(*ask, args),
        Asked::Forest(ask) => args = crate::forest_wire::ask_args(*ask, args),
        Asked::ReadNote { dead } => {
            args = messages::AskArgs { kind: crate::forest_wire::FOREST_READ, node: *dead, ..args }
        }
        Asked::TakeLodestone => args = messages::AskArgs { kind: TAKE_LODESTONE, ..args },
        Asked::DropLodestone => args = messages::AskArgs { kind: DROP_LODESTONE, ..args },
        Asked::EnterBreach => args = messages::AskArgs { kind: ENTER_BREACH, ..args },
        Asked::FastTravel { .. } | Asked::TakePatrol { .. } => args = crate::field_wire::ask_args(asked, args),
        Asked::Grant(Grant::Vestige { rarity, slot, level }) => {
            args = messages::AskArgs {
                kind: GRANT_VESTIGE,
                rarity: *rarity as u8,
                slot: *slot as u8,
                level: *level,
                ..args
            };
        }
        Asked::Grant(Grant::Named(named)) => {
            let named = builder.create_string(named);
            args = messages::AskArgs { kind: GRANT_NAMED, named: Some(named), ..args };
        }
        Asked::Grant(Grant::Item { kind, rarity, level }) => {
            let (item_kind, rarity) = (*kind as u8, *rarity as u8);
            args = messages::AskArgs { kind: GRANT_ITEM, item_kind, rarity, level: *level, ..args };
        }
        Asked::Grant(Grant::Worn(kind)) => {
            args = messages::AskArgs { kind: GRANT_WORN, item_kind: *kind as u8, ..args };
        }
        Asked::Grant(Grant::Materials(count)) => {
            args = messages::AskArgs { kind: GRANT_MATERIALS, count: u32::from(*count), ..args };
        }
        Asked::Grant(Grant::Xp(count)) => args = messages::AskArgs { kind: GRANT_XP, count: *count, ..args },
        Asked::Grant(Grant::Status { status, on_foes, ticks }) => {
            let (slot, node, count) = (*status as u8, u8::from(*on_foes), ticks.unwrap_or(0));
            args = messages::AskArgs { kind: GRANT_STATUS, slot, node, count, ..args };
        }
        Asked::Grant(Grant::ArtsReady) => args = messages::AskArgs { kind: GRANT_ARTS, ..args },
        Asked::Art(ArtAsk::Wear { art }) => args = messages::AskArgs { kind: WEAR_ART, column: *art, ..args },
        Asked::Art(ArtAsk::SetCore { art, slot, fragment }) => {
            let (column, slot, node) = (*art, *slot, *fragment);
            args = messages::AskArgs { kind: SET_CORE, column, slot, node, ..args };
        }
        Asked::Grant(Grant::Ammo(count)) => {
            args = messages::AskArgs { kind: GRANT_AMMO, count: u32::from(*count), ..args }
        }
        Asked::Grant(Grant::Officers(level)) => {
            args = messages::AskArgs { kind: GRANT_OFFICERS, level: *level, ..args };
        }
        Asked::Grant(Grant::ArtLevel { art, level }) => {
            args = messages::AskArgs { kind: GRANT_ART_LEVEL, column: *art, level: *level, ..args };
        }
        Asked::Grant(Grant::SkillLevel { skill, level }) => {
            args = messages::AskArgs { kind: GRANT_SKILL_LEVEL, column: *skill as u8, level: *level, ..args };
        }
        Asked::Grant(Grant::NodesBack) => args = messages::AskArgs { kind: GRANT_NODES_BACK, ..args },
    }
    messages::Ask::create(builder, &args)
}

/// Where an item is, as the gear message numbers it: 0 carried, 1 the vault, 2 and on worn in the slot that many
/// less 2.
#[must_use]
pub fn at_number(at: At) -> u8 {
    match at {
        At::Carried => 0,
        At::Vault => 1,
        At::Worn(slot) => 2 + slot as u8,
    }
}

#[cfg(test)]
#[path = "gear_wire_tests.rs"]
mod gear_wire_tests;

#[cfg(test)]
#[path = "gear_nodes_wire_tests.rs"]
mod gear_nodes_wire_tests;

#[cfg(test)]
#[path = "ask_wire_tests.rs"]
mod ask_wire_tests;
