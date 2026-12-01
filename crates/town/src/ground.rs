//! A block's ground: 16 x 16 tiles of 6.4 m, each a record of the climate's terrain set and a quarter turn. A tile
//! is known by the classes at its four corners (dirt where a lane runs, grass elsewhere), the marching-squares rule
//! the page paints the records by (`client/src/textures/recipes/ground.ts`, `CORNERS`); a market's square is paved
//! and a farm's field ploughed, a whole tile each. A byte is the record, plus 64 for one quarter turn and 128 for two.

use crate::TILES;

/// The records the town's ground is laid with.
pub const DIRT: u8 = 1;
pub const GRASS: u8 = 2;
pub const PAVING: u8 = 46;
pub const FIELD: u8 = 54;

/// The dirt and grass records by their corners (top left, top right, bottom left, bottom right; `true` for grass,
/// the higher class), as the page's ground painter knows them.
const RECORDS: [(u8, [bool; 4]); 6] = [
    (1, [false, false, false, false]),
    (2, [true, true, true, true]),
    (10, [true, false, false, false]),
    (11, [true, false, true, false]),
    (12, [true, true, true, false]),
    (51, [true, false, false, true]),
];

/// A record's corners as a tile shows them turned `turns` quarter turns, as the page samples a turned tile
/// (`client/src/city/cityShaders.ts`): one turn shows the record's [TR, BR, TL, BL] at the tile's [TL, TR, BL, BR].
#[must_use]
pub fn turned(corners: [bool; 4], turns: u8) -> [bool; 4] {
    let [tl, tr, bl, br] = corners;
    match turns % 4 {
        1 => [tr, br, tl, bl],
        2 => [br, bl, tr, tl],
        3 => [bl, tl, br, tr],
        _ => corners,
    }
}

/// The record and turns that show these corners (`true` for grass).
#[must_use]
pub fn tile(corners: [bool; 4]) -> (u8, u8) {
    for (record, own) in RECORDS {
        for turns in 0..4 {
            if turned(own, turns) == corners {
                return (record, turns);
            }
        }
    }
    unreachable!("every pattern of two classes has a record: its test says so")
}

/// What a whole tile is laid as, when not by its corners.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Whole {
    Paving,
    Field,
}

/// A block's ground: `grass(x, y)` says whether a corner (x and y in tiles, 0 to 16) is grass, and `whole(column,
/// row)` lays a tile whole; base64 of the 256 bytes.
#[must_use]
pub fn ground(grass: impl Fn(usize, usize) -> bool, whole: impl Fn(usize, usize) -> Option<Whole>) -> String {
    let mut bytes = Vec::with_capacity(TILES * TILES);
    for row in 0..TILES {
        for column in 0..TILES {
            let byte = match whole(column, row) {
                Some(Whole::Paving) => PAVING,
                Some(Whole::Field) => FIELD,
                None => {
                    let corners = [
                        grass(column, row),
                        grass(column + 1, row),
                        grass(column, row + 1),
                        grass(column + 1, row + 1),
                    ];
                    let (record, turns) = tile(corners);
                    record | ((turns & 1) << 6) | ((turns >> 1) << 7)
                }
            };
            bytes.push(byte);
        }
    }
    base64(&bytes)
}

fn base64(bytes: &[u8]) -> String {
    const LETTERS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut text = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let joined = (u32::from(chunk[0]) << 16)
            | (u32::from(chunk.get(1).copied().unwrap_or(0)) << 8)
            | u32::from(chunk.get(2).copied().unwrap_or(0));
        for place in 0..4 {
            if place <= chunk.len() {
                text.push(char::from(LETTERS[((joined >> (18 - 6 * place)) & 63) as usize]));
            } else {
                text.push('=');
            }
        }
    }
    text
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_pattern_of_dirt_and_grass_has_a_record_and_a_turn() {
        for pattern in 0..16_u8 {
            let corners = [pattern & 1 != 0, pattern & 2 != 0, pattern & 4 != 0, pattern & 8 != 0];
            let (record, turns) = tile(corners);
            let own = RECORDS.iter().find(|(number, _)| *number == record).unwrap().1;
            assert_eq!(turned(own, turns), corners, "{corners:?}");
        }
    }

    #[test]
    fn a_turn_is_read_back_as_the_page_reads_it() {
        // the layout's and the page's reading: record = byte & 63, turns = bit 6 | bit 7 << 1
        let text = ground(|x, _| x < 8, |_, _| None);
        assert_eq!(text.len(), 344);
        let (record, turns) = tile([true, false, true, false]);
        assert_eq!((record, turns), (11, 0));
        let (record, turns) = tile([false, true, false, true]);
        assert_eq!(record, 11);
        assert_eq!(turned([true, false, true, false], turns), [false, true, false, true]);
    }

    #[test]
    fn base64_is_the_standard_alphabet() {
        assert_eq!(base64(b"Man"), "TWFu");
        assert_eq!(base64(b"Ma"), "TWE=");
        assert_eq!(base64(&[1, 2, 2, 2]), "AQICAg==");
    }
}
