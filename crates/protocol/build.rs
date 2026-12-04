//! Stops the build with the command that writes the messages when flatc's Rust is missing: `generated/` is built, not
//! committed, and a fresh checkout has none until the schema is compiled.

fn main() {
    let messages = concat!(env!("CARGO_MANIFEST_DIR"), "/../../generated/messages/rust");
    println!("cargo::rerun-if-changed={messages}");
    assert!(
        std::path::Path::new(messages).join("messages_generated.rs").exists(),
        "generated/messages/rust is missing: run `npm ci && npm run -s schema` from the repository's root"
    );
}
