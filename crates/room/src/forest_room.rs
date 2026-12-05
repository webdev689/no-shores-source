//! A block of a hub town's forest as a room: its tract laid by the `wilds` crate from the hub, the week and the depth
//! alone, its ground the tract's heights with its solids, its section the ring round all its ground, and a navmesh
//! baked over its floor; a player stood at its arrival, or just inside its way on come back from the next block. Its
//! posts and spots are kept for what stands there. And the hub town's end of it, the ride's end, where a trip sets out
//! and comes home. The forest's asks are answered in turn as every ask is (`asks.rs`), done or with why not, the trip's
//! word kept with the character (`gear::trek`), by which the next room judges the arrival (`server/arrival.ts`).

use crate::asks::answer_code;
use crate::forest_dead::{block_seed, dead_of};
use crate::forest_dungeon::{BlockDoor, door_of, door_placement};
use crate::forest_waves::{Waves, waves_of};
use crate::garrison::ring_bounds;
use crate::{Floor, PlayerId, Room, Standing};
use combat::sight::apart;
use gear::Refusal;
use gear::trek::Trek;
use reach::Section;
use wilds::{Door, Tract};

/// How near a block's way in or way on a player stands to take it, and the ride's end to set out from it, metres.
pub const WAY_REACH_M: f64 = 6.0;
pub const RIDE_REACH_M: f64 = 15.0;
/// How far inside its way on a player come back from the next block stands, metres.
pub(crate) const INSIDE_WAY_M: f64 = 8.0;

/// An ask of the forest.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ForestAsk {
    /// Sets out from the hub town's ride's end into the forest's first block.
    SetOut,
    /// Goes on by the block's way on into the next, a block deeper.
    GoOn,
    /// Goes back by the block's way in into the block before it.
    GoBack,
    /// Goes home to the hub town by the block's way in.
    GoHome,
    /// Goes into the block's dungeon by its door (`forest_dungeon.rs`).
    EnterDungeon,
    /// Turns back at the hub town's Pathway Gate, the gate's question declined (`pathway.rs`).
    TurnBack,
}

/// A block's room's own: its hub town, the week whose forest it stands in and its depth, its ways, the ring a little
/// inside its floor's edge, its posts and spots, where what comes will stand, its waves where it is barren
/// (`forest_waves.rs`), its dungeon's door where it has one (`forest_dungeon.rs`), and its dead and its questline's
/// marks (`forest_dead.rs`).
#[derive(Clone, Debug, PartialEq)]
pub struct ForestBlock {
    pub hub: String,
    pub week: u64,
    pub depth: u32,
    pub way_in: Door,
    pub way_on: Door,
    pub floor: Vec<[f64; 2]>,
    pub posts: Vec<[f64; 2]>,
    pub spots: Vec<[f64; 2]>,
    pub waves: Option<Waves>,
    pub door: Option<BlockDoor>,
    pub dead: Vec<crate::forest_dead::Dead>,
    pub marks: crate::forest_dead::Marks,
}

/// What the room keeps of the forest: a block's own, its hub town's ride's end, or the block's whose dungeon it is.
#[derive(Debug)]
pub(crate) enum Forest {
    Block(Box<ForestBlock>),
    Ride { hub: String, at: [f64; 2] },
    Dungeon { hub: String, week: u64, depth: u32 },
}

pub(crate) fn refused(refusal: Refusal) -> u8 {
    answer_code(Err(refusal))
}

/// A tract's ground as its block's room stands bodies on it, and a page predicts them on it: its heights and the
/// blocks its modules stand as, its dungeon's door's among them.
#[must_use]
pub fn forest_ground(tract: &Tract) -> (Floor, Vec<movement::Block>) {
    let door = door_of(tract).and_then(|door| door_placement(tract, &door));
    let blocks =
        tract.blocks.iter().cloned().chain(door.map(|door| isle::dressing::blocks(&[door])).unwrap_or_default());
    (Floor::Island(Box::new(tract.ground.clone())), blocks.collect())
}

impl Room {
    /// A block of a hub town's forest from its tract, laid at `depth` of `hub`'s forest of `week`, its bands standing,
    /// its dead lying (`forest_dead.rs`) and its nodes standing, drawing from its forest's table (`gather/sites.rs`).
    #[must_use]
    pub fn forest(tract: &Tract, (hub, week, depth): (&str, u64, u32)) -> Self {
        let (floor, blocks) = forest_ground(tract);
        let section = Section {
            ring: tract.section.clone(),
            spawns: vec![tract.arrive],
            falls_kill: false,
            fall_zones: Vec::new(),
        };
        // Foes walk the floor alone: the navmesh is baked over it, not the banks the section holds too.
        let nav = navmesh::NavMesh::bake_on(&blocks, &floor, ring_bounds(&tract.floor), &navmesh::AGENT);
        let mut room = Self::on(floor, blocks, vec![(tract.arrive[0], tract.arrive[1])], Some(section), nav);
        room.facing = tract.facing;
        room.place = Some(gear::gate::Place::Forest);
        room.world_seed = block_seed((hub, week, depth));
        let (dead, marks) = dead_of(tract, (hub, week, depth));
        room.lay_dead_finds(&dead, marks);
        room.lay_chapel_chest(tract, hub);
        room.gather = crate::gather::Nodes::of_forest(tract, crate::forest_dead::forest_place(hub), &room.floor);
        room.forest = Some(Forest::Block(Box::new(ForestBlock {
            hub: hub.to_owned(),
            week,
            depth,
            way_in: tract.way_in,
            way_on: tract.way_on,
            floor: tract.floor.clone(),
            posts: tract.posts.clone(),
            spots: tract.spots.clone(),
            waves: waves_of(tract, hub, depth),
            door: door_of(tract),
            dead,
            marks,
        })));
        room.stand_forest_bands(tract, (hub, week, depth));
        room
    }

    /// Lays the hub town's end of its forest's ride, `at`, where a trip sets out and comes home. Answers whether
    /// `hub` has a forest.
    pub fn open_ride(&mut self, hub: &str, at: [f64; 2]) -> bool {
        if wilds::forest(hub).is_none() {
            return false;
        }
        self.forest = Some(Forest::Ride { hub: hub.to_owned(), at });
        true
    }

    /// The hub town, by its node id, whose forest this room stands in: a block's, or a block's dungeon's.
    #[must_use]
    pub fn forest_hub(&self) -> Option<&str> {
        match self.forest.as_ref()? {
            Forest::Block(block) => Some(&block.hub),
            Forest::Dungeon { hub, .. } => Some(hub),
            Forest::Ride { .. } => None,
        }
    }

    /// A block's own, when this room is one.
    #[must_use]
    pub fn forest_block(&self) -> Option<&ForestBlock> {
        match self.forest.as_ref() {
            Some(Forest::Block(block)) => Some(block),
            _ => None,
        }
    }

    /// Whether the clock's week is past the block's: its forest is gone, and only the way home is left.
    #[must_use]
    pub fn forest_turned(&self) -> bool {
        self.forest_block().is_some_and(|block| gear::clock::week_of(self.minute) > block.week)
    }

    /// Answers an ask of the forest: 0 done, the trip kept with the character saying where the player goes, else why
    /// not. None is answered while the player is fallen, nor away from the way asked (setting out, the ride's end or
    /// the Pathway Gate), and in a block whose week has turned only Home is.
    pub(crate) fn ask_forest(&mut self, player: PlayerId, ask: ForestAsk) -> u8 {
        let Some(fighter) = self.fighter(player).copied() else { return refused(Refusal::NoTrek) };
        let fallen = self.players.get(&player).is_some_and(|found| matches!(found.standing, Standing::Dead { .. }));
        if fighter.dead() || fallen {
            return refused(Refusal::Fallen);
        }
        if self.forest_turned() && ask != ForestAsk::GoHome {
            return refused(Refusal::ForestChanged);
        }
        let at = [fighter.body.x, fighter.body.y];
        match ask {
            ForestAsk::EnterDungeon => return self.enter_forest_dungeon(player, at),
            ForestAsk::TurnBack => return self.turn_back(player, at),
            _ => {}
        }
        let week_now = gear::clock::week_of(self.minute);
        let (way, reach, hub, week, depth) = match (ask, self.forest.as_ref()) {
            (ForestAsk::SetOut, Some(Forest::Ride { hub, at })) => (*at, RIDE_REACH_M, hub.clone(), week_now, 0),
            (ForestAsk::SetOut, _) | (_, None | Some(Forest::Ride { .. } | Forest::Dungeon { .. })) => {
                return refused(Refusal::NotInForest);
            }
            (_, Some(Forest::Block(block))) => {
                let way = if ask == ForestAsk::GoOn { block.way_on } else { block.way_in };
                (way.at, WAY_REACH_M, block.hub.clone(), block.week, block.depth)
            }
        };
        // The gate's question sets out from the Pathway Gate as well as from the ride's end.
        if apart(at, way) > reach && !(ask == ForestAsk::SetOut && self.near_gate(at)) {
            return refused(Refusal::NotAtWay);
        }
        if ask == ForestAsk::GoOn && self.forest_shut() {
            return refused(Refusal::WavesStanding);
        }
        let Some(found) = self.players.get_mut(&player) else { return refused(Refusal::NoTrek) };
        let (character, block) = (&mut found.character, (hub.as_str(), week, depth));
        let answer = match ask {
            ForestAsk::SetOut => {
                character.set_out(&hub, week);
                Ok(())
            }
            ForestAsk::GoOn => character.trek_on(block).map(|_| ()),
            ForestAsk::GoBack => character.trek_back(block).map(|_| ()),
            ForestAsk::GoHome => character.trek_home(block),
            ForestAsk::EnterDungeon | ForestAsk::TurnBack => Err(Refusal::NotAtWay),
        };
        found.gear_changed |= answer.is_ok();
        answer_code(answer)
    }

    /// As a player comes into the room with their character: in a block of their trip (or the one it left, a way that
    /// failed, `trek_step_back`), stood before its dungeon's door come out of it, just inside its way on, facing in,
    /// where they came back from the next block, else at its arrival, its dead as their character's week left them
    /// (`dead_arrived`); in its dungeon gone into by the door their trip is kept; in any other room it ends, and at the
    /// ride's end of the hub town it went home to they stand there, facing the town.
    pub(crate) fn forest_arrived(&mut self, player: PlayerId) {
        let (block, ride) = match self.forest.as_ref() {
            Some(Forest::Block(block)) => (Some((block.hub.clone(), block.week, block.depth, block.way_on)), None),
            Some(Forest::Ride { hub, at }) => (None, Some((hub.clone(), *at))),
            Some(Forest::Dungeon { hub, week, depth }) => {
                let block = (hub.clone(), *week, *depth);
                let gone_in =
                    |trek: &Trek| trek.dungeon && (&trek.hub, trek.week, trek.depth) == (&block.0, block.1, block.2);
                let Some(found) = self.players.get_mut(&player) else { return };
                if !found.character.trek.as_ref().is_some_and(gone_in) {
                    found.gear_changed |= found.character.trek.take().is_some();
                }
                return;
            }
            None => (None, None),
        };
        let Some(found) = self.players.get_mut(&player) else { return };
        if let Some((hub, week, depth, way_on)) = block {
            if found.character.trek_out_of_dungeon((&hub, week, depth)) {
                found.gear_changed = true;
                return self.stand_out_of_dungeon(player);
            }
            found.character.trek_step_back((&hub, week, depth));
            self.dead_arrived(player);
            let Some(found) = self.players.get_mut(&player) else { return };
            let here = |trek: &&Trek| trek.hub == hub && trek.week == week && trek.depth == depth;
            if found.character.trek.as_ref().filter(here).is_some_and(Trek::came_back) {
                let inside = [
                    way_on.at[0] + libm::sin(way_on.facing) * INSIDE_WAY_M,
                    way_on.at[1] - libm::cos(way_on.facing) * INSIDE_WAY_M,
                ];
                self.stand_facing(player, inside, way_on.facing);
            }
            return;
        }
        let Some(trek) = found.character.trek.take() else { return };
        found.gear_changed = true;
        let Some((_, at)) = ride.filter(|(hub, _)| trek.depth == 0 && *hub == trek.hub) else { return };
        let town = self.spawn_points.first().copied().unwrap_or((at[0], at[1]));
        self.stand_facing(player, at, libm::atan2(town.0 - at[0], -(town.1 - at[1])));
    }

    pub(crate) fn stand_facing(&mut self, player: PlayerId, at: [f64; 2], facing: f64) {
        let body = movement::Body { facing, ..crate::standing_on(&self.floor, &self.blocks, at[0], at[1]) };
        if let Some(found) = self.players.get_mut(&player) {
            found.fighter.body = body;
        }
    }
}

#[cfg(test)]
#[path = "forest_room_tests.rs"]
mod forest_room_tests;

/// What the forest gives beyond its own pay.
#[path = "forest_rewards.rs"]
pub(crate) mod forest_rewards;
