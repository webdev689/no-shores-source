use super::*;
use sailing::HullKind;
use sailing::pose::Pose;
use sailing::ship::Ship;

fn ship_at(heading: f64) -> Ship {
    Ship { x: 100.0, y: 200.0, heading, ahead: 0.0, abeam: 0.0, turn: 0.0, sail_way: 0.0, rung: 0 }
}

const LEVEL: Pose = Pose { heave: 0.5, pitch: 0.0, roll: 0.0, aground: false };

#[test]
fn a_look_picks_its_battery_by_its_bearing_the_bow_within_35_degrees_the_stern_from_140() {
    assert_eq!(side_for_bearing(20.0), Some(Side::Bow));
    assert_eq!(side_for_bearing(-35.0), Some(Side::Bow));
    assert_eq!(side_for_bearing(36.0), Some(Side::Starboard));
    assert_eq!(side_for_bearing(60.0), Some(Side::Starboard));
    assert_eq!(side_for_bearing(-100.0), Some(Side::Port));
    assert_eq!(side_for_bearing(139.0), Some(Side::Starboard));
    assert_eq!(side_for_bearing(-140.0), Some(Side::Stern));
    assert_eq!(side_for_bearing(150.0), Some(Side::Stern));
    assert_eq!(side_for_bearing(180.0), Some(Side::Stern));
    assert_eq!(side_for_bearing(f64::NAN), None);
}

#[test]
fn every_hull_carries_a_bow_battery_forward_on_its_stem_and_a_barrel_mouth_past_its_stern() {
    for hull in HullKind::ALL {
        let arms = arms_of(hull);
        let (bow, stern) = (arms.battery(Side::Bow), arms.battery(Side::Stern));
        let broadside = arms.battery(Side::Port);
        let forward = broadside.iter().map(|mouth| mouth[0]).fold(f64::MIN, f64::max);
        let aft = broadside.iter().map(|mouth| mouth[0]).fold(f64::MAX, f64::min);
        assert!(!bow.is_empty() && bow.iter().all(|mouth| mouth[0] > forward), "{hull:?}: {bow:?}");
        assert!(stern.len() == 1 && stern[0][0] < aft && stern[0][1] == 0.0, "{hull:?}: {stern:?}");
        assert!((arms.gun_share(Side::Bow) - 1.0).abs() < 1e-12, "{hull:?}: a bow gun throws a whole ball");
    }
    assert_eq!(arms_of(HullKind::Sloop).battery(Side::Bow).len(), 1);
    assert_eq!(arms_of(HullKind::Frigate).battery(Side::Bow).len(), 2);
}

#[test]
fn a_battery_is_its_sides_three_mouths_fore_to_aft() {
    let port = SLOOP_ARMS.battery(Side::Port);
    let starboard = SLOOP_ARMS.battery(Side::Starboard);
    assert!(port.iter().all(|mouth| mouth[1] < 0.0) && starboard.iter().all(|mouth| mouth[1] > 0.0));
    assert!(port[0][0] > port[1][0] && port[1][0] > port[2][0]);
}

#[test]
fn its_frame_turns_with_its_heading_and_rides_its_heave() {
    // Heading east (a quarter turn), its bow points east and its starboard south.
    let east = std::f64::consts::FRAC_PI_2;
    let bow = posed(&ship_at(east), &LEVEL, [2.0, 0.0, 0.0]);
    assert!((bow[0] - 102.0).abs() < 1e-12 && (bow[1] - 200.0).abs() < 1e-12 && bow[2] == 0.5);
    let starboard = posed(&ship_at(east), &LEVEL, [0.0, 1.0, 1.0]);
    assert!((starboard[0] - 100.0).abs() < 1e-12 && (starboard[1] - 201.0).abs() < 1e-12 && starboard[2] == 1.5);
}

#[test]
fn its_heel_lowers_its_starboard_side_and_its_rise_lifts_its_bow() {
    let heeled = Pose { roll: 0.1, ..LEVEL };
    let low = posed(&ship_at(0.0), &heeled, [0.0, 1.1, 0.77]);
    let high = posed(&ship_at(0.0), &heeled, [0.0, -1.1, 0.77]);
    assert!(low[2] < high[2]);
    let rising = Pose { pitch: 0.1, ..LEVEL };
    assert!(posed(&ship_at(0.0), &rising, [3.0, 0.0, 0.0])[2] > posed(&ship_at(0.0), &rising, [-3.0, 0.0, 0.0])[2]);
}

#[test]
fn its_hull_box_turns_and_heels_with_it() {
    let block = hull_block(&ship_at(0.0), &LEVEL, &SLOOP_ARMS);
    // Heading north, its bow axis is north (0, -1, 0) and its box is centred between its ends.
    assert!((block.axes[0][1] + 1.0).abs() < 1e-12);
    let middle = (SLOOP_ARMS.hull[0][0] + SLOOP_ARMS.hull[1][0]) / 2.0;
    assert!((block.centre[1] - (200.0 - middle)).abs() < 1e-12);
    assert!((block.half[2] - (SLOOP_ARMS.hull[1][2] - SLOOP_ARMS.hull[0][2]) / 2.0).abs() < 1e-12);
    assert_eq!(sail_blocks(&ship_at(0.0), &LEVEL, &SLOOP_ARMS).len(), 2);
}

#[test]
fn each_hulls_batteries_run_fore_to_aft_along_its_sides() {
    let guns = [(HullKind::Sloop, 3), (HullKind::Schooner, 5), (HullKind::Brig, 7), (HullKind::Frigate, 10)];
    for (kind, a_side) in guns {
        let arms = arms_of(kind);
        for side in Side::BOTH {
            let battery = arms.battery(side);
            assert_eq!(battery.len(), a_side, "{kind:?} {side:?}");
            assert!(battery.iter().all(|mouth| mouth[1] * side.sign() > 0.0), "{kind:?}: along its {side:?} side");
            assert!(battery.windows(2).all(|pair| pair[0][0] > pair[1][0]), "{kind:?}: fore to aft");
        }
        let [low, high] = arms.hull;
        assert!(low[0] < 0.0 && high[0] > 0.0 && low[2] < 0.0 && high[2] > 0.0, "{kind:?}'s box about its middle");
        assert_eq!(arms.sails.len(), kind.hull().sails.len(), "{kind:?}: a box for every sail");
        assert_eq!(sail_blocks(&ship_at(0.0), &LEVEL, arms).len(), arms.sails.len());
    }
    // The Frigate's guns alternate between its two gun decks.
    let decks: Vec<bool> = FRIGATE_ARMS.port.iter().map(|mouth| mouth[2] > 2.5).collect();
    assert!(decks.windows(2).all(|pair| pair[0] != pair[1]), "{decks:?}");
}

#[test]
fn a_sides_broadside_weighs_the_sloops_whatever_its_hull() {
    use crate::gunnery::lay;
    use crate::guns::{Gun, SWIVEL, Shot, loaded};
    for shot in Shot::CYCLE {
        let sloops = loaded(&SWIVEL, shot);
        for kind in HullKind::ALL {
            for side in Side::BOTH {
                let laid = lay(&ship_at(0.0), &LEVEL, arms_of(kind), side, shot, 100.0, None);
                let guns = laid.mouths.len() as f64;
                assert_eq!(laid.mouths.len(), arms_of(kind).battery(side).len());
                // Each ball is the Sloop's, taking a share of the Sloop's broadside: the side's shares make its three.
                assert!((laid.gun.share * guns - 3.0).abs() < 1e-12, "{kind:?} {shot:?}");
                assert_eq!(Gun { share: 1.0, ..laid.gun }, sloops, "{kind:?} {shot:?}");
            }
        }
    }
    assert_eq!(SLOOP_ARMS.gun_share(Side::Port), 1.0, "the Sloop's guns throw what they always did");
}
