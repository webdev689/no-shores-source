//! Widow's Walk at Grey Point Light, built from the layout's own lighthouse: by night the lamp burns and a player on
//! the gallery begins the Long Wait; every signal-man downed before he lights his fire and the Reeve downed on the
//! gallery, the crossbow lies against the rail and is taken up as its quest finished, once a character; three fires
//! lit lose the night until the next; by day there is no lamp and nothing begins.

use super::*;
use crate::public::fixture::{ZONE, grounds, strike, ticks};
use crate::{Floor, Section};
use gear::quests::Place;
use movement::Block;

/// Where the light stands in the test's room.
const AT: [f64; 2] = [40.0, -60.0];

/// The lighthouse's boxes as the layout builds them on level ground, as blocks a room stands bodies among.
fn light_blocks() -> Vec<Block> {
    let land = land::grid::Grid::new(40, 40, -1000.0, -1000.0, 50.0).like(0.0);
    let coast = land.like(land::relief::COAST_REACH_M);
    let edits = land::edits::Edits::default();
    let ground = land::ground::Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &edits, 1);
    let book = layout::book::Book::default();
    let area = layout::areas::Area {
        kind: layout::brief::AreaKind::Lighthouse,
        name: LIGHT.into(),
        at: AT,
        radius: 30.0,
        leads_to: None,
        crosses: false,
    };
    let mut seating = layout::seat::Seating::default();
    let mut kit = layout::pieces::Kit { ground: &ground, book: &book, seed: 11, draws: 0, into: &mut seating };
    layout::pieces_coast::lighthouse(&mut kit, &area);
    let ring = vec![[-200.0, -200.0], [200.0, -200.0], [200.0, 200.0], [-200.0, 200.0]];
    let boxes = layout::collide::seated_boxes(&seating, &ring, &book);
    boxes.iter().map(Block::from_floats).collect()
}

/// A minute of the world's clock that is night at the light, or day.
fn minute_when(night: bool) -> u64 {
    let room = Room::node(Floor::Flat, Vec::new(), section());
    let mut probe = room;
    (29_000_000..29_000_000 + 120)
        .find(|minute| {
            probe.minute = *minute;
            probe.night_at(AT[1]) == night
        })
        .expect("an hour holds a night and a day")
}

fn section() -> Section {
    Section {
        ring: vec![[-200.0, -200.0], [200.0, -200.0], [200.0, 200.0], [-200.0, 200.0]],
        spawns: vec![[0.0, 180.0]],
        falls_kill: false,
    }
}

/// The Saltgrass Downs' room with the light at its place, its zone's events open, `players` joined at `level`.
fn light_room(players: usize, level: u8, night: bool) -> (Room, Vec<PlayerId>) {
    let mut room = Room::node(Floor::Flat, light_blocks(), section());
    room.open_public(ZONE, grounds(), None);
    room.set_places(vec![Place { name: LIGHT.into(), at: AT, radius: 30.0 }]);
    room.quests.node = Some(NODE.into());
    room.minute = minute_when(night);
    let joined: Vec<PlayerId> = (0..players).map(|_| room.join().expect("room for the player")).collect();
    for player in &joined {
        room.players.get_mut(player).expect("the player").character = at_level(level);
    }
    (room, joined)
}

/// A character of level 20 by XP alone, or of 30 with Hard Breach Legendaries worn whole for their Prestige.
fn at_level(level: u8) -> gear::Character {
    let mut character = gear::Character::starting();
    character.earn_xp(10_000_000, None);
    if level > 20 {
        let dice = gear::dice::Dice { seed: 9, tick: 3, player: 1 };
        let slots = [gear::Slot::Head, gear::Slot::Torso, gear::Slot::Arms, gear::Slot::Legs];
        for (id, slot) in (900..).zip(slots) {
            let mut made = gear::vestige::make(id, gear::Rarity::Legendary, slot, 20, gear::Source::Breach, &dice);
            let mut piece = made.take().expect("a piece");
            piece.hard = true;
            (piece.xp, piece.bought) = (piece.xp_most(), u32::MAX);
            character.items.insert(id, (piece, gear::At::Worn(slot)));
        }
    }
    assert_eq!(character.level(), level);
    character
}

/// The crossbows lying for a player.
fn crossbows(room: &Room, player: PlayerId) -> Vec<&crate::Drop> {
    let crossbow =
        |drop: &&crate::Drop| matches!(&drop.what, Dropped::Item(item, _) if item.named.as_deref() == Some(QUEST));
    room.drops_for(player).filter(crossbow).collect()
}

fn floor(room: &Room) -> f64 {
    room.quests.walk.light.expect("the light found").1
}

/// Stands a player at a point at a height: on the gallery, or anywhere.
fn stand(room: &mut Room, player: PlayerId, at: [f64; 3]) {
    let found = room.players.get_mut(&player).expect("the player");
    (found.fighter.body.x, found.fighter.body.y, found.fighter.body.z) = (at[0], at[1], at[2]);
}

fn up_on_the_gallery(room: &mut Room, player: PlayerId) {
    let at = [AT[0] - 2.5, AT[1] + 1.0, floor(room)];
    stand(room, player, at);
}

fn lamp(room: &Room) -> Option<PublicMark> {
    room.public_seen().and_then(|seen| seen.marks.into_iter().find(|mark| mark.kind == LAMP))
}

fn fires_lit(room: &Room) -> usize {
    let seen = room.public_seen().expect("the zone's events");
    seen.marks.iter().filter(|mark| mark.kind == WARNING_FIRE && mark.state == LIT).count()
}

/// Downs every signal-man standing, as a crossbow from the gallery would.
fn down_the_signal_men(room: &mut Room, player: PlayerId) {
    let men: Vec<FighterId> = room.quests.walk.men.iter().map(|man| man.foe).collect();
    for foe in men {
        if alive(room, foe) {
            strike(room, player, foe, 1.0e7);
        }
    }
}

#[test]
fn a_night_at_the_light_from_the_lamp_to_the_crossbow_once_a_character() {
    let (mut room, players) = light_room(1, 30, true);
    let player = players[0];
    room.tick();
    let burning = lamp(&room).expect("a lamp nobody lit burns by night");
    assert_eq!(burning.state, Phase::Burning as u8);
    assert!(room.quests.walk.light.is_some_and(|(_, floor)| floor > 20.0), "its gallery found up the tower");
    up_on_the_gallery(&mut room, player);
    room.tick();
    assert_eq!(room.quests.walk.phase, Phase::Waiting, "the Long Wait begins on the gallery");
    assert_eq!(room.quests.walk.company, [player]);
    assert_eq!(lamp(&room).map(|mark| mark.id), Some(SIGNAL_MEN_ALONE), "what comes: every signal-man");
    let mut came = 0;
    while room.quests.walk.phase == Phase::Waiting {
        room.tick();
        for man in &room.quests.walk.men {
            let Some(found) = room.foes.get(&man.foe) else { continue };
            let gallery = [AT[0], AT[1]];
            assert!(apart([found.fighter.body.x, found.fighter.body.y], gallery) >= 25.0, "each 25 m or more away");
            assert_eq!(found.brain.foe_type.number, RUNNER);
        }
        came = came.max(room.quests.walk.men.len());
        // Each downed a moment after he comes, well before he could light his fire.
        if room.clock % 60 == 0 {
            down_the_signal_men(&mut room, player);
        }
        assert!(room.clock < 60 * 60 * 10, "the Long Wait ends");
    }
    assert_eq!(came as u32, SIGNAL_MEN_ALONE);
    assert_eq!(fires_lit(&room), 0, "every fire left cold");
    assert_eq!(room.quests.walk.phase, Phase::Reeve);
    while room.quests.walk.reeve.is_none() {
        room.tick();
    }
    let reeve = room.quests.walk.reeve.expect("the Reeve lands");
    assert_eq!(room.foes[&reeve].brain.foe_type.number, REEVE);
    assert_eq!(room.foes[&reeve].brain.rank, Rank::Miniboss);
    while room.arriving(reeve) {
        room.tick();
    }
    let body = room.foes[&reeve].fighter.body;
    assert!(apart([body.x, body.y], AT) <= GALLERY_REACH_M && body.z >= floor(&room) - 0.3, "he lands on the gallery");
    strike(&mut room, player, reeve, 1.0e9);
    room.tick();
    assert_eq!(room.quests.walk.phase, Phase::Won);
    let lying = crossbows(&room, player);
    assert_eq!(lying.len(), 1, "the crossbow lies for the player");
    let rail = lying[0].at;
    let Dropped::Item(item, _) = &lying[0].what else { panic!("an item") };
    assert_eq!(item.named.as_deref(), Some(QUEST));
    assert!((apart([rail[0], rail[1]], AT) - RAIL_AT_M).abs() < 1e-9, "against the rail where the lamp burned");
    stand(&mut room, player, rail);
    ticks(&mut room, crate::drops::VESTIGE_REST_TICKS + 1);
    assert!(crossbows(&room, player).is_empty(), "taken up");
    let character = &room.players[&player].character;
    assert!(character.atheric_bounties.finished.contains(QUEST), "recorded finished through the framework");
    let held = character.items.values().filter(|(item, _)| item.named.as_deref() == Some(QUEST)).count();
    assert_eq!(held, 1, "the crossbow given once");
    // The lamp is out until the next night; won again then, nothing more lies for them.
    room.minute = minute_when(false);
    room.tick();
    assert_eq!(lamp(&room).map(|mark| mark.state), Some(Phase::Dark as u8), "no lamp by day, the door shut");
    room.minute = minute_when(true);
    room.tick();
    assert_eq!(room.quests.walk.phase, Phase::Burning, "it burns again the next night");
    room.tick();
    assert_eq!(room.quests.walk.phase, Phase::Waiting);
    // This night one fire is let burn before the signal-men are downed: he who lit it goes as the night is won.
    while room.quests.walk.phase != Phase::Won {
        room.tick();
        if room.quests.walk.lit() >= 1 {
            down_the_signal_men(&mut room, player);
        }
        if let Some(reeve) = room.quests.walk.reeve.filter(|reeve| !room.arriving(*reeve) && alive(&room, *reeve)) {
            strike(&mut room, player, reeve, 1.0e9);
        }
    }
    assert!(room.quests.walk.lit() >= 1, "won with a fire lit");
    assert!(crossbows(&room, player).is_empty(), "had once a character");
    assert!(room.quests.walk.men.is_empty(), "every signal-man gone with the night won");
    let runners = room.foes.values().filter(|foe| !foe.fighter.dead() && foe.brain.foe_type.number == RUNNER).count();
    assert_eq!(runners, 0, "none left standing at his fire");
}

#[test]
fn dawn_ends_a_night_still_fought() {
    let (mut room, players) = light_room(1, 30, true);
    room.tick();
    up_on_the_gallery(&mut room, players[0]);
    ticks(&mut room, FIRST_SIGNAL_TICKS + 60);
    assert!(!room.quests.walk.men.is_empty(), "a signal-man comes");
    room.minute = minute_when(false);
    room.tick();
    assert_eq!(room.quests.walk.phase, Phase::Lost, "the lamp burns by night alone");
    assert!(room.quests.walk.men.is_empty());
}

#[test]
fn a_company_meets_more_signal_men_sooner_and_each_who_has_not_had_it_gets_their_own() {
    let (mut room, players) = light_room(3, 30, true);
    room.tick();
    up_on_the_gallery(&mut room, players[0]);
    stand(&mut room, players[1], [AT[0] + 15.0, AT[1], 0.0]);
    stand(&mut room, players[2], [AT[0] + 90.0, AT[1], 0.0]);
    room.players.get_mut(&players[1]).expect("the player").character.atheric_bounties.finished.insert(QUEST.into());
    room.tick();
    assert_eq!(room.quests.walk.company, players[..2], "those round the light");
    assert_eq!(lamp(&room).map(|mark| mark.id), Some(SIGNAL_MEN_ALONE + SIGNAL_MEN_MORE));
    assert!(gap(2) < gap(1));
    while room.quests.walk.phase != Phase::Won {
        room.tick();
        down_the_signal_men(&mut room, players[0]);
        if let Some(reeve) = room.quests.walk.reeve.filter(|reeve| !room.arriving(*reeve) && alive(&room, *reeve)) {
            let alone = gear::power::foe_health_times(room.quests.walk.level);
            assert!(room.foes[&reeve].fighter.health_max > alone, "the Reeve tougher for a company");
            strike(&mut room, players[0], reeve, 1.0e9);
        }
    }
    let lying = |player: PlayerId| crossbows(&room, player).len();
    assert_eq!([lying(players[0]), lying(players[1]), lying(players[2])], [1, 0, 0]);
}

#[test]
fn three_fires_lit_lose_the_night_and_the_lamp_is_gone_until_the_next() {
    let (mut room, players) = light_room(1, 30, true);
    room.tick();
    up_on_the_gallery(&mut room, players[0]);
    room.tick();
    assert_eq!(room.quests.walk.phase, Phase::Waiting);
    // Nobody shoots: the signal-men walk to their fires and kindle them.
    let mut lit = 0;
    while room.quests.walk.phase == Phase::Waiting {
        room.tick();
        lit = lit.max(room.quests.walk.lit());
        assert!(room.clock < 60 * 60 * 10, "the night is lost in time");
    }
    assert_eq!(room.quests.walk.phase, Phase::Lost);
    assert_eq!((lit, room.quests.walk.lit()), (FIRES_LOSE, FIRES_LOSE), "three fires lit");
    assert_eq!(fires_lit(&room), FIRES_LOSE, "the page draws them lit");
    assert!(room.quests.walk.men.is_empty() && room.quests.walk.reeve.is_none(), "the Tithe gone");
    assert_eq!(lamp(&room).map(|mark| mark.state), Some(Phase::Lost as u8), "the night shown lost");
    assert!(crossbows(&room, players[0]).is_empty());
    ticks(&mut room, 600);
    assert_eq!(room.quests.walk.phase, Phase::Lost, "the lamp stays out this night");
    room.minute = minute_when(false);
    room.tick();
    room.minute = minute_when(true);
    room.tick();
    assert_eq!(room.quests.walk.phase, Phase::Burning, "and burns again the next");
}

#[test]
fn by_day_there_is_no_lamp_and_nothing_begins_and_by_night_none_begins_it_below_the_level() {
    let (mut room, players) = light_room(1, 30, false);
    room.tick();
    up_on_the_gallery(&mut room, players[0]);
    ticks(&mut room, 120);
    assert_eq!(room.quests.walk.phase, Phase::Dark);
    assert_eq!(lamp(&room).map(|mark| mark.state), Some(Phase::Dark as u8), "no lamp, and the door shut");
    assert!(room.quests.walk.men.is_empty());
    let (mut room, players) = light_room(1, 20, true);
    room.tick();
    up_on_the_gallery(&mut room, players[0]);
    ticks(&mut room, 120);
    assert_eq!(room.quests.walk.phase, Phase::Burning, "too green to begin it");
}

#[test]
fn a_foe_walks_the_lights_stair_from_its_door_to_the_gallery_on_the_rooms_navmesh() {
    let (mut room, players) = light_room(1, 30, true);
    room.tick();
    up_on_the_gallery(&mut room, players[0]);
    room.tick();
    assert_eq!(layout::pieces_coast::ROOMS_LAMP, LIGHT, "the layout's light whose lamp the room lights");
    let (door, way) = layout::pieces_coast::light_door(AT);
    let outside = [door[0] - way[0] * 2.0, door[1] - way[1] * 2.0, 0.0];
    let gallery = [AT[0] - 2.5, AT[1] + 1.0, floor(&room)];
    let path = room.light_square(AT).find_path(outside, gallery).expect("a way up the stair");
    let top = path.last().expect("its end")[2];
    assert!((top - gallery[2]).abs() < 0.5, "it ends on the gallery, at {top} of {}", gallery[2]);
    // Joined to the room's, the Reeve finds his way round the gallery to the far side of the lantern room.
    let far = [AT[0] + 2.5, AT[1] - 1.0, floor(&room)];
    let round = room.nav.find_path(gallery, far).expect("a way round the gallery");
    assert!(round.iter().all(|point| (point[2] - gallery[2]).abs() < 0.5), "on the gallery all the way");
}
