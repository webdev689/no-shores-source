//! A straight line's sight reads only the blocks near it: over the grid it answers as over the whole list, to the bit,
//! for lines short and long, through blocks of every size, one endless and one turned inside out.

use combat::sight::clear_line;
use movement::{Block, Blocks, Flat};

/// A small generator of numbers in [0, 1), the same every run.
struct Numbers(u64);

impl Numbers {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        (self.0 >> 11) as f64 / (1_u64 << 53) as f64
    }
}

#[test]
fn a_line_is_clear_over_the_grid_exactly_as_over_the_whole_list() {
    let mut numbers = Numbers(5);
    let mut list: Vec<Block> = (0..800)
        .map(|_| {
            let (x, y) = (numbers.next() * 300.0 - 150.0, numbers.next() * 300.0 - 150.0);
            let (width, depth) = (0.1 + numbers.next() * 8.0, 0.1 + numbers.next() * 8.0);
            let bottom = numbers.next() * 2.0 - 1.0;
            Block { min_x: x, min_y: y, max_x: x + width, max_y: y + depth, top: bottom + numbers.next() * 4.0, bottom }
        })
        .collect();
    list.push(Block {
        min_x: f64::NEG_INFINITY,
        min_y: 60.0,
        max_x: f64::INFINITY,
        max_y: 61.0,
        top: 9.0,
        bottom: 5.0,
    });
    list.push(Block { min_x: 5.0, min_y: 5.0, max_x: 2.0, max_y: 6.0, top: 2.0, bottom: 0.0 });
    let grid = Blocks::new(list.clone());
    let (mut clear, mut blocked) = (0, 0);
    for line in 0..20_000 {
        let from = [numbers.next() * 320.0 - 160.0, numbers.next() * 320.0 - 160.0, numbers.next() * 4.0];
        let reach = if line % 5 == 0 { 60.0 } else { 12.0 };
        let mut to = [from[0] + (numbers.next() - 0.5) * reach, from[1] + (numbers.next() - 0.5) * reach, from[2]];
        if line % 7 == 0 {
            to = [from[0], from[1] + 3.0, numbers.next() * 4.0];
        }
        if line == 1 {
            to[0] = f64::NAN;
        }
        let sees = clear_line(&list, &Flat, from, to);
        assert_eq!(clear_line(&grid, &Flat, from, to), sees, "the line from {from:?} to {to:?}");
        if sees { clear += 1 } else { blocked += 1 }
    }
    assert!(clear > 1_000 && blocked > 1_000, "lines both clear and blocked: {clear} and {blocked}");
}
