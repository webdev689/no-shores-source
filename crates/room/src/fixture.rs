//! What the room's tests share: blows landed as the room settles them, and ticks run.

use crate::judging::How;
use crate::{PlayerId, Room};
use combat::fighter::FighterId;
use combat::judge::Blow;
use combat::{BlowKind, Stroke, Verdict};

/// Lands `damage` of a player's swing on a foe, as the room settles a blow it judged a hit.
pub(crate) fn strike(room: &mut Room, player: PlayerId, foe: FighterId, damage: f64) {
    // A foe still arriving is touched by nothing: the player waits for it to land, as they would.
    while room.arriving(foe) {
        room.tick();
    }
    let blow = Blow {
        striker: player,
        kind: BlowKind::Swing(Stroke::Down),
        from: [0.0, 0.0],
        damage,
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
    room.settle(&blow, How::Swing, foe, Verdict::Hit { damage, grace: 10.0 }, Some(gear::Slot::Melee));
}

pub(crate) fn ticks(room: &mut Room, count: u64) {
    for _ in 0..count {
        room.tick();
    }
}
