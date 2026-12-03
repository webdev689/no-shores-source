use super::*;
use crate::sea::sea_tests::ticks;
use movement::Controls;

/// The sea round one square continent, and a player at rest on it holding the rod, off the helm at their wheel.
fn at_rest() -> (Sea, PlayerId) {
    let text = r#"{ "continents": [{ "id": "continent-4", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[]);
    let player = sea.join();
    let mut character = gear::Character::starting();
    character.take_rod();
    sea.harbour.characters.insert(player, character);
    sea.course(player, &[[50_000.0, 150_000.0]], 10).unwrap();
    sea.tick();
    sea.leave_helm(player).unwrap();
    (sea, player)
}

/// A step on deck with the rod's buttons, looking along `yaw`, and the sea's tick.
fn step(sea: &mut Sea, player: PlayerId, sequence: u32, rod: u8, yaw: f64) {
    sea.walk(player, sequence, Controls { yaw, ..Controls::default() }, rod).unwrap();
    sea.tick();
}

/// Sets the ship under way again: a point ahead on its course, as its helmsman sails it.
fn under_way(sea: &mut Sea, player: PlayerId) {
    let sailing = sea.berths.get_mut(&player).and_then(|berth| berth.sailing.as_mut()).expect("at sea");
    let ahead = [sailing.ship.x, sailing.ship.y - 5_000.0];
    sailing.course.push_back(ahead);
}

fn line(sea: &Sea, player: PlayerId) -> Option<&Angling> {
    sea.aboard.get(&player).and_then(|aboard| aboard.angling.as_ref())
}

/// Casts over the starboard rail (east) with Use held a second.
fn cast(sea: &mut Sea, player: PlayerId) -> u32 {
    let east = core::f64::consts::FRAC_PI_2;
    for sequence in 1..=60 {
        step(sea, player, sequence, ROD_HELD, east);
    }
    step(sea, player, 61, 0, east);
    62
}

#[test]
fn a_line_is_cast_off_the_deck_at_rest_and_a_fish_landed_is_counted() {
    let (mut sea, player) = at_rest();
    let mut sequence = cast(&mut sea, player);
    let angling = line(&sea, player).expect("the line is out");
    assert!(angling.act.bitten, "the sea reckoned the wait as it flew");
    assert!(angling.catch.is_none(), "no fish chosen before it bites");
    let east = core::f64::consts::FRAC_PI_2;
    while line(&sea, player).is_some_and(|angling| angling.act.phase != Phase::Tug) {
        step(&mut sea, player, sequence, 0, east);
        sequence += 1;
    }
    assert!(line(&sea, player).unwrap().catch.is_some(), "rolled as it bites");
    // Make it a Silver Mackerel, whatever the dice gave.
    let catch = Catch::Fish { kind: 12, size_cm: 33, trophy: false };
    let angling = sea.aboard.get_mut(&player).unwrap().angling.as_mut().unwrap();
    angling.catch = Some(catch);
    angling.act.fish_on(fishing::catch::bite_of(catch, 1.0, false, 0));
    step(&mut sea, player, sequence, ROD_HELD, east);
    sequence += 1;
    while line(&sea, player).is_some_and(|angling| !angling.act.done()) {
        let act = &line(&sea, player).unwrap().act;
        let on = (act.cast_yaw + act.fish_deg).to_radians();
        step(&mut sea, player, sequence, ROD_HELD, on);
        sequence += 1;
    }
    assert_eq!(line(&sea, player).unwrap().act.ended, Ended::Landed);
    assert_eq!(sea.harbour.characters[&player].catches.count(12), 1);
    assert!(sea.harbour.changed.contains(&player));
    let seen = sea.deck_anglers();
    assert_eq!((seen[0].player, seen[0].caught, seen[0].size_cm), (player, 12, 33));
    ticks(&mut sea, LINGER_TICKS as usize);
    assert!(sea.deck_anglers().is_empty(), "let go once it lingered");
}

#[test]
fn no_cast_is_taken_under_way_nor_over_the_deck_and_each_refusal_is_told() {
    let (mut sea, player) = at_rest();
    // Looking along the deck to the bow, the cast's point is still over the deck.
    step(&mut sea, player, 1, ROD_HELD, 0.0);
    let told = |sea: &Sea| sea.harbour.told.iter().rev().find(|(each, _)| *each == player).cloned();
    let no_water = f64::from(crate::asks::answer_code(Err(Refusal::NoWater)));
    assert_eq!(told(&sea).map(|(_, numbers)| (numbers[0], numbers[2])), Some((CAST_REFUSED, no_water)));
    assert!(line(&sea, player).is_none());
    // Under way again, the rail is no place to fish from.
    under_way(&mut sea, player);
    step(&mut sea, player, 2, 0, core::f64::consts::FRAC_PI_2);
    step(&mut sea, player, 3, ROD_HELD, core::f64::consts::FRAC_PI_2);
    let moving = f64::from(crate::asks::answer_code(Err(Refusal::ShipNotAtRest)));
    assert_eq!(told(&sea).map(|(_, numbers)| numbers[2]), Some(moving));
}

#[test]
fn a_line_out_is_put_away_once_the_ship_gets_under_way() {
    let (mut sea, player) = at_rest();
    cast(&mut sea, player);
    under_way(&mut sea, player);
    sea.tick();
    assert_eq!(line(&sea, player).unwrap().act.ended, Ended::PutAway);
}

#[test]
fn a_line_out_is_put_away_once_its_angler_walks_off_from_where_they_cast() {
    let (mut sea, player) = at_rest();
    cast(&mut sea, player);
    sea.aboard.get_mut(&player).unwrap().body.y += 2.0;
    sea.tick();
    let aboard = &sea.aboard[&player];
    let angling = aboard.angling.as_ref().expect("told");
    assert_eq!(angling.act.ended, Ended::PutAway);
    assert!(libm::hypot(aboard.body.x - angling.from[0], aboard.body.y - angling.from[1]) > STRAY_M);
}

#[test]
fn the_schools_told_are_the_sea_laws_within_reach_in_open_water() {
    let (sea, player) = at_rest();
    let ship = crate::sea::sea_tests::ship(&sea, player);
    let told = sea.schools_near([ship.x, ship.y]);
    let law = fishing::schools::near(ship.x, ship.y, TOLD_M, sea.world_s());
    assert!(told.iter().all(|school| law.contains(school)));
    for school in &law {
        let open = sea.chart.water([school.x, school.y]).is_some_and(|(water, _)| water.holder != Holder::Home);
        assert_eq!(told.contains(school), open, "{school:?}");
    }
}

#[test]
fn a_cast_turned_back_over_the_deck_as_it_is_drawn_back_lands_on_its_boards() {
    let (mut sea, player) = at_rest();
    let east = core::f64::consts::FRAC_PI_2;
    for sequence in 1..=21 {
        step(&mut sea, player, sequence, ROD_HELD, east);
    }
    // Let go looking along the deck to the bow: the short cast falls on the boards.
    step(&mut sea, player, 22, 0, 0.0);
    let angling = line(&sea, player).expect("told");
    assert_eq!(angling.act.ended, fishing::Ended::PutAway);
    assert!(angling.catch.is_none(), "nothing bites a line on the boards");
    let no_water = f64::from(crate::asks::answer_code(Err(Refusal::NoWater)));
    let told = sea.harbour.told.iter().rev().find(|(each, _)| *each == player).map(|(_, numbers)| numbers[2]);
    assert_eq!(told, Some(no_water));
}

#[test]
fn a_line_cast_as_its_ship_is_gone_is_put_away_never_left_flying() {
    let (mut sea, player) = at_rest();
    let east = core::f64::consts::FRAC_PI_2;
    for sequence in 1..=30 {
        step(&mut sea, player, sequence, ROD_HELD, east);
    }
    // The ship leaves the sea (its berth sails no more) as the rod is let go.
    if let Some(berth) = sea.berths.get_mut(&player) {
        berth.sailing = None;
    }
    sea.deck_step(player, 0, east);
    let angling = line(&sea, player).expect("told");
    assert_eq!(angling.act.ended, fishing::Ended::PutAway);
    assert!(angling.catch.is_none());
}
