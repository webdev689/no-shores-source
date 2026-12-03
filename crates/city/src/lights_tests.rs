//! Overlook's lights as continent 1's plan places them: lamps along its ways' edges, lanterns on the quay and the
//! piers, the harbour's mouth, every one clear of what stands, of the buildings and their doors, of the props and of
//! the plaza, and the same on every machine.

use super::{BUILDING_CLEAR_M, LEAST_APART_M, LightKind, PLAZA_CLEAR_M, PROP_CLEAR_M, lit, off_ring};
use crate::Plan;
use crate::hub::tests::planned;
use town::grown::WayKind;
use town::ways::to_segment;

fn count(plan: &Plan, kind: LightKind) -> usize {
    plan.lights.iter().filter(|light| light.kind == kind).count()
}

#[test]
fn overlook_alone_is_lit_and_never_as_a_ruin() {
    assert!(lit("overlook", false));
    assert!(!lit("overlook", true), "a ruin stays dark");
    assert!(!lit("sunspire", false) && !lit("rimeholt", false), "the other ports are not lit");
}

#[test]
fn overlook_burns_lamps_lanterns_and_its_harbour_mouth() {
    let (_, plan) = planned();
    assert!(count(plan, LightKind::Lamp) > 300, "{} lamps", count(plan, LightKind::Lamp));
    assert!(count(plan, LightKind::Lantern) > 40, "{} lanterns", count(plan, LightKind::Lantern));
    assert_eq!(count(plan, LightKind::Mouth), 2, "a light on each side of the harbour's mouth");
}

#[test]
fn no_light_stands_in_a_solid_on_the_plaza_or_beside_another() {
    let (_, plan) = planned();
    let solids: Vec<_> = plan.landmark.iter().chain(&plan.works).chain(&plan.social.solids).collect();
    let [west, north, east, south] = plan.social.bounds;
    let mut lights: Vec<&super::Light> = plan.lights.iter().collect();
    lights.sort_by(|a, b| a.at[0].total_cmp(&b.at[0]));
    for (number, light) in lights.iter().enumerate() {
        let place = [light.at[0], light.at[1]];
        let near: Vec<_> = solids
            .iter()
            .copied()
            .filter(|solid| {
                let [west, north, east, south, ..] = solid.bounds();
                place[0] > west - 1.0 && place[0] < east + 1.0 && place[1] > north - 1.0 && place[1] < south + 1.0
            })
            .collect();
        assert!(!super::blocked(&near, place, light.at[2]), "{light:?} stands in a solid");
        let on_plaza = place[0] > west - PLAZA_CLEAR_M
            && place[0] < east + PLAZA_CLEAR_M
            && place[1] > north - PLAZA_CLEAR_M
            && place[1] < south + PLAZA_CLEAR_M;
        assert!(!on_plaza, "{light:?} stands within {PLAZA_CLEAR_M} m of the plaza");
        for other in lights[number + 1..].iter().take_while(|other| other.at[0] - light.at[0] < LEAST_APART_M) {
            let (east, south) = (other.at[0] - light.at[0], other.at[1] - light.at[1]);
            let apart = (east * east + south * south).sqrt();
            assert!(apart >= LEAST_APART_M, "{light:?} and {other:?} stand {apart} m apart");
        }
    }
}

#[test]
fn a_lamp_stands_at_a_road_or_streets_edge_clear_of_buildings_doors_and_props() {
    let (_, plan) = planned();
    let lamps: Vec<&super::Light> = plan.lights.iter().filter(|light| light.kind == LightKind::Lamp).collect();
    let roads = plan.ways.iter().filter(|way| way.kind == WayKind::Road);
    let road_lamps = |way: &town::grown::Way| {
        lamps
            .iter()
            .filter(|lamp| {
                let off = way
                    .points
                    .windows(2)
                    .map(|pair| {
                        to_segment([lamp.at[0], lamp.at[1]], [pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]])
                    })
                    .fold(f64::INFINITY, f64::min);
                off <= way.width / 2.0
            })
            .count()
    };
    for road in roads {
        let length: f64 = road
            .points
            .windows(2)
            .map(|pair| {
                let (east, south) = (pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
                (east * east + south * south).sqrt()
            })
            .sum();
        // both edges, every 25.6 m, less a quarter at most kept off the plaza, the forecourts' flights and what stands
        let lamps = road_lamps(road) as f64;
        assert!(lamps >= 1.5 * length / super::ROAD_EVERY_M, "{lamps} lamps along {length} m");
    }
    for lamp in &lamps {
        let place = [lamp.at[0], lamp.at[1]];
        let on_paving = plan.ways.iter().filter(|way| way.kind != WayKind::Lane).any(|way| {
            way.points
                .windows(2)
                .any(|pair| to_segment(place, [pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]]) <= way.width / 2.0)
        });
        assert!(on_paving, "{lamp:?} stands on a road or a street");
    }
    let buildings = &plan.buildings;
    for lamp in &lamps {
        let place = [lamp.at[0], lamp.at[1]];
        for building in buildings
            .iter()
            .filter(|building| (building.at[0] - place[0]).abs() < 40.0 && (building.at[1] - place[1]).abs() < 40.0)
        {
            let walls = off_ring(&building.corners, place) + super::BOX_OPEN_M;
            assert!(walls >= BUILDING_CLEAR_M - 1e-9, "{lamp:?} by {building:?}");
            let door = [building.door[0] - place[0], building.door[1] - place[1]];
            assert!((door[0] * door[0] + door[1] * door[1]).sqrt() >= BUILDING_CLEAR_M - 1e-9, "{lamp:?} at a door");
        }
        for prop in plan.pieces.iter().filter(|piece| !piece.building) {
            let (east, south) = (prop.at[0] - place[0], prop.at[1] - place[1]);
            assert!((east * east + south * south).sqrt() >= PROP_CLEAR_M - 1e-9, "{lamp:?} at {prop:?}");
        }
    }
}

#[test]
fn every_lantern_stands_on_the_quay_or_a_pier_top() {
    let (_, plan) = planned();
    for light in plan.lights.iter().filter(|light| light.kind != LightKind::Lamp) {
        assert!((light.at[2] - crate::walls::QUAY_TOP_M).abs() < 1e-9, "{light:?} at the quay's top");
        let under = plan.works.iter().any(|solid| {
            let [west, north, east, south, _, top] = solid.bounds();
            (top - crate::walls::QUAY_TOP_M).abs() < 1e-9
                && light.at[0] > west
                && light.at[0] < east
                && light.at[1] > north
                && light.at[1] < south
        });
        assert!(under, "{light:?} stands over the quay or a pier");
    }
}

/// The lights' places to the centimetre, summed with a weight for each axis: the page's test reads the same from the
/// land's WebAssembly (`client/src/city/cityLights.test.ts`), so both builds place them alike.
fn digest(plan: &Plan) -> (usize, i64) {
    let sum = plan.lights.iter().fold(0_i64, |sum, light| {
        let [east, south, up] = light.at.map(|value| (value * 100.0).round() as i64);
        sum + east * 3 + south * 5 + up * 7
    });
    (plan.lights.len(), sum)
}

#[test]
fn overlooks_lights_stand_where_the_page_finds_them() {
    let (_, plan) = planned();
    assert_eq!(digest(plan), (10795, 15_586_330_534_520));
}
