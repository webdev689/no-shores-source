use super::tests::{floating_for, met, ticks, vessel_mut};
use super::*;
use crate::battle::BoardRefused;
use crate::players::{Input, SpawnAsk};
use crate::sea::decks::{HOLD_TICKS, foe_rank};
use naval::damage::Hurt;
use naval::fight::{CAPTAIN, PLAYER, Sailor};
use naval::ranks::{Commission, GREY_TITHE, Rank};

/// The captain of the player's fight struck where it lies, making no way.
fn strike(sea: &mut Sea, player: PlayerId) {
    let clock = sea.fights.of_mut(player).unwrap().0.fight.clock;
    let vessel = vessel_mut(sea, player, CAPTAIN);
    // Under the share any rank strikes at.
    let hull = vessel.damage.max_hull * 0.97;
    vessel.damage.apply(Hurt { hull, sail: 0.0, crew: 0.0, fire: false }, clock, 0.0);
    (vessel.ship.ahead, vessel.ship.abeam) = (0.0, 0.0);
    if let Sailor::Captain(command) = &mut vessel.sailor {
        command.struck_at = Some(clock);
    }
}

fn beaten(sea: &mut Sea, player: PlayerId) {
    let boarder = sea.decks.boarded[0].aboard[&player];
    sea.decks.boarded[0].room.players.get_mut(&boarder).unwrap().fighter.action = combat::Action::Dead { elapsed: 0 };
}

#[test]
fn each_captains_rank_is_the_same_rank_among_the_foes_so_its_deck_holds_the_crew_of_its_rank() {
    for rank in [Rank::Minor, Rank::Major, Rank::Elite, Rank::Miniboss, Rank::Boss] {
        assert_eq!(format!("{:?}", foe_rank(rank)), format!("{rank:?}"));
    }
    for rank in [Rank::Minor, Rank::Major, Rank::Elite, Rank::Miniboss] {
        let (mut sea, player) = met(20.0, rank);
        strike(&mut sea, player);
        sea.board(player).unwrap();
        let mut ranks: Vec<_> = sea.decks()[0].room.foes.values().map(|foe| foe.brain.rank).collect();
        let mut crew: Vec<_> =
            ::foes::crews::deck_crew(GREY_TITHE, foe_rank(rank)).into_iter().map(|(_, hand)| hand).collect();
        ranks.sort();
        crew.sort();
        assert_eq!(ranks, crew, "{rank:?}");
    }
}

#[test]
fn a_boarding_is_refused_when_its_deck_would_hold_no_crew_and_nothing_is_told() {
    // A friendly ship fighting beside the players has no deck crew of the Tithe's: it is never boarded.
    let (mut sea, player) = met(20.0, Rank::Boss);
    let friendly = naval::ranks::PLAYERS;
    sea.fights.of_mut(player).unwrap().0.hostiles.get_mut(&CAPTAIN).unwrap().commission.faction = friendly;
    strike(&mut sea, player);
    assert_eq!(sea.board(player), Err(BoardRefused::NoneAlongside));
    assert!(sea.decks().is_empty() && !sea.on_deck(player));
    assert!(sea.fights.of_mut(player).unwrap().0.pending.is_empty(), "no boarding told");
    // The Grey Tithe's Boss has its deck crew: it is boarded.
    let (mut sea, player) = met(20.0, Rank::Boss);
    strike(&mut sea, player);
    assert_eq!(sea.board(player), Ok(()));
}

#[test]
fn a_boarding_is_refused_from_too_far_too_fast_twice_and_out_of_a_fight_and_their_own_ship_takes_nothing_meanwhile() {
    let (mut sea, player) = met(60.0, Rank::Minor);
    strike(&mut sea, player);
    assert_eq!(sea.board(player), Err(BoardRefused::NoneAlongside), "60 m off");
    let (mut sea, player) = met(20.0, Rank::Minor);
    strike(&mut sea, player);
    vessel_mut(&mut sea, player, PLAYER).ship.ahead = 3.0;
    assert_eq!(sea.board(player), Err(BoardRefused::NoneAlongside), "3 m/s");
    vessel_mut(&mut sea, player, PLAYER).ship.ahead = 0.0;
    assert_eq!(sea.board(player), Ok(()));
    assert!(sea.board(player).is_err(), "twice");
    assert!(sea.orders(player, crate::battle::QUIET).is_err(), "orders on its deck");
    assert!(sea.repair(player).is_err());
    assert!(sea.leave_helm(player).is_err());
    let other = sea.join();
    assert!(sea.leave_deck(other).is_err());
    assert_eq!(sea.board(other), Err(BoardRefused::NotFighting), "not at sea");
}

#[test]
fn a_boarders_deck_inputs_stand_no_foe_replay_nothing_reach_no_other_player_and_raise_no_one_beaten() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    strike(&mut sea, player);
    sea.board(player).unwrap();
    let foes = sea.decks()[0].room.foes.len();
    let clock = sea.decks()[0].room.clock();
    let ask = Input {
        sequence: 1,
        seen: clock,
        spawn: Some(SpawnAsk::Foe { foe_type: 1, rank: 1, shield: 0 }),
        ..Default::default()
    };
    assert!(sea.deck_input(player, ask.clone()).is_ok());
    sea.tick();
    assert_eq!(sea.decks()[0].room.foes.len(), foes, "no foe stood by a boarder's ask");
    assert!(sea.deck_input(player, ask).is_err(), "the same input twice");
    let other = sea.join();
    assert!(sea.deck_input(other, Input::default()).is_err(), "on no deck");
    beaten(&mut sea, player);
    let clock = sea.decks()[0].room.clock();
    let _ = sea.deck_input(player, Input { sequence: 2, seen: clock, respawn: true, ..Default::default() });
    sea.tick();
    assert!(!sea.on_deck(player), "beaten, washed up: a respawn ask does not stand them up again");
}

#[test]
fn two_boarders_one_beaten_both_take_its_hold_when_its_crew_falls_and_both_step_off_after_it() {
    let (mut sea, one) = met(20.0, Rank::Minor);
    let two = sea.join();
    sea.course_anywhere(two, &[[50_010.0, 50_000.0]], 10).unwrap();
    sea.tick();
    assert!(sea.fights.fighting(two), "joined");
    strike(&mut sea, one);
    for player in [one, two] {
        let ship = sea.fights.of_mut(player).unwrap().1.ship;
        vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
    }
    sea.board(one).unwrap();
    sea.board(two).unwrap();
    assert_eq!(sea.decks().len(), 1);
    beaten(&mut sea, one);
    sea.tick();
    assert!(sea.on_deck(one) && sea.on_deck(two), "one down, one standing");
    for foe in sea.decks.boarded[0].room.foes.values_mut() {
        foe.fighter.action = combat::Action::Dead { elapsed: 0 };
    }
    sea.decks.boarded[0].room.take_deck();
    sea.tick();
    assert_eq!((floating_for(&sea, one).count(), floating_for(&sea, two).count()), (6, 6), "its hold for each");
    ticks(&mut sea, HOLD_TICKS as usize + 1);
    assert!(!sea.on_deck(one) && !sea.on_deck(two));
}

#[test]
fn a_ship_going_down_under_its_boarders_sends_them_home_with_what_floats_once_and_no_hold() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    strike(&mut sea, player);
    sea.board(player).unwrap();
    vessel_mut(&mut sea, player, CAPTAIN).damage.scuttle();
    vessel_mut(&mut sea, player, CAPTAIN).damage.sink_t = naval::damage::SINK_SECONDS - 0.5;
    ticks(&mut sea, 60 * 60);
    assert!(!sea.on_deck(player));
    assert_eq!(floating_for(&sea, player).count(), 3, "what floats once, no hold");
}

#[test]
fn a_hand_who_falls_on_a_deck_is_lost_from_its_sea_fights_count_which_the_fight_keeps_when_it_ends() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
    strike(&mut sea, player);
    let ship = sea.fights.of_mut(player).unwrap().1.ship;
    vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
    sea.board(player).unwrap();
    let room = &mut sea.decks.boarded[0].room;
    let hand = *room.ashore.hands.keys().next().expect("its hands boarded with it");
    room.foes.get_mut(&hand).unwrap().fighter.action = combat::Action::Dead { elapsed: 0 };
    let hands = room.ashore.hands.clone();
    for (id, foe) in &mut room.foes {
        if !hands.contains_key(id) {
            foe.fighter.action = combat::Action::Dead { elapsed: 0 };
        }
    }
    room.take_deck();
    let crew_before = sea.fights.hurts_of(player).expect("in its fight").0[2];
    sea.tick();
    ticks(&mut sea, HOLD_TICKS as usize + 1);
    assert!(!sea.on_deck(player), "stepped off");
    // The fight lets its player go with its own count of their men (`kept_of`), so the loss must be in it.
    let (kept, _) = sea.fights.hurts_of(player).expect("still in its fight");
    let man = 1.0 / naval::arms::LARGE_BOAT.crew;
    assert!(kept[2] <= crew_before - man + 1e-9, "the hand it lost on the deck: {crew_before} to {}", kept[2]);
}

#[test]
fn its_hands_board_by_the_men_its_fight_has_left_not_those_it_sailed_in_with() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
    strike(&mut sea, player);
    let ship = sea.fights.of_mut(player).unwrap().1.ship;
    let vessel = vessel_mut(&mut sea, player, ship);
    vessel.ship.ahead = 0.0;
    // Shot down to one man of its ten.
    vessel.damage.crew = vessel.damage.max_crew / naval::arms::LARGE_BOAT.crew;
    sea.board(player).unwrap();
    assert_eq!(sea.decks.boarded[0].room.ashore.hands.len(), 1, "never more than it has left");
}

#[test]
fn an_officer_who_joins_at_sea_while_its_player_fights_a_deck_never_shares_an_id_with_what_they_picked_up_there() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
    strike(&mut sea, player);
    let ship = sea.fights.of_mut(player).unwrap().1.ship;
    vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
    sea.board(player).unwrap();
    let boarder = sea.decks.boarded[0].aboard[&player];
    // On the deck they pick up a piece, under the deck copy's next id.
    let deck = &mut sea.decks.boarded[0].room.players.get_mut(&boarder).unwrap().character;
    let picked = deck.take_id();
    let piece = gear::Item::new(picked, gear::Kind::Sword, gear::Rarity::Magic, 1, gear::Slot::Melee);
    deck.items.insert(picked, (piece, gear::At::Carried));
    // At sea an officer joins from a won deck, under the sea copy's next id: the same one.
    let officer = gear::crew::Officer::new(0, gear::crew::Post::Bosun, gear::Rarity::Magic, 1);
    let joined = sea.harbour.characters.get_mut(&player).unwrap().sign_on(officer).expect("signed on");
    assert_eq!(joined, picked, "the two copies hand out the same id");
    let room = &mut sea.decks.boarded[0].room;
    let hands = room.ashore.hands.clone();
    for (id, foe) in &mut room.foes {
        if !hands.contains_key(id) {
            foe.fighter.action = combat::Action::Dead { elapsed: 0 };
        }
    }
    room.take_deck();
    sea.tick();
    ticks(&mut sea, HOLD_TICKS as usize + 1);
    assert!(!sea.on_deck(player), "stepped off");
    let kept = &sea.harbour.characters[&player];
    assert!(kept.items.contains_key(&picked), "the piece is kept");
    assert_eq!(kept.crew.officers.len(), 1, "and the officer");
    assert!(kept.crew.officers.keys().all(|id| !kept.items.contains_key(id)), "under ids of their own");
}

#[test]
fn a_boarded_deck_room_takes_the_seas_tier() {
    for difficulty in gear::Difficulty::ALL {
        let (mut sea, player) = met(20.0, Rank::Major);
        sea.set_difficulty(difficulty);
        strike(&mut sea, player);
        sea.board(player).unwrap();
        assert_eq!(sea.decks()[0].room.difficulty, difficulty);
    }
}

/// The test's quest's task whose goal is a ship beaten at sea, how as `how` says (any where none), by its places.
fn sea_task(how: Option<&str>) -> (usize, usize) {
    let defs = crate::quests::quests_tests::defs();
    let quest = defs.quests.len() - 1;
    let task = defs.quests[quest].tasks.iter().position(|task| {
        task.goals.iter().any(|goal| matches!(&goal.goal, gear::quests::Goal::Sea(sea) if sea.how.as_deref() == how))
    });
    (quest, task.expect("a sea task on the test's quest"))
}

/// A character on the test's quest at a sea task, kept by the sea for `player`, the sea reading the test's quest.
fn on_quest(sea: &mut Sea, player: PlayerId, how: Option<&str>) {
    let mut character = gear::Character::starting();
    character.allegiance.pledge = 1;
    let (quest, task) = sea_task(how);
    character.quests.set_task_in(crate::quests::quests_tests::defs(), quest, task);
    sea.quest_defs = Some(crate::quests::quests_tests::defs());
    sea.harbour.characters.insert(player, gear::Character::from_json(&character.to_json()).unwrap());
}

fn walked(sea: &Sea, player: PlayerId) -> Option<(usize, usize)> {
    sea.harbour.characters[&player].now_in(crate::quests::quests_tests::defs(), gear::quests::Lane::House)
}

#[test]
fn a_ship_that_went_down_tells_each_who_fought_it_its_side_and_whether_it_struck_or_was_sunk() {
    let mut sea = super::tests::sea();
    let players: Vec<PlayerId> = (0..3).map(|_| sea.join()).collect();
    // A Tithe ship beaten any way, one boarded, and a Tithe ship beaten any way again.
    for (player, how) in players.iter().zip([None, Some("board"), None]) {
        on_quest(&mut sea, *player, how);
    }
    let commission = Commission { faction: GREY_TITHE, rank: Rank::Minor };
    let tithe = crate::hostiles::Hostile::standing(1, 7, commission, [0.0, 0.0], 0.0, false);
    let sank = |hostile, struck| Sank { hostile, at: [0.0, 0.0], players: players.clone(), wind: [0.0; 2], struck };
    sea.after_fights(Vec::new(), &[sank(tithe, true)]);
    let walked: Vec<_> = players.iter().map(|player| walked(&sea, *player)).collect();
    let past = |how: Option<&str>, by: usize| {
        let (quest, task) = sea_task(how);
        Some((quest, task + by))
    };
    assert_eq!(walked, [past(None, 1), past(Some("board"), 0), past(None, 1)], "struck: not boarded");
    assert!(sea.harbour.changed.contains(&players[0]), "its gear goes out");
}

#[test]
fn a_tithe_ships_deck_taken_tells_its_boarder_it_was_boarded() {
    let mut sea = super::tests::sea();
    let player = sea.join();
    on_quest(&mut sea, player, Some("board"));
    sea.course_anywhere(player, &[[50_000.0, 50_000.0]], 10).unwrap();
    let commission = Commission { faction: GREY_TITHE, rank: Rank::Minor };
    let standing = crate::hostiles::Hostile::standing(1, 7, commission, [50_000.0, 49_980.0], 0.0, true);
    sea.hostiles.sailing.push(crate::hostiles::Hostile { level: 9, ..standing });
    sea.tick();
    strike(&mut sea, player);
    let ship = sea.fights.of_mut(player).unwrap().1.ship;
    vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
    sea.board(player).unwrap();
    let room = &mut sea.decks.boarded[0].room;
    let hands = room.ashore.hands.clone();
    for (id, foe) in &mut room.foes {
        if !hands.contains_key(id) {
            foe.fighter.action = combat::Action::Dead { elapsed: 0 };
        }
    }
    room.take_deck();
    sea.tick();
    ticks(&mut sea, HOLD_TICKS as usize + 1);
    assert!(!sea.on_deck(player), "stepped off");
    let (quest, task) = sea_task(Some("board"));
    assert_eq!(walked(&sea, player), Some((quest, task + 1)), "the Tithe ship boarded and taken");
}

#[test]
fn a_boarders_vestige_lying_on_the_deck_goes_to_their_mail_as_they_leave_the_sea_or_step_off() {
    for leaving_the_sea in [true, false] {
        let (mut sea, player) = met(20.0, Rank::Minor);
        sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
        strike(&mut sea, player);
        let ship = sea.fights.of_mut(player).unwrap().1.ship;
        vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
        sea.board(player).unwrap();
        let boarder = sea.decks.boarded[0].aboard[&player];
        let vestige = gear::Vestige::new(0, gear::Rarity::Rare, gear::Slot::Head, 9);
        sea.decks.boarded[0].room.lay_drop(boarder, crate::Dropped::Vestige(vestige), [900.0, 900.0, 0.0]);
        let mail = if leaving_the_sea {
            sea.mail_lying(player);
            let kept = sea.kept_character(player).expect("their character");
            gear::Character::from_json(&kept).expect("a character").mail
        } else {
            let room = &mut sea.decks.boarded[0].room;
            let hands = room.ashore.hands.clone();
            for (id, foe) in &mut room.foes {
                if !hands.contains_key(id) {
                    foe.fighter.action = combat::Action::Dead { elapsed: 0 };
                }
            }
            room.take_deck();
            sea.tick();
            ticks(&mut sea, HOLD_TICKS as usize + 1);
            assert!(!sea.on_deck(player), "stepped off");
            sea.harbour.characters[&player].mail.clone()
        };
        let posted: Vec<_> = mail.iter().filter_map(|letter| letter.vestige.as_ref().map(|kept| kept.rarity)).collect();
        assert_eq!(posted, [gear::Rarity::Rare], "leaving the sea: {leaving_the_sea}");
    }
}

#[test]
fn a_ship_sunk_toward_a_bounty_while_its_player_fights_a_deck_is_still_counted_when_they_step_off() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
    strike(&mut sea, player);
    let ship = sea.fights.of_mut(player).unwrap().1.ship;
    vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
    sea.board(player).unwrap();
    // Another of the fight's ships goes down meanwhile: the sea counts it on the character it keeps.
    let held = sea.harbour.characters.get_mut(&player).unwrap();
    held.activity.today.bounties.insert(4, 1);
    let room = &mut sea.decks.boarded[0].room;
    let hands = room.ashore.hands.clone();
    for (id, foe) in &mut room.foes {
        if !hands.contains_key(id) {
            foe.fighter.action = combat::Action::Dead { elapsed: 0 };
        }
    }
    room.take_deck();
    sea.tick();
    ticks(&mut sea, HOLD_TICKS as usize + 1);
    assert!(!sea.on_deck(player), "stepped off");
    assert_eq!(sea.harbour.characters[&player].activity.today.bounties.get(&4), Some(&1), "the count kept");
}

#[test]
fn a_boarders_gear_is_written_on_the_seas_day_and_turns_with_it() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
    // A Friday's 09:00 UTC, the sea's minute.
    let minute = 20_778 * 1_440 + 540;
    sea.minute = minute;
    strike(&mut sea, player);
    sea.board(player).unwrap();
    let day = |sea: &mut Sea| sea.deck_gear_change(player).map(|(room, _)| room.day());
    assert_eq!(day(&mut sea), Some(gear::clock::day_of(minute)), "the sea's day, not the epoch's");
    sea.minute = minute + 1_440;
    ticks(&mut sea, crate::players::GEAR_EVERY_TICKS as usize);
    assert_eq!(day(&mut sea), Some(gear::clock::day_of(minute) + 1), "sent again as the sea's day turns");
}

#[test]
fn a_boarded_decks_loot_rolls_on_the_hosts_own_seed_mixed_by_its_ship() {
    let seed_aboard = |reseeded: bool| {
        let (mut sea, player) = met(20.0, Rank::Minor);
        if reseeded {
            sea.reseed(0x1234_5678_9abc_def0, 0x0fed_cba9_8765_4321);
        }
        strike(&mut sea, player);
        sea.board(player).unwrap();
        (sea.decks.boarded[0].room.seed, sea.decks.boarded[0].hostile.id)
    };
    let (unseeded, _) = seed_aboard(false);
    let (seed, ship) = seed_aboard(true);
    assert_ne!(seed, unseeded, "never the room's constant, which anyone with the code knows");
    assert_eq!(seed, 0x1234_5678_9abc_def0 ^ u64::from(ship).wrapping_mul(0x9E37_79B9_7F4A_7C15));
}

#[test]
fn a_boarder_who_steps_off_is_sent_their_gear_from_the_sea_again() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
    strike(&mut sea, player);
    sea.board(player).unwrap();
    for foe in sea.decks.boarded[0].room.foes.values_mut() {
        foe.fighter.action = combat::Action::Dead { elapsed: 0 };
    }
    sea.decks.boarded[0].room.take_deck();
    sea.tick();
    // Whatever the sea held to send them before is sent: only stepping off is left to send.
    sea.harbour.changed.clear();
    sea.leave_deck(player).unwrap();
    assert!(sea.take_character_change(player).is_some(), "the sea's word again, with what the deck won");
}

#[test]
fn a_boarder_kept_while_still_aboard_keeps_what_the_sea_gave_them_meanwhile() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
    strike(&mut sea, player);
    let ship = sea.fights.of_mut(player).unwrap().1.ship;
    vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
    sea.board(player).unwrap();
    // While they fight its deck, an officer joins at sea and their ship earns.
    let held = sea.harbour.characters.get_mut(&player).unwrap();
    held.sign_on(gear::crew::Officer::new(0, gear::crew::Post::Bosun, gear::Rarity::Magic, 1)).expect("signed on");
    held.earn_ship_xp(500);
    // Their tab closes before they step off: the account keeps what the sea gave too.
    let kept = gear::Character::from_json(&sea.kept_character(player).expect("kept")).expect("read");
    assert_eq!(kept.crew.officers.len(), 1, "the officer who joined");
    assert_eq!(kept.ship_xp, 500, "the ship's experience");
}

#[test]
fn a_boarders_own_ship_takes_no_helm_brace_or_sail_while_they_stand_on_the_struck_deck() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    strike(&mut sea, player);
    let steer = naval::fight::Orders {
        helm: sailing::ship::Helm { steer: 0.5, climb: 0 },
        brace: true,
        ..crate::battle::QUIET
    };
    sea.orders(player, steer).unwrap();
    let own = vessel_mut(&mut sea, player, PLAYER);
    (own.ship.rung, own.ship.ahead) = (1, 1.5);
    sea.board(player).unwrap();
    // The boarder holds out on the deck while its ship is watched.
    let boarder = sea.decks.boarded[0].aboard[&player];
    let fighter = &mut sea.decks.boarded[0].room.players.get_mut(&boarder).unwrap().fighter;
    (fighter.health, fighter.health_max) = (1e9, 1e9);
    let was = vessel_mut(&mut sea, player, PLAYER).ship;
    // Six seconds on the deck: the helm and the sail it had would have it turning past 3 m/s by then.
    ticks(&mut sea, 360);
    assert!(sea.on_deck(player), "still on the deck");
    let own = vessel_mut(&mut sea, player, PLAYER);
    let moved = libm::hypot(own.ship.x - was.x, own.ship.y - was.y);
    assert!(moved < 6.0 && libm::hypot(own.ship.ahead, own.ship.abeam) < 1.0, "it drifts to a stop, {moved} m");
    assert!((own.ship.heading - was.heading).abs() < 0.05, "it holds its heading");
    assert!(!own.guns.braced, "its brace let go");
}

#[test]
fn a_boarder_who_leaves_the_sea_from_the_deck_keeps_the_hands_who_fell_there_lost() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.harbour.characters.entry(player).or_insert_with(gear::Character::starting);
    strike(&mut sea, player);
    sea.board(player).unwrap();
    let crew = |sea: &Sea| gear::Character::from_json(&sea.kept_character(player).unwrap()).unwrap().ship[2];
    let before = crew(&sea);
    let room = &mut sea.decks.boarded[0].room;
    let hand = *room.ashore.hands.keys().next().expect("its hands boarded with it");
    room.foes.get_mut(&hand).unwrap().fighter.action = combat::Action::Dead { elapsed: 0 };
    sea.tick();
    assert!(sea.on_deck(player), "still fighting on the deck");
    let man = gear::character::SHIP_WHOLE / naval::arms::LARGE_BOAT.crew as u16;
    assert!(crew(&sea) + man <= before + 1, "the hand who fell is lost: {before} to {}", crew(&sea));
}

#[test]
fn a_boarder_back_aboard_finds_their_sails_set_as_they_left_them() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    strike(&mut sea, player);
    vessel_mut(&mut sea, player, PLAYER).ship.rung = sailing::ship::FULL_SAIL;
    sea.board(player).unwrap();
    assert_eq!(vessel_mut(&mut sea, player, PLAYER).ship.rung, 0, "furled while they stand on its deck");
    for foe in sea.decks.boarded[0].room.foes.values_mut() {
        foe.fighter.action = combat::Action::Dead { elapsed: 0 };
    }
    sea.decks.boarded[0].room.take_deck();
    sea.tick();
    sea.leave_deck(player).unwrap();
    assert_eq!(
        vessel_mut(&mut sea, player, PLAYER).ship.rung,
        sailing::ship::FULL_SAIL,
        "set again as they come back aboard"
    );
}

#[test]
fn what_a_sinking_pays_a_player_fighting_on_a_deck_is_still_theirs_when_they_step_off() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    let mut character = gear::Character::starting();
    character.earn_ship_xp(u32::try_from(gear::power::xp_for_level(30)).expect("fits"));
    sea.harbour.characters.insert(player, character);
    strike(&mut sea, player);
    sea.board(player).unwrap();
    let before = sea.harbour.characters[&player].clone();
    // Another of the fight's ships goes down meanwhile, the player among those who fought her.
    let boarded = sea.decks.boarded[0].hostile;
    let hostile = crate::hostiles::Hostile { id: boarded.id + 100, ..boarded };
    let sank = crate::battle::Sank { hostile, at: [0.0, 0.0], players: vec![player], wind: [0.0, 0.0], struck: false };
    sea.after_fights(Vec::new(), &[sank]);
    let room = &mut sea.decks.boarded[0].room;
    let hands = room.ashore.hands.clone();
    for (id, foe) in &mut room.foes {
        if !hands.contains_key(id) {
            foe.fighter.action = combat::Action::Dead { elapsed: 0 };
        }
    }
    room.take_deck();
    sea.tick();
    ticks(&mut sea, HOLD_TICKS as usize + 1);
    assert!(!sea.on_deck(player), "stepped off");
    let after = &sea.harbour.characters[&player];
    assert!(after.xp > before.xp, "the sinking's XP kept: {} then {}", before.xp, after.xp);
    assert!(after.materials.aurem > before.materials.aurem, "and its Aurem");
    assert!(after.ship_xp > before.ship_xp, "and the ship's, from the sea's copy");
}

#[test]
fn a_ship_sunk_toward_a_guild_bounty_while_its_player_fights_a_deck_is_still_counted_when_they_step_off() {
    use crate::guild_book::GuildSeen;
    use gear::guild::{Boons, Standing};
    let sunk = gear::objectives::Feat::Sunk { water: None, rank: Rank::Minor.number() };
    let counts = |minute: u64| {
        let mut character = gear::Character::starting();
        character.guild_saw(gear::clock::week_of(minute), &sunk, false);
        character.guild.counts.iter().any(|count| *count > 0)
    };
    let minute = (0..60).map(|week| 29_397_780 + week * gear::clock::WEEK_MINUTES).find(|minute| counts(*minute));
    let (mut sea, player) = met(20.0, Rank::Minor);
    sea.minute = minute.expect("a week whose guild bounties count a ship sunk");
    sea.harbour.characters.insert(player, gear::Character::starting());
    let seen = GuildSeen { id: "salt".to_owned(), standing: Standing::default(), boons: Boons::default() };
    assert!(sea.guild_player(player, Some(seen)));
    strike(&mut sea, player);
    sea.board(player).unwrap();
    let boarded = sea.decks.boarded[0].hostile;
    let hostile = crate::hostiles::Hostile { id: boarded.id + 100, ..boarded };
    let sank = crate::battle::Sank { hostile, at: [0.0, 0.0], players: vec![player], wind: [0.0, 0.0], struck: false };
    sea.after_fights(Vec::new(), &[sank]);
    let counted = sea.harbour.characters[&player].guild.counts;
    assert!(counted.iter().any(|count| *count > 0), "counted on the sea's copy");
    let room = &mut sea.decks.boarded[0].room;
    let hands = room.ashore.hands.clone();
    for (id, foe) in &mut room.foes {
        if !hands.contains_key(id) {
            foe.fighter.action = combat::Action::Dead { elapsed: 0 };
        }
    }
    room.take_deck();
    sea.tick();
    ticks(&mut sea, HOLD_TICKS as usize + 1);
    assert!(!sea.on_deck(player), "stepped off");
    assert_eq!(sea.harbour.characters[&player].guild.counts, counted, "and kept off the deck");
}

#[test]
fn a_sinking_paid_by_a_ship_risen_since_boarding_pays_the_boarder_too() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    let mut character = gear::Character::starting();
    character.earn_ship_xp(u32::try_from(gear::power::xp_for_level(15)).expect("fits"));
    sea.harbour.characters.insert(player, character);
    strike(&mut sea, player);
    sea.board(player).unwrap();
    // An earlier sinking of the fight raised the ship a level while its captain fought on the deck.
    let risen = gear::power::xp_for_level(16) - gear::power::xp_for_level(15);
    sea.harbour.characters.get_mut(&player).unwrap().earn_ship_xp(u32::try_from(risen).expect("fits"));
    let before = sea.harbour.characters[&player].xp;
    let boarded = sea.decks.boarded[0].hostile;
    let hostile = crate::hostiles::Hostile { id: boarded.id + 100, level: 19, ..boarded };
    let sank = crate::battle::Sank { hostile, at: [0.0, 0.0], players: vec![player], wind: [0.0, 0.0], struck: false };
    sea.after_fights(Vec::new(), &[sank]);
    let room = &mut sea.decks.boarded[0].room;
    let hands = room.ashore.hands.clone();
    for (id, foe) in &mut room.foes {
        if !hands.contains_key(id) {
            foe.fighter.action = combat::Action::Dead { elapsed: 0 };
        }
    }
    room.take_deck();
    sea.tick();
    ticks(&mut sea, HOLD_TICKS as usize + 1);
    assert!(!sea.on_deck(player), "stepped off");
    assert!(sea.harbour.characters[&player].xp > before, "three levels below her now, so she pays");
}

#[test]
fn its_hold_waits_on_its_captain_and_its_colours_and_their_cut_is_in_each_view_of_its_fight() {
    let (mut sea, player) = met(20.0, Rank::Minor);
    strike(&mut sea, player);
    let ship = sea.fights.of_mut(player).unwrap().1.ship;
    vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
    sea.board(player).unwrap();
    for foe in sea.decks.boarded[0].room.foes.values_mut() {
        foe.fighter.action = combat::Action::Dead { elapsed: 0 };
    }
    sea.tick();
    assert_eq!(sea.decks()[0].room.captain_state(), crate::deck_goals::CAPTAIN_UP, "its captain up from below");
    sea.tick();
    assert_eq!(floating_for(&sea, player).count(), 0, "its hold shut while its captain stands");
    let cut = |sea: &Sea| sea.fight_views().into_iter().find(|seen| seen.player == player).map(|seen| seen.cut);
    assert_eq!(cut(&sea), Some(Vec::new()), "its colours fly");
    sea.decks.boarded[0].room.take_deck();
    sea.tick();
    assert_eq!(cut(&sea), Some(vec![CAPTAIN]), "its view names it as cut, for any page that joins later");
    assert_eq!(floating_for(&sea, player).count(), 6, "every goal met, its hold");
}

/// The boarding rig for other systems' tests: a Minor Tithe ship met, its captain struck, and a player holding
/// `character` aboard it; then its deck taken.
impl Sea {
    pub(crate) fn boarded_for_tests(character: gear::Character) -> (Sea, PlayerId) {
        let (mut sea, player) = met(20.0, Rank::Minor);
        sea.harbour.characters.insert(player, character);
        strike(&mut sea, player);
        let ship = sea.fights.of_mut(player).unwrap().1.ship;
        vessel_mut(&mut sea, player, ship).ship.ahead = 0.0;
        sea.board(player).expect("boarded");
        (sea, player)
    }

    /// The first deck's room and the player's fighter on it.
    pub(crate) fn deck_for_tests(&mut self, player: PlayerId) -> (&mut crate::Room, PlayerId) {
        let deck = &mut self.decks.boarded[0];
        let boarder = deck.aboard[&player];
        (&mut deck.room, boarder)
    }

    /// The first deck's crew all fallen and its colours cut: its goals met, the player steps off, as one may once it
    /// is won.
    pub(crate) fn take_deck_for_tests(&mut self, player: PlayerId) {
        let room = &mut self.decks.boarded[0].room;
        for foe in room.foes.values_mut() {
            foe.fighter.action = combat::Action::Dead { elapsed: 0 };
        }
        room.take_deck();
        ticks(self, 2);
        assert_eq!(self.leave_deck(player), Ok(()), "won, they step off");
    }

    /// The character the sea holds for a player.
    pub(crate) fn character_for_tests(&self, player: PlayerId) -> Option<&gear::Character> {
        self.harbour.characters.get(&player)
    }
}
