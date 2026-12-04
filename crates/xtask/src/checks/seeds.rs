//! A test that holds over a handful of seeds may hold only on those: a rule change elsewhere moves which seeds fail,
//! and the test breaks far from its cause. A test's loop over seeds sweeps 10 or more, or says why fewer hold in a
//! `// seeds: <why>` comment on the loop's line or the line before or after it.

use super::{Problem, is_script};

/// The fewest seeds a test's loop sweeps without a reason.
pub const FEWEST_SEEDS: u64 = 10;

/// The mark that opens a reason for fewer seeds.
const REASON: &str = "// seeds:";

/// A test file: Rust's (a crate's `tests/`, or a `_tests.rs`/`tests.rs` beside its code) or a script's `.test.`.
fn is_test(path: &str) -> bool {
    let rust = path.ends_with(".rs")
        && (path.contains("/tests/") || path.ends_with("_tests.rs") || path.ends_with("/tests.rs"));
    rust || (is_script(path) && path.contains(".test."))
}

/// A whole number as written, `2_000` or `40_u32`, or `None` for anything but a literal.
fn literal(text: &str) -> Option<u64> {
    let text = text.trim();
    let digits: String = text.chars().take_while(|mark| mark.is_ascii_digit() || *mark == '_').collect();
    let suffix = text[digits.len()..].trim_start_matches('_');
    let plain = suffix.is_empty() || ["u8", "u16", "u32", "u64", "usize", "i32", "i64"].contains(&suffix);
    (plain && !digits.is_empty()).then(|| digits.replace('_', "").parse().ok()).flatten()
}

/// The text inside an opening bracket at the start of `text` and what follows its close, at the same depth.
fn bracketed(text: &str) -> Option<(&str, &str)> {
    let mut depth = 0_i32;
    for (at, mark) in text.char_indices() {
        depth += match mark {
            '(' | '[' | '{' => 1,
            ')' | ']' | '}' => -1,
            _ => 0,
        };
        if depth == 0 {
            return Some((&text[1..at], &text[at + 1..]));
        }
    }
    None
}

/// How many items a list's text holds, counting the commas outside any bracket.
fn items(list: &str) -> u64 {
    let mut depth = 0_i32;
    let commas = list.chars().filter(|mark| {
        depth += match mark {
            '(' | '[' | '{' => 1,
            ')' | ']' | '}' => -1,
            _ => 0,
        };
        *mark == ',' && depth == 0
    });
    commas.count() as u64 + u64::from(!list.trim().trim_end_matches(',').trim().is_empty())
}

/// The value a constant of the file is given, read to its `;`, or `None`.
fn constant<'a>(text: &'a str, name: &str) -> Option<&'a str> {
    text.match_indices(&format!("const {name}")).find_map(|(at, found)| {
        let rest = &text[at + found.len()..];
        rest.starts_with([':', ' ', '=']).then_some(())?;
        let value = &rest[rest.find(" = ")? + 3..];
        Some(value.split(';').next().unwrap_or(value))
    })
}

/// How many seeds an expression over seeds holds where it is written out (a list, a range of literals, or a constant
/// of the file holding one), or `None`.
fn count(expression: &str, text: &str, through_constant: bool) -> Option<u64> {
    let mut expression = expression.trim().trim_start_matches('&').trim();
    while let Some(inner) =
        [".into_iter()", ".iter()", ".copied()", ".cloned()"].iter().find_map(|call| expression.strip_suffix(call))
    {
        expression = inner.trim();
    }
    if expression.starts_with(['[', '(']) {
        let (inside, after) = bracketed(expression)?;
        if !after.trim().is_empty() {
            return None;
        }
        return if expression.starts_with('[') {
            (!inside.contains(';')).then(|| items(inside))
        } else {
            count(inside, text, through_constant)
        };
    }
    if let Some((from, to)) = expression.split_once("..=") {
        return Some((literal(to)? + 1).saturating_sub(literal(from)?));
    }
    if let Some((from, to)) = expression.split_once("..") {
        return Some(literal(to)?.saturating_sub(literal(from)?));
    }
    let name = expression.chars().all(|mark| mark.is_ascii_alphanumeric() || mark == '_');
    if name && !through_constant {
        return count(constant(text, expression)?, text, true);
    }
    None
}

/// Whether a loop's pattern binds one seed: `seed`, `&seed` or `mut seed`, never `seeded` nor a (seed, case) pair.
fn binds_a_seed(pattern: &str) -> bool {
    let pattern = pattern.trim().trim_start_matches('&').trim_start_matches("mut ").trim();
    pattern.trim_start_matches('(').trim_end_matches(')').trim() == "seed" && !pattern.contains(',')
}

/// A loop over seeds that starts on line `index`: what it runs over, and the line its header ends on.
fn loop_at(lines: &[&str], index: usize) -> Option<(String, usize)> {
    let code = |line: &str| line.split("//").next().unwrap_or(line).trim().to_owned();
    let first = code(lines[index]);
    if !first.starts_with("for ") && !first.contains(".for_each(") && !first.contains(".forEach(") {
        return None;
    }
    // A header runs on to the line that opens its body: rustfmt puts a wrapped one's `{` on a line of its own.
    let mut header = first.clone();
    let mut end = index;
    while !header.ends_with('{') && end + 1 < lines.len() && end < index + 8 {
        end += 1;
        header = format!("{header} {}", code(lines[end]));
    }
    if let Some(rest) = first.strip_prefix("for ").filter(|_| !first.starts_with("for (")) {
        let (pattern, _) = rest.split_once(" in ")?;
        let over = header.strip_prefix("for ")?.split_once(" in ")?.1.trim_end().strip_suffix('{')?;
        return binds_a_seed(pattern).then(|| (over.to_owned(), end));
    }
    if let Some(rest) = first.strip_prefix("for (") {
        let rest = rest.trim_start_matches("const ").trim_start_matches("let ");
        let (pattern, _) = rest.split_once(" of ")?;
        let over = header.split_once(" of ")?.1.trim_end().strip_suffix('{')?.trim_end().strip_suffix(')')?;
        return binds_a_seed(pattern).then(|| (over.to_owned(), end));
    }
    let (over, call) = first.split_once(".for_each(").or_else(|| first.split_once(".forEach("))?;
    let pattern = call.trim_start_matches('|').split(['|', '=']).next()?;
    binds_a_seed(pattern).then(|| (over.to_owned(), index))
}

pub fn check(code: &[(String, String)]) -> Vec<Problem> {
    let mut problems = Vec::new();
    for (path, text) in code.iter().filter(|(path, _)| is_test(path)) {
        let lines: Vec<&str> = text.lines().collect();
        for index in 0..lines.len() {
            let Some((over, end)) = loop_at(&lines, index) else { continue };
            let Some(seeds) = count(&over, text, false) else { continue };
            let reason =
                (index.saturating_sub(1)..=end + 1).any(|at| lines.get(at).is_some_and(|line| line.contains(REASON)));
            if seeds < FEWEST_SEEDS && !reason {
                let message = format!(
                    "a test over {seeds} seeds may pass only on those: sweep {FEWEST_SEEDS} or more, or say why fewer \
                     hold in `{REASON} <why>` on the loop's line or the line before or after it"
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
    fn a_rust_test_over_a_few_seeds_is_refused_in_every_spelling() {
        let cases = [
            "for seed in [2, 5, 9] {",
            "for seed in 1..=6 {",
            "for seed in 0..4_u64 {",
            "for seed in [0, 1, seed_of(Kind::Ruin, 5), seed_of(Kind::Quarry, 9)] {",
            "for &seed in &[1, 2, 3] {",
            "for seed in [1, 2, 3].into_iter() {",
            "(1..=3).for_each(|seed| {",
            "const SEEDS: [u64; 3] = [1, 2, 3];\nfor seed in SEEDS {",
            "for seed in [1, 2, seed_of(Kind::Ruin, 3), seed_of(Kind::Quarry, 4)]\n{",
            "for seed in 1..=8 {\n    // A cold fight, one turn at a time.",
        ];
        for case in cases {
            assert_eq!(lines_refused("crates/foes/tests/groups.rs", case).len(), 1, "{case}");
        }
        assert_eq!(lines_refused("crates/isle/src/tests.rs", "for seed in 1..=6 {\n"), [Some(1)]);
    }

    #[test]
    fn a_script_test_over_a_few_seeds_is_refused() {
        let cases = [
            "for (const seed of [3, 7, 11, 19]) {",
            "const SEEDS = [1, 2, 3, 4, 5, 6];\nfor (const seed of SEEDS) {",
            "[1, 2].forEach((seed) => {",
        ];
        for case in cases {
            assert_eq!(lines_refused("client/src/game/crew.test.ts", case).len(), 1, "{case}");
        }
        assert!(lines_refused("client/src/game/crew.ts", cases[0]).is_empty(), "only tests");
    }

    #[test]
    fn ten_seeds_a_marked_reason_cases_or_a_count_not_written_out_pass() {
        let cases = [
            "for seed in 0..10 {",
            "for seed in 1..=12u32 {",
            "for seed in 0..2_000 {",
            "for seed in 1..=4 { // seeds: each walks a minute of the chase",
            "for seed in 1..=4 {\n    // seeds: each walks a minute of the chase",
            "// seeds: each walks a minute of the chase\nfor seed in 1..=4 {",
            "for seed in 0..seeds {",
            "for step in 0..3 {",
            "for seeded in [false, true] {",
            "for (seed, key) in [(4242, \"caverns\"), (77, \"crypt\")] {",
            "for seed in (0..4000).filter(|&seed| Kind::of(seed) == Kind::Quarry).take(40) {",
            "for seed in [1, 2, 3, 4, 5, 6, 7, 8, seed_of(Kind::Ruin, 3), seed_of(Kind::Quarry, 4)]\n{",
        ];
        for case in cases {
            assert!(lines_refused("crates/foes/tests/chase.rs", case).is_empty(), "{case}");
        }
        let scripts = [
            "const SEEDS = Array.from({ length: 80 }, (unused, index) => index + 1);\nfor (const seed of SEEDS) {",
            "for (const [seed, time] of [[1, 2], [3, 4]]) {",
            "for (const seed of [0, 1, 7.3, 4095, 123456]) { // seeds: the phase at its edges",
        ];
        for case in scripts {
            assert!(lines_refused("client/src/sky/flicker.test.ts", case).is_empty(), "{case}");
        }
    }
}
