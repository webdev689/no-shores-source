//! Bearings between points, the turn between two bearings, and whether a straight line passes clear of the course's
//! blocks and the walls of the ground they stand on: what a lock, a blow, a shot and a foe's eyes all ask.

pub use movement::wrap;
use movement::{Block, Near, Terrain};

/// The bearing from one point to another on the ground, clockwise from north.
#[must_use]
pub fn bearing(from: [f64; 2], to: [f64; 2]) -> f64 {
    libm::atan2(to[0] - from[0], -(to[1] - from[1]))
}

/// How far apart two bearings are, 0 to PI.
#[must_use]
pub fn off(first: f64, second: f64) -> f64 {
    wrap(first - second).abs()
}

/// A bearing turned toward another by at most `most`.
#[must_use]
pub fn turned(from: f64, toward: f64, most: f64) -> f64 {
    let gap = wrap(toward - from);
    wrap(from + gap.clamp(-most, most))
}

/// The distance between two points on the ground.
#[must_use]
pub fn apart(first: [f64; 2], second: [f64; 2]) -> f64 {
    let (along_x, along_y) = (second[0] - first[0], second[1] - first[1]);
    (along_x * along_x + along_y * along_y).sqrt()
}

/// Whether the straight line from one point to another (x, y, z) passes clear of every block, each solid from its
/// underside to its top, and of the terrain's own walls. Only the blocks near the line are read, so a grid of them
/// answers as the whole list does, sooner.
#[must_use]
pub fn clear_line<B: Near + ?Sized>(blocks: &B, terrain: &dyn Terrain, from: [f64; 3], to: [f64; 3]) -> bool {
    !met(blocks, from, to, |_| false) && !terrain.line_walled(from, to)
}

/// Whether the straight line from one point to another meets a block that `skip` does not leave out.
fn met<B: Near + ?Sized>(blocks: &B, from: [f64; 3], to: [f64; 3], skip: impl Fn(&Block) -> bool) -> bool {
    // A point not finite is no plan: every block is read, as a line through NaN asks.
    let finite = [from[0], from[1], to[0], to[1]].iter().all(|value| value.is_finite());
    let crossed = |block: &Block| !skip(block) && crosses(block, from, to);
    if finite {
        blocks.near_area(from[0].min(to[0]), from[1].min(to[1]), from[0].max(to[0]), from[1].max(to[1])).any(crossed)
    } else {
        blocks.all().iter().any(crossed)
    }
}

/// How far above or below a body's feet a thing's foot may lie for the body to take, open, search, gather, read or use
/// it, metres: one a storey over or under is out of its reach.
pub const REACH_HEIGHT: f64 = 2.0;
/// How far over a thing's foot the line of reach to it aims, metres, so the line never runs under the ground.
pub const OVER_FOOT: f64 = 0.3;
/// How far short of a thing the line of reach to it ends, toward the body, metres: so the wall a lamp hangs on or a
/// reliquary stands set into never refuses it from the room's side, while the same wall still does from its far side.
pub const SHORT_OF_THING: f64 = 0.3;
/// How far short of a thing's own box the line of reach to it ends, metres, so its own solid never blocks it.
const SHORT_OF_BOX: f64 = 0.05;

/// Whether a body with its feet at `feet` reaches a thing lying, standing or hung with its foot at `foot`, however
/// near across each thing asks: its foot within REACH_HEIGHT of the feet, and a clear line from the body's chest to
/// SHORT_OF_THING short of the point OVER_FOOT over its foot, so nothing is taken through a wall, a floor or a roof.
#[must_use]
pub fn reaches<B: Near + ?Sized>(blocks: &B, terrain: &dyn Terrain, feet: [f64; 3], foot: [f64; 3]) -> bool {
    reach_line(blocks, terrain, feet, foot, |_| false)
}

/// Whether a body reaches a thing with its foot at `foot`, as `reaches` asks, where the thing stands as solids of its
/// own over its foot, as a wreck's hull over its heap or a passage's lamp, dead lamp or reliquary does: every block
/// standing over the foot is the thing's, and so is each block as tall as one of them that it touches (a hull lies in
/// several solids along its length, one alone over its heap); each is left out of the line.
#[must_use]
pub fn reaches_solid<B: Near + ?Sized>(blocks: &B, terrain: &dyn Terrain, feet: [f64; 3], foot: [f64; 3]) -> bool {
    let over = |block: &Block| {
        let across =
            foot[0] >= block.min_x && foot[0] <= block.max_x && foot[1] >= block.min_y && foot[1] <= block.max_y;
        across && block.top >= foot[2]
    };
    let overs: Vec<Block> = blocks.near(foot[0], foot[1]).filter(|block| over(block)).copied().collect();
    let touches = |one: &Block, other: &Block| {
        (one.top - other.top).abs() < 1e-9
            && one.min_x <= other.max_x
            && other.min_x <= one.max_x
            && one.min_y <= other.max_y
            && other.min_y <= one.max_y
    };
    let own = |block: &Block| over(block) || overs.iter().any(|stood| touches(stood, block));
    reach_line(blocks, terrain, feet, foot, own)
}

/// The line `reaches` and `reaches_solid` ask, leaving out the blocks `own` says are the thing's.
fn reach_line<B: Near + ?Sized>(
    blocks: &B,
    terrain: &dyn Terrain,
    feet: [f64; 3],
    foot: [f64; 3],
    own: impl Fn(&Block) -> bool,
) -> bool {
    let chest = [feet[0], feet[1], feet[2] + crate::tuning::CHEST];
    let end = short_of(chest, [foot[0], foot[1], foot[2] + OVER_FOOT], SHORT_OF_THING);
    (feet[2] - foot[2]).abs() <= REACH_HEIGHT && !met(blocks, chest, end, own) && !terrain.line_walled(chest, end)
}

/// Whether a body with its feet at `feet` reaches a thing standing as a box (west, north, east, south, its foot and
/// its top), which may stand as a block itself: its foot within REACH_HEIGHT of the feet, and a clear line from the
/// chest to just short of the point of the box nearest it.
#[must_use]
pub fn reaches_box<B: Near + ?Sized>(blocks: &B, terrain: &dyn Terrain, feet: [f64; 3], held: [f64; 6]) -> bool {
    let [west, north, east, south, foot, top] = held;
    let chest = [feet[0], feet[1], feet[2] + crate::tuning::CHEST];
    // max then min, not clamp, so a box with a NaN or its sides swapped answers rather than panics.
    let near = [chest[0].max(west).min(east), chest[1].max(north).min(south), chest[2].max(foot).min(top)];
    let end = short_of(chest, near, SHORT_OF_BOX);
    (feet[2] - foot).abs() <= REACH_HEIGHT && clear_line(blocks, terrain, chest, end)
}

/// The point `short` short of `to` toward `from`; `from` itself where `to` lies nearer than that.
fn short_of(from: [f64; 3], to: [f64; 3], short: f64) -> [f64; 3] {
    let gap = [from[0] - to[0], from[1] - to[1], from[2] - to[2]];
    let length = (gap[0] * gap[0] + gap[1] * gap[1] + gap[2] * gap[2]).sqrt();
    if length <= short {
        return from;
    }
    let back = short / length;
    [to[0] + gap[0] * back, to[1] + gap[1] * back, to[2] + gap[2] * back]
}

/// Whether the segment passes through the block's box, by the slabs between its faces.
fn crosses(block: &Block, from: [f64; 3], to: [f64; 3]) -> bool {
    let low = [block.min_x, block.min_y, block.bottom];
    let high = [block.max_x, block.max_y, block.top];
    let (mut enter, mut leave) = (0.0_f64, 1.0_f64);
    for axis in 0..3 {
        let span = to[axis] - from[axis];
        if span.abs() < 1e-12 {
            if from[axis] < low[axis] || from[axis] > high[axis] {
                return false;
            }
            continue;
        }
        let (first, second) = ((low[axis] - from[axis]) / span, (high[axis] - from[axis]) / span);
        enter = enter.max(first.min(second));
        leave = leave.min(first.max(second));
        if enter > leave {
            return false;
        }
    }
    true
}
