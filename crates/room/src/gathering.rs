//! A resource node gathered with E held: begun within reach while standing, alive and unmounted with room for its
//! resource, and the nodes whose resource a player's stock holds full.

use crate::asks::{Gathering, MOUNTED, NODE_REACH, OUT_OF_REACH, ResourceNode, STOCK_FULL};
use crate::{PlayerId, Room, Standing};

impl Room {
    pub(crate) fn gather(&mut self, player: PlayerId, node: u8) -> u8 {
        if let Some(refused) = self.gather_refused(player, node) {
            return refused;
        }
        let (Some(spot), Some(fighter)) = (self.resource_nodes.get(usize::from(node)), self.fighter(player)) else {
            return OUT_OF_REACH;
        };
        if !self.node_reached(&fighter.body, spot) {
            return OUT_OF_REACH;
        }
        let (since, at, health) = (self.clock, [fighter.body.x, fighter.body.y], fighter.health);
        let Some(found) = self.players.get_mut(&player) else { return OUT_OF_REACH };
        found.gathering = Some(Gathering { node, since, at, health, let_go: false });
        0
    }

    /// Why `player` may not gather `node` now, as its answer's code, wherever they stand: it does not stand for them
    /// (they gathered it and it has not returned for them), they are down, on horseback, or full of its resource.
    pub(crate) fn gather_refused(&self, player: PlayerId, node: u8) -> Option<u8> {
        let spot = self.resource_nodes.get(usize::from(node))?;
        let (Some(fighter), Some(found)) = (self.fighter(player), self.players.get(&player)) else {
            return Some(OUT_OF_REACH);
        };
        let dead = fighter.dead() || matches!(found.standing, Standing::Dead { .. });
        // On a sea island, only an account the sea says is landed there gathers, as only one scavenges.
        let landed = self
            .isle
            .as_ref()
            .and_then(|isle| isle.landed.as_ref())
            .is_none_or(|landed| found.owner.as_ref().is_some_and(|owner| landed.contains_key(owner)));
        if found.spent.iter().any(|&(spent, _)| spent == node) || dead || !landed {
            Some(OUT_OF_REACH)
        } else if found.mounted {
            Some(MOUNTED)
        } else if self.full_of(player).contains(&spot.resource) {
            Some(STOCK_FULL)
        } else {
            None
        }
    }

    /// The resources a player gathers no more of: those their stock is full of, unless a gather still counts toward a
    /// quest's goal, a bounty, a guild bounty or a patrol task, when it is gathered all the same and what the stock
    /// cannot hold is lost.
    #[must_use]
    pub fn full_of(&self, player: PlayerId) -> Vec<u8> {
        let Some(found) = self.players.get(&player) else { return Vec::new() };
        // While hauling, a gather goes into the haul, so the haul's stock is the one that fills.
        let hauling = found.character.passage.as_ref().filter(|dive| dive.here).map(|dive| &dive.haul.materials);
        let stock = hauling.unwrap_or(&found.character.materials);
        let full = (0..stock.resources.len()).filter(|&at| stock.resource(at) >= gear::character::STOCK_MOST);
        let mut full = full.filter_map(|at| u8::try_from(at).ok()).peekable();
        // The goals are read only once something is full, as a node is judged each tick it is worked.
        if full.peek().is_none() {
            return Vec::new();
        }
        let resources = &gear::catalogue::catalogue().resources;
        let quest = |resource: u8| {
            let id = resources.get(usize::from(resource)).map_or("", |found| found.id.as_str());
            found.character.goals_unmet().any(|(_, goal)| goal.met_by(&gear::quests::Event::Gather(id)))
        };
        // shortcut: a vein's deal (`Deed::Vein`) is not read as asking, so a full haul refuses its nodes; read it too
        // if a vein bounty is ever reported stuck.
        full.filter(|&resource| !quest(resource) && !self.wants(player, &gear::objectives::Feat::Gathered { resource }))
            .collect()
    }

    /// Whether a body reaches a node to gather it: within NODE_REACH across, on its level and with nothing solid
    /// between (`Room::within_reach`).
    pub(crate) fn node_reached(&self, body: &movement::Body, node: &ResourceNode) -> bool {
        libm::hypot(body.x - node.x, body.y - node.y) <= NODE_REACH && self.within_reach(body, [node.x, node.y, node.z])
    }
}
