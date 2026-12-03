//! A patrol's land: its island's resource at its layout's resource places (each a pile of that resource), every one
//! holding a node for everyone at once, worked by the skill whose material it is (`gather/`); it is spent for its
//! worker alone, standing still for everyone else, until it returns for them. It stands no camps of its own: its
//! fights are its garrison's (`garrison.rs`), its public events' and the houses' roads' groups', and its dungeons lie
//! behind its entrances (`entrances.rs`).

use crate::Room;
use crate::gather::{MaterialNode, Nodes};
use gear::Difficulty;
use movement::Terrain;

/// How many minutes of the world's clock (`Room::minute`) a node a player gathered stays spent for them. The world's
/// clock, not the room's ticks, as an empty room does not tick.
pub const RETURN_MINUTES: u64 = 9;

impl Room {
    /// Makes this node's room a patrol: `resource`'s nodes where its layout stands them (`places`, each on its
    /// section's floor), numbered in the layout's order as the page numbers them; and its dungeons' entrances, laid
    /// out from the node's id apart from them, and from the ways, landing zones, foes' sites and beacons the node's
    /// file set first (`entrances::Keeps`), then its story missions' mouths.
    pub fn start_patrol(&mut self, node: &str, resource: u8, places: &[[f64; 2]]) {
        let floor = &self.floor;
        let nodes = places.iter().map(|&[x, y]| MaterialNode::of_resource([x, y, floor.height_at(x, y)], resource));
        self.gather = Nodes::of(nodes.collect());
        self.patrol = true;
        let Some(section) = &self.section else { return };
        let dry = |x: f64, y: f64| crate::entrances::dry(&self.floor, x, y);
        let dungeons: Vec<(u32, dungeon::Style)> =
            (0..dungeon::PER_PATROL).map(|number| dungeon::of_patrol(node, number)).collect();
        let keeps = self.keeps(&section.ring, &section.spawns, places);
        self.entrances = crate::entrances::laid(node, &dungeons, &self.floor, &dry, &keeps);
        self.lay_mission_mouths(node, places);
    }

    /// Sets the difficulty the room's voyage set out at, and raises the garrison standing to it. Only Normal seas stand
    /// a Breach's gate, as a run asks its zone's Normal room alone whether its gate opened.
    pub fn set_difficulty(&mut self, difficulty: Difficulty) {
        self.difficulty = difficulty;
        if difficulty != Difficulty::Normal {
            self.breach_gate = None;
        }
        self.raise_garrison();
    }

    /// Keeps a patrol, an island or a forest's block going for a tick: each node a player gathered returns for them,
    /// in a patrol `RETURN_MINUTES` after, elsewhere once the day turns at 09:00 UTC; and they are sent the nodes they
    /// may gather now.
    pub(crate) fn keep_patrol(&mut self) {
        if !self.patrol && self.isle.is_none() && self.forest_block().is_none() {
            return;
        }
        let (minute, today, patrol) = (self.minute, self.day(), self.patrol);
        let returned = |&(_, at): &(u8, u64)| {
            if patrol { minute.saturating_sub(at) >= RETURN_MINUTES } else { gear::clock::day_of(at) < today }
        };
        for found in self.players.values_mut() {
            if found.spent.iter().any(returned) {
                found.spent.retain(|spent| !returned(spent));
                found.gear_changed = true;
            }
        }
        self.gathered.retain(|_, nodes| {
            nodes.retain(|spent| !returned(spent));
            !nodes.is_empty()
        });
    }
}

#[cfg(test)]
#[path = "patrol_tests.rs"]
mod patrol_tests;
