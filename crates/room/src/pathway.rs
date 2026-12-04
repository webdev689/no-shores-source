//! A hub town's Pathway Gate, where the missions begun from its node are begun (`gear::missions::of_node`): each
//! mission's mouth a quest place of its own laid round the gate's arch, numbered as the page and the server number it
//! (`mouthOf`, client/src/game/missions.ts), and a player out of a mission's run stood under the arch, facing into the
//! town. The page offers a mission waiting as the player walks out through the arch (`pathwayGate.ts`).

use crate::Room;
use gear::quests::Place;

/// How far round the gate's arch each mouth's quest place reaches, where a guard's kill goal stands its foes (m).
const MOUTH_REACH_M: f64 = 20.0;

impl Room {
    /// Lays the mouths of the missions begun from this room's node at its Pathway Gate, `gate` the arch's middle and
    /// the bearing into the town (radians clockwise from north).
    pub fn open_pathway(&mut self, gate: [f64; 3]) {
        self.pathway = Some(gate);
        let Some(node) = self.quests.node.clone() else { return };
        for mission in gear::missions::of_node(&node) {
            let place = Place { name: mission.mouth.clone(), at: [gate[0], gate[1]], radius: MOUTH_REACH_M };
            self.quests.places.push(place);
        }
    }

    /// The door a player out of the run behind mouth `number` comes out of: the gate's arch and the bearing into the
    /// town, for a mission begun from this room's node, whose mouths are numbered past a patrol's dungeons' as a
    /// patrol's are; none for any other number, or a room with no gate.
    pub(crate) fn pathway_mouth(&self, number: usize) -> Option<([f64; 2], f64)> {
        let [x, y, inward] = self.pathway?;
        let index = number.checked_sub(dungeon::PER_PATROL)?;
        gear::missions::of_node(self.quests.node.as_deref()?).nth(index).map(|_| ([x, y], inward))
    }
}

#[cfg(test)]
#[path = "pathway_tests.rs"]
mod pathway_tests;
