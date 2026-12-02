//! A derelict's hold as the rooms open it: laid in the hold, held by the Tithe's salvage crew and the wreck's rats and
//! spiders, its Salvage-Master its Boss in the captain's cabin with no encounters of an Elite Dungeon's, its world named
//! for its derelict, and its cache paying the wreck's ship materials and a chart one time in three.

use super::{DERELICT_CHART, MASTER, SALVAGE_CREW, is_hold};
use crate::{Room, RunOf};
use ::foes::Rank;
use ::foes::roster::{GIANT_RAT, GIANT_SPIDER};
use dungeon::Dungeon;

const FRIDAY_NINE: u64 = 29_919_420;

fn hold(seed: u32) -> Room {
    let of = RunOf::Sea { seed, style: "hold".into(), continent: "continent-4".into() };
    Room::dungeon_run(&of, gear::Difficulty::Normal, FRIDAY_NINE).expect("a derelict's hold")
}

#[test]
fn a_derelicts_hold_is_held_by_the_salvage_crew_and_the_wrecks_vermin_its_master_in_the_captains_cabin() {
    let (mut crews, mut vermin) = (0, 0);
    for seed in [7, 4_242, 0x00c0_ffee, 91_919] {
        let room = hold(seed);
        let laid = Dungeon::forge(seed, dungeon::HOLD);
        assert!(is_hold(&laid));
        assert!(room.encounters.is_none(), "no Elite Dungeon's seals or Court");
        assert!(room.run.as_ref().is_some_and(|run| run.derelict), "its cache pays a derelict's");
        let end = &room.garrison[0];
        assert_eq!(end.members.iter().map(|member| (member.0, member.1)).collect::<Vec<_>>(), [MASTER]);
        let cabin = &laid.rooms[laid.end()];
        assert_eq!(cabin.role, "captains-cabin");
        assert_eq!(laid.room_at(laid.cell_at(end.at)), Some(laid.end()), "the master waits in the captain's cabin");
        for post in &room.garrison[1..] {
            for &(number, rank, ..) in &post.members {
                let crew = SALVAGE_CREW.contains(&(number, rank));
                let wild = [GIANT_RAT, GIANT_SPIDER].contains(&number);
                assert!(crew || wild, "{number} {rank:?}: the salvage crew or the wreck's rats and spiders");
                crews += usize::from(crew);
                vermin += usize::from(wild);
            }
        }
    }
    assert!(crews > 0 && vermin > 0, "{crews} of the crew and {vermin} vermin");
    assert_eq!(MASTER.1, Rank::Boss);
}

#[test]
fn a_derelicts_cache_pays_ship_materials_and_a_chart_one_time_in_three() {
    let mut room = hold(4_242);
    let player = room.join().expect("a room with space");
    let (mut charts, payments) = (0, 600);
    for _ in 0..payments {
        let before = room.players[&player].character.materials.ship;
        room.pay_hold(player, 10);
        let character = &mut room.players.get_mut(&player).expect("kept").character;
        assert_ne!(character.materials.ship, before, "the wreck's timber, canvas and iron every time");
        charts += character.charts.len();
        character.charts.clear();
        character.mail.clear();
        character.materials.ship = gear::ship::materials::ShipStock::default();
    }
    let rate = charts as f64 / f64::from(payments);
    assert!((DERELICT_CHART - 0.06..=DERELICT_CHART + 0.06).contains(&rate), "{rate} charts a cache");
}
