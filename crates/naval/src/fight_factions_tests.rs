use super::*;
use crate::arms::Side;
use crate::captain::{Mode, Temper};
use crate::damage::Hurt;
use crate::gunnery::reload_seconds;
use crate::guns::SWIVEL;
use crate::ranks::Commission;
use crate::ranks::{GREY_TITHE, PLAYERS, Rank};
use crate::shots::ShotEvent;
use sailing::ship::FULL_SAIL;
use sailing::waters::Spot;

/// Deep, still water everywhere.
struct Open;

impl Waters for Open {
    fn at(&self, _x: f64, _y: f64, _time: f64) -> Spot {
        Spot { bed: -50.0, surface: Some(0.0) }
    }
}

const WIND: [f64; 2] = [1.5, 0.0];
const FIRST: ShipId = 1;
const SECOND: ShipId = 2;

fn sloop_at(x: f64, y: f64) -> Ship {
    Ship { x, y, heading: 0.0, ahead: 0.0, abeam: 0.0, turn: 0.0, sail_way: 0.0, rung: FULL_SAIL }
}

/// Two captains 400 m apart abeam, both heading north under sail and bold: the first of `first`, the second of
/// `second`.
fn two_captains(first: Commission, second: Commission) -> Fight {
    let mut fight = Fight::new(5);
    fight.enlist(FIRST, sloop_at(0.0, 0.0), first, 11, &Open, 0.0);
    fight.enlist(SECOND, sloop_at(400.0, 0.0), second, 12, &Open, 0.0);
    for vessel in fight.ships.values_mut() {
        if let Sailor::Captain(command) = &mut vessel.sailor {
            command.mind.temper = Temper::Bold;
        }
    }
    fight
}

fn command(fight: &Fight, id: ShipId) -> &Command {
    fight.vessel(id).and_then(Vessel::command).unwrap_or_else(|| panic!("a captain sails ship {id}"))
}

fn tick(fight: &mut Fight) -> Vec<Event> {
    let time = fight.clock;
    fight.step(&[], &Open, &|_| WIND, time)
}

fn elite(faction: u8) -> Commission {
    Commission { faction, rank: Rank::Elite }
}

#[test]
fn a_tithe_captain_and_a_friendly_captain_take_each_other_on_and_trade_broadsides_with_no_player_near() {
    let mut fight = two_captains(elite(GREY_TITHE), elite(PLAYERS));
    tick(&mut fight);
    for (id, other) in [(FIRST, SECOND), (SECOND, FIRST)] {
        let mind = &command(&fight, id).mind;
        assert_eq!((mind.target(), mind.mode), (Some(other), Mode::Engage), "ship {id} marks the other faction's");
    }
    let mut struck = [false; 2];
    for _ in 0..180 * 60 {
        for event in tick(&mut fight) {
            if let Event::Shot(ShotEvent::Hit { shooter, target, .. }) = event {
                struck[usize::from(target == FIRST)] |= shooter != target;
            }
        }
        if struck == [true; 2] {
            break;
        }
    }
    assert_eq!(struck, [true; 2], "each strikes the other within three minutes");
}

#[test]
fn a_captain_of_the_players_side_flies_their_flag_is_bold_and_fights_the_tithe_beside_their_sloop() {
    let friendly = Commission { faction: PLAYERS, rank: Rank::Major };
    assert!(
        (0..64).all(|seed| crate::captain::temper_for(friendly, seed) == Temper::Bold),
        "it fights, whatever its seed"
    );
    // Two Majors fight it out, and whoever's guns tell first strikes the other: so over a dozen fights.
    let mut struck_by_friend = 0;
    for seed in 1..=12u32 {
        let mut fight = Fight::new(seed);
        fight.enlist(FIRST, sloop_at(0.0, 0.0), friendly, 11 + seed, &Open, 0.0);
        let tithe = Commission { faction: GREY_TITHE, rank: Rank::Major };
        fight.enlist(SECOND, sloop_at(400.0, 0.0), tithe, 12 + seed, &Open, 0.0);
        for vessel in fight.ships.values_mut() {
            if let Sailor::Captain(command) = &mut vessel.sailor {
                command.mind.temper = Temper::Bold;
            }
        }
        fight.put_to_sea(PLAYER, Ship { rung: 0, ..sloop_at(-300.0, 0.0) }, &Open, 0.0);
        assert_eq!(fight.vessel(FIRST).map(Vessel::flag), Some(Flag::Player), "it flies the players' flag");
        tick(&mut fight);
        assert_eq!(command(&fight, FIRST).mind.target(), Some(SECOND), "it marks the Tithe's ship, never the Sloop");
        let mut struck = false;
        for _ in 0..180 * 60 {
            for event in tick(&mut fight) {
                if let Event::Shot(ShotEvent::Hit { shooter, target, .. }) = event {
                    assert!(!(shooter == FIRST && target == PLAYER), "its balls never strike the players' Sloop");
                    struck |= shooter == FIRST && target == SECOND;
                }
            }
        }
        struck_by_friend += u32::from(struck);
    }
    assert!(struck_by_friend >= 8, "it strikes the Tithe's ship in {struck_by_friend} of 12 fights");
}

#[test]
fn a_captain_enlisted_in_another_hull_than_its_ranks_fights_in_it_at_its_rank() {
    let friendly = Commission { faction: PLAYERS, rank: Rank::Major };
    let mut fight = Fight::new(5);
    fight.enlist_in(FIRST, sloop_at(0.0, 0.0), (friendly, HullKind::Schooner), 11, &Open, 0.0);
    fight.raise(FIRST, 2.0);
    let Some(vessel) = fight.vessel(FIRST) else { panic!("it is at sea") };
    let built = friendly.build_in(HullKind::Schooner, 2.0);
    assert_eq!(
        (vessel.hull, vessel.damage.max_hull, built.name),
        (HullKind::Schooner, built.hull, "Merchant Schooner")
    );
    assert_eq!(command(&fight, FIRST).mind.build, built, "its captain reckons by the hull it sails");
    let major_sloop = Commission { faction: PLAYERS, rank: Rank::Major }.build_at(2.0).hull;
    assert!(built.hull > major_sloop, "a Major's hull, as big as a Schooner's makes it");
}

#[test]
fn two_captains_of_one_faction_never_take_each_other_on() {
    for faction in [GREY_TITHE, PLAYERS] {
        let mut fight = two_captains(elite(faction), elite(faction));
        // A player far off keeps them in the fight, out of their sight.
        fight.put_to_sea(9, Ship { y: 1_600.0, rung: 0, ..sloop_at(200.0, 0.0) }, &Open, 0.0);
        for _ in 0..30 * 60 {
            let events = tick(&mut fight);
            assert!(!events.iter().any(|event| matches!(event, Event::Shot(ShotEvent::Hit { .. }))));
            for id in [FIRST, SECOND] {
                let mind = &command(&fight, id).mind;
                assert_eq!((mind.target(), mind.mode), (None, Mode::Cruise), "faction {faction}, ship {id}");
            }
        }
    }
}

#[test]
fn its_rank_sets_its_hull_arms_its_volley_and_paces_its_reload() {
    for rank in Rank::ALL {
        let fight = two_captains(Commission { faction: GREY_TITHE, rank }, elite(PLAYERS));
        let hull = fight.vessel(FIRST).map(|vessel| vessel.damage.max_hull);
        let exposed = crate::ranks::hull_exposure(rank.hull());
        assert_eq!(hull, Some((264.0 * rank.scale().hull * exposed).round()), "{rank:?}");
    }
    let minor = Commission { faction: GREY_TITHE, rank: Rank::Minor };
    let mut fight = two_captains(minor, elite(PLAYERS));
    for _ in 0..180 * 60 {
        tick(&mut fight);
        let Some(ball) = fight.balls.iter().find(|ball| ball.shooter == FIRST) else { continue };
        assert_eq!(ball.flag, Flag::Faction(GREY_TITHE));
        assert_eq!([ball.gun.hull, ball.gun.yaw_spread_deg], [SWIVEL.hull * 0.9, SWIVEL.yaw_spread_deg * 1.3]);
        let Some(vessel) = fight.vessel(FIRST) else { panic!("it fired") };
        let crew_share = vessel.damage.crew_share();
        let left =
            [Side::Port, Side::Starboard, Side::Bow].map(|side| vessel.guns.left(side)).into_iter().fold(0.0, f64::max);
        assert_eq!(left, reload_seconds(&SWIVEL, crew_share, true) * 1.2, "a Minor's reload is 1.2 times");
        return;
    }
    panic!("the Minor never fired");
}

/// A bold captain of `rank` hulled down to `share` of its hull, a player's Sloop 200 m off its beam: its state, and
/// its mode after a tick.
fn hulled(rank: Rank, share: f64) -> (State, Mode) {
    let mut fight = Fight::new(5);
    fight.put_to_sea(PLAYER, Ship { rung: 0, ..sloop_at(200.0, 0.0) }, &Open, 0.0);
    fight.enlist(FIRST, sloop_at(0.0, 0.0), Commission { faction: GREY_TITHE, rank }, 11, &Open, 0.0);
    let Some(vessel) = fight.ships.get_mut(&FIRST) else { panic!("its ship") };
    if let Sailor::Captain(command) = &mut vessel.sailor {
        command.mind.temper = Temper::Bold;
    }
    let hull = vessel.damage.max_hull - (vessel.damage.max_hull * share).floor();
    vessel.damage.apply(Hurt { hull, sail: 0.0, crew: 0.0, fire: false }, 0.0, 0.0);
    tick(&mut fight);
    let Some(vessel) = fight.vessel(FIRST) else { panic!("its ship") };
    (vessel.damage.state, command(&fight, FIRST).mind.mode)
}

#[test]
fn each_rank_runs_and_strikes_at_its_own_share_of_its_hull() {
    let (afloat, struck) = (State::Afloat, State::Struck);
    let table = [
        (Rank::Major, 0.26, (afloat, Mode::Flee)),
        (Rank::Major, 0.24, (struck, Mode::Struck)),
        (Rank::Elite, 0.21, (afloat, Mode::Flee)),
        (Rank::Elite, 0.19, (struck, Mode::Struck)),
        (Rank::Miniboss, 0.16, (afloat, Mode::Engage)),
        (Rank::Miniboss, 0.14, (afloat, Mode::Flee)),
        (Rank::Miniboss, 0.09, (struck, Mode::Struck)),
        (Rank::Boss, 0.06, (afloat, Mode::Engage)),
        (Rank::Boss, 0.04, (struck, Mode::Struck)),
    ];
    for (rank, share, wanted) in table {
        assert_eq!(hulled(rank, share), wanted, "{rank:?} at {share}");
    }
}

/// The first captain of a fight with its commission changed to `commission`, nothing else.
fn recommissioned(fight: &Fight, commission: Commission) -> Fight {
    let mut changed = fight.clone();
    if let Some(Sailor::Captain(command)) = changed.ships.get_mut(&FIRST).map(|vessel| &mut vessel.sailor) {
        command.mind.commission = commission;
    }
    changed
}

#[test]
fn a_captain_sizes_up_another_by_its_whole_rank_its_guns_and_reload_too() {
    let fight = two_captains(Commission { faction: GREY_TITHE, rank: Rank::Boss }, elite(PLAYERS));
    let major = recommissioned(&fight, Commission { faction: GREY_TITHE, rank: Rank::Major });
    let reckoned = |fight: &Fight| fight.sightings(SECOND).iter().find(|seen| seen.id == FIRST).map(|seen| seen.power);
    let (Some(boss), Some(major)) = (reckoned(&fight), reckoned(&major)) else { panic!("it sees the other") };
    let scale = Rank::Boss.scale();
    assert_eq!((boss.might, boss.reload), (scale.might, scale.reload));
    assert_eq!(boss.hull_hp, major.hull_hp, "one hull, told apart by its guns alone");
    assert!(
        crate::captain::odds::odds(&boss, &major, [&crate::arms::SLOOP_ARMS, &crate::arms::SLOOP_ARMS]) > 1.0,
        "a Boss's guns outgun a Major's"
    );
}

#[test]
fn the_fights_fingerprint_holds_each_captains_commission_and_strike_share() {
    let fight = two_captains(elite(GREY_TITHE), elite(PLAYERS));
    let other_faction = recommissioned(&fight, elite(PLAYERS));
    let other_rank = recommissioned(&fight, Commission { faction: GREY_TITHE, rank: Rank::Boss });
    let mut other_strike = fight.clone();
    if let Some(vessel) = other_strike.ships.get_mut(&FIRST) {
        vessel.damage.struck_at = 0.5;
    }
    for (changed, what) in [(other_faction, "faction"), (other_rank, "rank"), (other_strike, "strike share")] {
        assert_ne!(changed.numbers(), fight.numbers(), "its {what}");
    }
}

/// Ticks a fight until a captain is no longer afloat, ten minutes at most: the one who is not, and its hull's share.
fn fought_out(fight: &mut Fight) -> Option<(ShipId, f64)> {
    for _ in 0..10 * 60 * 60 {
        tick(fight);
        let mut beaten = fight.ships.iter().filter(|(_, vessel)| vessel.damage.state != State::Afloat);
        if let Some((id, vessel)) = beaten.next() {
            return Some((*id, vessel.damage.hull_share()));
        }
    }
    None
}

#[test]
fn its_men_are_as_many_as_its_hull_makes_them_so_a_boss_outlasts_a_minor() {
    for rank in Rank::ALL {
        let build = Commission { faction: GREY_TITHE, rank }.build();
        assert_eq!(build.crew, (10.0 * rank.scale().hull * crate::ranks::exposure(rank.hull())).round(), "{rank:?}");
    }
    let (boss, minor) = (Rank::Boss, Rank::Minor);
    for (first, second, beaten) in [(boss, minor, SECOND), (minor, boss, FIRST)] {
        let mut fight = two_captains(
            Commission { faction: GREY_TITHE, rank: first },
            Commission { faction: PLAYERS, rank: second },
        );
        let (struck, share) = fought_out(&mut fight).expect("one gives in within ten minutes");
        assert_eq!(struck, beaten, "the Minor gives in, at {share:.2} of its hull");
        let Some(other) = fight.vessel(FIRST + SECOND - beaten) else { panic!("the Boss") };
        assert!(other.damage.fighting() && other.damage.crew_share() > 0.5, "the Boss fights on, its men mostly whole");
    }
}

#[test]
fn a_captain_of_a_higher_rank_runs_down_a_wary_one_sailing_away_at_the_same_point_of_sail() {
    // A Boss, and 400 m abeam a wary Minor cruising off south-east: at one pace, the Boss sailed beside it and gave
    // up; its rank's way brings it up.
    let mut fight = Fight::new(5);
    fight.enlist(FIRST, sloop_at(0.0, 0.0), Commission { faction: GREY_TITHE, rank: Rank::Boss }, 11, &Open, 0.0);
    let away = Ship { heading: 141f64.to_radians(), ..sloop_at(400.0, 0.0) };
    fight.enlist(SECOND, away, Commission { faction: PLAYERS, rank: Rank::Minor }, 12, &Open, 0.0);
    if let Some(Sailor::Captain(command)) = fight.ships.get_mut(&SECOND).map(|vessel| &mut vessel.sailor) {
        command.mind.temper = Temper::Wary;
    }
    for _ in 0..10 * 60 * 60 {
        let hit = tick(&mut fight)
            .into_iter()
            .any(|event| matches!(event, Event::Shot(ShotEvent::Hit { shooter: FIRST, target: SECOND, .. })));
        if hit {
            return;
        }
    }
    panic!("the Boss never brought its guns to bear");
}

#[test]
fn a_captain_of_each_rank_sails_and_fights_in_its_ranks_hull() {
    for rank in Rank::ALL {
        let fight = two_captains(Commission { faction: GREY_TITHE, rank }, elite(PLAYERS));
        let Some(vessel) = fight.vessel(FIRST) else { panic!("it is at sea") };
        assert_eq!(vessel.hull, rank.hull(), "{rank:?}");
        assert_eq!(vessel.arms(), crate::arms::arms_of(rank.hull()));
        let target = crate::laying::Sighted::of(FIRST, vessel).target();
        assert_eq!(target.rig.len(), rank.hull().hull().sails.len(), "{rank:?}: a ball meets each of its sails");
        let seen = fight.sightings(SECOND).into_iter().find(|seen| seen.id == FIRST).map(|seen| seen.hull);
        assert_eq!(seen, Some(rank.hull()), "the other captain sees its hull");
    }
}

#[test]
fn a_volley_from_any_hull_of_one_rank_throws_the_same_broadside() {
    // Each rank's captain fights a Major: its first volley's balls, every gun of its side, weigh its rank's Sloop's
    // (each ball's harm by its share of the broadside).
    for rank in Rank::ALL {
        let mut fight =
            two_captains(Commission { faction: GREY_TITHE, rank }, Commission { faction: PLAYERS, rank: Rank::Major });
        let guns = crate::arms::arms_of(rank.hull()).port.len();
        let volley = (0..180 * 60).find_map(|_| {
            tick(&mut fight);
            let balls: Vec<_> = fight.balls.iter().filter(|ball| ball.shooter == FIRST).collect();
            (!balls.is_empty()).then(|| balls.iter().map(|ball| ball.gun.hull * ball.gun.share).collect::<Vec<f64>>())
        });
        let Some(volley) = volley else { panic!("the {rank:?} never fired") };
        assert_eq!(volley.len(), guns, "{rank:?}: a ball from every gun of its side");
        let whole: f64 = volley.iter().sum();
        let sloops = 3.0 * SWIVEL.hull * rank.scale().might;
        assert!((whole - sloops).abs() < 1e-9, "{rank:?}: {whole} against its rank's Sloop's {sloops}");
    }
}

#[test]
fn a_friendly_captain_that_strikes_leaves_the_fight_at_once_and_is_never_held_or_scuttled() {
    let friendly = Commission { faction: PLAYERS, rank: Rank::Major };
    let mut fight = two_captains(friendly, Commission { faction: GREY_TITHE, rank: Rank::Major });
    fight.put_to_sea(PLAYER, Ship { rung: 0, ..sloop_at(-300.0, 0.0) }, &Open, 0.0);
    tick(&mut fight);
    let Some(vessel) = fight.ships.get_mut(&FIRST) else { panic!("the friendly ship") };
    let hull = vessel.damage.max_hull * 0.95;
    vessel.damage.apply(Hurt { hull, sail: 0.0, crew: 0.0, fire: false }, fight.clock, 0.0);
    let events = tick(&mut fight);
    assert!(events.contains(&Event::Gone { ship: FIRST, end: End::Gone }), "it sails off: {events:?}");
    let left = fight.vessel(FIRST).map(|vessel| vessel.damage.state);
    assert_eq!(left, Some(State::Struck), "afloat, its colours down");
    for _ in 0..(STRUCK_HOLD_S as usize + 5) * 60 {
        let events = tick(&mut fight);
        assert!(!events.iter().any(|event| matches!(event, Event::Gone { ship: FIRST, .. })), "never scuttled");
    }
}

#[test]
fn a_friendly_captain_beside_a_hurt_players_ship_never_stops_its_hands_mending_it() {
    let mut fight = Fight::new(5);
    fight.put_to_sea(PLAYER, Ship { rung: 0, ..sloop_at(0.0, 0.0) }, &Open, 0.0);
    fight.enlist(FIRST, sloop_at(300.0, 0.0), Commission { faction: PLAYERS, rank: Rank::Major }, 11, &Open, 0.0);
    // A Tithe ship 1.5 km off keeps the friendly captain in the fight, too far to stop the mending itself.
    fight.enlist(SECOND, sloop_at(0.0, 1_500.0), Commission { faction: GREY_TITHE, rank: Rank::Major }, 12, &Open, 0.0);
    let Some(player) = fight.ships.get_mut(&PLAYER) else { panic!("the player's ship") };
    player.damage.apply(Hurt { hull: 200.0, sail: 0.0, crew: 0.0, fire: false }, 0.0, 0.0);
    let hurt = player.damage.hull;
    for _ in 0..60 * 20 {
        tick(&mut fight);
    }
    assert!(fight.vessel(FIRST).is_some_and(Vessel::in_fight), "the friendly captain still fights");
    assert!(fight.vessel(PLAYER).is_some_and(|vessel| vessel.damage.hull > hurt), "its hands mend it");
}
