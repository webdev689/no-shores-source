use super::*;
use crate::sea::Sea;

/// A moment of 2026, Unix seconds, and a point of the open sea a storm stands over then and for six minutes on.
const MOMENT: f64 = 1_790_000_123.25;
const STORM: [f64; 2] = [2_263_040.125, 1_638_400.75];

fn sky_s(sea: &Sea) -> f64 {
    sky::clock::world_seconds((MOMENT + sea.clock() as f64 * TICK_SECONDS) * 1000.0)
}

/// A sea whose one continent is `continent`'s, its coast 5 km east of the storm, with a player of a whole Sloop at
/// rest at `at`.
fn sea_at(continent: &str, at: [f64; 2]) -> (Sea, PlayerId) {
    let text = format!(
        r#"{{ "continents": [{{ "id": "{continent}", "outline": [[2268000, 1600000], [2350000, 1600000], [2350000, 1700000], [2268000, 1700000]] }}], "isles": [] }}"#
    );
    let mut sea = Sea::new(&world::layout::parse(&text).unwrap(), crate::deck::test_deck(), 7, &[]);
    sea.set_world_start(MOMENT);
    let player = sea.join();
    let mut character = gear::Character::starting();
    assert!(character.give_first_ship());
    sea.harbour.characters.insert(player, character);
    sea.course(player, &[at], 10).unwrap();
    (sea, player)
}

/// A tick with no hostile ship at sea: the rolls' ships are taken off, so only the storm touches the ship.
fn tick(sea: &mut Sea) {
    sea.tick();
    sea.hostiles.sailing.clear();
}

fn ticks(sea: &mut Sea, count: u64) {
    for _ in 0..count {
        tick(sea);
    }
}

fn told(sea: &Sea, player: PlayerId, code: f64) -> Vec<Vec<f64>> {
    sea.harbour
        .told
        .iter()
        .filter(|(to, numbers)| *to == player && numbers[0] == code)
        .map(|(_, numbers)| numbers.clone())
        .collect()
}

fn kept(sea: &Sea, player: PlayerId) -> [f64; 3] {
    sea.berths[&player].kept
}

#[test]
fn inside_a_storm_a_ship_wears_a_little_each_second_and_each_strike_near_it_hurts_it() {
    let (mut sea, player) = sea_at("continent-4", STORM);
    assert!(storm_over_sea(STORM[0], STORM[1], sky_s(&sea)) > 0.8);
    // The strikes the sky drops within reach of the ship each second for a minute, as the page draws them.
    let air = Air::of_sea(STORM[1]);
    let mut strikes = 0;
    for second in 1..=60 {
        let judged = sky::clock::world_seconds((MOMENT + f64::from(second)) * 1000.0);
        let near = sky::lightning::strikes_near(&air, STORM[0], STORM[1], STRIKE_REACH_M, judged - 1.0, judged);
        strikes += near.iter().filter(|strike| strike.to_ground).count();
    }
    ticks(&mut sea, 3_600);
    assert_eq!(told(&sea, player, WEATHER)[0][2], 1.0, "told it sailed into one");
    let [hull, canvas, men] = kept(&sea, player);
    let hurt = |wear: f64, strike: f64| 1.0 - wear - strike * strikes as f64;
    assert!((hull - hurt(WEAR_HULL_A_MINUTE, STRIKE_HULL)).abs() < 1e-9, "{hull} after {strikes} strikes");
    assert!((canvas - hurt(WEAR_CANVAS_A_MINUTE, STRIKE_CANVAS)).abs() < 1e-9, "{canvas}");
    assert_eq!(men, 1.0, "a storm takes no men");
    assert_eq!(told(&sea, player, STORM_DID).len(), strikes, "each strike told");
    let whole = f64::from(gear::character::SHIP_WHOLE);
    assert_eq!(sea.harbour.characters[&player].ship[0], (hull * whole).round() as u16, "kept with the character");
}

#[test]
fn a_storm_never_leaves_a_ship_under_a_quarter_of_its_hull() {
    let (mut sea, player) = sea_at("continent-4", STORM);
    sea.berths.get_mut(&player).unwrap().kept = [0.26, 0.27, 1.0];
    ticks(&mut sea, 3 * 3_600);
    assert_eq!(kept(&sea, player)[..2], [STORM_LEAST_KEPT, STORM_LEAST_KEPT]);
}

#[test]
fn in_home_waters_a_storm_is_felt_and_hurts_no_ship_and_washes_up_nothing() {
    let (mut sea, player) = sea_at("continent-1", STORM);
    assert!(sea.chart.home(STORM));
    ticks(&mut sea, 3 * 3_600);
    assert_eq!(told(&sea, player, WEATHER)[0][2], 1.0, "felt");
    assert_eq!(kept(&sea, player), [1.0; 3]);
    assert!(sea.harbour.flotsam.pieces.is_empty());
}

#[test]
fn inside_a_storm_a_find_bobs_up_near_the_ship_every_60_to_90_seconds() {
    let (mut sea, player) = sea_at("continent-4", STORM);
    let mut laid_at = Vec::new();
    for at in 0..5 * 3_600 {
        let before = sea.harbour.flotsam.pieces.len();
        tick(&mut sea);
        if sea.harbour.flotsam.pieces.len() > before {
            laid_at.push(at);
        }
    }
    assert!((3..=5).contains(&laid_at.len()), "{laid_at:?}");
    let first_s = (laid_at[0] as f64 + 1.0) * TICK_SECONDS;
    assert!((FIND_EVERY_S[0]..=FIND_EVERY_S[1] + 1.0).contains(&first_s), "{first_s}");
    for pair in laid_at.windows(2) {
        let apart = (pair[1] - pair[0]) as f64 * TICK_SECONDS;
        assert!((FIND_EVERY_S[0] - 1.0..=FIND_EVERY_S[1] + 1.0).contains(&apart), "{apart}");
    }
    for piece in &sea.harbour.flotsam.pieces {
        assert_eq!((piece.player, piece.kind), (player, Piece::Wrack));
        let off = libm::hypot(piece.at[0] - STORM[0], piece.at[1] - STORM[1]);
        assert!(off <= FIND_OUT_M[1] + 5.0, "near the ship: {off}");
    }
}

#[test]
fn out_of_a_storm_nothing_wears_and_nothing_is_found() {
    let calm = [STORM[0] - 1_400_000.0, STORM[1]];
    let (mut sea, player) = sea_at("continent-4", calm);
    assert!(storm_over_sea(calm[0], calm[1], sky_s(&sea)) < STORM_AT_SEA);
    ticks(&mut sea, 3 * 3_600);
    assert_eq!(kept(&sea, player), [1.0; 3]);
    assert!(sea.harbour.flotsam.pieces.is_empty() && told(&sea, player, WEATHER).is_empty());
}

#[test]
fn a_find_gathered_holds_a_storms_salvage() {
    let (mut sea, player) = sea_at("continent-4", STORM);
    ticks(&mut sea, 95 * 60);
    let piece = *sea.harbour.flotsam.pieces.first().expect("a find");
    let before = sea.harbour.characters[&player].materials.ship;
    let legs = [(player, [piece.at; 2])];
    let gathered = sea.harbour.flotsam.tick(sea.clock + 1, &legs, &mut sea.harbour.characters);
    let (_, _, held) = gathered.first().expect("gathered");
    let after = sea.harbour.characters[&player].materials.ship;
    let common = |stock: gear::ship::materials::ShipStock| stock.timber + stock.canvas + stock.iron;
    assert!(common(after) - common(before) >= 2, "two commons at least: {after:?}");
    assert_eq!(held.salvage.materials.timber, after.timber - before.timber);
}

#[test]
fn a_storm_in_sight_is_told_once_with_the_way_it_lies() {
    let west = [STORM[0] - 15_000.0, STORM[1]];
    let (mut sea, player) = sea_at("continent-4", west);
    let sighted = storm_in_sight(west, sky_s(&sea)).expect("a storm within 20 km");
    assert!(storm_over_sea(west[0], west[1], sky_s(&sea)) <= STORM_AT_SEA, "not inside");
    ticks(&mut sea, 3 * LOOK_EVERY_TICKS);
    let told = told(&sea, player, SIGHTED);
    assert_eq!(told.len(), 1, "once: {told:?}");
    let point = (sighted.0 / (TAU / 8.0)).round().rem_euclid(8.0);
    assert_eq!(told[0][2], point);
    assert!((1.0..=20.0).contains(&told[0][3]), "{told:?}");
}
