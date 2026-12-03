use super::*;
use naval::captain::{Temper, temper_for};
use naval::damage::State;
use naval::fight::CAPTAIN;
use naval::ranks::{Commission, GREY_TITHE, Rank};
use sailing::helm::WIND_RATED;

/// A flat sea under a rated wind from the south.
pub fn still() -> (land::sea::Swell, [f64; 2]) {
    (land::sea::Swell { waves: Vec::new(), ..land::sea::Swell::default() }, [0.0, -WIND_RATED])
}

/// The first seed whose ship of `commission` is bold or not, as asked.
pub fn seed_for(commission: Commission, bold: bool) -> u32 {
    let temper = |seed| matches!(temper_for(commission, seed), Temper::Bold);
    (1..).find(|&seed| temper(seed) == bold).unwrap_or(0)
}

/// A ship at sea of `commission`, numbered `id`, at `x` on the line y = 0, heading north.
pub fn at_sea(id: u32, commission: Commission, x: f64, bold: bool) -> Hostile {
    Hostile::standing(id, seed_for(commission, bold), commission, [x, 0.0], 0.0, bold)
}

/// A friendly ship of the traffic off its route, numbered `traffic` there, at `x` on the line y = 0, heading north in
/// a `hull`, bound north.
pub fn friend_at(traffic: u64, hull: sailing::HullKind, x: f64) -> Friendly {
    let sight_m = crate::sighting::SIGHT_LEAST_M;
    Friendly {
        traffic,
        hull,
        seed: 5,
        level: 0,
        sight_m,
        x,
        y: 0.0,
        heading: 0.0,
        to: [x, -100_000.0],
        lane: None,
        dark: false,
    }
}

/// A clash begun of `met`, its friendly ship then laid at `x` on the line y = 0: the clash brings it in close, and a
/// test of how far off each is sighted wants it farther.
fn begun_apart(met: (Hostile, Friendly), x: f64) -> Clash {
    let mut clash = Clash::begin(met, still(), &[], 0.0);
    if let Some(vessel) = clash.fight.ships.get_mut(&(CAPTAIN + 1)) {
        vessel.ship.x = x;
    }
    clash
}

#[test]
fn a_tithe_ship_and_a_friendly_ship_fight_where_the_fight_has_them_until_one_strikes_or_runs_and_the_rest_sail_on() {
    let elite = Commission { faction: GREY_TITHE, rank: Rank::Elite };
    let met = (at_sea(3, elite, 0.0, true), friend_at(9, sailing::HullKind::Sloop, 400.0));
    let mut clashes = vec![Clash::begin(met, still(), &[], 0.0)];
    let (mut hostiles, mut friendlies) = (Hostiles::default(), Friendlies::default());
    // A player between them, near enough that the fight stays at sea.
    let players = [[200.0, 0.0]];
    let mut ticks = 0;
    while !clashes.is_empty() && ticks < 20 * 60 * 60 {
        ticks += 1;
        let time = f64::from(ticks) / 60.0;
        step_clashes(&mut clashes, (&mut hostiles, &mut friendlies), &players, (&[], time));
        for clash in &clashes {
            for (shown, (id, _)) in clash.ships().zip(&clash.crews) {
                let ship = clash.fight.vessel(*id).map(|vessel| vessel.ship);
                assert_eq!(ship.map(|ship| [ship.x, ship.y, ship.heading]), Some([shown.x, shown.y, shown.heading]));
            }
            for (shown, (id, _)) in clash.friendlies().zip(&clash.friends) {
                let ship = clash.fight.vessel(*id).map(|vessel| vessel.ship);
                assert_eq!(ship.map(|ship| [ship.x, ship.y, ship.heading]), Some([shown.x, shown.y, shown.heading]));
            }
        }
        if ticks == 60 {
            let engaged = |clash: &Clash| {
                clash.fight.ships.values().filter_map(Vessel::command).all(|command| command.mind.mode == Mode::Engage)
            };
            assert!(clashes.iter().all(engaged), "the Tithe ship attacks, and the friendly ship fights back");
        }
    }
    assert!(clashes.is_empty(), "settled within twenty minutes");
    // The Tithe ship sails on only unstruck; the friendly ship whenever it is afloat.
    let on = (hostiles.sailing.len(), friendlies.sailing.len());
    assert!(on.0 <= 1 && on.1 <= 1 && on != (0, 0), "who sails on: {on:?}");
}

#[test]
fn a_friendly_ship_met_far_off_is_brought_in_close_to_the_tithe_ship_on_its_bearing() {
    let met = (
        at_sea(3, Commission { faction: GREY_TITHE, rank: Rank::Major }, 0.0, true),
        friend_at(9, sailing::HullKind::Sloop, 700.0),
    );
    let clash = Clash::begin(met, still(), &[], 0.0);
    let ship = |id| clash.fight.vessel(id).map(|vessel| [vessel.ship.x, vessel.ship.y]);
    assert_eq!(ship(CAPTAIN), Some([0.0, 0.0]), "the Tithe ship where it lay");
    assert_eq!(ship(CAPTAIN + 1), Some([naval::fight::CLOSE_IN_M, 0.0]), "the friendly ship 250 m east of it");
}

#[test]
fn the_friendly_ship_flies_the_players_flag_in_its_own_hull_a_major_at_the_tithe_ships_level() {
    let elite = Commission { faction: GREY_TITHE, rank: Rank::Elite };
    let tithe = Hostile { level: 27, ..at_sea(3, elite, 0.0, true) };
    let clash = Clash::begin((tithe, friend_at(9, sailing::HullKind::Brig, 400.0)), still(), &[], 0.0);
    let friendly = clash.fight.vessel(CAPTAIN + 1).expect("the friendly ship");
    assert_eq!(friendly.flag(), naval::shots::Flag::Player, "it flies the players' flag");
    let command = friendly.command().expect("a captain sails it");
    let commission = Commission { faction: naval::ranks::PLAYERS, rank: Rank::Major };
    assert_eq!((friendly.hull, command.mind.commission), (sailing::HullKind::Brig, commission));
    let strength = gear::power::foe_health_times(27);
    assert_eq!(friendly.damage.max_hull, commission.damage_in(sailing::HullKind::Brig, strength).max_hull, "level 27");
    assert_eq!(command.mind.temper, Temper::Bold, "it fights");
    let tithe = clash.fight.vessel(CAPTAIN).map(|vessel| vessel.damage.max_hull);
    assert_eq!(tithe, Some(elite.damage_at(strength).max_hull), "the Tithe ship's hull as its level raises it");
}

#[test]
fn the_one_who_strikes_leaves_the_sea_and_the_winner_sails_on_from_where_it_lies() {
    for (loser, sails_on) in [(CAPTAIN + 1, "the Tithe ship"), (CAPTAIN, "the friendly ship")] {
        let tithe = at_sea(3, Commission { faction: GREY_TITHE, rank: Rank::Elite }, 0.0, true);
        let mut clashes = vec![Clash::begin((tithe, friend_at(9, sailing::HullKind::Sloop, 400.0)), still(), &[], 0.0)];
        let (mut hostiles, mut friendlies) = (Hostiles::default(), Friendlies::default());
        let at_sea = (&mut hostiles, &mut friendlies);
        step_clashes(&mut clashes, at_sea, &[[0.0, 1_000.0]], (&[], 1.0 / 60.0));
        let Some(struck) = clashes[0].fight.ships.get_mut(&loser) else { panic!("the ship") };
        let hull = struck.damage.hull - struck.damage.max_hull * 0.1;
        let state = struck.damage.apply(naval::damage::Hurt { hull, sail: 0.0, crew: 0.0, fire: false }, 0.0, 0.0);
        assert_eq!(state, Some(State::Struck));
        let at_sea = (&mut hostiles, &mut friendlies);
        step_clashes(&mut clashes, at_sea, &[[0.0, 1_000.0]], (&[], 2.0 / 60.0));
        assert!(clashes.is_empty(), "nobody fights on");
        let sailing = (hostiles.sailing.iter().map(|ship| ship.id).collect(), friendlies.sailing.len());
        // A friendly ship still afloat sails on for its port, struck or not; a Tithe ship that struck leaves the sea.
        let wanted: (Vec<u32>, usize) = if loser == CAPTAIN { (vec![], 1) } else { (vec![3], 1) };
        assert_eq!(sailing, wanted, "{sails_on} sails on");
    }
}

#[test]
fn a_clash_no_player_is_near_leaves_the_sea_and_one_a_player_sights_by_either_ship_is_theirs() {
    let tithe = at_sea(3, Commission { faction: GREY_TITHE, rank: Rank::Major }, 0.0, true);
    let met = (tithe, friend_at(9, sailing::HullKind::Sloop, 400.0));
    let mut clashes = vec![begun_apart(met, 400.0)];
    let (mut hostiles, mut friendlies) = (Hostiles::default(), Friendlies::default());
    step_clashes(&mut clashes, (&mut hostiles, &mut friendlies), &[[5_900.0, 0.0]], (&[], 0.0));
    assert_eq!(clashes.len(), 1, "within 1.1 times its sight of a player, it stays");
    step_clashes(&mut clashes, (&mut hostiles, &mut friendlies), &[[6_000.0, 0.0]], (&[], 0.0));
    assert!(clashes.is_empty() && hostiles.sailing.is_empty(), "past it from every player, gone");
    assert!(friendlies.sailing.is_empty(), "the friendly ship with it");
    let mut clashes = vec![begun_apart(met, 400.0)];
    assert!(sighted(&mut clashes, [1_200.0, 0.0]).is_none(), "800 m from the nearest: out of sight");
    assert!(sighted(&mut clashes, [1_100.0, 0.0]).is_some_and(|clash| clash.fight.ships.len() == 2));
    assert!(clashes.is_empty(), "taken from the sea");
}

#[test]
fn a_clash_keeps_the_weather_it_began_in() {
    let minor = Commission { faction: GREY_TITHE, rank: Rank::Minor };
    let (swell, _) = still();
    let wind = [0.4, -2.0];
    let met = (at_sea(1, minor, 0.0, true), friend_at(2, sailing::HullKind::Sloop, 300.0));
    let mut clashes = vec![Clash::begin(met, (swell.clone(), wind), &[], 0.0)];
    let at_sea = (&mut Hostiles::default(), &mut Friendlies::default());
    step_clashes(&mut clashes, at_sea, &[[150.0, 0.0]], (&[], 1.0 / 60.0));
    assert_eq!((clashes[0].swell.bearing, clashes[0].wind), (swell.bearing, wind));
}

#[test]
fn a_friendly_ship_running_from_the_tithe_ship_that_attacked_her_puts_her_lanterns_out() {
    let elite = Commission { faction: GREY_TITHE, rank: Rank::Elite };
    let met = (at_sea(3, elite, 0.0, true), friend_at(9, sailing::HullKind::Sloop, 400.0));
    let mut clash = Clash::begin(met, still(), &[], 0.0);
    assert!(clash.friendlies().all(|ship| !ship.dark), "fighting back, she shows her lanterns");
    let friend = clash.friends()[0].0;
    if let Some(naval::fight::Sailor::Captain(command)) =
        clash.fight.ships.get_mut(&friend).map(|ship| &mut ship.sailor)
    {
        command.mind.mode = Mode::Flee;
    }
    assert!(clash.friendlies().all(|ship| ship.dark), "running, she puts them out");
}

#[test]
fn a_fight_is_told_the_daylight_where_it_lies_night_at_midnight_and_day_at_noon() {
    let elite = Commission { faction: GREY_TITHE, rank: Rank::Elite };
    let met = (at_sea(3, elite, 0.0, true), friend_at(9, sailing::HullKind::Sloop, 400.0));
    let mut fight = Clash::begin(met, still(), &[], 0.0).fight;
    let midnight = sky::clock::EPOCH_UNIX_MS / 1000.0;
    light_fight(&mut fight, midnight);
    assert!(naval::night::is_night(fight.daylight), "midnight");
    light_fight(&mut fight, midnight + sky::clock::DAY_S / 2.0);
    assert!(!naval::night::is_night(fight.daylight), "noon");
}

#[test]
fn by_night_a_player_joins_a_clash_only_within_sight_of_its_lanterns_and_by_day_from_750_m() {
    let tithe = at_sea(3, Commission { faction: GREY_TITHE, rank: Rank::Major }, 0.0, true);
    // The merchant lies 2 km east of the Tithe ship, so each is sighted alone.
    let met = (tithe, friend_at(9, sailing::HullKind::Sloop, 2_000.0));
    let joins = |at: [f64; 2], daylight: f64| {
        let mut clashes = vec![begun_apart(met, 2_000.0)];
        clashes[0].fight.daylight = daylight;
        sighted(&mut clashes, at).is_some()
    };
    assert!(joins([-219.0, 0.0], 0.0) && !joins([-221.0, 0.0], 0.0), "the Tithe ship dark: 220 m");
    assert!(joins([2_649.0, 0.0], 0.0) && !joins([2_651.0, 0.0], 0.0), "the merchant lit: 650 m");
    assert!(joins([-749.0, 0.0], 1.0) && joins([2_749.0, 0.0], 1.0), "by day each from 750 m");
    assert!(!joins([-751.0, 0.0], 1.0) && !joins([2_751.0, 0.0], 1.0), "and no farther");
}

#[test]
fn by_night_a_merchant_running_dark_is_joined_only_within_220_m() {
    let elite = Commission { faction: GREY_TITHE, rank: Rank::Elite };
    let met = (at_sea(3, elite, 0.0, true), friend_at(9, sailing::HullKind::Sloop, 2_000.0));
    let joins = |at: [f64; 2]| {
        let mut clashes = vec![begun_apart(met, 2_000.0)];
        clashes[0].fight.daylight = 0.0;
        let friend = clashes[0].friends()[0].0;
        if let Some(naval::fight::Sailor::Captain(command)) =
            clashes[0].fight.ships.get_mut(&friend).map(|ship| &mut ship.sailor)
        {
            command.mind.mode = Mode::Flee;
        }
        sighted(&mut clashes, at).is_some()
    };
    assert!(joins([2_219.0, 0.0]) && !joins([2_221.0, 0.0]), "running dark: 220 m");
}
