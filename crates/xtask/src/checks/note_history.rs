//! A note says how things are now; an old value or an earlier plan goes in the pull request, never the bible. These are
//! the shapes history takes when it slips into a note's line, kept few and exact so the vault as it stands has none.

use super::Problem;

/// The history a lowercased line holds, by its shape, or `None`.
fn history_in(line: &str) -> Option<&'static str> {
    let number_after = |shape: &str| {
        line.match_indices(shape)
            .any(|(at, _)| line[at + shape.len()..].starts_with(|mark: char| mark.is_ascii_digit()))
    };
    if number_after("from above ") {
        Some("an old value (`from above N`)")
    } else if line.match_indices("(from ").any(|(at, _)| only_a_number(&line[at + "(from ".len()..])) {
        Some("an old value (`(from N)`)")
    } else if number_after("the brief's ") {
        Some("an earlier plan's value (`the brief's N`)")
    } else if line.split(|mark: char| !mark.is_ascii_alphabetic()).any(|word| word == "previously") {
        Some("what was before (`previously`)")
    } else {
        None
    }
}

/// Whether text opens with a number, perhaps one unit word after it, and its parenthesis closes there: `12)`, `0.5 m)`.
fn only_a_number(text: &str) -> bool {
    let Some(inside) = text.split_once(')').map(|(inside, _)| inside) else { return false };
    let mut parts = inside.split(' ');
    let number = parts.next().unwrap_or_default();
    let unit = parts.next();
    number.starts_with(|mark: char| mark.is_ascii_digit())
        && number.chars().all(|mark| mark.is_ascii_digit() || mark == '.' || mark == ',')
        && unit
            .is_none_or(|unit| !unit.is_empty() && unit.chars().all(|mark| mark.is_ascii_alphabetic() || mark == '%'))
        && parts.next().is_none()
}

pub fn check(notes: &[(String, String)]) -> Vec<Problem> {
    notes
        .iter()
        .flat_map(|(path, text)| {
            text.lines().enumerate().filter_map(move |(index, line)| {
                // Quoted words are another's, kept exactly (the owner's in a decision), or code a note names: a quote
                // block, and what stands in backticks or double quotes, straight or curly, are not the note's own.
                if line.trim_start().starts_with('>') {
                    return None;
                }
                let said: String = line
                    .split('`')
                    .step_by(2)
                    .flat_map(|part| part.split(['"', '\u{201c}', '\u{201d}']).step_by(2))
                    .collect::<Vec<_>>()
                    .join(" ");
                let found = history_in(&said.to_lowercase())?;
                let message = format!("{found} is history: say how it is now, and put the old in the pull request");
                Some(Problem::new("note history", path, Some(index + 1), message))
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::check;

    fn lines_refused(text: &str) -> Vec<Option<usize>> {
        check(&[("bible/02-Systems/Foes.md".to_owned(), text.to_owned())]).into_iter().map(|found| found.line).collect()
    }

    #[test]
    fn a_note_line_holding_history_is_refused() {
        let text = "| Alcoves | 40 in a hundred, from above 90 |\n\
                    The chapel's aisle is 0.8 m (from 0.5 m) wide.\n\
                    Its shares fell (from 12).\n\
                    The chapel keeps the brief's 0.5 m step.\n\
                    Previously the guard stood at the door.\n";
        assert_eq!(lines_refused(text), [Some(1), Some(2), Some(3), Some(4), Some(5)]);
    }

    #[test]
    fn the_same_words_saying_how_it_is_now_pass() {
        let text = "It walks home healing (from 20 m, about 6 s).\n\
                    A day (from 09:00 UTC) counts once.\n\
                    It stands in the room a body takes (from 0.25 m to 1.8 m over the planks).\n\
                    The zone is planned from above, then the brief's areas.\n\
                    Its ground (from the bake) and a ledge (from 4 to 6 m), previously-unseen nothing.\n";
        assert_eq!(lines_refused(text), [Some(5)], "a hyphen does not hide `previously`");
        assert!(lines_refused(&text.replace(", previously-unseen nothing", "")).is_empty());
        assert!(lines_refused("It refuses `from above N` and `previously`, quoted.\n").is_empty());
    }

    #[test]
    fn the_owners_words_quoted_exactly_pass_and_the_note_around_them_is_still_read() {
        let text = "> Previously a foe swung at 0.3 s; make it 0.35 (from 0.3).\n\
                    The owner chose \"previously as now, from above 90\" for the shares.\n\
                    The owner chose \u{201c}the brief's 0.5 m\u{201d} for the step.\n\
                    The owner chose \"the same\"; previously it was other.\n";
        assert_eq!(lines_refused(text), [Some(4)], "only what the note itself says");
    }
}
