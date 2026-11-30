//! Plates as the messages carry them: what others read over each player's head (`room::Plate`).

use crate::messages;
use room::{Plate, PlayerId};

type Plates<'built> =
    flatbuffers::WIPOffset<flatbuffers::Vector<'built, flatbuffers::ForwardsUOffset<messages::Plate<'built>>>>;

/// Each player's plate as the messages carry it; a guest's name, a tag of no guild and no title worn are left out.
pub(crate) fn plates_vector<'built>(
    builder: &mut flatbuffers::FlatBufferBuilder<'built>,
    plates: &[(PlayerId, Plate)],
) -> Plates<'built> {
    let each: Vec<_> = plates
        .iter()
        .map(|(player, plate)| {
            let name = (!plate.name.is_empty()).then(|| builder.create_string(&plate.name));
            let tag = (!plate.tag.is_empty()).then(|| builder.create_string(&plate.tag));
            let title = (!plate.title.is_empty()).then(|| builder.create_string(&plate.title));
            let args = messages::PlateArgs { player: *player, name, level: plate.level, menu: plate.menu, tag, title };
            messages::Plate::create(builder, &args)
        })
        .collect();
    builder.create_vector(&each)
}

/// The plates a message holds, as the room wrote them.
#[cfg(test)]
pub(crate) fn plates_of(
    plates: Option<flatbuffers::Vector<'_, flatbuffers::ForwardsUOffset<messages::Plate<'_>>>>,
) -> Vec<(PlayerId, Plate)> {
    plates
        .map(|plates| {
            plates
                .iter()
                .map(|plate| {
                    let name = plate.name().unwrap_or_default().to_owned();
                    let tag = plate.tag().unwrap_or_default().to_owned();
                    let title = plate.title().unwrap_or_default().to_owned();
                    let read = Plate { name, level: plate.level(), menu: plate.menu(), tag, title };
                    (plate.player(), read)
                })
                .collect()
        })
        .unwrap_or_default()
}
