//! The seal arenas' laws over 400 Elite Dungeons: how many, where, and what each is.

use crate::{
    ARENA_CELLS, ARENA_HEIGHT_M, BLOCK_CELLS, BLOCKS, CELL_M, Dungeon, STYLES, Shape, arenas_for, storey_floor,
};

/// The block a room stands in, by its rectangle's north-west cell.
fn block_of(laid: &Dungeon, room: usize) -> usize {
    let found = &laid.rooms[room];
    let square = (found.x / BLOCK_CELLS, found.y / BLOCK_CELLS);
    laid.squares.iter().position(|&each| each == square).expect("a room in a block")
}

#[test]
fn every_elite_dungeon_lays_an_arena_for_each_seal_a_bare_octagon_alone_on_its_storey_along_the_walk() {
    for seed in 0..400_u32 {
        let style = STYLES[seed as usize % STYLES.len()];
        let laid = Dungeon::forge_elite(seed, style);
        assert_eq!(laid.arenas.len(), arenas_for(laid.squares.len()), "seed {seed}: an arena for each seal");
        let walks: Vec<u32> = laid.arenas.iter().map(|&room| laid.rooms[room].walk).collect();
        assert!(walks.windows(2).all(|pair| pair[0] <= pair[1]), "seed {seed}: arenas along the walk");
        assert!(walks.iter().all(|&walk| walk != u32::MAX), "seed {seed}: every arena walked to");
        for &room in &laid.arenas {
            let found = &laid.rooms[room];
            assert_eq!(found.shape, Shape::Octagon, "seed {seed}");
            assert_eq!(found.width, found.depth, "seed {seed}: square");
            assert!(ARENA_CELLS.contains(&found.width), "seed {seed}: {} cells each way", found.width);
            assert!(found.cells.iter().all(|&cell| laid.ceilings[cell] == ARENA_HEIGHT_M), "seed {seed}: its height");
            let (block, storey) = (block_of(&laid, room), found.storey);
            assert!(laid.spaces.iter().all(|space| space.block != block), "seed {seed}: never in a great space");
            assert!(room != laid.way_in.room && room != laid.end, "seed {seed}: never the way in's or the end");
            assert!(!laid.vaults.contains(&room) && !laid.chest_rooms.contains(&room), "seed {seed}: no chest");
            assert!(laid.landmarks.iter().all(|placed| placed.room != room), "seed {seed}: no landmark");
            let alone = (0..laid.rooms.len())
                .filter(|&other| other != room && laid.rooms[other].storey == storey)
                .all(|other| block_of(&laid, other) != block);
            assert!(alone, "seed {seed}: the arena its storey's one room");
            // Bare: no prop or pillar on its floor.
            let floor = storey_floor(storey);
            let on_floor = |[x, y, z]: [f64; 3]| {
                (z - floor).abs() < 1.0
                    && laid.room_at(laid.cell_at([x, y, floor])) == Some(room)
                    && x >= found.x as f64 * CELL_M
            };
            assert!(laid.props.iter().all(|prop| !on_floor(prop.at)), "seed {seed}: no prop");
            // A pillar stands from its room's floor to its ceiling, (x, y) its corner, at its top.
            let pillar =
                |&[x, y, top]: &[f64; 3]| top > floor && top < floor + 8.0 && on_floor([x + 0.1, y + 0.1, floor]);
            assert!(!laid.pillars.iter().any(pillar), "seed {seed}: no pillar");
        }
    }
}

#[test]
fn no_other_dungeon_lays_an_arena() {
    for seed in 0..100_u32 {
        let style = STYLES[seed as usize % STYLES.len()];
        assert!(Dungeon::forge_within(seed, style, BLOCKS).arenas.is_empty(), "seed {seed}");
    }
}
