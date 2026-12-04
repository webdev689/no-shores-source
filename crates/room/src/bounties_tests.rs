use crate::gather::MaterialNode;
use crate::gather::act_tests::work;
use crate::{PlayerId, Room, asks::Asked};
use combat::Action;
use gear::objectives::{ELITE_RANK, GREY_TITHE, MINIBOSS_RANK};

/// A Friday's 09:00 UTC: day 20,778, whose board's place 0 is "Defeat 30 Grey Tithe foes.".
const FRIDAY_NINE: u64 = 29_919_420;

fn holding(room: &mut Room, places: &[u8]) -> PlayerId {
    let player = room.join().expect("a room with space");
    let day = room.day();
    let character = &mut room.players.get_mut(&player).expect("in").character;
    character.activity.today(day).bounties.extend(places.iter().map(|&place| (place, 0)));
    player
}

fn count(room: &Room, player: PlayerId, place: u8) -> Option<u32> {
    room.players[&player].character.activity.today.bounties.get(&place).copied()
}

/// Fells every foe at a post, and ticks: a dungeon's end post so felled opens its cache.
fn fell_post(room: &mut Room, post: usize) {
    for id in room.garrison[post].standing.clone() {
        let found = room.foes.get_mut(&id).expect("standing");
        (found.fighter.health, found.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
    }
    room.tick();
}

#[test]
fn a_foe_felled_counts_toward_the_bounty_of_each_player_who_shares_its_kill() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.set_minute(FRIDAY_NINE);
    let [first, second, idle] = [holding(&mut room, &[0]), holding(&mut room, &[0]), holding(&mut room, &[0])];
    let foe = crate::arts::arts_tests::stand_foe(&mut room, 2.0, 0.0, 1.0);
    let clock = room.clock;
    let standing = room.foes.get_mut(&foe).expect("standing");
    standing.brain.foe_type = ::foes::foe_type(::foes::roster::COLLECTOR).expect("the Grey Tithe's");
    for player in [first, second] {
        standing.struck_by.insert(player, (clock, gear::Slot::Melee));
    }
    room.pay_kill(foe);
    assert_eq!([first, second, idle].map(|player| count(&room, player, 0)), [Some(1), Some(1), Some(0)]);
}

#[test]
fn a_node_gathered_and_a_dungeon_cleared_count_on_the_island_the_room_stands_on() {
    // Thursday 09:00: day 20,777, whose board holds Gather 6 at place 0, Clear a dungeon at 4 and Clear 3 at 5.
    let thursday = FRIDAY_NINE - 1_440;
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.set_minute(thursday);
    room.furnish(None, vec![MaterialNode::of_resource([1.0, 0.0, 0.0], 0)]);
    let gatherer = holding(&mut room, &[0]);
    room.answer(gatherer, Asked::Gather { node: 0 });
    assert_eq!(count(&room, gatherer, 0), Some(0), "not until it is gathered");
    assert_eq!(work(&mut room, gatherer, 0, false), 0);
    assert_eq!(count(&room, gatherer, 0), Some(1), "whatever it gave");
    // Worked again until it gives Brineglass, which the triumphs count as it comes.
    let brineglass = |room: &Room| room.players[&gatherer].character.materials.resource(0);
    for _ in 0..60 {
        if brineglass(&room) > 0 {
            break;
        }
        room.players.get_mut(&gatherer).expect("in").spent.clear();
        assert_eq!(work(&mut room, gatherer, 0, false), 0);
    }
    assert!(brineglass(&room) > 0, "a quarry of Saltmere's gives its Brineglass");
    let triumph = gear::triumphs::progress_of(&room.players[&gatherer].character, "brineglass");
    assert!(triumph >= 1, "toward Saltwarden");
    let brineglass = &gear::catalogue::catalogue().resources[0].id;
    let key = format!("material:resource:{brineglass}");
    assert!(room.players[&gatherer].character.collected.contains(&key), "in the Compendium as it is gathered");
    let mut dungeon = Room::dungeon("saltgrass-downs", 0, Some((1, 4))).expect("a patrol's dungeon");
    assert_eq!(dungeon.island, Some("continent-1"));
    dungeon.set_minute(thursday);
    let (delver, unkept) = (holding(&mut dungeon, &[4, 5]), holding(&mut dungeon, &[4]));
    assert!(dungeon.own(delver, "an account"));
    let post = dungeon.cache.expect("a cache").post;
    fell_post(&mut dungeon, post);
    assert_eq!([4, 5].map(|place| count(&dungeon, delver, place)), [Some(1), Some(1)]);
    assert_eq!(count(&dungeon, unkept, 4), Some(0), "a clear counts as it pays, for those the room keeps");
    let downs = |player| gear::triumphs::progress_of(&dungeon.players[&player].character, "under-the-downs");
    assert_eq!(downs(delver), 0, "a Saltgrass Downs dungeon counts no more: Underbough's forest's do");
    room.set_island("glade");
    assert_eq!(room.island, None, "no island's continent");
}

#[test]
fn a_full_stock_is_gathered_while_a_bounty_or_a_patrol_task_still_asks_for_it() {
    // Thursday 09:00: place 0 is Gather 6.
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.set_minute(FRIDAY_NINE - 1_440);
    let [asked, tasked, idle] = [holding(&mut room, &[0]), holding(&mut room, &[]), holding(&mut room, &[])];
    room.players.get_mut(&tasked).expect("in").patrol.task = Some((2, 0));
    let most = gear::character::STOCK_MOST;
    for player in [asked, tasked, idle] {
        room.players.get_mut(&player).expect("in").character.materials.add(gear::character::Stuff::Resource(0), most);
    }
    let brineglass = gear::errand::Material::Island(0);
    assert!(room.left_out(asked).is_empty(), "the bounty asks");
    assert!(room.left_out(tasked).is_empty(), "the patrol task asks");
    assert_eq!(room.left_out(idle), [brineglass], "nothing asks");
    room.players.get_mut(&asked).expect("in").character.activity.today.bounties.insert(0, 6);
    assert_eq!(room.left_out(asked), [brineglass], "the bounty done");
}

#[test]
fn a_shared_dungeon_counts_its_clear_once_a_day_for_each_account_however_often_its_cache_opens() {
    // Day 20,778's place 5 is "Clear 3 dungeons.", and day 20,779's is a clear too.
    let mut dungeon = Room::dungeon("saltgrass-downs", 0, Some((1, 4))).expect("a patrol's dungeon");
    dungeon.set_minute(FRIDAY_NINE);
    let delver = holding(&mut dungeon, &[5]);
    assert!(dungeon.own(delver, "ada"));
    let post = dungeon.cache.expect("a cache").post;
    fell_post(&mut dungeon, post);
    dungeon.stand_post(post);
    dungeon.tick();
    assert!(!dungeon.cache.expect("a cache").open, "shut as its end post stands again");
    fell_post(&mut dungeon, post);
    assert_eq!(count(&dungeon, delver, 5), Some(1), "its cache opened twice, one clear counted");
    dungeon.stand_post(post);
    dungeon.tick();
    dungeon.set_minute(FRIDAY_NINE + 1_440);
    let day = dungeon.day();
    dungeon.players.get_mut(&delver).expect("in").character.activity.today(day).bounties.insert(5, 0);
    fell_post(&mut dungeon, post);
    assert_eq!(count(&dungeon, delver, 5), Some(1), "the next day in the same room counts again");
}

#[test]
fn each_run_of_a_dungeon_counts_its_clear_again() {
    let of = crate::RunOf::Patrol { patrol: "saltgrass-downs".into(), number: 0 };
    let mut carried: Option<gear::Character> = None;
    for counted in [1, 2] {
        let mut run = Room::dungeon_run(&of, gear::Difficulty::Elite, FRIDAY_NINE).expect("an Elite run");
        let player = holding(&mut run, &[5]);
        assert!(run.own(player, "ada"));
        if let Some(character) = carried.take() {
            run.players.get_mut(&player).expect("in").character = character;
        }
        let post = run.cache.expect("a cache").post;
        fell_post(&mut run, post);
        assert_eq!(count(&run, player, 5), Some(counted));
        carried = Some(run.players[&player].character.clone());
    }
}

#[test]
fn a_run_counts_on_its_own_island_and_a_sea_islands_on_its_continent() {
    use crate::RunOf;
    let elite = RunOf::Elite { place: "pearl-tomb".into() };
    let sea = RunOf::Sea { seed: 7, style: "crypt".into(), continent: "continent-4".into() };
    let patrol = RunOf::Patrol { patrol: "highwater-fells".into(), number: 1 };
    let islands = [elite, sea, patrol]
        .map(|of| Room::dungeon_run(&of, gear::Difficulty::Normal, FRIDAY_NINE).expect("a run's room").island);
    assert_eq!(islands, [Some("continent-1"), Some("continent-4"), Some("continent-2")]);
}

#[test]
fn the_board_numbers_factions_and_ranks_as_the_foes_and_the_ships_do() {
    assert_eq!(GREY_TITHE, ::foes::factions::GREY_TITHE);
    assert_eq!([ELITE_RANK, MINIBOSS_RANK], [::foes::Rank::Elite as u8, ::foes::Rank::Miniboss as u8]);
    assert_eq!([ELITE_RANK, MINIBOSS_RANK], [naval::ranks::Rank::Elite as u8, naval::ranks::Rank::Miniboss as u8]);
}

#[test]
fn a_foe_felled_on_a_ships_deck_counts_toward_no_land_bounty_and_earns_no_boon() {
    let felled = |deck: bool| {
        let mut room = Room::new(Vec::new(), (0.0, 0.0));
        if deck {
            room.floor = crate::Floor::Deck(Box::new(crate::deck::test_deck().heights.clone()));
        }
        room.set_minute(FRIDAY_NINE);
        let player = holding(&mut room, &[0]);
        room.players.get_mut(&player).expect("in").character.activity.this_week(2_968).boon = true;
        let foe = crate::arts::arts_tests::stand_foe(&mut room, 2.0, 0.0, 1.0);
        let clock = room.clock;
        let standing = room.foes.get_mut(&foe).expect("standing");
        standing.brain.foe_type = ::foes::foe_type(::foes::roster::COLLECTOR).expect("the Grey Tithe's");
        standing.struck_by.insert(player, (clock, gear::Slot::Melee));
        room.pay_kill(foe);
        (count(&room, player, 0), room.players[&player].character.xp)
    };
    let ((land_count, land_xp), (deck_count, deck_xp)) = (felled(false), felled(true));
    assert_eq!((land_count, deck_count), (Some(1), Some(0)));
    assert_eq!(land_xp, deck_xp + deck_xp / 4, "the boon's quarter more on land alone");
}

#[test]
fn a_foe_felled_counts_toward_a_factions_bounty_only_for_the_player_wearing_its_cape() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.set_minute(FRIDAY_NINE);
    let day = room.day();
    let foe = crate::arts::arts_tests::stand_foe(&mut room, 2.0, 0.0, 1.0);
    let standing = room.foes.get_mut(&foe).expect("standing");
    standing.brain.foe_type = ::foes::foe_type(::foes::roster::COLLECTOR).expect("the Grey Tithe's");
    let felled = gear::objectives::Feat::Felled { faction: GREY_TITHE, rank: standing.brain.rank as u8, island: None };
    // The first faction whose bounty today counts this kill, and that bounty's place.
    let (faction, place) = (1..=3)
        .find_map(|faction| {
            let board = gear::bounties::faction_board(day, faction)?;
            let places = gear::bounties::faction_places(faction);
            places.zip(board).find(|(_, bounty)| bounty.objective.counts(&felled)).map(|(place, _)| (faction, place))
        })
        .expect("a faction's bounty counts a Grey Tithe foe today");
    let dice = gear::dice::Dice { seed: 1, tick: 1, player: 1 };
    let pledged = |room: &mut Room, caped: bool| {
        let player = room.join().expect("a room with space");
        let character = &mut room.players.get_mut(&player).expect("in").character;
        let here = gear::Here { social: true, day, ..gear::Here::default() };
        character.materials.aurem = 1_000;
        character.ask(gear::Ask::Pledge { faction }, here, &dice).expect("pledged");
        if caped {
            character.ask(gear::Ask::BuyFactionWare { faction, ware: 0 }, here, &dice).expect("the cape");
            let cape = character
                .items
                .iter()
                .find(|(_, (item, at))| item.kind.slot() == gear::Slot::Cloak && *at != gear::character::At::Vault);
            let item = *cape.expect("the cape carried").0;
            character.ask(gear::Ask::Wear { item, slot: gear::Slot::Cloak }, here, &dice).expect("the cape worn");
        }
        character.activity.today(day).faction_bounties.insert(place, 0);
        player
    };
    let [caped, bare] = [pledged(&mut room, true), pledged(&mut room, false)];
    let clock = room.clock;
    for player in [caped, bare] {
        room.foes.get_mut(&foe).expect("standing").struck_by.insert(player, (clock, gear::Slot::Melee));
    }
    room.pay_kill(foe);
    let held = |player: PlayerId| room.players[&player].character.activity.today.faction_bounties.get(&place).copied();
    assert_eq!([held(caped), held(bare)], [Some(1), Some(0)], "the cape worn, and none without it");
}

/// Reseeds the room's loot so its next roll for `player`, the emblem's `nth` drop roll, falls in `range`.
pub(crate) fn rolling_next(room: &mut Room, player: PlayerId, nth: u32, range: std::ops::Range<f64>) {
    let tick = room.clock ^ ((room.rolls + 1) << 32);
    let roll = |seed| gear::dice::Dice { seed, tick, player }.roll(gear::dice::Purpose::EmblemDrop, nth);
    let seed = (0..100_000).find(|&seed| range.contains(&roll(seed))).expect("a seed rolls in range");
    room.reseed(seed, room.world_seed);
}

/// A Boss standing in the room, struck by `player` this tick, felled and paid.
fn boss_felled(room: &mut Room, player: PlayerId) {
    let foe = crate::arts::arts_tests::stand_foe(room, 2.0, 0.0, 1.0);
    let clock = room.clock;
    let standing = room.foes.get_mut(&foe).expect("standing");
    standing.brain.rank = ::foes::Rank::Boss;
    standing.struck_by.insert(player, (clock, gear::Slot::Melee));
    room.pay_kill(foe);
}

#[test]
fn a_boss_felled_on_an_island_rolls_its_emblem_and_counts_on_it_and_one_in_a_sea_dungeon_on_its_continent_does_not() {
    let mut island = Room::new(Vec::new(), (0.0, 0.0));
    island.set_island("continent-1");
    let player = island.join().expect("in");
    rolling_next(&mut island, player, 0, 0.0..gear::emblems::ISLAND_CHANCE.1);
    boss_felled(&mut island, player);
    let character = &island.players[&player].character;
    assert!(character.keeps_emblem("isle_saltmere"), "Saltmere's, under a Boss's 1 in 50");
    assert_eq!(gear::triumphs::progress_of(character, "tithe-unpaid"), 1, "felled on Saltmere");
    let sea = crate::RunOf::Sea { seed: 7, style: "crypt".into(), continent: "continent-1".into() };
    let mut cove = Room::dungeon_run(&sea, gear::Difficulty::Normal, FRIDAY_NINE).expect("a sea dungeon");
    assert_eq!(cove.island, Some("continent-1"), "its bounties count on its continent");
    let player = cove.join().expect("in");
    rolling_next(&mut cove, player, 0, 0.0..gear::emblems::ISLAND_CHANCE.1);
    boss_felled(&mut cove, player);
    let character = &cove.players[&player].character;
    assert!(!character.keeps_emblem("isle_saltmere"), "a sea's cove is none of the nine named islands");
    assert_eq!(gear::triumphs::progress_of(character, "tithe-unpaid"), 0, "nor felled on Saltmere");
}
