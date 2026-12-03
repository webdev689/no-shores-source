//! Saltfang's hidden mission, in the Saltworm Warrens at Elite (the owner's decision on the Atheric quests): a wall a
//! worm bored hollow, nothing marking it, broken by thirty swings in a row with twin daggers; the Worm's Throat behind
//! it, a run of its own on a six-minute clock that stops for nothing, the Warrens' own foes coming down it; and the Old
//! Saltworm in its den, downed in time for Saltfang. The wall is a still foe the room keeps, so it is struck as any foe
//! is and its row counted as every row is; Saltfang lies on the ground rather than being handed over, so each player
//! who has not had it takes it there and the quest is finished as it is taken. How it plays is in the bible's Dungeons.

use crate::{EventKind, PlayerId, Room};
use ::foes::Rank;
use ::foes::roster::{ENFORCER, OLD_SALTWORM};
use combat::fighter::FighterId;
use combat::judge::{Blow, BlowKind};
use combat::{Action, Verdict};
use dungeon::{CELL_M, Dungeon, STOREY_M};
use gear::activities::Weekly;
use std::collections::{BTreeMap, BTreeSet};

/// The Elite Dungeon whose wall is hollow, by its node's id.
pub const WARRENS: &str = "saltworm-warrens";
/// The name the room gives the hollow wall's foe, which the page draws as no figure and marks with no plate.
pub const HOLLOW_WALL: &str = "Worm-Bored Wall";
/// The quest Saltfang is, in `content/gear/atheric_bounties.json`.
pub const QUEST: &str = "saltfang";
/// Swings in a row with twin daggers that break the wall.
pub const ROW_BREAKS: u32 = 30;
/// The Worm's Throat's clock, ticks: six minutes from the wall to the den.
pub const THROAT_TICKS: u64 = 6 * 60 * 60;
/// How often a wave comes down the Throat, ticks, and how many cells of its way ahead of the foremost player it stands.
pub const WAVE_EVERY: u64 = 25 * 60;
const WAVE_AHEAD: usize = 7;
/// The most of the Throat's foes standing at once, the Old Saltworm aside.
const THROAT_FOES_MOST: usize = 10;
/// The Old Saltworm: how long it fights between burrowing, how long it stays under, and how deep it lies there (m).
pub const BURROW_EVERY: u64 = 15 * 60;
pub const BURROWED_TICKS: u64 = 3 * 60;
const BURROW_M: f64 = 6.0;
/// How far from its foe it rises (m).
const RISE_OFF_M: f64 = 2.0;
/// The Throat's blocks, a storey each, and how far off a wall the hollow wall's foe stands (m), a body's width.
const THROAT_STOREYS: [usize; 3] = [1, 1, 1];
const OFF_WALL_M: f64 = 0.45;
/// The hollow wall's foe's health: past any tick's blows, so it never falls.
const WALL_HEALTH: f64 = 1.0e15;

/// The hidden mission in a run: the Warrens' hollow wall, or the Throat behind it.
#[derive(Clone, Debug, PartialEq)]
pub enum Saltfang {
    Wall(Wall),
    Throat(Throat),
}

/// The hollow wall: its foe while it stands, its foot and the way it faces into its room, each player's row of
/// swings (its count, the tick of its last swing on the wall, and the ticks of their last two swings that landed),
/// and whether it has given way.
#[derive(Clone, Debug, PartialEq)]
pub struct Wall {
    pub foe: Option<FighterId>,
    pub at: [f64; 3],
    pub facing: f64,
    rows: BTreeMap<PlayerId, (u32, u64, [u64; 2])>,
    pub open: bool,
    /// Every account the run has kept: the Throat lets in no other.
    company: BTreeSet<String>,
    /// The accounts it has let through into the Throat: each once, so a Throat lost is never entered again by this run.
    through: BTreeSet<String>,
}

/// The Worm's Throat as it goes: its way's points from the way in to the den, the den's span (west, north, east,
/// south) and floor, where the worm stands and faces, the level its foes stand at, the tick the clock began, the next
/// wave's tick, the waves' foes, the worm's post, the worm and where it last stood, the tick it last rose or went
/// under, whether it is under, whether the run is won or lost, and those told it was lost.
#[derive(Clone, Debug, PartialEq)]
pub struct Throat {
    way: Vec<[f64; 3]>,
    den: [f64; 4],
    den_floor: f64,
    den_at: [f64; 3],
    den_facing: f64,
    level: u8,
    pub started: Option<u64>,
    next_wave: u64,
    waves: Vec<FighterId>,
    worm_post: Option<usize>,
    worm: Option<(FighterId, [f64; 3])>,
    turned: u64,
    burrowed: bool,
    pub won: bool,
    pub lost: bool,
    told: BTreeSet<PlayerId>,
}

/// The Throat's way laid: its seed is its place's, in the mines' style throughout, its rooms named as the decision
/// names them ("down the old bore", "in the den"), not as the mines' are.
#[must_use]
pub fn throat_laid(place: &str) -> Option<Dungeon> {
    let style = dungeon::style_of(gear::activities::elite_dungeon(place)?.style)?;
    let mut laid =
        Dungeon::forge_linear(dungeon::lane::named(&format!("throat:{place}")), style, style, &THROAT_STOREYS);
    for found in &mut laid.rooms {
        "the Old Bore".clone_into(&mut found.name);
    }
    "the Den".clone_into(&mut laid.rooms[laid.end].name);
    Some(laid)
}

/// How far from the hollow wall's foot no chest of the room's stands (m).
const CHEST_CLEAR_M: f64 = 3.0;

impl Room {
    /// Stands the hollow wall in an Elite run of the Warrens at Elite, on the wall `laid` draws from its seed.
    pub(crate) fn lay_hollow_wall(&mut self, laid: &Dungeon, seed: u32) {
        let Some(door) = laid.hollow_wall(seed) else { return };
        let [x, y] = laid.centre(door.cell);
        let [toward_x, toward_y] = door.side.unit();
        let off = CELL_M / 2.0 - OFF_WALL_M;
        let at = [x + toward_x * off, y + toward_y * off, laid.floor_of(door.cell)];
        let facing = combat::sight::bearing([at[0], at[1]], [x, y]);
        // No chest of the room's stands at its foot: the wall is found by striking it, never beside a chest. The chests
        // are drawn on the room's first tick, after this.
        let clear = |place: &crate::finds::ChestPlace| libm::hypot(place[0] - at[0], place[1] - at[1]) >= CHEST_CLEAR_M;
        let (places, groups) =
            self.finds.places.iter().zip(&self.finds.groups).filter(|(place, _)| clear(place)).unzip();
        (self.finds.places, self.finds.groups) = (places, groups);
        let Some(foe_type) = ::foes::foe_type(ENFORCER) else { return };
        let id = self.stand_foe(foe_type, Rank::Major, at, facing, None);
        // Nothing it takes harms it: too much health for any tick's blows to end, made whole again each tick.
        if let Some(foe) = self.foes.get_mut(&id) {
            (foe.fighter.health, foe.fighter.health_max) = (WALL_HEALTH, WALL_HEALTH);
        }
        self.inert.insert(id);
        self.quests.spoilless.insert(id);
        self.names.insert(id, HOLLOW_WALL);
        if let Some(run) = self.run.as_mut() {
            run.saltfang = Some(Saltfang::Wall(Wall {
                foe: Some(id),
                at,
                facing,
                rows: BTreeMap::new(),
                open: false,
                company: BTreeSet::new(),
                through: BTreeSet::new(),
            }));
        }
    }

    /// A player's blow on a foe, toward the hollow wall: a swing landing on it with twin daggers carries on their row
    /// if their swing before landed on it too, else begins one; one with another weapon or landing elsewhere breaks
    /// it, and one parried or dodged ends it. At ROW_BREAKS the wall gives way: its foe is gone and it stands open.
    pub(crate) fn hollow_struck(&mut self, blow: &Blow, defender: FighterId, verdict: &Verdict) {
        let Some(Saltfang::Wall(wall)) = self.run.as_ref().and_then(|run| run.saltfang.as_ref()) else { return };
        if wall.open || !matches!(blow.kind, BlowKind::Swing(_)) {
            return;
        }
        let Some(found) = self.players.get(&blow.striker) else { return };
        let level =
            gear::atheric_bounty::bounties().iter().find(|quest| quest.id == QUEST).map_or(0, |quest| quest.level);
        let daggers = self.striking(blow.striker) == gear::Slot::Melee
            && found.character.worn(gear::Slot::Melee).is_some_and(|item| item.kind == gear::Kind::DoubleDaggers)
            && found.character.level() >= level;
        let landed = matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. });
        let (tick, striker) = (self.clock, blow.striker);
        let Some(Saltfang::Wall(wall)) = self.run.as_mut().and_then(|run| run.saltfang.as_mut()) else { return };
        let on_wall = wall.foe == Some(defender);
        let row = wall.rows.entry(striker).or_insert((0, 0, [0, 0]));
        if !landed {
            if on_wall {
                *row = (0, 0, row.2);
            }
            return;
        }
        if row.2[1] != tick {
            row.2 = [row.2[1], tick];
        }
        // A sweep striking the wall beside another foe keeps the row, as rows are counted (`PerkCounts::in_row`).
        if on_wall && daggers && row.1 != tick {
            row.0 = if row.1 != 0 && row.1 == row.2[0] { row.0 + 1 } else { 1 };
            row.1 = tick;
        }
        if row.0 >= ROW_BREAKS {
            wall.open = true;
            let gone: Vec<FighterId> = wall.foe.take().into_iter().collect();
            self.send_away(&gone);
        }
    }

    /// The hollow wall as the snapshot carries it: its foot's x, y and z, the way it faces into its room, and 1 once it
    /// has given way; none in any other room.
    #[must_use]
    pub fn hollow(&self) -> Option<[f64; 5]> {
        match self.run.as_ref()?.saltfang.as_ref()? {
            // Never sent while it stands, so no page knows where it is till it has given way.
            Saltfang::Wall(wall) => wall.open.then_some([wall.at[0], wall.at[1], wall.at[2], wall.facing, 1.0]),
            Saltfang::Throat(_) => None,
        }
    }

    /// The Worm's Throat behind the Warrens' wall, opened at Unix `minute`: its way laid, what a hit breaks known as
    /// in every dungeon, nothing yet standing, its foes at the week's Elite level, gated as the week's Elite Dungeon
    /// is; none for any other place.
    #[must_use]
    pub fn throat_run(place: &str, minute: u64) -> Option<Self> {
        if place != WARRENS {
            return None;
        }
        let island = gear::activities::island_of(place)?;
        let laid = throat_laid(place)?;
        let level = Weekly::Elite.foes_at();
        let run = crate::run::Run { foes_at: Some(level), place: Some(place.to_owned()), ..crate::run::Run::default() };
        let mut room = Self::dungeon_ground(&format!("{place}--worms-throat"), &laid, Vec::new(), &[], Some(run))?;
        if let crate::Floor::Dungeon(ground) = &room.floor {
            room.finds.breakables = crate::dungeon_ground::breakables::Breakables::of_dungeon(&laid, ground);
        }
        room.set_island(island.continent);
        room.place = Some(gear::gate::Place::Week(Weekly::Elite));
        let way: Vec<[f64; 3]> = laid.main_way.iter().map(|&cell| laid.standing_point(cell)).collect();
        let found = &laid.rooms[laid.end()];
        let (west, north) = (found.x as f64 * CELL_M, found.y as f64 * CELL_M);
        let den = [west, north, west + found.width as f64 * CELL_M, north + found.depth as f64 * CELL_M];
        let den_floor = dungeon::storey_floor(found.storey);
        let middle = [(den[0] + den[2]) / 2.0, (den[1] + den[3]) / 2.0, den_floor];
        let den_at = room.nav.nearest_point(middle).unwrap_or(middle);
        let (arrival, _) = laid.arrival();
        let den_facing = combat::sight::bearing([den_at[0], den_at[1]], arrival);
        room.cache = crate::dungeon_room::cache_by(&room.floor, &laid, den_at)
            .map(|cache| crate::dungeon_room::Cache { post: usize::MAX, ..cache });
        let throat = Throat {
            way,
            den,
            den_floor,
            den_at,
            den_facing,
            level,
            started: None,
            next_wave: 0,
            waves: Vec::new(),
            worm_post: None,
            worm: None,
            turned: 0,
            burrowed: false,
            won: false,
            lost: false,
            told: BTreeSet::new(),
        };
        if let Some(run) = room.run.as_mut() {
            run.saltfang = Some(Saltfang::Throat(throat));
        }
        room.source = gear::Source::elite_at(gear::Difficulty::Elite);
        room.set_difficulty(gear::Difficulty::Elite);
        room.set_minute(minute);
        room.respawning.holds_ground = true;
        Some(room)
    }

    /// The Throat this run is, if it is one.
    #[must_use]
    pub fn throat(&self) -> Option<&Throat> {
        match self.run.as_ref()?.saltfang.as_ref()? {
            Saltfang::Throat(throat) => Some(throat),
            Saltfang::Wall(_) => None,
        }
    }

    /// The Throat's ticks left on its clock: all of them before anyone came, none once it ran out.
    #[must_use]
    pub fn throat_left(&self) -> Option<u64> {
        let throat = self.throat().filter(|throat| !throat.won)?;
        Some(throat.started.map_or(THROAT_TICKS, |started| (started + THROAT_TICKS).saturating_sub(self.clock)))
    }

    /// The Throat as a snapshot carries it, in an Elite Dungeon's encounters' shape: no seals, its worm the Boss while
    /// it stands (woken once it has stood), and the clock's ticks `left` as Fury's countdown.
    pub(crate) fn throat_seen(&self, left: u64) -> crate::encounters::EncounterSeen {
        let worm = self.throat().and_then(|throat| throat.worm).map(|(id, _)| id);
        let standing = worm.filter(|id| self.foes.get(id).is_some_and(|foe| !foe.fighter.dead()));
        crate::encounters::EncounterSeen {
            seals: Vec::new(),
            woken: worm.is_some(),
            boss: standing.unwrap_or(0),
            ward: 0,
            wards_broken: 0,
            anchors: Vec::new(),
            reckoning_ticks: 0,
            reckoning_at: 0,
            fury: 0,
            fury_ticks: u32::try_from(left).unwrap_or(u32::MAX),
            slam_ticks: 0,
        }
    }

    /// Each tick of a hidden mission: the wall kept whole, as nothing it takes harms it, and every account the run
    /// keeps counted of its company; in the Throat the clock begun with the first player, its waves, its den and its
    /// worm, and the run won or lost.
    pub(crate) fn keep_saltfang(&mut self) {
        let Some(mut saltfang) = self.run.as_mut().and_then(|run| run.saltfang.take()) else { return };
        match &mut saltfang {
            Saltfang::Wall(wall) => {
                if let Some(foe) = wall.foe.and_then(|id| self.foes.get_mut(&id)) {
                    foe.fighter.health = foe.fighter.health_max;
                }
                wall.company.extend(self.players.values().filter_map(|found| found.owner.clone()));
                // No lock holds it: a swing is never steered at bare rock.
                for found in self
                    .players
                    .values_mut()
                    .filter(|found| found.fighter.target.is_some() && found.fighter.target == wall.foe)
                {
                    found.fighter.target = None;
                }
            }
            Saltfang::Throat(throat) => self.keep_throat(throat),
        }
        if let Some(run) = self.run.as_mut() {
            run.saltfang = Some(saltfang);
        }
    }

    /// Whether the Throat lets in a character of `account` from this run: only once its wall has given way, only one
    /// of its company, an account it has kept, and each account once, so the run's Throat lost is never tried again
    /// through the same wall. The Throat's host asks the run's room this (`server/hollow.ts`), and keeps those it let
    /// in.
    pub fn hollow_lets(&mut self, account: &str) -> bool {
        let Some(Saltfang::Wall(wall)) = self.run.as_mut().and_then(|run| run.saltfang.as_mut()) else { return false };
        wall.open && wall.company.contains(account) && wall.through.insert(account.to_owned())
    }

    /// Whether a foe is the hollow wall's, which no lock takes and whose blows charge nothing.
    pub(crate) fn hollow_wall_foe(&self, id: FighterId) -> bool {
        matches!(self.run.as_ref().and_then(|run| run.saltfang.as_ref()), Some(Saltfang::Wall(wall)) if wall.foe == Some(id))
    }

    fn keep_throat(&mut self, throat: &mut Throat) {
        if throat.lost {
            // A latecomer to a run lost is sent back too.
            for player in self.players.keys().copied().collect::<Vec<PlayerId>>() {
                if throat.told.insert(player) {
                    self.tell(EventKind::Wiped, None, player, player, 0.0);
                }
            }
            return;
        }
        // The clock begins with the first player the room plays: a run's host holds a joiner until it lets them in.
        if throat.won || (throat.started.is_none() && self.players.values().all(|found| found.held)) {
            return;
        }
        let started = *throat.started.get_or_insert(self.clock);
        if let Some((id, at)) = throat.worm.as_mut()
            && let Some(foe) = self.foes.get(id)
        {
            // Where it lies on the floor, though it fell while under it.
            let under = if throat.burrowed { BURROW_M } else { 0.0 };
            *at = [foe.fighter.body.x, foe.fighter.body.y, foe.fighter.body.z + under];
        }
        let fallen =
            throat.worm_post.and_then(|post| self.garrison.get(post)).is_some_and(|post| post.cleared_at.is_some());
        if fallen {
            throat.won = true;
            return self.cut_saltfang(throat.worm.map_or(throat.den_at, |(_, at)| at));
        }
        if self.clock >= started + THROAT_TICKS {
            throat.lost = true;
            return self.keep_throat(throat);
        }
        let living: Vec<[f64; 3]> = self
            .players
            .values()
            .filter(|found| found.living())
            .map(|found| [found.fighter.body.x, found.fighter.body.y, found.fighter.body.z])
            .collect();
        let in_den = |at: &[f64; 3]| {
            let [west, north, east, south] = throat.den;
            (west..=east).contains(&at[0])
                && (north..=south).contains(&at[1])
                && (at[2] - throat.den_floor).abs() < STOREY_M / 2.0
        };
        if throat.worm_post.is_none() && living.iter().any(in_den) {
            throat.worm_post = self.stand_worm(throat);
            let stood = throat.worm_post.and_then(|post| self.garrison.get(post)?.standing.first().copied());
            throat.worm = stood.map(|id| (id, throat.den_at));
            throat.turned = self.clock;
        }
        if let Some((worm, _)) = throat.worm {
            self.burrow(throat, worm, &living);
        }
        if self.clock >= throat.next_wave && !living.is_empty() {
            throat.next_wave = self.clock + WAVE_EVERY;
            self.throat_wave(throat, &living);
        }
    }

    /// The Old Saltworm at its den's middle, a Miniboss at the Throat's level, as a post of its own so the cache by it
    /// opens as it falls; its post, or none while the room has no room for it.
    fn stand_worm(&mut self, throat: &Throat) -> Option<usize> {
        if self.living_foes() + 1 > self.others_most() {
            return None;
        }
        let at = throat.den_at;
        let post = self.garrison.len();
        self.garrison.push(crate::garrison::Post {
            at,
            members: vec![(OLD_SALTWORM, Rank::Miniboss, at, throat.den_facing)],
            girds: vec![(throat.level, None)],
            beat: None,
            standing: Vec::new(),
            cleared_at: None,
            leader: None,
            broken: false,
            defending: false,
            fallback: at,
            anchor: None,
            arrival: false,
        });
        self.stand_post(post);
        self.cache = self.cache.map(|cache| crate::dungeon_room::Cache { post, ..cache });
        Some(post)
    }

    /// The Old Saltworm goes under once it has fought BURROW_EVERY, idle between its blows: out of every reach, deep
    /// below its floor, thinking nothing; BURROWED_TICKS on it rises RISE_OFF_M from the living player nearest it, on
    /// the floor there, and fights on.
    fn burrow(&mut self, throat: &mut Throat, worm: FighterId, living: &[[f64; 3]]) {
        let clock = self.clock;
        let Some(body) = self.foes.get(&worm).map(|foe| foe.fighter.body) else { return };
        if !throat.burrowed {
            let idle = self.foes.get(&worm).is_some_and(|foe| matches!(foe.fighter.action, Action::Idle));
            if clock >= throat.turned + BURROW_EVERY && idle {
                throat.burrowed = true;
                throat.turned = clock;
                self.inert.insert(worm);
                if let Some(foe) = self.foes.get_mut(&worm) {
                    foe.fighter.body.z -= BURROW_M;
                }
            }
            return;
        }
        if clock < throat.turned + BURROWED_TICKS {
            return;
        }
        let under = [body.x, body.y, body.z + BURROW_M];
        let apart = |at: &[f64; 3]| libm::hypot(at[0] - under[0], at[1] - under[1]);
        let near = living.iter().min_by(|one, two| apart(one).total_cmp(&apart(two))).copied().unwrap_or(under);
        let away = apart(&near).max(1e-6);
        let goal = [
            near[0] + (under[0] - near[0]) / away * RISE_OFF_M,
            near[1] + (under[1] - near[1]) / away * RISE_OFF_M,
            near[2],
        ];
        let rise = self.nav.nearest_point(goal).unwrap_or(under);
        let ground = movement::blocks::ground_at(&self.blocks, &self.floor, rise[0], rise[1], rise[2]);
        throat.burrowed = false;
        throat.turned = clock;
        self.inert.remove(&worm);
        if let Some(foe) = self.foes.get_mut(&worm) {
            (foe.fighter.body.x, foe.fighter.body.y, foe.fighter.body.z) = (rise[0], rise[1], ground);
            foe.fighter.body.facing = combat::sight::bearing([rise[0], rise[1]], [near[0], near[1]]);
        }
    }

    /// A wave of the Warrens' own foes down the Throat: one for each living player (two to four), at its way's points
    /// WAVE_AHEAD cells ahead of the foremost player (behind them in the den), each hunting the living player nearest
    /// it, at the Throat's level and dropping nothing; none while THROAT_FOES_MOST of its foes stand.
    fn throat_wave(&mut self, throat: &mut Throat, living: &[[f64; 3]]) {
        throat.waves.retain(|id| self.foes.get(id).is_some_and(|foe| !foe.fighter.dead()));
        let count = living.len().clamp(2, 4).min(THROAT_FOES_MOST.saturating_sub(throat.waves.len()));
        if count == 0 || throat.way.is_empty() || self.living_foes() + count > self.others_most() {
            return;
        }
        let along = |at: &[f64; 3]| {
            let apart = |point: &[f64; 3]| libm::hypot(point[0] - at[0], point[1] - at[1]) + (point[2] - at[2]).abs();
            (0..throat.way.len()).min_by(|&one, &two| apart(&throat.way[one]).total_cmp(&apart(&throat.way[two])))
        };
        let foremost = living.iter().filter_map(along).max().unwrap_or(0);
        let last = throat.way.len() - 1;
        let from =
            if foremost + WAVE_AHEAD <= last { foremost + WAVE_AHEAD } else { foremost.saturating_sub(WAVE_AHEAD) };
        let foes = crate::garrison::DUNGEON;
        for nth in 0..count {
            let (number, rank) =
                foes[usize::try_from(self.clock / WAVE_EVERY).unwrap_or(0).wrapping_add(nth) % foes.len()];
            let point = throat.way[(from + nth).min(last)];
            let at = self.nav.nearest_point(point).unwrap_or(point);
            let Some(foe_type) = ::foes::foe_type(number) else { continue };
            let id = self.stand_foe(foe_type, rank, at, 0.0, None);
            self.gird(id, throat.level, None);
            self.quests.spoilless.insert(id);
            if let Some((player, near)) = self.nearest_player([at[0], at[1]]) {
                let clock = self.clock;
                if let Some(foe) = self.foes.get_mut(&id) {
                    foe.brain.hunt(player, near, clock);
                }
            }
            throat.waves.push(id);
        }
    }

    /// Saltfang cut from the fallen worm's jaw: laid where it fell, `at`, for each player in the room who has not had
    /// it, at the quest's level or above.
    fn cut_saltfang(&mut self, at: [f64; 3]) {
        let Some(quest) = gear::atheric_bounty::bounties().iter().find(|quest| quest.id == QUEST) else { return };
        let Some(named) = gear::catalogue::catalogue().named(&quest.item) else { return };
        let item = gear::vestige::named_item(0, named, named.kind.slot());
        let due: Vec<PlayerId> = self
            .players
            .iter()
            .filter(|(_, found)| {
                !found.character.atheric_bounties.finished.contains(QUEST) && found.character.level() >= quest.level
            })
            .map(|(id, _)| *id)
            .collect();
        for player in due {
            self.lay_drop(player, crate::drops::Dropped::Quest(QUEST.to_owned(), item.clone()), at);
        }
    }
}

#[cfg(test)]
#[path = "saltfang_tests.rs"]
mod saltfang_tests;
