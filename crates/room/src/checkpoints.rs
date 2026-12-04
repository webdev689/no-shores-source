//! An activity's checkpoints, after Destiny's: the ground a company has won, where its fallen stand again by their
//! own respawn. In a dungeon, each room whose band has fallen, each seal broken and the Court once its Boss wakes, each
//! at the doorway its room is entered by, facing in, and each landing of a great space once a living player stands on
//! it, at the landing; in a mission, each group's post once it is cleared. The fallen
//! stand at the won checkpoint farthest along, or before any at the way in. In a run's room, kept to one company, a
//! band holds the ground its fall won, standing no more while anyone is in it, so no company fights back through rooms
//! it cleared; a shared room's bands, and an empty run's, stand again after their wait, and an Abyss wipe stands every
//! one (`abyss.rs`). A band standing again gives up every landing won past it.

use crate::{EventKind, Room};
use combat::sight::{apart, bearing};
use dungeon::{Cell, Dungeon, SIDES};
use movement::Body;

/// What wins a checkpoint: a garrison post's group fallen (by the post's number), a seal broken (by its number), the
/// Court's Boss woken, or a great space's landing stood on (by its cell).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Won {
    Post(usize),
    Seal(usize),
    Court,
    Landing(usize),
}

/// How near a landing's checkpoint a living player's feet stand to win it, across and up or down (m).
const LANDED_M: (f64, f64) = (dungeon::CELL_M / 2.0, 1.0);

/// One checkpoint: where a fallen player stands at it (x, y, z), the way they face, how far along the activity it lies
/// (in a dungeon, `progress` of its ground; a mission post's distance from its first spawn), and what wins it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Checkpoint {
    pub at: [f64; 3],
    pub facing: f64,
    pub along: f64,
    pub won: Won,
}

/// How far along a dungeon each cell lies, as its checkpoints rank: the main way's step a walk to it leaves the main
/// way at, its steps off the main way after it breaking ties alone; none where no walk reaches. A walk's own length
/// would rank a seal down a long side way past a space crossed after it, and so stand the fallen before that space.
pub(crate) fn progress(dungeon: &Dungeon) -> Vec<Option<f64>> {
    let mut joined: Vec<Option<(u32, u32)>> = vec![None; dungeon.cells.len()];
    let mut todo = std::collections::VecDeque::new();
    for (step, &cell) in (0_u32..).zip(&dungeon.main_way) {
        if joined[cell].is_none() {
            joined[cell] = Some((step, 0));
            todo.push_back(cell);
        }
    }
    while let Some(cell) = todo.pop_front() {
        let Some((step, off)) = joined[cell] else { continue };
        for next in dungeon.walk_from(cell) {
            if joined[next].is_none() {
                joined[next] = Some((step, off + 1));
                todo.push_back(next);
            }
        }
    }
    let past = f64::from(u32::try_from(dungeon.cells.len()).unwrap_or(u32::MAX)) + 1.0;
    joined.iter().map(|found| found.map(|(step, off)| f64::from(step) + f64::from(off) / past)).collect()
}

/// A great space's landing's checkpoint: at the landing, facing into the space from its way in and out of it from its
/// way out, as far along as the landing lies.
fn landing_of(dungeon: &Dungeon, along: &[Option<f64>], space: &dungeon::Space, cell: usize) -> Option<Checkpoint> {
    let inside = |next: &usize| dungeon.cells[*next] == Cell::Void || dungeon.room_at(*next) == Some(space.floor);
    let inner = SIDES.into_iter().filter_map(|side| dungeon.beside(cell, side)).find(inside)?;
    let at = dungeon.standing_point(cell);
    let (from, to) = if cell == space.entry {
        ([at[0], at[1]], dungeon.centre(inner))
    } else {
        (dungeon.centre(inner), [at[0], at[1]])
    };
    let along = (*along.get(cell)?)?;
    Some(Checkpoint { at, facing: bearing(from, to), along, won: Won::Landing(cell) })
}

/// Where a body stands at a dungeon room's checkpoint, and the way it faces: at the middle of the doorway cell the walk
/// from the way in reaches first, facing in from the cell before it; none for a room no doorway opens.
pub(crate) fn doorway_of(dungeon: &Dungeon, walks: &[u32], room: usize) -> Option<([f64; 3], f64)> {
    let doorways: Vec<usize> = dungeon.frames.iter().map(|frame| frame.cell).collect();
    let cells = dungeon.rooms.get(room)?.cells.iter().copied();
    let entered = cells.filter(|cell| doorways.contains(cell)).min_by_key(|&cell| (walks[cell], cell))?;
    let before = SIDES
        .into_iter()
        .filter_map(|side| dungeon.beside(entered, side))
        .filter(|&cell| dungeon.cells[cell] != Cell::Rock && dungeon.room_at(cell) != Some(room))
        .min_by_key(|&cell| (walks[cell], cell))?;
    let at = dungeon.standing_point(entered);
    Some((at, bearing(dungeon.centre(before), [at[0], at[1]])))
}

impl Room {
    /// A dungeon's checkpoints: each room `bands` names by its post's number, then each seal of an Elite Dungeon and
    /// its Court in the end room, then each great space's landings, its way in's and its way out's.
    pub(crate) fn lay_dungeon_checkpoints(&mut self, dungeon: &Dungeon, bands: &[(usize, usize)]) {
        let walks = crate::encounter_plan::walks(dungeon);
        let along = progress(dungeon);
        let mut laid = Vec::new();
        // The Court is the last checkpoint, past every step of the main way.
        let last = f64::from(u32::try_from(dungeon.main_way.len()).unwrap_or(u32::MAX)) + 1.0;
        let mut lay = |room: usize, won: Won| {
            let cells = dungeon.rooms.get(room).map_or(&[][..], |found| &found.cells[..]);
            let nearest = cells.iter().filter_map(|&cell| along[cell]).min_by(f64::total_cmp).unwrap_or(0.0);
            let along = if won == Won::Court { last } else { nearest };
            if let Some((at, facing)) = doorway_of(dungeon, &walks, room) {
                laid.push(Checkpoint { at, facing, along, won });
            }
        };
        for &(post, room) in bands {
            lay(room, Won::Post(post));
        }
        if let Some(encounters) = self.encounters.as_ref() {
            for (seal, plan) in encounters.plan.seals.iter().enumerate() {
                lay(plan.room, Won::Seal(seal));
            }
            lay(dungeon.end(), Won::Court);
        }
        for space in &dungeon.spaces {
            laid.extend([space.entry, space.exit].iter().filter_map(|&cell| landing_of(dungeon, &along, space, cell)));
        }
        self.respawning.checkpoints = laid;
    }

    /// A mission's checkpoints: each of its garrison's posts, facing the encounter's last stand, along by its distance
    /// from the first spawn. Any other node lays none.
    pub(crate) fn lay_post_checkpoints(&mut self) {
        if self.clearing.as_ref().is_none_or(|clearing| clearing.clear != gear::rewards::Clear::Mission) {
            return;
        }
        let first = self.spawn_points.first().copied().unwrap_or_default();
        let last = self.encounter.as_ref().map(|encounter| [encounter.last_stand[0], encounter.last_stand[1]]);
        let laid = self.garrison.iter().enumerate().filter(|(_, post)| !post.arrival).map(|(number, post)| {
            let at = [post.at[0], post.at[1]];
            // The last stand's own post faces the room's way: it has nowhere further on to face.
            let facing = last.filter(|last| apart(at, *last) > 0.5).map_or(self.facing, |last| bearing(at, last));
            Checkpoint { at: post.at, facing, along: apart(at, [first.0, first.1]), won: Won::Post(number) }
        });
        self.respawning.checkpoints = laid.collect();
    }

    /// Whether a checkpoint's ground is won now: its group fallen, its seal broken, or the Court's Boss woken (with no
    /// seal, once reached).
    fn won(&self, won: Won) -> bool {
        match won {
            Won::Post(post) => self.garrison.get(post).is_some_and(|found| found.cleared_at.is_some()),
            Won::Seal(seal) => self.encounters.as_ref().is_some_and(|encounters| {
                encounters.seals.get(seal).is_some_and(|found| found.state == crate::encounters::SealState::Broken)
            }),
            // With seals the Boss wakes as the last breaks; with none it is awake from the first, so the Court's is won
            // only once a living player has stood in it with the Boss (Fury's clock begun).
            Won::Court => self.encounters.as_ref().is_some_and(|encounters| {
                let court = &encounters.court;
                court.woke_at.is_some() && (!encounters.plan.seals.is_empty() || court.fury_from.is_some())
            }),
            Won::Landing(cell) => self.respawning.landed.contains(&cell),
        }
    }

    /// Each landing a living player's feet stand on, near its checkpoint, is won for good.
    fn keep_landings(&mut self) {
        let (across, up) = LANDED_M;
        for checkpoint in &self.respawning.checkpoints {
            let (Won::Landing(cell), [x, y, z]) = (checkpoint.won, checkpoint.at) else { continue };
            let on = |found: &crate::players::Player| {
                let body = &found.fighter.body;
                let near = apart([body.x, body.y], [x, y]) <= across && (body.z - z).abs() <= up;
                found.living() && body.mode != movement::Mode::Air && near
            };
            if self.players.values().any(on) {
                self.respawning.landed.insert(cell);
            }
        }
    }

    /// A post's band standing again: every landing won farther along than the post's checkpoint is given up, as its
    /// checkpoint is, so no one stands again past a band that stands again (a wipe stands every band).
    pub(crate) fn give_up_landings(&mut self, post: usize) {
        let checkpoints = &self.respawning.checkpoints;
        let Some(along) = checkpoints.iter().find(|found| found.won == Won::Post(post)).map(|found| found.along) else {
            return;
        };
        let past =
            |cell: &usize| checkpoints.iter().any(|found| found.won == Won::Landing(*cell) && found.along > along);
        self.respawning.landed.retain(|cell| !past(cell));
    }

    /// The checkpoint the fallen stand at now, by its number among the room's: the won one farthest along, the later
    /// laid of two as far; none before any is won.
    pub(crate) fn checkpoint(&self) -> Option<usize> {
        let checkpoints = self.respawning.checkpoints.iter().enumerate();
        let won = checkpoints.filter(|(_, checkpoint)| self.won(checkpoint.won));
        won.max_by(|(_, one), (_, two)| one.along.total_cmp(&two.along)).map(|(number, _)| number)
    }

    /// A body standing at the checkpoint, facing in; none before any is won.
    pub(crate) fn at_checkpoint(&self) -> Option<Body> {
        let checkpoint = self.respawning.checkpoints.get(self.checkpoint()?)?;
        let [x, y, z] = checkpoint.at;
        let body = self.stand((x, y));
        // A dungeon's storeys stand over one another: the fallen stand on the checkpoint's own.
        let z = match self.floor {
            crate::Floor::Dungeon(_) => movement::blocks::ground_at(&self.blocks, &self.floor, x, y, z),
            _ => body.z,
        };
        Some(Body { facing: checkpoint.facing, z, ..body })
    }

    /// Whether a post's group holds the ground its fall won: in a run's room, kept to one company, while someone is in
    /// it; a shared room's groups stand again as any group does, so the next to come finds them.
    pub(crate) fn holds_ground(&self, post: usize) -> bool {
        let won = self.respawning.checkpoints.iter().any(|checkpoint| checkpoint.won == Won::Post(post));
        self.respawning.holds_ground && !self.players.is_empty() && won
    }

    /// Each tick, as the checkpoint stood at moves on to one farther along, every player is told, with no amount: the
    /// page takes an amount aimed at a player for a blow taken.
    pub(crate) fn keep_checkpoints(&mut self, was: Option<usize>) {
        self.keep_landings();
        let now = self.checkpoint();
        let along = |number: Option<usize>| number.and_then(|found| self.respawning.checkpoints.get(found));
        let farther = match (along(was), along(now)) {
            (_, None) => false,
            (None, Some(_)) => true,
            (Some(before), Some(after)) => after.along > before.along,
        };
        if farther {
            self.tell_all(EventKind::Checkpoint, 0.0);
        }
    }
}

#[cfg(test)]
#[path = "checkpoints_tests.rs"]
mod checkpoints_tests;
