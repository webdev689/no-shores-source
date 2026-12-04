---
id: 477
date: 2026-12-03
status: open
type: methodology
skill: []
target_file: ["bible/04-Procedures/Porting from DFO.md", "tools/claude-toolkit/numbers-in-flight.sh"]
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
---
# A plan handed to a worker named wire codes without checking the constants already taken

The DFO-guns port plan gave the fleet wire's new events kinds 12 and 13; `crates/protocol/src/fleet.rs` already used
them (STRUCK_AT, SAIL_LOST). Caught only when writing the Rust side; the client worker had to be messaged mid-run to
switch to 20 and 21.

**Lesson:** before a plan names any new enum code, wire kind or table slot shared by two workers, grep the constant's
home for the codes in use and write the chosen free codes into the plan.

Routed at the 2026-12-04 review: `skill:` read porting (no-shores-source), which does not perform this fix; the fix goes to `target_file:`.

Partly done by #387 (e1403bbe) (2026-12-04 review): The protocol check refuses an ask number used twice across the wire files. Left: other enum codes and table slots a plan names, grepped before the plan.
