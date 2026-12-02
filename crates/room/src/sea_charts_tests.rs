use super::super::Sea;
use super::charts::CHART_WRONG;
use super::{FADE_TICKS, FIND_M, NEAR_M, apart};
use crate::PlayerId;
use gear::charts::{Chart, Truth};
use isle::Kind;

/// The Grey Tithe's desert continent, 100 km a side, its north-west corner 100 km from the frame's.
fn sea() -> Sea {
    let text = r#"{ "continents": [{ "id": "continent-4", "climate": "desert", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    Sea::new(&world::layout::parse(text).expect("a layout"), crate::deck::test_deck(), 7, &[])
}

/// A player at rest at `at`, holding `charts`.
fn holding(sea: &mut Sea, at: [f64; 2], charts: &[Chart]) -> PlayerId {
    let player = sea.join();
    sea.course(player, &[at], 10).expect("open sea");
    put(sea, player, at);
    let mut character = gear::Character::starting();
    character.charts = charts.to_vec();
    sea.harbour.characters.insert(player, character);
    player
}

/// Moves a player's ship to `at`, at rest.
fn put(sea: &mut Sea, player: PlayerId, at: [f64; 2]) {
    let sailing = sea.berths.get_mut(&player).and_then(|berth| berth.sailing.as_mut()).expect("at sea");
    (sailing.ship.x, sailing.ship.y) = (at[0], at[1]);
    sailing.course.clear();
}

fn tick(sea: &mut Sea, count: u64) {
    for _ in 0..count {
        sea.hostiles.sailing.clear();
        sea.tick();
    }
}

fn chart(truth: Truth) -> Chart {
    let seed = (1_000..).find(|&seed| Kind::of(seed) == Kind::Cove).unwrap_or(0);
    Chart { seed, truth, at: None }
}

fn held(sea: &Sea, player: PlayerId) -> Vec<Chart> {
    sea.harbour.characters[&player].charts.clone()
}

const SHIP: [f64; 2] = [50_000.0, 50_000.0];

#[test]
fn a_charts_island_stands_for_its_holder_alone_once_they_sail_near_its_place() {
    let mut sea = sea();
    let player = holding(&mut sea, SHIP, &[chart(Truth::True)]);
    tick(&mut sea, 1);
    let [x, y] = held(&sea, player)[0].at.expect("set once its holder is at sea");
    let place = [x as f64, y as f64];
    let off = apart(place, SHIP);
    assert!((12_000.0..=30_000.0).contains(&off), "{off} m off");
    assert!(sea.chart.water(place).is_some_and(|(water, _)| water.holder != world::waters::Holder::Home));
    assert!(sea.chart.clearance(place) >= 3_000.0, "clear of the coast");
    assert!(sea.islands().standing.iter().all(|island| island.seed != held(&sea, player)[0].seed), "too far yet");
    let other = holding(&mut sea, [place[0] + 2_500.0, place[1]], &[]);
    put(&mut sea, player, [place[0], place[1] + NEAR_M - 500.0]);
    tick(&mut sea, 1);
    let standing = sea.islands().standing.iter().find(|island| island.seed == held(&sea, player)[0].seed);
    let island = standing.expect("stood within 8 km");
    assert_eq!(island.at, place);
    assert!(island.kind != Kind::Storehouse);
    let id = island.id;
    assert!(sea.islands().told(player, [place[0], place[1] + NEAR_M - 500.0]).any(|island| island.id == id));
    assert!(sea.islands().told(other, [place[0] + 2_500.0, place[1]]).all(|island| island.id != id), "not theirs");
    assert_eq!(
        sea.islands().coasts().count(),
        sea.islands().standing.iter().filter(|it| it.id != id).count(),
        "nor land"
    );
    // Another ship at rest at its anchorage is landed nowhere: the island is not there for them.
    let anchorage = sea.islands().by_id(id).expect("standing").anchorage;
    put(&mut sea, other, anchorage);
    tick(&mut sea, 1);
    let seed = held(&sea, player)[0].seed;
    let account = |sea: &mut Sea, player: PlayerId, name: &str| sea.harbour.accounts.insert(player, name.to_owned());
    account(&mut sea, other, "other");
    tick(&mut sea, 1);
    assert_eq!(sea.islands().landed(id, seed, "other"), None, "a stranger lands on no chart's island");
    // Its chart spent, dug at its mark, the island stays for its holder until it fades.
    sea.harbour.characters.get_mut(&player).expect("kept").spend_chart(seed);
    tick(&mut sea, 2);
    assert!(sea.islands().told(player, [place[0], place[1] + NEAR_M - 500.0]).any(|island| island.id == id), "kept");
    put(&mut sea, other, SHIP);
    tick(&mut sea, 2);
    assert_eq!(sea.islands().standing.iter().filter(|island| island.id == id).count(), 1, "held, stood once");
    put(&mut sea, player, SHIP);
    put(&mut sea, other, SHIP);
    tick(&mut sea, FADE_TICKS + 2);
    assert!(sea.islands().by_id(id).is_none(), "let go once its holder sails off");
    assert!(held(&sea, player).is_empty(), "spent at its mark");
}

#[test]
fn a_chart_of_an_island_not_there_stands_nothing_and_is_spent_with_a_word() {
    let mut sea = sea();
    let player = holding(&mut sea, SHIP, &[chart(Truth::NoIsland)]);
    tick(&mut sea, 1);
    let [x, y] = held(&sea, player)[0].at.expect("set");
    let place = [x as f64, y as f64];
    put(&mut sea, player, [place[0], place[1] + FIND_M + 1_000.0]);
    tick(&mut sea, 1);
    assert_eq!(held(&sea, player).len(), 1, "not yet at its sea");
    put(&mut sea, player, [place[0], place[1] + FIND_M - 100.0]);
    sea.hostiles.sailing.clear();
    sea.tick();
    let told = sea.harbour.told.iter().find(|(to, numbers)| *to == player && numbers.first() == Some(&CHART_WRONG));
    assert!(told.is_some(), "told the chart was wrong");
    assert!(held(&sea, player).is_empty(), "spent");
    assert!(sea.islands().standing.iter().all(|island| apart(island.at, place) > 1_000.0), "the sea is empty there");
}

#[test]
fn rolled_islands_keep_clear_of_every_charts_place() {
    let mut sea = sea();
    let player = holding(&mut sea, SHIP, &[chart(Truth::True)]);
    tick(&mut sea, 1);
    let [x, y] = held(&sea, player)[0].at.expect("set");
    let place = [x as f64, y as f64];
    // Lying 5 km off the place, beyond where its island stands, while the sea rolls islands round the ship.
    put(&mut sea, player, [place[0] + 9_000.0, place[1]]);
    tick(&mut sea, 60 * 60 * 2);
    assert!(!sea.islands().standing.is_empty(), "islands rolled meanwhile");
    for island in &sea.islands().standing {
        assert!(
            apart(island.at, place) >= 3_000.0,
            "an island rolled {} m from a chart's place",
            apart(island.at, place)
        );
    }
}
