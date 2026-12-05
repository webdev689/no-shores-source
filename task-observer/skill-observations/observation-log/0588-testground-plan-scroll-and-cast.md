---
id: 588
title: "A Test Ground picture plan flakes: the Arts panel needs a guarded scroll to show, Fill needs the panel settled, R casts the Anima only on a retry, and first-person pictures can still be composing 3 s after the switch"
status: open
type: kit-friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md"]
siblings_checked: "checked — instance-specific to the Test Ground's panels; no open entry names them"
area: "no-shores-source, Test Ground pictures"
date: 2026-12-05
session_context: "Shadow Lashes redraw (PR #392): picturing the lashes in the Test Ground with webgpu-shot.cjs."
parked_until:
resolved:
resolution:
---

## Issue

Browser QA says the Test Ground's panels are driven by `press` (`tg:arts:worn`, `tg:arts:fill`) and `r` casts the
Anima. In practice, five of seven runs of one plan failed or pictured nothing:

- `press tg:arts:worn` waits 180 s and fails: the Arts panel sits below the left column's fold. A fixed wheel
  overshoots or falls short from run to run; a wheel with the pointer over a picker is swallowed by it.
- `press tg:arts:fill` right after a scroll can land elsewhere (the panel still moving): the Anima is not filled.
- `r` straight after the view's click often casts nothing (`__qaOwn().own.statuses.lashes` stays 0).
- `__qaWhere` and `__qaEye` do not exist there; `__qaDrops([], { yaw, pitch, view })` stands the camera instead.

## What worked

Up to 50 steps of `{ "wheel": [12, 150, 120, 1], "if": "!(self.__ui?.() ?? []).some((n) => n.id === '<id>')" }`
(pointer at the column's margin), a 1.5 s wait before Fill, and `{ "key": "r", "if":
"!((window.__qaOwn?.().own?.statuses?.lashes ?? 0) > 0)" }` retried every 0.8 s.

## Proposed

Add these three to Browser QA's Test Ground line, or give the driver a `pressScrolled` step that scrolls a panel until
its node shows.

Another instance (same session, the lash disconnection check): a first-person plan that waited 3 s after switching to first person drew no fists in two runs out of three (pictures still composing in the headless browser), so the lashes fell back to stand-in hands below the view and looked broken; a 5 s wait drew them. A 10 s wait outlasted the Anima (about 10 s from the cast). A plan should wait on the fists being drawn, not a fixed time.
