//! A hub town's forest on the wire: a player's asks of it, and their trip, kept with their character, which the
//! room's answer of done says has moved; and the questline under way there (`gear::forest_week`).

use crate::messages;
use flatbuffers::{FlatBufferBuilder, WIPOffset};
use gear::Character;
use room::{Asked, ForestAsk};

/// The player's trip into a hub town's forest, as their gear sends it; none outside one.
pub fn trek_of<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    character: &Character,
) -> Option<WIPOffset<messages::GearTrek<'built>>> {
    let trek = character.trek.as_ref()?;
    let hub = Some(builder.create_string(&trek.hub));
    let week = u32::try_from(trek.week).unwrap_or(u32::MAX);
    let args = messages::GearTrekArgs { hub, week, depth: trek.depth, from: trek.from, dungeon: trek.dungeon };
    Some(messages::GearTrek::create(builder, &args))
}

/// The player's questline under way in a hub town's forest, as their gear sends it; none without one.
pub fn forest_quest_of<'built>(
    builder: &mut FlatBufferBuilder<'built>,
    character: &Character,
) -> Option<WIPOffset<messages::GearForestQuest<'built>>> {
    let kept = character.forest.as_ref()?;
    let line = kept.questline?;
    let hub = Some(builder.create_string(&kept.hub));
    let week = u32::try_from(kept.week).unwrap_or(u32::MAX);
    let step = u8::from(line.step == gear::forest_week::Step::Cache);
    Some(messages::GearForestQuest::create(
        builder,
        &messages::GearForestQuestArgs { hub, week, from: line.from, step },
    ))
}

/// The forest's asks' numbers: set out from the hub town's ride's end; go on by a block's way on; go back by its way
/// in; go home by it; go into its dungeon by its door; read the note beside a block's body, by its place among the
/// block's dead in `node`; turn back at the hub town's Pathway Gate.
pub const FOREST_SET_OUT: u8 = 106;
pub const FOREST_GO_ON: u8 = 107;
pub const FOREST_GO_BACK: u8 = 108;
pub const FOREST_GO_HOME: u8 = 109;
pub const FOREST_DUNGEON: u8 = 111;
pub const FOREST_READ: u8 = 113;
pub const FOREST_TURN_BACK: u8 = 114;

/// An ask of the forest as a browser wrote it; none for any other kind.
#[must_use]
pub fn asked_of(ask: &messages::Ask<'_>) -> Option<Asked> {
    Some(Asked::Forest(match ask.kind() {
        FOREST_SET_OUT => ForestAsk::SetOut,
        FOREST_GO_ON => ForestAsk::GoOn,
        FOREST_GO_BACK => ForestAsk::GoBack,
        FOREST_GO_HOME => ForestAsk::GoHome,
        FOREST_DUNGEON => ForestAsk::EnterDungeon,
        FOREST_TURN_BACK => ForestAsk::TurnBack,
        FOREST_READ => return Some(Asked::ReadNote { dead: ask.node() }),
        _ => return None,
    }))
}

/// An ask of the forest's fields, as a browser writes them.
#[must_use]
pub fn ask_args(ask: ForestAsk, args: messages::AskArgs<'_>) -> messages::AskArgs<'_> {
    let kind = match ask {
        ForestAsk::SetOut => FOREST_SET_OUT,
        ForestAsk::GoOn => FOREST_GO_ON,
        ForestAsk::GoBack => FOREST_GO_BACK,
        ForestAsk::GoHome => FOREST_GO_HOME,
        ForestAsk::EnterDungeon => FOREST_DUNGEON,
        ForestAsk::TurnBack => FOREST_TURN_BACK,
    };
    messages::AskArgs { kind, ..args }
}

#[cfg(test)]
mod tests {
    use super::*;
    use flatbuffers::FlatBufferBuilder;

    #[test]
    fn every_ask_of_the_forest_crosses_as_it_was_asked() {
        let asks = [
            ForestAsk::SetOut,
            ForestAsk::GoOn,
            ForestAsk::GoBack,
            ForestAsk::GoHome,
            ForestAsk::EnterDungeon,
            ForestAsk::TurnBack,
        ];
        for ask in asks {
            let mut builder = FlatBufferBuilder::new();
            let written = messages::Ask::create(&mut builder, &ask_args(ask, messages::AskArgs::default()));
            builder.finish_minimal(written);
            let read = flatbuffers::root::<messages::Ask>(builder.finished_data()).expect("an ask");
            assert_eq!(asked_of(&read), Some(Asked::Forest(ask)));
        }
        let mut builder = FlatBufferBuilder::new();
        let written = messages::Ask::create(
            &mut builder,
            &messages::AskArgs { kind: FOREST_READ, node: 3, ..Default::default() },
        );
        builder.finish_minimal(written);
        let read = flatbuffers::root::<messages::Ask>(builder.finished_data()).expect("an ask");
        assert_eq!(asked_of(&read), Some(Asked::ReadNote { dead: 3 }));
    }

    #[test]
    fn a_questline_under_way_crosses_with_its_week_and_step() {
        let mut character = Character::starting();
        let mut builder = FlatBufferBuilder::new();
        assert!(forest_quest_of(&mut builder, &character).is_none(), "none without one");
        assert!(character.read_note(("underbough", 2_900, 2), 0, true));
        let written = forest_quest_of(&mut builder, &character).expect("one under way");
        builder.finish_minimal(written);
        let read = flatbuffers::root::<messages::GearForestQuest>(builder.finished_data()).expect("a questline");
        assert_eq!((read.hub(), read.week(), read.from(), read.step()), (Some("underbough"), 2_900, 2, 0));
    }
}
