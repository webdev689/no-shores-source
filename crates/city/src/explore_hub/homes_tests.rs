//! Underbough's houses for sale as continent 1's ground lays them: a door to every house but the Hall, the Bough and
//! the Post House, each stood before clear of everything, and the page's table of their sizes the town's own.

use super::tests::{boxes, in_the_way, town};

#[test]
fn every_house_but_the_hall_the_bough_and_the_post_house_is_bought_at_its_door_stood_before_clear_of_every_box() {
    let social = &town().social;
    let keys: Vec<String> = social.homes.iter().map(|home| home.key.clone()).collect();
    let expected: Vec<String> = (1..=31).map(|number| format!("villa-{number}")).collect();
    assert_eq!(keys, expected, "31 houses for sale, numbered as the town lays them");
    let boxes = boxes();
    let at = |[x, y]: [f64; 2]| {
        boxes.iter().filter(move |found| x > found[0] && x < found[2] && y > found[1] && y < found[3])
    };
    for home in &social.homes {
        assert!(at(home.stand).all(|found| !in_the_way(found)), "{}: nothing stands where one stands", home.key);
        let behind = [
            home.door[0] - (home.stand[0] - home.door[0]) * 0.25,
            home.door[1] - (home.stand[1] - home.door[1]) * 0.25,
        ];
        assert!(at(behind).any(in_the_way), "{}: its door is in its house's front wall", home.key);
        let faced = [libm::sin(home.facing), -libm::cos(home.facing)];
        let toward = [home.door[0] - home.stand[0], home.door[1] - home.stand[1]];
        assert!((faced[0] * toward[0] + faced[1] * toward[1] - 1.2).abs() < 1e-6, "{} faces its door", home.key);
    }
}

/// A house for sale as the page's table holds it (`villaHouses.ts`): its width, depth, storeys, whether its upper
/// storey is jettied over its back, and where its door stands along its front, to the centimetre.
fn row(house: &super::houses::House, number: usize) -> String {
    let door = libm::round(house.door * 100.0) / 100.0 + 0.0;
    format!("[{}, {}, {}, {}, {door}], // villa-{number}", house.wide, house.deep, house.storeys, house.back_jetty)
}

#[test]
fn the_pages_table_of_the_houses_for_sale_is_the_towns_own() {
    let page = include_str!("../../../../client/src/game/decor/villaHouses.ts");
    let sold = super::underbough::for_sale(&super::underbough::houses());
    for (house, number) in sold.iter().zip(1..) {
        let row = row(house, number);
        assert!(page.contains(&row), "villaHouses.ts holds {row}");
    }
    assert_eq!(page.matches("// villa-").count(), sold.len(), "and no other house");
}
