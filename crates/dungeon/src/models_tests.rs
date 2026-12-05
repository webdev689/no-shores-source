//! The wood list's laws: what a dungeon's room wrecks, family by family, and what it never does.

use crate::models::{
    ANKHS, BEAMS, BEDS, BROKEN_COLUMNS, CANOPY_BEDS, COLUMNS, FAMILIES, GRAVE_SLABS, GREAT_CRATES, GREAT_ROCKS,
    GREAT_TOMBS, HANGINGS, HEADSTONES, HEARTHS, IRON, LADDERS, LOGS, LONG_TABLES, OBELISKS, PEDESTALS, POSTS,
    PropModel, ROCKS, RUBBLE, SARCOPHAGI, SMASHED, STANDING_STONES, STATUES, THRONES, TOMBS, TROUGHS, WARDROBES,
    WOODEN, smashed, wooden,
};
use crate::{Dungeon, EVERY_STYLE, Piece};

/// Stone, bone and iron: never smashed.
const STONE: [&[PropModel]; 18] = [
    HEARTHS,
    LOGS,
    ROCKS,
    GREAT_ROCKS,
    RUBBLE,
    STANDING_STONES,
    COLUMNS,
    BROKEN_COLUMNS,
    PEDESTALS,
    STATUES,
    OBELISKS,
    ANKHS,
    SARCOPHAGI,
    TOMBS,
    GREAT_TOMBS,
    GRAVE_SLABS,
    HEADSTONES,
    HANGINGS,
];

#[test]
fn every_family_is_timber_or_stone_and_every_piece_of_timber_smashes_whatever_its_size_but_the_iron_racks() {
    let wood: Vec<&[PropModel]> = WOODEN.iter().flat_map(|group| group.iter().copied()).collect();
    for family in FAMILIES {
        let listed = |list: &[&[PropModel]]| list.iter().any(|other| core::ptr::eq(*other, *family));
        assert!(listed(&wood) != listed(&STONE), "family of {} in one list alone", family[0].id);
    }
    for model in wood.iter().flat_map(|family| family.iter()) {
        assert_eq!(wooden(model.id), !IRON.contains(&model.id), "{}", model.id);
    }
    for model in STONE.iter().flat_map(|family| family.iter()) {
        assert!(!wooden(model.id), "{} is stone", model.id);
    }
    // The heavy ones too: a canopy bed, a wardrobe, a long table, a great crate, a trough, a ladder, a beam, a throne.
    for family in [BEDS, CANOPY_BEDS, WARDROBES, LONG_TABLES, GREAT_CRATES, TROUGHS, LADDERS, BEAMS, POSTS, THRONES] {
        assert!(family.iter().all(|model| wooden(model.id)));
    }
    // The light pieces that smash are all timber.
    for model in SMASHED.iter().flat_map(|family| family.iter()).filter(|model| smashed(model.id)) {
        assert!(wooden(model.id), "{}", model.id);
    }
}

#[test]
fn a_dungeons_timber_smashes_but_where_candles_burn_on_it_or_a_lantern_hangs_on_it() {
    let (mut smashing, mut lit_posts, mut bare_posts) = (0, 0, 0);
    for seed in 0..300_u32 {
        let dungeon = Dungeon::forge(seed.wrapping_mul(2_654_435_761), EVERY_STYLE[seed as usize % EVERY_STYLE.len()]);
        for prop in &dungeon.props {
            let smashes = dungeon.smashes(prop);
            assert!(!smashes || (wooden(prop.model) && prop.solid.is_some()));
            let post = crate::prop_model(prop.model).is_some_and(|model| model.piece == Piece::Post);
            if post {
                let [x, y, _] = prop.middle();
                let hung = dungeon.fixtures.iter().any(|fixture| {
                    fixture.kind == crate::Kind::Lantern
                        && (fixture.at[0] - x).abs() <= 0.3 + 1e-6
                        && (fixture.at[1] - y).abs() <= 0.3 + 1e-6
                });
                assert_eq!(smashes, !hung, "a post smashes where no lantern hangs on it");
                if hung { lit_posts += 1 } else { bare_posts += 1 }
            }
            smashing += usize::from(smashes);
        }
    }
    assert!(smashing > 0 && lit_posts > 0 && bare_posts > 0, "{smashing} {lit_posts} {bare_posts}");
}
