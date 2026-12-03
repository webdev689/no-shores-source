//! The forged props a grown town's yards stand, by their model ids, with each
//! one's ground: its footprint across and along its model's x and z, and its foot's height under its origin, as
//! `content/forged/props.json` gives them (a test holds the two the same).

use serde::Serialize;

/// A prop: its model, where its origin stands (x, y and height) and its yaw, degrees clockwise from north.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Prop {
    pub model: u32,
    pub at: [f64; 3],
    pub yaw: f64,
}

/// A market's stalls: a counter, a canopy and carts (`client/src/models/propRoles.ts`), each facing its -z.
pub const STALLS: &[u32] = &[41126, 41002, 41214, 41239, 41241];
/// Wells, the smaller first.
pub const WELLS: &[u32] = &[43204, 43202];
/// A market's well: the well house standing over its ground (the smaller well's box is mostly its shaft, which the
/// page draws as its roof lying on the ground).
pub const MARKET_WELL: u32 = 43202;
/// Fences, each 3.2 m along its z.
pub const FENCES: &[u32] = &[41206, 41207];
/// Ruins' broken pieces and rubble.
pub const RUBBLE: &[u32] = &[41723, 41722, 43402, 43404, 43410, 43405, 43409, 41726, 43413, 43403];
/// A keep's yard.
pub const KEEP_YARD: &[u32] = &[43503, 43502, 43509, 43506, 43508, 43504];
/// Gravestones and grave markers.
pub const GRAVES: &[u32] = &[43076, 43101, 43073, 43061, 43074, 43102, 43059, 43054, 43051, 43108];
/// A coven's clearing, each piece short enough for a clearing to hold.
pub const COVEN: &[u32] = &[41723, 41722, 41704, 41706, 41710, 41713, 41712, 62324];
/// A shrine's offerings.
pub const SHRINE: &[u32] = &[41221, 41220, 41208];

/// A prop's ground: its least and most x, its least and most z, and its lowest point under its origin, metres.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Foot {
    pub x: [f64; 2],
    pub z: [f64; 2],
    pub low: f64,
}

/// Each prop's ground, by model id.
pub const FEET: &[(u32, Foot)] = &[
    (41126, foot([-1.003, 0.997], [-0.34, 0.335], -0.427)),
    (41002, foot([-1.334, 1.078], [-0.67, 0.661], -1.02)),
    (41214, foot([-1.2, 1.2], [-1.863, 1.837], -0.86)),
    (41239, foot([-1.197, 1.203], [-1.853, 1.847], -0.905)),
    (41241, foot([-1.197, 1.203], [-1.853, 1.847], -0.905)),
    // its shaft hangs 6.125 m under its origin, which stands at the ground
    (43204, foot([1.775, 8.05], [2.05, 7.875], 0.0)),
    (43202, foot([2.25, 9.25], [1.45, 11.0], -0.05)),
    (41105, foot([-0.9, 0.9], [-0.25, 0.25], -0.375)),
    (41209, foot([-0.25, 0.25], [-1.026, 1.024], -0.25)),
    (41206, foot([-0.196, 0.184], [-1.192, 2.008], -0.947)),
    (41207, foot([-0.196, 0.184], [-1.192, 2.008], -0.947)),
    (41723, foot([-0.425, 0.425], [-0.55, 0.35], 0.0)),
    (41722, foot([-0.725, 0.95], [-0.675, 0.0], 0.0)),
    (43402, foot([-1.263, 1.777], [-2.476, 0.989], -0.735)),
    (43404, foot([-0.2, 1.4], [-0.2, 1.4], -1.6)),
    (43410, foot([-1.6, 1.6], [-0.2, 0.2], -1.6)),
    (43405, foot([-1.865, 3.11], [-2.234, 4.627], -2.795)),
    (43409, foot([-1.6, 1.6], [-1.6, 1.42], -0.2)),
    (41726, foot([-2.05, 0.875], [0.0, 0.475], 0.0)),
    (43413, foot([-3.2, 3.2], [-0.224, 0.2], -1.6)),
    (43403, foot([-0.747, 0.853], [-0.201, 0.201], -1.663)),
    (43503, foot([-1.206, 1.925], [-2.982, 1.993], -2.795)),
    (43502, foot([-2.36, 4.5], [-2.989, 1.987], -2.795)),
    (43509, foot([-3.828, 3.835], [-3.87, 3.851], -4.762)),
    (43506, foot([-6.079, 6.769], [-0.327, 0.458], -1.65)),
    (43508, foot([-4.075, 3.588], [-3.981, 3.757], -0.856)),
    (43504, foot([-6.302, 6.498], [-0.443, 0.369], -0.759)),
    (43076, foot([-1.75, 1.75], [-1.05, 1.05], -0.909)),
    (43101, foot([-0.6, 0.6], [-0.2, 0.2], -1.0)),
    (43073, foot([-0.45, 0.45], [-0.45, 0.45], -1.444)),
    (43061, foot([-0.575, 0.575], [-0.575, 0.575], -1.221)),
    (43074, foot([-0.45, 0.45], [-0.45, 0.45], -1.444)),
    (43102, foot([-0.6, 0.6], [-0.2, 0.2], -1.0)),
    (43059, foot([-0.575, 0.575], [-0.575, 0.575], -1.221)),
    (43054, foot([-0.365, 0.36], [-0.098, 0.102], -0.69)),
    (43051, foot([-0.365, 0.36], [-0.098, 0.102], -0.69)),
    (43108, foot([-1.014, 1.014], [-1.014, 1.014], -0.875)),
    (41704, foot([-0.625, 0.75], [-0.275, 1.55], 0.0)),
    (41706, foot([-1.875, 2.15], [-2.4, 1.75], 0.0)),
    (41710, foot([-1.5, 0.575], [-0.425, 1.525], 0.0)),
    (41713, foot([-3.275, 5.975], [-4.325, 2.175], 0.025)),
    (41712, foot([-1.05, 0.425], [-0.25, 1.225], 0.0)),
    (62324, foot([-1.0, 1.0], [-1.0, 1.0], -3.15)),
    (41221, foot([-2.444, 3.021], [-2.873, 2.873], -1.035)),
    (41220, foot([-2.355, 2.911], [-2.769, 2.769], -0.576)),
    (41208, foot([-0.196, 0.184], [-1.998, 1.173], -0.947)),
];

const fn foot(x: [f64; 2], z: [f64; 2], low: f64) -> Foot {
    Foot { x, z, low }
}

/// A prop's ground, by model id.
///
/// # Panics
/// On a model the table does not hold: every model a yard stands is in it.
#[must_use]
pub fn foot_of(model: u32) -> Foot {
    FEET.iter().find(|(id, _)| *id == model).map(|&(_, foot)| foot).expect("every yard's prop has its ground")
}
