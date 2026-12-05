---
id: 478
date: 2026-12-03
status: actioned
type: tool-misfire
skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
resolved: 2026-12-04
resolution: "#381 (4e368be0), #382 (5a456230): switch-off in place through kit/mutate.sh (Toolkit.md:122-125, template:85-87); a scratch checkout pointed at another checkout's target/ is refused by kit/hooks/rtk-guard.py:204-214"
---
# A scratch worktree built into the shared target/ left its path baked into build scripts

To switch a change off for one fingerprint run, a scratch `git worktree` under the scratchpad was built with the
main checkout's `target/`. The room and dungeon build scripts compiled with that worktree's path; once it was
removed, every `cargo test` in the main checkout failed on the missing path until `cargo clean -p room -p dungeon`
(4.2 GiB). An audit worker hit the same break and worked round it with `CARGO_PROFILE_*_BUILD_OVERRIDE_DEBUG`.

**Lesson:** switch a change off in place instead (comment the line, run the pinned test, `git checkout` the file),
which needs no second checkout; where a second checkout is unavoidable, give it its own `CARGO_TARGET_DIR`.

Routed at the 2026-12-04 review: `skill:` read switch-off pin checks (no-shores-source), which does not perform this fix; the fix goes to `target_file:`.
