//! The game's mail on the wire: each letter waiting for a player, where what it holds came from and that, carried with
//! their gear.

use crate::messages;
use flatbuffers::{FlatBufferBuilder, ForwardsUOffset, Vector, WIPOffset};
use gear::{At, Character};

/// Every letter waiting for a character, oldest first.
pub(crate) fn mail_offset<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    character: &Character,
) -> WIPOffset<Vector<'built, ForwardsUOffset<messages::GearLetter<'built>>>> {
    let letters: Vec<_> = character
        .mail
        .iter()
        .map(|letter| {
            let vestige = letter.vestige.as_ref().map(|vestige| {
                let args = messages::GearVestigeArgs {
                    id: vestige.id,
                    rarity: vestige.rarity as u8,
                    slot: vestige.slot as u8,
                    level: vestige.level,
                    vaulted: false,
                    source: vestige.source as u8,
                };
                messages::GearVestige::create(builder, &args)
            });
            let item = letter.item.as_ref().map(|item| crate::gear_wire::item_offset(builder, item, At::Carried, 0));
            let chart = letter.chart.as_ref().map(|chart| chart_offset(builder, chart));
            let (id, from, crowded) = (letter.id, letter.from, letter.crowded);
            let args = messages::GearLetterArgs { id, from, crowded, vestige, item, chart };
            messages::GearLetter::create(builder, &args)
        })
        .collect();
    builder.create_vector(&letters)
}

/// A chart on the wire: its seed, its truth, and where the sea set it, if it has.
pub(crate) fn chart_offset<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    chart: &gear::charts::Chart,
) -> WIPOffset<messages::GearChart<'built>> {
    let [x, y] = chart.at.map_or([0.0; 2], |[x, y]| [x as f64, y as f64]);
    let args =
        messages::GearChartArgs { seed: chart.seed, truth: chart.truth.number(), placed: chart.at.is_some(), x, y };
    messages::GearChart::create(builder, &args)
}

/// Every chart a character holds.
pub(crate) fn charts_offset<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    character: &Character,
) -> WIPOffset<Vector<'built, ForwardsUOffset<messages::GearChart<'built>>>> {
    let charts: Vec<_> = character.charts.iter().map(|chart| chart_offset(builder, chart)).collect();
    builder.create_vector(&charts)
}
