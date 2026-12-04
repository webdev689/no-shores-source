//! The houses' hordes in a room: a barren block's waves while the player's house's quest asks for them, the house's
//! Art the player's unbounded from the first wave brought until the last is down, theirs alone, and only their house's.

use crate::arts::Cast;
use crate::forest_waves::forest_waves_tests::{barren_from, block, stand_at, standing, trekker};
use crate::quests::quests_tests::run;
use crate::{PlayerId, Room};
use gear::Character;
use gear::arts::EARNED_ART;
use gear::quests::{Goal, quests};

/// A character on their house's horde wearing the house's Art (`worn`, else the house's), its Anima and Tenets not
/// yet earned, as its quest leaves it.
fn on_horde(faction: u8, worn: Option<u8>) -> Character {
    let quest = quests().quests.iter().position(|quest| quest.faction == faction).expect("its quest");
    let task = quests().quests[quest].tasks.iter().position(|task| matches!(task.goals[0].goal, Goal::Waves(_)));
    let mut character = crate::quests::quests_tests::on_goal([quest, task.expect("its horde"), 0]);
    let art = worn.unwrap_or_else(|| gear::factions::factions().faction(faction).expect("its house").art);
    let earned = character.arts.earned.get_or_insert_with(Vec::new);
    earned.resize(3, 0);
    earned[usize::from(art) - 1] = EARNED_ART;
    character.arts.worn = art;
    character
}

/// A barren block with a player on their house's horde at its way in, and a second with no quest asking for it.
fn horde(faction: u8, worn: Option<u8>) -> (Room, PlayerId, PlayerId) {
    let depth = barren_from(1);
    let mut room = block(depth);
    let player = trekker(&mut room, depth, Some(on_horde(faction, worn)));
    let other = trekker(&mut room, depth, Some(on_horde(faction, worn)));
    let mut elsewhere = room.player(other).expect("in").character.clone();
    let quest = quests().quests.iter().position(|quest| quest.faction == faction).expect("its quest");
    elsewhere.quests.set_task(quest, 0);
    assert!(room.restore_character(other, &elsewhere.to_json()));
    let way_in = room.forest_block().expect("a block").way_in.at;
    stand_at(&mut room, player, way_in);
    stand_at(&mut room, other, way_in);
    (room, player, other)
}

fn shares(room: &Room, player: PlayerId) -> [f64; 3] {
    let casting = room.player(player).expect("in").casting;
    [casting.anima, casting.tenets[0], casting.tenets[1]]
}

/// Asks a cast of the worn Art's ability and runs the room past its release: whether the room took it.
fn cast(room: &mut Room, player: PlayerId, ability: u8) -> bool {
    let art = room.player(player).expect("in").character.arts.worn;
    room.ask_cast(player, Some(Cast { spell: (art - 1) * 3 + ability + 1, aim: None }));
    let taken = room.player(player).expect("in").casting.releasing.is_some();
    run(room, 20);
    taken
}

#[test]
fn while_the_hordes_waves_stand_its_players_art_is_whole_and_never_spent_and_no_one_elses() {
    let (mut room, player, other) = horde(1, None);
    assert!(!room.unbounded(player), "nothing lent before a wave is brought");
    for id in [player, other] {
        room.players.get_mut(&id).expect("in").casting.anima = 0.0;
    }
    run(&mut room, 2);
    assert!(room.unbounded(player) && !room.unbounded(other), "lent to the one whose quest asks for it");
    assert_eq!(shares(&room, player), [1.0; 3], "full at once");
    assert!(shares(&room, other)[0] < 1.0, "another player's is as it was");
    for ability in [0, 1, 2, 0] {
        assert!(cast(&mut room, player, ability), "ability {ability} cast, earned or not");
    }
    assert_eq!(room.step_seen(player).horde.len(), 2, "the page told the horde lends it");
    let cleared = |room: &Room| room.forest_block().and_then(|block| block.waves.as_ref()).is_some_and(|it| it.cleared);
    for _ in 0..20 {
        for id in standing(&room) {
            room.foes.get_mut(&id).expect("standing").fighter.action = combat::fighter::Action::Dead { elapsed: 0 };
        }
        run(&mut room, 10);
        if cleared(&room) {
            break;
        }
    }
    assert!(cleared(&room), "its last wave down");
    assert!(!room.unbounded(player), "bound again once the last is down");
    assert!(room.step_seen(player).horde.is_empty());
    room.players.get_mut(&player).expect("in").casting.tenets = [1.0; 2];
    assert!(!cast(&mut room, player, 1), "its unearned Tenet refused once more");
}

#[test]
fn a_horde_lends_only_its_houses_art_not_another_worn() {
    let lamp = gear::factions::factions().faction(2).expect("another house").art;
    let (mut room, player, _) = horde(1, Some(lamp));
    run(&mut room, 2);
    let brought = room.forest_block().and_then(|block| block.waves.as_ref()).is_some_and(|waves| waves.called > 0);
    assert!(brought && !room.unbounded(player), "its waves brought, and another house's Art worn");
    room.players.get_mut(&player).expect("in").casting.tenets = [1.0; 2];
    assert!(!cast(&mut room, player, 1), "the other house's unearned Tenet refused");
}
