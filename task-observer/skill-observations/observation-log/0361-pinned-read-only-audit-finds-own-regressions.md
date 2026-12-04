---
id: 361
title: "Six read-only auditors pinned to one commit found real bugs the branch's own tests missed, two of them fixes of the session's own"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no open observation covers pinned area audits of a branch; 0355 is the entrance picture probe"
area: "review / audits"
date: 2026-11-28
session_context: "Dungeon overhaul (PR #266), owner asked for a comprehensive audit and design pass. Six read-only agents (generator, navmesh, server, art, interface, bible), each given one shared brief (audit-common.md): pinned to bbeb4e2a via git show, range 6e1b5320...bbeb4e2a, no builds, a list of known and already-fixed items, a 700-word cap. Every finding was reproduced with a failing test before its fix, then the fix reverted to see the test fail."
parked_until:
reference: "commits aa0cef2f..fd557c41 on ccr-d58ab3d1-cxb4di"
commands_verified: "each fix: the new test fails with the fix stashed and passes with it (git stash push <file>; node --test / cargo test)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: a test lays the piece under test alone, and a fixture calls the production opener or follows its calls; the pinned read-only auditor is Toolkit.md:125-128."
---

**Issue:** The branch's tests were green, yet the audit found real faults: a Roster join that never reached its code (the test called the inner function directly), a nav mesh bound the session itself added that left sliced corners off sloped ground, a doorway test that sampled the wrong triangles because the mesh builder sorts parts by picture, and a tier draw clamped after the draw. Each auditor's report also had a few claims that turned out wrong or narrower on a run, so none was acted on without a failing test first.

**Suggested improvement:** In the toolkit's review guidance: for a large branch, run area auditors read-only and pinned to one commit, with a shared brief that lists what is known and already fixed; then turn each finding into a failing test before fixing, and revert-check it. A test of a mesh should lay the piece under test alone rather than slice a joined mesh by index.

**Principle:** A test that calls the inner function proves the function, not that the game reaches it; an audit that traces the caller finds what such tests cannot.
