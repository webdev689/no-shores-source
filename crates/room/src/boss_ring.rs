//! A boss's ring in the world: in a node whose world boss fights in one, the boss's group posts at the middle of its
//! arena, on a mesh baked round it as the room opens. Once the boss fights, it and its group inside the ring's line
//! with a living player, a ring RADIUS_M round its post rises on the room's ground, and no body crosses it while it
//! stands (`movement::Fence`); it falls as the boss falls or no living player is left inside it.

use crate::garrison::square_baking;
use crate::{Floor, Room};
use ::foes::Rank;
use combat::fighter::FighterId;
use movement::{Body, Fence, Near, Terrain, standing};

/// The ring's radius, metres: inside the mesh baked round the arena, which reaches 35 m each way.
pub const RADIUS_M: f64 = 28.0;

/// The world bosses that fight in a ring, by their node's id and the place its layout names as their arena.
pub const RINGED: [(&str, &str); 1] = [("maw-shallows", "The Maw of the Shallows")];

/// A ringed boss's post: the garrison's post its group holds, and the ring's middle there.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Ring {
    pub post: usize,
    pub centre: [f64; 2],
}

/// Where a node's world boss fights in a ring, by the places its file names (each its name and middle): none for a
/// node whose boss has no ring.
pub fn arena_of<'a>(node: &str, mut places: impl Iterator<Item = (&'a str, [f64; 2])>) -> Option<[f64; 2]> {
    let (_, arena) = RINGED.iter().find(|(id, _)| *id == node)?;
    places.find(|(name, _)| name == arena).map(|(_, at)| at)
}

impl Room {
    /// Bakes the mesh round a ringed boss's arena whole, as the room opens and before its garrison stands, so its
    /// group posts there (`stand_garrison`) and thinks on it (`routes.rs`).
    pub(crate) fn bake_arena(&mut self, arena: [f64; 2]) {
        let Some((_, name)) = RINGED.iter().find(|(id, _)| self.quests.node.as_deref() == Some(*id)) else { return };
        self.quests.square = self.own_square();
        let (bounds, mut baking) = square_baking(&self.floor, self.blocks.all(), (arena[0], arena[1]));
        let mesh = loop {
            if let Some(mesh) = baking.step(&self.floor) {
                break mesh;
            }
        };
        self.quests.grounds.push(((*name).to_owned(), bounds, mesh));
        self.ring = Some(Ring { post: usize::MAX, centre: arena });
    }

    /// The ring as it would stand round its boss's post, whether it stands now or not.
    fn fence_of(ring: Ring) -> Fence {
        Fence { x: ring.centre[0], y: ring.centre[1], radius: RADIUS_M }
    }

    /// The ring standing now, as the snapshot sends it: its middle's x and y and its radius; empty while it is down.
    #[must_use]
    pub fn boss_ring_seen(&self) -> Option<[f64; 3]> {
        self.floor.fence().map(|fence| [fence.x, fence.y, fence.radius])
    }

    /// Each tick: raises the ring once its boss fights, it, its group and those they called inside its line with a
    /// living player, and lets it fall once the boss has fallen or no living player is left inside.
    pub(crate) fn keep_boss_ring(&mut self) {
        let Some(ring) = self.ring.filter(|ring| ring.post < self.garrison.len()) else { return };
        let fence = Self::fence_of(ring);
        let holds = |body: &Body| fence.holds(body.x, body.y);
        let living = |found: &&crate::players::Player| {
            !found.fighter.dead() && !matches!(found.standing, crate::Standing::Dead { .. })
        };
        let player_inside = self.players.values().filter(living).any(|found| holds(&found.fighter.body));
        let group: Vec<FighterId> = self.garrison[ring.post].standing.clone();
        // The group as it stands, and every foe one of it called: none may be left outside as it rises.
        let called = |foe: &&crate::foes::Foe| foe.caller.is_some_and(|caller| group.contains(&caller));
        let posted = group.iter().filter_map(|id| self.foes.get(id));
        let foes = posted.chain(self.foes.values().filter(called)).filter(|foe| !foe.fighter.dead());
        let mut boss = None;
        let mut all_inside = true;
        for foe in foes {
            all_inside &= holds(&foe.fighter.body);
            if foe.brain.rank == Rank::Boss {
                boss = Some(foe);
            }
        }
        let stands = self.floor.fence().is_some();
        let rises = boss.is_some_and(|boss| boss.brain.target().is_some()) && all_inside;
        let up = player_inside && boss.is_some() && (stands || rises);
        if up != stands
            && let Floor::Land(_, kept) = &mut self.floor
        {
            *kept = up.then_some(fence);
        }
    }

    /// Where a foe a caller calls stands: `spot`, or, across a ring standing from its caller at `caller`, just inside
    /// the caller's side of it on the same line from the middle.
    pub(crate) fn on_callers_side(&self, caller: [f64; 2], spot: [f64; 3]) -> [f64; 3] {
        let Some(fence) = self.floor.fence() else { return spot };
        let kept = fence.keep(&standing(caller[0], caller[1]), standing(spot[0], spot[1]));
        [kept.x, kept.y, spot[2]]
    }

    /// Whether a ring standing parts two points: an ally on one side revives no one on the other.
    pub(crate) fn ring_parts(&self, one: [f64; 2], other: [f64; 2]) -> bool {
        self.floor.fence().is_some_and(|fence| !fence.same_side(one, other))
    }

    /// Whether a body stands within `radius` of `at` across the ground and `height` above or below it, and on its side
    /// of a boss's ring standing: what a spell, a leap or a burst from there reaches.
    pub(crate) fn reaches(&self, at: [f64; 3], body: &Body, radius: f64, height: f64) -> bool {
        let near = libm::hypot(body.x - at[0], body.y - at[1]) <= radius && (body.z - at[2]).abs() <= height;
        near && !self.ring_parts([at[0], at[1]], [body.x, body.y])
    }

    /// Whether a ring standing parts two fighters where they stand: a spell cast from one side strikes no foe on the
    /// other.
    pub(crate) fn ring_parts_fighters(&self, one: FighterId, other: FighterId) -> bool {
        let feet = |id| self.fighter(id).map(|at: &combat::Fighter| [at.body.x, at.body.y]);
        feet(one).zip(feet(other)).is_some_and(|(one, other)| self.ring_parts(one, other))
    }
}

#[cfg(test)]
#[path = "boss_ring_tests.rs"]
mod boss_ring_tests;
