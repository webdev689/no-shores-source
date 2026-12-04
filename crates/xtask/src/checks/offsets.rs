//! A fighter's numbers follow its body's, laid out by the combat crate; the page names each offset once, in
//! `client/src/rules/fighters.ts`. An offset written by hand elsewhere (`BODY_FLOATS + 21`) reads the wrong number once
//! the layout moves, with every test that writes the same hand-kept offset still green.

use super::{Problem, is_script};

/// The one file that lays out a fighter's numbers after its body's.
const LAYOUT: &str = "client/src/rules/fighters.ts";

const MESSAGE: &str = "a fighter's offset kept by hand: import its name from client/src/rules/fighters.ts (ARMS_AT, \
                       HEALTH_AT and the rest), adding one there if none names it";

/// Whether a line of code adds a written number to `BODY_FLOATS`, on either side (`BODY_FLOATS + 3`,
/// `3 + BODY_FLOATS`); a longer name holding it (`WAKE_BODY_FLOATS`) and comments are passed over.
fn hand_kept(line: &str) -> bool {
    let trimmed = line.trim_start();
    if trimmed.starts_with("//") || trimmed.starts_with('*') || trimmed.starts_with("/*") {
        return false;
    }
    let code = line.split("//").next().unwrap_or(line);
    let part_of_a_name = |mark: char| mark.is_ascii_alphanumeric() || mark == '_' || mark == '$';
    code.match_indices("BODY_FLOATS").any(|(at, name)| {
        let (before, after) = (&code[..at], &code[at + name.len()..]);
        if before.chars().last().is_some_and(part_of_a_name) || after.chars().next().is_some_and(part_of_a_name) {
            return false;
        }
        let number_after = after
            .trim_start()
            .strip_prefix('+')
            .is_some_and(|added| added.trim_start().starts_with(|mark: char| mark.is_ascii_digit()));
        let number_before = before.trim_end().strip_suffix('+').is_some_and(|added| {
            let added = added.trim_end();
            added.ends_with(|mark: char| mark.is_ascii_digit())
                && !added.trim_end_matches(|mark: char| mark.is_ascii_digit() || mark == '.').ends_with(part_of_a_name)
        });
        number_after || number_before
    })
}

pub fn check(code: &[(String, String)]) -> Vec<Problem> {
    code.iter()
        .filter(|(path, _)| is_script(path) && path != LAYOUT)
        .flat_map(|(path, text)| {
            text.lines()
                .enumerate()
                .filter(|(_, line)| hand_kept(line))
                .map(|(index, _)| Problem::new("offsets", path, Some(index + 1), MESSAGE))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::check;

    fn lines_refused(path: &str, text: &str) -> Vec<Option<usize>> {
        check(&[(path.to_owned(), text.to_owned())]).into_iter().map(|problem| problem.line).collect()
    }

    #[test]
    fn an_offset_added_to_body_floats_by_hand_is_refused() {
        let text = "[fighter[BODY_FLOATS + 3], fighter[BODY_FLOATS + 4]] = [health, 200];\n\
                    const arms = fighter[BODY_FLOATS+21];\n\
                    const blows = fighter[21 + BODY_FLOATS];\n";
        assert_eq!(lines_refused("client/src/combat/lowHealth.test.ts", text), [Some(1), Some(2), Some(3)]);
        assert_eq!(lines_refused("client/src/combat/fighting.ts", text), [Some(1), Some(2), Some(3)]);
    }

    #[test]
    fn a_named_offset_a_comment_or_the_layout_itself_passes() {
        let text = "fighter[ARMS_AT] = BOW;\n\
                    // the fight's numbers start at BODY_FLOATS + 0\n\
                    const after = fighter.subarray(BODY_FLOATS + COMBAT_FLOATS);\n";
        assert!(lines_refused("client/src/rules/combatRules.test.ts", text).is_empty());
        let others =
            "const at = WAKE_BODY_FLOATS + 2;\nconst next = 2 + BODY_FLOATS_SEEN;\nconst i = index + BODY_FLOATS;\n";
        assert!(lines_refused("client/src/water/wake.ts", others).is_empty(), "another name, or no number");
        assert!(lines_refused("client/src/rules/fighters.ts", "export const ARMS_AT = BODY_FLOATS + 1;\n").is_empty());
        assert_eq!(lines_refused("client/src/rules/fighterz.ts", "const ARMS_AT = BODY_FLOATS + 1;\n"), [Some(1)]);
    }
}
