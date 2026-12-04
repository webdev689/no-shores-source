//! A client test holds the page to the rules through what the rules write for it or what both sides read, never by
//! reading the rules' source: text tied to a line's spelling breaks when the line is reworded, not when the rule moves.

use super::{Problem, is_script};

const MESSAGE: &str = "a client test reads the rules' Rust source: compare with a fixture a Rust test writes under \
                       target/ (as target/protocol/ holds), or a content file both sides read";

/// A test script of the page's.
pub fn is_client_test(path: &str) -> bool {
    path.starts_with("client/") && is_script(path) && path.contains(".test.")
}

/// Whether a line of code names, in a string, a path into `crates/` or a Rust file: what a test reads at run time.
/// Comments are passed over, so a test may still say which Rust test holds the other side.
fn names_rust_source(line: &str) -> bool {
    let trimmed = line.trim_start();
    if trimmed.starts_with("//") || trimmed.starts_with('*') || trimmed.starts_with("/*") {
        return false;
    }
    let code = line.split(" // ").next().unwrap_or(line);
    code.char_indices().filter(|(_, mark)| matches!(mark, '\'' | '"' | '`')).any(|(at, quote)| {
        let rest = &code[at + quote.len_utf8()..];
        let mut path = rest;
        while let Some(up) = path.strip_prefix("../") {
            path = up;
        }
        let literal = rest.split(quote).next().unwrap_or(rest);
        path.starts_with("crates/") || (literal.ends_with(".rs") && !literal.contains(' '))
    })
}

const BUILT_MESSAGE: &str = "a test reads generated/ beyond generated/messages, which CI's page part never builds: build \
                             the file in the test (as combat/nodeFight.test.ts does), or read one a Rust test writes \
                             under target/";

/// A script test `npm test` runs (the page's, the server's, the site's, the desktop app's shell and the build tools'):
/// CI's page part runs them with the schema's code and nothing else generated.
fn is_test_ci_builds_for(path: &str) -> bool {
    ["client/", "server/", "site/", "desktop/", "tools/"].iter().any(|root| path.starts_with(root))
        && is_script(path)
        && path.contains(".test.")
}

/// Whether a line of code names, in its strings, a file or folder under `generated/` but `generated/messages`: in one
/// string (`'generated/nodes/a.json'`) or the next one, joined by `,` or `+` (`join(ROOT, 'generated', 'nodes')`). The
/// folder alone names nothing in it, and comments are passed over, as `names_rust_source` does.
fn reads_beyond_the_messages(line: &str) -> bool {
    let trimmed = line.trim_start();
    if trimmed.starts_with("//") || trimmed.starts_with('*') || trimmed.starts_with("/*") {
        return false;
    }
    let code = line.split(" // ").next().unwrap_or(line);
    // The code and the strings between it, alternately: the first piece is code, the second a string, and so on.
    let pieces: Vec<&str> = code.split(['\'', '"', '`']).collect();
    (1..pieces.len()).step_by(2).any(|at| {
        let literal = pieces[at];
        literal.match_indices("generated").any(|(found, word)| {
            let before = literal[..found].chars().last();
            let after = &literal[found + word.len()..];
            if !before.is_none_or(|mark| matches!(mark, '/' | '.' | '}'))
                || !(after.is_empty() || after.starts_with('/'))
            {
                return false;
            }
            let mut inside = after.trim_start_matches('/');
            let joined =
                pieces.get(at + 1).is_some_and(|between| between.trim().trim_matches([',', '+']).trim().is_empty());
            if inside.is_empty() && joined {
                inside = pieces.get(at + 2).copied().unwrap_or_default();
            }
            !inside.is_empty() && inside != "messages" && !inside.starts_with("messages/")
        })
    })
}

pub fn check(code: &[(String, String)]) -> Vec<Problem> {
    let page = code.iter().filter(|(path, _)| is_client_test(path)).flat_map(|(path, text)| {
        text.lines()
            .enumerate()
            .filter(|(_, line)| names_rust_source(line))
            .map(|(index, _)| Problem::new("client tests", path, Some(index + 1), MESSAGE))
    });
    let built = code.iter().filter(|(path, _)| is_test_ci_builds_for(path)).flat_map(|(path, text)| {
        text.lines()
            .enumerate()
            .filter(|(_, line)| reads_beyond_the_messages(line))
            .map(|(index, _)| Problem::new("client tests", path, Some(index + 1), BUILT_MESSAGE))
    });
    page.chain(built).collect()
}

#[cfg(test)]
mod tests {
    use super::check;

    fn lines_refused(path: &str, text: &str) -> Vec<Option<usize>> {
        check(&[(path.to_owned(), text.to_owned())]).into_iter().map(|problem| problem.line).collect()
    }

    #[test]
    fn a_client_test_reading_a_rust_file_is_refused() {
        let text = "const rules = readFileSync(new URL('../../../crates/room/src/sea.rs', import.meta.url), 'utf8');\n\
                    const read = (path: string) => readFile(new URL(`../../../${path}`, import.meta.url), 'utf8');\n\
                    const asks = await read('crates/room/src/asks.rs');\n\
                    const wire = await read('gear_wire.rs');\n\
                    const raid = readFileSync(new URL(`../../../crates/room/src/public/${file}`, import.meta.url));\n";
        assert_eq!(lines_refused("client/src/game/voyage.test.ts", text), [Some(1), Some(3), Some(4), Some(5)]);
    }

    #[test]
    fn a_fixture_a_comment_or_a_title_naming_a_rust_test_passes() {
        let text = "// crates/room/src/sea_tests.rs writes it\n\
                    /** The rules' paces (crates/room/src/sea.rs PACES). */\n\
                    const written = readFileSync(new URL('../../../target/protocol/room-numbers.json', import.meta.url));\n\
                    test('the land agrees (crates/land/tests/agree.rs holds the same)', () => {});\n\
                    const both = readFileSync(new URL('../../../content/fingerprints.txt', import.meta.url));\n";
        assert!(lines_refused("client/src/rules/landRules.test.ts", text).is_empty());
    }

    #[test]
    fn only_the_pages_tests_are_read() {
        let text = "const manifest = readFileSync(new URL(`../crates/${crate}/Cargo.toml`, import.meta.url));\n";
        assert!(lines_refused("server/roomsDeploy.test.ts", text).is_empty());
        assert!(lines_refused("client/src/game/voyage.ts", text).is_empty());
        assert_eq!(lines_refused("client/src/game/voyage.test.mts", text), [Some(1)]);
    }

    #[test]
    fn a_test_ci_runs_reading_more_than_the_messages_from_generated_is_refused() {
        let text = "const node = readFileSync(new URL('../../../generated/nodes/saltgrass-downs.json', import.meta.url));\n\
                    const kit = await readFile(`${root}/generated/modules/vale.json`, 'utf8');\n\
                    const baked = join(ROOT, 'generated', 'nodes', 'saltgrass-downs.json');\n\
                    const wire = \"generated/ports.json\";\n\
                    const glued = readFileSync('generated/' + 'nodes/a.json');\n";
        let every = [Some(1), Some(2), Some(3), Some(4), Some(5)];
        for path in ["client/src/network/localRoom.test.ts", "server/rooms.test.ts", "site/src/pages.test.ts"] {
            assert_eq!(lines_refused(path, text), every, "{path}");
        }
        assert_eq!(lines_refused("desktop/shell.test.ts", text), every);
        assert_eq!(lines_refused("tools/bake.test.mjs", text), every);
        assert!(lines_refused("client/src/network/localRoom.ts", text).is_empty(), "never their code");
    }

    #[test]
    fn the_messages_the_folder_alone_a_comment_and_a_built_file_under_target_pass() {
        let text = "import { PROTOCOL } from '../../../generated/messages/ts/version.ts';\n\
                    .filter((path) => !path.startsWith('generated/'));\n\
                    // generated/nodes/ is the bake's, which CI's page part never runs\n\
                    const wasm = builtFile('target/wasm/room_wasm_bg.wasm');\n\
                    const words = 'regenerated/old';\n\
                    const schema = join(ROOT, 'generated', 'messages', 'ts');\n\
                    const folder = join(ROOT, 'generated');\n";
        assert!(lines_refused("client/src/rules/combatRules.test.ts", text).is_empty());
        assert!(lines_refused("server/roomsDeploy.test.ts", text).is_empty());
        assert!(lines_refused("tools/bake.test.mjs", text).is_empty());
    }
}
