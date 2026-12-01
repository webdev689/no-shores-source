//! Writes the town library to `content/world/town/`, its old files first taken away: run after any change to the
//! town crate, and the library's test holds the files to it.
//!
//!     cargo run -p town --bin town_library

use std::fs;
use std::path::Path;

fn main() -> Result<(), String> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let props = fs::read_to_string(root.join("content/forged/props.json")).map_err(|error| error.to_string())?;
    let library = town::library::library(&town::library::footprints(&props)?);
    let folder = root.join("content/world/town");
    if folder.exists() {
        for entry in fs::read_dir(&folder).map_err(|error| error.to_string())? {
            let path = entry.map_err(|error| error.to_string())?.path();
            if path.extension().is_some_and(|extension| extension == "json") {
                fs::remove_file(&path).map_err(|error| error.to_string())?;
            }
        }
    }
    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let texts = town::library::texts(&library);
    for (name, text) in &texts {
        fs::write(folder.join(name), text).map_err(|error| error.to_string())?;
    }
    eprintln!("{} blocks and {} buildings written to content/world/town/", library.blocks.len(), library.plans.len());
    Ok(())
}
