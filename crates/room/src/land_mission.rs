//! A story mission's run laid on land (`MissionDef::land`): its fights at its land node's places of their names,
//! one at a time in the way's order, on a mesh baked round each.

use super::{Fight, Mission};
use crate::Room;
use crate::breach::waves::WAVE_MOST;
use combat::sight::bearing;
use gear::quests::Place;
use movement::{Near, Terrain};
use std::collections::BTreeSet;

impl Room {
    /// A story mission's run laid on land (`MissionDef::land`), opened at Unix `minute` on its land node's `floor`,
    /// `blocks` and `section`, among the `places` its file names: each fight at the place of its name, its foes round
    /// its middle facing out, its later stages up the way on toward the next place, its checkpoint back toward the
    /// last (the spawn for the first); its boss at his, facing the way in. A mesh is baked round each place as the run
    /// opens. None for a mission the file has not, or not on land, whose patrol is on no island, or one of whose
    /// places the node has not.
    #[must_use]
    pub fn land_mission_run(
        id: &str,
        (floor, blocks, section): (crate::Floor, Vec<movement::Block>, crate::Section),
        (places, paths): (&[Place], Vec<Vec<[f64; 2]>>),
        minute: u64,
    ) -> Option<Self> {
        let def = gear::missions::mission(id)?;
        def.land.as_ref()?;
        let island = gear::activities::island_of(&def.node)?;
        let first = section.spawns.first().map(|&[x, y]| [x, y])?;
        let mut room = Self::node(floor, blocks, section);
        room.run = Some(crate::run::Run::default());
        room.quests.node = Some(def.run_node());
        room.quests.levels = gear::world::island_levels(island.continent);
        room.set_island(island.continent);
        room.place = Some(gear::gate::Place::PatrolDungeon);
        room.quests.square = room.own_square();
        let named: Vec<&Place> =
            def.places().map(|name| places.iter().find(|place| place.name == name)).collect::<Option<_>>()?;
        for place in &named {
            let (bounds, mut baking) =
                crate::garrison::square_baking(&room.floor, room.blocks.all(), (place.at[0], place.at[1]));
            let mesh = loop {
                if let Some(mesh) = baking.step(&room.floor) {
                    break mesh;
                }
            };
            room.quests.grounds.push((place.name.clone(), bounds, mesh));
        }
        let boss = crate::quests::foes_of([(def.boss.foe.clone(), "Boss".to_owned())].iter());
        let mut fights = Vec::new();
        let mut along = 0.0;
        for (nth, place) in named.iter().enumerate() {
            let middle = place.at;
            let back = if nth == 0 { first } else { named[nth - 1].at };
            let on = named.get(nth + 1).map_or(back, |next| next.at);
            along += libm::hypot(middle[0] - back[0], middle[1] - back[1]);
            let fight = def.fights.get(nth);
            let foes = fight.map_or_else(|| boss.clone(), |fight| crate::quests::foes_of(fight.foes.iter()));
            let waves = fight.map_or_else(Vec::new, |fight| {
                fight.waves.iter().map(|wave| crate::quests::foes_of(wave.foes.iter())).collect()
            });
            // Round the middle, rings of a foe a spot facing out; a boss alone at his middle, facing the way in.
            let count = if fight.is_some() { WAVE_MOST } else { 1 };
            let mut spots: Vec<[f64; 3]> = Vec::new();
            let rings = if count == 1 { &[0.0][..] } else { &LAND_RINGS_M[..] };
            for (ring, &reach) in rings.iter().enumerate() {
                for turn in 0..LAND_TURNS {
                    let angle = core::f64::consts::TAU * (turn as f64 + ring as f64 * 0.5) / LAND_TURNS as f64;
                    let at = [middle[0] + libm::sin(angle) * reach, middle[1] - libm::cos(angle) * reach];
                    let Some(spot) = room.on_land_mesh(at) else { continue };
                    let clear = spots.iter().all(|other| libm::hypot(other[0] - spot[0], other[1] - spot[1]) > 1.5);
                    if clear && spots.len() < count {
                        spots.push(spot);
                    }
                }
            }
            for spot in &mut spots {
                spot[2] =
                    if count == 1 { bearing([spot[0], spot[1]], back) } else { bearing(middle, [spot[0], spot[1]]) };
            }
            if spots.is_empty() {
                return None;
            }
            let ahead = unit([on[0] - middle[0], on[1] - middle[1]]);
            let way_on = (0..WAVE_MOST)
                .filter_map(|nth| {
                    let (out, aside) = (WAY_ON_M + (nth / 2) as f64 * 2.5, if nth % 2 == 0 { -2.0 } else { 2.0 });
                    let at =
                        [middle[0] + ahead[0] * out - ahead[1] * aside, middle[1] + ahead[1] * out + ahead[0] * aside];
                    room.on_land_mesh(at)
                })
                .collect();
            let behind = unit([back[0] - middle[0], back[1] - middle[1]]);
            let back_m = place.radius.min(CHECKPOINT_BACK_M);
            let door = [middle[0] + behind[0] * back_m, middle[1] + behind[1] * back_m];
            let checkpoint = room
                .on_land_mesh(door)
                .map(|[x, y, _]| (crate::standing_on(&room.floor, room.blocks.all(), x, y), bearing([x, y], middle)))
                .map(|(body, facing)| ([body.x, body.y, body.z], facing, along));
            let floor = crate::standing_on(&room.floor, room.blocks.all(), middle[0], middle[1]).z;
            let reach = place.radius;
            fights.push(Fight {
                place: (*place).clone(),
                foes,
                waves,
                stood: 0,
                posts: Vec::new(),
                way_on,
                spots,
                floor,
                checkpoint,
                post: None,
                matched: 0,
                boss: fight.is_none(),
                span: [middle[0] - reach, middle[1] - reach, middle[0] + reach, middle[1] + reach],
                land: true,
            });
        }
        room.quests.places = fights.iter().map(|fight| fight.place.clone()).collect();
        room.set_paths(paths);
        if let Some(run) = room.run.as_mut() {
            run.mission = Some(Mission { def, fights, cleared: Vec::new(), roster: BTreeSet::new() });
        }
        room.source = gear::Source::Dungeon;
        room.set_difficulty(gear::Difficulty::Normal);
        room.set_minute(minute);
        room.respawning.holds_ground = true;
        Some(room)
    }

    /// The point on the mesh round a place nearest `at`, a body's width clear of what stands there: x, y and its
    /// height; none off every mesh.
    fn on_land_mesh(&self, at: [f64; 2]) -> Option<[f64; 3]> {
        let height = self.floor.height_at(at[0], at[1]);
        let found = self.mesh_at([at[0], at[1], height]).nearest_point([at[0], at[1], height])?;
        let near = libm::hypot(found[0] - at[0], found[1] - at[1]) < LAND_SNAP_M;
        near.then(|| self.floor.standing_clear(found))
    }
}

/// The rings round a land fight's middle its foes stand on, nearest first (m), and how many spots round each are tried;
/// how far on toward the next place its later stages stand (m); how far back toward the last its checkpoint lies at
/// most (m), within the mesh round it; and how far a spot may move to stand on the mesh (m).
const LAND_RINGS_M: [f64; 4] = [5.0, 8.0, 11.0, 14.0];
const LAND_TURNS: usize = 12;
const WAY_ON_M: f64 = 20.0;
const CHECKPOINT_BACK_M: f64 = 26.0;
const LAND_SNAP_M: f64 = 6.0;

/// A way as a unit vector: north for none.
fn unit([x, y]: [f64; 2]) -> [f64; 2] {
    let length = libm::hypot(x, y);
    if length < 1e-9 { [0.0, -1.0] } else { [x / length, y / length] }
}

#[cfg(test)]
#[path = "land_mission_tests.rs"]
mod land_mission_tests;
