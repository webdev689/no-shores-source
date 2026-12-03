//! The Scrivener's ward against every way a blow could reach it: no blow, however heavy, fells it while warded.

use super::breach_tests::breach;
use super::fights_tests::{begin_at, won_to};
use super::*;
use crate::How;

/// The Choir running and its Scrivener woken, standing warded at `share` of its health.
fn warded_at(share: f64) -> (Room, Vec<PlayerId>, FighterId) {
    let (mut room, players) = won_to(Tier::Normal, 2, CHOIR);
    begin_at(&mut room, &players, "choir", "lectern-2");
    let mut breach_box = room.breach.take().expect("run");
    breach_box.fights.choir.round = choir::ROUNDS.len() - 1;
    breach_box.fights.choir.round_from = room.clock + 1_000_000;
    let mut fight = std::mem::take(&mut breach_box.fights.choir);
    room.wake_scrivener(&mut breach_box, &mut fight);
    let scrivener = fight.scrivener.expect("it stands");
    let foe = room.foes.get_mut(&scrivener).expect("it");
    foe.fighter.health = foe.fighter.health_max * share;
    fight.warded = Some(foe.fighter.health);
    breach_box.fights.choir = fight;
    room.breach = Some(breach_box);
    (room, players, scrivener)
}

#[test]
fn a_blow_heavier_than_all_its_health_never_fells_the_warded_scrivener() {
    let (mut room, players, scrivener) = warded_at(0.05);
    let held = room.foes[&scrivener].fighter.health;
    let blow = combat::Blow {
        striker: players[0],
        kind: combat::BlowKind::Swing(combat::Stroke::Down),
        from: [0.0, 0.0],
        damage: 1.0e6,
        grace: 0.0,
        guard: 0.0,
        parryable: true,
        blockable: true,
        knocks_down: false,
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    };
    room.settle(&blow, How::Swing, scrivener, combat::Verdict::Hit { damage: 1.0e6, grace: 0.0 }, None);
    room.tick();
    let foe = &room.foes[&scrivener].fighter;
    assert!(!foe.dead(), "warded, it stands");
    assert!((foe.health - held).abs() < 1e-9, "and holds what it had: {} of {held}", foe.health);
    assert!(matches!(breach(&room).phases[CHOIR], Phase::Running(_)), "the Choir is not won");
}

#[test]
fn no_spell_seeks_or_strikes_a_bell_so_the_arts_never_break_the_choirs_order() {
    let (mut room, players) = won_to(Tier::Normal, 2, CHOIR);
    begin_at(&mut room, &players, "choir", "lectern-2");
    let round_bell = |room: &Room| breach(room).fights.choir.bells.first().map(|(_, id)| *id);
    let mut bell = round_bell(&room);
    while bell.is_none() {
        room.tick();
        bell = round_bell(&room);
    }
    let bell = bell.expect("a bell woke");
    let at = room.foes[&bell].fighter.chest();
    assert!(room.arts_pass_by(bell), "the Arts pass a bell by");
    let others: Vec<FighterId> = room.foes.keys().copied().filter(|id| *id != bell).collect();
    for id in others {
        room.gone(id);
    }
    let south = [at[0], at[1] + 5.0, at[2]];
    assert_eq!(room.sought_along(south, at, 4.0, 30.0), None, "a Tempest's orb seeks no bell");
}

#[test]
fn a_lone_bell_missed_rings_long_enough_before_each_writing_to_reach_the_font_at_either_tier() {
    for (tier, ring) in [(Tier::Normal, choir::RING_AFTER.0), (Tier::Hard, choir::RING_AFTER.1)] {
        let (mut room, players) = won_to(tier, 2, CHOIR);
        begin_at(&mut room, &players, "choir", "lectern-2");
        let mut breach_box = room.breach.take().expect("run");
        let mut fight = std::mem::take(&mut breach_box.fights.choir);
        room.wake_scrivener(&mut breach_box, &mut fight);
        for writing in 0..4 {
            let bell = fight.next_bell + writing * choir::BELL_EVERY;
            let written = fight.next_write + writing * choir::WRITE_EVERY;
            let left = written.saturating_sub(bell + ring);
            assert!(left >= 12 * 60, "{tier:?}, writing {writing}: {} s from its ring to the writing", left / 60);
        }
        breach_box.fights.choir = fight;
        room.breach = Some(breach_box);
    }
}
