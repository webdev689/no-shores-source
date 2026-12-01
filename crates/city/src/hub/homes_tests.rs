//! Overlook's homes as continent 1's plan lays them: eighteen doors under the ranges' arcades, each stood before on
//! the walked floor.

use super::super::tests::planned;

/// Whether a point lies inside a ring.
fn inside(ring: &[[f64; 2]], [x, y]: [f64; 2]) -> bool {
    let mut within = false;
    for (index, [x1, y1]) in ring.iter().copied().enumerate() {
        let [x2, y2] = ring[(index + 1) % ring.len()];
        if (y1 > y) != (y2 > y) && x < x1 + (y - y1) * (x2 - x1) / (y2 - y1) {
            within = !within;
        }
    }
    within
}

#[test]
fn overlooks_ranges_hold_eighteen_homes_each_door_stood_before_on_the_walked_floor_clear_of_every_box() {
    let (_, plan) = planned();
    let social = &plan.social;
    let keys: Vec<&str> = social.homes.iter().map(|home| home.key.as_str()).collect();
    let expected: Vec<String> =
        ["west", "east"].iter().flat_map(|side| (1..=9).map(move |number| format!("{side}-{number}"))).collect();
    assert_eq!(keys, expected.iter().map(String::as_str).collect::<Vec<_>>());
    let level = social.level;
    let boxes = crate::collision::boxes_within(plan, social.bounds);
    let solid_at = |[x, y]: [f64; 2]| {
        boxes.iter().any(|[west, north, east, south, top, bottom]| {
            x > *west && x < *east && y > *north && y < *south && *top > level + 0.3 && *bottom < level + 1.8
        })
    };
    for home in &social.homes {
        assert!(inside(&social.ring, home.stand), "{} is stood before on the walked floor", home.key);
        assert!(!solid_at(home.stand), "{}: nothing stands where one stands before its door", home.key);
        let behind =
            [home.door[0] - (home.stand[0] - home.door[0]) * 0.3, home.door[1] - (home.stand[1] - home.door[1]) * 0.3];
        assert!(solid_at(behind), "{}: its door is in the range's wall", home.key);
        let faced = [libm::sin(home.facing), -libm::cos(home.facing)];
        let toward = [home.door[0] - home.stand[0], home.door[1] - home.stand[1]];
        assert!((faced[0] * toward[0] + faced[1] * toward[1] - 1.2).abs() < 1e-6, "{} faces its door", home.key);
    }
    let apart = |one: [f64; 2], two: [f64; 2]| libm::hypot(one[0] - two[0], one[1] - two[1]);
    for (index, home) in social.homes.iter().enumerate() {
        for other in &social.homes[index + 1..] {
            assert!(apart(home.door, other.door) >= 7.9, "{} and {} are a range's bay apart", home.key, other.key);
        }
    }
}
