//! A Crossing's laws over the 2000 test dungeons: how it opens, a drawbridge's sections, platforms and levers or a
//! flood's floats and wheel, and its way shut past any leap till it opens. That a body crosses each one open and none
//! shut, and reaches each lever, is shown in the room's own tests.

use crate::descent_tests::DUNGEONS;
use crate::{
    CELL_M, CROSSING_SECTION_M, CROSSING_SECTIONS, Crossing, CrossingKind, Dungeon, LAKE_OVER_M, LEDGE_THICK_M,
    SPACE_ROOF_M, Space, SpaceKind, storey_floor,
};

/// The gap between two boxes on the plane, edge to edge, 0 where they meet or overlap.
fn gap(one: &[f64; 6], two: &[f64; 6]) -> f64 {
    let across = (two[0] - one[2]).max(one[0] - two[2]).max(0.0);
    let down = (two[1] - one[3]).max(one[1] - two[3]).max(0.0);
    (across * across + down * down).sqrt()
}

/// Whether a box stands on another: inside its top's footprint, its foot on that top.
fn stands_on(piece: &[f64; 6], under: &[f64; 6]) -> bool {
    piece[0] >= under[0] - 1e-9
        && piece[2] <= under[2] + 1e-9
        && piece[1] >= under[1] - 1e-9
        && piece[3] <= under[3] + 1e-9
        && (piece[4] - under[5]).abs() < 1e-9
}

/// Every Crossing of the test dungeons that opens by `kind`, with its dungeon.
fn crossings(kind: CrossingKind) -> Vec<(&'static Dungeon, &'static Space, &'static Crossing)> {
    let spaces = DUNGEONS.iter().flat_map(|dungeon| dungeon.spaces.iter().map(move |space| (dungeon, space)));
    spaces
        .filter_map(|(dungeon, space)| Some((dungeon, space, space.crossing.as_ref()?)))
        .filter(|(.., crossing)| crossing.kind == kind)
        .collect()
}

#[test]
fn a_crossing_and_only_a_crossing_opens_by_a_drawbridge_or_a_flood_each_often() {
    for dungeon in DUNGEONS.iter() {
        for space in &dungeon.spaces {
            assert_eq!(space.crossing.is_some(), space.kind == SpaceKind::Crossing);
        }
    }
    let (bridges, floods) = (crossings(CrossingKind::Drawbridge).len(), crossings(CrossingKind::Flood).len());
    assert!(bridges > 250 && floods > 250, "{bridges} drawbridges, {floods} floods");
}

#[test]
fn a_drawbridges_sections_each_span_a_gap_past_a_leap_between_platforms_its_lever_on_the_one_before() {
    let (mut sections, mut turning) = (0, 0);
    for (dungeon, space, crossing) in crossings(CrossingKind::Drawbridge) {
        let (top, floor) = (storey_floor(0), storey_floor(dungeon.block_storeys[space.block] - 1));
        let (ledges, count) = (&space.ledges, crossing.opens.len());
        assert!((CROSSING_SECTIONS.0..=CROSSING_SECTIONS.1).contains(&count), "{count} sections");
        assert_eq!((crossing.platforms.len(), crossing.levers.len(), crossing.hinges.len()), (count, count, count));
        assert!(
            crossing.platforms.windows(2).all(|pair| pair[0] < pair[1])
                && crossing.platforms[count - 1] + 1 < ledges.len()
        );
        assert_eq!(crossing.low, floor + LAKE_OVER_M);
        for (nth, section) in crossing.opens.iter().enumerate() {
            sections += 1;
            let (before, after) = (&ledges[crossing.platforms[nth]], &ledges[crossing.platforms[nth] + 1]);
            let (east, south) = (section[2] - section[0], section[3] - section[1]);
            assert!((east.max(south) - CROSSING_SECTION_M).abs() < 1e-9 && (east.min(south) - CELL_M).abs() < 1e-9);
            assert_eq!((section[4], section[5]), (top - LEDGE_THICK_M, top), "level with the doorways");
            assert!(east.max(south) + 0.2 < SPACE_ROOF_M, "stood upright on its hinge, short of the roof");
            assert!(gap(before, section) < 1e-9 && gap(section, after) < 1e-9, "lowered, it meets both");
            // Its hinge runs along the side it meets the platform before by.
            let [out_x, out_y] = crossing.hinges[nth].unit();
            let [x, y] = [(section[0] + section[2]) / 2.0, (section[1] + section[3]) / 2.0];
            let hinge = [x + out_x * (east / 2.0 + 0.1), y + out_y * (south / 2.0 + 0.1)];
            assert!(hinge[0] > before[0] && hinge[0] < before[2] && hinge[1] > before[1] && hinge[1] < before[3]);
            assert!(stands_on(&crossing.levers[nth], before), "its lever on the platform before");
        }
        turning += usize::from(crossing.hinges.windows(2).any(|pair| pair[0] != pair[1]));
        // Platforms meet but where a section lies between, where they stand past a leap apart.
        for (nth, one) in ledges.iter().enumerate() {
            assert_eq!((one[4], one[5]), (top - LEDGE_THICK_M, top));
            assert!(nth + 1 == ledges.len() || crossing.platforms.contains(&nth) || gap(one, &ledges[nth + 1]) < 1e-9);
            for (other, two) in ledges.iter().enumerate().skip(nth + 1) {
                let spanned = crossing.platforms.iter().any(|platform| (nth..other).contains(platform));
                assert!(!spanned || gap(one, two) >= CROSSING_SECTION_M - 1e-9, "shut, no leap over a section");
            }
        }
        assert_eq!(space.sights.piers.len(), ledges.len() - 2, "a pier under each platform between the porches");
        assert_eq!(space.crossing_walk().len(), ledges.len() + count);
    }
    assert!(sections > 1000 && turning > 100, "{sections} sections, {turning} turning");
}

#[test]
fn a_floods_floats_rise_from_its_lake_to_its_doorways_floor_by_a_wheel_on_its_entrys_porch_the_porches_far_apart() {
    let mut floats = 0;
    for (dungeon, space, crossing) in crossings(CrossingKind::Flood) {
        let (top, floor) = (storey_floor(0), storey_floor(dungeon.block_storeys[space.block] - 1));
        assert_eq!(space.ledges.len(), 2, "its porches alone");
        assert!(gap(&space.ledges[0], &space.ledges[1]) > 3.0 * CROSSING_SECTION_M, "shut");
        assert!(crossing.opens.len() >= 4 && crossing.hinges.is_empty());
        assert_eq!(crossing.low, floor + LAKE_OVER_M, "its lake the floor's");
        assert_eq!(crossing.levers.len(), 1);
        assert!(stands_on(&crossing.levers[0], &space.ledges[0]), "the wheel on the entry's porch");
        for float in &crossing.opens {
            floats += 1;
            assert!((float[2] - float[0] - CELL_M).abs() < 1e-9 && (float[3] - float[1] - CELL_M).abs() < 1e-9);
            assert_eq!((float[4], float[5]), (top - LEDGE_THICK_M, top), "risen, level with the doorways");
        }
        assert!(space.sights.piers.is_empty(), "the floats rest on the water");
    }
    assert!(floats > 2000, "{floats} floats");
}

#[test]
fn a_drawbridges_lever_on_a_turn_stands_to_its_outer_side_past_the_way_it_came_by() {
    let middle = |box_: &[f64; 6]| [(box_[0] + box_[2]) / 2.0, (box_[1] + box_[3]) / 2.0];
    let mut turns = 0;
    for (_, space, crossing) in crossings(CrossingKind::Drawbridge) {
        for (nth, lever) in crossing.levers.iter().enumerate() {
            let at = crossing.platforms[nth];
            if at == 0 {
                continue;
            }
            let [here, before, onto] =
                [middle(&space.ledges[at]), middle(&space.ledges[at - 1]), middle(&crossing.opens[nth])];
            let came = [here[0] - before[0], here[1] - before[1]];
            let goes = [onto[0] - here[0], onto[1] - here[1]];
            if came[0] * goes[1] - came[1] * goes[0] == 0.0 {
                continue;
            }
            turns += 1;
            let [x, y] = middle(lever);
            assert!((x - here[0]) * came[0] + (y - here[1]) * came[1] > 0.0, "past the way in, not across it");
        }
    }
    assert!(turns > 300, "{turns} levers on turns");
}
