//! Writes the town library and the plan library to `content/world/town/`, its old files first taken away: run after
//! any change to the town crate, and the library's tests hold the files to it.
//!
//!     cargo run -p town --bin town_library

use std::fs;
use std::path::Path;

fn main() -> Result<(), String> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let props = fs::read_to_string(root.join("content/forged/props.json")).map_err(|error| error.to_string())?;
    let library = town::library::library(&town::library::footprints(&props)?);
    let folder = root.join("content/world/town");
    for kept in [folder.clone(), folder.join("plans")] {
        if kept.exists() {
            for entry in fs::read_dir(&kept).map_err(|error| error.to_string())? {
                let path = entry.map_err(|error| error.to_string())?.path();
                if path.extension().is_some_and(|extension| extension == "json") {
                    fs::remove_file(&path).map_err(|error| error.to_string())?;
                }
            }
        }
        fs::create_dir_all(&kept).map_err(|error| error.to_string())?;
    }
    let plans = town::plans_library();
    let mut texts = town::library::texts(&library);
    texts.extend(town::plan_library::plan_texts(plans));
    for (name, text) in &texts {
        fs::write(folder.join(name), text).map_err(|error| error.to_string())?;
    }
    eprintln!(
        "{} blocks, {} buildings and {} library plans written to content/world/town/",
        library.blocks.len(),
        library.plans.len(),
        plans.plans.len()
    );
    Ok(())
}
