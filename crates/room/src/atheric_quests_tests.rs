//! Each Atheric quest driven from its start to its Atheric through the rooms that play it: the Waking's fill, a
//! keeper's word at their counter, a patrol node's kills by aimed arrows, a storm over a place, the sea's sinkings and
//! flotsam, islands scavenged, a boarding won, an Elite run's Boss at Elite, the raid's Marrow, a passage reliquary
//! and an Abyss Playlist's Tenets. Where a count runs long, the character starts just short of the step's number and
//! the last ones are driven through the room. The sea's, the raid's and the Breach's rigs are their own modules'.

use super::STORM_LEAST;
use crate::asks::{Asked, Counter, CounterKind};
use crate::battle::Sank;
use crate::flotsam::{Floating, Flotsam};
use crate::judging::How;
use crate::public::fixture::strike;
use crate::quests::quests_tests::{joined, node_room, stand_at};
use crate::{PlayerId, Room, RunOf};
use combat::fighter::FighterId;
use combat::{Blow, BlowKind, Ranged, Stroke, Verdict};
use gear::vendor::Vendor;
use gear::{Ask, At, Character, Item, Kind, Rarity, Slot};
use movement::Terrain;
use naval::ranks::{Commission, GREY_TITHE, Rank};
use std::collections::BTreeMap;

/// A Friday's 09:00 UTC.
const FRIDAY_NINE: u64 = 29_919_420;
const WORN: u32 = 990;

/// A character past the prologue of level 30: level 20 by XP, the rest by four Breach Legendary armour pieces at
/// their most Prestige.
fn high() -> Character {
    let mut character = Character::starting();
    character.story.prologue = true;
    character.earn_xp(10_000_000, None);
    let dice = gear::dice::Dice { seed: 9, tick: 3, player: 1 };
    for (id, slot) in (900..).zip([Slot::Head, Slot::Torso, Slot::Arms, Slot::Legs]) {
        let mut piece =
            gear::vestige::make(id, Rarity::Legendary, slot, 20, gear::Source::Breach, &dice).expect("a piece");
        piece.hard = true;
        (piece.xp, piece.bought) = (piece.xp_most(), u32::MAX);
        character.items.insert(id, (piece, At::Worn(slot)));
    }
    assert_eq!(character.level(), 30);
    character
}

/// The character wielding a weapon of `kind` in its slot.
fn wielding(mut character: Character, kind: Kind) -> Character {
    character.items.retain(|_, (_, at)| *at != At::Worn(kind.slot()));
    character.items.insert(WORN, (Item::new(WORN, kind, Rarity::Legendary, 20, kind.slot()), At::Worn(kind.slot())));
    character
}

/// A plain downward swing by `striker`.
fn swing(striker: FighterId, damage: f64) -> Blow {
    Blow {
        striker,
        kind: BlowKind::Swing(Stroke::Down),
        from: [0.0, 0.0],
        damage,
        poise: 0.0,
        guard: 0.0,
        parryable: true,
        blockable: true,
        knocks_down: false,
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    }
}

/// A character kept in a room for an account.
fn kept(room: &mut Room, character: &Character) -> PlayerId {
    let player = room.join().expect("a room with space");
    assert!(room.restore_character(player, &character.to_json()), "the gate lets them in");
    assert!(room.own(player, "account-a"));
    player
}

fn of(room: &Room, player: PlayerId) -> Character {
    room.player(player).expect("in").character.clone()
}

fn held(character: &Character, quest: &str) -> Option<(u8, u32)> {
    character.atheric_bounties.held.get(quest).copied()
}

fn owns(character: &Character, item: &str) -> bool {
    character.items.values().any(|(each, _)| each.named.as_deref() == Some(item))
}

/// Takes the quest a keeper (by the number ask 64 sends) offers at their counter in Overlook's social space, by the
/// Take of their screen (ask 105): answered done.
fn taken(character: &Character, kind: CounterKind, keeper: u8) -> Character {
    let mut room = node_room("harbour-social", &[]);
    room.counters = Some(vec![Counter { kind, at: [10.0, 0.0] }]);
    let player = joined(&mut room, character, [10.0, 1.0]);
    room.answer(player, Asked::Gear(Ask::TakeQuest { keeper }));
    assert_eq!(room.player(player).expect("in").answer, 0, "taken");
    of(&room, player)
}

/// Sets a held quest's count, as though the step's earlier ones were done.
fn counted(mut character: Character, quest: &str, count: u32) -> Character {
    character.atheric_bounties.held.get_mut(quest).expect("held").1 = count;
    character
}

/// A word with a keeper (by the number ask 64 sends) at their counter in Overlook's social space: answered done.
fn spoken(character: &Character, kind: CounterKind, keeper: u8) -> Character {
    let mut room = node_room("harbour-social", &[]);
    room.counters = Some(vec![Counter { kind, at: [10.0, 0.0] }]);
    let player = joined(&mut room, character, [10.0, 1.0]);
    room.answer(player, Asked::Gear(Ask::Speak { keeper }));
    assert_eq!(room.player(player).expect("in").answer, 0, "heard");
    of(&room, player)
}

/// The Waking won at the Sunken Gate by a company of the character and two more, the room's rolls on `seed`.
fn waking(character: &Character, seed: u64) -> Character {
    let (mut room, others) = crate::breach::gate_tests::gate_room(2);
    room.seed = seed;
    let player = kept(&mut room, character);
    let company = [player, others[0], others[1]];
    for each in company {
        assert!(room.breach_company(each, "run-a", gear::breach::Tier::Normal));
    }
    for (each, mooring) in company.into_iter().zip(crate::breach::gate::MOORINGS) {
        let at = room.breach_gate.as_ref().and_then(|gate| gate.socket(mooring)).expect("its mooring");
        crate::encounters::encounters_tests::put(&mut room, each, at);
    }
    room.tick();
    let gate = room.breach_gate.as_mut().expect("a gate");
    (gate.fill, gate.claims) = (crate::breach::gate::SPIRE_TICKS - 1, [None; 3]);
    room.tick();
    assert!(room.breach_gate.as_ref().is_some_and(|gate| gate.woken.is_some()), "woken");
    of(&room, player)
}

/// A foe killed by an arrow loosed from the player's bow, aimed or not, in a patrol node's room.
fn arrow_kill(room: &mut Room, player: PlayerId, aimed: bool) {
    stand_at(room, player, [0.0, 0.0]);
    let mut fighter = *room.fighter(player).expect("in");
    (fighter.aim, fighter.body.facing) = (0.0, 0.0);
    room.set_fighter(player, fighter);
    let foe = crate::arts::arts_tests::stand_foe(room, 0.0, -1.5, 1.0);
    let loosed = room.held(player, Slot::Ranged).expect("a player");
    let shot = combat::shots::loose(player, Ranged::Bow, [0.0, 0.0, 1.0], 0.0, 0.0, 1.2);
    room.shots.push((shot, Some(crate::power::Loosed { aimed, ..loosed })));
    for _ in 0..10 {
        room.fly_shots();
    }
    assert!(room.fighter(foe).is_none_or(|fighter| fighter.dead()), "the arrow killed it");
}

/// The first minute from a Friday at which a thunderstorm stands over the middle of the map in a climate's air.
fn storm_minute(climate: &str) -> u64 {
    let air = sky::air::Air::of_climate(climate, 0.0);
    (0..400_000_u64)
        .map(|nth| FRIDAY_NINE + nth * 7)
        .find(|minute| {
            let world_s = sky::clock::world_seconds(*minute as f64 * 60_000.0);
            sky::weather::storm_at(&air, 0.0, 0.0, world_s) > STORM_LEAST
        })
        .expect("a storm comes")
}

#[test]
fn gullwing_is_found_in_the_waking_brought_to_arlo_kestrel_earned_on_the_downs_and_strung_under_a_storm() {
    let character = wielding(high(), Kind::Bow);
    // Found one time in ten as the Spire fills (the chance and the week, gear's tests): the room's seeds from 34 roll
    // it.
    let found = (34..200).map(|seed| waking(&character, seed)).find(|after| held(after, "gullwing").is_some());
    let character = found.expect("the stave found in a Waking");
    assert_eq!(held(&character, "gullwing"), Some((0, 0)));
    let character = spoken(&character, CounterKind::Faction(1), 1);
    assert_eq!(held(&character, "gullwing"), Some((1, 0)), "brought to the Stormcallers' keeper");

    let mut downs = node_room("saltgrass-downs", &[("The High Downs", [0.0, 0.0], 30.0)]);
    let player = kept(&mut downs, &character);
    arrow_kill(&mut downs, player, false);
    assert_eq!(held(&of(&downs, player), "gullwing"), Some((1, 0)), "an arrow loosed unaimed counts nothing");
    arrow_kill(&mut downs, player, true);
    assert_eq!(held(&of(&downs, player), "gullwing"), Some((1, 1)), "an aimed arrow's kill counts");
    let mut downs = node_room("saltgrass-downs", &[("The High Downs", [0.0, 0.0], 30.0)]);
    let player = kept(&mut downs, &counted(character, "gullwing", 148));
    for _ in 0..2 {
        arrow_kill(&mut downs, player, true);
    }
    assert_eq!(held(&of(&downs, player), "gullwing"), Some((2, 0)), "150 aimed arrows' kills");

    let character = waking(&of(&downs, player), 0);
    assert_eq!(held(&character, "gullwing"), Some((3, 0)), "the Waking won again");

    let climate = gear::atheric_bounty::bounties()[1].steps[3].climate.clone().expect("the land's climate");
    let mut high_downs = node_room("saltgrass-downs", &[("The High Downs", [0.0, 0.0], 30.0)]);
    let player = kept(&mut high_downs, &character);
    stand_at(&mut high_downs, player, [0.0, 0.0]);
    let storm = storm_minute(&climate);
    let air = sky::air::Air::of_climate(&climate, 0.0);
    let calm = (FRIDAY_NINE..).find(|minute| {
        sky::weather::storm_at(&air, 0.0, 0.0, sky::clock::world_seconds(*minute as f64 * 60_000.0)) <= STORM_LEAST
    });
    high_downs.set_minute(calm.expect("a calm minute"));
    high_downs.tick();
    assert_eq!(held(&of(&high_downs, player), "gullwing"), Some((3, 0)), "not without a storm");
    high_downs.set_minute(storm);
    stand_at(&mut high_downs, player, [0.0, 60.0]);
    high_downs.tick();
    assert_eq!(held(&of(&high_downs, player), "gullwing"), Some((3, 0)), "nor off the High Downs");
    stand_at(&mut high_downs, player, [0.0, 0.0]);
    let fallen = &mut high_downs.players.get_mut(&player).expect("theirs").fighter;
    let standing = std::mem::replace(&mut fallen.action, combat::fighter::Action::Dead { elapsed: 0 });
    high_downs.tick();
    assert_eq!(held(&of(&high_downs, player), "gullwing"), Some((3, 0)), "nor by one fallen there");
    high_downs.players.get_mut(&player).expect("theirs").fighter.action = standing;
    high_downs.tick();
    let strung = of(&high_downs, player);
    assert!(owns(&strung, "gullwing") && strung.atheric_bounties.finished.contains("gullwing"), "Gullwing is theirs");
}

#[test]
fn the_storm_step_names_a_place_of_the_downs_and_the_climate_the_browser_draws_there() {
    let step = &gear::atheric_bounty::bounties()[1].steps[3];
    let briefs: serde_json::Value =
        serde_json::from_str(include_str!("../../../content/world/briefs.json")).expect("the briefs read");
    let areas = briefs["saltgrass-downs"]["areas"].as_array().expect("the Downs' areas");
    assert!(areas.iter().any(|area| area["name"].as_str() == step.place.as_deref()), "a place the bake lays");
    let layout = world::layout::parse(include_str!("../../../content/world/layout.json")).expect("the layout");
    let land: serde_json::Value =
        serde_json::from_str(include_str!("../../../content/world/land/continent-1.json")).expect("the land reads");
    assert!(land.to_string().contains("\"saltgrass-downs\""), "the Downs stand on continent-1");
    let continent = layout.continents.iter().find(|continent| continent.id == "continent-1").expect("continent-1");
    assert_eq!(continent.climate, step.climate, "the land's climate, whose sky the browser draws");
}

/// The Tithe's ship of `rank`, sunk at sea with `players` aboard their own ships.
fn sank(rank: Rank, players: Vec<PlayerId>, seed: u32) -> Sank {
    let commission = Commission { faction: GREY_TITHE, rank };
    let hostile = crate::hostiles::Hostile {
        level: 20,
        seed,
        ..crate::hostiles::Hostile::standing(1, 7, commission, [1_000.0, 2_000.0], 0.0, true)
    };
    Sank { hostile, at: [1_000.0, 2_000.0], players, wind: [0.0, 0.0], struck: false }
}

/// A sinking's flotsam laid and every piece of it gathered by player 1's ship.
fn gathered(character: Character, rank: Rank, seed: u32, lattice: bool) -> Character {
    let mut flotsam = Flotsam::new(seed);
    flotsam.lay(&sank(rank, vec![1], seed), 0, (1, 0));
    flotsam.pieces.iter_mut().for_each(|piece: &mut Floating| piece.lattice = lattice);
    let mut characters = BTreeMap::from([(1, character)]);
    let legs: Vec<(PlayerId, [[f64; 2]; 2])> = flotsam.pieces.iter().map(|piece| (1, [piece.at; 2])).collect();
    flotsam.tick(1, &legs, &mut characters);
    characters.remove(&1).expect("theirs")
}

/// A boarding of a Tithe ship won with its colours cut; the player falls aboard first if `falls`.
fn boarded(character: &Character, falls: bool) -> Character {
    let (mut sea, player) = crate::sea::Sea::boarded_for_tests(character.clone());
    let (room, boarder) = sea.deck_for_tests(player);
    if falls {
        let foe = *room.foes.keys().next().expect("its crew");
        let blow = swing(foe, 1.0e9);
        room.settle(&blow, How::Swing, boarder, Verdict::Hit { damage: 1.0e9, poise: 0.0 }, None);
        room.players.get_mut(&boarder).expect("aboard").fighter.health = 100.0;
        room.players.get_mut(&boarder).expect("aboard").fighter.action = combat::Action::Idle;
    }
    sea.take_deck_for_tests(player);
    sea.character_for_tests(player).expect("kept").clone()
}

/// A wreck of the `nth` island, by its place in the island's list, scavenged by the character landed there.
fn scavenged(character: &Character, (nth, wreck): (u64, u8)) -> Character {
    let cove = |seed: &u64| isle::Kind::of(*seed) == isle::Kind::Cove;
    let plan = (nth * 50..)
        .filter(cove)
        .find_map(|seed| isle::Plan::new(seed, "woodland").filter(|plan| plan.sites.wrecks.len() > 1));
    let plan = plan.expect("an island with a wreck");
    let at = [612_345.5, 287_654.25];
    let mut room = Room::island(&plan, at, None, None, None);
    let player = kept(&mut room, character);
    let heap = isle::placed(plan.sites.wrecks[usize::from(wreck)].at, at);
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (heap[0] + 1.0, heap[1], room.floor.height_at(heap[0] + 1.0, heap[1]));
    room.set_fighter(player, there);
    room.answer(player, Asked::Scavenge { wreck });
    assert_eq!(room.player(player).expect("in").answer, 0, "scavenged");
    of(&room, player)
}

/// A blow of the player's landed on a foe, told as `how`.
fn landed(room: &mut Room, player: PlayerId, how: How) {
    room.clock += 1;
    let foe = crate::arts::arts_tests::stand_foe(room, 0.0, -1.5, 1.0e9);
    let blow = swing(player, 10.0);
    room.settle(&blow, how, foe, Verdict::Hit { damage: 10.0, poise: 0.0 }, Some(Slot::Melee));
}

#[test]
fn driftwalkers_are_found_in_flotsam_brought_to_the_armorsmith_and_earned_on_islands_in_counters_and_a_boarding() {
    let character = high();
    let major = (0..40).map(|seed| gathered(character.clone(), Rank::Major, seed, false));
    assert!(major.into_iter().all(|after| held(&after, "driftwalkers").is_none()), "an Elite ship or above");
    // One time in twenty: the first sinking's seed from 25 that holds them (30 does).
    let found = (25..400).map(|seed| gathered(character.clone(), Rank::Elite, seed, false));
    let character = found.into_iter().find(|after| held(after, "driftwalkers").is_some()).expect("the soles found");
    let character = spoken(&character, CounterKind::Vendor(Vendor::Armorsmith), 12);
    assert_eq!(held(&character, "driftwalkers"), Some((1, 0)), "brought to the Armorsmith");
    assert_eq!(held(&character, "the_reefwall"), None, "the word takes not the Reefwall she offers: Take does");

    // Three islands scavenged on before; then a fourth twice, and a fifth.
    let mut character = character;
    character.atheric_bounties.isles.insert("driftwalkers".to_owned(), [u64::MAX, u64::MAX - 1, u64::MAX - 2].into());
    let character = counted(character, "driftwalkers", 3);
    let character = scavenged(&scavenged(&character, (1, 0)), (1, 1));
    assert_eq!(held(&character, "driftwalkers"), Some((1, 4)), "four islands, one of them twice");
    let character = scavenged(&character, (4, 0));
    assert_eq!(held(&character, "driftwalkers"), Some((2, 0)), "five islands");

    let mut room = node_room("harbour-social", &[]);
    let player = kept(&mut room, &character);
    landed(&mut room, player, How::Swing);
    assert_eq!(held(&of(&room, player), "driftwalkers"), Some((2, 0)), "a plain blow is no counter");
    // One counter's swing landing on two foes in its arc is one counter.
    landed(&mut room, player, How::Counter);
    let second = crate::arts::arts_tests::stand_foe(&mut room, 1.0, -1.5, 1.0e9);
    let hit = Verdict::Hit { damage: 10.0, poise: 0.0 };
    room.settle(&swing(player, 10.0), How::Counter, second, hit, Some(Slot::Melee));
    assert_eq!(held(&of(&room, player), "driftwalkers"), Some((2, 1)), "one swing, two foes");
    let character = counted(of(&room, player), "driftwalkers", 48);
    let mut room = node_room("harbour-social", &[]);
    let player = kept(&mut room, &character);
    for _ in 0..2 {
        landed(&mut room, player, How::Counter);
    }
    let character = of(&room, player);
    assert_eq!(held(&character, "driftwalkers"), Some((3, 0)), "50 counters landed");

    let fell = boarded(&character, true);
    assert_eq!(held(&fell, "driftwalkers"), Some((3, 0)), "one who fell aboard has not done it");
    let walked = boarded(&character, false);
    assert!(owns(&walked, "driftwalkers"), "Driftwalkers are theirs, kept off the deck");
    assert!(walked.atheric_bounties.finished.contains("driftwalkers"));
}

/// An Elite Dungeon's run at Elite, its Boss struck down by the player.
fn elite_boss(character: &Character, place: &str, boss: u8, tier: gear::Difficulty) -> Character {
    // At Elite, the week the place is the week's Elite Dungeon.
    let first = gear::clock::week_of(FRIDAY_NINE);
    let week = (first..).find(|week| gear::activities::of_the_week(*week, gear::activities::Weekly::Elite).id == place);
    let minute = FRIDAY_NINE + (week.expect("its week") - first) * 7 * 24 * 60;
    let minute = if tier == gear::Difficulty::Elite { minute } else { FRIDAY_NINE };
    let mut room = Room::dungeon_run(&RunOf::Elite { place: place.into() }, tier, minute).expect(place);
    let player = kept(&mut room, character);
    crate::encounters::encounters_tests::unseal(&mut room);
    let found = room.foes.iter().find(|(_, foe)| foe.brain.foe_type.number == boss).map(|(id, _)| *id);
    let foe = found.expect("its Boss stands");
    // Its level brought within the striker's reach: the kill is what is tried here, not the fight.
    room.foes.get_mut(&foe).expect("its Boss").level = 1;
    // A Boss holds at each phase's turn a moment: struck until it falls.
    for _ in 0..600 {
        if room.fighter(foe).is_none_or(|fighter| fighter.dead()) {
            break;
        }
        // Its wards broken, as its anchors stood on break them.
        if let Some(encounters) = room.encounters.as_mut() {
            (encounters.court.wards_broken, encounters.court.ward_up) = (usize::MAX, false);
        }
        strike(&mut room, player, foe, 1.0e7);
        room.players.get_mut(&player).expect("in").fighter.health = 1.0e9;
        room.tick();
    }
    assert!(room.fighter(foe).is_none_or(|fighter| fighter.dead()), "its Boss fell");
    of(&room, player)
}

/// The raid's gap between waves, ticks (`public::raid::WAVE_GAP`).
const RAID_WAVE_GAP: u64 = 30 * 60;

/// Marrow, the raid's heroic boss, struck down by the player in the raid on the Downs.
fn marrow(character: &Character) -> Character {
    use crate::public::fixture::{RAID_MINUTE, place, room_at, running};
    let (mut room, players) = room_at(RAID_MINUTE, 1);
    assert!(room.restore_character(players[0], &character.to_json()));
    place(&mut room, players[0], [100.0, 0.0]);
    room.tick();
    let wave_foes = |room: &Room| match &running(room).play {
        crate::public::Play::Raid(raid) => (raid.wave, raid.wave_foes.clone(), raid.taker.as_ref().map(|t| t.foe)),
        _ => panic!("a raid"),
    };
    for _ in 0..8 {
        let (wave, foes, taker) = wave_foes(&room);
        if let Some(taker) = taker {
            strike(&mut room, players[0], taker, 1.0e7);
        }
        for foe in foes {
            if room.foes.get(&foe).is_some_and(|found| !found.fighter.dead()) {
                strike(&mut room, players[0], foe, 1.0e7);
            }
        }
        // The fourth wave is Marrow's: once it is broken, he has fallen.
        if wave == 4 {
            room.tick();
            return of(&room, players[0]);
        }
        crate::public::fixture::ticks(&mut room, RAID_WAVE_GAP + 1);
    }
    panic!("Marrow never came");
}

#[test]
fn the_reefwall_is_taken_from_the_armorsmith_its_pieces_found_brought_and_tempered_with_a_sword_and_shield() {
    let armorsmith = CounterKind::Vendor(Vendor::Armorsmith);
    let character = wielding(high(), Kind::SwordAndShield);
    let mut counter = node_room("harbour-social", &[]);
    counter.counters = Some(vec![Counter { kind: armorsmith, at: [10.0, 0.0] }]);
    let player = joined(&mut counter, &character, [10.0, 1.0]);
    counter.answer(player, Asked::Gear(Ask::Speak { keeper: 12 }));
    assert_eq!(held(&of(&counter, player), "the_reefwall"), None, "a word alone takes nothing: Take does");
    stand_at(&mut counter, player, [60.0, 0.0]);
    counter.answer(player, Asked::Gear(Ask::TakeQuest { keeper: 12 }));
    assert_ne!(counter.player(player).expect("in").answer, 0, "Take is asked at her counter alone");
    let character = taken(&character, armorsmith, 12);
    assert_eq!(held(&character, "the_reefwall"), Some((0, 0)), "taken at the Armorsmith's counter");
    let character = elite_boss(&character, "coral-halls", 32, gear::Difficulty::Elite);
    assert_eq!(held(&character, "the_reefwall"), Some((0, 1)), "the Living Coral");
    let character = gathered(character, Rank::Boss, 3, false);
    assert_eq!(held(&character, "the_reefwall"), Some((0, 2)), "the Reef Iron where the Frigate went down");
    let character = marrow(&character);
    assert_eq!(held(&character, "the_reefwall"), Some((1, 0)), "the Old Boss from Marrow, all three held");
    let pieces = &character.atheric_bounties.pieces["the_reefwall"];
    assert_eq!(pieces.iter().map(String::as_str).collect::<Vec<_>>(), ["living_coral", "old_boss", "reef_iron"]);
    let character = spoken(&character, armorsmith, 12);
    assert_eq!(held(&character, "the_reefwall"), Some((2, 0)), "brought to the Armorsmith");

    let mut room = node_room("harbour-social", &[]);
    let player = kept(&mut room, &character);
    let foe = crate::arts::arts_tests::stand_foe(&mut room, 0.0, -1.5, 1.0e9);
    let block = |room: &mut Room, player: PlayerId, foe| {
        room.settle(&swing(foe, 10.0), How::Swing, player, Verdict::Blocked { damage: 0.0, stamina: 0.0 }, None);
        room.players.get_mut(&player).expect("in").fighter.health = 1.0e9;
    };
    block(&mut room, player, foe);
    assert_eq!(held(&of(&room, player), "the_reefwall"), Some((2, 1)), "a blow blocked");
    let character = counted(of(&room, player), "the_reefwall", 99);
    let mut room = node_room("harbour-social", &[]);
    let player = kept(&mut room, &character);
    let foe = crate::arts::arts_tests::stand_foe(&mut room, 0.0, -1.5, 1.0e9);
    block(&mut room, player, foe);
    assert_eq!(held(&of(&room, player), "the_reefwall"), Some((3, 0)), "100 blows blocked");
    landed(&mut room, player, How::Riposte);
    let character = counted(of(&room, player), "the_reefwall", 24);
    let mut room = node_room("harbour-social", &[]);
    let player = kept(&mut room, &character);
    landed(&mut room, player, How::Riposte);
    let tempered = of(&room, player);
    assert!(owns(&tempered, "the_reefwall") && tempered.atheric_bounties.finished.contains("the_reefwall"));
}

/// The first zone of a reliquary past depth 10 in Saltmere's passages, over the weeks from 2_900.
fn reliquary_plan() -> (u64, passage::Plan) {
    for week in 2_900..2_960 {
        let web = passage::Web::of(passage::island("continent-1").expect("Saltmere's passages"), week);
        let fits = |zone: &&passage::Zone| zone.deal == passage::Deal::Reliquary && zone.depth > 10;
        if let Some(plan) = web.zones.iter().filter(fits).find_map(|zone| passage::Plan::of(&web, zone.number)) {
            return (week, plan);
        }
    }
    panic!("no reliquary past depth 10");
}

/// A reliquary opened in Saltmere's passages past depth 10 by the character diving there.
fn reliquary(character: &Character) -> Character {
    let (week, plan) = reliquary_plan();
    let band = gear::world::island_levels("continent-1").expect("Saltmere's band");
    let modifiers = gear::passages::week_modifiers("continent-1", week);
    let route = gear::dive::Route::Public;
    let mut room = Room::passage(&plan, band, modifiers, ("continent-1", week, route)).expect("a zone's room");
    let mut diver = character.clone();
    let (zone, depth) = (plan.zone.number, plan.zone.depth);
    let start = gear::dive::Start {
        island: "continent-1",
        week,
        route,
        mouth: 0,
        zone,
        depth,
        lamp: None,
        seas: gear::Difficulty::Normal,
    };
    diver.begin_dive(&start).expect("begun");
    let player = kept(&mut room, &diver);
    let chest = plan.pieces.iter().find(|piece| piece.kind == passage::PieceKind::Reliquary).expect("a reliquary").at;
    let kill_all = |room: &mut Room| {
        for foe in room.foes.values_mut() {
            (foe.fighter.health, foe.fighter.action) = (0.0, combat::Action::Dead { elapsed: 0 });
        }
    };
    kill_all(&mut room);
    room.tick();
    let body = crate::standing_on(&room.floor, &room.blocks, chest[0] + 1.0, chest[1]);
    room.players.get_mut(&player).expect("in").fighter.body = body;
    assert_eq!(room.ask_passage(player, crate::PassageAsk::Open), 0);
    for _ in 0..600 {
        kill_all(&mut room);
        room.players.get_mut(&player).expect("in").fighter.health = 1e9;
        room.tick();
    }
    assert!(room.passage_seen(player).is_some_and(|seen| seen.done), "opened");
    of(&room, player)
}

/// A sinking's flotsam in the Lattice's waters, laid by the sea as it knows them from its chart.
fn lattice_flotsam(character: Character) -> Character {
    // One island, continent-2, whose water the Lattice holds (`world::waters`).
    let text = r#"{ "continents": [{ "id": "continent-2", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    let layout = world::layout::parse(text).expect("the layout");
    let mut sea = crate::sea::Sea::new(&layout, crate::deck::test_deck(), 7, &[]);
    let at = sea.lattice_point_for_tests().expect("the Lattice's waters");
    sea.sunk_and_gathered_for_tests(&Sank { at, ..sank(Rank::Minor, vec![1], 5) }, character)
}

#[test]
fn deepwatch_is_taken_from_the_mage_its_pieces_found_brought_and_woken_in_the_abyss_playlist() {
    let character = taken(&high(), CounterKind::Mage, 10);
    assert_eq!(held(&character, "deepwatch"), Some((0, 0)), "taken at the Mage's counter");
    let character = reliquary(&character);
    assert_eq!(held(&character, "deepwatch"), Some((0, 1)), "the Keeper's Lens");
    let character = gathered(character, Rank::Minor, 4, false);
    assert_eq!(held(&character, "deepwatch"), Some((0, 1)), "no chain from a ship outside the Lattice's waters");
    let character = lattice_flotsam(character);
    assert_eq!(held(&character, "deepwatch"), Some((0, 2)), "the Lightship's Chain");
    let character = elite_boss(&character, "pearl-tomb", 22, gear::Difficulty::Normal);
    assert_eq!(held(&character, "deepwatch"), Some((0, 2)), "Isolde Varne at Normal gives no log");
    let character = elite_boss(&character, "pearl-tomb", 22, gear::Difficulty::Elite);
    assert_eq!(held(&character, "deepwatch"), Some((1, 0)), "the Drowned Log from Isolde Varne");
    let mut character = spoken(&character, CounterKind::Mage, 10);
    assert_eq!(held(&character, "deepwatch"), Some((2, 0)), "brought to the Mage");
    // Every Art and its Tenets earned, as a house's road earns its own.
    character.arts.earned = None;

    let (mut ground, tester) = crate::arts::arts_tests::room_with_player();
    assert!(ground.restore_character(tester, &character.to_json()));
    crate::arts::arts_tests::wearing(&mut ground, tester, 2, &[]);
    crate::arts::arts_tests::cast(&mut ground, tester, 5, None, 0);
    assert_eq!(held(&of(&ground, tester), "deepwatch"), Some((2, 0)), "a Tenet elsewhere wakes nothing");

    let abyss = gear::playlist::Playlist::Abyss;
    let foes_at = abyss.foes_at(abyss.band_of(30).expect("level 30's band"));
    let run = RunOf::Playlist { place: "coral-halls".into(), foes_at };
    let mut room = Room::dungeon_run(&run, gear::Difficulty::Abyss, FRIDAY_NINE).expect("the Abyss Playlist");
    let player = kept(&mut room, &character);
    crate::arts::arts_tests::wearing(&mut room, player, 2, &[]);
    crate::arts::arts_tests::cast(&mut room, player, 5, None, 0);
    assert_eq!(held(&of(&room, player), "deepwatch"), Some((2, 1)), "a Tenet in the Abyss Playlist");
    let character = counted(of(&room, player), "deepwatch", 98);
    let mut room = Room::dungeon_run(&run, gear::Difficulty::Abyss, FRIDAY_NINE).expect("the Abyss Playlist");
    let player = kept(&mut room, &character);
    crate::arts::arts_tests::wearing(&mut room, player, 2, &[]);
    for _ in 0..2 {
        room.ready_arts(player);
        crate::arts::arts_tests::cast(&mut room, player, 5, None, 0);
    }
    let woken = of(&room, player);
    assert!(owns(&woken, "deepwatch") && woken.atheric_bounties.finished.contains("deepwatch"), "Deepwatch is theirs");
}

#[test]
fn a_boarded_ships_hold_and_its_sinking_give_each_player_one_roll_for_its_finds_not_two() {
    // A deck won lays its hold twice over (`sea_decks`), and the ship scuttled after sinks with its own flotsam: the
    // Drift Soles' 1 in 20 is a ship's, so only one of those pieces rolls the quests' finds and pieces.
    let mut flotsam = Flotsam::new(9);
    let ship = sank(Rank::Elite, vec![1], 9);
    flotsam.lay(&ship, 0, (2, 1));
    flotsam.lay(&ship, 0, (1, 0));
    let rolling = flotsam.pieces.iter().filter(|piece| piece.player == 1 && piece.holds_quests()).count();
    assert_eq!(rolling, 1, "one roll a ship for each player");
}

#[test]
fn the_old_boss_goes_to_those_who_shared_marrows_fall_not_to_one_who_struck_him_long_before() {
    use crate::public::fixture::{RAID_MINUTE, place, room_at, running, ticks};
    let mut holding = high();
    holding.atheric_bounties.held.insert("the_reefwall".to_owned(), (0, 0));
    let (mut room, players) = room_at(RAID_MINUTE, 2);
    let [felled, early] = [players[0], players[1]];
    for (player, at) in [(felled, [100.0, 0.0]), (early, [-100.0, 0.0])] {
        assert!(room.restore_character(player, &holding.to_json()));
        place(&mut room, player, at);
    }
    room.tick();
    let wave_foes = |room: &Room| match &running(room).play {
        crate::public::Play::Raid(raid) => (raid.wave, raid.wave_foes.clone(), raid.taker.as_ref().map(|t| t.foe)),
        _ => panic!("a raid"),
    };
    for _ in 0..8 {
        let (wave, foes, taker) = wave_foes(&room);
        if let Some(taker) = taker {
            strike(&mut room, felled, taker, 1.0e7);
        }
        if wave == 4 {
            let marrow = *foes
                .iter()
                .find(|foe| room.names.get(foe).is_some_and(|name| name.contains("Marrow")))
                .expect("Marrow in the fourth wave");
            strike(&mut room, early, marrow, 1.0);
            ticks(&mut room, gear::rewards::SHARE_TICKS + 1);
            for foe in foes {
                if room.foes.get(&foe).is_some_and(|found| !found.fighter.dead()) {
                    strike(&mut room, felled, foe, 1.0e7);
                }
            }
            room.tick();
            let pieces = |player| of(&room, player).atheric_bounties.pieces.get("the_reefwall").cloned();
            assert!(pieces(felled).is_some_and(|held| held.contains("old_boss")), "the one who felled him");
            assert!(!pieces(early).is_some_and(|held| held.contains("old_boss")), "not one who struck him long before");
            return;
        }
        for foe in foes {
            if room.foes.get(&foe).is_some_and(|found| !found.fighter.dead()) {
                strike(&mut room, felled, foe, 1.0e7);
            }
        }
        ticks(&mut room, RAID_WAVE_GAP + 1);
    }
    panic!("Marrow never came");
}
