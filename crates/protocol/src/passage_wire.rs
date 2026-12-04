//! The passages on the wire: the numbers of a player's asks of them, and their dive with its haul and each island's
//! lamps in their gear.

use crate::item_wire::item_offset;
use crate::messages;
use flatbuffers::{FlatBufferBuilder, WIPOffset};
use gear::Character;
use gear::dive::Route;

/// The passages' asks' numbers: go on through the onward mouth `column`; kindle the dead lamp `column`; light the
/// lamp; go home; begin a dive at the patrol zone's mouth `column`, its route `slot` (0 public, 1 a company's) and the
/// lamp `node` to begin at (0 for none); open the reliquary.
pub const PASSAGE_GO_ON: u8 = 91;
pub const PASSAGE_KINDLE: u8 = 92;
pub const PASSAGE_LIGHT: u8 = 93;
pub const PASSAGE_HOME: u8 = 94;
pub const PASSAGE_BEGIN: u8 = 95;
pub const PASSAGE_OPEN: u8 = 96;

/// The passages' part of a player's gear: their dive and each island's lamps, each left out when there is none.
pub type Passages<'built> = (
    Option<WIPOffset<messages::GearDive<'built>>>,
    Option<WIPOffset<flatbuffers::Vector<'built, flatbuffers::ForwardsUOffset<messages::GearIslandLamps<'built>>>>>,
);

/// A character's passages as their gear carries them on the room's day and week: the day's lamp and the week's lamps
/// only where the record is of them.
pub fn passages_of<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    character: &Character,
    (day, week_now): (u64, u64),
) -> Passages<'built> {
    let dive = character.passage.as_ref().map(|dive| {
        let haul = &dive.haul;
        let vestiges: Vec<_> = haul
            .vestiges
            .iter()
            .map(|vestige| {
                let args = messages::GearVestigeArgs {
                    id: 0,
                    rarity: vestige.rarity as u8,
                    slot: vestige.slot as u8,
                    level: vestige.level,
                    vaulted: false,
                    source: vestige.source as u8,
                };
                messages::GearVestige::create(builder, &args)
            })
            .collect();
        let vestiges = Some(builder.create_vector(&vestiges));
        let items: Vec<_> = haul.items.iter().map(|item| item_offset(builder, item, gear::At::Carried, 0)).collect();
        let items = Some(builder.create_vector(&items));
        let held = &haul.materials;
        let stocks = [held.weapon_fragments, held.armor_fragments, held.weapon_essence, held.armor_essence];
        let stocks = Some(builder.create_vector(&stocks));
        let resources = Some(builder.create_vector(&held.resources));
        let lantern = haul.lantern.as_deref().map(|id| builder.create_string(id));
        let haul = messages::GearHaul::create(
            builder,
            &messages::GearHaulArgs { vestiges, items, stocks, resources, lantern },
        );
        let island = Some(builder.create_string(&dive.island));
        let args = messages::GearDiveArgs {
            island,
            week: u32::try_from(dive.week).unwrap_or(u32::MAX),
            zone: dive.zone,
            depth: dive.depth,
            lamp: dive.lamp,
            route: u8::from(dive.route == Route::Company),
            mouth: dive.mouth,
            done: dive.done,
            haul: Some(haul),
            homeward: dive.homeward,
            seas: gear::Difficulty::ALL
                .iter()
                .position(|seas| *seas == dive.seas)
                .and_then(|at| u8::try_from(at).ok())
                .unwrap_or(0),
        };
        messages::GearDive::create(builder, &args)
    });
    let (today, week) = (&character.activity.today, &character.activity.this_week);
    let today_lamps = if today.day == day { today.passage_lamp.clone() } else { Default::default() };
    let week_lamps = if week.week == week_now { week.passage_lamps.clone() } else { Default::default() };
    let islands: std::collections::BTreeSet<&String> = week_lamps.keys().chain(&today_lamps).collect();
    let lamps: Vec<_> = islands
        .into_iter()
        .map(|island| {
            let lit: Vec<u8> = week_lamps.get(island).map(|lamps| lamps.iter().copied().collect()).unwrap_or_default();
            let (island_name, lamps) = (Some(builder.create_string(island)), Some(builder.create_vector(&lit)));
            let args =
                messages::GearIslandLampsArgs { island: island_name, lamps, day_lamp: today_lamps.contains(island) };
            messages::GearIslandLamps::create(builder, &args)
        })
        .collect();
    let lamps = (!lamps.is_empty()).then(|| builder.create_vector(&lamps));
    (dive, lamps)
}

#[cfg(test)]
#[path = "passage_wire_tests.rs"]
mod passage_wire_tests;
