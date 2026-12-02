use crate::asks::{self, Asked, answer_code};
use crate::isle_spoils::{DIG_REACH, DIG_TICKS, HOARD};
use crate::{PlayerId, Room};
use ::foes::factions::GREY_TITHE;
use gear::Refusal;
use gear::charts::{Chart, Truth};
use isle::{Kind, Plan};
use movement::Terrain;

const AT: [f64; 2] = [412_345.5, 187_654.25];

fn plan(kind: Kind) -> Plan {
    let seed = (0..).find(|&seed| Kind::of(seed) == kind).unwrap_or(0);
    Plan::new(seed, "woodland").expect("woodland dresses islands")
}

fn stand_at(room: &mut Room, player: PlayerId, [x, y]: [f64; 2]) {
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, room.floor.height_at(x, y));
    room.set_fighter(player, there);
}

fn asked(room: &mut Room, player: PlayerId, ask: Asked) -> u8 {
    room.answer(player, ask);
    room.player(player).expect("in").answer
}

fn aurem(room: &Room, player: PlayerId) -> u32 {
    room.players[&player].character.materials.aurem
}

#[test]
fn a_storehouse_is_guarded_more_heavily_than_an_isle_at_its_gate_yard_and_beacon() {
    let plan = plan(Kind::Storehouse);
    let storehouse = Room::island(&plan, AT, Some(GREY_TITHE), Some((5, 9)), None);
    let ruin = Room::island(&self::plan(Kind::Ruin), AT, Some(GREY_TITHE), Some((5, 9)), None);
    assert!(storehouse.foes.len() > ruin.foes.len(), "{} against {}", storehouse.foes.len(), ruin.foes.len());
    let elites = storehouse.foes.values().filter(|foe| foe.brain.rank == ::foes::Rank::Elite).count();
    assert_eq!(elites, 1, "an Elite leads the gate's band");
    for post in &plan.sites.guards {
        let [x, y] = isle::placed(*post, AT);
        let near =
            storehouse.foes.values().filter(|foe| libm::hypot(foe.fighter.body.x - x, foe.fighter.body.y - y) <= 12.0);
        assert!(near.count() >= 3, "a band at each post");
    }
}

#[test]
fn the_hoard_stays_shut_while_its_guards_stand_and_opens_once_for_each_character() {
    let plan = plan(Kind::Storehouse);
    let mut room = Room::island(&plan, AT, Some(GREY_TITHE), Some((5, 9)), Some(0));
    let hoard = isle::placed(plan.sites.hoard.expect("a hoard"), AT);
    let player = room.join().expect("a room with space");
    // Stood in the storehouse's doorway side of the chest, inside its walls.
    let yard = plan.sites.yard.expect("a yard");
    let before = isle::placed(yard.point([0.0, 10.4]), AT);
    stand_at(&mut room, player, before);
    assert_eq!(asked(&mut room, player, Asked::OpenHoard), answer_code(Err(Refusal::HoardGuarded)));
    for post in &mut room.garrison {
        post.cleared_at = Some(1);
    }
    let poor = aurem(&room, player);
    stand_at(&mut room, player, [hoard[0] + 6.0, hoard[1]]);
    assert_eq!(asked(&mut room, player, Asked::OpenHoard), asks::OUT_OF_REACH, "too far off");
    stand_at(&mut room, player, before);
    assert_eq!(asked(&mut room, player, Asked::OpenHoard), 0);
    assert!(aurem(&room, player) > poor, "it pays Aurem");
    let character = &room.players[&player].character;
    assert!(character.materials.resource(0) >= 4, "and the island's resource");
    assert!(gear::ship::materials::ShipMaterial::ALL.iter().any(|&kind| character.materials.ship.of(kind) > 0));
    assert!(room.scavenged(player).contains(&HOARD), "kept by the storehouse's seed");
    // However many islands they scavenge after, it stays opened for them.
    for island in 0..40 {
        room.players.get_mut(&player).expect("in").character.scavenge(10_000 + island, 0);
    }
    assert_eq!(asked(&mut room, player, Asked::OpenHoard), answer_code(Err(Refusal::HoardOpened)), "40 islands on");
    assert_eq!(asked(&mut room, player, Asked::OpenHoard), answer_code(Err(Refusal::HoardOpened)));
    let other = room.join().expect("a room with space");
    stand_at(&mut room, other, before);
    assert_eq!(asked(&mut room, other, Asked::OpenHoard), 0, "another character has its own");
    let cove = Room::island(&self::plan(Kind::Cove), AT, None, None, None);
    assert!(cove.isle.as_ref().is_some_and(|isle| isle.hoard.is_none()), "only a storehouse keeps one");
}

/// A cove's room with one player standing at its cache holding a chart of it.
fn at_the_cache(truth: Truth) -> (Room, PlayerId, [f64; 2]) {
    let plan = plan(Kind::Cove);
    let mut room = Room::island(&plan, AT, None, Some((5, 9)), Some(0));
    let player = room.join().expect("a room with space");
    let cache = isle::placed(plan.sites.cache, AT);
    stand_at(&mut room, player, [cache[0] + DIG_REACH - 0.5, cache[1]]);
    let chart = Chart { seed: plan.seed, truth, at: Some([0, 0]) };
    room.players.get_mut(&player).expect("in").character.charts.push(chart);
    (room, player, cache)
}

fn dig_for(room: &mut Room, player: PlayerId, ticks: u64) -> u8 {
    let answer = asked(room, player, Asked::Dig);
    for _ in 0..ticks {
        room.tick();
    }
    answer
}

#[test]
fn e_held_three_seconds_at_the_mark_digs_the_cache_up_once_and_spends_the_chart() {
    let (mut room, player, _) = at_the_cache(Truth::True);
    let poor = aurem(&room, player);
    assert_eq!(dig_for(&mut room, player, DIG_TICKS / 2), 0);
    assert_eq!(room.players[&player].character.charts.len(), 1, "half dug, the chart is held");
    room.take_ask(player, Asked::StopGather);
    room.tick();
    assert_eq!(aurem(&room, player), poor, "let go of, nothing comes up");
    assert_eq!(dig_for(&mut room, player, DIG_TICKS + 2), 0);
    assert!(aurem(&room, player) > poor, "a chest comes up and pays");
    assert!(room.players[&player].character.charts.is_empty(), "the chart is spent");
    assert_eq!(asked(&mut room, player, Asked::Dig), answer_code(Err(Refusal::NoChart)), "dug once");
}

#[test]
fn a_wrong_charts_mound_holds_nothing_and_the_player_is_told() {
    let (mut room, player, _) = at_the_cache(Truth::NothingBuried);
    let poor = room.players[&player].character.materials.clone();
    dig_for(&mut room, player, DIG_TICKS + 2);
    assert_eq!(room.players[&player].character.materials, poor, "nothing buried");
    assert!(room.players[&player].character.charts.is_empty(), "the chart is spent all the same");
    assert_eq!(room.player(player).expect("in").answer, answer_code(Err(Refusal::NothingBuried)));
}

#[test]
fn only_a_chart_of_this_island_digs_and_only_at_its_mark() {
    let (mut room, player, cache) = at_the_cache(Truth::True);
    stand_at(&mut room, player, [cache[0] + DIG_REACH + 3.0, cache[1]]);
    assert_eq!(asked(&mut room, player, Asked::Dig), asks::OUT_OF_REACH, "away from the mound");
    room.players.get_mut(&player).expect("in").character.charts[0].seed ^= 1;
    stand_at(&mut room, player, cache);
    assert_eq!(asked(&mut room, player, Asked::Dig), answer_code(Err(Refusal::NoChart)), "another island's chart");
}

#[test]
fn a_coves_reef_wreck_always_holds_a_module() {
    let seed = (0..).find(|&seed| {
        Kind::of(seed) == Kind::Cove
            && Plan::new(seed, "woodland").is_some_and(|plan| plan.sites.wrecks.iter().any(|w| w.reef))
    });
    let plan = Plan::new(seed.expect("a reef"), "woodland").expect("a plan");
    let reef = plan.sites.wrecks.iter().position(|wreck| wreck.reef).expect("its reef");
    let at = isle::placed(plan.sites.wrecks[reef].at, AT);
    for tick in 0..6 {
        let mut room = Room::island(&plan, AT, None, Some((5, 9)), None);
        for _ in 0..tick {
            room.tick();
        }
        let player = room.join().expect("a room with space");
        stand_at(&mut room, player, [at[0] + 3.0, at[1]]);
        let wreck = u8::try_from(reef).expect("few wrecks");
        let before = room.players[&player].character.items.len() + room.players[&player].character.mail.len();
        assert_eq!(asked(&mut room, player, Asked::Scavenge { wreck }), 0, "waded out to");
        let after = room.players[&player].character.items.len() + room.players[&player].character.mail.len();
        assert_eq!(after, before + 1, "a module every time");
    }
}

#[test]
fn charts_are_found_at_their_rates_one_in_four_wrong_and_never_of_a_storehouse() {
    use crate::isle_charts::{CACHE_CHART, find_chart};
    let (mut found, mut no_island, mut nothing) = (0, 0, 0);
    for tick in 0..8_000 {
        let mut character = gear::Character::starting();
        let dice = gear::dice::Dice { seed: 99, tick, player: 3 };
        if !find_chart(&mut character, &dice, CACHE_CHART) {
            assert!(character.charts.is_empty());
            continue;
        }
        found += 1;
        let chart = character.charts[0];
        assert_ne!(Kind::of(chart.seed), Kind::Storehouse);
        assert_eq!(chart.at, None, "the sea sets where it marks");
        no_island += usize::from(chart.truth == Truth::NoIsland);
        nothing += usize::from(chart.truth == Truth::NothingBuried);
    }
    assert!((1_850..2_150).contains(&found), "{found} charts in 8000 caches");
    assert!((180..320).contains(&no_island) && (180..320).contains(&nothing), "{no_island} and {nothing} wrong");
}

#[test]
fn a_fourth_chart_goes_to_the_mail_and_comes_out_once_one_is_spent() {
    let mut character = gear::Character::starting();
    for seed in 1..=4 {
        character.take_chart(Chart { seed, truth: Truth::True, at: None });
    }
    assert_eq!(character.charts.len(), gear::charts::CHARTS_MOST);
    assert_eq!(character.mail.iter().filter(|letter| letter.chart.is_some()).count(), 1, "the fourth is posted");
    character.spend_chart(1);
    let letter = character.mail[0].id;
    let here = gear::Here { social: true, day: 0, pledge: 0, rank: 0, week: 0 };
    assert!(
        character
            .ask(gear::Ask::TakeLetter { letter }, here, &gear::dice::Dice { seed: 1, tick: 1, player: 1 })
            .is_ok()
    );
    assert!(character.chart_of(4).is_some(), "taken from the mail");
}
