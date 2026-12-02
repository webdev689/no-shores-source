//! Writes the plan library to `content/world/town/`, its old files first taken away: run after any change to the
//! plans, and the library's test holds the files to it.
//!
//!     cargo run -p town --bin town_library

use std::fs;
use std::path::Path;

fn main() -> Result<(), String> {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../content/world/town");
    if folder.exists() {
        for entry in fs::read_dir(&folder).map_err(|error| error.to_string())? {
            let path = entry.map_err(|error| error.to_string())?.path();
            if path.extension().is_some_and(|extension| extension == "json") {
                fs::remove_file(&path).map_err(|error| error.to_string())?;
            }
        }
    }
    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let plans = town::plans_library();
    for (name, text) in town::plan_library::plan_texts(plans) {
        fs::write(folder.join(name), text).map_err(|error| error.to_string())?;
    }
    eprintln!("{} plans written to content/world/town/", plans.plans.len());
    Ok(())
}
