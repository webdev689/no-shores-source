//! Saltfang's hidden mission driven through the rooms that play it: the Warrens' hollow wall at Elite alone, broken by
//! thirty swings in a row of twin daggers; the Worm's Throat behind it, its clock, its waves, its den and the Old
//! Saltworm going under and rising, downed for Saltfang; the clock run out, the company sent back and the wall
//! standing again in a new run; and what breaks in the Throat breaking as in every dungeon.

use super::{
    BURROW_EVERY, BURROWED_TICKS, HOLLOW_WALL, QUEST, ROW_BREAKS, Saltfang, THROAT_TICKS, WARRENS, throat_laid,
};
use crate::public::fixture::strike;
use crate::{Dropped, EventKind, PlayerId, Room, RunOf};
use combat::fighter::FighterId;
use gear::activities::{Weekly, of_the_week};
use gear::{At, Character, Difficulty, Item, Kind, Rarity, Slot};

/// A Friday's 09:00 UTC.
const FRIDAY_NINE: u64 = 29_919_420;

/// A minute in the first week from FRIDAY_NINE whose Elite Dungeon at `weekly` is `place`.
fn week_of(place: &str, weekly: Weekly) -> Option<u64> {
    let first = gear::clock::week_of(FRIDAY_NINE);
    let week = (first..first + 400).find(|week| of_the_week(*week, weekly).id == place)?;
    Some(FRIDAY_NINE + (week - first) * 7 * 24 * 60)
}

/// The Warrens' run at `tier`, in a week it is open at that tier.
fn warrens(tier: Difficulty) -> Room {
    let minute = Weekly::of(tier).map_or(Some(FRIDAY_NINE), |weekly| week_of(WARRENS, weekly)).expect("its week");
    Room::dungeon_run(&RunOf::Elite { place: WARRENS.into() }, tier, minute).expect("the Warrens' run")
}

/// A character past the prologue of level 30, wielding a Legendary weapon of `kind`: level 20 by XP, the rest by four
/// Breach Legendary armour pieces at their most Prestige.
fn high(kind: Kind) -> Character {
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
    character.items.retain(|_, (_, at)| *at != At::Worn(kind.slot()));
    character.items.insert(990, (Item::new(990, kind, Rarity::Legendary, 20, kind.slot()), At::Worn(kind.slot())));
    assert_eq!(character.level(), 30);
    character
}

/// A character kept in a room for an account.
fn kept(room: &mut Room, character: &Character, account: &str) -> PlayerId {
    let player = room.join().expect("a room with space");
    assert!(room.restore_character(player, &character.to_json()), "the gate lets them in");
    assert!(room.own(player, account));
    player
}

fn wall_foe(room: &Room) -> Option<FighterId> {
    match room.run.as_ref()?.saltfang.as_ref()? {
        Saltfang::Wall(wall) => wall.foe,
        Saltfang::Throat(_) => None,
    }
}

/// A swing of the player's on a foe, landed, and the room on a tick, the player kept whole.
fn swing_at(room: &mut Room, player: PlayerId, foe: FighterId) {
    strike(room, player, foe, 1.0);
    room.players.get_mut(&player).expect("in").fighter.health = 1.0e9;
    room.tick();
}

fn opened(room: &Room) -> bool {
    room.hollow().is_some_and(|hollow| hollow[4] == 1.0)
}

#[test]
fn the_hollow_wall_stands_only_in_the_warrens_run_at_elite_on_a_wall_its_layout_already_has() {
    let normal = warrens(Difficulty::Normal);
    assert!(wall_foe(&normal).is_none(), "none at Normal");
    let room = warrens(Difficulty::Elite);
    let foe = wall_foe(&room).expect("the wall at Elite");
    assert!(room.hollow().is_none(), "no page is told where it stands till it gives way");
    let body = room.fighter(foe).expect("standing").body;
    let hollow = [body.x, body.y];
    assert_eq!(room.names.get(&foe), Some(&HOLLOW_WALL));
    assert!(room.inert.contains(&foe) && room.quests.spoilless.contains(&foe), "still, and drops nothing");
    // On the wall the run's own layout has: its foot a body's width off the face the dungeon draws from its seed.
    let (seed, style) = crate::elite_laid(WARRENS).expect("the Warrens");
    let laid = dungeon::Dungeon::forge_elite(seed, style);
    let door = laid.hollow_wall(seed).expect("a hollow wall");
    let [x, y] = laid.on_wall(door);
    assert!(libm::hypot(hollow[0] - x, hollow[1] - y) < dungeon::CELL_M / 2.0, "against its wall");
    let near = room.finds.places.iter().filter(|place| libm::hypot(place[0] - hollow[0], place[1] - hollow[1]) < 3.0);
    assert_eq!(near.count(), 0, "no chest stands at its foot");
    assert_eq!(laid.room_at(door.cell), Some(door.room));
    // The layout is the pinned one: the wall stands on it and changes nothing of the run's posts.
    let posts = |room: &Room| room.garrison.iter().map(|post| post.at).collect::<Vec<_>>();
    assert_eq!(posts(&normal), posts(&room), "the same posts at Normal and Elite");
    assert_eq!(
        normal.encounter_seen().map(|seen| seen.seals.len()),
        room.encounter_seen().map(|seen| seen.seals.len())
    );
    let other = "barrow-halls";
    let minute = week_of(other, Weekly::Elite).expect("its week");
    let barrows = Room::dungeon_run(&RunOf::Elite { place: other.into() }, Difficulty::Elite, minute).expect("a run");
    assert!(wall_foe(&barrows).is_none(), "the Warrens' alone");
    if let Some(minute) = week_of(WARRENS, Weekly::Abyss) {
        let abyss = Room::dungeon_run(&RunOf::Elite { place: WARRENS.into() }, Difficulty::Abyss, minute);
        assert!(wall_foe(&abyss.expect("the Warrens at Abyss")).is_none(), "nor at Abyss");
    }
}

#[test]
fn thirty_swings_in_a_row_with_twin_daggers_break_the_wall_and_another_target_or_weapon_breaks_the_row() {
    let mut room = warrens(Difficulty::Elite);
    let player = kept(&mut room, &high(Kind::DoubleDaggers), "account-a");
    let wall = wall_foe(&room).expect("the wall");
    let other = room.foes.keys().copied().find(|id| *id != wall).expect("another foe");
    for _ in 1..ROW_BREAKS {
        swing_at(&mut room, player, wall);
    }
    assert!(!opened(&room), "29 in a row");
    assert!(!room.hollow_lets("account-a"), "the Throat lets no one in while the wall stands");
    assert!(room.fighter(wall).is_some_and(|foe| foe.health == foe.health_max), "nothing it takes harms it");
    swing_at(&mut room, player, other);
    swing_at(&mut room, player, wall);
    assert!(!opened(&room), "a swing elsewhere began the row again");
    for _ in 1..ROW_BREAKS {
        swing_at(&mut room, player, wall);
    }
    assert!(opened(&room), "30 in a row: it gives way");
    assert!(room.hollow_lets("account-a"), "its company may go in now");
    assert!(!room.hollow_lets("account-a"), "each account once: a Throat lost is not tried again through this wall");
    assert!(!room.hollow_lets("account-b"), "an account the run never kept may not");
    assert!(wall_foe(&room).is_none() && !room.foes.contains_key(&wall), "its foe gone, a mouth open");
    // Another weapon never breaks it.
    let mut room = warrens(Difficulty::Elite);
    let player = kept(&mut room, &high(Kind::Sword), "account-a");
    let wall = wall_foe(&room).expect("the wall");
    for _ in 0..ROW_BREAKS + 5 {
        swing_at(&mut room, player, wall);
    }
    assert!(!opened(&room), "a sword's swings count nothing");
    // A swing with another weapon mid-row breaks it: 29 with twin daggers, one with a sword, one with daggers again.
    let mut room = warrens(Difficulty::Elite);
    let player = kept(&mut room, &high(Kind::DoubleDaggers), "account-a");
    let wall = wall_foe(&room).expect("the wall");
    for _ in 1..ROW_BREAKS {
        swing_at(&mut room, player, wall);
    }
    let wield = |room: &mut Room, kind: Kind| {
        let found = room.players.get_mut(&player).expect("in");
        found
            .character
            .items
            .insert(990, (Item::new(990, kind, Rarity::Legendary, 20, kind.slot()), At::Worn(kind.slot())));
    };
    wield(&mut room, Kind::Sword);
    swing_at(&mut room, player, wall);
    wield(&mut room, Kind::DoubleDaggers);
    swing_at(&mut room, player, wall);
    assert!(!opened(&room), "the sword's swing broke the row: the daggers' begin it again");
    let player = kept(&mut room, &high(Kind::Sword), "account-b");
    // Not the hardest blow a tick holds either: struck for ten million, it stands, whole again on the tick.
    strike(&mut room, player, wall, 1.0e7);
    room.tick();
    assert!(room.fighter(wall).is_some_and(|foe| !foe.dead() && foe.health == foe.health_max), "it never falls");
}

/// The Worm's Throat with the players `characters` kept in it, on its first tick.
fn throat_with(characters: &[(&Character, &str)]) -> (Room, Vec<PlayerId>) {
    let minute = week_of(WARRENS, Weekly::Elite).expect("its week");
    let mut room = Room::dungeon_run(&RunOf::Throat { place: WARRENS.into() }, Difficulty::Elite, minute).expect("in");
    let players = characters.iter().map(|(character, account)| kept(&mut room, character, account)).collect();
    room.tick();
    (room, players)
}

fn den(room: &Room) -> ([f64; 3], [f64; 4]) {
    let throat = room.throat().expect("the Throat");
    (throat.den_at, throat.den)
}

/// The players stood in the den, kept whole.
fn into_den(room: &mut Room, players: &[PlayerId]) {
    let (at, _) = den(room);
    for player in players {
        let found = room.players.get_mut(player).expect("in");
        (found.fighter.body.x, found.fighter.body.y, found.fighter.body.z) = (at[0] + 1.5, at[1], at[2]);
        found.fighter.health = 1.0e9;
    }
}

fn worm(room: &Room) -> Option<FighterId> {
    room.throat().and_then(|throat| throat.worm).map(|(id, _)| id)
}

#[test]
fn the_worms_throat_runs_to_the_den_where_the_old_saltworm_burrows_rises_and_falls_and_saltfang_is_cut() {
    let minute = week_of(WARRENS, Weekly::Elite).expect("its week");
    assert!(Room::dungeon_run(&RunOf::Throat { place: WARRENS.into() }, Difficulty::Normal, minute).is_none());
    assert!(Room::dungeon_run(&RunOf::Throat { place: "barrow-halls".into() }, Difficulty::Elite, minute).is_none());
    let mut had = high(Kind::DoubleDaggers);
    assert!(had.finish_quest(QUEST));
    let fresh = high(Kind::DoubleDaggers);
    let (mut room, players) = throat_with(&[(&fresh, "account-a"), (&had, "account-b")]);
    let seen = room.encounter_seen().expect("its clock");
    assert!(seen.fury_ticks > 0 && u64::from(seen.fury_ticks) <= THROAT_TICKS, "the clock runs");
    assert!(room.living_foes() >= 2, "a wave comes as the clock begins");
    for _ in 0..30 {
        room.tick();
    }
    assert!(u64::from(room.encounter_seen().expect("seen").fury_ticks) < u64::from(seen.fury_ticks), "it runs on");
    assert!(worm(&room).is_none(), "nothing in the den till someone comes");
    into_den(&mut room, &players);
    room.tick();
    let worm_id = worm(&room).expect("the Old Saltworm stands");
    let foe = &room.foes[&worm_id];
    assert_eq!((foe.brain.foe_type.number, foe.brain.rank), (::foes::roster::OLD_SALTWORM, ::foes::Rank::Miniboss));
    assert_eq!(room.encounter_seen().expect("seen").boss, worm_id, "its bar the Boss's");
    // It goes under once it has fought a while, out of reach, and rises by its foe.
    let floor = room.foes[&worm_id].fighter.body.z;
    let mut went_under = false;
    for _ in 0..BURROW_EVERY + BURROWED_TICKS + 120 {
        into_den(&mut room, &players);
        room.tick();
        let under = room.foes[&worm_id].fighter.body.z < floor - 1.0;
        went_under |= under && room.inert.contains(&worm_id);
        if went_under && !under {
            break;
        }
    }
    assert!(went_under, "it burrowed");
    assert!(room.foes[&worm_id].fighter.body.z > floor - 1.0 && !room.inert.contains(&worm_id), "and rose");
    room.foes.get_mut(&worm_id).expect("the worm").level = 1;
    for _ in 0..600 {
        if room.fighter(worm_id).is_none_or(|foe| foe.dead()) {
            break;
        }
        if !room.inert.contains(&worm_id) {
            strike(&mut room, players[0], worm_id, 1.0e7);
        }
        into_den(&mut room, &players);
        room.tick();
    }
    room.tick();
    assert!(room.throat().expect("the Throat").won, "downed before the clock ran out");
    assert!(room.encounter_seen().is_none(), "its clock gone from the banner once won");
    let lying =
        |room: &Room, player| room.drops_for(player).filter(|drop| matches!(drop.what, Dropped::Quest(..))).count();
    assert_eq!((lying(&room, players[0]), lying(&room, players[1])), (1, 0), "for the one who has not had it");
    let drop =
        room.drops_for(players[0]).find(|drop| matches!(drop.what, Dropped::Quest(..))).expect("Saltfang").clone();
    for _ in 0..crate::VESTIGE_REST_TICKS + 2 {
        let found = room.players.get_mut(&players[0]).expect("in");
        (found.fighter.body.x, found.fighter.body.y, found.fighter.body.z) = (drop.at[0], drop.at[1], drop.at[2]);
        room.tick();
    }
    let character = &room.player(players[0]).expect("in").character;
    assert!(character.atheric_bounties.finished.contains(QUEST), "its quest finished as it is taken");
    let saltfang = |character: &Character| {
        character.items.values().filter(|(item, _)| item.named.as_deref() == Some("saltfang")).count()
    };
    assert_eq!(saltfang(character), 1, "Saltfang is theirs");
    assert_eq!(saltfang(&room.player(players[1]).expect("in").character), 1, "and no second for the other");
}

#[test]
fn the_clock_run_out_sends_the_company_back_and_a_new_runs_wall_stands_again() {
    let character = high(Kind::DoubleDaggers);
    let (mut room, players) = throat_with(&[(&character, "account-a")]);
    // Six minutes on but a tick, as nothing in the Throat holds its clock back.
    let started = room.throat().and_then(|throat| throat.started).expect("begun with the first player");
    room.clock = started + THROAT_TICKS - 1;
    room.take_events();
    room.tick();
    assert!(room.throat().expect("the Throat").lost, "the clock stops for nothing");
    assert_eq!(room.encounter_seen().expect("seen").fury_ticks, 0);
    let wiped: Vec<PlayerId> =
        room.take_events().iter().filter(|event| event.kind == EventKind::Wiped).map(|event| event.defender).collect();
    assert_eq!(wiped, players, "sent back");
    into_den(&mut room, &players);
    room.tick();
    assert!(worm(&room).is_none() && room.drops_for(players[0]).next().is_none(), "nothing more in a run lost");
    let late = kept(&mut room, &character, "account-b");
    room.tick();
    assert!(room.take_events().iter().any(|event| event.kind == EventKind::Wiped && event.defender == late));
    assert!(!room.player(players[0]).expect("in").character.atheric_bounties.finished.contains(QUEST));
    let again = warrens(Difficulty::Elite);
    assert!(wall_foe(&again).is_some() && again.hollow().is_none(), "the wall stands again next run");
}

#[test]
fn the_hollow_wall_takes_no_lock_and_its_blows_charge_nothing_nor_heat_the_fight() {
    let mut room = warrens(Difficulty::Elite);
    let player = kept(&mut room, &high(Kind::DoubleDaggers), "account-a");
    let wall = wall_foe(&room).expect("the wall");
    room.players.get_mut(&player).expect("in").fighter.target = Some(wall);
    let heat = room.director;
    strike(&mut room, player, wall, 1.0e7);
    assert_eq!(room.director, heat, "the fight's heat counts none of it");
    assert!(!room.players[&player].struck.contains_key(&wall), "nor does it charge an Art");
    room.tick();
    assert_eq!(room.players[&player].fighter.target, None, "no lock holds it");
}

#[test]
fn the_throats_clock_waits_for_a_player_the_room_plays() {
    let minute = week_of(WARRENS, Weekly::Elite).expect("its week");
    let mut room = Room::dungeon_run(&RunOf::Throat { place: WARRENS.into() }, Difficulty::Elite, minute).expect("in");
    let player = room.join().expect("a socket");
    room.hold(player, true);
    room.tick();
    assert_eq!(room.throat().expect("the Throat").started, None, "one its host has not let in starts nothing");
    room.hold(player, false);
    room.tick();
    assert!(room.throat().expect("the Throat").started.is_some(), "one let in starts it");
}

#[test]
fn the_throats_pots_walls_rubble_and_collapses_break_as_every_dungeons_do() {
    let laid = throat_laid(WARRENS).expect("its way");
    let minute = week_of(WARRENS, Weekly::Elite).expect("its week");
    let mut room = Room::dungeon_run(&RunOf::Throat { place: WARRENS.into() }, Difficulty::Elite, minute).expect("in");
    let player = room.join().expect("a socket");
    let crate::Floor::Dungeon(ground) = &room.floor else { panic!("a dungeon's floor") };
    let laid_out: Vec<_> = ground.breakable.iter().map(|each| (each.kind, each.at, each.solid)).collect();
    let listed: Vec<_> = room.finds.breakables.list.iter().map(|each| (each.kind, each.at, each.solid)).collect();
    assert_eq!(listed, laid_out, "what its ground breaks, the room breaks");
    let collapse = laid.collapses.first().expect("something comes down in the Throat");
    let list = &room.finds.breakables.list;
    let number = list.iter().position(|each| each.crushed == Some(collapse.crushed)).expect("its breakable");
    let [west, north, east, south, bottom, _] = collapse.struck;
    assert!(room.break_at(player, [f64::midpoint(west, east), f64::midpoint(north, south), bottom], 0.15));
    assert!(!room.finds.breakables.list[number].standing, "brought down");
}

#[test]
fn saltfang_falls_on_the_den_floor_though_the_worm_dies_under_it() {
    let character = high(Kind::DoubleDaggers);
    let (mut room, players) = throat_with(&[(&character, "account-a")]);
    into_den(&mut room, &players);
    room.tick();
    let worm_id = worm(&room).expect("the Old Saltworm stands");
    let floor = room.foes[&worm_id].fighter.body.z;
    if let Some(Saltfang::Throat(throat)) = room.run.as_mut().and_then(|run| run.saltfang.as_mut()) {
        throat.burrowed = true;
    }
    room.inert.insert(worm_id);
    let foe = room.foes.get_mut(&worm_id).expect("the worm");
    foe.fighter.body.z -= super::BURROW_M;
    (foe.fighter.health, foe.fighter.action) = (0.0, combat::Action::Dead { elapsed: 0 });
    for _ in 0..5 {
        into_den(&mut room, &players);
        room.tick();
    }
    assert!(room.throat().expect("the Throat").won);
    let drop = room.drops_for(players[0]).find(|drop| matches!(drop.what, Dropped::Quest(..))).expect("Saltfang");
    assert!((drop.at[2] - floor).abs() < 0.5, "on the floor, not {} m under it", floor - drop.at[2]);
}

#[test]
fn the_throats_rooms_are_named_for_the_old_bore_and_its_end_for_the_den() {
    let laid = throat_laid(WARRENS).expect("the Warrens have an Elite run");
    for (at, found) in laid.rooms.iter().enumerate() {
        let want = if at == laid.end { "the Den" } else { "the Old Bore" };
        assert_eq!(found.name, want, "room {at}");
    }
}
