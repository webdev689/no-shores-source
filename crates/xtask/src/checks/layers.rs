use super::{Problem, SCRIPT_EXTENSIONS, is_script};

/// A part of the client and the parts it may import. Every folder directly under `client/src` is one, declared here
/// on purpose when its first file arrives, so no folder becomes a layer unnoticed.
#[derive(Debug)]
pub struct Layer {
    pub name: &'static str,
    pub may_import: &'static [&'static str],
}

/// The client's layers, by folder name under `client/src`. Files directly in `client/src` may import any of them.
pub const LAYERS: &[Layer] = &[
    Layer { name: "rules", may_import: &[] },
    Layer { name: "sky", may_import: &[] },
    Layer { name: "art", may_import: &[] },
    Layer { name: "network", may_import: &["rules", "sky"] },
    Layer {
        name: "editor",
        may_import: &["rules", "water", "terrain", "ships", "islands", "city", "layout", "sky", "ui"],
    },
    Layer { name: "terrain", may_import: &["rules", "water", "sky"] },
    Layer {
        name: "game",
        may_import: &[
            "rules",
            "network",
            "water",
            "terrain",
            "editor",
            "overworld",
            "art",
            "models",
            "textures",
            "city",
            "layout",
            "nature",
            "forge",
            "firstperson",
            "player",
            "heldmap",
            "ships",
            "plus",
            "combat",
            "islands",
            "cinema",
            "speech",
            "sky",
            "ui",
        ],
    },
    Layer { name: "water", may_import: &["rules", "sky"] },
    Layer { name: "ships", may_import: &["rules", "water", "textures", "plus", "sky"] },
    Layer { name: "forge", may_import: &[] },
    Layer { name: "player", may_import: &["rules", "network", "forge", "editor", "firstperson"] },
    Layer {
        name: "testground",
        may_import: &["rules", "network", "forge", "editor", "firstperson", "player", "combat", "ui", "game"],
    },
    Layer { name: "combat", may_import: &["rules", "network", "plus", "player", "editor", "sky", "ui"] },
    Layer { name: "firstperson", may_import: &["forge"] },
    Layer { name: "overworld", may_import: &[] },
    Layer { name: "textures", may_import: &[] },
    Layer { name: "models", may_import: &[] },
    Layer { name: "nature", may_import: &["rules", "water", "sky"] },
    Layer { name: "city", may_import: &["models", "textures", "rules", "water", "sky"] },
    Layer { name: "layout", may_import: &["city"] },
    Layer { name: "heldmap", may_import: &["overworld", "forge", "firstperson", "plus", "ui"] },
    Layer { name: "plus", may_import: &[] },
    Layer { name: "ui", may_import: &["plus"] },
    Layer { name: "thread", may_import: &["ui"] },
    Layer { name: "islands", may_import: &["rules", "water", "textures", "models", "sky"] },
    Layer { name: "speech", may_import: &["plus", "ui"] },
    Layer { name: "cinema", may_import: &["water", "combat", "plus", "sky", "ui"] },
];

/// The files a page or a worker starts from: the game's page, the game's worker the page starts, the World Editor's
/// page and the Test Ground's. The other files beside them (the GPU, the canvas size) are groundwork that any layer
/// may import; an entry point sits above every layer and the groundwork, so nothing imports it but another entry
/// point, as the page names the game's worker.
const ENTRY_POINTS: [&str; 4] = [
    "client/src/main.ts",
    "client/src/gameWorker.ts",
    "client/src/editorPage.ts",
    "client/src/testground/testgroundMain.ts",
];

/// A script's path without its extension, the TypeScript one or the JavaScript one an import may spell it with
/// (`./main.js` is `./main.ts`).
pub fn script_stem(path: &str) -> &str {
    let ending = SCRIPT_EXTENSIONS.iter().find(|ending| path.ends_with(*ending));
    ending.map_or(path, |ending| &path[..path.len() - ending.len()])
}

/// Whether `target`, resolved from an import, is an entry point: named with or without its extension, in either
/// language's spelling, or with a query (`?worker`).
fn is_entry_point(target: &str) -> bool {
    let named = target.split(['?', '#']).next().unwrap_or(target);
    ENTRY_POINTS.iter().any(|entry| script_stem(named) == script_stem(entry))
}

/// Node's modules, by the name before any subpath (`fs/promises` is `fs`'s): the game runs in the browser, so only
/// tests and build config may reach them. Names npm's browser stand-ins share (`buffer`, `events`) are left to `node:`.
const NODE_MODULES: [&str; 23] = [
    "fs",
    "path",
    "os",
    "child_process",
    "crypto",
    "url",
    "util",
    "stream",
    "http",
    "https",
    "http2",
    "net",
    "worker_threads",
    "zlib",
    "dns",
    "tls",
    "dgram",
    "cluster",
    "readline",
    "vm",
    "v8",
    "perf_hooks",
    "async_hooks",
];

/// What a client file may not use, whatever its layer: the game draws with WebGPU only. Any lowercase `webgl` on a
/// line catches every context name, `experimental-webgl` included, in any quote.
const WEBGL_MARKERS: [&str; 3] = ["webgl", "WebGLRenderingContext", "WebGL2RenderingContext"];

/// Where a module is named: `import … from '…'`, `export … from '…'`, `import '…'`, `import('…')`, a worker's
/// `new URL('…', import.meta.url)` and Vite's `import.meta.glob('…')`, in any quote.
const IMPORT_MARKERS: [&str; 5] = ["from ", "import ", "import(", "new URL(", "import.meta.glob("];

/// Every module a script file imports, with its line. A glob's list of patterns yields each pattern, and a call
/// whose argument starts on the lines below (as Prettier wraps a long list) is read on them to its close.
pub fn imports_of(text: &str) -> Vec<(String, usize)> {
    let lines: Vec<&str> = text.lines().collect();
    let mut found = Vec::new();
    for (offset, line) in lines.iter().enumerate() {
        for marker in IMPORT_MARKERS {
            let mut rest = *line;
            while let Some(at) = rest.find(marker) {
                let after = rest[at + marker.len()..].trim_start().trim_start_matches('[').trim_start();
                if after.is_empty() && marker.ends_with('(') {
                    for (below, next) in lines.iter().enumerate().skip(offset + 1) {
                        let quoted = quoted_of(next.trim_start().trim_start_matches('[').trim_start());
                        found.extend(quoted.into_iter().map(|name| (name, below + 1)));
                        if next.contains(')') || next.contains(']') {
                            break;
                        }
                    }
                }
                found.extend(quoted_of(after).into_iter().map(|name| (name, offset + 1)));
                rest = &rest[at + marker.len()..];
            }
        }
    }
    found
}

/// The quoted names a line starts with, one after another, apart by commas.
fn quoted_of(mut after: &str) -> Vec<String> {
    let mut names = Vec::new();
    while let Some(quote) = after.chars().next().filter(|ch| matches!(ch, '\'' | '"' | '`'))
        && let Some(close) = after[1..].find(quote)
    {
        names.push(after[1..=close].to_owned());
        after = after[close + 2..].trim_start().trim_start_matches(',').trim_start();
    }
    names
}

/// The layer folder a client path sits in, if it is below `client/src/<folder>/`.
fn layer_folder(path: &str) -> Option<&str> {
    path.strip_prefix("client/src/")?.split_once('/').map(|(folder, _)| folder)
}

/// Resolves `./x.ts` or `../y/z.ts` against the importing file's folder.
pub fn resolve(from_file: &str, specifier: &str) -> String {
    let mut parts: Vec<&str> = from_file.split('/').collect();
    parts.pop();
    for piece in specifier.split('/') {
        match piece {
            "." | "" => {}
            ".." => {
                parts.pop();
            }
            other => parts.push(other),
        }
    }
    parts.join("/")
}

/// Client code imports only what its layer allows, never Node's modules, and never draws with WebGL.
pub fn check(sources: &[(String, String)]) -> Vec<Problem> {
    let mut problems = Vec::new();
    for (path, text) in sources.iter().filter(|(path, _)| path.starts_with("client/src/") && is_script(path)) {
        let is_test = path.rsplit_once('.').is_some_and(|(stem, _)| stem.ends_with(".test"));
        let own_layer = layer_folder(path);
        if let Some(folder) = own_layer
            && !LAYERS.iter().any(|layer| layer.name == folder)
        {
            let message = format!("client/src/{folder}/ is not a declared layer: add it to LAYERS and the Code Map");
            problems.push(Problem::new("layers", path, None, message));
            continue;
        }
        for (specifier, line) in imports_of(text) {
            let bare = specifier.strip_prefix("node:").unwrap_or(&specifier);
            let module = bare.split('/').next().unwrap_or(bare);
            let is_node = specifier.starts_with("node:") || NODE_MODULES.contains(&module);
            if is_node && !is_test {
                let message = format!("client code runs in the browser: \"{specifier}\" is Node's");
                problems.push(Problem::new("layers", path, Some(line), message));
            }
            if !specifier.starts_with('.') {
                continue;
            }
            let target = resolve(path, &specifier);
            if is_entry_point(&target) {
                if !ENTRY_POINTS.contains(&path.as_str()) {
                    let from = own_layer.unwrap_or(path);
                    problems.push(Problem::new(
                        "layers",
                        path,
                        Some(line),
                        format!("{from} may not import an entry point"),
                    ));
                }
                continue;
            }
            let (Some(from), Some(to)) = (own_layer, layer_folder(&target)) else { continue };
            if from != to && !LAYERS.iter().any(|layer| layer.name == from && layer.may_import.contains(&to)) {
                problems.push(Problem::new("layers", path, Some(line), format!("{from} may not import {to}")));
            }
        }
        for (offset, line_text) in text.lines().enumerate() {
            if WEBGL_MARKERS.iter().any(|marker| line_text.contains(marker)) {
                let message = "The game draws with WebGPU only: no WebGL";
                problems.push(Problem::new("layers", path, Some(offset + 1), message));
            }
        }
    }
    problems
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(path: &str, text: &str) -> Vec<Problem> {
        check(&[(path.to_owned(), text.to_owned())])
    }

    #[test]
    fn imports_are_read_in_every_form() {
        let text = "import { a } from './a.ts';\nexport { b } from \"../b.ts\";\nimport './side.ts';\nconst c = await import('./c.ts');\n";
        let found: Vec<String> = imports_of(text).into_iter().map(|(specifier, _)| specifier).collect();
        assert_eq!(found, ["./a.ts", "../b.ts", "./side.ts", "./c.ts"]);
    }

    #[test]
    fn workers_globs_and_backtick_imports_are_read() {
        let text = "const worker = new Worker(new URL('./landWorker.ts', import.meta.url));\nconst sea = await import(`../sea/waves.ts`);\nconst pages = import.meta.glob(['./a/*.ts', \"../b/*.ts\"]);\n";
        let found: Vec<String> = imports_of(text).into_iter().map(|(specifier, _)| specifier).collect();
        assert_eq!(found, ["./landWorker.ts", "../sea/waves.ts", "./a/*.ts", "../b/*.ts"]);
    }

    #[test]
    fn a_list_wrapped_onto_the_lines_below_is_read_to_its_close() {
        let text = "const pages = import.meta.glob([\n  '../game/a/*.ts',\n  \"../game/b/*.ts\",\n]);\nconst url = new URL(\n  './w.ts',\n  import.meta.url,\n);\nconst after = 'not an import';\n";
        assert_eq!(
            imports_of(text),
            [("../game/a/*.ts".to_owned(), 2), ("../game/b/*.ts".to_owned(), 3), ("./w.ts".to_owned(), 6),]
        );
    }

    #[test]
    fn a_layer_reaching_up_by_any_form_is_a_problem() {
        let cases = [
            "const worker = new Worker(new URL('../editor/landWorker.ts', import.meta.url));\n",
            "const panel = await import(`../editor/editorPanel.ts`);\n",
            "const views = import.meta.glob('../editor/*.ts');\n",
        ];
        for case in cases {
            let problems = run("client/src/rules/landRules.ts", case);
            assert_eq!(problems.len(), 1, "{case}");
            assert_eq!(problems[0].message, "rules may not import editor");
        }
    }

    #[test]
    fn the_entry_point_may_import_its_neighbours() {
        assert!(run("client/src/main.ts", "import { canvasSize } from './canvasSize.ts';\n").is_empty());
    }

    #[test]
    fn a_layer_may_import_the_groundwork_but_not_the_entry_point() {
        assert!(run("client/src/editor/editorMain.ts", "import { startGpu } from '../gpu.ts';\n").is_empty());
        let problems = run("client/src/editor/editorMain.ts", "import { fitCanvas } from '../main.ts';\n");
        assert_eq!(problems.len(), 1);
        assert_eq!(problems[0].message, "editor may not import an entry point");
    }

    #[test]
    fn nothing_imports_an_entry_point_but_the_page_starting_its_worker() {
        for (path, text) in [
            ("client/src/editor/editorMain.ts", "import { fitCanvas } from '../main.js';\n"),
            ("client/src/game/game.ts", "import '../testground/testgroundMain.ts';\n"),
            ("client/src/rules/landRules.ts", "import '../gameWorker.ts';\n"),
            ("client/src/game/game.ts", "const worker = new Worker(new URL('../gameWorker.ts', import.meta.url));\n"),
            ("client/src/game/game.ts", "import GameWorker from '../gameWorker.ts?worker';\n"),
            ("client/src/combat/fleet.ts", "await import('../editorPage');\n"),
            ("client/src/gpu.ts", "import './main.ts';\n"),
            ("client/src/canvasSize.test.ts", "import './editorPage.ts';\n"),
        ] {
            assert_eq!(run(path, text).len(), 1, "{path}: {text}");
        }
        let started = "const worker = new Worker(new URL('./gameWorker.ts', import.meta.url), { type: 'module' });\n";
        assert!(run("client/src/main.ts", started).is_empty());
    }

    #[test]
    fn the_held_map_reaches_no_editor() {
        assert_eq!(run("client/src/heldmap/heldMap.ts", "import { panel } from '../editor/panelKit.ts';\n").len(), 1);
    }

    #[test]
    fn the_editor_draws_layouts_with_the_city_but_never_reaches_the_game() {
        let path = "client/src/editor/layoutCity.ts";
        assert!(run(path, "import { CityView } from '../city/cityView.ts';\n").is_empty());
        assert!(run(path, "import { planOfLayouts } from '../layout/layoutPlan.ts';\n").is_empty());
        let problems = run(path, "import { loadCityAssets } from '../game/landDrawers.ts';\n");
        assert_eq!(problems.len(), 1);
        assert_eq!(problems[0].message, "editor may not import game");
    }

    #[test]
    fn every_script_extension_is_held_to_the_layers() {
        for path in
            ["client/src/rules/a.mts", "client/src/rules/a.tsx", "client/src/rules/a.mjs", "client/src/rules/a.cjs"]
        {
            assert_eq!(run(path, "import { panel } from '../editor/editorPanel.ts';\n").len(), 1, "{path}");
        }
        assert!(run("client/src/rules/a.test.mts", "import { test } from 'node:test';\n").is_empty());
    }

    #[test]
    fn an_undeclared_client_folder_is_a_problem() {
        let problems = run("client/src/sea/waves.ts", "export const calm = 0;\n");
        assert_eq!(problems.len(), 1);
        assert!(problems[0].message.contains("not a declared layer"));
    }

    #[test]
    fn node_modules_belong_to_tests_only() {
        assert_eq!(run("client/src/main.ts", "import fs from 'node:fs';\n").len(), 1);
        for named in ["fs/promises", "node:fs/promises", "zlib", "path/posix"] {
            let text = format!("import x from '{named}';\n");
            assert_eq!(run("client/src/game/a.mjs", &text).len(), 1, "{named}");
        }
        assert!(run("client/src/game/a.ts", "import x from 'flatbuffers/js/builder';\n").is_empty());
        assert_eq!(run("client/src/main.ts", "import path from 'path';\n").len(), 1);
        assert!(run("client/src/main.test.ts", "import { test } from 'node:test';\n").is_empty());
    }

    #[test]
    fn webgl_is_refused() {
        let problems = run("client/src/main.ts", "const context = canvas.getContext('webgl2');\n");
        assert_eq!(problems.len(), 1);
        assert!(problems[0].message.contains("WebGPU only"));
        assert!(run("client/src/main.ts", "const context = canvas.getContext('webgpu');\n").is_empty());
    }

    #[test]
    fn webgl_is_refused_in_any_quote_or_name() {
        let cases = [
            "const context = canvas.getContext(`webgl2`);\n",
            "const context = canvas.getContext('experimental-webgl');\n",
            "const kind = 'webgl';\n",
        ];
        for case in cases {
            assert_eq!(run("client/src/main.ts", case).len(), 1, "{case}");
        }
    }

    #[test]
    fn relative_paths_resolve_against_the_importer() {
        assert_eq!(resolve("client/src/ui/hud.ts", "../engine/gpu.ts"), "client/src/engine/gpu.ts");
        assert_eq!(resolve("client/src/main.ts", "./ui/hud.ts"), "client/src/ui/hud.ts");
    }
}
