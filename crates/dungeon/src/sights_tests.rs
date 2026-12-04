//! The great spaces' sights' laws over the 2000 test dungeons: a Chasm's piers and its vista, a Descent's toppled
//! colossus and great braziers, a Shaft's standing colossus, each style's spectacle, and that none of it stands on a
//! ledge's way, a landing, a doorway or the floor's walk. Each measure here is the test's own, not the rules'.

use crate::descent_tests::DUNGEONS;
use crate::{
    BEAM_RADIUS_M, BLOCK_M, Building, CELL_M, Cell, Crossing, CrossingKind, DOORWAY_HALF_M, Dungeon, FALLS,
    FALLS_HALF_M, FIRE_OVER_M, GREAT_FIRE, HEAD_UNDER_M, Kind, LAKE_OVER_M, LYING_M, PIER_APART_M, PIER_M, PartKind,
    SHORE_M, SPACE_ROOF_M, SUNBEAM, Space, SpaceKind, Spectacle, Vista, WINDOW, storey_floor, storey_under,
};

/// A space's interior (min x, min y, max x, max y), middle and floor.
fn measures(dungeon: &Dungeon, space: &Space) -> ([f64; 4], [f64; 2], f64) {
    let (column, row) = dungeon.squares[space.block];
    let (west, north) = (column as f64 * BLOCK_M, row as f64 * BLOCK_M);
    let interior = [west + CELL_M, north + CELL_M, west + BLOCK_M - CELL_M, north + BLOCK_M - CELL_M];
    let floor = storey_floor(dungeon.block_storeys[space.block] - 1);
    (interior, [west + BLOCK_M / 2.0, north + BLOCK_M / 2.0], floor)
}

/// How far a point lies from a rectangle, 0 inside.
fn from_rect([x, y]: [f64; 2], rect: [f64; 4]) -> f64 {
    let across = (rect[0] - x).max(x - rect[2]).max(0.0);
    let down = (rect[1] - y).max(y - rect[3]).max(0.0);
    (across * across + down * down).sqrt()
}

/// The gap between two rectangles, 0 where they meet.
fn apart(one: [f64; 4], two: [f64; 4]) -> f64 {
    let across = (two[0] - one[2]).max(one[0] - two[2]).max(0.0);
    let down = (two[1] - one[3]).max(one[1] - two[3]).max(0.0);
    (across * across + down * down).sqrt()
}

/// A box's rectangle.
fn flat(solid: &[f64; 6]) -> [f64; 4] {
    [solid[0], solid[1], solid[2], solid[3]]
}

/// How far a rectangle lies from a stretch, measured at points along it a centimetre apart.
fn from_stretch(rect: [f64; 4], from: [f64; 2], to: [f64; 2]) -> f64 {
    let long = ((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1])).sqrt();
    let steps = (long / 0.01) as usize + 1;
    (0..=steps)
        .map(|step| {
            let share = step as f64 / steps as f64;
            from_rect([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share], rect)
        })
        .fold(f64::MAX, f64::min)
}

/// Whether a line between two points passes clear of every box, looked at every 5 cm along it.
fn in_view(from: [f64; 3], to: [f64; 3], boxes: &[[f64; 6]]) -> bool {
    let long = (0..3).map(|axis| (to[axis] - from[axis]) * (to[axis] - from[axis])).sum::<f64>().sqrt();
    let steps = (long / 0.05) as usize + 1;
    (0..=steps).all(|step| {
        let share = step as f64 / steps as f64;
        let [x, y, z] = [0, 1, 2].map(|axis| from[axis] + (to[axis] - from[axis]) * share);
        boxes.iter().all(|solid| {
            let margin = 0.02;
            !(x > solid[0] + margin
                && x < solid[2] - margin
                && y > solid[1] + margin
                && y < solid[3] - margin
                && z > solid[4] + margin
                && z < solid[5] - margin)
        })
    })
}

/// The eyes at a space's doorways: on each landing's threshold, a body's eye height over its floor.
fn eyes(dungeon: &Dungeon, space: &Space) -> Vec<[f64; 3]> {
    let (interior, ..) = measures(dungeon, space);
    [space.entry, space.exit]
        .into_iter()
        .map(|cell| {
            let [x, y] = dungeon.centre(cell);
            let into = crate::SIDES
                .into_iter()
                .find(|&side| from_rect(dungeon.centre(dungeon.beside(cell, side).unwrap()), interior) == 0.0)
                .unwrap();
            let [east, south] = into.unit();
            [x + east * 1.5, y + south * 1.5, dungeon.floor_of(cell) + 1.6]
        })
        .collect()
}

/// What hides a sight from an eye: the ledges, a Crossing's sections or floats as it stands open, and the sights'
/// solids.
fn blockers(space: &Space) -> Vec<[f64; 6]> {
    space.crossing_walk().iter().chain(&space.sights.solids).copied().collect()
}

/// The floor's walk across a Descent or a Shaft, as a body takes it in the room's crossing: the cell inside its
/// doorway on the floor, the middle, and the floor out before its lowest ledge from each wall that ledge stands on.
fn walk(dungeon: &Dungeon, space: &Space) -> Vec<([f64; 2], [f64; 2])> {
    let (interior, middle, _) = measures(dungeon, space);
    let (door, ledge) = if space.kind == SpaceKind::Descent {
        (space.exit, space.ledges[space.ledges.len() - 1])
    } else {
        (space.entry, space.ledges[0])
    };
    let inner = crate::SIDES
        .into_iter()
        .filter_map(|side| dungeon.beside(door, side))
        .find(|&next| dungeon.room_at(next) == Some(space.floor))
        .unwrap();
    let mut stretches = vec![(dungeon.centre(inner), middle)];
    let [x, y] = [(ledge[0] + ledge[2]) / 2.0, (ledge[1] + ledge[3]) / 2.0];
    let on = |one: f64, two: f64| (one - two).abs() < 1e-6;
    let fronts = [
        (on(ledge[0], interior[0]), [ledge[2] + 1.5, y]),
        (on(ledge[2], interior[2]), [ledge[0] - 1.5, y]),
        (on(ledge[1], interior[1]), [x, ledge[3] + 1.5]),
        (on(ledge[3], interior[3]), [x, ledge[1] - 1.5]),
    ];
    stretches.extend(fronts.into_iter().filter(|(stands, _)| *stands).map(|(_, spot)| (middle, spot)));
    stretches
}

/// A space's style's key.
fn style(dungeon: &Dungeon, space: &Space) -> &'static str {
    dungeon.looks[dungeon.block_looks[space.block]].key
}

#[test]
fn a_chasms_stones_stand_on_piers_where_they_stand_apart_each_flared_at_its_foot_and_inside_its_stone() {
    let (mut piers, mut narrowed, mut alone_none) = (0, 0, 0);
    for dungeon in DUNGEONS.iter() {
        for space in dungeon.spaces.iter().filter(|space| space.kind == SpaceKind::Chasm) {
            let (.., floor) = measures(dungeon, space);
            let stones = &space.ledges[1..space.ledges.len() - 1];
            let middle = |ledge: &[f64; 6]| [(ledge[0] + ledge[2]) / 2.0, (ledge[1] + ledge[3]) / 2.0];
            let far = |one: [f64; 2], two: [f64; 2]| {
                ((one[0] - two[0]) * (one[0] - two[0]) + (one[1] - two[1]) * (one[1] - two[1])).sqrt()
            };
            for (nth, stone) in stones.iter().enumerate() {
                let alone = stones
                    .iter()
                    .enumerate()
                    .all(|(other, them)| other == nth || far(middle(them), middle(stone)) >= PIER_APART_M);
                let under = space.sights.piers.iter().find(|pier| far(middle(&pier.shaft), middle(stone)) < 1e-9);
                assert_eq!(under.is_some(), alone, "a pier under each stone standing apart, and only those");
                alone_none += usize::from(!alone);
                let Some(pier) = under else { continue };
                piers += 1;
                let side = pier.shaft[2] - pier.shaft[0];
                assert!((side - (pier.shaft[3] - pier.shaft[1])).abs() < 1e-9 && side <= PIER_M + 1e-9, "square");
                assert!(pier.shaft[0] >= stone[0] + 0.15 - 1e-9 && pier.shaft[2] <= stone[2] - 0.15 + 1e-9);
                assert!(pier.shaft[1] >= stone[1] + 0.15 - 1e-9 && pier.shaft[3] <= stone[3] - 0.15 + 1e-9);
                narrowed += usize::from(side < PIER_M - 1e-9);
                assert_eq!(
                    (pier.shaft[4], pier.shaft[5]),
                    (floor, stone[4]),
                    "from the floor to the stone's underside"
                );
                assert!(pier.foot[0] < pier.shaft[0] && pier.foot[2] > pier.shaft[2] && pier.foot[4] == floor);
                assert!(pier.foot[5] > floor && pier.foot[5] < floor + 2.0, "a flared foot");
                assert_eq!(pier.arches.len(), 2, "an arch toward the ledge before its stone and the one after");
                for arch in &pier.arches {
                    assert!((arch[0] * arch[0] + arch[1] * arch[1] - 1.0).abs() < 1e-9);
                }
            }
        }
    }
    // The chasm lays its stones PIER_APART_M apart already, so every stone stands on a pier.
    assert!(piers > 5000 && narrowed > 100 && alone_none == 0, "{piers} piers, {narrowed} narrowed, {alone_none}");
}

#[test]
fn every_sights_solid_stands_in_one_storey_on_the_floor_rooms_cells_clear_of_the_ledges_and_the_landings() {
    let mut solids = 0;
    for dungeon in DUNGEONS.iter() {
        for space in &dungeon.spaces {
            let (interior, _, floor) = measures(dungeon, space);
            for solid in &space.sights.solids {
                solids += 1;
                assert!(solid[5] > solid[4] && solid[4] >= floor - 1e-9);
                let storey = storey_under(dungeon.storeys, solid[4]);
                assert_eq!(storey_under(dungeon.storeys, solid[5] - 1e-6), storey, "in one storey: {solid:?}");
                assert!(
                    from_rect([solid[0], solid[1]], interior) == 0.0
                        && from_rect([solid[2], solid[3]], interior) == 0.0
                );
                for ledge in &space.crossing_walk() {
                    let meets = apart(flat(ledge), flat(solid)) == 0.0
                        && ledge[4] < solid[5] - 1e-9
                        && solid[4] < ledge[5] - 1e-9;
                    let over = |inset: f64| {
                        ledge[0] + inset < solid[2]
                            && solid[0] < ledge[2] - inset
                            && ledge[1] + inset < solid[3]
                            && solid[1] < ledge[3] - inset
                    };
                    assert!(!meets || !over(1e-6), "no ledge's way through a solid");
                }
                // On the floor storey, only the floor room's cells under it: no landing, no doorway.
                let bottom = dungeon.block_storeys[space.block] - 1;
                let plane = dungeon.plane();
                let cells = |low: f64, high: f64| (low / CELL_M) as usize..=((high - 1e-9) / CELL_M) as usize;
                for row in cells(solid[1], solid[3]) {
                    for column in cells(solid[0], solid[2]) {
                        let cell = bottom * plane + row * dungeon.columns + column;
                        assert_eq!(dungeon.cells[cell], Cell::Room(u16::try_from(space.floor).unwrap()));
                    }
                }
            }
            let whole_fixtures = dungeon.fixtures.iter().filter_map(|fixture| fixture.solid);
            for [min_x, min_y, max_x, max_y, top] in whole_fixtures {
                assert!(
                    space
                        .sights
                        .solids
                        .iter()
                        .all(|solid| solid[4] >= top || apart(flat(solid), [min_x, min_y, max_x, max_y]) > 0.0)
                );
            }
        }
    }
    assert!(solids > 20_000, "{solids}");
}

#[test]
fn a_descents_colossus_lies_toppled_off_its_ledges_and_its_floors_walk_low_enough_to_drop_onto() {
    let mut lying = 0;
    for dungeon in DUNGEONS.iter() {
        for space in dungeon.spaces.iter().filter(|space| space.kind == SpaceKind::Descent) {
            let (_, middle, floor) = measures(dungeon, space);
            let colossus = space.sights.colossus.as_ref().expect("every Descent's");
            assert!(!colossus.standing && colossus.height >= 5.0);
            lying += 1;
            let kinds: Vec<PartKind> = colossus.parts.iter().map(|part| part.kind).collect();
            assert_eq!(kinds, [PartKind::Plinth, PartKind::Legs, PartKind::Legs, PartKind::Body, PartKind::Head]);
            let walk = walk(dungeon, space);
            for part in &colossus.parts {
                assert!(part.solid[5] <= floor + LYING_M + 1e-9, "low enough that a body drops off it alive");
                assert_eq!(
                    part.solid[4],
                    if part.kind == PartKind::Legs && part.up.is_none() { floor + 1.2 } else { floor }
                );
                for ledge in &space.ledges {
                    assert!(apart(flat(ledge), flat(&part.solid)) >= 3.2 - 1e-9, "3.2 m off every ledge");
                }
                for &(from, to) in &walk {
                    assert!(from_stretch(flat(&part.solid), from, to) >= 3.2 - 0.01, "3.2 m of floor round the walk");
                }
            }
            assert!(from_rect(middle, flat(&colossus.parts[0].solid)) >= 3.2 - 1e-9);
            let [legs, body, head] = [2, 3, 4].map(|nth| colossus.parts[nth]);
            assert!(legs.up.is_some() && legs.up == body.up && body.up == head.up, "fallen the one way");
            assert!(apart(flat(&legs.solid), flat(&body.solid)) > 0.0, "broken at the waist");
            assert!(apart(flat(&body.solid), flat(&head.solid)) > 0.0, "and at the neck, its head apart");
            assert!((legs.from, legs.to, body.to, head.to) == (legs.from, body.from, head.from, 1.0));
        }
    }
    assert!(lying > 500, "{lying}");
}

#[test]
fn a_shafts_colossus_stands_from_its_floor_to_under_the_top_floor_off_every_ledge_and_its_walk() {
    let (mut standing, mut full) = (0, 0);
    for dungeon in DUNGEONS.iter() {
        for space in dungeon.spaces.iter().filter(|space| space.kind == SpaceKind::Shaft) {
            let (_, _, floor) = measures(dungeon, space);
            let colossus = space.sights.colossus.as_ref().expect("every Shaft's");
            assert!(colossus.standing);
            standing += 1;
            let parts = &colossus.parts;
            assert_eq!(parts[0].kind, PartKind::Plinth);
            assert_eq!(parts[0].solid[4], floor, "its feet on the floor");
            for pair in parts.windows(2) {
                assert!((pair[1].solid[4] - pair[0].solid[5]).abs() < 1e-9, "each part on the one under it");
                assert!(pair[1].solid[0] >= parts[0].solid[0] && pair[1].solid[2] <= parts[0].solid[2]);
                assert!(pair[1].solid[1] >= parts[0].solid[1] && pair[1].solid[3] <= parts[0].solid[3]);
            }
            let head = parts[parts.len() - 1].solid[5];
            assert!(head <= storey_floor(0) - HEAD_UNDER_M + 1e-9);
            full += usize::from((head - (storey_floor(0) - HEAD_UNDER_M)).abs() < 1e-9);
            for ledge in &space.ledges {
                assert!(apart(flat(ledge), flat(&parts[0].solid)) >= 6.0 - 1e-9, "6 m off every ledge");
            }
            for (from, to) in walk(dungeon, space) {
                assert!(from_stretch(flat(&parts[0].solid), from, to) >= 3.2 - 0.01);
            }
            let door = walk(dungeon, space)[0].0;
            let [x, y] = [(parts[0].solid[0] + parts[0].solid[2]) / 2.0, (parts[0].solid[1] + parts[0].solid[3]) / 2.0];
            let [east, south] = parts[0].front.unit();
            assert!((door[0] - x) * east + (door[1] - y) * south > 0.0, "facing the doorway on the floor");
        }
    }
    assert!(standing > 200 && full * 10 > standing * 9, "{full} of {standing} with its head 4 m under the top");
}

#[test]
fn a_descents_great_braziers_flank_its_doorway_out_inside_it_each_a_great_fire() {
    let (mut descents, mut pairs) = (0, 0);
    for dungeon in DUNGEONS.iter() {
        for space in dungeon.spaces.iter().filter(|space| space.kind == SpaceKind::Descent) {
            descents += 1;
            let braziers = &space.sights.braziers;
            pairs += usize::from(braziers.len() == 2);
            let [door_x, door_y] = dungeon.centre(space.exit);
            for brazier in braziers {
                let [x, y] = [(brazier[0] + brazier[2]) / 2.0, (brazier[1] + brazier[3]) / 2.0];
                let fire = space.sights.glows.iter().find(|glow| glow[0] == x && glow[1] == y).expect("its fire");
                assert_eq!((fire[2], fire[3]), (brazier[5] + FIRE_OVER_M, f64::from(GREAT_FIRE)));
                // Inside the doorway's wall, whose face is half a cell from the doorway's middle, and to its side.
                let (out, along) =
                    ((x - door_x).abs().max((y - door_y).abs()), (x - door_x).abs().min((y - door_y).abs()));
                assert!(
                    (out - (CELL_M / 2.0 + 0.95)).abs() < 1e-9 && (along - 1.25).abs() < 1e-9,
                    "0.95 m off the wall"
                );
            }
            if let [one, two] = braziers.as_slice() {
                let gap = apart(flat(one), flat(two));
                assert!((gap - 2.0 * DOORWAY_HALF_M).abs() < 1e-9, "the doorway's width between them");
            }
        }
    }
    assert!(pairs * 100 > descents * 95, "{pairs} of {descents}");
}

#[test]
fn each_space_shows_its_styles_spectacle_in_view_from_both_doorways_and_off_every_ledges_way() {
    let mut shown = [0; 3];
    for dungeon in DUNGEONS.iter() {
        for space in &dungeon.spaces {
            let (interior, _, floor) = measures(dungeon, space);
            let (eyes, blockers) = (eyes(dungeon, space), blockers(space));
            // A Crossing's sections and floats as it stands open, among its ledges.
            let walk = space.crossing_walk();
            let landings = [space.entry, space.exit].map(|cell| dungeon.centre(cell));
            match (&space.sights.spectacle, style(dungeon, space)) {
                (&Spectacle::Beam { at, radius, top, foot }, "crypt" | "halls" | "sanctum" | "chalk" | "barrow") => {
                    shown[0] += 1;
                    assert!((radius, top, foot) == (BEAM_RADIUS_M, SPACE_ROOF_M, floor));
                    assert!(walk.iter().all(|ledge| from_rect(at, flat(ledge)) >= radius + 1.0 - 1e-9));
                    assert!(space.sights.solids.iter().all(|solid| from_rect(at, flat(solid)) >= radius + 0.4 - 1e-9));
                    let heights = [0.05, 0.25, 0.5, 0.75, 0.95].map(|share| foot + (top - foot) * share);
                    for eye in &eyes {
                        assert!(heights.iter().any(|&z| in_view(*eye, [at[0], at[1], z], &blockers)), "seen");
                    }
                }
                (&Spectacle::Falls { wall, from, to, top, foot, pool }, "caverns" | "mines") => {
                    shown[1] += 1;
                    let long = ((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1])).sqrt();
                    assert!((long - 2.0 * FALLS_HALF_M).abs() < 1e-9 && foot == floor && top < SPACE_ROOF_M);
                    assert!(from_rect(from, interior) < 1e-9 && from_rect(to, interior) < 1e-9, "on the wall's face");
                    let [in_x, in_y] = wall.opposite().unit();
                    let out = [from[0] + in_x * 3.6, from[1] + in_y * 3.6, to[0], to[1]];
                    let reach = [out[0].min(out[2]), out[1].min(out[3]), out[0].max(out[2]), out[1].max(out[3])];
                    for ledge in &walk {
                        assert!(apart(flat(ledge), reach) > 0.0, "its sheet, reaching out, never meets a ledge");
                    }
                    for landing in landings {
                        assert!(from_stretch([landing[0], landing[1], landing[0], landing[1]], from, to) >= 4.4 - 0.01);
                    }
                    for torch in &dungeon.torches {
                        assert!(
                            from_stretch([torch.at[0], torch.at[1], torch.at[0], torch.at[1]], from, to) >= 2.0 - 0.01
                        );
                    }
                    let [x, y] = [(from[0] + to[0]) / 2.0 + in_x * 0.6, (from[1] + to[1]) / 2.0 + in_y * 0.6];
                    let points = [0.9, 0.5, 0.1].map(|share| [x, y, foot + (top - foot) * share]);
                    for eye in &eyes {
                        assert!(points.iter().any(|&point| in_view(*eye, point, &blockers)), "seen");
                    }
                    assert!(pool[2] >= 1.2 - 1e-9 && from_rect([pool[0], pool[1]], interior) == 0.0);
                    let glows = space.sights.glows.iter().filter(|glow| glow[3] == f64::from(FALLS)).count();
                    assert_eq!(glows, 3);
                }
                (Spectacle::Fires { cressets }, "cells") => {
                    shown[2] += 1;
                    assert!(cressets.len() >= 4, "{} cressets", cressets.len());
                    for (nth, &(at, wall)) in cressets.iter().enumerate() {
                        let [x, y, z] = at;
                        let face = from_rect([x, y], interior);
                        assert!(face == 0.0 && at[2] > floor && at[2] < SPACE_ROOF_M, "inside, on its wall");
                        let water = space.crossing.as_ref().and_then(Crossing::risen_water);
                        assert!(water.is_none_or(|water| z > water), "over a flood's risen water");
                        let [out_x, out_y] = wall.unit();
                        assert!(from_rect([x + out_x * 0.81, y + out_y * 0.81], interior) > 0.0, "0.8 m off its wall");
                        for ledge in walk.iter().filter(|ledge| ledge[5] > z - 4.0 && ledge[5] < z + 3.0) {
                            assert!(from_rect([x, y], flat(ledge)) >= 2.4 - 1e-9, "off the ledges near its height");
                        }
                        for landing in landings {
                            assert!(from_rect([x, y], [landing[0], landing[1], landing[0], landing[1]]) >= 4.4 - 1e-9);
                        }
                        for other in &cressets[nth + 1..] {
                            let gap = (0..3)
                                .map(|axis| (other.0[axis] - at[axis]) * (other.0[axis] - at[axis]))
                                .sum::<f64>()
                                .sqrt();
                            assert!(gap >= 6.0 - 1e-9);
                        }
                        assert!(
                            space
                                .sights
                                .glows
                                .iter()
                                .any(|glow| *glow == [x, y, z + FIRE_OVER_M, f64::from(GREAT_FIRE)])
                        );
                    }
                    for eye in &eyes {
                        assert!(
                            cressets.iter().any(|&(at, _)| in_view(*eye, at, &blockers)),
                            "one seen from each doorway"
                        );
                    }
                }
                (spectacle, key) => panic!("{key}'s spectacle is {spectacle:?}"),
            }
        }
    }
    assert!(shown.iter().all(|&count| count > 200), "{shown:?}");
}

#[test]
fn a_chasms_floor_holds_a_lake_or_a_buried_city_by_its_style_and_a_space_floor_only_its_walls_lights() {
    let (mut lakes, mut cities, mut windows) = (0, 0, 0);
    for dungeon in DUNGEONS.iter() {
        for space in &dungeon.spaces {
            let (interior, _, floor) = measures(dungeon, space);
            let in_room = |at: &[f64; 3]| dungeon.room_at(dungeon.cell_at(*at)) == Some(space.floor);
            assert!(
                dungeon
                    .fixtures
                    .iter()
                    .filter(|fixture| in_room(&fixture.at))
                    .all(|fixture| !matches!(fixture.kind, Kind::Brazier | Kind::Hearth))
            );
            for glow in &space.sights.glows {
                assert!(from_rect([glow[0], glow[1]], interior) == 0.0 && glow[2] > floor && glow[2] < SPACE_ROOF_M);
            }
            // A flood's water is its lake whatever its style; a drawbridge's floor is a Chasm's.
            let flood = space.crossing.as_ref().is_some_and(|crossing| crossing.kind == CrossingKind::Flood);
            match (&space.sights.vista, space.kind, style(dungeon, space), flood) {
                (Vista::None, SpaceKind::Descent | SpaceKind::Shaft, _, _) => {}
                (&Vista::Lake { level }, SpaceKind::Chasm | SpaceKind::Crossing, "caverns" | "mines" | "barrow", _)
                | (&Vista::Lake { level }, SpaceKind::Crossing, _, true) => {
                    lakes += 1;
                    assert_eq!(level, floor + LAKE_OVER_M);
                    let shore: Vec<_> =
                        space.sights.glows.iter().filter(|glow| glow[3] == 2.0 || glow[3] == 5.0).collect();
                    assert_eq!(shore.len(), 8);
                    for glow in shore {
                        let inset = [
                            interior[0] + SHORE_M,
                            interior[1] + SHORE_M,
                            interior[2] - SHORE_M,
                            interior[3] - SHORE_M,
                        ];
                        assert!(from_rect([glow[0], glow[1]], inset) > 0.0, "on the shore");
                    }
                }
                (
                    Vista::City { buildings },
                    SpaceKind::Chasm | SpaceKind::Crossing,
                    "crypt" | "halls" | "sanctum" | "cells" | "chalk",
                    false,
                ) => {
                    cities += 1;
                    assert!(buildings.iter().any(|building| building.0 == Building::Tower));
                    assert!(buildings.iter().any(|building| building.0 == Building::Dome));
                    for &(_, plot, top) in buildings {
                        assert!(
                            from_rect([plot[0], plot[1]], interior) == 0.0
                                && from_rect([plot[2], plot[3]], interior) == 0.0
                        );
                        assert!(top > floor && top <= storey_floor(0) - 1.4 - 6.0 + 1e-9, "6 m under the stones");
                        for pier in &space.sights.piers {
                            assert!(apart(flat(&pier.foot), plot) >= 0.8 - 1e-9);
                        }
                    }
                    let lit: Vec<_> = space.sights.glows.iter().filter(|glow| glow[3] == f64::from(WINDOW)).collect();
                    windows += lit.len();
                    let houses = buildings.iter().filter(|building| building.0 == Building::House).count();
                    assert!(lit.len() == houses.min(3) || (3..=5).contains(&lit.len()));
                    for glow in lit {
                        let at_house = buildings.iter().any(|&(kind, plot, top)| {
                            kind == Building::House
                                && glow[2] < top
                                && (from_rect([glow[0], glow[1]], plot) - 0.3).abs() < 1e-9
                        });
                        assert!(at_house, "at a house's face");
                    }
                }
                (vista, kind, key, _) => panic!("a {key} {kind:?}'s floor holds {vista:?}"),
            }
            let sunbeams = space.sights.glows.iter().filter(|glow| glow[3] == f64::from(SUNBEAM)).count();
            assert_eq!(sunbeams, if matches!(space.sights.spectacle, Spectacle::Beam { .. }) { 3 } else { 0 });
        }
    }
    assert!(lakes > 100 && cities > 200 && windows > 600, "{lakes} lakes, {cities} cities, {windows} windows");
}

#[test]
fn a_shaft_of_light_over_a_buried_city_falls_clear_of_its_buildings() {
    let mut lit = 0;
    for dungeon in DUNGEONS.iter() {
        for space in &dungeon.spaces {
            let (Spectacle::Beam { at, radius, .. }, Vista::City { buildings }) =
                (&space.sights.spectacle, &space.sights.vista)
            else {
                continue;
            };
            lit += 1;
            for (kind, footprint, _) in buildings {
                assert!(from_rect(*at, *footprint) >= *radius, "a {kind:?} under the shaft of light");
            }
        }
    }
    assert!(lit > 100, "{lit} shafts over a city");
}
