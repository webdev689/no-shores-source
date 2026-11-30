//! A hold of E is begun only within reach of its piece, on its level and with nothing solid between.

use super::super::passages_tests::{diver, kill_all, refusal, stand_at, zone_room};
use gear::dive::Route;
use passage::{Deal, PieceKind};

#[test]
fn a_reliquary_is_never_opened_through_a_post_nor_from_a_storey_up() {
    let (week, plan, mut room) = zone_room(Deal::Reliquary, None, Route::Public);
    let player = diver(&mut room, week, &plan);
    kill_all(&mut room);
    room.tick();
    let chest = plan.pieces.iter().find(|piece| piece.kind == PieceKind::Reliquary).expect("a reliquary").at;
    let beside = [chest[0] + 1.0, chest[1]];
    stand_at(&mut room, player, beside);
    let refused = refusal(gear::Refusal::NotAtMouth);
    let kept = crate::drops::drops_tests::post_between(&mut room, beside, [chest[0], chest[1]]);
    assert_eq!(room.ask_passage(player, crate::PassageAsk::Open), refused, "a post between");
    room.blocks = kept;
    let mut up = *room.fighter(player).expect("in");
    up.body.z += 3.2;
    room.set_fighter(player, up);
    assert_eq!(room.ask_passage(player, crate::PassageAsk::Open), refused, "a storey up");
    stand_at(&mut room, player, beside);
    assert_eq!(room.ask_passage(player, crate::PassageAsk::Open), 0, "in the open, beside it");
}
