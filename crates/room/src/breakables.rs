//! What a player's hit breaks, as in Zelda and Diablo: the hidden vault's and the alcoves' cracked walls, the wooden
//! furniture, pots, urns and barrels a room stands, the rubble across a corridor, and the pillars, chandeliers, leaning
//! walls and scaffolds that come down (`dungeon_collapses.rs`), and the Crossings' levers and wheels, worked as they
//! are broken (`dungeon_crossings.rs`). Each is a solid of a dungeon's ground (a chandelier hangs clear of every body,
//! a lever stands clear), or blocks of a patrol's course, while it stands; any player's hit that reaches it, a swing,
//! a shot or an Art, breaks it at once, and nothing meets it then. All stand again as the room's chests are drawn
//! again (a patrol's as its containers are), each only once no living body stands where it stands, or on the floor a
//! collapse crushed, or over the space a Crossing's piece opens. Foes' blows never break one.

use crate::drops::Dropped;
use crate::judging::EventKind;
use crate::{Floor, Room};
use combat::fighter::{Attack, FighterId};
use combat::sight::{bearing, clear_line, off};
use combat::tuning::CHEST;
use combat::{Fighter, strike};
use gear::finds::Smashed;
use movement::{Block, Near, TUNING};

/// How near a shot's stop a breakable is broken by it, metres: an arrow stops at its face.
pub const SHOT_REACH_M: f64 = 0.15;
/// How far back from the point it is aimed at a swing's line is measured, so the line ends just short of the face it
/// strikes (m).
const SHORT_M: f64 = 0.05;

/// What a breakable is: a cracked wall, a wooden prop, a pot or an urn, a barrel, rubble, or what comes down: a pillar,
/// a chandelier, a leaning wall of masonry or a timber scaffold; or what opens a Crossing: a drawbridge's lever, a
/// flood's wheel, and the flood itself, risen, which no hit reaches; numbered for the page.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Wall = 0,
    Wood = 1,
    Clay = 2,
    Barrel = 3,
    Rubble = 4,
    Pillar = 5,
    Chandelier = 6,
    Masonry = 7,
    Scaffold = 8,
    Lever = 9,
    Wheel = 10,
    Flood = 11,
}

impl Kind {
    /// What a collapse is as a breakable.
    #[must_use]
    pub const fn falls(falls: dungeon::Falls) -> Self {
        match falls {
            dungeon::Falls::Pillar => Kind::Pillar,
            dungeon::Falls::Chandelier => Kind::Chandelier,
            dungeon::Falls::Masonry => Kind::Masonry,
            dungeon::Falls::Scaffold => Kind::Scaffold,
        }
    }

    /// Whether a hit smashes it as a container: a wooden piece, a pot, an urn or a barrel, which pay as they break.
    #[must_use]
    pub const fn smashes(self) -> bool {
        matches!(self, Kind::Wood | Kind::Clay | Kind::Barrel)
    }
}

/// A breakable as a dungeon's ground lays it: what it is, its box (min x, min y, max x, max y, bottom, top), its
/// solid's number among the ground's (none for a chandelier nor a Crossing's piece), the prop, the collapse or the
/// Crossing's space it is by its number among the dungeon's, the room a cracked wall shuts, and the floor a collapse
/// crushes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Breaks {
    pub kind: Kind,
    pub at: [f64; 6],
    pub solid: Option<usize>,
    pub of: Option<usize>,
    pub behind: Option<usize>,
    pub crushed: Option<[f64; 6]>,
}

/// A breakable: what it is, its box (min x, min y, max x, max y, bottom, top), its solid's number among its ground's
/// (a dungeon's, none for a chandelier; none in a patrol, whose breakables are blocks), whether it stands, whether it
/// waits to stand again, the room a cracked wall shuts, and the floor a collapse crushes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Breakable {
    pub kind: Kind,
    pub at: [f64; 6],
    pub solid: Option<usize>,
    pub standing: bool,
    pub waits: bool,
    pub behind: Option<usize>,
    pub crushed: Option<[f64; 6]>,
}

/// A room's breakables, its hidden vault's walls first, and the room whose walls they are; in a patrol, the blocks of
/// its course each one is, in the list's order, and its course as laid, every one standing; in a dungeon, the blocks
/// each Crossing's piece lays once worked, by its number, and each flood rising: its number, the tick it has risen
/// by, and who turned its wheel.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Breakables {
    pub list: Vec<Breakable>,
    pub hidden: Option<usize>,
    pub blocks: Vec<Vec<Block>>,
    pub course: Vec<Block>,
    pub opens: Vec<(usize, Block)>,
    pub rising: Vec<(usize, u64, FighterId)>,
}

/// A patrol's breakable as its node file names it: what it is (`Kind`'s number), its box, and the boxes of the course
/// it is, six numbers each (west, north, east, south, top, bottom).
pub type Laid = (u8, [f64; 6], Vec<[f64; 6]>);

impl Breakables {
    /// A dungeon room's: the solids its ground breaks, the hidden vault's walls first.
    #[must_use]
    pub fn of_dungeon(dungeon: &dungeon::Dungeon, ground: &crate::dungeon_ground::DungeonGround) -> Self {
        let standing = |each: &Breaks| Breakable {
            kind: each.kind,
            at: each.at,
            solid: each.solid,
            standing: true,
            waits: false,
            behind: each.behind,
            crushed: each.crushed,
        };
        Breakables {
            list: ground.breakable.iter().map(standing).collect(),
            hidden: dungeon.hidden,
            opens: crossings::crossing_opens(dungeon, ground),
            ..Breakables::default()
        }
    }

    /// A patrol's, as its layout lists them (`layout::breakables`): each a prop or a vessel, its blocks among the
    /// course's.
    #[must_use]
    pub fn of_patrol(laid: &[Laid]) -> Self {
        let kind = |number: u8| match number {
            2 => Kind::Clay,
            3 => Kind::Barrel,
            _ => Kind::Wood,
        };
        let standing = |&(number, at, _): &Laid| Breakable {
            kind: kind(number),
            at,
            solid: None,
            standing: true,
            waits: false,
            behind: None,
            crushed: None,
        };
        let list = laid.iter().map(standing).collect();
        let blocks = laid.iter().map(|(_, _, boxes)| boxes.iter().map(Block::from_floats).collect()).collect();
        Breakables { list, blocks, ..Breakables::default() }
    }

    /// Whether the hidden vault is shut: it has walls, and every one stands.
    #[must_use]
    pub fn hidden_shut(&self) -> bool {
        let own = |each: &&Breakable| each.kind == Kind::Wall && each.behind.is_some() && each.behind == self.hidden;
        let mut walls = self.list.iter().filter(own).peekable();
        walls.peek().is_some() && walls.all(|wall| wall.standing)
    }

    /// Whether a container lies smashed: a breakable of its box is down.
    #[must_use]
    pub fn lies_smashed(&self, held: &crate::finds::Holder) -> bool {
        let same = |at: [f64; 6]| held.iter().zip(at).all(|(one, other)| (one - other).abs() < 1e-6);
        self.list.iter().any(|each| !each.standing && same(each.at))
    }

    /// Each breakable broken, a bit each in the list's order, eight to a byte, lowest bit first: what the snapshot
    /// carries. Empty with none.
    #[must_use]
    pub fn broken_bits(&self) -> Vec<u8> {
        let mut bits = vec![0_u8; self.list.len().div_ceil(8)];
        for (number, _) in self.list.iter().enumerate().filter(|(_, each)| !each.standing) {
            bits[number / 8] |= 1 << (number % 8);
        }
        bits
    }
}

/// How far a point lies from a box, across and up, 0 inside it.
fn off_box(at: [f64; 3], [min_x, min_y, max_x, max_y, bottom, top]: [f64; 6]) -> [f64; 2] {
    let gap = |value: f64, low: f64, high: f64| (low - value).max(value - high).max(0.0);
    [libm::hypot(gap(at[0], min_x, max_x), gap(at[1], min_y, max_y)), gap(at[2], bottom, top)]
}

/// The point of a box's foot nearest a point across, on its bottom.
fn nearest_foot(at: [f64; 3], [min_x, min_y, max_x, max_y, bottom, _]: [f64; 6]) -> [f64; 3] {
    [at[0].clamp(min_x, max_x), at[1].clamp(min_y, max_y), bottom]
}

/// Where a blow from a body at `body` aims at a box: its foot's point nearest across, SHORT_M short of that face.
fn aimed_at(body: [f64; 3], at: [f64; 6]) -> [f64; 3] {
    let foot = nearest_foot(body, at);
    let across = libm::hypot(foot[0] - body[0], foot[1] - body[1]);
    let short = (across - SHORT_M).max(0.0) / across.max(1e-9);
    [body[0] + (foot[0] - body[0]) * short, body[1] + (foot[1] - body[1]) * short, foot[2]]
}

impl Room {
    /// A player's swing: breaks each standing breakable its stroke reaches as it would reach a fighter standing at the
    /// box's foot nearest the striker, its line clear to just short of that face.
    pub(crate) fn break_by_swing(&mut self, striker: FighterId, fighter: &Fighter, attack: &Attack) {
        if !self.players.contains_key(&striker) {
            return;
        }
        let body = [fighter.body.x, fighter.body.y, fighter.body.z];
        let reached: Vec<usize> = self
            .standing_breakables()
            .filter(|&(_, each)| strike::reaches(fighter, attack, aimed_at(body, each.at), &self.blocks, &self.floor))
            .map(|(number, _)| number)
            .collect();
        for &number in &reached {
            self.break_one(number, striker);
        }
        self.set_breakables_down(&reached, true);
    }

    /// A player's shot, orb or bolt at `at`: breaks each standing breakable within `reach` of it. Answers whether one
    /// broke.
    pub(crate) fn break_at(&mut self, owner: FighterId, at: [f64; 3], reach: f64) -> bool {
        if !self.players.contains_key(&owner) {
            return false;
        }
        let near = |each: &Breakable| {
            let [across, up] = off_box(at, each.at);
            libm::hypot(across, up) <= reach
        };
        let reached: Vec<usize> =
            self.standing_breakables().filter(|(_, each)| near(each)).map(|(number, _)| number).collect();
        for &number in &reached {
            self.break_one(number, owner);
        }
        self.set_breakables_down(&reached, true);
        !reached.is_empty()
    }

    /// A player's Art over an area: breaks each standing breakable within `radius` of `at` across and `height` up or
    /// down, and within `half` radians of `aim` where a cone is given. A pot, a wooden piece or a hidden vault's wall
    /// breaks wherever it lies; an alcove's wall, rubble or what comes down only where a line runs clear to it from a
    /// chest's height over `at`, as a swing's does, so none comes down through rock; a chandelier never.
    pub(crate) fn break_near(
        &mut self,
        caster: FighterId,
        at: [f64; 3],
        (radius, height): (f64, f64),
        cone: Option<(f64, f64)>,
    ) {
        if !self.players.contains_key(&caster) {
            return;
        }
        let hidden = self.finds.breakables.hidden;
        let chest = |point: [f64; 3]| [point[0], point[1], point[2] + CHEST];
        let inside = |each: &Breakable| {
            let [across, up] = off_box(at, each.at);
            let foot = nearest_foot(at, each.at);
            let ahead = cone.is_none_or(|(aim, half)| {
                across < 1e-6 || off(aim, bearing([at[0], at[1]], [foot[0], foot[1]])) <= half
            });
            let anywhere = each.kind.smashes() || (each.kind == Kind::Wall && each.behind == hidden);
            let seen = || anywhere || clear_line(&self.blocks, &self.floor, chest(at), chest(aimed_at(at, each.at)));
            each.kind != Kind::Chandelier && across <= radius && up <= height && ahead && seen()
        };
        let reached: Vec<usize> =
            self.standing_breakables().filter(|(_, each)| inside(each)).map(|(number, _)| number).collect();
        for &number in &reached {
            self.break_one(number, caster);
        }
        self.set_breakables_down(&reached, true);
    }

    /// What a hit may break: each standing, but a flood, which its wheel raises.
    fn standing_breakables(&self) -> impl Iterator<Item = (usize, Breakable)> + '_ {
        self.finds
            .breakables
            .list
            .iter()
            .copied()
            .enumerate()
            .filter(|(_, each)| each.standing && each.kind != Kind::Flood)
    }

    /// Breaks one, every player told who broke which; its caller then lays it down (`set_breakables_down`). A smashed
    /// container pays its search while it still stands.
    fn break_one(&mut self, number: usize, by: FighterId) {
        // A piece a collapse smashed a moment before, in the same hit, is down already and pays nothing twice.
        let Some(&each) = self.finds.breakables.list.get(number).filter(|each| each.standing) else { return };
        if each.kind.smashes() {
            self.smashed(by, each.at);
        }
        self.finds.breakables.list[number].standing = false;
        if each.kind == Kind::Wheel {
            self.turn_wheel(number, by);
        }
        self.tell(EventKind::Broke, None, by, by, number as f64);
        self.shown_changed();
        if let Some(crushed) = each.crushed {
            self.crush(by, crushed);
        }
    }

    /// A prop a player smashed: a container searchable for them pays its search as if searched, once, and is
    /// searchable to no one while it lies smashed (`Breakables::lies_smashed`), keeping its number; and one time in
    /// five something more for them (`Character::smash`), thrown out of it as a search's Vestige is, an Ammo box among
    /// the drops, a healing drink kept as a charge.
    fn smashed(&mut self, by: FighterId, at: [f64; 6]) {
        let same = |held: &crate::finds::Holder| held.iter().zip(at).all(|(one, other)| (one - other).abs() < 1e-6);
        if let Some(holder) = self.finds.holders.iter().position(same) {
            let searchable = self.finds.searchable.iter().find(|&&(each, _)| each == holder).map(|&(_, number)| number);
            if let Some(number) = searchable.filter(|number| !self.opened_by(by).contains(number)) {
                self.pay_find(by, number);
            }
        }
        let (level, source, dice) = ((self.find_level(), self.difficulty), self.source, self.dice(by));
        let Some(found) = self.players.get_mut(&by) else { return };
        let smashed = found.character.smash(level, source, &dice);
        found.gear_changed = true;
        let body = [found.fighter.body.x, found.fighter.body.y, found.fighter.body.z];
        let from = [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3]), at[5]];
        match smashed {
            Smashed::Nothing | Smashed::Aurem(_) => {}
            Smashed::Drink => found.fighter.charges = (found.fighter.charges + 1).min(combat::tuning::CHARGES),
            Smashed::Ammo => self.lay(by, Dropped::AmmoBox, body, from),
            Smashed::Vestiges(vestiges) => {
                for what in crate::drops::spoils(vestiges, Vec::new()) {
                    self.lay(by, what, body, from);
                }
            }
        }
    }

    /// As the room's chests are drawn again: every broken breakable waits to stand again, and no flood still rising
    /// rises, so a wheel stands again only over sunk water.
    pub(crate) fn mend_breakables(&mut self) {
        for each in self.finds.breakables.list.iter_mut().filter(|each| !each.standing) {
            each.waits = true;
        }
        self.finds.breakables.rising.clear();
    }

    /// Each tick: each flood whose water has risen stands its floats; each breakable waiting stands again once no
    /// player, fallen or not, nor living foe reaches into its box or stands on the floor it crushed, or over the space
    /// a Crossing's piece opens, and, for a cracked wall, no player stands in the room it shuts.
    pub(crate) fn keep_breakables(&mut self) {
        self.keep_crossings();
        if !self.finds.breakables.list.iter().any(|each| each.waits) {
            return;
        }
        let feet = |fighter: &Fighter| [fighter.body.x, fighter.body.y, fighter.body.z];
        // A fallen player holds them too: an ally's revive stands them up where they lie.
        let players: Vec<[f64; 3]> = self.players.values().map(|found| feet(&found.fighter)).collect();
        let inside = |room: Option<usize>| {
            let Floor::Dungeon(ground) = &self.floor else { return false };
            room.is_some_and(|room| players.iter().any(|body| ground.room_at_feet(*body) == Some(room)))
        };
        // A foe in a smashed prop's place keeps it down too, so no solid stands up round a body.
        let foes = self.foes.values().filter(|foe| !foe.fighter.dead()).map(|foe| feet(&foe.fighter));
        let bodies: Vec<[f64; 3]> = players.iter().copied().chain(foes).collect();
        let height = TUNING.height;
        let mut stood = Vec::new();
        for number in 0..self.finds.breakables.list.len() {
            let each = self.finds.breakables.list[number];
            let on = |at: [f64; 6], body: [f64; 3]| {
                let [across, _] = off_box(body, at);
                across < TUNING.radius && body[2] + height >= at[4] && body[2] <= at[5]
            };
            let held =
                bodies.iter().any(|&body| on(each.at, body) || each.crushed.is_some_and(|floor| on(floor, body)))
                    || (crossings::works_crossing(each.kind) && self.over_crossing(each.at, &bodies));
            if !each.waits || held || (each.kind == Kind::Wall && inside(each.behind)) {
                continue;
            }
            self.finds.breakables.list[number] = Breakable { standing: true, waits: false, ..each };
            stood.push(number);
        }
        if !stood.is_empty() {
            self.shown_changed();
        }
        self.set_breakables_down(&stood, false);
    }

    /// Lays breakables down or stands them again on the room's ground: a dungeon's solids; in a patrol, its course as
    /// laid without the blocks of every one not standing, then whatever has stood since (a fissure's spires), its grid
    /// laid again once, as the page lays its own (client/src/rules/brokenCourse.ts).
    pub(crate) fn set_breakables_down(&mut self, numbers: &[usize], down: bool) {
        if let Floor::Dungeon(ground) = &mut self.floor {
            let solids = numbers.iter().filter_map(|&number| self.finds.breakables.list.get(number)?.solid);
            for solid in solids {
                ground.set_down(solid, down);
            }
            self.open_crossings(numbers, down);
            return;
        }
        let breakables = &self.finds.breakables;
        if numbers.is_empty() || breakables.course.is_empty() {
            return;
        }
        let key = |block: &Block| {
            [block.min_x, block.min_y, block.max_x, block.max_y, block.top, block.bottom].map(f64::to_bits)
        };
        let gone: std::collections::HashSet<[u64; 6]> = breakables
            .list
            .iter()
            .zip(&breakables.blocks)
            .filter(|(each, _)| !each.standing)
            .flat_map(|(_, blocks)| blocks.iter().map(key))
            .collect();
        let mut laid: std::collections::HashMap<[u64; 6], usize> = std::collections::HashMap::new();
        for block in &breakables.course {
            *laid.entry(key(block)).or_default() += 1;
        }
        let since: Vec<Block> = self
            .blocks
            .all()
            .iter()
            .filter(|block| match laid.get_mut(&key(block)) {
                Some(count) if *count > 0 => {
                    *count -= 1;
                    false
                }
                _ => !gone.contains(&key(block)),
            })
            .copied()
            .collect();
        let standing = breakables.course.iter().filter(|block| !gone.contains(&key(block))).copied();
        self.blocks = movement::Blocks::new(standing.chain(since).collect());
    }

    /// Lays a patrol's breakables (`Breakables::of_patrol`), every one standing, each numbered as its layout lists it,
    /// as the page numbers the snapshot's bits (the layout keeps them inside its ring).
    pub fn lay_breakables(&mut self, laid: &[Laid]) {
        self.finds.breakables = Breakables { course: self.blocks.all().to_vec(), ..Breakables::of_patrol(laid) };
    }

    /// A breakable broken or stood again: every player's gear is sent again, the hidden vault's chest and containers
    /// shut or open and each container searchable or lying smashed.
    fn shown_changed(&mut self) {
        for found in self.players.values_mut() {
            found.gear_changed = true;
        }
    }

    /// The room's breakables, broken or standing, as the snapshot carries them (`Breakables::broken_bits`).
    #[must_use]
    pub fn broken_bits(&self) -> Vec<u8> {
        self.finds.breakables.broken_bits()
    }
}

/// What comes down when struck, and what it crushes.
#[path = "dungeon_collapses.rs"]
mod collapses;

/// What opens a Crossing, and what it opens.
#[path = "dungeon_crossings.rs"]
pub mod crossings;

#[cfg(test)]
#[path = "breakables_tests.rs"]
mod breakables_tests;

#[cfg(test)]
#[path = "patrol_breakables_tests.rs"]
mod patrol_breakables_tests;
