//! The houses' quests' steps between missions in a room: a foe counts for a kill goal asking for the Art's spells only
//! when the player's own Art spell fells it, and a dungeon run to its end counts once its cache opens.

use crate::arts::arts_tests::stand_foe;
use crate::quests::quests_tests::{joined, node_room};
use crate::{How, PlayerId, Room};
use combat::Verdict;
use combat::fighter::Action;
use combat::judge::{Blow, BlowKind};
use gear::Character;
use gear::quests::{Lane, QuestsDef, quests_with};

/// A story quest of the test's own, one task with one goal.
fn defs(goal: &serde_json::Value) -> &'static QuestsDef {
    let quest = serde_json::json!({ "id": "fixture-steps", "name": "Fixture steps", "faction": 0, "story": true,
        "begin": "fixtureBegin", "tasks": [{ "id": "step", "task": "Fixture step", "goals": [goal] }] });
    quests_with(&[quest.to_string()])
}

/// A character pledged with every road done, so the test's quest alone is walked beside them.
fn on_it(defs: &QuestsDef) -> Character {
    let mut character = Character::starting();
    character.story.prologue = true;
    character.allegiance.pledge = 1;
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, road) in &mut character.quests.roads {
        road.done = id != "fixture-steps";
    }
    character
}

fn counted(room: &Room, defs: &QuestsDef, player: PlayerId) -> u16 {
    let character = &room.player(player).expect("in").character;
    assert!(character.now_in(defs, Lane::Story).is_some(), "still on the step");
    character.counts_in(defs, Lane::Story)[0]
}

/// A killing blow by the player: an Art's spell, the Atheric chain, or a sword.
fn felled_by(room: &mut Room, player: PlayerId, kind: BlowKind) {
    let foe = stand_foe(room, 2.0, 0.0, 1.0);
    let blow = Blow {
        striker: player,
        kind,
        from: [0.0, 0.0],
        damage: 30.0,
        grace: 10.0,
        guard: 0.0,
        parryable: true,
        blockable: true,
        knocks_down: false,
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    };
    // The hand a spell shares its kill by is the caster's best weapon's, as `spell_strikes` passes it.
    room.settle(&blow, How::Swing, foe, Verdict::Hit { damage: 30.0, grace: 10.0 }, Some(gear::Slot::Melee));
    assert!(!room.foes.contains_key(&foe) || room.foes[&foe].fighter.dead(), "felled");
}

#[test]
fn a_foe_counts_for_the_arts_step_only_when_the_players_own_art_spell_fells_it() {
    let defs = defs(&serde_json::json!({ "kind": "kill", "text": "Fell them with the Art", "count": 3,
        "node": "forest", "art": true }));
    let mut room = node_room("forest", &[]);
    room.set_quest_defs(defs);
    let player = joined(&mut room, &on_it(defs), [0.0, 0.0]);
    felled_by(&mut room, player, BlowKind::Spell(1));
    assert_eq!(counted(&room, defs, player), 1, "a Tempest's strike");
    felled_by(&mut room, player, BlowKind::Spell(crate::atheric::CHAIN));
    felled_by(&mut room, player, BlowKind::Swing(combat::arms::Stroke::Down));
    assert_eq!(counted(&room, defs, player), 1, "the Atheric chain and a sword count for nothing");
}

#[test]
fn a_dungeon_counts_as_finished_for_every_player_in_it_as_its_cache_opens() {
    let defs = defs(&serde_json::json!({ "kind": "dungeon", "text": "Finish a dungeon", "count": 2 }));
    let mut room = Room::dungeon("saltgrass-downs", 0, Some((10, 14))).expect("a patrol's dungeon");
    room.set_quest_defs(defs);
    let players = [joined(&mut room, &on_it(defs), [0.0, 0.0]), joined(&mut room, &on_it(defs), [0.0, 0.0])];
    let end = room.cache.expect("its cache").post;
    room.tick();
    assert_eq!(players.map(|player| counted(&room, defs, player)), [0, 0], "not yet");
    for id in room.garrison[end].standing.clone() {
        let foe = room.foes.get_mut(&id).expect("standing");
        (foe.fighter.health, foe.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
    }
    room.tick();
    room.tick();
    assert_eq!(players.map(|player| counted(&room, defs, player)), [1, 1], "once each, however long it stays open");
}
