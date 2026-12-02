//! Public events at sea: the schedule by water and minute, the convoy and the merchantman each won and failed, taking
//! part by sailing near or fighting, and the land's chest rules paying into the flotsam.

use super::ships::{LEG_M, PORT_REACH_M};
use super::*;
use crate::flotsam::chests::EVENT_CHEST;
use crate::public::PRESENT_TICKS;
use crate::public::Who;
use crate::sea::musters::Stand;
use crate::sea::{Sea, Ship};
use world::traffic::Port;

/// A minute a convoy starts in the Sunscorch Coves, and one a merchantman does.
const CONVOY_MINUTE: u64 = 60 * 480_000;
const MERCHANT_MINUTE: u64 = CONVOY_MINUTE + PERIOD_MINUTES;

/// The Sunscorch Coves' island, a square 100 km a side with Sunspire's port on it, at `minute`.
fn sea_at(minute: u64) -> Sea {
    let text = r#"{ "continents": [{ "id": "continent-4", "outline": [[300000, 300000], [400000, 300000], [400000, 400000], [300000, 400000]] }], "isles": [] }"#;
    let port = Port {
        id: "sunspire".into(),
        name: "Sunspire".into(),
        continent: "continent-4".into(),
        centre: [350_000.0, 300_500.0],
    };
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &[port]);
    sea.minute = minute;
    sea
}

fn sailor() -> gear::Character {
    let mut character = gear::Character::starting();
    assert!(character.give_first_ship());
    character
}

/// A player whose ship lies at rest at `at`.
fn player_at(sea: &mut Sea, at: [f64; 2]) -> PlayerId {
    let player = sea.join();
    sea.harbour.characters.insert(player, sailor());
    sea.course_anywhere(player, &[at], 10).unwrap();
    player
}

fn running(sea: &Sea) -> &Running {
    sea.events.running.as_ref().expect("an event running")
}

fn ship_of(sea: &mut Sea, player: PlayerId) -> &mut Ship {
    &mut sea.berths.get_mut(&player).unwrap().sailing.as_mut().unwrap().ship
}

/// Sinks the event's ship numbered `id` in whatever fight holds it.
fn sink(sea: &mut Sea, id: u32) {
    let index = sea.fight_of(id).expect("in a fight");
    let fought = &mut sea.fights.list[index];
    let number = *fought.hostiles.iter().find(|(_, hostile)| hostile.id == id).unwrap().0;
    let vessel = fought.fight.ships.get_mut(&number).unwrap();
    vessel.damage.hull = 0.0;
    vessel.damage.scuttle();
}

#[test]
fn each_water_runs_one_every_half_hour_by_turns_the_two_kinds_in_turn_and_never_two_at_once() {
    assert_eq!(schedule("continent-4", CONVOY_MINUTE), Some((SeaKind::Convoy, CONVOY_MINUTE)));
    assert_eq!(schedule("continent-4", CONVOY_MINUTE + 29), Some((SeaKind::Convoy, CONVOY_MINUTE)));
    assert_eq!(schedule("continent-4", MERCHANT_MINUTE), Some((SeaKind::Merchantman, MERCHANT_MINUTE)));
    assert_eq!(schedule("continent-9", CONVOY_MINUTE + 15), Some((SeaKind::Merchantman, CONVOY_MINUTE + 15)));
    assert_eq!(schedule("continent-1", CONVOY_MINUTE), None, "home waters hold none");
    assert_eq!(next_after(CONVOY_MINUTE), Some(("continent-9", SeaKind::Merchantman, CONVOY_MINUTE + 15)));
    // Over a day, the sea runs one at a time: each countdown ends before the next begins.
    let mut starts: Vec<u64> = (0..1_440)
        .flat_map(|minute| WATERS.iter().filter_map(move |water| schedule(water, CONVOY_MINUTE + minute)))
        .map(|(_, start)| start)
        .collect();
    starts.sort_unstable();
    starts.dedup();
    assert!(starts.windows(2).all(|pair| pair[1] - pair[0] >= COUNTDOWN_MINUTES), "{starts:?}");
}

#[test]
fn the_convoy_sails_its_leg_and_failing_to_stop_it_it_makes_port() {
    let mut sea = sea_at(CONVOY_MINUTE);
    sea.tick();
    let event = running(&sea);
    assert_eq!((event.kind, event.phase, event.ships.len()), (SeaKind::Convoy, Phase::Running, 4));
    let port = *event.way.last().unwrap();
    let start = event.middle;
    assert!((libm::hypot(port[0] - start[0], port[1] - start[1]) - LEG_M).abs() < 1.0, "the last leg to its port");
    assert_eq!(event.ships[0].hostile.commission.rank, naval::ranks::Rank::Miniboss, "the laden Brig");
    let hulls: Vec<_> = event.ships.iter().map(|ship| ship.hostile.commission.hull()).collect();
    assert_eq!(hulls[0], sailing::HullKind::Brig);
    for _ in 0..60 {
        sea.tick();
    }
    let sailed = running(&sea).middle;
    assert!(
        (libm::hypot(sailed[0] - start[0], sailed[1] - start[1]) - ships::CONVOY_WAY_M_S).abs() < 0.01,
        "a second at its way"
    );
    assert_eq!(sea.event_ships().0.len(), 4, "drawn at sea");
    // Brought within its port's reach, it makes port: failed, and no one is paid.
    let laden = &mut sea.events.running.as_mut().unwrap().ships[0].hostile;
    [laden.x, laden.y] = [port[0], port[1] + PORT_REACH_M - 10.0];
    sea.tick();
    assert_eq!(running(&sea).phase, Phase::Failed);
    assert_eq!(sea.event_seen().map(|seen| seen.phase), Some(Phase::Failed as u8));
}

#[test]
fn the_convoy_sunk_wins_and_each_who_took_part_finds_its_chest_paid_by_the_lands_chest_rules() {
    let mut sea = sea_at(CONVOY_MINUTE);
    sea.tick();
    let laden = running(&sea).ships[0].hostile;
    let fighter = player_at(&mut sea, [laden.x - 500.0, laden.y]);
    let watcher = player_at(&mut sea, [laden.x - 1_800.0, laden.y]);
    let far = player_at(&mut sea, [laden.x - 3_000.0, laden.y]);
    sea.tick();
    assert!(sea.fights.fighting(fighter), "within reach of the laden ship");
    assert!(running(&sea).ships.iter().all(|ship| ship.stand == Stand::Fighting), "the escorts come to its aid");
    let mut counted = Vec::new();
    for _ in 0..PRESENT_TICKS + 2 {
        sea.tick();
        counted.extend(sea.take_told().into_iter().filter(|(_, numbers)| numbers[0] == COUNTED).map(|(to, _)| to));
    }
    counted.sort_unstable();
    assert_eq!(counted, [fighter, watcher], "fighting, or within 2 km for 30 s; 3 km off is not");
    sink(&mut sea, laden.id);
    for _ in 0..30 * 60 {
        sea.tick();
        if running(&sea).phase != Phase::Running {
            break;
        }
    }
    assert_eq!(running(&sea).phase, Phase::Won);
    assert_eq!(running(&sea).heroic, Heroic::Met, "within its first five minutes");
    let chests: Vec<_> = sea.harbour.flotsam.pieces.iter().filter(|piece| piece.chest.is_some()).copied().collect();
    let owners: Vec<PlayerId> = chests.iter().map(|piece| piece.player).collect();
    assert!(owners.contains(&fighter) && owners.contains(&watcher) && !owners.contains(&far));
    let chest = *chests.iter().find(|piece| piece.player == watcher).unwrap();
    assert_eq!(chest.chest, Some(SeaChest::Event { tier: 3, water: "continent-4" }), "heroic: tier three");
    let aurem = sea.harbour.characters[&watcher].materials.aurem;
    [ship_of(&mut sea, watcher).x, ship_of(&mut sea, watcher).y] = chest.at;
    let mut told = Vec::new();
    for _ in 0..10 {
        sea.tick();
        told.extend(sea.take_told().into_iter().filter(|(to, numbers)| *to == watcher && numbers[0] == EVENT_CHEST));
    }
    let numbers = &told.first().expect("the chest opened and told").1;
    assert_eq!(numbers[3], 3.0, "its tier");
    assert!(numbers[4] > 0.0 && numbers[5] > 0.0, "XP and Aurem as a land chest pays: {numbers:?}");
    assert_eq!(sea.harbour.characters[&watcher].materials.aurem, aurem + numbers[5] as u32);
}

#[test]
fn the_merchantman_lies_under_tithe_guns_until_a_player_takes_up_its_fight() {
    let mut sea = sea_at(MERCHANT_MINUTE);
    sea.tick();
    let event = running(&sea);
    assert_eq!((event.kind, event.ships.len()), (SeaKind::Merchantman, 2));
    assert!(event.clash.is_some(), "beset with no player near");
    assert_eq!(sea.friendlies().len(), 1, "the merchantman drawn at sea");
    assert_eq!(sea.event_ships().0.len(), 2);
    let at = running(&sea).middle;
    let player = player_at(&mut sea, [at[0] - 600.0, at[1]]);
    sea.tick();
    assert!(sea.fights.fighting(player), "within sight: theirs");
    assert!(running(&sea).clash.is_none());
    let index = sea.fights.list.iter().position(|fought| fought.crews.contains_key(&player)).unwrap();
    assert_eq!(sea.fights.list[index].friends.len(), 1, "the merchantman beside them");
    for ship in running(&sea).ships.clone() {
        sink(&mut sea, ship.hostile.id);
    }
    for _ in 0..30 * 60 {
        sea.tick();
        if running(&sea).phase != Phase::Running {
            break;
        }
    }
    assert_eq!(running(&sea).phase, Phase::Won, "saved");
    assert!(sea.harbour.flotsam.pieces.iter().any(|piece| piece.player == player && piece.chest.is_some()));
}

#[test]
fn the_merchantman_going_down_fails_it() {
    let mut sea = sea_at(MERCHANT_MINUTE);
    sea.tick();
    let event = sea.events.running.as_mut().unwrap();
    let clash = event.clash.as_mut().unwrap();
    let number = clash.friends()[0].0;
    let vessel = clash.fight.ships.get_mut(&number).unwrap();
    vessel.damage.hull = 0.0;
    vessel.damage.scuttle();
    sea.tick();
    assert_eq!(running(&sea).phase, Phase::Failed);
    assert!(sea.harbour.flotsam.pieces.iter().all(|piece| piece.chest.is_none()), "nothing paid");
}

#[test]
fn an_event_not_won_in_its_countdown_fails_and_its_result_shows_then_is_gone() {
    let mut sea = sea_at(CONVOY_MINUTE);
    sea.tick();
    sea.events.running.as_mut().unwrap().ticks_left = 2;
    sea.tick();
    sea.tick();
    assert_eq!(running(&sea).phase, Phase::Failed);
    for _ in 0..RESULT_TICKS {
        sea.tick();
    }
    assert!(sea.events.running.is_none(), "its result shown and gone; the next is due later");
    let seen = sea.event_seen().expect("the next told");
    assert_eq!((seen.kind, seen.next_kind), (0, SeaKind::Merchantman as u8));
}

/// Overlook's island and the Sunscorch Coves' with their port cities, every sea but Overlook's locked, at `minute`.
fn locked_sea(minute: u64) -> Sea {
    let text = r#"{ "continents": [{ "id": "continent-1", "outline": [[100000, 300000], [150000, 300000], [150000, 350000], [100000, 350000]] }, { "id": "continent-4", "outline": [[400000, 300000], [500000, 300000], [500000, 400000], [400000, 400000]] }], "isles": [] }"#;
    let port = |id: &str, continent: &str, centre: [f64; 2]| Port {
        id: id.into(),
        name: id.into(),
        continent: continent.into(),
        centre,
    };
    let ports = [
        port("overlook", "continent-1", [149_500.0, 325_000.0]),
        port("sunspire", "continent-4", [400_500.0, 350_000.0]),
    ];
    let mut sea = Sea::new(&world::layout::parse(text).unwrap(), crate::deck::test_deck(), 7, &ports);
    sea.lock_unnamed(|id| id == "continent-1");
    sea.minute = minute;
    sea
}

#[test]
fn with_the_tithes_port_in_a_locked_sea_the_convoy_makes_port_as_it_passes_out_of_the_sea_players_sail() {
    let mut sea = locked_sea(CONVOY_MINUTE);
    sea.tick();
    let event = running(&sea);
    assert_eq!(event.kind, SeaKind::Convoy);
    let path: Vec<[f64; 2]> = std::iter::once(event.middle).chain(event.way.iter().copied()).collect();
    assert!(path.iter().all(|at| !sea.chart.locked(*at)), "its whole leg sailable: {path:?}");
    let port = *event.way.last().unwrap();
    assert_eq!(sea.chart.water_id(port), Some("continent-1"), "the edge of the sea players sail");
    assert!(!sea.chart.home(event.middle), "out of home waters, where the Tithe sails");
}

/// A day of each water's slots, for the page's tests to check its own reading of the schedule against
/// (client/src/game/seaEventsLaw.test.ts).
#[test]
fn a_day_of_the_seas_schedule_is_written_for_the_page_to_agree_with() {
    let first = CONVOY_MINUTE;
    let waters: serde_json::Map<String, serde_json::Value> = WATERS
        .into_iter()
        .map(|water| {
            let slots = (first..first + 1_440).map(|minute| {
                let (kind, start) = schedule(water, minute).expect("a Tithe water");
                serde_json::json!([kind as u8, start])
            });
            (water.to_owned(), slots.collect())
        })
        .collect();
    let written = serde_json::json!({ "first": first, "waters": waters });
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/sea_schedule.json"), written.to_string()).expect("written");
}

#[test]
fn the_merchantmans_tithe_ships_left_afloat_by_a_fight_its_player_left_are_met_again() {
    let mut sea = sea_at(MERCHANT_MINUTE);
    sea.tick();
    let at = running(&sea).middle;
    let first = player_at(&mut sea, [at[0] - 600.0, at[1]]);
    sea.tick();
    assert!(sea.fights.fighting(first));
    sea.leave(first);
    ticks_of(&mut sea, 2);
    assert!(running(&sea).ships.iter().all(|ship| ship.stand == Stand::AtSea), "back at sea");
    let ship = running(&sea).ships[0].hostile;
    let second = player_at(&mut sea, [ship.x - 500.0, ship.y]);
    sea.tick();
    assert!(sea.fights.fighting(second), "met again where they lie");
}

fn ticks_of(sea: &mut Sea, count: usize) {
    for _ in 0..count {
        sea.tick();
    }
}

#[test]
fn with_no_player_counted_in_the_merchantmans_attackers_take_no_harm_and_it_is_never_won() {
    let mut sea = sea_at(MERCHANT_MINUTE);
    sea.tick();
    ticks_of(&mut sea, 60 * 60);
    let event = running(&sea);
    assert!(event.ships.iter().all(|ship| ship.hull >= 1.0 && !ship.struck), "its own fire does them no harm");
    assert!(!event.counted());
    let mut beaten = sea.events.running.take().unwrap();
    beaten.ships.iter_mut().for_each(|ship| ship.struck = true);
    assert_eq!(sea.event_outcome(&beaten), None, "never won with no one counted in");
    beaten.parts.insert(Who::Player(1), crate::public::Part { present: 0, did: true });
    assert_eq!(sea.event_outcome(&beaten), Some(true));
}

#[test]
fn a_lapsed_event_chest_whose_player_has_left_the_sea_is_dropped() {
    let mut sea = sea_at(CONVOY_MINUTE);
    sea.tick();
    let first = running(&sea).ships[0].hostile;
    let down =
        crate::battle::Sank { hostile: first, at: first_at(&first), players: vec![99], wind: [0.0; 2], struck: false };
    let chest = SeaChest::Event { tier: 1, water: "continent-4" };
    sea.harbour.flotsam.lay_chest(99, &down, chest, sea.clock + 2);
    ticks_of(&mut sea, 3);
    assert!(sea.harbour.flotsam.pieces.iter().all(|piece| piece.player != 99), "nothing kept for one gone");
}

fn first_at(hostile: &crate::hostiles::Hostile) -> [f64; 2] {
    [hostile.x, hostile.y]
}

#[test]
fn sailing_near_the_merchantman_is_no_help_and_its_fight_left_running_goes_back_to_the_sea() {
    let mut sea = sea_at(MERCHANT_MINUTE);
    sea.tick();
    let mut event = sea.events.running.take().unwrap();
    event.parts.insert(Who::Player(1), crate::public::Part { present: PRESENT_TICKS, did: false });
    assert!(event.counted() && !event.fought());
    event.ships.iter_mut().for_each(|ship| ship.struck = true);
    assert_eq!(sea.event_outcome(&event), None, "present alone never wins it");
    let traffic = event.merchant.unwrap().0;
    sea.settle_event(&mut event, false);
    assert!(sea.friendlies.sailing.iter().any(|friend| friend.traffic == traffic), "the merchantman sails on");
}

#[test]
fn a_won_events_triumph_counts_as_its_chest_is_laid_not_when_it_is_opened() {
    let mut sea = sea_at(CONVOY_MINUTE);
    sea.tick();
    let laden = running(&sea).ships[0].hostile;
    let player = player_at(&mut sea, [laden.x - 500.0, laden.y]);
    sea.tick();
    sink(&mut sea, laden.id);
    while running(&sea).phase == Phase::Running {
        sea.harbour.changed.clear();
        sea.tick();
    }
    assert!(sea.harbour.flotsam.pieces.iter().any(|piece| piece.player == player && piece.chest.is_some()), "unopened");
    // No triumph counts a sea's water yet (content/gear/triumphs.json): the win is kept with the character as laid.
    assert!(sea.harbour.changed.contains(&player), "the win counted and kept as its chest is laid");
}
