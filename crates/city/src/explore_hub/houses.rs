//! A timber-framed house of the town's, built of the city's code solids: a stone plinth reaching a metre under the
//! town's level, a ground storey of plaster (or of stone) and, over a band of joists, an upper storey jettied out over
//! its front, both framed in oak proud of the plaster (corner posts, rails, studs and braces); a steep gabled roof
//! overhanging its walls, its gable ends plastered and trussed; a stone chimney with its pots; a plank door up a step
//! under a little hood, a lamp beside it; and windows of warm glass in timber frames, some over a flower box. A hash of
//! each house's place sets its look, so no two read alike.

use crate::hub::stand_by_socket;
use crate::landmarks::turn_toward;
use crate::solids::{Material, Shape, Solid};
use std::f64::consts::FRAC_PI_2;

/// How high the plinth stands over the town's level, and how far under it it reaches so no edge floats, metres.
const PLINTH_TOP_M: f64 = 0.3;
const PLINTH_UNDER_M: f64 = 1.0;
/// How far the plinth stands out round the walls.
const PLINTH_OUT_M: f64 = 0.15;
/// The ground storey's walls, the band of joists over them, the upper storey's walls, and how far it is jettied.
const GROUND_STOREY_M: f64 = 2.7;
const FLOOR_BAND_M: f64 = 0.25;
const UPPER_STOREY_M: f64 = 2.5;
const JETTY_M: f64 = 0.5;
/// How far a roof overhangs the walls: a tiled one, and a thatched one, which hangs lower and further.
const EAVES_M: f64 = 0.4;
const THATCH_EAVES_M: f64 = 0.55;
/// How thick a timber of the frame is and how far it stands proud of the plaster, metres.
const TIMBER_THICK_M: f64 = 0.08;
const TIMBER_PROUD_M: f64 = 0.05;
/// The most room between two studs, metres.
const STUD_ROOM_M: f64 = 1.5;
/// A window's size on the ground storey and on the upper one, and its sill over its storey's foot, metres.
const GROUND_WINDOW_M: [f64; 3] = [1.0, 1.2, 0.85];
const UPPER_WINDOW_M: [f64; 3] = [0.9, 1.05, 0.7];
/// The door's width and height.
const DOOR_M: [f64; 2] = [1.05, 2.1];
/// The blooms of a flower box, in turn.
const BLOOMS: [Material; 3] = [Material::Crimson, Material::LamplighterGold, Material::VeiledDusk];

/// A house: the middle of its ground storey (metres east and south), the way its front faces (a unit vector), its
/// width along its front and depth back from it, and its look.
#[derive(Debug, Clone, Copy)]
pub(crate) struct House {
    pub at: [f64; 2],
    pub facing: [f64; 2],
    pub wide: f64,
    pub deep: f64,
    pub storeys: u32,
    /// Its ridge runs back from its front, its gable over the street; else along it.
    pub gable_front: bool,
    /// Where its door stands along its front from the middle, toward its own +x (the right of one facing it).
    pub door: f64,
    pub thatched: bool,
    pub stone_ground: bool,
    /// Its upper storey jettied over its back as well as its front.
    pub back_jetty: bool,
    pub flower_boxes: bool,
    /// Where its chimney stands along its ridge, a share of the way to the ridge's ends (-1 to 1).
    pub chimney: f64,
    /// Where barrels stand stacked against its front, along it from the middle toward its own +x: no window of its
    /// ground storey stands behind them.
    pub stack: Option<f64>,
}

/// A share of one (0 to 1) from a hash of a place and a salt: the same for the same place on every machine.
pub(crate) fn share_of(at: [f64; 2], salt: i64) -> f64 {
    let whole = |value: f64| libm::round(value * 10.0) as i64;
    f64::from(land::exact::hash32(&[whole(at[0]), whole(at[1]), salt])) / 4_294_967_296.0
}

impl House {
    /// A house of `wide` by `deep` at `at` facing `facing`, its storeys, roof, door and look by a hash of its place.
    pub(crate) fn varied(at: [f64; 2], facing: [f64; 2], wide: f64, deep: f64) -> Self {
        let roll = |salt| share_of(at, salt);
        let thatched = roll(4) < 0.22;
        Self {
            at,
            facing,
            wide,
            deep,
            storeys: if roll(1) < 0.72 { 2 } else { 1 },
            gable_front: roll(2) < 0.45,
            door: (roll(3) - 0.5) * (wide - 3.2).max(0.0),
            thatched,
            stone_ground: roll(5) < 0.33,
            back_jetty: roll(6) < 0.3,
            flower_boxes: roll(7) < 0.6,
            chimney: if roll(8) < 0.5 { -0.55 } else { 0.55 },
            stack: None,
        }
    }

    /// How steep its roof is, its rise over half its span: a thatch's steeper than tiles', each by a hash of its place.
    pub(crate) fn pitch(&self) -> f64 {
        let roll = share_of(self.at, 9);
        if self.thatched { 1.25 + roll * 0.15 } else { 0.95 + roll * 0.3 }
    }

    /// A point of its own frame (metres along its front toward its own +x, and out of its front) in the town.
    pub(crate) fn point(&self, along: f64, out: f64) -> [f64; 2] {
        Plot::of(self, 0.0).point(along, out)
    }

    /// How far its plinth reaches along its front either way, back and out, in its own frame, metres.
    fn reach(&self) -> (f64, f64, f64) {
        (self.wide / 2.0 + PLINTH_OUT_M, -self.deep / 2.0 - PLINTH_OUT_M, self.deep / 2.0 + PLINTH_OUT_M)
    }
}

/// A house's own frame on the ground: its middle, the way along its front and out of it, its turn, and the level.
pub(crate) struct Plot {
    at: [f64; 2],
    along: [f64; 2],
    out: [f64; 2],
    turn: f64,
    level: f64,
}

/// A wall's face in a house's own frame: its outward way (a unit vector), the middle of its foot on its plane, its
/// length, and its foot and head over the level.
struct Face {
    normal: [f64; 2],
    middle: [f64; 2],
    length: f64,
    foot: f64,
    head: f64,
}

impl Face {
    fn new(normal: [f64; 2], middle: [f64; 2], length: f64, foot: f64, head: f64) -> Self {
        Self { normal, middle, length, foot, head }
    }

    /// The way along it, as one facing it sees it running to the right of the face's own frame.
    fn along(&self) -> [f64; 2] {
        [self.normal[1], -self.normal[0]]
    }
}

impl Plot {
    /// A frame with its middle at `at`, facing `out` (a unit vector), on `level`.
    pub(crate) fn new(at: [f64; 2], out: [f64; 2], level: f64) -> Self {
        Self { at, along: [out[1], -out[0]], out, turn: turn_toward(out), level }
    }

    fn of(house: &House, level: f64) -> Self {
        Self::new(house.at, house.facing, level)
    }

    pub(crate) fn point(&self, along: f64, out: f64) -> [f64; 2] {
        [self.at[0] + self.along[0] * along + self.out[0] * out, self.at[1] + self.along[1] * along + self.out[1] * out]
    }

    /// A box with its foot's middle at `along`, `out` and `up` over the level, sized along, out and up.
    pub(crate) fn block(&self, [along, out, up]: [f64; 3], size: [f64; 3], material: Material) -> Solid {
        let [east, south] = self.point(along, out);
        Solid::upright(Shape::Block, [east, south, self.level + up], size, material).turned(self.turn)
    }

    /// A gabled roof (or a gable's plaster) with its foot's middle at `along`, `out`, `up`, its ridge along the front
    /// or out of it: `size` is across the ridge, along it, and its rise.
    pub(crate) fn gable(
        &self,
        [along, out, up]: [f64; 3],
        size: [f64; 3],
        ridge_along: bool,
        material: Material,
    ) -> Solid {
        let [east, south] = self.point(along, out);
        let turn = if ridge_along { self.turn + FRAC_PI_2 } else { self.turn };
        Solid::upright(Shape::Gable, [east, south, self.level + up], size, material).turned(turn)
    }

    /// A way of the house's own frame (along its front, out of it) in the town.
    pub(crate) fn way(&self, [along, out]: [f64; 2]) -> [f64; 2] {
        [self.along[0] * along + self.out[0] * out, self.along[1] * along + self.out[1] * out]
    }

    /// The turn of a solid whose own +y is a face's outward way.
    fn turn_of(&self, face: &Face) -> f64 {
        turn_toward(self.way(face.normal))
    }

    /// A point on a face's plane, `along` it from its middle and `proud` out of it, in the house's own frame.
    fn on(face: &Face, along: f64, proud: f64) -> [f64; 2] {
        let way = face.along();
        [
            face.middle[0] + way[0] * along + face.normal[0] * proud,
            face.middle[1] + way[1] * along + face.normal[1] * proud,
        ]
    }

    /// A slab on a face, its foot's middle `along` it at `up`, sized along it, out of it (standing that far proud of
    /// it) and up.
    fn on_face(&self, face: &Face, along: f64, up: f64, size: [f64; 3], material: Material) -> Solid {
        let [x, y] = Self::on(face, along, size[1] / 2.0);
        let [east, south] = self.point(x, y);
        Solid::upright(Shape::Block, [east, south, self.level + up], size, material).turned(self.turn_of(face))
    }

    /// A timber of a face's frame from `from` to `to` (along the face, up), `width` across: a post, a rail, or a brace
    /// leaning in the wall's plane from its lower end.
    fn timber(&self, face: &Face, from: [f64; 2], to: [f64; 2], width: f64) -> Solid {
        let (rise, run) = (to[1] - from[1], to[0] - from[0]);
        let proud = TIMBER_PROUD_M - TIMBER_THICK_M / 2.0;
        let (along, up, size, roll) = if rise.abs() < 1e-9 {
            ((from[0] + to[0]) / 2.0, from[1] - width / 2.0, [run.abs(), TIMBER_THICK_M, width], 0.0)
        } else if run.abs() < 1e-9 {
            (from[0], from[1].min(to[1]), [width, TIMBER_THICK_M, rise.abs()], 0.0)
        } else {
            (from[0], from[1], [width, TIMBER_THICK_M, libm::hypot(run, rise)], libm::atan2(run, rise))
        };
        let [x, y] = Self::on(face, along, proud);
        let [east, south] = self.point(x, y);
        let solid = Solid::upright(Shape::Block, [east, south, self.level + up], size, Material::Timber);
        Solid { roll, ..solid.turned(self.turn_of(face)) }
    }
}

/// How far the barrel stack stood against a house's front runs along it, metres: its piece's width.
fn stack_long() -> f64 {
    crate::modules::number_of("barrel-stack").map_or(0.0, |number| crate::modules::all()[number as usize].size[0])
}

/// A window on a face: its middle along it, its sill over the level, and its width and height.
#[derive(Clone, Copy)]
struct Window {
    along: f64,
    sill: f64,
    wide: f64,
    high: f64,
}

/// The house's solids on a town laid at `level`.
pub(crate) fn house(house: &House, level: f64) -> Vec<Solid> {
    let plot = Plot::of(house, level);
    let (wide, deep) = (house.wide, house.deep);
    let mut solids = Vec::new();
    let (half_wide, back, front) = house.reach();
    let plinth = [2.0 * half_wide, front - back, PLINTH_UNDER_M + PLINTH_TOP_M];
    solids.push(plot.block([0.0, 0.0, -PLINTH_UNDER_M], plinth, Material::Stone));
    let ground_head = PLINTH_TOP_M + GROUND_STOREY_M;
    let walls = if house.stone_ground { Material::Stone } else { Material::Plaster };
    solids.push(plot.block([0.0, 0.0, PLINTH_TOP_M], [wide, deep, GROUND_STOREY_M], walls));
    // The ground storey's faces: its front with the door, its back and its two sides.
    let storey = |foot: f64, head: f64, back: f64, front: f64| {
        let middle = (back + front) / 2.0;
        [
            Face::new([0.0, 1.0], [0.0, front], wide, foot, head),
            Face::new([0.0, -1.0], [0.0, back], wide, foot, head),
            Face::new([1.0, 0.0], [wide / 2.0, middle], front - back, foot, head),
            Face::new([-1.0, 0.0], [-wide / 2.0, middle], front - back, foot, head),
        ]
    };
    let ground = storey(PLINTH_TOP_M, ground_head, -deep / 2.0, deep / 2.0);
    let door = (house.door, DOOR_M[0]);
    // Its front's windows keep clear of its door and of barrels stacked against it.
    let stack = house.stack.map(|along| (along, stack_long()));
    let kept: Vec<(f64, f64)> = std::iter::once(door).chain(stack).collect();
    for (number, face) in ground.iter().enumerate() {
        let windows = windows_of(face, number, GROUND_WINDOW_M, if number == 0 { &kept } else { &[] });
        if !house.stone_ground {
            frame(&plot, face, &windows, (number == 0).then_some(door), number == 1, &mut solids);
        }
        for window in &windows {
            glaze(&plot, face, window, house.flower_boxes && number == 0, &mut solids);
        }
    }
    door_of(&plot, &ground[0], house.door, &mut solids);
    let (mut eaves, mut roof_back, mut roof_front) = (ground_head, -deep / 2.0, deep / 2.0);
    if house.storeys > 1 {
        roof_front += JETTY_M;
        if house.back_jetty {
            roof_back -= JETTY_M;
        }
        let middle = (roof_back + roof_front) / 2.0;
        let long = roof_front - roof_back;
        solids.push(plot.block([0.0, middle, ground_head], [wide + 0.06, long + 0.06, FLOOR_BAND_M], Material::Timber));
        joists(&plot, wide, deep / 2.0, 1.0, ground_head, &mut solids);
        if house.back_jetty {
            joists(&plot, wide, -deep / 2.0, -1.0, ground_head, &mut solids);
        }
        let foot = ground_head + FLOOR_BAND_M;
        eaves = foot + UPPER_STOREY_M;
        solids.push(plot.block([0.0, middle, foot], [wide, long, UPPER_STOREY_M], Material::Plaster));
        for (number, face) in storey(foot, eaves, roof_back, roof_front).iter().enumerate() {
            let windows = windows_of(face, number, UPPER_WINDOW_M, &[]);
            frame(&plot, face, &windows, None, number == 1, &mut solids);
            for window in &windows {
                glaze(&plot, face, window, false, &mut solids);
            }
        }
    }
    roof(&plot, house, eaves, (roof_back, roof_front), &mut solids);
    solids
}

/// The joists' ends under a jettied storey, along a wall `face_out` out of the middle on the side `side` (1 the
/// front, -1 the back), standing out to the jetty's edge under the band.
fn joists(plot: &Plot, wide: f64, face_out: f64, side: f64, head: f64, solids: &mut Vec<Solid>) {
    let count = (wide / 0.9).floor().max(2.0);
    for nth in 0..count as u32 {
        let along = -wide / 2.0 + wide * (f64::from(nth) + 0.5) / count;
        let out = face_out + side * JETTY_M / 2.0;
        solids.push(plot.block([along, out, head - 0.14], [0.14, JETTY_M, 0.14], Material::Timber));
    }
}

/// The windows of a face (its place among a storey's: front, back, right, left) of window size `size` (width,
/// height, sill over its foot), clear of what stands in it or against it (`kept`, each where along it and how wide):
/// the front's spread along it, a side's one or two, the back's one or two.
fn windows_of(face: &Face, number: usize, size: [f64; 3], kept: &[(f64, f64)]) -> Vec<Window> {
    let [wide, high, sill] = size;
    let room = face.length - 1.4;
    let count = match number {
        0 => (room / 2.3).floor().max(1.0),
        _ if face.length < 6.0 => 0.0,
        1 => (room / 4.5).floor().clamp(1.0, 2.0),
        _ => (room / 5.0).floor().clamp(1.0, 2.0),
    };
    (0..count as u32)
        .map(|nth| -room / 2.0 + room * (f64::from(nth) + 0.5) / count)
        .filter(|along| kept.iter().all(|&(at, kept_wide)| (along - at).abs() > (wide + kept_wide) / 2.0 + 0.45))
        .map(|along| Window { along, sill: face.foot + sill, wide, high })
        .collect()
}

/// A face's timber frame: corner posts, a sill beam and a head plate, a rail at the windows' sills broken at the
/// door, studs between them clear of the windows and the door with one either side of each, and a brace leaning in
/// from each end. A back is framed plainly: posts, beams and its windows' studs.
fn frame(plot: &Plot, face: &Face, windows: &[Window], door: Option<(f64, f64)>, plain: bool, out: &mut Vec<Solid>) {
    let (half, foot, head) = (face.length / 2.0, face.foot, face.head);
    for end in [-half + 0.11, half - 0.11] {
        out.push(plot.timber(face, [end, foot], [end, head], 0.22));
    }
    out.push(plot.timber(face, [-half, foot + 0.09], [half, foot + 0.09], 0.18));
    out.push(plot.timber(face, [-half, head - 0.1], [half, head - 0.1], 0.2));
    let rail = windows.first().map_or(foot + 0.9, |window| window.sill - 0.08);
    let mut gaps: Vec<(f64, f64)> = windows.iter().map(|window| (window.along, window.wide)).collect();
    gaps.extend(door);
    let mut breaks = vec![-half];
    if let Some((at, wide)) = door {
        breaks.extend([at - wide / 2.0 - 0.15, at + wide / 2.0 + 0.15]);
    }
    breaks.push(half);
    for pair in breaks.chunks(2) {
        out.push(plot.timber(face, [pair[0], rail], [pair[1], rail], 0.12));
    }
    let mut studs: Vec<f64> =
        gaps.iter().flat_map(|&(at, wide)| [at - wide / 2.0 - 0.18, at + wide / 2.0 + 0.18]).collect();
    if !plain {
        let count = ((face.length - 0.4) / STUD_ROOM_M).ceil().max(1.0);
        studs.extend(
            (1..count as u32)
                .map(|nth| -half + face.length * f64::from(nth) / count)
                .filter(|along| gaps.iter().all(|&(at, wide)| (along - at).abs() > wide / 2.0 + 0.35)),
        );
    }
    for along in studs.into_iter().filter(|along| along.abs() < half - 0.3) {
        out.push(plot.timber(face, [along, foot + 0.18], [along, head - 0.2], 0.14));
    }
    if !plain && face.length > 3.5 {
        let reach = 1.1_f64.min(face.length / 4.0);
        let clear = |along: f64| gaps.iter().all(|&(at, wide)| (along - at).abs() > wide / 2.0 + reach);
        for side in [-1.0, 1.0] {
            let corner = side * (half - 0.22);
            if clear(corner - side * reach / 2.0) {
                out.push(plot.timber(face, [corner - side * reach, rail + 0.06], [corner, head - 0.2], 0.14));
            }
        }
    }
}

/// A window: its timber frame, the warm glass standing just proud of it (lit at night), a mullion over the glass,
/// its sill, and, if asked, a flower box under it with its blooms.
fn glaze(plot: &Plot, face: &Face, window: &Window, flower_box: bool, out: &mut Vec<Solid>) {
    let Window { along, sill, wide, high } = *window;
    out.push(plot.on_face(face, along, sill - 0.1, [wide + 0.2, 0.06, high + 0.2], Material::Timber));
    out.push(plot.on_face(face, along, sill, [wide, 0.075, high], Material::Glow));
    out.push(plot.on_face(face, along, sill, [0.06, 0.09, high], Material::Timber));
    out.push(plot.on_face(face, along, sill - 0.17, [wide + 0.35, 0.14, 0.07], Material::Timber));
    if flower_box {
        out.push(plot.on_face(face, along, sill - 0.42, [wide + 0.1, 0.32, 0.24], Material::Timber));
        out.push(plot.on_face(face, along, sill - 0.18, [wide, 0.27, 0.1], Material::Verdant));
        for (nth, bloom) in BLOOMS.into_iter().enumerate() {
            let at = along + (nth as f64 - 1.0) * wide / 3.0;
            out.push(plot.on_face(face, at, sill - 0.12, [0.16, 0.2, 0.12], bloom));
        }
    }
}

/// The door on the front: its frame, its planks with two iron straps, a stone step before it, a little hood over it
/// on the wall, and a lamp beside it.
fn door_of(plot: &Plot, face: &Face, along: f64, out: &mut Vec<Solid>) {
    let [wide, high] = DOOR_M;
    let foot = face.foot;
    out.push(plot.on_face(face, along, foot, [wide + 0.3, 0.07, high + 0.15], Material::Timber));
    out.push(plot.on_face(face, along, foot, [wide, 0.1, high], Material::Timber));
    for strap in [0.45, 1.55] {
        out.push(plot.on_face(face, along, foot + strap, [wide * 0.8, 0.11, 0.06], Material::Iron));
    }
    let step_out = PLINTH_OUT_M + 0.27;
    out.push(plot.on_face(face, along, 0.0, [wide + 0.55, 2.0 * step_out, 0.15], Material::Stone));
    let [x, y] = Plot::on(face, along, 0.5);
    out.push(plot.gable([x, y, foot + high + 0.3], [wide + 0.75, 1.0, 0.5], false, Material::Roof));
    let [x, y] = Plot::on(face, along + wide / 2.0 + 0.55, 0.0);
    let [east, south] = plot.point(x, y);
    if let Some(lamp) =
        stand_by_socket("sconce", "wall", [east, south, plot.level + foot + 1.75], plot.way(face.normal))
    {
        out.extend(lamp.solids);
    }
}

/// The roof over walls whose head is at `eaves`, reaching from `back` to `front` out of the middle: a gable of tiles
/// or thatch overhanging every wall, a ridge capping its tiles, each gable end's plaster with its truss, a window in
/// the front gable of a tall house, and the chimney through its ridge.
fn roof(plot: &Plot, house: &House, eaves: f64, (back, front): (f64, f64), out: &mut Vec<Solid>) {
    let (material, overhang) =
        if house.thatched { (Material::Straw, THATCH_EAVES_M) } else { (Material::Roof, EAVES_M) };
    let ridge_along = !house.gable_front;
    let (across, along) = if ridge_along { (front - back, house.wide) } else { (house.wide, front - back) };
    let middle = (back + front) / 2.0;
    let span = across + 2.0 * overhang;
    let rise = span / 2.0 * house.pitch();
    out.push(plot.gable([0.0, middle, eaves], [span, along + 2.0 * overhang, rise], ridge_along, material));
    let ridge_at = |share: f64| if ridge_along { [share, middle] } else { [0.0, middle + share] };
    if !house.thatched {
        let [x, y] = ridge_at(0.0);
        let size = if ridge_along { [along + 2.0 * overhang, 0.32, 0.2] } else { [0.32, along + 2.0 * overhang, 0.2] };
        out.push(plot.block([x, y, eaves + rise - 0.12], size, Material::Roof));
    }
    // Each gable end's plaster stands just out of the roof's end, set in from its slopes so the roof's edge shows.
    let inset = if house.thatched { 0.65 } else { 0.45 };
    let (base, high) = (span - 2.0 * inset, rise * (1.0 - 2.0 * inset / span));
    for side in [-1.0, 1.0] {
        let [x, y] = ridge_at(side * (along / 2.0 + overhang + 0.03));
        out.push(plot.gable([x, y, eaves], [base, 0.05, high], ridge_along, Material::Plaster));
        let normal = if ridge_along { [side, 0.0] } else { [0.0, side] };
        let face = Face::new(normal, ridge_at(side * (along / 2.0 + overhang + 0.055)), base, eaves, eaves + high);
        let half = base / 2.0;
        out.push(plot.timber(&face, [-half, eaves + 0.09], [half, eaves + 0.09], 0.18));
        out.push(plot.timber(&face, [0.0, eaves + 0.15], [0.0, eaves + high * 0.86], 0.16));
        for strut in [-1.0, 1.0] {
            out.push(plot.timber(&face, [strut * half * 0.55, eaves + 0.15], [strut * 0.1, eaves + high * 0.55], 0.12));
        }
        if side > 0.0 && house.gable_front && house.storeys > 1 && high > 2.2 {
            let window = Window { along: 0.0, sill: eaves + 0.45, wide: 0.7, high: 0.8 };
            glaze(plot, &face, &window, false, out);
        }
    }
    let [x, y] = ridge_at(house.chimney * (along / 2.0 - 1.0).max(0.0));
    let top = eaves + rise + 1.1;
    let foot = eaves + rise * 0.3;
    out.push(plot.block([x, y, foot], [0.95, 0.95, top - foot], Material::Stone));
    out.push(plot.block([x, y, top], [1.2, 1.2, 0.15], Material::Stone));
    let pots: &[f64] = if house.wide > 10.5 { &[-0.25, 0.25] } else { &[0.0] };
    for &pot in pots {
        let [east, south] = plot.point(x + pot, y);
        let column = Shape::Column { sides: 8, top: 0.8 };
        out.push(Solid::upright(column, [east, south, plot.level + top + 0.15], [0.3, 0.3, 0.5], Material::Roof));
    }
}
