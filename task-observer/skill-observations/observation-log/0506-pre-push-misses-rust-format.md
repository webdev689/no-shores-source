---
id: 506
title: "Pushed a Rust change unformatted: cargo xtask repo and the pre-push hook do not run cargo fmt --check, CI does"
status: superseded
target_file: tools/claude-toolkit (the pre-push hook) and CLAUDE.md "Before a push"
siblings_checked: checked — instance-specific, no propagation
session_context: No Shores session 2026-12-03 (vast dungeons, commit 08e045fc failed CI's "format (Rust)")
resolved: 2026-12-04
resolution: "duplicate of 0394; carried by decision 1 (12-04 review)"
---

**Issue.** A renamed test made its signature longer than 120 characters; rustfmt breaks it over two lines, so CI's
"check (rest)" failed on "format (Rust)". Before the push I ran what CLAUDE.md asks (`cargo xtask repo` and the
changed crate's tests) and the pre-push hook ran `cargo check`; none of them runs `cargo fmt --check`.

**Proposed.** A structural barrier: add `cargo fmt --all -- --check` (about a second) to the kit's pre-push quick
checks, so an unformatted Rust push is refused locally rather than found by CI. Needs the owner's agreement as a new
check.

**Folded into 0394**, the same finding logged earlier.
