//! How a fight begins: a captain called to a player's ship, met at sea, enlisted, or set upon them in an ambush, and
//! the player's ship put to sea in it.

use super::{CAPTAIN, Command, Fight, PLAYER, SPAWN_RING, SPAWN_TRIES, Sailor, Vessel, sink_depth};
use crate::arms::arms_of;
use crate::boost::Boost;
use crate::captain::Captain;
use crate::damage::Damage;
use crate::gunnery::Guns;
use crate::ranks::Commission;
use crate::rigging::Rigging;
use crate::shots::ShipId;
use sailing::HullKind;
use sailing::pose::pose_of;
use sailing::ship::Ship;
use sailing::waters::Waters;
use std::f64::consts::TAU;

impl Fight {
    /// A player's Sloop and one captain of `commission` in its rank's hull, called to it (`call_captain`): `PLAYER`
    /// and `CAPTAIN`.
    pub fn begin(
        ship: Ship,
        commission: Commission,
        seed: u32,
        waters: &impl Waters,
        time: f64,
    ) -> Result<Fight, String> {
        Self::begin_in((ship, HullKind::Sloop), commission, seed, waters, time)
    }

    /// `begin` with the player's ship of `hull`, sound, its numbers its class's.
    pub fn begin_in(
        (ship, hull): (Ship, HullKind),
        commission: Commission,
        seed: u32,
        waters: &impl Waters,
        time: f64,
    ) -> Result<Fight, String> {
        let mut fight = Fight::new(seed);
        fight.put_to_sea_kept(PLAYER, (ship, hull), [1.0; 3], waters, time);
        fight.call_captain(CAPTAIN, &ship, commission, waters, time)?;
        Ok(fight)
    }

    /// A player's Sloop, sound, put to sea as `ship` under number `id`.
    pub fn put_to_sea(&mut self, id: ShipId, ship: Ship, waters: &impl Waters, time: f64) {
        self.put_to_sea_kept(id, (ship, HullKind::Sloop), [1.0; 3], waters, time);
    }

    /// A player's ship of `hull` put to sea as `ship` under number `id` with the hurts it keeps: the shares of its
    /// hull, canvas and men it has left (each to the whole point or man, never under one point of hull), its hull
    /// points, canvas and men its class's (`class.rs`).
    pub fn put_to_sea_kept(
        &mut self,
        id: ShipId,
        (ship, hull): (Ship, HullKind),
        kept: [f64; 3],
        waters: &impl Waters,
        time: f64,
    ) {
        let pose = pose_of(&ship, hull.hull(), waters, time);
        let mut damage = Damage::new(crate::class::class_of(hull).build(), true);
        let [hull_share, sail_share, crew_share] =
            kept.map(|share| if share.is_finite() { share.clamp(0.0, 1.0) } else { 1.0 });
        damage.hull = (damage.max_hull * hull_share).round().max(1.0);
        damage.sail = (damage.max_sail * sail_share).round();
        damage.crew = (damage.max_crew * crew_share).round();
        let (guns, rigging, boost) = (Guns::new(), Rigging::new(hull), Boost::default());
        self.ships.insert(id, Vessel { hull, ship, pose, damage, guns, rigging, boost, sailor: Sailor::Player });
    }

    /// A captain of `commission` in its rank's hull under number `id` put to sea on the ring round `near`, where the
    /// water floats it, heading across its waters on a slant, and brought in close (`closed_on`): the first place on
    /// the ring that can be, else the first that floats, standing off; or why none comes.
    pub fn call_captain(
        &mut self,
        id: ShipId,
        near: &Ship,
        commission: Commission,
        waters: &impl Waters,
        time: f64,
    ) -> Result<(), String> {
        let hull = commission.hull().hull();
        let mut standing_off = None;
        for _ in 0..SPAWN_TRIES {
            let bearing = self.draws.draw() * TAU;
            let out = self.draws.between(SPAWN_RING[0], SPAWN_RING[1]);
            let (x, y) = (near.x + libm::sin(bearing) * out, near.y - libm::cos(bearing) * out);
            let at = Ship { x, y, heading: 0.0, ahead: 0.0, abeam: 0.0, turn: 0.0, sail_way: 0.0, rung: 0 };
            if pose_of(&at, hull, waters, time).aground {
                continue;
            }
            let to_near = crate::captain::course::heading_to([x, y], [near.x, near.y]);
            let slant = if self.draws.draw() < 0.5 { 1.0 } else { -1.0 } * (0.6 + self.draws.draw() * 0.9);
            let heading = (to_near + slant).rem_euclid(TAU);
            let at = Ship { heading: if heading < TAU { heading } else { 0.0 }, ..at };
            let seed_drawn = self.draws.seed();
            if let Some((brought, _)) = self.closed_on(id, (at, hull), [near.x, near.y], waters, time) {
                self.enlist(id, brought, commission, seed_drawn, waters, time);
                return Ok(());
            }
            standing_off = standing_off.or(Some((at, seed_drawn)));
        }
        let (at, seed_drawn) = standing_off.ok_or("There is no open water for a captain near the Sloop.")?;
        self.enlist(id, at, commission, seed_drawn, waters, time);
        Ok(())
    }

    /// A fight between the player's Sloop and a captain of `commission` already at sea: the captain's at `captain`,
    /// cruising on its heading, its temper and every chance of the fight drawn from its `seed`.
    pub fn meet(
        ship: Ship,
        captain: Ship,
        commission: Commission,
        seed: u32,
        waters: &impl Waters,
        time: f64,
    ) -> Fight {
        let mut fight = Fight::new(seed);
        fight.put_to_sea(PLAYER, ship, waters, time);
        fight.enlist(CAPTAIN, captain, commission, seed, waters, time);
        fight
    }

    /// A fight among captains already at sea, with no player in it: each of `captains` (its ship cruising on its
    /// heading, its commission and its seed) under a number from `CAPTAIN` on, in turn, and every chance of the fight
    /// drawn from the first one's seed.
    pub fn among(captains: &[(Ship, Commission, u32)], waters: &impl Waters, time: f64) -> Fight {
        let mut fight = Fight::new(captains.first().map_or(0, |&(_, _, seed)| seed));
        for (&(ship, commission, seed), id) in captains.iter().zip(CAPTAIN..) {
            fight.enlist(id, ship, commission, seed, waters, time);
        }
        fight
    }

    /// The player's Sloop, as `put_to_sea` puts it, set upon by `captains` (each where and how it is given, under a
    /// number from `CAPTAIN` on, its temper drawn from its own seed), and every chance of the fight drawn from `seed`.
    /// Each comes to fight it at once: bold, whatever its temper, and cruising straight for it when out of sight.
    /// A captain set where the water does not float it is refused: aground, it could never close nor sink.
    /// An ambush is fought to the end: no captain sails off, the player's ship never goes down (a ball or a fire
    /// leaves it a point of hull), and it is over once every captain is beaten (`Fight::beaten`).
    pub fn ambush(
        ship: Ship,
        captains: &[(Ship, Commission, u32)],
        seed: u32,
        waters: &impl Waters,
        time: f64,
    ) -> Result<Fight, String> {
        Self::ambush_in((ship, HullKind::Sloop), captains, seed, waters, time)
    }

    /// `ambush` with the player's ship of `hull`, sound, its numbers its class's.
    pub fn ambush_in(
        (ship, hull): (Ship, HullKind),
        captains: &[(Ship, Commission, u32)],
        seed: u32,
        waters: &impl Waters,
        time: f64,
    ) -> Result<Fight, String> {
        let mut fight = Fight { ambush: true, ..Fight::new(seed) };
        fight.put_to_sea_kept(PLAYER, (ship, hull), [1.0; 3], waters, time);
        if let Some(player) = fight.ships.get_mut(&PLAYER) {
            player.damage.least_hull = 1.0;
        }
        for (&(captain, commission, its_seed), id) in captains.iter().zip(CAPTAIN..) {
            if pose_of(&captain, commission.hull().hull(), waters, time).aground {
                return Err(format!("Captain {id} is set where the water does not float it."));
            }
            fight.enlist(id, captain, commission, its_seed, waters, time);
            if let Some(Sailor::Captain(command)) = fight.ships.get_mut(&id).map(|vessel| &mut vessel.sailor) {
                command.mind.temper = crate::captain::Temper::Bold;
                let toward = crate::captain::course::heading_to([captain.x, captain.y], [ship.x, ship.y]);
                command.mind.cruise = toward.rem_euclid(TAU);
            }
        }
        Ok(fight)
    }

    /// A captain of `commission` under number `id` in its rank's hull at `ship`, cruising on its heading, its temper
    /// drawn from `seed`, its hull as strong as its rank makes it and striking where its rank strikes.
    pub fn enlist(
        &mut self,
        id: ShipId,
        ship: Ship,
        commission: Commission,
        seed: u32,
        waters: &impl Waters,
        time: f64,
    ) {
        self.enlist_in(id, ship, (commission, commission.hull()), seed, waters, time);
    }

    /// As `enlist`, a captain sailing `hull` rather than its rank's: a friendly ship of the traffic keeps its own.
    pub fn enlist_in(
        &mut self,
        id: ShipId,
        ship: Ship,
        (commission, hull): (Commission, HullKind),
        seed: u32,
        waters: &impl Waters,
        time: f64,
    ) {
        let mind = Captain::new(commission, seed, ship.heading, arms_of(hull)).in_hull(hull);
        let damage = commission.damage_in(hull, 1.0);
        let under = sink_depth(seed, arms_of(hull));
        let command = Command { mind, under, struck_at: None, gone: None, boarded: false, out_of_reach_since: None };
        let vessel = Vessel {
            hull,
            pose: pose_of(&ship, hull.hull(), waters, time),
            ship,
            damage,
            guns: Guns::new(),
            rigging: Rigging::new(hull),
            boost: Boost::default(),
            sailor: Sailor::Captain(Box::new(command)),
        };
        self.ships.insert(id, vessel);
    }
}
