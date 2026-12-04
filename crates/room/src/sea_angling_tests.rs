use super::*;
use crate::sea::sea_tests::ticks;
use fishing::{Catch, Ended};
use movement::Controls;
use world::waters::Holder;

/// The sea round one square continent, and a player at rest on it, off the helm at their wheel.
fn at_rest() -> (Sea, PlayerId) {
    let text = r#"{ "continents": [{ "id": "continent-4", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[]);
    let player = sea.join();
    sea.harbour.characters.insert(player, gear::Character::starting());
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
    sea.deck_lines.get(&player)
}

/// The last thing told `player`.
fn told(sea: &Sea, player: PlayerId) -> Option<Vec<f64>> {
    sea.harbour.told.iter().rev().find(|(each, _)| *each == player).map(|(_, numbers)| numbers.clone())
}

const EAST: f64 = core::f64::consts::FRAC_PI_2;

/// Casts over the starboard rail (east) with Use held a second; answers the next step's number.
fn cast(sea: &mut Sea, player: PlayerId) -> u32 {
    for sequence in 1..=60 {
        step(sea, player, sequence, ROD_HELD, EAST);
    }
    step(sea, player, 61, 0, EAST);
    62
}

#[test]
fn a_line_cast_off_the_deck_at_rest_bites_a_deck_kind_and_a_fish_landed_is_counted_and_told() {
    let (mut sea, player) = at_rest();
    sea.harbour.characters.get_mut(&player).expect("kept").catches.rod_skin = 3;
    let mut sequence = cast(&mut sea, player);
    let angling = line(&sea, player).expect("the line is out");
    assert!(angling.act.bitten, "the sea reckoned the wait as it flew");
    assert_eq!(angling.waters.map(|waters| waters.place), Some(fishing::Place::Deck), "a deck's waters");
    assert!(angling.catch.is_none(), "no fish chosen before it bites");
    while line(&sea, player).is_some_and(|angling| angling.act.phase != Phase::Tug) {
        step(&mut sea, player, sequence, 0, EAST);
        sequence += 1;
    }
    let angling = line(&sea, player).expect("a line");
    if let Some(Catch::Fish { kind, .. }) = angling.catch {
        let waters = angling.waters.expect("waters");
        assert!(fishing::fish()[usize::from(kind)].bites(&waters), "a kind that bites off a deck");
    }
    // Make it a Silver Mackerel, whatever the dice gave.
    let catch = Catch::Fish { kind: 12, size_cm: 33, trophy: false };
    let angling = sea.deck_lines.get_mut(&player).expect("a line");
    angling.catch = Some(catch);
    angling.act.fish_on(fishing::catch::bite_of(catch, false));
    step(&mut sea, player, sequence, ROD_HELD, EAST);
    sequence += 1;
    while let Some(act) = line(&sea, player).map(|angling| &angling.act).filter(|act| !act.done()) {
        let on = (act.cast_yaw + act.fish_deg).to_radians();
        step(&mut sea, player, sequence, ROD_HELD, on);
        sequence += 1;
    }
    assert_eq!(line(&sea, player).map(|angling| angling.act.ended), Some(Ended::Landed));
    let character = &sea.harbour.characters[&player];
    assert_eq!(character.catches.count(12), 1);
    assert!(character.skills[Skill::Fishing as usize] > 0, "a gather of Fishing from the water's island's table");
    assert!(sea.harbour.changed.contains(&player));
    let seen = sea.deck_anglers();
    assert_eq!((seen[0].player, seen[0].caught, seen[0].size_cm, seen[0].node), (player, 12, 33, None));
    assert_eq!(seen[0].skin, 3, "cast with the rod's skin worn, at sea too");
    ticks(&mut sea, LINGER_TICKS as usize);
    assert!(sea.deck_anglers().is_empty(), "let go once it lingered");
}

#[test]
fn no_cast_is_taken_under_way_nor_over_the_deck_and_each_refusal_is_told() {
    let (mut sea, player) = at_rest();
    // Looking along the deck to the bow, the cast's point is still over the deck.
    step(&mut sea, player, 1, ROD_HELD, 0.0);
    assert_eq!(told(&sea, player).map(|numbers| (numbers[0], numbers[2])), Some((CAST_REFUSED, f64::from(NO_WATER))));
    assert!(line(&sea, player).is_none());
    under_way(&mut sea, player);
    step(&mut sea, player, 2, 0, EAST);
    step(&mut sea, player, 3, ROD_HELD, EAST);
    let moving = f64::from(answer_code(Err(gear::Refusal::ShipNotAtRest)));
    assert_eq!(told(&sea, player).map(|numbers| numbers[2]), Some(moving), "the ship must be stopped");
    assert!(line(&sea, player).is_none());
}

#[test]
fn a_line_out_is_put_away_once_the_ship_moves_off_or_its_angler_walks_off() {
    let (mut sea, player) = at_rest();
    cast(&mut sea, player);
    under_way(&mut sea, player);
    sea.tick();
    assert_eq!(line(&sea, player).map(|angling| angling.act.ended), Some(Ended::PutAway), "moving off reels it in");
    let (mut sea, player) = at_rest();
    cast(&mut sea, player);
    if let Some(aboard) = sea.aboard.get_mut(&player) {
        aboard.body.y += 2.0;
    }
    sea.tick();
    assert_eq!(line(&sea, player).map(|angling| angling.act.ended), Some(Ended::PutAway), "a step away puts it away");
}

#[test]
fn a_cast_turned_back_over_the_deck_as_it_is_drawn_back_lands_on_its_boards() {
    let (mut sea, player) = at_rest();
    for sequence in 1..=21 {
        step(&mut sea, player, sequence, ROD_HELD, EAST);
    }
    // Let go looking along the deck to the bow: the short cast falls on the boards.
    step(&mut sea, player, 22, 0, 0.0);
    let angling = line(&sea, player).expect("told");
    assert_eq!(angling.act.ended, Ended::PutAway);
    assert!(angling.catch.is_none(), "nothing bites a line on the boards");
    assert_eq!(told(&sea, player).map(|numbers| numbers[2]), Some(f64::from(NO_WATER)));
}

#[test]
fn the_schools_told_are_the_sea_laws_within_reach_in_open_water() {
    let (sea, player) = at_rest();
    let ship = sea.ships().find(|(each, _)| *each == player).map(|(_, ship)| ship).expect("at sea");
    let told = sea.schools_told(player);
    let law = fishing::schools::near(ship.x, ship.y, TOLD_M, sea.world_s());
    for school in &law {
        let open = sea.chart.water([school.x, school.y]).is_some_and(|(water, _)| water.holder != Holder::Home);
        assert_eq!(told.contains(&[school.x, school.y]), open, "{school:?}");
    }
    assert_eq!(told.len(), law.iter().filter(|school| told.contains(&[school.x, school.y])).count());
}

#[test]
fn near_a_coast_the_schools_over_its_land_are_not_told() {
    let (mut sea, player) = at_rest();
    // 500 m off the continent's west coast, x = 100 km: half the reach told lies over its land.
    lie_at(&mut sea, player, [99_500.0, 150_000.0]);
    let law = fishing::schools::near(99_500.0, 150_000.0, TOLD_M, sea.world_s());
    let told = sea.schools_told(player);
    assert!(law.iter().any(|school| school.x > 100_000.0), "the law stands some over the land");
    assert!(!told.is_empty() && told.iter().all(|[x, _]| *x < 100_000.0), "only those at sea are told: {told:?}");
}

#[test]
fn a_cast_into_a_school_is_a_schools_and_waits_half_as_long() {
    let (mut sea, player) = at_rest();
    let ship = sea.ships().find(|(each, _)| *each == player).map(|(_, ship)| ship).expect("at sea");
    let school = *sea.schools_near([ship.x, ship.y]).first().expect("a school within reach of open water");
    // The ship lies at rest over the school's middle, so a line over the rail lands in it.
    let sailing = sea.berths.get_mut(&player).and_then(|berth| berth.sailing.as_mut()).expect("at sea");
    (sailing.ship.x, sailing.ship.y) = (school.x, school.y);
    cast(&mut sea, player);
    let angling = line(&sea, player).expect("the line is out");
    let waters = angling.waters.expect("its waters");
    assert!(waters.school, "cast into the school");
    let dawn_or_dusk = sky::heavens::heavens_at(school.y, sea.world_s()).daylight();
    let plain = wait_mult(dawn_or_dusk > 0.0 && dawn_or_dusk < 1.0, waters.storm);
    assert!((angling.act.bite.wait_mult - plain * fishing::schools::WAIT).abs() < 1e-9, "half the wait");
    assert!(sea.schools_told(player).contains(&[school.x, school.y]), "and told to its ship");
}

/// Casts, waits for the bite and sets what bit to `catch`; answers the next step's number.
fn hooked(sea: &mut Sea, player: PlayerId, catch: Catch) -> u32 {
    let mut sequence = cast(sea, player);
    while line(sea, player).is_some_and(|angling| angling.act.phase != Phase::Tug) {
        step(sea, player, sequence, 0, EAST);
        sequence += 1;
    }
    let angling = sea.deck_lines.get_mut(&player).expect("a line");
    angling.catch = Some(catch);
    angling.act.fish_on(fishing::catch::bite_of(catch, false));
    sequence
}

#[test]
fn a_weapon_off_the_deck_comes_straight_in_and_is_carried_or_posted() {
    let (mut sea, player) = at_rest();
    let mut sequence = hooked(&mut sea, player, Catch::Weapon);
    // Use held at the bite strikes it, and the weight comes in.
    while line(&sea, player).is_some_and(|angling| !angling.act.done()) {
        step(&mut sea, player, sequence, ROD_HELD, EAST);
        sequence += 1;
    }
    assert_eq!(line(&sea, player).map(|angling| angling.act.ended), Some(Ended::Landed), "dead weight");
    let character = &sea.harbour.characters[&player];
    let carried = character.vestiges.values().any(|(vestige, _)| vestige.source == gear::Source::Fishing);
    let kept = character.items.values().any(|(item, _)| item.source == gear::Source::Fishing);
    assert!(carried || kept || !character.mail.is_empty(), "the weapon from the water kept");
    assert!(character.catches.is_empty(), "no kind of fish");
    assert_eq!(sea.deck_anglers()[0].caught, crate::gather::catches::WEAPON_CAUGHT);
}

#[test]
fn a_line_off_the_deck_is_put_away_by_the_rods_own_button() {
    let (mut sea, player) = at_rest();
    let sequence = hooked(&mut sea, player, Catch::Fish { kind: 12, size_cm: 33, trophy: false });
    step(&mut sea, player, sequence, ROD_PUT_AWAY, EAST);
    assert_eq!(line(&sea, player).map(|angling| angling.act.ended), Some(Ended::PutAway));
    assert_eq!(sea.harbour.characters[&player].catches.count(12), 0, "nothing kept");
}

/// Moves `player`'s ship at rest to `at`, its bow to the north, so a cast over the starboard rail goes east.
fn lie_at(sea: &mut Sea, player: PlayerId, at: [f64; 2]) {
    let sailing = sea.berths.get_mut(&player).and_then(|berth| berth.sailing.as_mut()).expect("at sea");
    (sailing.ship.x, sailing.ship.y, sailing.ship.heading) = (at[0], at[1], 0.0);
}

#[test]
fn a_line_off_a_deck_beside_a_coast_cast_landward_falls_on_the_land_and_is_put_away() {
    let (mut sea, player) = at_rest();
    // Stopped 5 m off the continent's west coast, x = 100 km: the cast east lands ashore.
    lie_at(&mut sea, player, [99_995.0, 150_000.0]);
    cast(&mut sea, player);
    let angling = line(&sea, player).expect("told");
    assert_eq!(angling.act.ended, Ended::PutAway, "no water under the line");
    assert!(angling.waters.is_none(), "no waters fished");
    assert_eq!(told(&sea, player).map(|numbers| numbers[2]), Some(f64::from(NO_WATER)));
}

#[test]
fn no_school_is_told_over_a_standing_island() {
    let text = r#"{ "continents": [{ "id": "continent-4", "climate": "desert", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[]);
    let player = sea.join();
    sea.course(player, &[[50_000.0, 150_000.0]], 10).unwrap();
    while sea.islands.standing.is_empty() {
        sea.hostiles.sailing.clear();
        sea.tick();
    }
    let ship = sea.ships().find(|(each, _)| *each == player).map(|(_, ship)| [ship.x, ship.y]).expect("at sea");
    let school = *sea.schools_near(ship).first().expect("a school within reach of open water");
    // The island's land laid over the school's middle.
    let corner = |x: f64, y: f64| world::geometry::Point::new((school.x + x) as i64, (school.y + y) as i64);
    let square = vec![corner(-50.0, -50.0), corner(50.0, -50.0), corner(50.0, 50.0), corner(-50.0, 50.0)];
    sea.islands.standing[0].coast = crate::coast::Coast::ring(square);
    assert!(!sea.schools_near(ship).iter().any(|each| [each.x, each.y] == [school.x, school.y]), "none over land");
}

/// A Silver Mackerel landed off the deck at rest by a player playing `character`, the sea's minute `minute`, their
/// guild's kept as `guild` tells; answers the sea and the player.
fn mackerel_landed(character: gear::Character, minute: u64, guild: bool) -> (Sea, PlayerId) {
    let (mut sea, player) = at_rest();
    sea.minute = minute;
    sea.harbour.characters.insert(player, character);
    if guild {
        let (boons, standing) = (gear::guild::Boons::default(), gear::guild::Standing::default());
        sea.guild_player(player, Some(crate::guild_book::GuildSeen { id: "salt".to_owned(), standing, boons }));
    }
    let mut sequence = hooked(&mut sea, player, Catch::Fish { kind: 12, size_cm: 33, trophy: false });
    while let Some(act) = line(&sea, player).map(|angling| &angling.act).filter(|act| !act.done()) {
        let on = (act.cast_yaw + act.fish_deg).to_radians();
        step(&mut sea, player, sequence, ROD_HELD, on);
        sequence += 1;
    }
    assert_eq!(line(&sea, player).map(|angling| angling.act.ended), Some(Ended::Landed));
    (sea, player)
}

/// A starting character whose helm gives the Forager trait.
fn forager() -> gear::Character {
    let mut character = gear::Character::starting();
    let mut helm = gear::Item::new(99, gear::Kind::Head, gear::Rarity::Legendary, 20, gear::Kind::Head.slot());
    helm.layout = vec![vec!["forager".into()]];
    helm.bought = helm.node_bit(0, 0).expect("a node");
    helm.chosen[0] = 0;
    character.items.insert(99, (helm, gear::At::Worn(gear::Kind::Head.slot())));
    assert!(character.has_trait("forager"));
    character
}

#[test]
fn a_deck_catch_gathers_one_more_with_forager_worn_as_a_shore_catch_does() {
    let pearl =
        gear::catalogue::catalogue().resources.iter().position(|each| each.id == "bog_pearl").expect("Bog Pearl");
    let pearls = |character: gear::Character| {
        let (sea, player) = mackerel_landed(character, 0, false);
        sea.harbour.characters[&player].materials.resource(pearl)
    };
    let plain = pearls(gear::Character::starting());
    assert!(plain > 0, "the gather paid");
    assert_eq!(pearls(forager()), plain + 1);
}

#[test]
fn a_deck_catch_counts_toward_a_guild_bounty_of_gathers() {
    let pearl = gear::catalogue::catalogue().resources.iter().position(|each| each.id == "bog_pearl");
    let pearl = pearl.and_then(|at| u8::try_from(at).ok());
    let alone_gathers = |bounty: &gear::guild::GuildBounty| {
        !bounty.together && bounty.objective.counts(&gear::objectives::Feat::Gathered { resource: pearl })
    };
    let numbers = gear::guild::numbers();
    let slot_in = |minute: u64| {
        let drawn = gear::guild::bounties_of(gear::clock::week_of(minute));
        drawn.iter().position(|&place| numbers.bounties.get(place).is_some_and(alone_gathers))
    };
    let minute = (0..52).map(|weeks| 29_397_780 + weeks * 7 * 1_440).find(|&at| slot_in(at).is_some()).expect("a week");
    let slot = slot_in(minute).expect("its slot");
    let (sea, player) = mackerel_landed(gear::Character::starting(), minute, true);
    assert_eq!(sea.harbour.characters[&player].guild.counts[slot], 1, "the catch a gather of Bog Pearl");
}

#[test]
fn a_line_ended_for_a_player_with_no_character_kept_still_lingers_and_is_let_go() {
    let (mut sea, player) = at_rest();
    let sequence = cast(&mut sea, player);
    sea.harbour.characters.remove(&player);
    step(&mut sea, player, sequence, ROD_PUT_AWAY, EAST);
    assert_eq!(line(&sea, player).map(|angling| angling.act.ended), Some(Ended::PutAway));
    ticks(&mut sea, LINGER_TICKS as usize);
    assert!(line(&sea, player).is_none(), "let go once it lingered");
}

/// Asserts `player`'s line off the deck was put away and is told until it has lingered, then let go.
fn put_away_and_lingers(sea: &mut Sea, player: PlayerId, how: &str) {
    assert_eq!(line(sea, player).map(|angling| angling.act.ended), Some(Ended::PutAway), "{how}");
    assert!(sea.deck_anglers().iter().any(|seen| seen.player == player), "{how}: still told");
    ticks(sea, LINGER_TICKS as usize);
    assert!(line(sea, player).is_none(), "{how}: let go once it lingered");
}

#[test]
fn a_line_out_ends_put_away_and_lingers_when_the_helm_is_taken_the_ship_moves_off_or_a_fight_begins() {
    let (mut sea, player) = at_rest();
    cast(&mut sea, player);
    sea.take_helm(player).expect("at the wheel");
    sea.tick();
    put_away_and_lingers(&mut sea, player, "the helm taken");
    // Moving off is done from the helm, so the line is put away as the helm is taken, before the ship gets under way.
    let (mut sea, player) = at_rest();
    cast(&mut sea, player);
    sea.take_helm(player).expect("at the wheel");
    sea.course(player, &[[50_000.0, 140_000.0]], 10).expect("a course");
    sea.tick();
    put_away_and_lingers(&mut sea, player, "the ship moving off");
    let (mut sea, player) = at_rest();
    cast(&mut sea, player);
    let ship = sea.ships().find(|(each, _)| *each == player).map(|(_, ship)| [ship.x, ship.y]).expect("at sea");
    let commission = naval::ranks::Commission::default();
    let bold = crate::hostiles::Hostile::standing(1, 7, commission, [ship[0], ship[1] - 700.0], 0.0, true);
    sea.hostiles.sailing.push(bold);
    sea.tick();
    assert_eq!(sea.fights().count(), 1, "a bold hostile in sight begins the fight");
    sea.tick();
    put_away_and_lingers(&mut sea, player, "a fight");
}
