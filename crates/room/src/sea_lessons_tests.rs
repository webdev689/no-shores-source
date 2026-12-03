//! The Harbourmaster's sailing lesson at sea: the helm's acts ticked as the sea sails the ship, the held map on the
//! page's word, and the hulk laid off the captain's beam once the gunnery is the last act left, in a fight of their
//! own, never boarded, a ball in it the act and its end, and gone from the fight as they sail off before.

use super::{HULK_AFTER_S, HULK_LEFT_M, HULK_OFF_M, hulk_in, hulk_of};
use crate::PlayerId;
use crate::harbour::Harbours;
use crate::sea::{COURSE_EVERY_TICKS, Sea};
use gear::Character;
use gear::objectives::Feat;
use gear::quests::{Event, SailAct, quests};
use naval::damage::{State, Zone};
use naval::fight::{Aim, CAPTAIN, Event as FightEvent, Orders, Part};
use naval::guns::{SWIVEL, Shot};
use naval::ranks::Rank;
use naval::shots::{ShipId, ShotEvent};

/// Overlook's roadstead out on the open sea, a continent far to its south-east.
const ROADSTEAD: [f64; 2] = [50_000.0, 50_000.0];
/// The sea's ticks in `HULK_AFTER_S`.
const AFTER_TICKS: u64 = (HULK_AFTER_S * 60.0) as u64;

fn sea() -> Sea {
    let text = r#"{ "continents": [{ "id": "continent-4", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[]);
    sea.harbour.harbours = Harbours { ports: vec![("overlook".into(), ROADSTEAD)], ways: None, locked: Vec::new() };
    sea.keep_characters();
    sea
}

fn ticks(sea: &mut Sea, count: u64) {
    for _ in 0..count {
        sea.tick();
    }
}

/// A captain on the opening's sailing task, the Sloop theirs.
fn captain() -> Character {
    let mut character = Character::starting();
    assert!(character.give_first_ship());
    let opening = quests().quests.iter().position(|quest| quest.faction == 0).expect("the opening");
    let task = quests().quests[opening].tasks.iter().position(|task| task.id == "learn-the-helm").expect("the lesson");
    character.quests.set_task(opening, task);
    character
}

/// A captain aboard at Overlook's roadstead, at rest.
fn aboard() -> (Sea, PlayerId) {
    let mut sea = sea();
    let player = sea.join();
    sea.course(player, &[ROADSTEAD], 10).expect("held for the keeper");
    assert!(sea.restore_character(player, &captain().to_json()));
    (sea, player)
}

/// The lesson's steps met, by their words.
fn met(sea: &Sea, player: PlayerId) -> Vec<&'static str> {
    let character = &sea.harbour.characters[&player];
    let Some((quest, task)) = character.quest_now() else { return Vec::new() };
    let goals = &quests().quests[quest].tasks[task].goals;
    goals
        .iter()
        .zip(character.quest_counts())
        .filter(|(_, count)| *count > 0)
        .map(|(goal, _)| goal.text.as_str())
        .collect()
}

/// The id of the task the captain is on now.
fn task_now(sea: &Sea, player: PlayerId) -> Option<&'static str> {
    let (quest, task) = sea.harbour.characters[&player].quest_now()?;
    Some(quests().quests[quest].tasks[task].id.as_str())
}

/// A ball of `shooter`'s striking the hulk in the captain's fight, as the fight tells it: the ball, then its strike.
fn struck_by(sea: &mut Sea, player: PlayerId, shooter: ShipId) {
    let (fought, _) = sea.fights.of_mut(player).expect("the hulk's fight");
    let (gun, zone, point) = (SWIVEL, Zone::Hull, [0.0; 3]);
    let ball = ShotEvent::Hit {
        shooter,
        target: CAPTAIN,
        zone,
        point,
        flight: 1.0,
        gun,
        shot: Shot::Round,
        sail: None,
        rigged: false,
    };
    fought.pending.extend([FightEvent::Shot(ball), FightEvent::Hit { ship: CAPTAIN, at: point, part: Part::Hull }]);
}

/// The captain's own ship's number in their fight.
fn own_ship(sea: &mut Sea, player: PlayerId) -> ShipId {
    sea.fights.of_mut(player).expect("fighting").1.ship
}

/// Sets a course once the wait since the last is over.
fn sail(sea: &mut Sea, player: PlayerId, points: &[[f64; 2]], pace: u16) {
    ticks(sea, COURSE_EVERY_TICKS);
    sea.course(player, points, pace).expect("a course taken");
}

#[test]
fn the_helms_acts_are_ticked_as_the_sea_sails_the_ship() {
    let (mut sea, player) = aboard();
    sea.tick();
    assert_eq!(met(&sea, player), ["Go aboard your Sloop"], "aboard at sea, at rest");
    // Away west, then a turn north: under way, then steered.
    sail(&mut sea, player, &[[40_000.0, 50_000.0]], 10);
    ticks(&mut sea, 5);
    assert!(met(&sea, player).contains(&"Set sail"));
    assert!(!met(&sea, player).contains(&"Steer") && !met(&sea, player).contains(&"Trim your sails"));
    let at = sea.ships().find(|(each, _)| *each == player).expect("at sea").1;
    sail(&mut sea, player, &[[at.x - 100.0, at.y - 2_000.0]], 10);
    ticks(&mut sea, 30);
    assert!(met(&sea, player).contains(&"Steer"), "{:?}", met(&sea, player));
    assert!(!met(&sea, player).contains(&"Trim your sails"), "the same pace");
    // The page eases to the world's own pace while the view is close on the ship, and back: no trim of the dial's.
    for pace in [crate::sea::WORLD_PACE, 10] {
        let at = sea.ships().find(|(each, _)| *each == player).expect("at sea").1;
        sail(&mut sea, player, &[[at.x, at.y - 5_000.0]], pace);
        ticks(&mut sea, 2);
        assert!(!met(&sea, player).contains(&"Trim your sails"), "eased to {pace}");
    }
    let at = sea.ships().find(|(each, _)| *each == player).expect("at sea").1;
    sail(&mut sea, player, &[[at.x, at.y - 5_000.0]], 20);
    ticks(&mut sea, 2);
    assert!(met(&sea, player).contains(&"Trim your sails"), "the pace dial moved under way");
    assert!(!met(&sea, player).contains(&"Open the held map"), "the page has said nothing of the map");
    sea.charted(player);
    assert!(met(&sea, player).contains(&"Open the held map"));
}

/// A captain aboard at Overlook's roadstead with every act of the helm done but the gunnery, as the tick before the
/// wait for the hulk begins.
fn gunnery() -> (Sea, PlayerId) {
    let (mut sea, player) = aboard();
    sea.tick();
    for act in [SailAct::Sail, SailAct::Steer, SailAct::Trim, SailAct::Map] {
        sea.tell_sea(player, &Event::Sail(act));
    }
    assert_eq!(met(&sea, player).len(), 5, "{:?}", met(&sea, player));
    (sea, player)
}

/// The captain's gunnery with the hulk laid: the wait over.
fn laid() -> (Sea, PlayerId) {
    let (mut sea, player) = gunnery();
    ticks(&mut sea, AFTER_TICKS + 1);
    assert!(sea.fights().next().is_some_and(|(_, fought)| hulk_in(fought) == Some(player)), "the hulk is laid");
    (sea, player)
}

/// Where the hulk and the captain's own ship lie in their fight.
fn lying(sea: &mut Sea, player: PlayerId) -> (naval::fight::Vessel, naval::fight::Vessel) {
    let (fought, crew) = sea.fights.of_mut(player).expect("the hulk's fight");
    let hulk = fought.fight.vessel(CAPTAIN).expect("the hulk").clone();
    (hulk, fought.fight.vessel(crew.ship).expect("their ship").clone())
}

#[test]
fn no_hulk_comes_while_an_act_of_the_helm_is_still_asked() {
    let (mut sea, player) = aboard();
    ticks(&mut sea, 60 * 30);
    assert_eq!(sea.fights().count(), 0, "the helm's acts first: {:?}", met(&sea, player));
}

#[test]
fn once_the_gunnery_is_the_last_act_the_hulk_is_laid_100_m_off_the_starboard_beam_after_three_seconds() {
    let (mut sea, player) = gunnery();
    let heading = sea.ships().find(|(each, _)| *each == player).expect("at sea").1.heading;
    ticks(&mut sea, AFTER_TICKS - 1);
    assert_eq!(sea.fights().count(), 0, "the gunnery's step is read first");
    ticks(&mut sea, 2);
    let (fighting, fought) = sea.fights().next().expect("the hulk's fight");
    assert_eq!((fighting, hulk_in(fought)), (player, Some(player)));
    let views = sea.fight_views();
    assert!(!views.is_empty() && views.iter().all(|seen| seen.lesson), "the page is told it is the lesson's hulk");
    let (hulk, own) = lying(&mut sea, player);
    assert_eq!(hulk.damage.state, State::Struck, "its colours struck");
    let (east, south) = (hulk.ship.x - own.ship.x, hulk.ship.y - own.ship.y);
    assert!((libm::hypot(east, south) - HULK_OFF_M).abs() < 5.0, "{east} m east, {south} m south");
    let starboard = [libm::cos(heading), libm::sin(heading)];
    assert!(east * starboard[0] + south * starboard[1] > 95.0, "off the starboard beam: {east}, {south}");
    assert!((hulk.ship.heading - heading).abs() < 0.05, "on the captain's own heading, its side to them");
    assert_eq!(own.ship.rung, 0, "their ship hove to");
}

#[test]
fn the_hulk_is_never_boarded_nor_scuttled_while_its_captain_lies_by_it() {
    let (mut sea, player) = laid();
    let (fought, crew) = sea.fights.of_mut(player).expect("the hulk's fight");
    let at = fought.fight.vessel(CAPTAIN).expect("the hulk").ship;
    let own = fought.fight.ships.get_mut(&crew.ship).expect("their ship");
    (own.ship.x, own.ship.y, own.ship.ahead, own.ship.abeam, own.ship.rung) = (at.x + 12.0, at.y, 0.0, 0.0, 0);
    assert!(sea.board(player).is_err(), "no one boards it");
    ticks(&mut sea, 60 * 100);
    assert_eq!(sea.fights().count(), 1, "never scuttled while its captain stays");
}

#[test]
fn where_starboard_is_land_the_hulk_is_laid_to_port() {
    let (mut sea, player) = gunnery();
    // Heading north 50 m off the continent's west coast: starboard lies ashore.
    let ship = &mut sea.berths.get_mut(&player).expect("at sea").sailing.as_mut().expect("sailing").ship;
    (ship.x, ship.y, ship.heading) = (99_950.0, 150_000.0, 0.0);
    ticks(&mut sea, AFTER_TICKS + 1);
    let (hulk, own) = lying(&mut sea, player);
    assert!((own.ship.x - hulk.ship.x - HULK_OFF_M).abs() < 5.0, "to port, west of them: {:?}", hulk.ship);
}

#[test]
fn a_ball_in_the_hulk_is_the_act_and_it_goes_down_and_the_fight_with_it() {
    let (mut sea, player) = laid();
    assert!(!met(&sea, player).contains(&"Hit the hulk with your guns"));
    let own = own_ship(&mut sea, player);
    struck_by(&mut sea, player, own);
    sea.tick();
    assert_eq!(task_now(&sea, player), Some("bring-it-home"), "the last act: the lesson is done");
    sea.tick();
    assert_eq!(lying(&mut sea, player).0.damage.state, State::Sinking, "it goes down");
    ticks(&mut sea, 60 * 30);
    assert_eq!(sea.fights().count(), 0, "gone down, and the fight with it");
    assert!(sea.ships().any(|(each, _)| each == player), "their ship back at sea, free to sail home");
}

#[test]
fn a_captain_who_sails_off_before_the_ball_leaves_the_hulk_and_it_is_laid_again_by_them() {
    let (mut sea, player) = laid();
    let (fought, crew) = sea.fights.of_mut(player).expect("the hulk's fight");
    let at = fought.fight.vessel(CAPTAIN).expect("the hulk").ship;
    let own = fought.fight.ships.get_mut(&crew.ship).expect("their ship");
    own.ship.y = at.y + HULK_LEFT_M + 10.0;
    ticks(&mut sea, 3);
    assert_eq!(sea.fights().count(), 0, "the hulk left the fight, which ended");
    assert!(sea.hostiles().iter().all(|hostile| hostile.id != hulk_of(player)), "and is not at sea");
    ticks(&mut sea, AFTER_TICKS + 1);
    assert!(sea.fights().next().is_some_and(|(_, fought)| hulk_in(fought) == Some(player)), "laid by them again");
}

#[test]
fn a_hulk_gone_down_lays_nothing_and_counts_for_no_road() {
    let (mut sea, player) = laid();
    let at = lying(&mut sea, player).0.ship;
    // A sea bounty of the day that the hulk's sinking would count toward, held at nothing.
    let water = sea.chart.water_id([at.x, at.y]).map(str::to_owned);
    let sunk = Feat::Sunk { water: water.as_deref(), rank: Rank::Minor.number() };
    let (minute, place) = (0..60)
        .map(|day| 29_919_420 + day * 24 * 60)
        .find_map(|minute| {
            let board = gear::bounties::board(gear::clock::day_of(minute));
            let place = board.iter().position(|bounty| bounty.objective.counts(&sunk))?;
            Some((minute, u8::try_from(place).ok()?))
        })
        .expect("a day whose board holds a sea bounty the hulk would count toward");
    sea.minute = minute;
    let day = gear::clock::day_of(minute);
    let character = sea.harbour.characters.get_mut(&player).expect("kept");
    character.activity.today = gear::activity::Today { day, bounties: [(place, 0)].into(), ..Default::default() };
    let own = own_ship(&mut sea, player);
    struck_by(&mut sea, player, own);
    // The ball is the lesson's last act, which pays its task's clear; the sinking after it pays nothing.
    sea.tick();
    let before = sea.harbour.characters[&player].to_json();
    ticks(&mut sea, 60 * 60);
    assert_eq!(sea.fights().count(), 0, "gone down, and the fight with it");
    assert!(sea.flotsam().is_empty(), "nothing floats");
    let after = &sea.harbour.characters[&player];
    assert_eq!(after.xp, Character::from_json(&before).expect("read").xp, "no sinking's pay");
    assert_eq!(after.activity.today.bounties.get(&place), Some(&0), "no bounty counts it");
}

#[test]
fn a_ball_of_another_ships_in_the_hulk_is_not_the_captains() {
    let (mut sea, player) = laid();
    // A ship number no one in the fight holds: neither theirs nor the hulk's.
    struck_by(&mut sea, player, 99);
    sea.tick();
    assert!(!met(&sea, player).contains(&"Hit the hulk with your guns"), "another ship's ball");
    assert_eq!(lying(&mut sea, player).0.damage.state, State::Struck, "nor does it sink it");
}

#[test]
fn the_captains_own_broadside_laid_at_the_hulk_where_it_is_laid_strikes_it() {
    let (mut sea, player) = laid();
    let orders = sea.fights.of_mut(player).expect("the hulk's fight").1.orders;
    let aim = Some(Aim { bearing_deg: 90.0, range_m: HULK_OFF_M, ray: None });
    // The fire a press, it is pressed each second, as a captain would till their guns go off.
    let struck = (0..60 * 10).any(|tick| {
        if tick % 60 == 0 {
            sea.orders(player, Orders { aim, fire: true, ..orders }).expect("fighting");
        }
        sea.tick();
        task_now(&sea, player) == Some("bring-it-home")
    });
    assert!(struck, "{:?}", met(&sea, player));
}

#[test]
fn on_the_real_map_a_captain_at_overlooks_roadstead_is_laid_the_hulk_on_open_water() {
    let (layout, ports) = crate::measure_tests::world();
    let overlook: Vec<_> = ports.into_iter().filter(|port| port.id == "overlook").collect();
    assert_eq!(overlook.len(), 1, "Overlook is continent-1's port");
    let mut sea = Sea::new(&layout, crate::deck::test_deck(), 7, &overlook);
    sea.keep_characters();
    let roadstead = sea.harbour.harbours.starting().expect("Overlook's roadstead");
    let player = sea.join();
    sea.course(player, &[roadstead], 10).expect("held for the keeper");
    assert!(sea.restore_character(player, &captain().to_json()));
    sea.tick();
    for act in [SailAct::Sail, SailAct::Steer, SailAct::Trim, SailAct::Map] {
        sea.tell_sea(player, &Event::Sail(act));
    }
    ticks(&mut sea, AFTER_TICKS + 1);
    let (_, fought) = sea.fights().next().expect("the hulk laid at the roadstead");
    assert_eq!(hulk_in(fought), Some(player));
    let hulk = fought.fight.vessel(CAPTAIN).expect("the hulk").ship;
    let point = crate::sea::whole(&[hulk.x, hulk.y]).expect("in the world");
    assert!(!crate::coast::on_land(&sea.coasts, point), "on the water");
    let off = libm::hypot(hulk.x - roadstead[0], hulk.y - roadstead[1]);
    assert!(off < HULK_OFF_M + 5.0, "beside them: {off} m");
}

#[test]
fn where_starboard_is_a_rolled_island_the_hulk_is_laid_to_port() {
    let text = r#"{ "continents": [{ "id": "continent-4", "climate": "desert", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[]);
    let player = sea.join();
    sea.course(player, &[ROADSTEAD], 10).expect("open sea");
    while sea.islands().standing.is_empty() {
        sea.hostiles.sailing.clear();
        sea.tick();
    }
    let island = &sea.islands().standing[0];
    let ashore = |[x, y]: [f64; 2]| crate::coast::on_land([&island.coast], crate::sea::whole(&[x, y]).unwrap());
    // 60 m off its coast to the west, heading north: starboard, 100 m off, lies on the island.
    let mut coast = island.at;
    while ashore(coast) {
        coast[0] -= 1.0;
    }
    let from = [coast[0] - 60.0, coast[1]];
    assert!(ashore([from[0] + HULK_OFF_M, from[1]]), "its starboard beam lies ashore");
    let spot = sea.hulk_spot(from, 0.0).expect("water to port");
    assert!((spot[0] - (from[0] - HULK_OFF_M)).abs() < 1e-9 && (spot[1] - from[1]).abs() < 1e-9, "{spot:?}");
}
