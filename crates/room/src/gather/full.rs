//! A full bag, as the owner's decision has it (A Full Bag Still Gathers While Something Asks for It, and What It
//! Cannot Hold Is Lost): a material whose stock is at its most is left out of a node's draw unless something asks
//! for a gather of it, a quest's goal, a bounty, a guild bounty or a patrol task, each while the gather would count.
//! One asked for stays in the draw, counts, and what the stock cannot hold is lost. A node left nothing to draw is
//! refused, and the page is told so it offers none. While diving, an island's resource fills the haul's stock.

use super::MaterialNode;
use crate::{PlayerId, Room};
use gear::character::STOCK_MOST;
use gear::errand::Material;
use gear::objectives::Feat;
use gear::ship::materials::ShipMaterial;
use gear::skills::Table;

impl Room {
    /// The materials `player`'s stock is full of that nothing asks them to gather: left out of every node's draw.
    #[must_use]
    pub(crate) fn left_out(&self, player: PlayerId) -> Vec<Material> {
        let Some(found) = self.players.get(&player) else { return Vec::new() };
        let character = &found.character;
        // While hauling, an island's resource goes into the haul, so the haul's stock is the one that fills.
        let hauling = character.passage.as_ref().filter(|dive| dive.here).map(|dive| &dive.haul.materials);
        let island = hauling.unwrap_or(&character.materials);
        let resources = (0..island.resources.len()).filter(|&at| island.resource(at) >= STOCK_MOST);
        let ship = ShipMaterial::ALL.into_iter().filter(|&ship| character.materials.ship.of(ship) >= STOCK_MOST);
        let mut full = resources.map(Material::Island).chain(ship.map(Material::Ship)).peekable();
        // The goals are read only once something is full, as a node is judged each tick it is worked.
        if full.peek().is_none() {
            return Vec::new();
        }
        full.filter(|&material| !self.asks_for(player, material)).collect()
    }

    /// Whether anything would count a gather of `material` by `player`: a quest's goal, or what `wants` reads.
    fn asks_for(&self, player: PlayerId, material: Material) -> bool {
        let Some(found) = self.players.get(&player) else { return false };
        let event = gear::quests::Event::Gather(gear::skills::id_of(material));
        let resource = match material {
            Material::Island(at) => u8::try_from(at).ok(),
            Material::Ship(_) => None,
        };
        // shortcut: a vein's deal (`Deed::Vein`) is not read as asking, so a full haul refuses its nodes; read it too
        // if a vein bounty is ever reported stuck.
        let unmet = |lane| found.character.unmet_in(self.quest_defs(), lane).any(|(_, goal)| goal.met_by(&event));
        gear::quests::LANES.into_iter().any(unmet) || self.wants(player, &Feat::Gathered { resource })
    }

    /// The table `node` draws from for `player`, what their full stock leaves out not in it; none where the node draws
    /// from no table.
    pub(crate) fn draw_of(&self, player: PlayerId, node: &MaterialNode) -> Option<Table> {
        let left_out = self.left_out(player);
        self.table_of(node).map(|table| table.without(node.skill, |material| left_out.contains(&material)))
    }

    /// Whether `node` has nothing to draw but what `left_out` leaves out.
    pub(crate) fn drawn_full(&self, node: &MaterialNode, left_out: &[Material]) -> bool {
        !left_out.is_empty()
            && self
                .table_of(node)
                .is_some_and(|table| table.of(node.skill).iter().all(|drawn| left_out.contains(&drawn.material)))
    }

    /// The numbers of the nodes standing for `player` that their full stock refuses (`STOCK_FULL`), a pool fished
    /// with the rod among them, sent with their gear so the page offers none of them.
    #[must_use]
    pub fn full_of(&self, player: PlayerId) -> Vec<u8> {
        let left_out = self.left_out(player);
        if left_out.is_empty() {
            return Vec::new();
        }
        self.nodes_for(player).filter(|(_, node)| self.drawn_full(node, &left_out)).map(|(number, _)| number).collect()
    }
}
