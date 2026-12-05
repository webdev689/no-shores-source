//! Fishing with the rod: a cast taken at a pool or a pile of Bog Pearl within reach, at a forest block's pond and a
//! dungeon's water landmark from beside them, and at the sea off a shore, refused elsewhere and as any node is; the
//! bite rolled by the room; a fish landed paid as a clean gather of Fishing, its Bog Pearl and XP by the skill's rules
//! and the full bag's; nothing for a bite missed, a hook slipped or a line put away.

use super::{NO_WATER, ROD_HELD, ROD_PUT_AWAY, STRAY_M, sea_under};
use crate::asks::{FALLEN, FIGHTING, MOUNTED, OUT_OF_REACH, STOCK_FULL};
use crate::gather::MaterialNode;
use crate::gather::act_tests::{stand, xp};
use crate::{Input, PlayerId, Room, Standing};
use combat::CombatInput;
use combat::arms::Stroke;
use fishing::{Ended, Phase};
use gear::catalogue::catalogue;
use gear::character::{STOCK_MOST, Stuff};
use gear::skills::{Skill, Worked, gather_xp, yielded};
use movement::{Controls, Terrain};

/// Bog Pearl's place in the catalogue.
fn bog_pearl() -> usize {
    catalogue().resource_index("bog_pearl").expect("Bog Pearl")
}

/// A player's angling, driven an input at a time with the arms they ask to hold; `calm` clears the foes before each
/// tick.
struct Angler {
    room: Room,
    player: PlayerId,
    sequence: u32,
    calm: bool,
    arms: u32,
}

impl Angler {
    /// A pile of Bog Pearl at (0, 1.5) on open ground and a player beside it.
    fn at_pile() -> Self {
        let mut room = Room::new(Vec::new(), (0.0, 0.0));
        let pile = u8::try_from(bog_pearl()).expect("few");
        room.furnish(None, vec![MaterialNode::of_resource([0.0, 1.5, 0.0], pile)]);
        let player = room.join().expect("a room with space");
        stand(&mut room, player, [0.0, 0.0]);
        Angler { room, player, sequence: 0, calm: false, arms: 0 }
    }

    /// One input with the rod's buttons, the look along `yaw_deg` (degrees clockwise from north), the attack pressed
    /// or not; then a tick.
    fn input(&mut self, rod: u8, yaw_deg: f64, attack: bool) {
        self.sequence += 1;
        let controls = Controls { yaw: yaw_deg.to_radians(), ..Controls::default() };
        let combat = CombatInput { attack: attack.then_some(Stroke::Down), ..CombatInput::default() };
        let intent = combat::Intent { controls, combat };
        let (sequence, seen, arms) = (self.sequence, self.room.clock(), self.arms);
        let input = Input { sequence, intent, seen, rod, arms, ..Input::default() };
        self.room.input(self.player, input).expect("taken");
        if self.calm {
            self.room.foes.clear();
        }
        self.room.tick();
    }

    fn act(&self) -> Option<&fishing::Act> {
        self.room.line_of(self.player).map(|angling| &angling.act)
    }

    fn answer(&self) -> u8 {
        self.room.player(self.player).expect("in").answer
    }

    /// Holds Use a second looking along `yaw_deg` and lets go: the cast. Answers the room's answer.
    fn cast(&mut self, yaw_deg: f64) -> u8 {
        for _ in 0..60 {
            self.input(ROD_HELD, yaw_deg, false);
        }
        self.input(0, yaw_deg, false);
        self.answer()
    }

    /// Waits for the bite, idle, past the cast's flight.
    fn wait_for_bite(&mut self, yaw_deg: f64) {
        while self.act().is_some_and(|act| matches!(act.phase, Phase::Fly | Phase::Wait)) {
            self.input(0, yaw_deg, false);
        }
    }

    /// A whole catch: cast along `yaw_deg`, the bite struck, the fish reeled in with the look kept on it. Answers how
    /// the line ended.
    fn fish(&mut self, yaw_deg: f64) -> Ended {
        assert_eq!(self.cast(yaw_deg), 0, "the cast taken");
        self.wait_for_bite(yaw_deg);
        assert_eq!(self.act().map(|act| act.phase), Some(Phase::Tug), "the bite");
        self.input(0, yaw_deg, true);
        while let Some(act) = self.act().filter(|act| !act.done()) {
            let on = act.cast_yaw + act.fish_deg;
            self.input(ROD_HELD, on, false);
        }
        self.act().expect("a line ended").ended
    }

    fn bog_pearls(&self) -> u16 {
        self.room.player(self.player).expect("in").character.materials.resource(bog_pearl())
    }

    /// Lets an ended line linger out, so the next press casts afresh.
    fn linger(&mut self) {
        for _ in 0..=super::LINGER_TICKS {
            self.input(0, 0.0, false);
        }
        assert!(self.room.line_of(self.player).is_none(), "let go");
    }
}

#[test]
fn a_fish_landed_at_a_pile_pays_bog_pearl_and_fishings_xp_as_a_clean_gather_and_spends_it() {
    let mut angler = Angler::at_pile();
    assert_eq!(angler.fish(0.0), Ended::Landed);
    let pearls = angler.bog_pearls();
    let (least, most) = (yielded(1, 0, true).0, yielded(2, 0, true).0 + 1);
    assert!((least..=most).contains(&pearls), "{pearls} Bog Pearl, a clean gather of one or two at level 0");
    let paid = xp(&angler.room, angler.player, Skill::Fishing);
    assert_eq!(paid, gather_xp(Worked::Water, 1, true), "clean: half again Water's XP for its own island's pearl");
    assert_ne!(paid, gather_xp(Worked::Water, 1, false));
    let others =
        [Skill::Forestry, Skill::Quarrying, Skill::Gathering].map(|skill| xp(&angler.room, angler.player, skill));
    assert_eq!(others, [0; 3], "Fishing's own XP alone");
    assert!(!angler.room.nodes_for(angler.player).any(|(number, _)| number == 0), "spent for them");
    angler.linger();
    assert_eq!(angler.cast(0.0), OUT_OF_REACH, "a spent pile is already gathered");
}

#[test]
fn a_line_into_a_node_of_water_is_fought_where_the_water_is_whatever_the_look() {
    let mut angler = Angler::at_pile();
    angler.calm = true;
    assert_eq!(angler.cast(90.0), 0, "cast looking east, the pile south within reach");
    angler.wait_for_bite(90.0);
    let act = angler.act().expect("a line out");
    assert!((act.cast_yaw - 180.0).abs() < 1e-6, "the line runs south, to the pile, not along the look");
    assert!((act.throw_m - 1.5).abs() < 1e-6, "as far as the pile: {}", act.throw_m);
}

#[test]
fn a_masters_catch_gives_more_by_the_skills_yield() {
    let mut angler = Angler::at_pile();
    angler.room.players.get_mut(&angler.player).expect("in").character.skills[Skill::Fishing as usize] =
        gear::skills::XP_MOST;
    let mut amounts = Vec::new();
    for _ in 0..4 {
        angler.room.players.get_mut(&angler.player).expect("in").spent.clear();
        let before = angler.bog_pearls();
        assert_eq!(angler.fish(0.0), Ended::Landed);
        amounts.push(angler.bog_pearls() - before);
        angler.linger();
    }
    let possible: Vec<u16> =
        [1, 2].iter().flat_map(|&base| [yielded(base, 100, true).0, yielded(base, 100, true).0 + 1]).collect();
    assert!(amounts.iter().all(|amount| possible.contains(amount) && *amount >= 2), "{amounts:?} of {possible:?}");
}

#[test]
fn a_bite_missed_a_hook_slipped_and_a_line_put_away_pay_nothing_and_leave_the_pile() {
    let mut angler = Angler::at_pile();
    assert_eq!(angler.cast(0.0), 0);
    angler.wait_for_bite(0.0);
    while angler.act().is_some_and(|act| !act.done()) {
        angler.input(0, 0.0, false);
    }
    assert_eq!(angler.act().expect("ended").ended, Ended::Missed, "never struck");
    angler.linger();
    assert_eq!(angler.cast(0.0), 0);
    angler.wait_for_bite(0.0);
    angler.input(0, 0.0, true);
    while let Some(act) = angler.act().filter(|act| !act.done()) {
        let off = act.cast_yaw + act.fish_deg + 90.0;
        angler.input(ROD_HELD, off, false);
    }
    assert_eq!(angler.act().expect("ended").ended, Ended::Slipped, "reeled off the fish");
    angler.linger();
    assert_eq!(angler.cast(0.0), 0);
    angler.input(ROD_PUT_AWAY, 0.0, false);
    assert_eq!(angler.act().expect("ended").ended, Ended::PutAway, "put away");
    assert_eq!(xp(&angler.room, angler.player, Skill::Fishing), 0);
    assert_eq!(angler.bog_pearls(), 0);
    assert!(angler.room.nodes_for(angler.player).any(|(number, _)| number == 0), "the pile still stands");
}

#[test]
fn a_line_is_put_away_when_its_angler_strays() {
    let mut angler = Angler::at_pile();
    assert_eq!(angler.cast(0.0), 0);
    stand(&mut angler.room, angler.player, [STRAY_M + 0.1, 0.0]);
    angler.input(0, 0.0, false);
    assert_eq!(angler.act().expect("a line").ended, Ended::PutAway);
}

#[test]
fn a_cast_is_refused_away_from_water_down_mounted_struck_and_with_a_full_bag() {
    let mut angler = Angler::at_pile();
    stand(&mut angler.room, angler.player, [10.0, 0.0]);
    assert_eq!(angler.cast(0.0), NO_WATER, "no water within reach on flat ground");
    assert!(angler.act().is_none(), "no line");
    stand(&mut angler.room, angler.player, [0.0, 0.0]);
    let (room, player) = (&mut angler.room, angler.player);
    let input = Input::default();
    room.players.get_mut(&player).expect("in").standing = Standing::Dead { ticks: 0, fell: false };
    assert_eq!(room.cast_at(player, &input), Err(FALLEN));
    room.players.get_mut(&player).expect("in").standing = Standing::Inside;
    room.players.get_mut(&player).expect("in").mounted = true;
    assert_eq!(room.cast_at(player, &input), Err(MOUNTED));
    room.players.get_mut(&player).expect("in").mounted = false;
    room.players.get_mut(&player).expect("in").struck_at = Some(room.clock());
    assert_eq!(room.cast_at(player, &input), Err(FIGHTING), "within ten seconds of a hit");
    room.players.get_mut(&player).expect("in").struck_at = None;
    assert_eq!(room.cast_at(player, &input), Ok(Some(0)), "the pile");
    room.players.get_mut(&player).expect("in").character.materials.add(Stuff::Resource(bog_pearl()), STOCK_MOST);
    assert_eq!(room.cast_at(player, &input), Err(STOCK_FULL), "Bog Pearl full and nothing asks for it");
    assert_eq!(room.full_of(player), [0], "and the page told");
}

#[test]
fn one_thing_is_worked_at_a_time_an_act_refuses_a_cast_and_a_line_out_an_act() {
    let mut angler = Angler::at_pile();
    let resin = u8::try_from(catalogue().resource_index("heartwood_resin").expect("Heartwood Resin")).expect("few");
    let pearl = u8::try_from(bog_pearl()).expect("few");
    let piles =
        vec![MaterialNode::of_resource([0.0, 1.5, 0.0], pearl), MaterialNode::of_resource([1.5, 0.0, 0.0], resin)];
    angler.room.furnish(None, piles);
    let (room, player) = (&mut angler.room, angler.player);
    assert_eq!(room.gather(player, 1), 0, "the tree's act under way");
    assert_eq!(room.cast_at(player, &Input::default()), Err(OUT_OF_REACH), "no cast while it lasts");
    room.stop_gather(player);
    assert_eq!(angler.cast(0.0), 0, "let go, the cast taken");
    assert!(angler.room.angling(angler.player), "the line out");
    assert_eq!(angler.room.gather(angler.player, 1), OUT_OF_REACH, "no act while it is");
}

#[test]
fn a_line_out_takes_the_attack_as_its_strike_puts_the_weapon_away_and_shows_the_angler_fishing() {
    let mut angler = Angler::at_pile();
    let character = &angler.room.player(angler.player).expect("in").character;
    let weapon = crate::power::arms_allowed(character).into_iter().find(|arms| *arms != combat::arms::BARE_HANDS);
    angler.arms = weapon.expect("a weapon worn").code();
    angler.input(0, 0.0, false);
    assert_ne!(angler.room.fighter(angler.player).expect("in").arms, combat::arms::BARE_HANDS, "a weapon in hand");
    assert_eq!(angler.cast(0.0), 0);
    let seen = angler.room.seen().find(|seen| seen.player == angler.player).expect("seen");
    assert_eq!(seen.work, Some(Skill::Fishing));
    let held = angler.room.fighter(angler.player).expect("in").arms;
    assert_eq!(held, combat::arms::BARE_HANDS, "put away while the line is out, the weapon still asked for");
    while angler.act().is_some_and(|act| act.phase == Phase::Fly) {
        angler.input(0, 0.0, false);
    }
    let wait = angler.act().map(|act| act.wait_left).expect("waiting");
    angler.input(0, 0.0, true);
    let act = angler.act().expect("a line");
    assert_eq!(act.spooks, 1, "a strike at nothing spooks the fish");
    assert!(act.wait_left > wait, "and the wait runs longer");
    assert_eq!(angler.room.fighter(angler.player).expect("in").action, combat::Action::Idle, "no swing");
    let lines = angler.room.anglers_seen();
    assert_eq!(lines.len(), 1);
    assert_eq!((lines[0].player, lines[0].node), (angler.player, Some(0)));
    assert_eq!(lines[0].act, angler.act().expect("a line").numbers(), "the act whole, as the page steps it on");
}

#[test]
fn the_catch_zone_is_the_anglers_fishing_levels() {
    for (xp_held, zone) in [(0, 5.0), (gear::skills::XP_MOST, 8.0)] {
        let mut angler = Angler::at_pile();
        angler.room.players.get_mut(&angler.player).expect("in").character.skills[Skill::Fishing as usize] = xp_held;
        assert_eq!(angler.cast(0.0), 0);
        angler.input(0, 0.0, false);
        assert!(angler.act().is_some_and(|act| act.bitten && (act.bite.zone - zone).abs() < 1e-9), "{zone}");
    }
}

/// A sea island's room and a spot on its shore, looking out to sea east, with the sea 3 m to 14 m ahead.
fn shore() -> (Room, PlayerId, [f64; 2]) {
    const AT: [f64; 2] = [612_345.5, 287_654.25];
    let plan = isle::Plan::new(3, "woodland").expect("an island");
    let mut room = Room::island(&plan, AT, None, None, Some(2));
    let player = room.join().expect("a room with space");
    let sea = |room: &Room, x: f64| sea_under(&room.floor, x, AT[1]).is_some();
    let east = (0..4000).map(|step| AT[0] + f64::from(step) * 0.25).find(|&x| {
        let ground = room.floor.height_at(x, AT[1]);
        !sea(&room, x) && (0.0..2.0).contains(&ground) && (3..=14).all(|ahead| sea(&room, x + f64::from(ahead)))
    });
    let x = east.expect("a shore east of the middle");
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, AT[1], room.floor.height_at(x, AT[1]));
    room.set_fighter(player, there);
    room.foes.clear();
    (room, player, [x, AT[1]])
}

#[test]
fn the_sea_is_fished_off_a_shore_from_the_islands_table_and_a_cast_turned_inland_is_refused() {
    let (room, player, spot) = shore();
    let mut angler = Angler { room, player, sequence: 0, calm: true, arms: 0 };
    let back_to_the_shore = |angler: &mut Angler| {
        let mut there = *angler.room.fighter(angler.player).expect("in");
        (there.body.x, there.body.y, there.body.z) = (spot[0], spot[1], angler.room.floor.height_at(spot[0], spot[1]));
        angler.room.set_fighter(angler.player, there);
    };
    assert_eq!(angler.fish(90.0), Ended::Landed, "east, out to sea");
    assert!(angler.bog_pearls() >= 1, "Bog Pearl from the island's table");
    assert!(xp(&angler.room, angler.player, Skill::Fishing) > 0);
    angler.linger();
    back_to_the_shore(&mut angler);
    assert_eq!(angler.cast(-90.0), NO_WATER, "inland, the look meets no sea");
    back_to_the_shore(&mut angler);
    // Drawn back looking out to sea, then turned inland as it was let go: it lands on the ground and is put away.
    for _ in 0..60 {
        angler.input(ROD_HELD, 90.0, false);
    }
    angler.input(0, -90.0, false);
    assert_eq!(angler.act().map(|act| act.ended), Some(Ended::PutAway));
    assert_eq!(angler.answer(), NO_WATER);
}

#[test]
fn a_pile_spent_for_the_angler_leaves_the_cast_to_the_sea_ahead() {
    let (mut room, player, spot) = shore();
    let pile = u8::try_from(bog_pearl()).expect("few");
    let number = u8::try_from(room.gather.list.len()).expect("few nodes");
    let ground = room.floor.height_at(spot[0], spot[1] - 1.0);
    room.gather.list.push(MaterialNode::of_resource([spot[0], spot[1] - 1.0, ground], pile));
    room.players.get_mut(&player).expect("in").spent.push((number, 0));
    let mut angler = Angler { room, player, sequence: 0, calm: true, arms: 0 };
    assert_eq!(angler.cast(90.0), 0, "the sea taken, as the page casts it");
    assert_eq!(angler.room.line_of(player).map(|line| line.node), Some(None), "out to sea");
}

#[test]
fn a_dungeons_pool_is_fished_once_each_run_by_each_account() {
    let dungeon = (0..crate::test_dungeons::DRAWN)
        .map(|number| crate::test_dungeons::shared("saltgrass-downs", number, Some((1, 4))).expect("a dungeon"))
        .find(|room| room.nodes().iter().any(|node| node.skill == Skill::Fishing));
    let mut room = dungeon.expect("a dungeon with a pool");
    let player = room.join().expect("a room with space");
    room.own(player, "account-a");
    let pool = room.nodes().iter().position(|node| node.skill == Skill::Fishing).expect("a pool");
    let node = room.nodes()[pool];
    let mut there = *room.fighter(player).expect("in");
    let beside = room.stood_beside([node.x, node.y, node.z]).expect("a body on the floor beside it");
    (there.body.x, there.body.y, there.body.z) = (beside.x, beside.y, beside.z);
    room.set_fighter(player, there);
    let mut angler = Angler { room, player, sequence: 0, calm: true, arms: 0 };
    assert_eq!(angler.fish(0.0), Ended::Landed);
    assert!(angler.bog_pearls() >= 1);
    let number = u8::try_from(pool).expect("few");
    angler.room.set_minute(angler.room.minute + 60 * 24 * 2);
    angler.room.leave(player);
    let back = angler.room.join().expect("a room with space");
    angler.room.own(back, "account-a");
    assert!(!angler.room.nodes_for(back).any(|(index, _)| index == number), "spent for the run");
}

#[test]
fn a_dungeons_water_landmark_is_fished_from_the_floor_beside_it() {
    let (mut room, ..) = crate::gather::sites_tests::watered().into_iter().next().expect("a dungeon with water");
    let player = room.join().expect("a room with space");
    let pool = room.nodes().iter().position(|node| node.skill == Skill::Fishing).expect("its water's node");
    let node = room.nodes()[pool];
    let beside = room.stood_beside([node.x, node.y, node.z]).expect("a body on the floor beside it");
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (beside.x, beside.y, beside.z);
    room.set_fighter(player, there);
    let mut angler = Angler { room, player, sequence: 0, calm: true, arms: 0 };
    assert_eq!(angler.fish(0.0), Ended::Landed);
    assert!(angler.bog_pearls() >= 1, "Bog Pearl, the table of its island's pearl where no place is named");
    assert!(!angler.room.nodes_for(player).any(|(index, _)| usize::from(index) == pool), "spent for the run");
}

#[test]
fn a_forest_blocks_pond_is_fished_from_its_shore_from_the_blocks_table_and_stays_spent_until_the_day_turns() {
    let (hub, week, depth) = ("underbough", 2_900, 7);
    let venture = wilds::Venture::of(wilds::forest(hub).expect("Underbough's forest"), week);
    let tract = venture.tract(&venture.stop(depth));
    let pond = tract.pond.expect("a pond at the seventh block of week 2 900");
    let block = || Room::forest(&tract, (hub, week, depth));
    let mut room = block();
    let at = room.nodes().iter().position(|node| node.skill == Skill::Fishing).expect("its pond's node");
    let node = room.nodes()[at];
    assert_eq!([node.x, node.y, node.z], [pond.at[0], pond.at[1], pond.level], "at its middle, at its level");
    assert!(matches!(node.look, crate::gather::Look::Water(_)), "drawn as nothing but its water");
    // On its shore to the east: the first ground out of its water.
    let out = (0..100).map(|step| f64::from(step) * 0.05);
    let shore = out.map(|out| [pond.at[0] + out, pond.at[1]]).find(|&[x, y]| room.floor.height_at(x, y) >= pond.level);
    let [x, y] = shore.expect("its shore");
    let player = room.join().expect("a room with space");
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, room.floor.height_at(x, y));
    room.set_fighter(player, there);
    let mut angler = Angler { room, player, sequence: 0, calm: true, arms: 0 };
    assert_eq!(angler.fish(270.0), Ended::Landed, "cast from its shore");
    assert_eq!(angler.room.gather.place, Some("beacon-shore"), "the block's own table");
    let band = fishing::Band::of_climate(&wilds::forest(hub).expect("its forest").climate);
    assert_eq!(caught(&angler).0.band, band, "its kinds those of a shore of its forest's climate");
    assert!(angler.bog_pearls() >= 1, "its Bog Pearl");
    assert!(xp(&angler.room, player, Skill::Fishing) > 0, "Fishing's XP");
    let number = u8::try_from(at).expect("few");
    assert!(!angler.room.nodes_for(player).any(|(index, _)| index == number), "spent for them");
    let kept = angler.room.player(player).expect("in").character.clone();
    let mut copy = block();
    let again = copy.join().expect("a room with space");
    assert!(copy.restore_character(again, &kept.to_json()), "let in");
    assert!(!copy.nodes_for(again).any(|(index, _)| index == number), "spent in another copy of the block");
    copy.set_minute(copy.minute + 60 * 24);
    copy.tick();
    assert!(copy.nodes_for(again).any(|(index, _)| index == number), "back once the day turns");
}

/// Whether `at` is at dawn or dusk, and under a storm, in `air`, at `world_s` seconds of the world's clock.
fn sky_at(at: [f64; 2], air: &sky::air::Air, world_s: f64) -> (bool, bool) {
    let daylight = sky::heavens::heavens_at(at[1], world_s).daylight();
    (daylight > 0.0 && daylight < 1.0, sky::weather::storm_at(air, at[0], at[1], world_s) > super::STORM_HIGH)
}

#[test]
fn a_forest_ponds_bite_waits_by_the_sky_drawn_over_its_block_not_by_its_place_in_the_tracts_frame() {
    let (hub, week, depth) = ("underbough", 2_900, 7);
    let forest = wilds::forest(hub).expect("Underbough's forest");
    let venture = wilds::Venture::of(forest, week);
    let tract = venture.tract(&venture.stop(depth));
    let pond = tract.pond.expect("a pond at the seventh block of week 2 900");
    let centre = world::regions::of_node(hub).expect("Underbough's region").centre;
    let drawn = sky::air::Air::of_climate(&forest.climate, centre[1]);
    let framed = sky::air::Air::of_sea(pond.at[1]);
    let seconds = |minute: u64| sky::clock::world_seconds(minute as f64 * 60_000.0);
    let start = (week - 1) * gear::clock::WEEK_MINUTES + gear::clock::DAY_MINUTES;
    // A minute the two skies differ: dawn over the block while its place in the tract's frame is in full day.
    let minute = (start..start + gear::clock::DAY_MINUTES)
        .find(|&minute| sky_at(centre, &drawn, seconds(minute)) != sky_at(pond.at, &framed, seconds(minute)))
        .expect("a minute the skies differ");
    let mut room = Room::forest(&tract, (hub, week, depth));
    room.set_minute(minute);
    let out = (0..100).map(|step| f64::from(step) * 0.05);
    let shore = out.map(|out| [pond.at[0] + out, pond.at[1]]).find(|&[x, y]| room.floor.height_at(x, y) >= pond.level);
    let [x, y] = shore.expect("its shore");
    let player = room.join().expect("a room with space");
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, room.floor.height_at(x, y));
    room.set_fighter(player, there);
    let mut angler = Angler { room, player, sequence: 0, calm: true, arms: 0 };
    assert_eq!(angler.cast(270.0), 0, "the cast taken");
    for _ in 0..600 {
        if angler.act().is_some_and(|act| act.bitten) {
            break;
        }
        angler.input(0, 270.0, false);
    }
    let (dawn_or_dusk, storm) = sky_at(centre, &drawn, seconds(minute));
    let act = angler.act().expect("a line out");
    assert!(act.bitten, "landed, its bite rolled");
    assert_eq!(act.bite.wait_mult, fishing::tuning::wait_mult(dawn_or_dusk, storm), "the block's own sky");
}

/// The line's waters and catch, once it has bitten.
fn caught(angler: &Angler) -> (fishing::Waters, Option<fishing::Catch>) {
    let line = angler.room.line_of(angler.player).expect("a line");
    (line.waters.expect("its waters kept as it landed"), line.catch)
}

#[test]
fn a_fish_landed_is_one_of_a_kind_biting_there_kept_measured_and_told_and_nothing_of_it_crosses_before_it_bites() {
    let mut angler = Angler::at_pile();
    assert_eq!(angler.cast(0.0), 0);
    angler.input(0, 0.0, false);
    let plain = fishing::Bite::default();
    assert_eq!(angler.act().map(|act| act.bite.fight), Some(plain.fight), "the fight is no kind's while it waits");
    assert_eq!(caught(&angler).1, None, "nothing rolled before the bite");
    angler.wait_for_bite(0.0);
    let (waters, catch) = caught(&angler);
    assert_eq!(waters.band, fishing::Band::Mild, "a room of no climate's shore is mild");
    let Some(fishing::Catch::Fish { kind, size_cm, .. }) = catch else {
        // One cast in 40 brings up a weapon; this seed's does not.
        panic!("a fish on this seed: {catch:?}");
    };
    assert!(fishing::fish()[usize::from(kind)].bites(&waters), "a kind that bites in these waters");
    let fight = fishing::catch::bite_of(catch.expect("caught"), false).fight;
    assert_eq!(angler.act().map(|act| act.bite.fight), Some(fight), "its kind's fight given the act as it bites");
    angler.input(0, 0.0, true);
    while let Some(act) = angler.act().filter(|act| !act.done()) {
        let on = act.cast_yaw + act.fish_deg;
        angler.input(ROD_HELD, on, false);
    }
    assert_eq!(angler.act().map(|act| act.ended), Some(Ended::Landed));
    let catches = &angler.room.player(angler.player).expect("in").character.catches;
    assert_eq!((catches.count(usize::from(kind)), catches.biggest(usize::from(kind))), (1, size_cm));
    assert!(angler.bog_pearls() >= 1, "and the gather paid as ever");
    let seen = &angler.room.anglers_seen()[0];
    assert_eq!((seen.caught, seen.size_cm, seen.record), (i16::from(kind), size_cm, true), "told to everyone near");
}

#[test]
fn a_weapon_from_the_water_comes_straight_in_pays_the_gather_and_is_laid_at_the_anglers_feet() {
    let mut angler = Angler::at_pile();
    assert_eq!(angler.cast(0.0), 0);
    angler.wait_for_bite(0.0);
    // The room's roll, one cast in 40, set by hand: a weapon on the hook.
    let line = angler.room.gather.rods.get_mut(&angler.player).and_then(|rod| rod.line.as_mut()).expect("a line");
    line.catch = Some(fishing::Catch::Weapon);
    line.act.fish_on(fishing::catch::bite_of(fishing::Catch::Weapon, false));
    angler.input(0, 0.0, true);
    for _ in 0..120 {
        angler.input(0, 0.0, false);
    }
    assert_eq!(angler.act().map(|act| act.ended), Some(Ended::Landed), "dead weight, in without a fight");
    let found = angler.room.player(angler.player).expect("in");
    assert!(found.character.catches.is_empty(), "no kind of fish kept");
    assert!(angler.bog_pearls() >= 1, "the gather paid as for any catch");
    let kept = found.character.items.values().any(|(item, _)| item.source == gear::Source::Fishing);
    let laid = angler.room.drops_for(angler.player).any(|drop| matches!(drop.what, crate::Dropped::Vestige(_)));
    assert!(kept || laid, "a Normal weapon kept as found, a finer one laid sealed");
    assert_eq!(angler.room.anglers_seen()[0].caught, crate::gather::catches::WEAPON_CAUGHT);
}

#[test]
fn a_continents_climate_names_the_band_its_shores_bite_in() {
    let layout =
        world::layout::parse(include_str!("../../../../content/world/layout.json")).expect("the layout parses");
    let named = layout.continents.iter().find(|continent| continent.climate.is_some()).expect("a climate named");
    assert_eq!(crate::gather::catches::climate_of(&named.id), named.climate.as_deref().unwrap_or_default());
    assert_eq!(crate::gather::catches::climate_of("nowhere"), "");
}
