---
id: 374
title: "Installing shellcheck-py for an audit was refused by the auto-mode classifier; the kit pins no shell linter"
status: open
type: tool-gap
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/install-all.sh"]
siblings_checked: "checked: the kit pins knip and ruff is present; nothing lints shell scripts"
area: "toolkit"
date: 2026-11-29
session_context: "Codebase audit: pip install shellcheck-py was denied (unpinned install). bash -n on every .sh was the fallback. A pinned shellcheck in install-all.sh would let audits lint the kit's own scripts."
parked_until:
resolved:
resolution:
reference: "tools/claude-toolkit/install-all.sh"
commands_verified: "run: bash -n on all git-tracked .sh files, all clean"
---
