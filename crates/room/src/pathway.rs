//! A hub town's Pathway Gate, where the missions begun from its node are begun (`gear::missions::of_node`): each
//! mission's mouth a quest place of its own laid round the gate's arch, numbered as the page and the server number it
//! (`mouthOf`, client/src/game/missions.ts), its foes (a mission's guards or watch) standing on the ride's side just
//! past the arch, and a player out of a mission's run stood under the arch, facing into the town. The page asks the
//! player walking out through the arch whether to begin a mission waiting or set out into the forest
//! (`pathwayGate.ts`); one who declines is turned back, stood under the arch as one out of a run.

use crate::entrances::{BEFORE_DOOR_M, MOUTH_REACH_M};
use crate::forest_room::refused;
use crate::{PlayerId, Room};
use combat::sight::apart;
use gear::Refusal;
use gear::quests::Place;

/// How far past the gate's line toward the ride a mouth's foes stand round, metres: clear of the arch's towers (3.5 m
/// out, `city::gate`) by more than the spread they stand in.
const PAST_ARCH_M: f64 = 10.0;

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

    /// Where the foes of quest place `place` stand round: past the Pathway Gate's arch on the ride's side for a mouth
    /// laid at it, else at the place itself.
    pub(crate) fn stands_round(&self, place: &Place) -> [f64; 2] {
        match self.pathway {
            Some([x, y, inward]) if place.at == [x, y] => {
                [x - libm::sin(inward) * PAST_ARCH_M, y + libm::cos(inward) * PAST_ARCH_M]
            }
            _ => place.at,
        }
    }

    /// The door a player out of the run behind mouth `number` comes out of: the gate's arch and the bearing into the
    /// town, for a mission begun from this room's node, its mouths numbered from 0 in the missions' file's order; none
    /// for any other number, or a room with no gate.
    pub(crate) fn pathway_mouth(&self, number: usize) -> Option<([f64; 2], f64)> {
        let [x, y, inward] = self.pathway?;
        gear::missions::of_node(self.quests.node.as_deref()?).nth(number).map(|_| ([x, y], inward))
    }

    /// Whether `at` stands within the gate's mouths' reach of its arch's middle; never in a room with no gate.
    pub(crate) fn near_gate(&self, at: [f64; 2]) -> bool {
        self.pathway.is_some_and(|[x, y, _]| apart(at, [x, y]) <= MOUTH_REACH_M)
    }

    /// Turns back a player standing at `at` who declined the gate's question: stood under the arch on the town's side,
    /// facing in, as one out of a run is. Answers 0, else why not: away from the gate, or in a room with none.
    pub(crate) fn turn_back(&mut self, player: PlayerId, at: [f64; 2]) -> u8 {
        let Some([x, y, inward]) = self.pathway.filter(|_| self.near_gate(at)) else {
            return refused(Refusal::NotAtWay);
        };
        let under = [x + libm::sin(inward) * BEFORE_DOOR_M, y - libm::cos(inward) * BEFORE_DOOR_M];
        self.stand_facing(player, under, inward);
        0
    }
}

#[cfg(test)]
#[path = "pathway_tests.rs"]
mod pathway_tests;
