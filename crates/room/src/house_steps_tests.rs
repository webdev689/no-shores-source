//! The houses' quests' steps between missions in a room: a foe counts for a kill goal asking for the Art's spells only
//! when a spell of the quest's own house fells it, and a dungeon begun from the region panel counts once its cache
//! opens.

use crate::arts::arts_tests::stand_foe;
use crate::encounters::encounters_tests::FRIDAY_NINE;
use crate::quests::quests_tests::{joined, node_room};
use crate::{How, PlayerId, Room, RunOf};
use combat::Verdict;
use combat::fighter::Action;
use combat::judge::{Blow, BlowKind};
use gear::Character;
use gear::quests::{Lane, QuestsDef, quests_with};

/// A Stormcallers' quest of the test's own, after theirs, one task with one goal.
fn defs(goal: &serde_json::Value) -> &'static QuestsDef {
    let quest = serde_json::json!({ "id": "fixture-steps", "name": "Fixture steps", "faction": 1,
        "begin": "fixtureBegin", "tasks": [{ "id": "step", "task": "Fixture step", "goals": [goal] }] });
    quests_with(&[quest.to_string()])
}

/// A character pledged to the Stormcallers with every quest done, so the test's quest alone is walked.
fn on_it(defs: &QuestsDef) -> Character {
    let mut character = Character::starting();
    character.story.prologue = true;
    character.allegiance.pledge = 1;
    character.quests = std::mem::take(&mut character.quests).kept_in(defs);
    for (id, place) in &mut character.quests.places {
        place.done = id != "fixture-steps";
    }
    character
}

fn counted(room: &Room, defs: &QuestsDef, player: PlayerId) -> u16 {
    let character = &room.player(player).expect("in").character;
    assert!(character.now_in(defs, Lane::House).is_some(), "still on the step");
    character.counts_in(defs, Lane::House)[0]
}

/// A killing blow by the player at a fresh foe: an Art's spell, the Atheric chain, or a sword; after `helper`'s
/// sword struck it, if any.
fn felled_by(room: &mut Room, player: PlayerId, kind: BlowKind) {
    felled_after(room, player, kind, None);
}

fn felled_after(room: &mut Room, player: PlayerId, kind: BlowKind, helper: Option<PlayerId>) {
    let foe = stand_foe(room, 2.0, 0.0, 1.0);
    if let Some(helper) = helper {
        room.mark_struck(helper, foe, gear::Slot::Melee);
    }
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
fn a_foe_counts_for_the_arts_step_only_when_a_spell_of_the_quests_own_house_fells_it() {
    let defs = defs(&serde_json::json!({ "kind": "kill", "text": "Fell them with the Art", "count": 3,
        "node": "forest", "art": true }));
    let mut room = node_room("forest", &[]);
    room.set_quest_defs(defs);
    // A Stormcaller who holds every Art, Divine's beside the Storm.
    let mut caster = on_it(defs);
    caster.arts.earned = None;
    let player = joined(&mut room, &caster, [0.0, 0.0]);
    felled_by(&mut room, player, BlowKind::Spell(1));
    assert_eq!(counted(&room, defs, player), 1, "a Tempest's strike");
    felled_by(&mut room, player, BlowKind::Spell(6));
    assert_eq!(counted(&room, defs, player), 1, "a Dawnflare's, another house's spell, counts for nothing");
    felled_by(&mut room, player, BlowKind::Spell(crate::atheric::CHAIN));
    felled_by(&mut room, player, BlowKind::Swing(combat::arms::Stroke::Down));
    assert_eq!(counted(&room, defs, player), 1, "the Atheric chain and a sword count for nothing");
    let helper = joined(&mut room, &on_it(defs), [0.0, 1.0]);
    felled_after(&mut room, player, BlowKind::Spell(1), Some(helper));
    assert_eq!(
        [player, helper].map(|it| counted(&room, defs, it)),
        [2, 0],
        "the caster's alone, not the sword's beside"
    );
    felled_after(&mut room, helper, BlowKind::Swing(combat::arms::Stroke::Down), Some(player));
    assert_eq!([player, helper].map(|it| counted(&room, defs, it)), [2, 0], "nor a sword's beside the caster");
}

/// Fells the foes at the room's end post and lets two ticks pass, so its cache opens.
fn win(room: &mut Room) {
    let end = room.cache.expect("its cache").post;
    for id in room.garrison[end].standing.clone() {
        let foe = room.foes.get_mut(&id).expect("standing");
        (foe.fighter.health, foe.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
    }
    room.tick();
    room.tick();
}

#[test]
fn a_dungeon_from_the_region_panel_counts_as_finished_for_every_player_in_it_as_its_cache_opens_and_no_other() {
    let defs = defs(&serde_json::json!({ "kind": "dungeon", "text": "Finish a dungeon", "count": 2 }));
    let of = RunOf::Sea { seed: 4_242, style: "caverns".into(), continent: "continent-1".into() };
    let opened = || Room::dungeon_run(&of, gear::Difficulty::Normal, FRIDAY_NINE).expect("a sea island's dungeon");
    let mut shared = crate::test_dungeons::shared("saltgrass-downs", 0, Some((10, 14))).expect("a dungeon");
    let (mut region, mut sea) = (opened(), opened());
    assert!(region.begun_from_region(), "a run");
    for (room, counts, what) in
        [(&mut region, 1, "the region's"), (&mut shared, 0, "a shared one"), (&mut sea, 0, "an isle's")]
    {
        room.set_quest_defs(defs);
        let players = [joined(room, &on_it(defs), [0.0, 0.0]), joined(room, &on_it(defs), [0.0, 0.0])];
        room.tick();
        assert_eq!(players.map(|player| counted(room, defs, player)), [0, 0], "{what}: not yet");
        win(room);
        assert_eq!(players.map(|player| counted(room, defs, player)), [counts; 2], "{what}: once each, as it opens");
    }
}

#[test]
fn a_region_dungeon_counts_once_however_often_its_cache_opens_again() {
    let defs = defs(&serde_json::json!({ "kind": "dungeon", "text": "Finish a dungeon", "count": 3 }));
    let of = RunOf::Sea { seed: 4_242, style: "caverns".into(), continent: "continent-1".into() };
    let mut room = Room::dungeon_run(&of, gear::Difficulty::Normal, FRIDAY_NINE).expect("a sea island's dungeon");
    assert!(room.begun_from_region(), "a run");
    room.set_quest_defs(defs);
    let players = [joined(&mut room, &on_it(defs), [0.0, 0.0]), joined(&mut room, &on_it(defs), [0.0, 0.0])];
    room.tick();
    win(&mut room);
    let end = room.cache.expect("its cache").post;
    let far = [room.garrison[end].at[0] + 200.0, room.garrison[end].at[1]];
    for player in players {
        crate::quests::quests_tests::stand_at(&mut room, player, far);
    }
    room.clock += crate::garrison::GREAT_STAND_AGAIN;
    room.tick();
    assert!(room.garrison[end].cleared_at.is_none(), "the Reeve stands again");
    win(&mut room);
    assert!(room.cache.expect("its cache").open, "open again");
    assert_eq!(players.map(|player| counted(&room, defs, player)), [1, 1], "the run's first win alone");
}
