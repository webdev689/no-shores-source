//! One tick of a fight: each player's ship by its orders, each captain by its own lights, the guns' clocks, the
//! captains' volleys and barrels and then the players', the balls and what they strike, the barrels afloat and what
//! they burst on, fire and sinking, mending, and the captains who leave.

use super::{
    DESPAWN_BEYOND, End, Event, FIGHT_PACE, FIGHT_SAIL, FIGHT_TURN, Fight, HOSTILE_NEAR_M, Hurts, Orders, Part,
    STRUCK_GRACE_S, STRUCK_HOLD_S, Sailor, carry_of, floats, own_of, sail_hurt, sighting_of, sink_depth,
};
use crate::arms::{LARGE_BOAT, Side, arms_of, unposed};
use crate::captain::course::distance;
use crate::captain::{CHASE_GIVE_UP_S, Mode};
use crate::damage::{FIRE_HP, PLAYER_CREW_TOUGHNESS, SHIP_TOUGHNESS, State, Zone, founder, shot_harm};
use crate::gunnery::{Lay, RELOAD_SINGLEHANDED, lay, volley};
use crate::guns::{fire_chance, rig_fire, shot_reach};
use crate::rigging::Torn;
use crate::shots::{Flag, ShipId, ShotEvent, step_balls};
use sailing::TICK_SECONDS;
use sailing::pose::{Pose, pose_of};
use sailing::waters::Waters;

impl Fight {
    /// Every hull in the fight but `except`'s: where it is, its way and its pass reach, for a captain to keep clear of.
    fn traffic(&self, except: ShipId) -> Vec<crate::captain::course::Traffic> {
        use crate::captain::course::{pass_reach, velocity_of};
        let others = self.ships.iter().filter(|(id, vessel)| **id != except && vessel.in_fight());
        others
            .map(|(_, vessel)| ([vessel.ship.x, vessel.ship.y], velocity_of(&vessel.ship), pass_reach(vessel.arms())))
            .collect()
    }

    /// One tick. `orders` are the players' in the order they are taken: each steps their ship once, so a player whose
    /// orders are late is caught up by several in one tick, and one with none this tick lies as before, riding the
    /// swell. Then the captains, the guns, the volleys and barrels, the balls, the barrels afloat, the hurts, mending,
    /// and the captains who leave.
    /// Each ship sails in the wind where it is, `wind_at` its place (m/s, east and south).
    pub fn step(
        &mut self,
        orders: &[(ShipId, Orders)],
        waters: &impl Waters,
        wind_at: &impl Fn([f64; 2]) -> [f64; 2],
        time: f64,
    ) -> Vec<Event> {
        let mut events = Vec::new();
        let seconds = TICK_SECONDS;
        self.clock += seconds;
        self.sail_players(orders, waters, wind_at, time, &mut events);
        for id in self.ids(true) {
            self.sail_captain(id, waters, wind_at, time);
        }
        self.keep_apart(waters, time);
        self.rams(&mut events);
        for vessel in self.ships.values_mut().filter(|vessel| vessel.in_fight()) {
            vessel.guns.step(seconds);
            vessel.boost.step(seconds);
        }
        for id in self.ids(true) {
            self.captain_fires(id, wind_at, &mut events);
        }
        for (id, order) in orders.iter().filter(|(_, order)| order.fire) {
            self.player_fires(*id, order, (waters, time), &mut events);
        }
        for (id, order) in orders {
            self.gunner_fires(*id, order, (waters, time));
        }
        let targets = self.targets();
        let mut balls = std::mem::take(&mut self.balls);
        for event in step_balls(&mut balls, self.clock, &targets, waters, time) {
            self.strike(&event, &mut events);
            events.push(Event::Shot(event));
        }
        self.balls = balls;
        let targets = self.targets();
        self.float_barrels((wind_at, waters, time), &targets, &mut events);
        for (id, vessel) in self.ships.iter_mut().filter(|(_, vessel)| vessel.in_fight()) {
            if let Some(state) = vessel.damage.step(seconds, self.clock) {
                events.push(Event::State { ship: *id, state });
                if let Sailor::Captain(command) = &mut vessel.sailor
                    && state == State::Struck
                {
                    command.struck_at = Some(self.clock);
                }
            }
        }
        self.patch(seconds);
        self.exotics(seconds);
        self.mend(wind_at);
        self.scuttle_unboarded(&mut events);
        self.see_off(&mut events);
        told(&mut events);
        events
    }

    /// Each captain who struck `STRUCK_HOLD_S` ago with no one aboard it is scuttled.
    fn scuttle_unboarded(&mut self, events: &mut Vec<Event>) {
        let clock = self.clock;
        let due: Vec<ShipId> = self
            .ships
            .iter()
            .filter(|(_, vessel)| vessel.damage.state == State::Struck)
            .filter(|(_, vessel)| {
                vessel.command().is_some_and(|command| {
                    !command.boarded && command.struck_at.is_some_and(|at| clock - at >= STRUCK_HOLD_S - 1e-9)
                })
            })
            .map(|(id, _)| *id)
            .collect();
        for id in due {
            // Its state and its going down are told with the tick's others.
            events.extend(self.scuttle(id).into_iter().filter(|event| matches!(event, Event::State { .. })));
        }
    }

    /// Each player's orders in turn, while their ship is afloat: their brace and load, their burst, their sails
    /// refused bare yards, and their step held back by their hurts. A player with no orders this tick rides the swell
    /// where they lie.
    fn sail_players(
        &mut self,
        orders: &[(ShipId, Orders)],
        waters: &impl Waters,
        wind_at: &impl Fn([f64; 2]) -> [f64; 2],
        time: f64,
        events: &mut Vec<Event>,
    ) {
        for (id, order) in orders {
            let (way, turn) = self.hampered(*id);
            let afloat = |vessel: &&mut super::Vessel| !matches!(vessel.damage.state, State::Sinking | State::Sunk);
            let Some(player) = self.ships.get_mut(id).filter(|vessel| vessel.command().is_none()).filter(afloat) else {
                continue;
            };
            player.guns.braced = order.brace;
            // A side drawn for a new load reloads as its volleys do: by its hands left, its class and its fittings'
            // trim.
            let trimmed = self.fittings.get(id).map_or(1.0, |fitted| fitted.trim.reload);
            let pace = RELOAD_SINGLEHANDED * crate::class::class_of(player.hull).reload * trimmed;
            if let Some(shot) = order.load
                && player.guns.set_load(shot, player.damage.crew_share(), true, pace)
            {
                events.push(Event::Load { ship: *id, shot });
            }
            if order.boost {
                player.boost.tap();
            }
            let wind = wind_at([player.ship.x, player.ship.y]);
            let hurts =
                Hurts { drive: player.boost.drive(), ..Hurts::of(&player.damage).fitted(self.fittings.get(id)) };
            let hurts = Hurts { way_share: hurts.way_share * way, turn: hurts.turn * turn, ..hurts };
            let (ship, refused) = sail_hurt(&player.ship, player.hull, order.helm, hurts, waters, wind, time);
            if refused {
                events.push(Event::NoSail { ship: *id });
            }
            player.ship = ship;
            player.pose = pose_of(&player.ship, player.hull.hull(), waters, time);
        }
        let ordered = |id: &ShipId| orders.iter().any(|(given, _)| given == id);
        for (id, player) in self.ships.iter_mut().filter(|(_, vessel)| vessel.command().is_none()) {
            let afloat = pose_of(&player.ship, player.hull.hull(), waters, time);
            if matches!(player.damage.state, State::Sinking | State::Sunk) {
                // It founders as a captain does, to the side and end a seed of none says.
                let (drop, pitch, roll) = founder(&player.damage, 0, sink_depth(0, arms_of(player.hull)));
                player.pose = Pose {
                    heave: afloat.heave - drop,
                    pitch: afloat.pitch + pitch,
                    roll: afloat.roll + roll,
                    ..afloat
                };
            } else if !ordered(id) {
                player.pose = afloat;
            }
        }
    }

    /// A captain's tick: its helm among the ships it may fight, its step held back by its canvas, and its pose as
    /// it lists and founders.
    fn sail_captain(&mut self, id: ShipId, waters: &impl Waters, wind_at: &impl Fn([f64; 2]) -> [f64; 2], time: f64) {
        let (sightings, traffic, (slowed, turn)) = (self.sightings(id), self.traffic(id), self.hampered(id));
        let Some(vessel) = self.ships.get_mut(&id) else { return };
        let Sailor::Captain(command) = &mut vessel.sailor else { return };
        let wind = wind_at([vessel.ship.x, vessel.ship.y]);
        let own = own_of(vessel.hull, (&vessel.ship, &vessel.pose), (&vessel.damage, &vessel.guns), wind);
        let hull = vessel.hull.hull();
        let is_water = |x, y| floats(waters, hull, x, y, time);
        let helm = command.mind.steer(&own, (&sightings, &traffic), TICK_SECONDS, &is_water);
        // Its rank's way pulls its sails and its oars alike, at a fight's paces; it swings at a fight's too.
        let way = command.mind.commission.rank.scale().way;
        let pull = sailing::ship::Pull {
            // A Snare slows it however it goes, under sail or at its oars, and a Web its swing.
            sail: vessel.damage.way_share() * way * FIGHT_SAIL * slowed,
            oars: way * FIGHT_PACE * slowed,
            turn: FIGHT_TURN * turn,
        };
        vessel.ship = sailing::ship::step_pulled(&vessel.ship, &helm, hull, wind, waters, time, TICK_SECONDS, pull);
        let afloat = pose_of(&vessel.ship, hull, waters, time);
        let (drop, pitch, roll) = founder(&vessel.damage, command.mind.seed, command.under);
        vessel.pose =
            Pose { heave: afloat.heave - drop, pitch: afloat.pitch + pitch, roll: afloat.roll + roll, ..afloat };
    }

    /// A captain's guns after its step: run out at its enemy, and fired as its rank arms and paces them; and a barrel
    /// rolled over its stern when its enemy is close astern.
    fn captain_fires(&mut self, id: ShipId, wind_at: &impl Fn([f64; 2]) -> [f64; 2], events: &mut Vec<Event>) {
        let sightings = self.sightings(id);
        let Some(vessel) = self.ships.get_mut(&id) else { return };
        let Sailor::Captain(command) = &mut vessel.sailor else { return };
        let enemy = command.mind.target().and_then(|target| sightings.iter().find(|seen| seen.id == target));
        let wind = wind_at([vessel.ship.x, vessel.ship.y]);
        let own = own_of(vessel.hull, (&vessel.ship, &vessel.pose), (&vessel.damage, &vessel.guns), wind);
        let battery = command.mind.aim(&own, enemy, &mut self.draws);
        if let Some(side) = battery.run_out {
            events.push(Event::RunOut { ship: id, side });
        }
        if let Some(laid) = battery.fire {
            let seed = self.draws.seed();
            let commission = command.mind.commission;
            let laid = Lay { gun: commission.armed(laid.gun, command.mind.strength), ..laid };
            let (skill, carry) = (command.mind.build.skill, carry_of(&vessel.ship));
            let flag = Flag::numbered(commission.faction);
            self.balls.extend(volley(&laid, carry, skill, seed, self.clock, (id, flag)));
            vessel.guns.fired(laid.side, vessel.damage.crew_share(), true);
            vessel.guns.pace_reload(laid.side, commission.rank.scale().reload);
        }
        if battery.barrel {
            let flag = Flag::numbered(command.mind.commission.faction);
            let laid = lay(&vessel.ship, &vessel.pose, arms_of(vessel.hull), Side::Stern, vessel.guns.load, 0.0, None);
            self.roll_barrels(id, &laid, flag, events);
        }
    }

    /// A player's release: their lay fired, or why their guns would not.
    fn player_fires(&mut self, id: ShipId, order: &Orders, sea: (&impl Waters, f64), events: &mut Vec<Event>) {
        match self.fire_order(id, order.aim.as_ref(), sea) {
            Ok(laid) if laid.side == Side::Stern => self.roll_barrels(id, &laid, Flag::Player, events),
            Ok(laid) => self.player_volley(id, laid),
            Err(refusal) => events.push(Event::Refused { ship: id, refusal }),
        }
    }

    /// A player's laid battery fired: its scatter and its reload as its fitting trims them, and a broadside's weight
    /// and reload its class's (a bow gun is a lone gun on every hull, its whole ball at its own pace).
    fn player_volley(&mut self, id: ShipId, laid: Lay) {
        let trim = self.fittings.get(&id).map(|fitted| fitted.trim).unwrap_or_default();
        let Some(class) = self.ships.get(&id).map(|player| crate::class::class_of(player.hull)) else { return };
        let (weight, pace) = if laid.side.broadside() { (class.broadside, class.reload) } else { (1.0, 1.0) };
        let gun = crate::guns::Gun {
            yaw_spread_deg: laid.gun.yaw_spread_deg * trim.scatter,
            pitch_spread_deg: laid.gun.pitch_spread_deg * trim.scatter,
            share: laid.gun.share * weight,
            ..laid.gun
        };
        let laid = Lay { gun, ..laid };
        let seed = self.draws.seed();
        let Some(player) = self.ships.get_mut(&id) else { return };
        let carry = carry_of(&player.ship);
        self.balls.extend(volley(&laid, carry, LARGE_BOAT.skill, seed, self.clock, (id, Flag::Player)));
        // Its hands work its guns: whole, at the pace one player alone always loaded them; thinned, slower.
        player.guns.fired(laid.side, player.damage.crew_share(), true);
        player.guns.pace_reload(laid.side, RELOAD_SINGLEHANDED * pace * trim.reload);
    }

    /// Its Gunner's broadside, when he has one to fire: the side its own lay this tick does not take.
    fn gunner_fires(&mut self, id: ShipId, order: &Orders, (waters, time): (&impl Waters, f64)) {
        let own = order.aim.as_ref().and_then(|aim| self.laid(id, aim, waters, time)).map(|laid| laid.side);
        let afloat = self.ships.get(&id).is_some_and(|vessel| vessel.damage.fighting() && !vessel.guns.braced);
        if let Some(laid) = self.gunners_lay(id, own).filter(|_| afloat) {
            self.player_volley(id, laid);
        }
    }

    /// A ball's strike: its harm by zone (grape's men by its flight), rolled; the struck grace for the rest of the
    /// volley that made a captain strike; and a captain struck by a ship in the fight is provoked by it.
    pub(super) fn strike(&mut self, hit: &ShotEvent, events: &mut Vec<Event>) {
        let ShotEvent::Hit { shooter, target, zone, point, flight, gun, shot, sail, rigged } = *hit else {
            if let ShotEvent::Splash { point, .. } = *hit {
                events.push(Event::Splash { at: [point[0], point[1]] });
            }
            return;
        };
        let gun = crate::guns::Gun { crew: gun.crew * shot_reach(shot, flight), ..gun };
        let loaded = gun;
        let gun = self.fitted_gun(gun, shooter, target, zone);
        // A ball in the rigging cuts down men by a share of its own (`shot_harm`), which the crew perks reach as their
        // fitting scales the gun's men: so many fewer, or more, as a tougher, or softer, crew would lose.
        let men = if zone == Zone::Rig && loaded.crew > 0.0 { gun.crew / loaded.crew } else { 1.0 };
        let clock = self.clock;
        // Its fire burns by the ball's own scale: the shooter's level strength (a captain's raised guns; a player's 1),
        // times what both ships' fittings made of the ball.
        let strength =
            self.ships.get(&shooter).and_then(|vessel| vessel.command()).map_or(1.0, |command| command.mind.strength);
        let bite = FIRE_HP * strength * if loaded.hull > 0.0 { gun.hull / loaded.hull } else { 1.0 };
        // A ball strikes only another flag, so whoever fired it, a player or another faction's captain, is a foe.
        let shooter_in_fight = self.ships.contains_key(&shooter);
        let Some(vessel) = self.ships.get_mut(&target) else { return };
        let (tough, braced, floor) = match &vessel.sailor {
            Sailor::Captain(command) => {
                let graced = command.struck_at.is_some_and(|at| clock - at <= STRUCK_GRACE_S);
                (SHIP_TOUGHNESS, false, if graced { 1.0 } else { 0.0 })
            }
            Sailor::Player => (PLAYER_CREW_TOUGHNESS, vessel.guns.braced, 0.0),
        };
        let roll = self.draws.draw();
        let mut hurt = shot_harm(&gun, zone, braced, roll, tough / men);
        // A ball whose shooter can do its target no harm (four levels or more below it) sets no fire either.
        let burns = (zone == Zone::Hull || (zone == Zone::Rig && rig_fire(shot))) && gun.hull > 0.0;
        // A ball of a side of many guns takes its share of a Sloop's ball's harm and of its chance to set it alight.
        hurt.fire = burns && self.draws.draw() < fire_chance(shot) * gun.share;
        let hurt = vessel.damage.shared(hurt, gun.share);
        let (floor, stood) = match self.fittings.get_mut(&target) {
            Some(fitted) => {
                let was = fitted.stood;
                (fitted.stand(&mut vessel.damage, &hurt, floor), fitted.stood && !was)
            }
            None => (floor, false),
        };
        let state = vessel.damage.apply_burning(hurt, clock, floor, bite);
        // A ball it stood through (Hard to Kill) took nothing for its Carpenter to patch.
        if let Some(fitted) = self.fittings.get_mut(&target).filter(|_| !stood) {
            fitted.owe(&hurt);
        }
        let rig = sail.filter(|_| zone == Zone::Rig);
        let part = match rig {
            None => Part::Hull,
            Some(sail) if vessel.rigging.lost(sail) => Part::Rig,
            Some(_) => Part::Sail,
        };
        events.push(Event::Hit { ship: target, at: unposed(&vessel.ship, &vessel.pose, point), part });
        match rig.and_then(|sail| vessel.rigging.struck(sail, hurt.sail, vessel.damage.max_sail)) {
            Some(Torn::Sail(sail)) => {
                // Its drive loses the torn sail's share: its canvas holds no more than its standing sails give.
                vessel.damage.sail =
                    vessel.damage.sail.min((vessel.damage.max_sail * vessel.rigging.standing()).floor());
                events.push(Event::SailLost { ship: target, sail });
            }
            Some(Torn::Mast(mast)) => events.push(Event::MastFell { ship: target, mast }),
            None => {}
        }
        if let Sailor::Captain(command) = &mut vessel.sailor {
            if state == Some(State::Struck) {
                command.struck_at = Some(clock);
            }
            if shooter_in_fight {
                command.mind.provoke(shooter);
            }
        }
        if let Some(state) = state {
            events.push(Event::State { ship: target, state });
        }
        self.struck_by(shooter, target, (zone, rigged), state);
    }

    /// Each player's hands mend their ship if nothing hurt it lately and no hostile captain who would take it lies
    /// near.
    fn mend(&mut self, wind_at: &impl Fn([f64; 2]) -> [f64; 2]) {
        let captains = self.ids(true);
        for id in self.ids(false) {
            let Some(sighting) = self.ships.get(&id).map(|player| sighting_of(id, player, self.daylight)) else {
                continue;
            };
            let hostile_near = captains.iter().any(|captain| {
                // A friendly captain, under the players' flag, takes no player's ship.
                let Some(vessel) = self.ships.get(captain).filter(|vessel| vessel.flag() != Flag::Player) else {
                    return false;
                };
                let Some(command) = vessel.command() else { return false };
                let wind = wind_at([vessel.ship.x, vessel.ship.y]);
                let own = own_of(vessel.hull, (&vessel.ship, &vessel.pose), (&vessel.damage, &vessel.guns), wind);
                let would = command.mind.would_take(&own, &sighting);
                would && distance([vessel.ship.x, vessel.ship.y], [sighting.ship.x, sighting.ship.y]) < HOSTILE_NEAR_M
            });
            let clock = self.clock;
            let Some(player) = self.ships.get_mut(&id) else { continue };
            player.damage.mend(TICK_SECONDS, clock, hostile_near, player.rigging.standing());
            player.damage.sail = player.damage.sail.min((player.damage.max_sail * player.rigging.standing()).floor());
        }
    }

    /// A captain who has sunk leaves the fight, as does one not fighting who is past every ship it may fight (each
    /// player's, and each afloat captain's of another faction), or, engaged by no captain, has been out of all their
    /// guns' reach for its give-up time, `CHASE_GIVE_UP_S`. One struck or going down never leaves but by sinking, and
    /// an ambush's captains leave it only by sinking.
    fn see_off(&mut self, events: &mut Vec<Event>) {
        let foes: Vec<(Flag, [f64; 2], f64)> = self
            .ships
            .values()
            .filter(|vessel| vessel.in_fight() && vessel.damage.fighting())
            .map(|vessel| {
                let reach =
                    lay(&vessel.ship, &vessel.pose, arms_of(vessel.hull), Side::Starboard, vessel.guns.load, 0.0, None);
                (vessel.flag(), [vessel.ship.x, vessel.ship.y], reach.reach)
            })
            .collect();
        // The ships a captain engages: one of them stays in its fight however far it is out of reach.
        let hunted: Vec<ShipId> = (self.ships.values().filter_map(|vessel| vessel.command()))
            .filter(|command| command.gone.is_none() && command.mind.mode == Mode::Engage)
            .filter_map(|command| command.mind.target())
            .collect();
        let clock = self.clock;
        for id in self.ids(true) {
            let Some(vessel) = self.ships.get_mut(&id) else { continue };
            let (at, own) = ([vessel.ship.x, vessel.ship.y], vessel.flag());
            let others = || foes.iter().filter(|(flag, ..)| *flag != own);
            let nearest = others().map(|(_, foe, _)| distance(at, *foe)).fold(f64::INFINITY, f64::min);
            let out_of_reach = !hunted.contains(&id) && others().all(|(_, foe, reach)| distance(at, *foe) > *reach);
            let (sunk, struck) =
                (vessel.damage.state == State::Sunk, matches!(vessel.damage.state, State::Struck | State::Sinking));
            let Sailor::Captain(command) = &mut vessel.sailor else { continue };
            let engaging = command.mind.mode == Mode::Engage;
            // A friendly ship holds no crew for boarders: one that struck sails off at once.
            let yielded = vessel.damage.state == State::Struck && own == Flag::Player;
            // Out of every foe's guns and not engaging: it breaks off once that has lasted its give-up time.
            command.out_of_reach_since =
                if out_of_reach && !engaging && !struck { command.out_of_reach_since.or(Some(clock)) } else { None };
            let broke_off = command.out_of_reach_since.is_some_and(|since| clock - since >= CHASE_GIVE_UP_S);
            let end = if sunk {
                Some(End::Sunk)
            } else if yielded || !self.ambush && (nearest > DESPAWN_BEYOND || broke_off) && !engaging && !struck {
                // One who struck lies hove to for boarders until it is scuttled.
                Some(End::Gone)
            } else {
                None
            };
            if let Some(end) = end {
                command.gone = Some(end);
                events.push(Event::Gone { ship: id, end });
            }
        }
    }
}

/// Each colours struck and each going down of the tick told again as its own event, after the rest.
fn told(events: &mut Vec<Event>) {
    let again: Vec<Event> = events
        .iter()
        .filter_map(|event| match *event {
            Event::State { ship, state: State::Struck } => Some(Event::Struck { ship }),
            Event::State { ship, state: State::Sinking } => Some(Event::Sinking { ship }),
            _ => None,
        })
        .collect();
    events.extend(again);
}
