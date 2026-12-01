---
id: 435
title: "Two workers' world pictures queued on one software-GPU lock for over an hour while review waited behind them"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "tools/claude-toolkit/workers/run-worker.sh"]
siblings_checked: "checked: Toolkit.md's Encounter pictures row budgets about an hour for a picture set; nothing says two workers share /tmp/webgpu-shot.lock nor that the controller should review the committed code while pictures render"
area: "workers"
date: 2026-12-01
session_context: "PR #321: widows-walk and saltfang fix rounds finished their code, then each staged world pictures through webgpu-shot.cjs (software WebGPU, ~6 min a run, one at a time by /tmp/webgpu-shot.lock). The owner waited over an hour; read-only reviewers were only started then, and found important defects both workers then had to fix after their pictures."
parked_until:
resolved:
resolution:
proposed_rule: "The controller starts the read-only reviewer on a worker's committed code as soon as its code commits land, not after its report, and sends findings by inbox so they are fixed before pictures; a worker takes world pictures last, once, after review fixes."
reference: "PR #321, workers widows-walk and saltfang"
commands_verified: "ps showed one webgpu-shot.cjs running and saltfang's loop sleeping on /tmp/webgpu-shot.lock; both reviews returned important findings while pictures rendered"
---
