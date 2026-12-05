//! Each layout's map as the bake plans continent 1: its first spaces are its areas and every way joins two of them,
//! every space is reached from the first, each lookout stands on its massif's top at its climb's end, and each beat
//! follows the one before it.

use layout::Layout;
use layout::field::distance;
use layout::spaces::{Joined, SpaceKind};
use std::path::Path;
use std::sync::OnceLock;

/// Continent 1's layouts as the bake settles them.
fn continent_one() -> &'static [Layout] {
    static LAID: OnceLock<Vec<Layout>> = OnceLock::new();
    LAID.get_or_init(|| {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let read =
            |path: &str| std::fs::read_to_string(root.join(path)).expect("the world's files are in the repository");
        let world = world::layout::parse(&read("content/world/layout.json")).expect("the layout parses");
        let continent =
            world.continents.into_iter().find(|continent| continent.id == "continent-1").expect("continent-1");
        let builders = bake::builders(&root).expect("the builders read");
        let edits = land::edits::parse(&read("content/world/land/continent-1.json")).expect("the edits parse");
        let mut landmass = land::landmass::generate(&continent, edits).expect("continent-1 generates");
        city::settle(&mut landmass).expect("its city settles");
        layout::settle::settle(&mut landmass, &builders.book, &builders.briefs)
    })
}

#[test]
fn every_area_is_a_space_and_every_way_joins_two() {
    for laid in continent_one() {
        for (number, area) in laid.areas.iter().enumerate() {
            let space = &laid.map.spaces[number];
            assert_eq!(space.kind, SpaceKind::Area(area.kind), "{}: space {number} is its area", laid.id);
            assert_eq!(space.at, area.at, "{}: space {number} stands at its area", laid.id);
        }
        let ways: Vec<_> = laid.map.connections.iter().filter(|joined| joined.joined == Joined::Way).collect();
        assert!(!ways.is_empty() || laid.areas.len() < 2, "{} has ways", laid.id);
        for way in ways {
            let (from, to) = (&laid.areas[way.from], &laid.areas[way.to]);
            let (first, last) = (way.points[0], way.points[way.points.len() - 1]);
            assert!(way.from != way.to, "{}: a way joins two areas", laid.id);
            // A way starts and ends at its areas' hubs, which stand inside their reach.
            assert!(distance(first, from.at) <= from.radius, "{}: a way starts in {}", laid.id, from.name);
            assert!(distance(last, to.at) <= to.radius, "{}: a way ends in {}", laid.id, to.name);
        }
    }
}

#[test]
fn every_space_is_reached_from_the_first() {
    for laid in continent_one() {
        let count = laid.map.spaces.len();
        let mut reached = vec![false; count];
        let mut waiting = vec![0];
        while let Some(space) = waiting.pop() {
            if count == 0 || std::mem::replace(&mut reached[space], true) {
                continue;
            }
            for joined in &laid.map.connections {
                if joined.from == space {
                    waiting.push(joined.to);
                } else if joined.to == space {
                    waiting.push(joined.from);
                }
            }
        }
        let missed: Vec<_> = (0..count).filter(|&space| !reached[space]).collect();
        assert!(missed.is_empty(), "{}: spaces {missed:?} are reached by no connection", laid.id);
    }
}

#[test]
fn each_lookout_stands_on_its_massifs_top_at_its_climbs_end() {
    let mut seen = 0;
    for laid in continent_one() {
        for (number, space) in laid.map.spaces.iter().enumerate().filter(|(_, space)| space.kind == SpaceKind::Lookout)
        {
            seen += 1;
            assert!(space.level >= 0.8, "{}: a lookout stands at {:.2} of its massif", laid.id, space.level);
            let climbed =
                laid.map.connections.iter().any(|joined| joined.joined == Joined::Climb && joined.to == number);
            assert!(climbed, "{}: a climb ends at lookout {number}", laid.id);
        }
    }
    assert!(seen > 0, "continent 1 has lookouts");
}

#[test]
fn each_beat_follows_the_one_before_it() {
    for laid in continent_one() {
        for run in &laid.runs {
            let beats: Vec<usize> = (0..laid.map.spaces.len())
                .filter(|&space| {
                    laid.map.spaces[space].kind == SpaceKind::Beat && laid.map.spaces[space].name == run.name
                })
                .collect();
            assert_eq!(beats.len(), run.beats.len(), "{}: {} has its beats", laid.id, run.name);
            for pair in beats.windows(2) {
                let follows = laid
                    .map
                    .connections
                    .iter()
                    .any(|joined| joined.joined == Joined::Run && joined.from == pair[0] && joined.to == pair[1]);
                assert!(follows, "{}: {}'s beats follow one another", laid.id, run.name);
            }
            let into =
                laid.map.connections.iter().any(|joined| {
                    joined.joined == Joined::Run && joined.to == beats[0] && joined.from < laid.areas.len()
                });
            assert!(into, "{}: {} is entered from an area", laid.id, run.name);
        }
    }
}
