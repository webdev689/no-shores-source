//! A patrol's dungeon as a room: the Forge's floor in the dungeon's own frame (x east, y south from its north-west
//! corner, its floor at 0 m), one spawn at the way in, and a navmesh over the whole dungeon kept to the floor joined to
//! the way in. Its garrison is the Grey Tithe's dungeon garrison standing where the Forge puts foes: its end foe (the
//! Reeve, a Miniboss, or an Elite Dungeon's own Boss) alone in the end room, and a band in each other room past the
//! way in's as far as the room's most foes allow, each room's on its free cells nearest its middle, its quiet cells
//! first, round its props. Beside the end foe's post stands the cache, shut while it stands; when it falls the cache
//! opens and every player then in the room finds a Vestige before it, theirs alone, and a second where the run's first
//! clear pays (`run_room.rs`).

use crate::dungeon_lines::clear_of;
use crate::garrison::{DUNGEON, Post, draws_of, index, node_seed, pack_rooms};
use crate::run::Run;
use crate::{Floor, NODE_FOES_MOST, PlayerId, Room};
use ::foes::Rank::{self, Miniboss};
use ::foes::roster::REEVE;
use combat::sight::bearing;
use dungeon::{CELL_M, Dungeon};
use movement::{Block, Terrain};
use navmesh::NavMesh;
use reach::Section;

/// How far the cache stands from the Reeve's post (m).
const CACHE_FROM_POST_M: f64 = 1.6;
/// The chest the page draws for the cache (`dungeonChest.ts`): half its width, and how far behind its front, away
/// from the post, it reaches with its lid thrown back open (m).
const CHEST_HALF_M: f64 = 0.45;
const CHEST_BACK_M: f64 = 0.82;
/// How far the portal's arch spans either side of its middle along its wall (m): the cache keeps out of that span of
/// the portal's cell, from the wall to the cell's middle, where a body comes to leave.
const ARCH_HALF_M: f64 = 1.3;
/// How far before the cache a Vestige lies (m).
const VESTIGE_BEFORE_M: f64 = 0.8;

/// A dungeon's cache: where it stands (x, y, z), the way it faces, where a Vestige thrown out of it comes to rest, the
/// post of the Reeve it lies by, and whether it stands open.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Cache {
    pub at: [f64; 3],
    pub facing: f64,
    pub vestige: [f64; 3],
    pub post: usize,
    pub open: bool,
}

/// The navmesh's cell in a dungeon: an eighth of the Forge's, so every wall lies on a cell's edge, and the bake holds
/// about a third of the columns the land's 0.25 m would over the dungeon's whole rectangle.
const NAV_CELL_M: f64 = CELL_M / 8.0;
/// How much of a free-standing solid's footprint the bake leaves out each way (m), down to `SOLID_KEPT_M` across: a
/// prop's or a fixture's (a rock, rubble, a brazier), and a pillar's or a landmark's no more than `FREE_MOST_M` each
/// way (a standing stone). The bake walls every cell a solid touches and erodes one cell more, so a rock would be kept
/// 0.4 to 0.8 m off where a body keeps its radius (0.35 m), closing the gaps beside it a body walks through and leaving
/// the floor round it off the mesh, where no foe finds a way to a player. Trimmed, the margin is 0.15 to 0.55 m, about
/// a body's, and the narrowest gap the mesh opens between two is 0.7 m, a body's width. A wall lies on a cell's edge
/// and keeps its 0.4 m, as do the jambs and a landmark's greater pieces, whose outlines a path must never cut.
const SOLID_TRIM_M: f64 = 0.25;
const SOLID_KEPT_M: f64 = 0.02;
const FREE_MOST_M: f64 = CELL_M / 2.0;

/// A dungeon room's navmesh: over the whole dungeon, its ground's lowest floors, the slabs between its storeys, its
/// solids and its blocks (an Ascent's pads, the balustrades and the ledges), kept to the floors the way in and each
/// great space's way out stand on, in cells of NAV_CELL_M: no foe crosses a great space.
pub(crate) fn baked(floor: &Floor, blocks: &[Block], first: (f64, f64), section: &Section) -> NavMesh {
    let fold = |pick: fn(f64, f64) -> f64, start: f64, axis: usize| {
        section.ring.iter().fold(start, |kept, corner| pick(kept, corner[axis]))
    };
    let bounds = navmesh::Bounds {
        min_x: fold(f64::min, f64::INFINITY, 0),
        min_y: fold(f64::min, f64::INFINITY, 1),
        max_x: fold(f64::max, f64::NEG_INFINITY, 0),
        max_y: fold(f64::max, f64::NEG_INFINITY, 1),
    };
    // A storey's way runs to the edge of a flight or over a room of the storey under it, as its floor does.
    let agent = navmesh::Agent { cell_size: NAV_CELL_M, walks_to_drops: true, ..navmesh::AGENT };
    let anchor = [first.0, first.1, floor.height_at(first.0, first.1)];
    match floor {
        // On the lowest floors, the slabs over them and the solids its colliders: a solid read as ground would make the
        // floor beside it too steep to walk, and narrow every doorway past a body's width. Each solid stands a body's
        // height at least over its own floor, since the ground walls a solid however low: no path runs over a pool's
        // rim or a dais. A free-standing one's footprint is trimmed by SOLID_TRIM_M, so the mesh keeps off a rock about
        // as far as a body does.
        Floor::Dungeon(ground) => {
            let trimmed = |low: f64, high: f64| {
                let cut = SOLID_TRIM_M.min((high - low - SOLID_KEPT_M) / 2.0).max(0.0);
                (low + cut, high - cut)
            };
            let standing = |(number, &[min_x, min_y, max_x, max_y, bottom, top]): (usize, &[f64; 6])| {
                let small = max_x - min_x <= FREE_MOST_M && max_y - min_y <= FREE_MOST_M;
                // The hidden vault's walls are kept whole, as the jambs are, so no path cuts past their ends.
                let walled = ground.jambs.contains(&number) || ground.is_wall(number);
                let free = ground.loose.contains(&number) || (small && !walled);
                let ((min_x, max_x), (min_y, max_y)) = if free {
                    (trimmed(min_x, max_x), trimmed(min_y, max_y))
                } else {
                    ((min_x, max_x), (min_y, max_y))
                };
                Block { min_x, min_y, max_x, max_y, top: top.max(bottom + agent.height), bottom }
            };
            let mut solids: Vec<Block> = ground.slabs();
            solids.extend(ground.solids().iter().enumerate().map(standing));
            // An Ascent's pads too, so no foe paths up their sides or off their tops.
            solids.extend(blocks.iter().map(|pad| Block { top: pad.top.max(pad.bottom + agent.height), ..*pad }));
            // A gap a body fits through between a trimmed solid and another, kept open.
            let first = solids.len() - blocks.len() - ground.solids().len();
            let grid = (NAV_CELL_M, [bounds.min_x, bounds.min_y]);
            crate::dungeon_gaps::open(&mut solids[first..first + ground.solids().len()], ground.solids(), grid);
            let anchors: Vec<[f64; 3]> = core::iter::once(anchor).chain(ground.beyond.iter().copied()).collect();
            NavMesh::bake_anchored(&solids, &crate::dungeon_bake::Lowest(ground), bounds, &agent, &anchors)
        }
        Floor::Flat | Floor::Dark | Floor::Sea(_) | Floor::Land(..) | Floor::Deck(_) | Floor::Island(_) => {
            NavMesh::bake_anchored(&[], floor, bounds, &agent, &[anchor])
        }
    }
}

/// The rooms where nothing breaks: an Elite Dungeon's seals' and its Court's, whose pieces fill their floors.
#[must_use]
pub fn unbroken_rooms(dungeon: &Dungeon, plan: Option<&crate::encounter_plan::EncounterPlan>) -> Vec<usize> {
    let Some(plan) = plan else { return Vec::new() };
    plan.seals.iter().map(|seal| seal.room).chain([dungeon.end()]).collect()
}

/// A room's band size: as many foes as the cells its props leave free for them.
fn band_size(cells: usize) -> usize {
    dungeon::posts_for(cells)
}

/// A gallery's balustrades, a great space's ledges and a chamber's climbed pieces (a chapel's dais) as blocks, which a
/// body climbs and drops from, as its pads are.
#[must_use]
pub fn climbed_blocks(dungeon: &Dungeon) -> Vec<Block> {
    let block = |[min_x, min_y, max_x, max_y, bottom, top]: [f64; 6]| Block { min_x, min_y, max_x, max_y, top, bottom };
    let ledges = dungeon.spaces.iter().flat_map(|space| &space.ledges);
    let climbed = dungeon.chamber.iter().flat_map(|chamber| chamber.boxes(dungeon::ChamberStands::Climbed));
    dungeon.balustrades.iter().chain(ledges).copied().chain(climbed).map(block).collect()
}

/// Where a fall kills in a dungeon: over each great space, inside its rim of rock, (min x, min y, max x, max y).
#[must_use]
pub fn fall_zones(dungeon: &Dungeon) -> Vec<[f64; 4]> {
    let zone = |space: &dungeon::Space| {
        let (column, row) = dungeon.squares[space.block];
        let (west, north) = (column as f64 * dungeon::BLOCK_M, row as f64 * dungeon::BLOCK_M);
        [west + CELL_M, north + CELL_M, west + dungeon::BLOCK_M - CELL_M, north + dungeon::BLOCK_M - CELL_M]
    };
    dungeon.spaces.iter().map(zone).collect()
}

/// The most of `rooms` (in walk order) whose bands come under `most`, spread evenly along them: the middle of each of
/// as many equal stretches.
fn spread(dungeon: &Dungeon, rooms: &[usize], most: usize) -> Vec<usize> {
    let size = |room: &usize| band_size(dungeon.rooms[*room].cells.len());
    for count in (0..=rooms.len()).rev() {
        let spread: Vec<usize> = (0..count).map(|nth| rooms[(2 * nth + 1) * rooms.len() / (2 * count)]).collect();
        if spread.iter().map(size).sum::<usize>() < most {
            return spread;
        }
    }
    Vec::new()
}

/// The rooms that stand a band, by walk from the way in: every room past the way in's but the end, the hidden vault and
/// a great space's.
/// When their bands and the Reeve would pass `most`, the rooms of the main way first, the most that fit spread evenly
/// along it; then each vault while foes remain, so its room is guarded; then the others, spread evenly along the walk.
fn band_rooms(dungeon: &Dungeon, most: usize) -> Vec<usize> {
    let end = dungeon.end();
    let mut rooms: Vec<usize> =
        (0..dungeon.rooms.len()).filter(|&room| room != end && room != dungeon.way_in.room).collect();
    // Nothing waits in the hidden vault nor in an alcove: their walls keep every foe out; nor in a great space,
    // crossed on its ledges.
    rooms.retain(|&room| Some(room) != dungeon.hidden && !dungeon.alcoves.contains(&room) && !dungeon.in_space(room));
    rooms.sort_by_key(|&room| (dungeon.rooms[room].walk, room));
    let size = |room: &usize| band_size(dungeon.rooms[*room].cells.len());
    let on_way = |room: &usize| dungeon.rooms[*room].cells.iter().any(|cell| dungeon.main_way.contains(cell));
    let (way, rest): (Vec<usize>, Vec<usize>) = rooms.iter().partition(|room| on_way(room));
    let (vaults, others): (Vec<usize>, Vec<usize>) = rest.iter().partition(|room| dungeon.vaults.contains(room));
    // The Reeve stands too: the bands take what is left of the room's most.
    let mut chosen = spread(dungeon, &way, most);
    let mut left = most - chosen.iter().map(size).sum::<usize>();
    for vault in vaults {
        if size(&vault) < left {
            left -= size(&vault);
            chosen.push(vault);
        }
    }
    chosen.extend(spread(dungeon, &others, left));
    chosen.sort_by_key(|&room| (dungeon.rooms[room].walk, room));
    chosen
}

impl Room {
    /// A patrol's dungeon by its number as its patrol's shared room, its garrison standing at the patrol's island band
    /// of `levels`, its first clear at Normal paying the day's while it is its island's dungeon of the day: none for a
    /// number past the patrol's dungeons.
    #[must_use]
    pub fn dungeon(patrol: &str, number: usize, levels: Option<(u8, u8)>) -> Option<Self> {
        if number >= dungeon::PER_PATROL {
            return None;
        }
        let (seed, style) = dungeon::of_patrol(patrol, number);
        let (name, laid) = (format!("{patrol}--dungeon-{number}"), Dungeon::forge(seed, style));
        let mut room = Self::laid_dungeon(&name, &laid, levels, (REEVE, Miniboss), Some(Run::today(patrol, number)))?;
        room.place = Some(gear::gate::Place::PatrolDungeon);
        room.source = gear::Source::Dungeon;
        room.island = gear::activities::island_of(patrol).map(|island| island.continent);
        Some(room)
    }

    /// The room of a laid dungeon: `name` seeds its world, `levels` is its foes' band, `end` the type and rank that
    /// stands alone in its end room, and `run` what its run carries, known before its garrison stands. A Boss's end is
    /// an Elite Dungeon's, which lays its encounters (`encounters.rs`). Gated by its tier alone until its maker says
    /// what place it is. None where its floor cannot be made.
    pub(crate) fn laid_dungeon(
        name: &str,
        dungeon: &Dungeon,
        levels: Option<(u8, u8)>,
        end: (u8, Rank),
        run: Option<Run>,
    ) -> Option<Self> {
        // An Elite Dungeon, whose end is its Boss, lays its encounters: an Ascent's pads are the blocks a body climbs.
        let plan = (end.1 == Rank::Boss).then(|| crate::encounter_plan::plan_encounters(dungeon));
        let pads = plan.as_ref().map(crate::encounter_plan::EncounterPlan::pads).unwrap_or_default();
        let unbroken = unbroken_rooms(dungeon, plan.as_ref());
        let mut room = Self::dungeon_ground(name, dungeon, pads, &unbroken, run)?;
        let bands = room.stand_dungeon_garrison(dungeon, levels, end);
        // Its chests keep out of its seals' rooms, whose pieces fill their floors.
        let kept: Vec<usize> = plan.iter().flat_map(|plan| plan.seals.iter().map(|seal| seal.room)).collect();
        if let Floor::Dungeon(ground) = &room.floor {
            room.finds = crate::finds::Finds::of_dungeon(dungeon, ground, &kept);
            room.finds.breakables = crate::dungeon_ground::breakables::Breakables::of_dungeon(dungeon, ground);
            let waters = room.dungeon_waters(dungeon);
            room.gather = crate::gather::Nodes::of_dungeon(&mut room.finds, room.world_seed, &waters);
        }
        if let Some(plan) = plan {
            room.lay_encounters(plan, levels);
            let end = dungeon.rooms.get(dungeon.end()).map(|end| end.cells.clone()).unwrap_or_default();
            if let Some(encounters) = room.encounters.as_mut() {
                encounters.court_cells = end;
                encounters.reckoning_cells = crate::encounters::court::reckoning_reach(dungeon);
            }
        }
        room.lay_dungeon_checkpoints(dungeon, &bands);
        Some(room)
    }

    /// A laid dungeon's room before anything stands in it: its floor, the hidden vault's walls standing and what a hit
    /// breaks known but in the rooms of `unbroken`; `pads`, its balustrades and ledges the blocks a body climbs, one
    /// spawn at the way in facing in, its ways out, falls killing over its great spaces, its world seeded by `name`,
    /// and `run`. None where its floor cannot be made.
    pub(crate) fn dungeon_ground(
        name: &str,
        dungeon: &Dungeon,
        mut pads: Vec<Block>,
        unbroken: &[usize],
        run: Option<Run>,
    ) -> Option<Self> {
        let floor = Floor::of_dungeon_room(dungeon, unbroken)?;
        pads.extend(climbed_blocks(dungeon));
        let (width, depth) = (dungeon.columns as f64 * CELL_M, dungeon.rows as f64 * CELL_M);
        let ([x, y], [toward_x, toward_y]) = dungeon.arrival();
        let ring = vec![[0.0, 0.0], [width, 0.0], [width, depth], [0.0, depth]];
        // Its jambs and pillars are its ground's own walls, not blocks a body could climb; its pads, balustrades and
        // ledges are blocks. A long fall kills over its great spaces alone.
        let section = Section { ring, spawns: vec![[x, y]], falls_kill: false, fall_zones: fall_zones(dungeon) };
        let mut room = Self::node(floor, pads, section);
        room.facing = bearing([x, y], [x + toward_x, y + toward_y]);
        let ([door_x, door_y], [portal_x, portal_y]) = (dungeon.exit_door(), dungeon.portal_door());
        let (door_z, portal_z) = (dungeon.floor_of(dungeon.way_in.cell), dungeon.floor_of(dungeon.portal.cell));
        room.ways_out = Some(([door_x, door_y, door_z], [portal_x, portal_y, portal_z]));
        // Shut by its seas alone, as a node with no patrol is; a patrol's own dungeon is gated as its patrol.
        room.place = Some(gear::gate::Place::Node);
        room.world_seed = node_seed(name);
        room.foes_most = NODE_FOES_MOST;
        room.run = run;
        Some(room)
    }

    /// Posts the end foe alone at the end room's middle, facing the way in, and a band drawn from the dungeon garrison
    /// in each room `band_rooms` names (one time in four Wildlife's pack of as many, `packs.rs`), each foe on a cell
    /// nearest its room's middle facing out from it; then girds and stands them as any garrison, and lays the cache by
    /// the end foe. Answers each band's post by its number, with its room.
    pub(crate) fn stand_dungeon_garrison(
        &mut self,
        dungeon: &Dungeon,
        levels: Option<(u8, u8)>,
        (number, rank): (u8, Rank),
    ) -> Vec<(usize, usize)> {
        let (arrival, _) = dungeon.arrival();
        let end = dungeon.end();
        let way_in_floor = dungeon.floor_of(dungeon.way_in.cell);
        let reeve = self.placed(dungeon, end, 1).first().copied().unwrap_or([arrival[0], arrival[1], way_in_floor]);
        let members = vec![(number, rank, reeve, bearing([reeve[0], reeve[1]], arrival))];
        self.garrison.push(Post {
            at: reeve,
            members,
            girds: Vec::new(),
            standing: Vec::new(),
            cleared_at: None,
            beat: None,
            leader: None,
            broken: false,
            defending: false,
            fallback: reeve,
            anchor: None,
            arrival: false,
        });
        let mut draws = draws_of(self.world_seed);
        let mut bands = Vec::new();
        for room in band_rooms(dungeon, self.foes_most) {
            let found = &dungeon.rooms[room];
            let middle = [
                (found.x as f64 + found.width as f64 / 2.0) * CELL_M,
                (found.y as f64 + found.depth as f64 / 2.0) * CELL_M,
            ];
            let places = self.placed(dungeon, room, band_size(found.cells.len()));
            let members: Vec<(u8, Rank, [f64; 3], f64)> = places
                .iter()
                .map(|&place| {
                    let (number, rank) = DUNGEON[index(&mut draws, DUNGEON.len())];
                    (number, rank, place, bearing(middle, [place[0], place[1]]))
                })
                .collect();
            let at = places.first().copied().unwrap_or([middle[0], middle[1], dungeon::storey_floor(found.storey)]);
            bands.push((self.garrison.len(), room));
            self.garrison.push(Post {
                at,
                members,
                girds: Vec::new(),
                standing: Vec::new(),
                cleared_at: None,
                beat: None,
                leader: None,
                broken: false,
                defending: false,
                fallback: at,
                anchor: None,
                arrival: false,
            });
        }
        // Drawn after the bands, from a stream of their own, so every room's band stays as it was drawn.
        let rooms: Vec<(usize, usize)> =
            bands.iter().map(|&(post, room)| (room, self.garrison[post].members.len())).collect();
        for (&(post, room), pack) in bands.iter().zip(pack_rooms(self.world_seed, &rooms)) {
            let Some(pack) = pack.filter(|_| room != end) else { continue };
            for (member, (number, rank)) in self.garrison[post].members.iter_mut().zip(pack.members) {
                (member.0, member.1) = (number, rank);
            }
        }
        self.gird_and_stand(levels);
        self.cache = cache_by(&self.floor, dungeon, reeve);
        bands
    }

    /// Where `count` foes stand in a room: its free cells nearest its middle on its own storey's floor, each on the
    /// navmesh and a body's radius clear of its rock and solids.
    pub(crate) fn placed(&self, dungeon: &Dungeon, room: usize, count: usize) -> Vec<[f64; 3]> {
        dungeon.nearest_middle(room, count).into_iter().map(|cell| self.standing_in_cell(dungeon, cell)).collect()
    }

    /// Where a body stands in a dungeon's `cell`: its middle on the floor under it, the nearest point the mesh holds.
    pub(crate) fn standing_in_cell(&self, dungeon: &Dungeon, cell: usize) -> [f64; 3] {
        let [x, y, z] = dungeon.standing_point(cell);
        let place = [x, y, self.floor.height_under(x, y, z)];
        self.floor.standing_clear(self.nav.nearest_point(place).unwrap_or(place))
    }

    /// A player's chance at the dyes a dungeon's run of this room's content drops as its cache opens, rolled beside
    /// the room's other rolls (`dice_aside`): any dungeon's, and an Elite or an Abyss Dungeon's for a run of that kind.
    /// The dyes kept.
    pub(crate) fn find_run_dyes(&mut self, player: PlayerId) -> Vec<String> {
        let (dice, content) = (self.dice_aside(player), self.source);
        let Some(found) = self.players.get_mut(&player) else { return Vec::new() };
        let kept = found.character.dungeon_finished(content, &dice);
        found.gear_changed |= !kept.is_empty();
        kept
    }

    /// Each tick: the cache opens as its Reeve's post is cleared, paying every player in the room a dungeon's clear
    /// and, in a run begun from the region panel, telling their quests a dungeon finished, and shuts as the Reeve
    /// stands again; a mission's run keeps its fights, and its cache by the boss's post is its portal home alone,
    /// paying nothing: the mission's reward is paid at its end, with Kerra (`quests.json`); and so is the Worm's
    /// Throat's, whose reward is Saltfang (`saltfang.rs`).
    pub(crate) fn keep_cache(&mut self) {
        self.keep_mission();
        self.keep_saltfang();
        let Some(cache) = self.cache else { return };
        let Some(post) = self.garrison.get(cache.post) else { return };
        let open = post.cleared_at.is_some();
        if open && !cache.open {
            // A run's first win alone finishes it for a quest: its end post stands again later, and its cache opens
            // again when it falls.
            let first_win = self.run.as_mut().is_some_and(|run| !std::mem::replace(&mut run.won, true));
            if self.mission().is_some() || self.throat().is_some() {
                self.cache = Some(Cache { open, ..cache });
                return;
            }
            let level = self.at_seas(post.girds.first().map_or(0, |&(level, _)| level));
            let players: Vec<PlayerId> = self.players.keys().copied().collect();
            let (cleared, day) =
                (gear::objectives::Feat::Cleared { island: self.island, tier: self.difficulty }, self.day());
            for player in players {
                self.pay_cache(player, &cache, level);
                self.pay_clear(player, level);
                if first_win && self.run.as_ref().is_some_and(|run| run.region) {
                    self.tell_quest(player, &gear::quests::Event::Finished);
                }
                // Toward the triumphs once a room for each account, however often its cache opens again; after the
                // pay, so the run's roll at a unique piece leaves the cache's and the clear's rolls as they were.
                let owner = self.players.get(&player).and_then(|found| found.owner.clone());
                let counted = self.run.as_mut().map(|run| &mut run.triumphs_counted);
                if owner.clone().is_some_and(|owner| counted.is_some_and(|counted| counted.insert(owner))) {
                    self.count_run(player);
                    // A forest dungeon's cache is a quest's drop once a room each, as its run counts.
                    self.forest_cache_drop(player, false);
                    // A dungeon's dyes' chance, once a room for each account, as its triumphs count.
                    self.find_run_dyes(player);
                }
                // Counted as the clear pays, for those the room keeps, once a day each however often the cache opens.
                let first =
                    owner.is_some_and(|owner| self.run.as_mut().is_some_and(|run| run.count_clear(&owner, day)));
                if first {
                    self.saw(player, &cleared);
                }
            }
        }
        // As its garrison stands again, its chests and containers are drawn anew.
        if cache.open && !open {
            self.finds.drawn = false;
        }
        self.cache = Some(Cache { open, ..cache });
    }

    /// A run won, toward a player's triumphs: its kind, tier, island and Elite Dungeon; and now and then a unique piece
    /// of furniture, an Abyss one for any dungeon won at Abyss, else an Elite Dungeon's for one won.
    fn count_run(&mut self, player: PlayerId) {
        let Some(run) = self.run.as_ref() else { return };
        let kind = match (&run.pays, self.source) {
            (crate::run::Pays::Playlist { .. }, _) => "playlist",
            (_, gear::Source::Elite | gear::Source::Abyss) => "elite",
            (_, gear::Source::Sea) => "sea",
            _ => "patrol",
        };
        let place = run.place.clone();
        let mut fields = vec![("kind", kind), ("tier", self.difficulty.name())];
        fields.extend(self.island.map(|island| ("island", island)));
        fields.extend(place.as_deref().map(|place| ("place", place)));
        let forest = self.forest_hub().map(str::to_owned);
        fields.extend(forest.as_deref().map(|forest| ("forest", forest)));
        let unique = match (self.difficulty, kind) {
            (gear::Difficulty::Abyss, _) => Some((gear::furniture::UniqueSource::Abyss, gear::furniture::ABYSS_UNIQUE)),
            (_, "elite" | "playlist") => Some((gear::furniture::UniqueSource::Elite, gear::furniture::ELITE_UNIQUE)),
            _ => None,
        };
        // Rolled only where a piece may come, so every other run's rolls stay as they were.
        let dice = unique.map(|unique| (unique, self.dice(player)));
        if let Some(found) = self.players.get_mut(&player) {
            found.character.count(&gear::triumphs::Moment::new("run", &fields));
            if let Some(((source, chance), dice)) = dice {
                found.character.earn_unique(source, chance, &dice);
            }
            found.gear_changed = true;
        }
    }

    /// A dungeon's clear for a player as its cache opens, at the Reeve's level, the pay for a dungeon's
    /// completion: its XP and Aurem, an item as itself coloured as its Miniboss's, and now and then a Vestige.
    fn pay_cache(&mut self, player: PlayerId, cache: &Cache, level: u8) {
        let (dice, difficulty, source) = (self.dice(player), self.difficulty, self.source);
        let week = gear::clock::week_of(self.minute);
        let weekly = self.run.as_ref().and_then(|run| match run.pays {
            crate::run::Pays::Week { weekly, .. } => Some(weekly),
            _ => None,
        });
        let Some(found) = self.players.get_mut(&player) else { return };
        let character = &mut found.character;
        // Run again, the week's dungeon pays its share once its first clear is taken this week.
        let share = weekly.map_or(1.0, |weekly| character.week_share(week, weekly));
        let clear = gear::rewards::Clear::Dungeon;
        let spoils = crate::drops::laid(character, |character| {
            character.reward_clear_share(clear, level, (difficulty, share), source, &dice)
        });
        found.gear_changed = true;
        // Poured out of the cache onto the floor before it, which `cache_by` keeps clear.
        self.pour(player, spoils, cache.at, Some(cache.vestige));
    }

    /// The cache of a dungeon's room, as the snapshot carries it: x, y, z, the way it faces, and 1 open or 0 shut.
    #[must_use]
    pub fn cache(&self) -> Option<[f64; 5]> {
        self.cache.map(|cache| [cache.at[0], cache.at[1], cache.at[2], cache.facing, f64::from(u8::from(cache.open))])
    }
}

/// The cache by the Reeve's post, facing it: the first of the eight ways round it (north first, clockwise),
/// CACHE_FROM_POST_M from it, that is open floor with nothing between, where the whole chest, its lid open, keeps
/// clear of rock, of every solid and of the portal's arch; else on the post itself, facing the first way with open
/// floor VESTIGE_BEFORE_M off and nothing between. Its Vestige lies VESTIGE_BEFORE_M before it, or on the post where
/// no way has such floor.
pub(crate) fn cache_by(floor: &Floor, dungeon: &Dungeon, post: [f64; 3]) -> Option<Cache> {
    let Floor::Dungeon(ground) = floor else { return None };
    // The arch's span of the portal's cell, from its wall to the cell's middle.
    let [cell_x, cell_y] = dungeon.centre(dungeon.portal.cell);
    let [toward_x, toward_y] = dungeon.portal.side.unit();
    let deep = CELL_M / 4.0;
    let (middle_x, middle_y) = (cell_x + toward_x * deep, cell_y + toward_y * deep);
    let (half_x, half_y) = if toward_x == 0.0 { (ARCH_HALF_M, deep) } else { (deep, ARCH_HALF_M) };
    let arch = [middle_x - half_x, middle_y - half_y, middle_x + half_x, middle_y + half_y];
    let diagonal = CACHE_FROM_POST_M * core::f64::consts::FRAC_1_SQRT_2;
    let storey = ground.storey_at(post[2]);
    let open_from_post = |[x, y]: [f64; 2]| {
        ground.clear_between([post[0], post[1]], [x, y], 0.0, storey)
            && !floor.walled_at((post[0], post[1]), (x, y), post[2])
    };
    let ways = [(0.0, -1.0), (1.0, -1.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0), (-1.0, 1.0), (-1.0, 0.0), (-1.0, -1.0)];
    let found = ways.into_iter().find_map(|(east, south): (f64, f64)| {
        let across = if east != 0.0 && south != 0.0 { diagonal } else { CACHE_FROM_POST_M };
        let (x, y) = (post[0] + east * across, post[1] + south * across);
        let reach = CHEST_BACK_M / CACHE_FROM_POST_M;
        let back = [x + (x - post[0]) * reach, y + (y - post[1]) * reach];
        // Nothing between the post and the cache, where the Vestiges lie, and the chest clear all round.
        let fits = open_from_post([x, y])
            && ground.clear_between([x, y], back, CHEST_HALF_M, storey)
            && clear_of(arch, [x, y], back, CHEST_HALF_M);
        fits.then_some((x, y))
    });
    let before = |[x, y]: [f64; 2], facing: f64| {
        [x + libm::sin(facing) * VESTIGE_BEFORE_M, y - libm::cos(facing) * VESTIGE_BEFORE_M]
    };
    let (at, facing, vestige) = if let Some((x, y)) = found {
        let facing = bearing([x, y], [post[0], post[1]]);
        ([x, y], facing, before([x, y], facing))
    } else {
        // No Reeve the tests' dungeons stand comes here, but a dungeon without its cache would never open its portal.
        let at = [post[0], post[1]];
        let facings = ways.map(|(east, south)| bearing([0.0, 0.0], [east, south]));
        let open = facings.into_iter().find(|&facing| open_from_post(before(at, facing)));
        (at, open.unwrap_or(0.0), open.map_or(at, |facing| before(at, facing)))
    };
    let height = floor.height_under(at[0], at[1], post[2]);
    Some(Cache { at: [at[0], at[1], height], facing, vestige: [vestige[0], vestige[1], height], post: 0, open: false })
}

#[cfg(test)]
#[path = "answer_tests.rs"]
mod answer_tests;
#[cfg(test)]
#[path = "dungeon_room_tests.rs"]
pub(crate) mod dungeon_room_tests;

#[cfg(test)]
#[path = "dungeon_chamber_tests.rs"]
mod dungeon_chamber_tests;
#[cfg(test)]
#[path = "dungeon_storeys_room_tests.rs"]
mod dungeon_storeys_room_tests;
#[cfg(test)]
#[path = "spaces_crossed_tests.rs"]
mod spaces_crossed_tests;

#[cfg(test)]
#[path = "unique_sources_tests.rs"]
pub(crate) mod unique_sources_tests;
