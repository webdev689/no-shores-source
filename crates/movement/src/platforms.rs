//! Moving platforms a body rides: a course with them standing among its blocks where they are this tick, and the
//! carry that moves a body standing on one along with it before the body's own step. The carry is a move of the
//! body's place alone, so a body that leaves the platform keeps only its own velocity, and it slides as a walk
//! does, so a wall stops a body the platform would carry into it and the platform slides on under it.

use crate::blocks::{Block, slide};
use crate::body::{Body, Mode};
use crate::near::Near;
use crate::terrain::Terrain;
use std::cell::OnceCell;

/// A course with moving platforms standing among its blocks for a tick, after them in order.
pub struct PlatformCourse<'a, B: Near + ?Sized> {
    blocks: &'a B,
    platforms: &'a [Block],
    every: OnceCell<Vec<Block>>,
}

impl<'a, B: Near + ?Sized> PlatformCourse<'a, B> {
    /// `blocks` with `platforms` standing where they are this tick.
    #[must_use]
    pub fn new(blocks: &'a B, platforms: &'a [Block]) -> Self {
        Self { blocks, platforms, every: OnceCell::new() }
    }
}

impl<B: Near + ?Sized> core::fmt::Debug for PlatformCourse<'_, B> {
    fn fmt(&self, formatter: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        formatter.debug_struct("PlatformCourse").field("platforms", &self.platforms).finish_non_exhaustive()
    }
}

impl<B: Near + ?Sized> Near for PlatformCourse<'_, B> {
    fn near(&self, x: f64, y: f64) -> impl Iterator<Item = &Block> {
        self.blocks.near(x, y).chain(self.platforms)
    }

    fn near_area(&self, west: f64, north: f64, east: f64, south: f64) -> impl Iterator<Item = &Block> {
        self.blocks.near_area(west, north, east, south).chain(self.platforms)
    }

    fn all(&self) -> &[Block] {
        self.every.get_or_init(|| self.blocks.all().iter().chain(self.platforms).copied().collect())
    }
}

/// A body carried by a platform that moved level from `was` to `now` this tick, among `blocks` (the platform standing
/// at `now` among them) on `terrain`: one standing on its top, its middle over it, moves with it as far as the way lets
/// it; any other body stays as it is.
#[must_use]
pub fn platform_ride<B: Near + ?Sized>(
    body: &Body,
    was: &Block,
    now: &Block,
    blocks: &B,
    terrain: &dyn Terrain,
) -> Body {
    let on = (was.min_x..=was.max_x).contains(&body.x) && (was.min_y..=was.max_y).contains(&body.y);
    if body.mode != Mode::Ground || !on || (body.z - was.top).abs() > 1e-9 {
        return *body;
    }
    let (x, y) = slide(blocks, terrain, body, now.min_x - was.min_x, now.min_y - was.min_y);
    Body { x, y, ..*body }
}
