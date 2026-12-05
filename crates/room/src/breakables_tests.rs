//! The hidden vault's cracked walls in a dungeon's room: solid to a body, a shot and a look while they stand,
//! broken by a player's swing, arrow or ball and never by a foe's blow, the vault's chest shut until one is broken
//! and paying the hidden vault's grade, and the walls standing again as the chests are drawn again, once no one
//! stands in the vault or in a wall's place. Each Art that strikes breaks one too, on the Test Ground.

use super::{Breakable, Kind};
use crate::judging::EventKind;
use crate::{Floor, PlayerId, Room};
use combat::Happening;
use combat::fighter::FighterId;
use combat::sight::{bearing, clear_line};
use dungeon::{CELL_M, Dungeon, JAMB_DEPTH_M};
use movement::Terrain;

const KEY: &str = "saltgrass-downs";

/// A test key's first dungeon's room with a player in it, its foes all fallen; its laid dungeon.
fn dungeon_room() -> (Room, Dungeon, PlayerId) {
    let mut room = crate::test_dungeons::shared(KEY, 0, Some((5, 9))).expect("a dungeon");
    let (seed, style) = crate::test_dungeons::drawn(KEY, 0);
    let player = room.join().expect("space");
    room.tick();
    for found in room.foes.values_mut() {
        found.fighter.health = 0.0;
        found.fighter.action = combat::fighter::Action::Dead { elapsed: 0 };
    }
    room.tick();
    (room, Dungeon::forge(seed, style), player)
}

/// The first wall's middle at chest height, and a point 1.2 m out from it in its corridor, and one 1.2 m inside
/// the vault, each on the floor.
fn before_and_behind(laid: &Dungeon) -> ([f64; 3], [f64; 3], [f64; 3]) {
    let hidden = laid.hidden.expect("a hidden vault");
    let frame = laid.frames.iter().find(|frame| laid.room_at(frame.cell) == Some(hidden)).expect("a doorway");
    let [x, y] = laid.centre(frame.cell);
    let [dx, dy] = frame.side.unit();
    let floor = laid.floor_of(frame.cell);
    let at = |out: f64| [x + dx * (CELL_M / 2.0 + out), y + dy * (CELL_M / 2.0 + out), floor];
    (at(JAMB_DEPTH_M / 2.0), at(JAMB_DEPTH_M + 1.2), at(-1.2))
}

/// Stands a fighter at feet `at`, aimed at `toward`.
fn stand(room: &mut Room, id: FighterId, at: [f64; 3], toward: [f64; 3]) {
    let mut there = *room.fighter(id).expect("in");
    (there.body.x, there.body.y, there.body.z) = (at[0], at[1], at[2]);
    there.aim = bearing([at[0], at[1]], [toward[0], toward[1]]);
    there.body.facing = there.aim;
    room.set_fighter(id, there);
}

fn chest(at: [f64; 3]) -> [f64; 3] {
    [at[0], at[1], at[2] + 1.2]
}

/// Where a shot stops, flown tick by tick through the room's blocks and floor and no body.
fn flown(shot: &combat::Shot, room: &Room) -> [f64; 3] {
    let mut shot = *shot;
    for _ in 0..600 {
        match combat::shots::fly(&shot, &room.blocks, &room.floor, &[]) {
            combat::shots::Flight::Flying(next) => shot = next,
            combat::shots::Flight::Stopped { at, .. } => return at,
        }
    }
    shot.at
}

fn broke(room: &Room) -> Vec<f64> {
    room.events.iter().filter(|event| event.kind == EventKind::Broke).map(|event| event.amount).collect()
}

#[test]
fn a_cracked_wall_walls_a_body_a_shot_and_a_look_until_a_players_swing_breaks_it_and_a_foes_never_does() {
    let (mut room, laid, player) = dungeon_room();
    let (wall, before, behind) = before_and_behind(&laid);
    let walls = room.finds.breakables.list.iter().filter(|each| each.kind == Kind::Wall).count();
    assert_eq!(walls, laid.hidden_walls().len() + laid.alcove_walls().len(), "a breakable for each wall");
    assert!(room.finds.breakables.hidden_shut());
    assert!(!clear_line(&room.blocks, &room.floor, chest(before), chest(behind)), "no look through it");
    assert!(room.floor.walled_at((before[0], before[1]), (wall[0], wall[1]), before[2]), "no body into it");
    let arrow = combat::shots::loose(
        player,
        combat::Ranged::Bow,
        chest(before),
        bearing([before[0], before[1]], [behind[0], behind[1]]),
        0.0,
        1.0,
    );
    let stopped = flown(&arrow, &room);
    assert!(libm::hypot(stopped[0] - wall[0], stopped[1] - wall[1]) < 0.5, "an arrow stops at it: {stopped:?}");
    // A foe's blow from where the player would stand breaks nothing.
    let foe = *room.foes.keys().next().expect("a foe");
    let mut brute = *room.fighter(foe).expect("in");
    brute.health = brute.health_max;
    brute.action = combat::fighter::Action::Idle;
    room.set_fighter(foe, brute);
    stand(&mut room, foe, before, wall);
    let brute = *room.fighter(foe).expect("in");
    room.happened(foe, &brute, Some(Happening::Struck(crate::arts::arts_tests::chop())), &[]);
    assert!(room.finds.breakables.list[0].standing, "a foe's blow never breaks one");
    stand(&mut room, player, before, wall);
    let striker = *room.fighter(player).expect("in");
    room.happened(player, &striker, Some(Happening::Struck(crate::arts::arts_tests::chop())), &[]);
    assert!(!room.finds.breakables.list[0].standing, "the player's swing breaks it");
    assert_eq!(broke(&room), [0.0], "every player told which broke");
    assert!(!room.finds.breakables.hidden_shut());
    assert!(clear_line(&room.blocks, &room.floor, chest(before), chest(behind)), "a look through it now");
    assert!(!room.floor.walled_at((before[0], before[1]), (wall[0], wall[1]), before[2]), "a body through it");
    assert_eq!(room.broken_bits().first(), Some(&1), "the snapshot's bits, the first wall's the lowest");
}

#[test]
fn a_players_arrow_and_ball_stopped_at_a_cracked_wall_break_it() {
    for ranged in [combat::Ranged::Bow, combat::Ranged::Pistolet] {
        let (mut room, laid, player) = dungeon_room();
        let (wall, before, behind) = before_and_behind(&laid);
        stand(&mut room, player, before, wall);
        let fighter = *room.fighter(player).expect("in");
        let way = bearing([before[0], before[1]], [behind[0], behind[1]]);
        let shot = combat::shots::loose(player, ranged, chest(before), way, 0.0, 1.0);
        room.happened(player, &fighter, Some(Happening::Loosed(shot)), &[]);
        for _ in 0..10 {
            room.fly_shots();
        }
        assert!(!room.finds.breakables.list[0].standing, "{ranged:?} breaks it");
    }
}

#[test]
fn the_hidden_vaults_chest_opens_only_once_a_wall_is_broken_and_is_sent_only_then() {
    let (mut room, _, player) = dungeon_room();
    let chest = *room.finds.chests.iter().find(|chest| chest.hidden).expect("its chest");
    let number = chest.number;
    assert!(room.chests_for(player).iter().all(|&(each, _)| each != number), "not sent while its walls stand");
    let [x, y, z, _] = room.finds.places[chest.place];
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, z);
    room.set_fighter(player, there);
    assert!(room.find_refused(player, number).is_some(), "shut behind its walls");
    room.finds.breakables.list[0].standing = false;
    assert!(room.chests_for(player).iter().any(|&(each, _)| each == number), "sent once a wall is broken");
    assert!(room.vault_chest(number), "drawn as a vault's");
    assert_eq!(room.find_refused(player, number), None, "open once a wall is broken");
    assert_eq!(room.finds.chest_find(number), gear::finds::Find::HiddenChest);
    let (_, total) = room.chests_counted(player);
    assert_eq!(total, room.finds.chests.len(), "counted with the rest, shut or open");
}

#[test]
fn walls_stand_again_as_the_chests_are_drawn_again_but_never_on_a_body_nor_while_one_stands_in_the_vault() {
    let (mut room, laid, player) = dungeon_room();
    let (wall, before, behind) = before_and_behind(&laid);
    room.finds.breakables.list[0].standing = false;
    if let Floor::Dungeon(ground) = &mut room.floor {
        ground.set_down(room.finds.breakables.list[0].solid.expect("a wall's solid"), true);
    }
    for (at, stands) in [(wall, false), (behind, false), (before, true)] {
        stand(&mut room, player, at, wall);
        room.finds.drawn = false;
        room.tick();
        room.tick();
        let standing = room.finds.breakables.list[0].standing;
        assert_eq!(standing, stands, "{at:?}");
        if !standing {
            assert!(room.finds.breakables.list[0].waits, "it waits");
        }
    }
    assert!(!clear_line(&room.blocks, &room.floor, chest(before), chest(behind)), "solid again");
}

#[test]
fn no_foe_waits_in_the_hidden_vault_and_no_path_runs_into_it() {
    let (room, laid, _) = dungeon_room();
    let hidden = laid.hidden.expect("hidden");
    let Floor::Dungeon(ground) = &room.floor else { panic!("a dungeon's floor") };
    for found in room.foes.values() {
        let body = found.fighter.body;
        assert_ne!(ground.room_at_feet([body.x, body.y, body.z]), Some(hidden), "no foe inside");
    }
    for &cell in &laid.rooms[hidden].cells {
        let [x, y, z] = laid.standing_point(cell);
        let near = room.nav.nearest_point([x, y, z]);
        assert!(near.is_none_or(|near| libm::hypot(near[0] - x, near[1] - y) > 1.0), "off the mesh: {near:?}");
    }
}

/// The player's swing held through one lash's crack, an input a tick, looking north.
fn crack_once(room: &mut Room, player: crate::PlayerId) {
    let combat = combat::CombatInput { attack: Some(combat::Stroke::Down), ..combat::CombatInput::default() };
    let after = room.player(player).expect("in").received;
    for sequence in after + 1..=after + combat::anima::LASH_TICKS.0 + 2 {
        let controls = movement::Controls { yaw: 0.0, ..movement::Controls::default() };
        let intent = combat::Intent { controls, combat };
        room.input(player, crate::Input { sequence, intent, seen: room.clock(), ..crate::Input::default() })
            .expect("taken");
        room.tick();
    }
}

#[test]
fn every_art_that_strikes_breaks_what_it_reaches_and_one_that_heals_does_not() {
    use crate::arts::arts_tests::{cast, room_with_player, wearing};
    // Each spell by its Art, its number, its aim, and whether it breaks the box; the Shadow Lashes crack once at it,
    // and Dusk Daggers whirl where they are aimed.
    let spells = [
        (1, 1, None, true),
        (1, 3, None, true),
        (2, 4, None, false),
        (2, 6, None, true),
        (3, 7, None, true),
        (3, 8, Some([0.0, -3.0, 0.0]), true),
    ];
    for (art, spell, aim, breaks) in spells {
        let (mut room, player) = room_with_player();
        // A box 3 m across and 1 m deep, as tall as a wall, 2.5 m north of the player.
        let at = [-1.5, -3.5, 1.5, -2.5, 0.0, 2.8];
        room.finds.breakables.list.push(Breakable {
            kind: Kind::Wood,
            at,
            solid: None,
            standing: true,
            waits: false,
            behind: None,
            crushed: None,
        });
        wearing(&mut room, player, art, &[]);
        cast(&mut room, player, spell, aim, 240);
        if spell == 7 {
            crack_once(&mut room, player);
        }
        assert_eq!(!room.finds.breakables.list[0].standing, breaks, "spell {spell}");
    }
}

#[test]
fn opening_the_hidden_vaults_chest_pays_its_grade_and_the_walls_books_first_chapter_not_held() {
    let (mut room, _, player) = dungeon_room();
    for each in &mut room.finds.breakables.list {
        each.standing = false;
    }
    let (number, [x, y, z, _]) =
        room.chests_for(player).into_iter().find(|&(number, _)| room.hidden_chest(number)).expect("its chest");
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, z);
    room.set_fighter(player, there);
    let before = room.players[&player].character.materials.aurem;
    room.answer(player, crate::asks::Asked::Find { number });
    for _ in 0..=crate::find_holds::OPEN_TICKS {
        room.tick();
    }
    let (level, dice) = ((room.find_level(), room.difficulty), room.dice(player));
    let character = &room.players[&player].character;
    let paid = character.materials.aurem - before;
    // 300 Aurem at level 5, at the room's level for finds as a kill's worth is: twice a vault chest's.
    let worth = |find| gear::Character::starting().find(find, level, None, gear::Source::Dungeon, &dice).aurem;
    assert_eq!(paid, worth(gear::finds::Find::HiddenChest), "its grade");
    assert!(paid > worth(gear::finds::Find::VaultChest), "more than a vault's");
    assert!(character.finds_lore("what-the-walls-kept/the-masons-mark"), "the book's first chapter");
}

#[test]
fn a_dungeons_wooden_props_smash_whatever_their_size_never_in_an_elite_dungeons_seals_or_court_and_stone_never() {
    let (room, laid, _) = dungeon_room();
    let props: Vec<&Breakable> = room.finds.breakables.list.iter().filter(|each| each.kind == Kind::Wood).collect();
    assert!(!props.is_empty(), "crates, chairs and tables smash");
    assert_eq!(room.finds.breakables.list[0].kind, Kind::Wall, "the hidden vault's walls first");
    let Floor::Dungeon(ground) = &room.floor else { panic!("a dungeon's floor") };
    let wood: Vec<usize> = ground
        .breakables()
        .filter(|(kind, _, _)| *kind == Kind::Wood)
        .map(|(_, _, prop)| prop.expect("a prop's"))
        .collect();
    for &prop in &wood {
        let model = laid.props[prop].model;
        assert!(dungeon::models::wooden(model), "{model} is wooden");
    }
    // Every wooden piece standing a solid smashes, a heavy one as a light one, but one bearing its light.
    let every: Vec<usize> = (0..laid.props.len()).filter(|&prop| laid.smashes(&laid.props[prop])).collect();
    assert_eq!(wood, every, "each wooden piece breaks, and only those");
    let heavy = wood.iter().filter(|&&prop| !dungeon::models::smashed(laid.props[prop].model)).count();
    assert!(heavy > 0, "{heavy} heavy pieces smash: tables, wardrobes and beds");
    let elite = gear::activities::elite_dungeons().next().expect("an Elite Dungeon");
    let room = crate::encounters::encounters_tests::elite_room(elite.id);
    let laid = crate::encounters::encounters_tests::laid_dungeon(elite.id);
    let plan = crate::encounter_plan::plan_encounters(&laid);
    let kept = crate::unbroken_rooms(&laid, Some(&plan));
    let Floor::Dungeon(ground) = &room.floor else { panic!("a dungeon's floor") };
    for (_, at, _) in ground.breakables() {
        let cell = laid.cell_at([f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3]), at[4]]);
        assert!(laid.room_at(cell).is_none_or(|room| !kept.contains(&room)), "nothing breaks in a seal's room");
    }
}

#[test]
fn a_players_swing_smashes_a_crate_which_walls_no_one_after_and_a_searchable_one_pays_its_search_once() {
    let (mut room, _, player) = dungeon_room();
    // Beside a prop, 0.5 m past its west side, facing it: the first whose west side stands open, walked up to.
    let beside_of = |at: &[f64; 6]| [at[0] - 0.5 - movement::TUNING.radius, f64::midpoint(at[1], at[3]), at[4]];
    let open = |at: &[f64; 6]| {
        let [x, y, z] = beside_of(at);
        !room.floor.walled_at((x - 1.0, y), (x, y), z)
    };
    let (number, crate_box) = room
        .finds
        .breakables
        .list
        .iter()
        .enumerate()
        .find(|(_, each)| each.kind == Kind::Wood && open(&each.at))
        .map(|(number, each)| (number, each.at))
        .expect("a prop that smashes");
    let middle = [f64::midpoint(crate_box[0], crate_box[2]), f64::midpoint(crate_box[1], crate_box[3]), crate_box[4]];
    let beside = beside_of(&crate_box);
    assert!(room.floor.walled_at((beside[0], beside[1]), (middle[0], middle[1]), beside[2]), "solid while it stands");
    stand(&mut room, player, beside, middle);
    let striker = *room.fighter(player).expect("in");
    room.happened(player, &striker, Some(Happening::Struck(crate::arts::arts_tests::chop())), &[]);
    assert!(!room.finds.breakables.list[number].standing, "smashed by the swing");
    assert!(broke(&room).contains(&(number as f64)));
    assert!(
        !room.floor.walled_at((beside[0], beside[1]), (middle[0], middle[1]), beside[2]),
        "nothing stands there now"
    );
    // A container searchable when it is smashed pays its search to the one who smashed it, once.
    let (mut room, _, player) = dungeon_room();
    let holder = room.finds.searchable.iter().find_map(|&(holder, number)| {
        let held = room.finds.holders[holder];
        let smashes = room.finds.breakables.list.iter().any(|each| {
            each.kind == Kind::Wood && each.at.iter().zip(held).all(|(one, other)| (one - other).abs() < 1e-6)
        });
        smashes.then_some((held, number))
    });
    let (held, searched) = holder.expect("a searchable container that smashes");
    let other = room.join().expect("space");
    for found in room.players.values_mut() {
        found.gear_changed = false;
    }
    let before = room.players[&player].character.materials.aurem;
    let at = [f64::midpoint(held[0], held[2]), f64::midpoint(held[1], held[3]), held[4] + 0.3];
    assert!(room.break_at(player, at, 0.15));
    assert!(room.opened_by(player).contains(&searched), "searched as it smashed");
    assert!(room.players[&player].character.materials.aurem > before, "its search paid");
    assert!(room.searchables_for(player).iter().all(|&(number, _)| number != searched), "searchable no more");
    assert!(room.players[&other].gear_changed, "every other page is told it is searchable no more");
}

#[test]
fn a_smashed_prop_stands_again_with_the_chests_but_never_round_a_foe_standing_in_its_place() {
    let (mut room, _, player) = dungeon_room();
    let (number, at) = room
        .finds
        .breakables
        .list
        .iter()
        .enumerate()
        .find(|(_, each)| each.kind == Kind::Wood)
        .map(|(number, each)| (number, each.at))
        .expect("a prop that smashes");
    let middle = [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3]), at[4]];
    assert!(room.break_at(player, middle, 0.15));
    let foe = *room.foes.keys().next().expect("a foe");
    let mut standing = *room.fighter(foe).expect("in");
    standing.health = standing.health_max;
    standing.action = combat::fighter::Action::Idle;
    (standing.body.x, standing.body.y, standing.body.z) = (middle[0], middle[1], middle[2]);
    room.set_fighter(foe, standing);
    room.finds.drawn = false;
    room.keep_finds();
    room.keep_breakables();
    assert!(!room.finds.breakables.list[number].standing, "a foe stands in its place");
    standing.body.x += 20.0;
    room.set_fighter(foe, standing);
    room.keep_breakables();
    assert!(room.finds.breakables.list[number].standing, "it stands again once the place is clear");
}

#[test]
fn pots_urns_and_barrels_stand_in_corners_by_style_clear_of_the_way_doorways_kept_rooms_spaces_and_paths() {
    let (mut pots, mut barrels) = (0, 0);
    for number in 0..crate::test_dungeons::DRAWN {
        let room = crate::test_dungeons::shared(KEY, number, Some((5, 9))).expect("a dungeon");
        let (seed, style) = crate::test_dungeons::drawn(KEY, number);
        let laid = Dungeon::forge(seed, style);
        let Floor::Dungeon(ground) = &room.floor else { panic!("a dungeon's floor") };
        for (kind, at, _) in ground.breakables().filter(|(kind, _, _)| matches!(kind, Kind::Clay | Kind::Barrel)) {
            let middle = [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3]), at[4]];
            let cell = laid.cell_at(middle);
            let owner = laid.room_at(cell).expect("in a room");
            assert!(owner != laid.way_in.room && owner != laid.end() && !laid.vaults.contains(&owner), "{owner}");
            assert!(!laid.set_apart(owner), "none on a great space's floor or in an arena: {owner}");
            // An alcove's one cell is its doorway's.
            let alcove = laid.alcoves.contains(&owner);
            assert!(!laid.main_way.contains(&cell) && (alcove || laid.frames.iter().all(|frame| frame.cell != cell)));
            let style = laid.looks[laid.rooms[owner].look].key;
            if style == "mines" {
                assert!(kind == Kind::Barrel || at[5] - at[4] < 0.6, "the mines' are mostly barrels");
            }
            if ["crypt", "sanctum", "barrow"].contains(&style) {
                assert_eq!(kind, Kind::Clay, "{style}: clay");
            }
            if kind == Kind::Barrel { barrels += 1 } else { pots += 1 }
        }
        // Every room the walk reaches is still reached on the navmesh from the way in, or from past a great space.
        let walked = |(number, found): &(usize, &dungeon::Room)| Some(*number) != laid.hidden && found.walk != u32::MAX;
        for (number, found) in laid.rooms.iter().enumerate().filter(walked) {
            let reached = found.cells.iter().any(|&cell| {
                let near = room.nav.nearest_point(laid.standing_point(cell));
                near.is_some_and(|near| crate::dungeon_room::dungeon_room_tests::walked_to(&room, &laid, near))
            });
            assert!(reached, "room {number} reached past its pots");
        }
    }
    assert!(pots > 0 && barrels + pots > 6, "{pots} pots and {barrels} barrels");
}

#[test]
fn a_table_bearing_candles_never_smashes_so_its_candles_never_burn_over_rubble() {
    let (mut bearing_smashable, mut kept) = (0, 0);
    for key in ["saltgrass-downs", "lion-grasslands", "whitewind-tundra", "bogmire-sloughs", "ochre-wastes"] {
        for number in 0..crate::test_dungeons::DRAWN {
            let (seed, style) = crate::test_dungeons::drawn(key, number);
            let laid = Dungeon::forge(seed, style);
            let ground = crate::dungeon_ground::DungeonGround::of_room(&laid, &[]).expect("its ground");
            let wood = ground.breakables().filter(|(kind, _, _)| *kind == Kind::Wood);
            let breaks: Vec<usize> = wood.filter_map(|(_, _, prop)| prop).collect();
            let candles = laid.fixtures.iter().filter(|fixture| fixture.kind == dungeon::Kind::Candles);
            for fixture in candles {
                let [x, y, z] = fixture.at;
                let under = laid.props.iter().position(|prop| {
                    prop.solid.is_some_and(|[west, north, east, south, top]| {
                        (west..=east).contains(&x)
                            && (north..=south).contains(&y)
                            && (top + dungeon::CANDLES_OVER_M - z).abs() < 1e-9
                    })
                });
                let Some(under) = under else { continue };
                bearing_smashable += usize::from(dungeon::models::wooden(laid.props[under].model));
                assert!(!breaks.contains(&under), "{key} {number}: the piece under candles breaks");
                kept += 1;
            }
        }
    }
    assert!(
        bearing_smashable > 0 && kept > 0,
        "{bearing_smashable} of {kept} candle-bearing pieces of a family that smashes"
    );
}
