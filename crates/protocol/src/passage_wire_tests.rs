use crate::messages;
use crate::passage_wire::passages_of;
use flatbuffers::FlatBufferBuilder;
use gear::dive::{Route, Start};

#[test]
fn a_dive_its_haul_and_the_lamps_cross_in_the_gear() {
    let mut character = gear::Character::starting();
    let start = Start {
        island: "continent-1",
        week: 2_900,
        route: Route::Company,
        mouth: 2,
        zone: 14,
        depth: 4,
        lamp: None,
        seas: gear::Difficulty::Abyss,
    };
    character.begin_dive(&start).expect("begun");
    character.passage.as_mut().expect("diving").here = true;
    character.find_material(gear::character::Stuff::Resource(3), 3);
    character.activity.this_week(2_900).passage_lamps.entry("continent-1".to_owned()).or_default().insert(2);
    let mut builder = FlatBufferBuilder::new();
    let (dive, lamps) = passages_of(&mut builder, &character, (0, 2_900));
    let args = messages::GearArgs { dive, island_lamps: lamps, ..messages::GearArgs::default() };
    let written = messages::Gear::create(&mut builder, &args);
    builder.finish_minimal(written);
    let gear = flatbuffers::root::<messages::Gear>(builder.finished_data()).expect("gear");
    let dive = gear.dive().expect("a dive");
    assert_eq!(
        (dive.island(), dive.zone(), dive.depth(), dive.route(), dive.mouth()),
        (Some("continent-1"), 14, 4, 1, 2)
    );
    assert!(!dive.homeward(), "a dive going on is not homeward");
    assert_eq!(dive.seas(), 2, "begun from the patrol zone at Abyss, it goes home there");
    assert_eq!(dive.haul().and_then(|haul| haul.resources()).map(|resources| resources.get(3)), Some(3));
    let lamps = gear.island_lamps().expect("lamps");
    assert_eq!(lamps.get(0).lamps().map(|lit| lit.iter().collect::<Vec<u8>>()), Some(vec![2]));
}

#[test]
fn a_dive_turned_homeward_crosses_homeward() {
    let mut character = gear::Character::starting();
    let start = Start {
        island: "continent-1",
        week: 2_900,
        route: Route::Public,
        mouth: 1,
        zone: 5,
        depth: 5,
        lamp: None,
        seas: gear::Difficulty::Normal,
    };
    character.begin_dive(&start).expect("begun");
    character.passage.as_mut().expect("diving").homeward = true;
    let mut builder = FlatBufferBuilder::new();
    let (dive, _) = passages_of(&mut builder, &character, (0, 2_900));
    let written = messages::Gear::create(&mut builder, &messages::GearArgs { dive, ..messages::GearArgs::default() });
    builder.finish_minimal(written);
    let gear = flatbuffers::root::<messages::Gear>(builder.finished_data()).expect("gear");
    assert!(gear.dive().expect("a dive").homeward());
}

#[test]
fn last_weeks_lamps_cross_as_none_lit() {
    let mut character = gear::Character::starting();
    character.activity.this_week(2_900).passage_lamps.entry("continent-1".to_owned()).or_default().insert(2);
    let mut builder = FlatBufferBuilder::new();
    let (_, lamps) = passages_of(&mut builder, &character, (0, 2_901));
    let args = messages::GearArgs { island_lamps: lamps, ..messages::GearArgs::default() };
    let written = messages::Gear::create(&mut builder, &args);
    builder.finish_minimal(written);
    let gear = flatbuffers::root::<messages::Gear>(builder.finished_data()).expect("gear");
    assert!(
        gear.island_lamps()
            .is_none_or(|lamps| lamps.iter().all(|island| island.lamps().is_none_or(|lit| lit.is_empty())))
    );
}
