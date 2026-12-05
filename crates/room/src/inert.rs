//! Foes the room moves itself, whose brains it leaves be (`Room::inert`): moved along the navmesh at their own pace,
//! as figures walking; a foe gone from the room at once; and the living player nearest a point.

use crate::{PlayerId, Room};
use combat::fighter::FighterId;
use combat::sight::{apart, bearing};
use movement::TICK_SECONDS;
use movement::blocks::ground_at;

/// A walker this near its goal, across, stands there.
const ARRIVED: f64 = 0.6;

impl Room {
    /// Moves a foe the room leaves be a step toward `to` along the navmesh, at `pace` metres a second, facing the
    /// way it goes: whether it stands there now. A foe no longer standing stands nowhere to move.
    pub(crate) fn walk_inert(&mut self, id: FighterId, to: [f64; 3], pace: f64) -> bool {
        self.walk_inert_on(id, to, pace, 0)
    }

    /// `walk_inert` along one of the room's meshes by its number (`Room::mesh_by`): a Breach gate's Bulwark its gate's.
    pub(crate) fn walk_inert_on(&mut self, id: FighterId, to: [f64; 3], pace: f64, mesh: usize) -> bool {
        let Some(foe) = self.foes.get(&id) else { return true };
        // Still being let down, it walks nowhere yet.
        if self.arriving(id) {
            return false;
        }
        let body = foe.fighter.body;
        let from = [body.x, body.y, body.z];
        if apart([from[0], from[1]], [to[0], to[1]]) <= ARRIVED {
            if let Some(foe) = self.foes.get_mut(&id) {
                (foe.fighter.body.vx, foe.fighter.body.vy, foe.fighter.body.moving) = (0.0, 0.0, false);
            }
            return true;
        }
        // `mesh_by`, its fields borrowed apart from the ways kept.
        let mesh =
            mesh.checked_sub(1).and_then(|at| self.quests.grounds.get(at)).map_or(&self.nav, |(_, _, mesh)| mesh);
        let way = self.inert_ways.entry(id).or_default();
        // A walker standing on a corner of its way finds that corner again in the path: the next point is past it.
        let ahead = |path: Vec<[f64; 3]>| {
            path.into_iter().skip(1).find(|point| apart([point[0], point[1]], [from[0], from[1]]) > 1e-9)
        };
        let next = mesh.find_path_kept(way, from, to).and_then(ahead).unwrap_or(to);
        let leg = apart([from[0], from[1]], [next[0], next[1]]).max(1e-9);
        let share = (pace * TICK_SECONDS / leg).min(1.0);
        let (x, y) = (from[0] + (next[0] - from[0]) * share, from[1] + (next[1] - from[1]) * share);
        let z = ground_at(&self.blocks, &self.floor, x, y, body.z);
        let facing = bearing([from[0], from[1]], [next[0], next[1]]);
        let Some(foe) = self.foes.get_mut(&id) else { return true };
        let moved = &mut foe.fighter.body;
        (moved.vx, moved.vy) = ((x - from[0]) / TICK_SECONDS, (y - from[1]) / TICK_SECONDS);
        (moved.x, moved.y, moved.z, moved.facing, moved.moving) = (x, y, z, facing, true);
        foe.fighter.aim = facing;
        false
    }

    /// A foe gone from the room at once, as a garrison's dead are once they have lain their time, and what it loosed or
    /// swung gone with it: no shot of one no longer here flies on, nor does a blow it began land.
    pub(crate) fn gone(&mut self, id: FighterId) {
        self.foes.remove(&id);
        self.board.forget(id);
        self.inert.remove(&id);
        self.inert_ways.remove(&id);
        self.names.remove(&id);
        self.quests.spoilless.remove(&id);
        self.shots.retain(|(shot, _)| shot.owner != id);
        self.pending.retain(|pending| pending.blow.striker != id);
    }

    /// The living player nearest a point, and where they stand.
    pub(crate) fn nearest_player(&self, point: [f64; 2]) -> Option<(PlayerId, [f64; 3])> {
        let living = self.players.iter().filter(|(_, player)| player.living());
        let at = |player: &crate::players::Player| {
            let body = player.fighter.body;
            [body.x, body.y, body.z]
        };
        let nearest = living.min_by(|one, two| {
            let far = |player: &crate::players::Player| apart([player.fighter.body.x, player.fighter.body.y], point);
            far(one.1).total_cmp(&far(two.1)).then(one.0.cmp(two.0))
        });
        nearest.map(|(id, player)| (*id, at(player)))
    }
}
