//! A tract's sites as a room takes them: its posts and spots on its floor, off its trail and apart, as many as it
//! holds; its floor's ring round its arrival and inside the ring round its ground, which holds every height it lays;
//! and all of them the same from the same seed.

use crate::{Tract, forest};
use movement::Terrain;

/// Every tract of Underbough's forest, laid from a few seeds.
fn laid() -> Vec<Tract> {
    let forest = forest("underbough").expect("Underbough's forest");
    forest.tracts.iter().flat_map(|kind| [3_u64, 41, 977, 2_900].map(|seed| Tract::lay(forest, kind, seed))).collect()
}

fn apart(one: [f64; 2], other: [f64; 2]) -> f64 {
    libm::hypot(one[0] - other[0], one[1] - other[1])
}

fn off_trail(tract: &Tract, at: [f64; 2]) -> f64 {
    tract
        .trail
        .windows(2)
        .map(|pair| crate::shape::distance_to_segment(at, pair[0], pair[1]))
        .fold(f64::INFINITY, f64::min)
}

#[test]
fn its_posts_and_spots_stand_on_its_floor_off_its_trail_and_apart() {
    for tract in laid() {
        let key = &tract.key;
        assert!((3..=6).contains(&tract.posts.len()), "{key}: {} posts", tract.posts.len());
        assert!((8..=16).contains(&tract.spots.len()), "{key}: {} spots", tract.spots.len());
        let all: Vec<[f64; 2]> = tract.posts.iter().chain(&tract.spots).copied().collect();
        for (number, &at) in all.iter().enumerate() {
            assert!(reach::inside(&tract.floor, at[0], at[1]), "{key}: {at:?} off its floor");
            assert!(tract.ground.height_at(at[0], at[1]).is_finite(), "{key}: {at:?} on no ground");
            let off = off_trail(&tract, at);
            assert!(off > tract.trail_half, "{key}: {at:?} {off:.1} m off the trail");
            let clear = tract
                .blocks
                .iter()
                .all(|block| at[0] < block.min_x || at[0] > block.max_x || at[1] < block.min_y || at[1] > block.max_y);
            assert!(clear, "{key}: {at:?} in a solid");
            for &other in &all[number + 1..] {
                assert!(apart(at, other) >= 10.0, "{key}: {at:?} and {other:?} stand together");
            }
        }
        for (number, &post) in tract.posts.iter().enumerate() {
            for &other in &tract.posts[number + 1..] {
                assert!(apart(post, other) >= 30.0, "{key}: two posts {:.1} m apart", apart(post, other));
            }
        }
    }
}

#[test]
fn its_floors_ring_holds_its_arrival_and_lies_inside_the_ring_round_its_ground() {
    for tract in laid() {
        let key = &tract.key;
        assert!(reach::inside(&tract.floor, tract.arrive[0], tract.arrive[1]), "{key}: its arrival off its floor");
        assert!(tract.floor.iter().all(|at| reach::inside(&tract.section, at[0], at[1])), "{key}: its floor's ring");
        let floats = tract.ground.to_floats();
        let [west, north, cell, columns] = [floats[0], floats[1], floats[2], floats[3]];
        for (number, height) in floats[5..].iter().enumerate() {
            let (column, row) = ((number % columns as usize) as f64, (number / columns as usize) as f64);
            let at = [west + (column + 0.5) * cell, north + (row + 0.5) * cell];
            assert!(!height.is_finite() || reach::inside(&tract.section, at[0], at[1]), "{key}: ground at {at:?}");
        }
    }
}

#[test]
fn its_sites_are_drawn_the_same_from_the_same_seed() {
    let forest = forest("underbough").expect("Underbough's forest");
    for kind in &forest.tracts {
        let (one, other) = (Tract::lay(forest, kind, 7), Tract::lay(forest, kind, 7));
        assert_eq!((&one.floor, &one.section), (&other.floor, &other.section), "{}", kind.key);
        assert_eq!((&one.posts, &one.spots), (&other.posts, &other.spots), "{}", kind.key);
        let third = Tract::lay(forest, kind, 8);
        assert_ne!(one.spots, third.spots, "{}: another seed draws them otherwise", kind.key);
    }
}
