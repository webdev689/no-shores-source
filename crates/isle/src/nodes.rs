//! An island's nodes, where its life skills are worked: two or three of its own trees, one or two of its rocks and one
//! or two of its shrubs, each a piece of its dressing, drawn from its seed. A node stands at its piece's edge, beside
//! open ground a body works it from; a kind its dressing has no piece of, or none in reach, it has no node of. A block
//! of Explore's forest chooses its own among its tract's pieces the same way (`chosen`, `room::gather`).

use crate::catalog::{Role, catalog};
use crate::draws::Draws;
use crate::{Placement, Plan};
use movement::{Block, Heights, TUNING, Terrain};

/// What a node is, by the piece of the dressing it is: a tree, a rock (a boulder or an outcrop) or a shrub.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Growth {
    Tree,
    Rock,
    Shrub,
}

/// How many nodes of each an island holds, least and most, drawn evenly: as many as its dressing has room for.
const COUNTS: [Count; 3] = [(Growth::Tree, 2, 3), (Growth::Rock, 1, 2), (Growth::Shrub, 1, 2)];
/// How far apart two nodes stand at least, metres: trees grow in clumps, so not as far as a patrol's.
pub const NODES_APART_M: f64 = 12.0;
/// How far from a node a body stands to work it, metres: a body's width off its piece, and a little more.
pub const STAND_OFF_M: f64 = TUNING.radius + 0.25;
/// The ground a body works a node from: at least this high over the sea, metres, past the wet sand; and no steeper
/// than this rise over a metre, gentler than a walk's steepest.
const STAND_ABOVE_M: f64 = 0.5;
const STAND_STEEPEST: f64 = 0.6;
/// How many pieces each kind tries before it settles for fewer nodes.
const TRIES: usize = 40;
/// The four ways off a piece a body may stand, as (x, y): east, south, west and north.
const WAYS: [[i8; 2]; 4] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/// How many nodes of a kind a dressing holds, least and most.
pub type Count = (Growth, usize, usize);
/// What nodes are chosen among: a dressing's pieces, the ground they stand on, and the blocks their solids stand as.
pub type Dressed<'laid> = (&'laid [Placement], &'laid Heights, &'laid [Block]);

/// A node: the placement it is, by its place in the plan's list, what it is, where it stands (its piece's edge) and
/// where a body stands to work it, in the island's own frame.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Node {
    pub placement: usize,
    pub growth: Growth,
    pub at: [f64; 2],
    pub stand: [f64; 2],
}

impl Growth {
    /// What a module of a role is as a node, if it is one.
    #[must_use]
    pub fn of(role: Role) -> Option<Self> {
        match role {
            Role::Tree => Some(Self::Tree),
            Role::Boulder | Role::Outcrop => Some(Self::Rock),
            Role::Shrub => Some(Self::Shrub),
            _ => None,
        }
    }
}

impl Plan {
    /// Its nodes, drawn from its seed on a stream of their own so they move nothing else of the island (`chosen`).
    #[must_use]
    pub fn nodes(&self) -> Vec<Node> {
        chosen(&COUNTS, Draws::of(self.seed, 11), (&self.placements, &self.ground, &self.blocks))
    }
}

/// A dressing's nodes, as `draws` draws them: of each kind of `counts` in turn, as many as the counts draw, each a
/// piece of that kind `NODES_APART_M` from every node before it with open ground beside it.
#[must_use]
pub fn chosen(counts: &[Count], mut draws: Draws, dressed: Dressed<'_>) -> Vec<Node> {
    let placements = dressed.0;
    let mut found: Vec<Node> = Vec::new();
    for &(growth, least, most) in counts {
        let role_of = |placement: &Placement| catalog().module(placement.module).role;
        let pieces: Vec<usize> =
            (0..placements.len()).filter(|&at| Growth::of(role_of(&placements[at])) == Some(growth)).collect();
        let wanted = least + draws.index(most - least + 1);
        let mut laid = 0;
        for _ in 0..TRIES {
            if laid >= wanted {
                break;
            }
            let Some(&placement) = draws.pick(&pieces) else { break };
            let apart = |at: [f64; 2]| {
                found.iter().all(|node| libm::hypot(node.at[0] - at[0], node.at[1] - at[1]) >= NODES_APART_M)
            };
            if let Some((at, stand)) = beside(dressed, placement).filter(|&(at, _)| apart(at)) {
                found.push(Node { placement, growth, at, stand });
                laid += 1;
            }
        }
    }
    found
}

/// Where a node of a placement stands and where a body stands to work it: on the first of the four ways off its middle
/// with open ground there, the way toward the dressing's middle first, at the edge of the piece's own solids that way
/// (its middle, for one with none) and `STAND_OFF_M` past it.
fn beside((placements, ground, blocks): Dressed<'_>, placement: usize) -> Option<([f64; 2], [f64; 2])> {
    let piece = placements.get(placement)?;
    let [x, y, _] = piece.at;
    let own = crate::dressing::blocks(&[*piece]);
    let inward = |way: &[i8; 2]| f64::from(way[0]) * x + f64::from(way[1]) * y;
    let mut ways = WAYS;
    ways.sort_by(|one, other| inward(one).total_cmp(&inward(other)));
    ways.into_iter().find_map(|way| {
        let edge = own.iter().map(|block| reach_along(block, [x, y], way)).fold(0.0, f64::max);
        let way = way.map(f64::from);
        let at = [x + way[0] * edge, y + way[1] * edge];
        let stand = [x + way[0] * (edge + STAND_OFF_M), y + way[1] * (edge + STAND_OFF_M)];
        open_ground(ground, blocks, stand).then_some((at, stand))
    })
}

/// Whether a body may stand at a point: on land, gentle enough, and clear of every solid by its width. Ground that
/// holds no height (a forest tract's past its banks) is no place to stand, nor is a point a metre from it: each
/// sample there reads the same wall, which would pass for level ground.
fn open_ground(ground: &Heights, blocks: &[Block], [x, y]: [f64; 2]) -> bool {
    let samples = [[0.0, 0.0], [1.0, 0.0], [-1.0, 0.0], [0.0, 1.0], [0.0, -1.0]];
    if !samples.iter().all(|[east, south]| ground.stands_at(x + east, y + south)) {
        return false;
    }
    let height = |east: f64, south: f64| ground.height_at(x + east, y + south);
    let gentle = |east: f64, south: f64| ((height(east, south) - height(-east, -south)) * 0.5).abs() <= STAND_STEEPEST;
    let clear = blocks.iter().all(|block| {
        let past = TUNING.radius;
        x < block.min_x - past || x > block.max_x + past || y < block.min_y - past || y > block.max_y + past
    });
    let foot = height(0.0, 0.0);
    foot.is_finite() && foot >= STAND_ABOVE_M && gentle(1.0, 0.0) && gentle(0.0, 1.0) && clear
}

/// How far a block reaches from `middle` along one of the four ways, where it lies across that way's line; none
/// otherwise.
fn reach_along(block: &Block, [x, y]: [f64; 2], way: [i8; 2]) -> f64 {
    let (along_x, along_y) = (block.min_y <= y && y <= block.max_y, block.min_x <= x && x <= block.max_x);
    let reach = match way {
        [1, _] if along_x => block.max_x - x,
        [-1, _] if along_x => x - block.min_x,
        [_, 1] if along_y => block.max_y - y,
        [_, -1] if along_y => y - block.min_y,
        _ => 0.0,
    };
    reach.max(0.0)
}
