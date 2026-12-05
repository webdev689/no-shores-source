//! Underbough's townsfolk: the ways they walk round the oak, out along every lane to the arrival green, the stable,
//! the workshop, the Bough, the Hall, the Well Green, the Pathway Gate and the Breach's, and the posts where they
//! work, play or stay a while: a bard by the oak with listeners, smiths at the anvil, drinkers at the Bough's tables,
//! sweepers on their rounds, carriers at the woodpile, the Post House and the stable, a stable hand, someone at the
//! well, talkers in pairs, and walkers who stop to look at the oak, the anvil, the stable, both gates and the well.

use super::bearing_of;
use super::yards::INN_TABLES;
use crate::hub::Laid;
use crate::hub::folk::customers;
use crate::life::{Keep, Post, Task, Ways};

/// The ways' points: an id the links name, what the point is ("" for a plain turn), and where it stands, metres east
/// and south of the oak.
const POINTS: &[(&str, &str, f64, f64)] = &[
    // Round the oak, clear of its roots.
    ("o0", "", 16.0, 0.0),
    ("o45", "view:oak", 11.31, 11.31),
    ("o90", "", 0.0, 16.0),
    ("o135", "view:oak", -11.31, 11.31),
    ("o180", "", -16.0, 0.0),
    ("o225", "view:oak", -11.31, -11.31),
    ("o270", "", 0.0, -16.0),
    ("o315", "view:oak", 11.31, -11.31),
    // The keepers' counters, the Hall's porch and the Bough's door off the square.
    ("mage", "counter:mage", -23.65, -23.65),
    ("vault", "counter:vault", -21.6, 21.6),
    ("mail", "counter:mail", 0.0, 23.0),
    ("hall", "", 0.0, -35.3),
    ("inn", "", 26.0, 26.0),
    // West Lane to the arrival green, the workshop and the stable off it.
    ("sq-w", "", -30.0, 0.0),
    ("wl-48", "", -48.0, 0.0),
    ("wl-65", "", -65.25, 0.0),
    ("anvil", "view:anvil", -65.25, 8.0),
    ("wl-85", "", -85.0, 0.0),
    ("wl-105", "", -105.0, 0.0),
    ("wl-125", "", -125.0, 0.0),
    ("wl-150", "", -150.0, 0.0),
    ("st-lane", "", -150.0, 28.0),
    ("stable", "view:stable", -150.0, 41.5),
    ("gr-e", "", -162.0, 0.0),
    ("gr", "", -178.0, 0.0),
    ("gr-n", "", -188.0, -12.0),
    ("gr-w", "", -198.0, 0.0),
    ("gr-s", "", -188.0, 9.0),
    // The alley to the Well Green, round its well.
    ("al-0", "", -10.5, 27.8),
    ("al-1", "", -10.5, 50.0),
    ("al-2", "", -4.5, 59.0),
    ("wg-n", "", 0.0, 64.5),
    ("wg-e", "", 5.5, 70.0),
    ("wg-s", "", 0.0, 75.5),
    ("wg-w", "", -5.5, 70.0),
    // Gate Lane toward the Breach's hollow.
    ("gl-0", "", 20.9, -20.9),
    ("gl-1", "", 40.0, -40.0),
    ("gl-2", "", 59.33, -55.86),
    ("gl-3", "", 82.52, -74.89),
    ("gl-4", "", 105.71, -93.92),
    ("gl-5", "", 120.0, -105.65),
    ("sunken", "view:sunken-gate", 140.0, -110.5),
    // Pathway Lane to the gate.
    ("pw-0", "", 29.6, 0.0),
    ("pw-1", "", 59.22, 4.78),
    ("pw-2", "", 92.0, 10.0),
    ("pw-3", "", 120.0, 11.0),
    ("gate", "view:gate", 145.0, 11.9),
];

/// The links between the points, by id, each walked either way.
const LINKS: &[(&str, &str)] = &[
    ("o0", "o45"),
    ("o45", "o90"),
    ("o90", "o135"),
    ("o135", "o180"),
    ("o180", "o225"),
    ("o225", "o270"),
    ("o270", "o315"),
    ("o315", "o0"),
    ("o225", "mage"),
    ("o135", "vault"),
    ("o90", "mail"),
    ("o270", "hall"),
    ("o45", "inn"),
    ("o180", "sq-w"),
    ("sq-w", "wl-48"),
    ("wl-48", "wl-65"),
    ("wl-65", "anvil"),
    ("wl-65", "wl-85"),
    ("wl-85", "wl-105"),
    ("wl-105", "wl-125"),
    ("wl-125", "wl-150"),
    ("wl-150", "st-lane"),
    ("st-lane", "stable"),
    ("wl-150", "gr-e"),
    ("gr-e", "gr"),
    ("gr", "gr-n"),
    ("gr-n", "gr-w"),
    ("gr-w", "gr-s"),
    ("gr-s", "gr"),
    ("o135", "al-0"),
    ("al-0", "al-1"),
    ("al-1", "al-2"),
    ("al-2", "wg-n"),
    ("wg-n", "wg-e"),
    ("wg-e", "wg-s"),
    ("wg-s", "wg-w"),
    ("wg-w", "wg-n"),
    ("o315", "gl-0"),
    ("gl-0", "gl-1"),
    ("gl-1", "gl-2"),
    ("gl-2", "gl-3"),
    ("gl-3", "gl-4"),
    ("gl-4", "gl-5"),
    ("gl-5", "sunken"),
    ("o0", "pw-0"),
    ("pw-0", "pw-1"),
    ("pw-1", "pw-2"),
    ("pw-2", "pw-3"),
    ("pw-3", "gate"),
];

/// Posts by a way point: what is done, where (east, south), facing (degrees clockwise from north), who keeps it.
const POSTS: &[(Task, f64, f64, f64, Keep, &str)] = &[
    // The bard with his back to the oak, playing toward West Lane, and two listening.
    (Task::PlayLute, -12.5, 0.0, 270.0, Keep::Kept, "o180"),
    (Task::Idle, -19.26, 3.05, 65.7, Keep::Visited, "o180"),
    (Task::Idle, -19.26, -3.05, 114.3, Keep::Visited, "o180"),
    // Looking up at the oak.
    (Task::Idle, 13.64, 11.44, 310.0, Keep::Visited, "o45"),
    (Task::Idle, 13.64, -11.44, 230.0, Keep::Visited, "o315"),
    (Task::Idle, -13.64, -11.44, 130.0, Keep::Visited, "o225"),
    // A sweeper's round of the square, and another's of West Lane.
    (Task::Sweep, -23.64, -4.17, 10.0, Keep::Round(0), "o180"),
    (Task::Sweep, -4.17, -23.64, 80.0, Keep::Round(0), "o270"),
    (Task::Sweep, 23.64, 4.17, 190.0, Keep::Round(0), "o0"),
    (Task::Sweep, 12.0, 20.78, 240.0, Keep::Round(0), "o45"),
    (Task::Sweep, -55.0, -2.2, 270.0, Keep::Round(1), "wl-48"),
    (Task::Sweep, -90.0, 2.2, 270.0, Keep::Round(1), "wl-85"),
    (Task::Sweep, -112.0, -2.2, 270.0, Keep::Round(1), "wl-105"),
    (Task::Sweep, -140.0, 2.2, 270.0, Keep::Round(1), "wl-125"),
    // Carriers: wood from the pile, parcels by the Post House's cart, hay at the stable.
    (Task::Carry, -69.5, 12.6, 270.0, Keep::Kept, "anvil"),
    (Task::Carry, 9.0, 38.0, 90.0, Keep::Kept, "mail"),
    (Task::Carry, -158.6, 44.4, 0.0, Keep::Kept, "stable"),
    // The stable hand mucking out a stall; someone drawing water at the well.
    (Task::Sweep, -148.35, 49.0, 180.0, Keep::Kept, "stable"),
    (Task::Hold, 0.0, 67.6, 180.0, Keep::Kept, "wg-n"),
    // Talkers, each pair face to face.
    (Task::Gesture, -73.8, -2.3, 90.0, Keep::Kept, "wl-65"),
    (Task::Gesture, -72.2, -2.3, 270.0, Keep::Kept, "wl-65"),
    (Task::Gesture, -7.0, -27.5, 90.0, Keep::Kept, "o270"),
    (Task::Gesture, -5.4, -27.5, 270.0, Keep::Kept, "o270"),
    (Task::Gesture, 7.2, 76.5, 90.0, Keep::Kept, "wg-e"),
    (Task::Gesture, 8.8, 76.5, 270.0, Keep::Kept, "wg-e"),
    (Task::Gesture, -188.0, 5.0, 90.0, Keep::Kept, "gr"),
    (Task::Gesture, -186.4, 5.0, 270.0, Keep::Kept, "gr"),
    // Walkers stopping to watch the smiths, to look into the stable, out through the gate, up at the Breach's gate
    // from Gate Lane's foot and at the Well Green's well.
    (Task::Idle, -62.5, 9.2, 180.0, Keep::Visited, "anvil"),
    (Task::Idle, -147.4, 44.0, 180.0, Keep::Visited, "stable"),
    (Task::Idle, 146.3, 13.3, 90.0, Keep::Visited, "gate"),
    (Task::Idle, 140.44, -112.25, 14.0, Keep::Visited, "sunken"),
    (Task::Idle, -2.4, 70.0, 90.0, Keep::Visited, "wg-w"),
];

/// Which of each of the Bough's tables' seats a drinker keeps: all four at the first, two face to face at the second.
const DRINKERS: [&[u32]; 2] = [&[1, 2, 3, 4], &[1, 3]];

/// The ways and posts: the network above, its posts, a customer before each keeper's counter, the smiths at the
/// anvil's sockets and the drinkers at the Bough's benches.
pub(crate) fn life(laid: &Laid) -> (Ways, Vec<Post>) {
    let mut ways = Ways::default();
    for &(_, name, east, south) in POINTS {
        ways.point([east, south], name);
    }
    let index = |id: &str| u32::try_from(POINTS.iter().position(|point| point.0 == id).unwrap_or(0)).unwrap_or(0);
    ways.links.extend(LINKS.iter().map(|&(one, two)| [index(one), index(two)]));
    let mut posts: Vec<Post> = POSTS
        .iter()
        .map(|&(task, east, south, facing, keep, from)| Post {
            task,
            at: [east, south],
            facing: facing.to_radians(),
            keep,
            reached_from: index(from),
        })
        .collect();
    posts.extend(customers(&laid.stations, &ways));
    for nth in 1..=2 {
        for (at, facing) in laid.sockets_of("anvil-yard", &format!("smith-{nth}")) {
            let post = Post {
                task: Task::Smith,
                at: [at[0], at[1]],
                facing: bearing_of(facing),
                keep: Keep::Kept,
                reached_from: index("anvil"),
            };
            posts.push(post);
        }
    }
    // The tables' seats in the order they were laid, four to a table.
    let seats: Vec<Vec<([f64; 3], [f64; 2])>> =
        (1..=4).map(|nth| laid.sockets_of("table-benches", &format!("seat-{nth}"))).collect();
    for (table, kept) in DRINKERS.iter().enumerate().take(INN_TABLES.len()) {
        for &seat in *kept {
            let Some(&(at, facing)) = seats[seat as usize - 1].get(table) else { continue };
            let post = Post {
                task: Task::Drink,
                at: [at[0], at[1]],
                facing: bearing_of(facing),
                keep: Keep::Kept,
                reached_from: index("inn"),
            };
            posts.push(post);
        }
    }
    (ways, posts)
}
