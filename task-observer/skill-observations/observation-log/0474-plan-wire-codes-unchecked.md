---
id: 474
date: 2026-12-03
status: open
type: methodology
skill: porting (no-shores-source)
---
# A plan handed to a worker named wire codes without checking the constants already taken

The DFO-guns port plan gave the fleet wire's new events kinds 12 and 13; `crates/protocol/src/fleet.rs` already used
them (STRUCK_AT, SAIL_LOST). Caught only when writing the Rust side; the client worker had to be messaged mid-run to
switch to 20 and 21.

**Lesson:** before a plan names any new enum code, wire kind or table slot shared by two workers, grep the constant's
home for the codes in use and write the chosen free codes into the plan.
