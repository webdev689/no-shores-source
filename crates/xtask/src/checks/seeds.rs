//! A test that holds over a handful of seeds may hold only on those: a rule change elsewhere moves which seeds fail,
//! and the test breaks far from its cause. A test's seed loop sweeps 10 or more, or says on its line why fewer hold.

use super::Problem;

/// The fewest seeds a test's loop sweeps without a reason on its line.
pub const FEWEST_SEEDS: u64 = 10;

/// A Rust test file: a crate's `tests/` or a `_tests.rs`/`tests.rs` beside its code.
fn is_rust_test(path: &str) -> bool {
    path.ends_with(".rs") && (path.contains("/tests/") || path.ends_with("_tests.rs") || path.ends_with("/tests.rs"))
}

/// A number as written in Rust, `2_000` or `40_u32`, or `None` for anything but a literal.
fn literal(text: &str) -> Option<u64> {
    let digits: String = text.trim().chars().take_while(|mark| mark.is_ascii_digit() || *mark == '_').collect();
    let suffix = text.trim()[digits.len()..].trim_start_matches('_');
    let plain = suffix.is_empty() || ["u8", "u16", "u32", "u64", "usize", "i32", "i64"].contains(&suffix);
    (plain && !digits.is_empty()).then(|| digits.replace('_', "").parse().ok()).flatten()
}

/// How many seeds a `for` line's loop over seeds takes, where its range or list is written out, or `None`.
fn seeds_taken(line: &str) -> Option<u64> {
    let rest = line.trim_start().strip_prefix("for ")?;
    let (name, over) = rest.split_once(" in ")?;
    // A list of (seed, case) pairs is cases, each its own, not a sweep of seeds.
    if !name.contains("seed") || name.starts_with('(') {
        return None;
    }
    let over = over.trim_end().strip_suffix('{')?.trim();
    if let Some(list) = over.strip_prefix('[').and_then(|list| list.strip_suffix(']')) {
        let mut depth = 0_i32;
        let commas = list.chars().filter(|mark| {
            depth += match mark {
                '(' | '[' => 1,
                ')' | ']' => -1,
                _ => 0,
            };
            *mark == ',' && depth == 0
        });
        return Some(commas.count() as u64 + u64::from(!list.trim().trim_end_matches(',').is_empty()));
    }
    let (from, to, inclusive) = match over.split_once("..=") {
        Some((from, to)) => (from, to, 1),
        None => over.split_once("..").map(|(from, to)| (from, to, 0))?,
    };
    Some((literal(to)? + inclusive).saturating_sub(literal(from)?))
}

pub fn check(code: &[(String, String)]) -> Vec<Problem> {
    let mut problems = Vec::new();
    for (path, text) in code.iter().filter(|(path, _)| is_rust_test(path)) {
        let lines: Vec<&str> = text.lines().collect();
        for (index, line) in lines.iter().enumerate() {
            let Some(seeds) = seeds_taken(line.split("//").next().unwrap_or(line)) else { continue };
            // rustfmt moves a comment after the loop's `{` to the first line of its body.
            let next = lines.get(index + 1).map_or("", |next| next.trim_start());
            if seeds < FEWEST_SEEDS && !line.contains("//") && !next.starts_with("//") {
                let message = format!(
                    "a test over {seeds} seeds may pass only on those: sweep {FEWEST_SEEDS} or more, or say why fewer \
                     hold in a `//` comment opening the loop's body"
                );
                problems.push(Problem::new("seeds", path, Some(index + 1), message));
            }
        }
    }
    problems
}

#[cfg(test)]
mod tests {
    use super::check;

    fn lines_refused(path: &str, text: &str) -> Vec<Option<usize>> {
        check(&[(path.to_owned(), text.to_owned())]).into_iter().map(|problem| problem.line).collect()
    }

    #[test]
    fn a_test_over_a_few_seeds_is_refused() {
        let text = "    for seed in [2, 5, 9] {\n\
                    \x20       for seed in 1..=6 {\n\
                    \x20   for seed in 0..4_u64 {\n\
                    \x20   for seed in [0, 1, seed_of(Kind::Ruin, 5), seed_of(Kind::Quarry, 9)] {\n";
        assert_eq!(lines_refused("crates/foes/tests/groups.rs", text), [Some(1), Some(2), Some(3), Some(4)]);
        assert_eq!(lines_refused("crates/isle/src/tests.rs", text).len(), 4);
    }

    #[test]
    fn ten_seeds_a_reason_a_count_not_written_out_or_code_outside_tests_pass() {
        let text = "    for seed in 0..10 {\n\
                    \x20   for seed in 1..=12u32 {\n\
                    \x20   for seed in 0..2_000 {\n\
                    \x20   for seed in 1..=4 { // each seed walks a minute of the chase\n\
                    \x20   for seed in 0..seeds {\n\
                    \x20   for step in 0..3 {\n\
                    \x20   for (seed, key) in [(4242, \"caverns\"), (77, \"crypt\")] {\n\
                    \x20   for seed in (0..4000).filter(|&seed| Kind::of(seed) == Kind::Quarry).take(40) {\n";
        assert!(lines_refused("crates/foes/tests/chase.rs", text).is_empty());
        assert!(lines_refused("crates/foes/src/groups.rs", "    for seed in 0..3 {\n").is_empty());
        let opening = "    for seed in 1..=4 {\n        // each seed walks a minute of the chase\n";
        assert!(lines_refused("crates/foes/tests/chase.rs", opening).is_empty(), "where rustfmt puts it");
        let above = "    // each seed walks a minute of the chase\n    for seed in 1..=4 {\n        chase(seed);\n";
        assert_eq!(lines_refused("crates/foes/tests/chase.rs", above), [Some(2)], "a comment above is the test's");
    }
}
