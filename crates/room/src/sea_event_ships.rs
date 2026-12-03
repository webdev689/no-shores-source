//! The ships of the events at sea. A convoy: a laden Tithe Brig (the Fluyt, the Tithe's tribute ship, is not built)
//! with a Schooner and two Sloops about it, sailing the last `LEG_M` of a lane to its water's port at
//! `CONVOY_WAY_M_S`; a player within reach of one begins a fight with it and those near it, and the rest come to their
//! aid. A merchantman of the houses, a Brig, lies under the guns of a Tithe Schooner and Sloop off the same lane: their
//! fight runs with no player in it until one comes within sight, whose fight it then becomes, the merchantman beside
//! them under their flag.

use super::super::Sea;
use super::super::musters::{Mustered, Stand};
use super::{
    AT_SEA, COUNTDOWN_MINUTES, FIGHTING, GONE, LADEN, MERCHANT, PORT, Running, SeaKind, TITHE_SHIP, ship_mark,
};
use crate::battle::Sank;
use crate::clash::{Clash, afloat, light_fight};
use crate::friendlies::Friendly;
use crate::hostiles::Hostile;
use crate::public::{Heroic, Phase, PublicMark};
use crate::sea_weather::CoastWaters;
use naval::captain::ENGAGE_RANGE;
use naval::random::Mulberry32;
use naval::ranks::{Commission, GREY_TITHE, Rank};
use sailing::HullKind;
use std::f64::consts::TAU;

/// The convoy's way through the water, metres a second, and the leg it sails: it makes port with a seventh of its
/// countdown to spare.
pub const CONVOY_WAY_M_S: f64 = 7.0;
pub const LEG_M: f64 = CONVOY_WAY_M_S * (COUNTDOWN_MINUTES * 60) as f64 * 6.0 / 7.0;
/// How finely a lane is judged for where it passes into a locked sea, metres.
const LOCK_STEP_M: f64 = 250.0;
/// How near its port's roadstead the laden ship has made port, metres.
pub const PORT_REACH_M: f64 = 400.0;
/// How much farther out along the lane than the convoy's start the merchantman lies, metres.
const MERCHANT_OUT_M: f64 = 4_000.0;
/// Each escort's place about the laden ship: metres ahead and to starboard.
const ESCORT_PLACES: [[f64; 2]; 3] = [[350.0, 0.0], [-120.0, 260.0], [-120.0, -260.0]];
/// How near a fight the convoy's ships still at sea come to its aid, metres.
const AID_M: f64 = 1_500.0;
/// The numbers an event's ships sail under, past every rolled ship's and below the strike's.
const IDS_FROM: u32 = 0xE000_0000;
/// The merchantman's traffic number, past any the traffic gives.
const MERCHANT_FROM: u64 = 1 << 48;

/// The point `back` metres short of the end of `path`, walked back along it, and the corners from it to the end.
fn walk_back(path: &[[f64; 2]], back: f64) -> Vec<[f64; 2]> {
    let mut left = back;
    for at in (1..path.len()).rev() {
        let (to, from) = (path[at], path[at - 1]);
        let length = libm::hypot(to[0] - from[0], to[1] - from[1]);
        if length >= left && length > 0.0 {
            let share = left / length;
            let start = [to[0] + (from[0] - to[0]) * share, to[1] + (from[1] - to[1]) * share];
            return std::iter::once(start).chain(path[at..].iter().copied()).collect();
        }
        left -= length;
    }
    path.to_vec()
}

impl Sea {
    /// The way to `water`'s port: the lane that ends there, or straight in from the open sea off its island, out to
    /// `out` metres short of its roadstead; none for a water with no port.
    fn way_in(&self, water: &str, out: f64) -> Option<Vec<[f64; 2]>> {
        let (_, roadstead) =
            self.harbour.harbours.ports.iter().find(|(_, at)| self.chart.water_id(*at) == Some(water))?;
        let corner = |point: &world::geometry::Point| [point.x as f64, point.y as f64];
        let lane = self.chart.traffic.as_ref().and_then(|traffic| {
            let ours = |port: usize| traffic.ports.get(port).is_some_and(|port| port.continent == water);
            let route = traffic.routes.iter().find(|route| ours(route.to_port) || ours(route.from_port))?;
            let mut path: Vec<[f64; 2]> = route.path.iter().map(corner).collect();
            if !ours(route.to_port) {
                path.reverse();
            }
            Some(path)
        });
        let path = lane.unwrap_or_else(|| {
            let middle = self.strike.middle_of(water).unwrap_or(*roadstead);
            let (east, south) = (roadstead[0] - middle[0], roadstead[1] - middle[1]);
            let far = libm::hypot(east, south).max(1.0);
            let off = out + 1_000.0;
            vec![[roadstead[0] + east / far * off, roadstead[1] + south / far * off], *roadstead]
        });
        Some(walk_back(&self.open_part(&path), out))
    }

    /// The part of `path` sailed before it first crosses into a locked sea, judged every `LOCK_STEP_M`: a convoy
    /// bound for a port in a sea no player sails makes port as it passes out of the sea they do.
    fn open_part(&self, path: &[[f64; 2]]) -> Vec<[f64; 2]> {
        let mut open = path.first().copied().into_iter().collect::<Vec<_>>();
        for leg in path.windows(2) {
            let [from, to] = [leg[0], leg[1]];
            let steps = (libm::hypot(to[0] - from[0], to[1] - from[1]) / LOCK_STEP_M).ceil().max(1.0) as usize;
            for step in 1..=steps {
                let share = step as f64 / steps as f64;
                let at = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
                if self.chart.locked(at) {
                    if step > 1 {
                        let back = (step - 1) as f64 / steps as f64;
                        open.push([from[0] + (to[0] - from[0]) * back, from[1] + (to[1] - from[1]) * back]);
                    }
                    return open;
                }
            }
            open.push(to);
        }
        open
    }

    /// Where an event of `kind` in `water` is fought from: the convoy's start, or where the merchantman lies.
    pub(super) fn event_place(&self, water: &str, kind: SeaKind) -> Option<[f64; 2]> {
        let out = if kind == SeaKind::Convoy { LEG_M } else { LEG_M + MERCHANT_OUT_M };
        self.way_in(water, out)?.first().copied()
    }

    /// The event of `kind` in `water` from minute `start`, its ships at sea: none where its water has no port.
    pub(super) fn stand_event(&mut self, water: &'static str, kind: SeaKind, start: u64, time: f64) -> Option<Running> {
        let out = if kind == SeaKind::Convoy { LEG_M } else { LEG_M + MERCHANT_OUT_M };
        let way = self.way_in(water, out)?;
        let middle = *way.first()?;
        let high = self.chart.water(middle).and_then(|(_, levels)| levels).map_or(0, |(_, high)| high);
        let level = if high == 0 { 0 } else { self.hostiles.difficulty.raise(high) };
        let mut draws = Mulberry32::new((start as u32) ^ 0x00e7_e575);
        let heading = way.get(1).map_or(0.0, |next| naval::captain::course::heading_to(middle, *next));
        let base = IDS_FROM | ((start as u32 & 0x00FF_FFFF) << 3);
        let ranks: &[Rank] = match kind {
            SeaKind::Convoy => &[Rank::Miniboss, Rank::Elite, Rank::Major, Rank::Major],
            SeaKind::Merchantman => &[Rank::Elite, Rank::Major],
        };
        let mut ships = Vec::new();
        for (nth, rank) in ranks.iter().enumerate() {
            let place = match (kind, nth) {
                (SeaKind::Convoy, 0) => middle,
                (SeaKind::Convoy, _) => placed(middle, heading, ESCORT_PLACES[nth - 1]),
                (SeaKind::Merchantman, _) => placed(middle, heading, [0.0, if nth == 0 { 480.0 } else { -480.0 }]),
            };
            let commission = Commission { faction: GREY_TITHE, rank: *rank };
            let hostile = Hostile::standing(base | nth as u32, draws.seed(), commission, place, heading, true);
            ships.push(Mustered::at_sea(Hostile { level, ..hostile }));
        }
        let mut running = Running {
            kind,
            water,
            start,
            phase: Phase::Running,
            ticks_left: 0,
            heroic: Heroic::Offered,
            heroic_ticks: 0,
            middle,
            level,
            ships,
            way: way[1..].to_vec(),
            merchant: None,
            clash: None,
            parts: std::collections::BTreeMap::new(),
        };
        if kind == SeaKind::Merchantman {
            self.beset(&mut running, (draws.seed(), heading), time);
        }
        Some(running)
    }

    /// The merchantman beset: its fight with its two Tithe ships, begun with no player in it.
    fn beset(&mut self, running: &mut Running, (seed, heading): (u32, f64), time: f64) {
        let traffic = MERCHANT_FROM + running.start;
        let to = self.harbour.harbours.ports.first().map_or(running.middle, |(_, at)| *at);
        let [x, y] = running.middle;
        let sight_m = super::super::musters::MUSTER_SIGHT_M;
        let level = running.level;
        let merchant = Friendly {
            traffic,
            hull: HullKind::Brig,
            seed,
            level,
            sight_m,
            x,
            y,
            heading,
            to,
            lane: None,
            dark: false,
        };
        let Some(first) = running.ships.first().map(|ship| ship.hostile) else { return };
        let weather = self.weather.at(running.middle, time);
        let mut clash = Clash::begin((first, merchant), weather, &self.coasts, time);
        for ship in &running.ships[1..] {
            clash.enlist_tithe(ship.hostile, &self.coasts, time);
        }
        for ship in &mut running.ships {
            ship.stand = Stand::Fighting;
        }
        running.merchant = Some((traffic, 1.0));
        running.clash = Some(clash);
    }

    /// One tick of the event's ships: followed in their fights; the convoy sails on for port and is met; the
    /// merchantman's fight steps until a player comes within sight of it.
    pub(super) fn play_event(&mut self, running: &mut Running, sank: &[Sank], time: f64) {
        if running.clash.is_none() {
            self.follow(&mut running.ships, sank);
        }
        match running.kind {
            SeaKind::Convoy => {
                self.sail_convoy(running);
                self.meet_ships(running, time);
                if let Some(laden) = running.ships.first() {
                    running.middle = [laden.hostile.x, laden.hostile.y];
                }
            }
            SeaKind::Merchantman => self.keep_merchant(running, time),
        }
    }

    /// The convoy at sea sails on for port, its laden ship along its way and its escorts in their places about it;
    /// while the laden ship fights, those at sea hold where they lie.
    fn sail_convoy(&self, running: &mut Running) {
        let Some(laden) = running.ships.first().copied().filter(|ship| ship.stand == Stand::AtSea) else { return };
        let step = CONVOY_WAY_M_S * movement::TICK_SECONDS;
        let at = [laden.hostile.x, laden.hostile.y];
        while running.way.len() > 1 && libm::hypot(running.way[0][0] - at[0], running.way[0][1] - at[1]) <= step {
            running.way.remove(0);
        }
        let Some(&next) = running.way.first() else { return };
        let heading = naval::captain::course::heading_to(at, next);
        let off = libm::hypot(next[0] - at[0], next[1] - at[1]);
        let go = step.min(off);
        let moved = [at[0] + libm::sin(heading) * go, at[1] - libm::cos(heading) * go];
        running.ships[0].hostile = Hostile { x: moved[0], y: moved[1], heading, ..laden.hostile };
        for (nth, escort) in running.ships.iter_mut().enumerate().skip(1) {
            if escort.stand == Stand::AtSea {
                // One left far off by a fight sails back to its place at twice the convoy's way, never jumping there.
                let place = placed(moved, heading, ESCORT_PLACES[nth - 1]);
                let from = [escort.hostile.x, escort.hostile.y];
                let off = libm::hypot(place[0] - from[0], place[1] - from[1]);
                let [x, y] = if off <= 2.0 * step {
                    place
                } else {
                    let share = 2.0 * step / off;
                    [from[0] + (place[0] - from[0]) * share, from[1] + (place[1] - from[1]) * share]
                };
                escort.hostile = Hostile { x, y, heading, ..escort.hostile };
            }
        }
    }

    /// A player within reach of an event's ship at sea begins a fight with it and those at sea near it; those at sea
    /// within `AID_M` of a fight holding one of them join it.
    fn meet_ships(&mut self, running: &mut Running, time: f64) {
        let ids: Vec<u32> = running.ships.iter().map(|ship| ship.hostile.id).collect();
        let fight = ids.iter().find_map(|id| self.fight_of(*id));
        for nth in 0..running.ships.len() {
            let ship = running.ships[nth];
            if ship.stand != Stand::AtSea || !ship.fights_on() {
                continue;
            }
            let at = [ship.hostile.x, ship.hostile.y];
            let aids = fight.filter(|&index| {
                let fought = &self.fights.list[index];
                fought
                    .fight
                    .ships
                    .values()
                    .any(|vessel| libm::hypot(vessel.ship.x - at[0], vessel.ship.y - at[1]) <= AID_M)
            });
            if let Some(index) = aids {
                self.enlist(index, &ship, time);
                running.ships[nth].stand = Stand::Fighting;
                continue;
            }
            let Some(&player) = self.coming_on(at).first() else { continue };
            let near = |other: &Mustered| {
                other.stand == Stand::AtSea
                    && other.fights_on()
                    && other.hostile.id != ship.hostile.id
                    && libm::hypot(other.hostile.x - at[0], other.hostile.y - at[1]) <= ENGAGE_RANGE * 2.0
            };
            let also: Vec<Mustered> = running.ships.iter().filter(|other| near(other)).copied().collect();
            if self.bring_in(player, &ship, &also, time) {
                for joined in
                    running.ships.iter_mut().filter(|other| other.hostile.id == ship.hostile.id || near(other))
                {
                    joined.stand = Stand::Fighting;
                }
            }
            return;
        }
    }

    /// The merchantman's fight: stepped while no player is in it, its ships followed; a player within sight of one of
    /// its ships takes it for their fight. Once theirs, its ships and the merchantman are followed there.
    fn keep_merchant(&mut self, running: &mut Running, time: f64) {
        let Some(mut clash) = running.clash.take() else {
            running.merchant =
                running.merchant.map(|(traffic, hull)| (traffic, self.merchant_hull(traffic).unwrap_or(hull)));
            // Its Tithe ships left afloat by a fight its players all left are met again where they lie.
            self.meet_ships(running, time);
            return;
        };
        let waters = CoastWaters { coasts: &self.coasts, swell: &clash.swell };
        let wind = clash.wind;
        light_fight(&mut clash.fight, self.weather.world_start_s + time);
        // Until a player fights one of its ships, the merchantman's fire does its attackers no harm: it holds and is
        // worn down, so with no help it sinks and the event fails.
        let unaided = !running.fought();
        let numbers: Vec<_> = clash.crews().iter().map(|(number, _)| *number).collect();
        let kept: Vec<_> =
            numbers.iter().filter_map(|number| Some((*number, clash.fight.vessel(*number)?.damage.clone()))).collect();
        clash.fight.step(&[], &waters, &|_| wind, time);
        if unaided {
            for (number, damage) in kept {
                if let Some(vessel) = clash.fight.ships.get_mut(&number) {
                    vessel.damage = damage;
                }
            }
        }
        for ship in &mut running.ships {
            let Some((number, _)) = clash.crews().iter().find(|(_, hostile)| hostile.id == ship.hostile.id) else {
                continue;
            };
            let Some(vessel) = clash.fight.vessel(*number) else {
                ship.stand = Stand::Gone;
                continue;
            };
            let damage = &vessel.damage;
            ship.hull = (damage.hull / damage.max_hull.max(1.0)).clamp(0.0, 1.0);
            ship.struck |= damage.state != naval::damage::State::Afloat;
            ship.hostile = Hostile { x: vessel.ship.x, y: vessel.ship.y, heading: vessel.ship.heading, ..ship.hostile };
        }
        let merchant = clash.friends().first().and_then(|(number, _)| clash.fight.vessel(*number));
        let hull = merchant
            .filter(|vessel| afloat(vessel))
            .map_or(0.0, |vessel| (vessel.damage.hull / vessel.damage.max_hull.max(1.0)).clamp(0.0, 1.0));
        if let Some(vessel) = merchant {
            running.middle = [vessel.ship.x, vessel.ship.y];
        }
        running.merchant = running.merchant.map(|(traffic, _)| (traffic, hull));
        let sighted = clash
            .ships()
            .chain(running.ships.iter().map(|ship| ship.hostile))
            .find_map(|ship| self.coming_on([ship.x, ship.y]).first().copied());
        let Some(player) = sighted else {
            running.clash = Some(clash);
            return;
        };
        let Some(own) = super::super::heave_to((&mut self.berths, &mut self.aboard, &mut self.harbour), player) else {
            running.clash = Some(clash);
            return;
        };
        self.fights.begin_from_clash(clash, own, &self.coasts, time);
    }

    /// The share of the merchantman's hull it keeps in a player's fight, or none while no fight holds it; 0 once it
    /// is going down.
    fn merchant_hull(&self, traffic: u64) -> Option<f64> {
        self.fights.list.iter().find_map(|fought| {
            let (number, _) = fought.friends.iter().find(|(_, friend)| friend.traffic == traffic)?;
            let vessel = fought.fight.vessel(*number)?;
            Some(if afloat(vessel) {
                (vessel.damage.hull / vessel.damage.max_hull.max(1.0)).clamp(0.0, 1.0)
            } else {
                0.0
            })
        })
    }

    /// Won (true) or failed (false), or neither yet: the convoy's laden ship sunk or struck, or made port; the
    /// merchantman's Tithe ships all sunk or struck with it afloat, or it going down.
    pub(super) fn event_outcome(&self, running: &Running) -> Option<bool> {
        match running.kind {
            SeaKind::Convoy => {
                let laden = running.ships.first()?;
                let port = running.way.last()?;
                if !laden.fights_on() {
                    Some(true)
                } else if laden.stand == Stand::AtSea
                    && libm::hypot(laden.hostile.x - port[0], laden.hostile.y - port[1]) <= PORT_REACH_M
                {
                    Some(false)
                } else {
                    None
                }
            }
            SeaKind::Merchantman => {
                let (_, hull) = running.merchant?;
                if hull <= 0.0 {
                    Some(false)
                } else if running.fought() && running.ships.iter().all(|ship| !ship.fights_on()) {
                    Some(true)
                } else {
                    None
                }
            }
        }
    }

    /// The event's marks: each of its ships, the merchantman, and the convoy's port.
    pub(super) fn event_marks(&self, running: &Running) -> Vec<PublicMark> {
        let state = |ship: &Mustered| match ship.stand {
            _ if !ship.fights_on() => GONE,
            Stand::AtSea => AT_SEA,
            _ => FIGHTING,
        };
        let mut marks: Vec<PublicMark> = running
            .ships
            .iter()
            .enumerate()
            .map(|(nth, ship)| {
                let kind = if running.kind == SeaKind::Convoy && nth == 0 { LADEN } else { TITHE_SHIP };
                ship_mark(kind, ship.hostile.id, [ship.hostile.x, ship.hostile.y], (ship.hull, state(ship)))
            })
            .collect();
        if let Some((traffic, hull)) = running.merchant {
            let state = if hull <= 0.0 {
                GONE
            } else if running.clash.is_some() {
                AT_SEA
            } else {
                FIGHTING
            };
            marks.push(ship_mark(MERCHANT, (traffic & 0xFFFF_FFFF) as u32, running.middle, (hull, state)));
        }
        if let (SeaKind::Convoy, Some(port)) = (running.kind, running.way.last()) {
            marks.push(ship_mark(PORT, 0, *port, (1.0, AT_SEA)));
        }
        marks
    }

    /// The event's ships at sea and in its fight with no player, as the page draws them, and its merchantman.
    pub(crate) fn event_ships(&self) -> (Vec<Hostile>, Vec<Friendly>) {
        let Some(running) = self.events.running.as_ref() else { return (Vec::new(), Vec::new()) };
        if let Some(clash) = &running.clash {
            return (clash.ships().collect(), clash.friendlies().collect());
        }
        let at_sea = running.ships.iter().filter(|ship| ship.stand == Stand::AtSea && ship.fights_on());
        (at_sea.map(|ship| ship.hostile).collect(), Vec::new())
    }
}

/// The point `[ahead, starboard]` metres from `at` in the frame of a ship heading `heading`.
fn placed(at: [f64; 2], heading: f64, [ahead, starboard]: [f64; 2]) -> [f64; 2] {
    let (sin, cos) = (libm::sin(heading), libm::cos(heading));
    let right = (heading + TAU / 4.0).rem_euclid(TAU);
    [at[0] + sin * ahead + libm::sin(right) * starboard, at[1] - cos * ahead - libm::cos(right) * starboard]
}
