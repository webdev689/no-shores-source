//! The structure checks. Each is a function over the repository's files, tested on made-up input beside it; all but
//! the python check, which runs `python3`, are pure.

mod assets;
mod client_tests;
mod comments;
mod crates;
mod dialogue;
mod html;
mod layers;
mod layout;
mod note_history;
mod offsets;
mod pins;
mod plain_text;
mod python;
mod schema;
mod script_comments;
mod seeds;
mod size;
pub mod vault;
mod versions;

use crate::files::Repo;
use std::fmt;

/// One finding: which check, where, and what to do about it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Problem {
    pub check: &'static str,
    pub file: String,
    pub line: Option<usize>,
    pub message: String,
}

impl Problem {
    pub fn new(check: &'static str, file: &str, line: Option<usize>, message: impl Into<String>) -> Self {
        Self { check, file: file.to_owned(), line, message: message.into() }
    }
}

impl fmt::Display for Problem {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self.line {
            Some(line) => write!(formatter, "{}:{line}  [{}] {}", self.file, self.check, self.message),
            None => write!(formatter, "{}  [{}] {}", self.file, self.check, self.message),
        }
    }
}

/// Kept exactly as their authors ship them: the co-dev's toolkit, and DFO's sprite forge with
/// its models. Our code and asset rules are for the code we write.
const KEPT_AS_SHIPPED: [&str; 2] = ["tools/claude-toolkit/", "tools/forge/"];

fn kept_as_shipped(path: &str) -> bool {
    KEPT_AS_SHIPPED.iter().any(|root| path.starts_with(root))
}

/// Every extension a TypeScript or JavaScript file may carry; the checks that read scripts all use this one list.
const SCRIPT_EXTENSIONS: [&str; 7] = [".ts", ".mts", ".cts", ".tsx", ".js", ".mjs", ".cjs"];

fn is_script(path: &str) -> bool {
    SCRIPT_EXTENSIONS.iter().any(|extension| path.ends_with(extension))
}

/// Source files the size and comment checks read.
fn is_code(path: &str) -> bool {
    !kept_as_shipped(path) && (path.ends_with(".rs") || path.ends_with(".py") || is_script(path))
}

/// The files a check would read but cannot, since they are not UTF-8: each is a problem, never skipped.
fn unreadable(paths: &[String]) -> impl Iterator<Item = Problem> {
    paths.iter().map(|path| Problem::new("text", path, None, "not UTF-8, so no check can read it: save it as UTF-8"))
}

pub fn run_all(repo: &Repo) -> Vec<Problem> {
    let mut problems = layout::check(&repo.files, |path| repo.read(path));
    let (code, skipped) = repo.sources(is_code);
    problems.extend(unreadable(&skipped));
    problems.extend(size::check(&code));
    problems.extend(comments::check(&code));
    problems.extend(layers::check(&code));
    problems.extend(html::check_scripts(&code));
    let (pages, skipped) = repo.sources(html::is_page);
    problems.extend(unreadable(&skipped));
    problems.extend(html::check_pages(&pages, &repo.files));
    let sized: Vec<(String, u64)> =
        repo.files.iter().filter(|path| !kept_as_shipped(path)).map(|path| (path.clone(), repo.size(path))).collect();
    problems.extend(assets::check(&sized));
    problems.extend(versions::check(&repo.files));
    let (manifests, skipped) =
        repo.sources(|path| path == "Cargo.toml" || (path.starts_with("crates/") && path.ends_with("/Cargo.toml")));
    problems.extend(unreadable(&skipped));
    problems.extend(crates::check(&manifests));
    problems.extend(crates::check_unsafe(&code));
    let (notes, skipped) = repo.sources(|path| path.starts_with(vault::VAULT_ROOT) && path.ends_with(".md"));
    problems.extend(unreadable(&skipped));
    problems.extend(vault::check(&notes, &repo.files, |path| repo.read(path)));
    problems.extend(note_history::check(&notes));
    let (story, skipped) = repo.sources(|path| {
        path.starts_with(dialogue::STORY_ROOT) || path == dialogue::QUESTS || path == dialogue::MISSIONS
    });
    problems.extend(unreadable(&skipped));
    problems.extend(dialogue::check(&story));
    let (content, skipped) = repo.sources(plain_text::is_read);
    problems.extend(unreadable(&skipped));
    problems.extend(plain_text::check(&content));
    problems.extend(client_tests::check(&code));
    problems.extend(offsets::check(&code));
    problems.extend(seeds::check(&code));
    problems.extend(pins::check(&code));
    let (schemas, skipped) = repo.sources(|path| path.ends_with(".fbs"));
    problems.extend(unreadable(&skipped));
    // A clone without main, or a schema main lacks, has nothing to hold a table to; schemas that read as main's tip
    // have moved nothing, so a clone too shallow for the merge base is asked for one only once they differ.
    let at_main: Vec<_> = schemas.iter().filter_map(|(path, now)| Some(repo.at(schema::MAIN, path)? != *now)).collect();
    let main_differs = (!at_main.is_empty()).then(|| at_main.contains(&true));
    let merge_base = if main_differs == Some(true) { repo.merge_base(schema::MAIN) } else { None };
    match schema::held_to(merge_base, main_differs) {
        Ok(Some(base)) => {
            for (path, now) in &schemas {
                if let Some(main) = repo.at(&base, path) {
                    problems.extend(schema::check(path, now, &main));
                }
            }
        }
        Ok(None) => {}
        Err(why) => problems.push(Problem::new("schema", schema::MAIN, None, why)),
    }
    let (tools, skipped) = repo.sources(python::is_tool);
    problems.extend(unreadable(&skipped));
    problems.extend(python::check(&tools));
    problems
}

#[cfg(test)]
mod tests {
    use super::{is_code, is_script, kept_as_shipped};

    #[test]
    fn our_source_files_are_code() {
        assert!(is_code("client/src/main.ts"));
        assert!(is_code("crates/xtask/src/main.rs"));
        assert!(is_code("forge/body.py"));
    }

    #[test]
    fn every_script_extension_is_code() {
        for path in ["a.ts", "a.mts", "a.cts", "a.tsx", "a.js", "a.mjs", "a.cjs"] {
            assert!(is_script(path) && is_code(&format!("client/src/{path}")), "{path}");
        }
        assert!(!is_script("client/index.html"));
    }

    #[test]
    fn the_kept_toolkit_and_non_code_files_are_not() {
        assert!(!is_code("tools/claude-toolkit/check_tools.py"));
        assert!(!is_code("tools/forge/tools/sprite-forge/layers.py"));
        assert!(!is_code("bible/Home.md"));
        assert!(kept_as_shipped("tools/forge/tools/sprite-forge/models/crossbows.blend"));
        assert!(!kept_as_shipped("tools/forged.py"));
    }
}
