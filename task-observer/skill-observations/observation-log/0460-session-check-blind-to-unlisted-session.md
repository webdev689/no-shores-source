---
id: 460
title: "The running-sessions check before resuming a branch passed while the branch's own session, invisible to list_sessions, was still pushing to it"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["CLAUDE.md"]
siblings_checked: "family: resuming work (CLAUDE.md every-session step 2, Hand-off.md, the PR's branch). 0073's fix (list running sessions) applies; this is its limit, not a restatement. Toolkit.md says nothing on resuming."
area: "no-shores-source, resuming a session's pull request"
date: 2026-12-01
session_context: "Asked to pick up branch ccr-ef02f0b2-ciavt1 (PR #348). list_sessions (mine, every page) showed three running sessions, none on the branch; get_session for the Claude-Session id in the branch's commits answered not found. Merged main into the branch; the push was refused because that session had pushed the identical merge (same tree) minutes earlier. The owner then gave the work to this session."
parked_until:
resolved:
resolution:
reference: "PR #348; commits 22acc50b (theirs) and 262134ba (mine, dropped), trees 6c755ad6"
commands_verified: "list_sessions mine=true, three pages: run, no session on the branch; get_session session_01RFVkqGjt5PYwKH6rT2SqPv: run, not found; git push: run, rejected (fetch first); git rev-parse HEAD^{tree} vs origin: run, equal"
---

**Issue:** CLAUDE.md's every-session step 2 (from observation 0073) says to list the account's running sessions
before resuming work and to stop and ask if one names the same branch. Here the check passed: the session that built
the pull request is not visible to this session's list_sessions or get_session (another account or surface), yet it
was still working on the branch and pushed the same merge of main this session had just made. The duplicate cost a
full merge, a repo check, the crates' and the page's tests, and a refused push.

**Suggested improvement:** Add to the resume step: read the branch's own evidence too. `git fetch` it and look at its
newest commit's time and `Claude-Session:` trailer; if another session committed there within the last few hours,
ask the owner whether that session is still on it before doing anything, whatever list_sessions shows. Fetch again
just before the first push.

**Principle:** A liveness check that sees only part of the population passes silently for the part it cannot see;
pair it with evidence written into the artefact itself (who last changed it, and when), which every writer leaves
whatever its visibility.

Partly done by #381 (4e368be0) (2026-12-04 review): kit/pr-state.sh:23-29,45,54 warns ANOTHER SESSION when a branch's newest commit, here or on origin, carries another session's Claude-Session trailer under 6 h, run at a session's start (Toolkit.md:36-39); left: nothing fetches and checks again just before the first push, and CLAUDE.md step 2 is not widened
