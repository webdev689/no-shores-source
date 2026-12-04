#!/usr/bin/env python3
"""PreToolUse hook for Bash, in place of rtk's own `rtk hook claude`: runs rtk's rewrite, then fixes three things.
1. A bare assignment whose value ends in a task-runner name (S=/x/task-observer, S="/x/just") became `rtk S=...`,
   which runs "S=..." as a program: the variable is lost and every later $S path is empty.
   `rtk ` before NAME= is removed.
2. Inside ( ) subshells rtk ignores exclude_commands, so `(cd x; git diff)` became `rtk git diff` (condensed).
   `rtk ` before any excluded command is removed, so reads, greps, diffs and tests stay exact everywhere.
3. `graphify update .` rewrites the tracked graphify-out/, so a later pull/rebase/merge stopped on "unstaged
   changes". Each `git pull|rebase|merge` (not --continue/--abort) first restores graphify-out/;
   run `graphify update .` after it.
It also refuses, each refusal saying what to do instead, commands that did harm a rule alone did not stop:
`pkill -f` (its pattern matches the shell that typed it), polling CI with `gh` in a cloud session (a loop, a sleep
or a watch around a read of check runs, runs or jobs, a run id in a variable too; one read passes), `git stash`
while a merge is in progress (the stash drops MERGE_HEAD and the resolved merge becomes plain changes), `--no-verify`
and `git commit -n`, a `git commit` after a check joined by `;` or a new line without `set -e`, a test run piped into
head, tail or sort|uniq, `git reset --hard` over modified tracked files, `git checkout`/`git restore` of a path that
holds changes, `npm ci`/`npm install` where node_modules is a symbolic link, a cargo build whose CARGO_TARGET_DIR lies
in another checkout, and the whole room suite (or the workspace's) in the foreground.
Each refusal says nothing in the command ran, so an edit sent beside it is sent again.
Only command positions outside heredoc bodies are touched (shortcut: `echo "a; git pull"` still
matches; parse with bashlex if that ever bites). Everything else rtk rewrites (git status, git log, ls ...) passes through."""
import json, os, re, subprocess, sys
try:
    import tomllib
    EXCL = tomllib.load(open(os.path.expanduser('~/.config/rtk/config.toml'), 'rb'))['hooks']['exclude_commands']
except Exception:  # noqa: BLE001 - no config: keep the other fixes
    EXCL = []
raw = sys.stdin.read()
try:
    orig = json.loads(raw)['tool_input']['command']
except (ValueError, KeyError, TypeError):
    sys.exit(0)
# Command position only, so text in strings and messages is left alone; a line's indent and a loop's or a branch's own
# words put a command there too.
AT = r'(^\s*|[;&|({\n]\s*|\b(?:do|then|else|while|until|if)\s+)'


def code_lines(cmd):
    """Yield (line, is_code): heredoc bodies are data (file contents, commit messages), never commands."""
    end = None
    for line in cmd.split('\n'):
        if end is not None:
            yield line, False
            if line.strip() == end:
                end = None
            continue
        yield line, True
        m = re.search(r'<<-?\s*([\'"]?)(\w+)\1', line)
        end = m.group(2) if m else None


def refusal(code, cwd):
    if re.search(AT + r'pkill\b[^;&|\n]*?(\s-\w*f|\s--full\b|\$\(\s*pgrep\b)', code):
        return ('`pkill -f` (or `pkill -P $(pgrep -f ...)`) matches the shell that typed it too. Stop a process by its '
                'pid: TaskStop for a background task, `bash $KIT_DIR/workers/stop-worker.sh <name>` for a worker, '
                'or `kill <pid>` after reading the pid with `pgrep -f <pattern>`.')
    # one read of a pull request's checks or a run's state passes (the owner's yes); a read in a loop, a sleep or a
    # watch is polling, judged over the whole command since a loop spans lines
    read = AT + CI_READ + r'[^;&|\n]*'     # the read with its own words, where a -w or --watch of its own sits
    hit = re.search(read, code)
    if os.environ.get('CLAUDE_CODE_REMOTE') == 'true' and (re.search(AT + r'gh\s+run\s+watch\b', code) or hit and (
            re.search(r'\s(--watch|-w)\b', hit.group(0)) or re.search(AT + r'(sleep|watch)\b', BARE) or any(
                re.search(read, loop.group(0))
                for loop in re.finditer(AT + r'(while|until|for)\b.*?\bdone\b', BARE, re.S)))):
        return ('Do not poll CI with gh in a cloud session: one read of a pull request\'s checks or a run\'s state is '
                'fine, a loop, a sleep or a watch around it is not. To wait, subscribe to the pull request\'s activity '
                'and end the turn (a check run wakes you).')
    # shortcut: `cd <dir> && git stash` is judged in the session's folder, not <dir>; follow the cd if that bites.
    for m in re.finditer(AT + r'git\s+(?:-C\s+(\S+)\s+)?stash\b(?!\s+(list|show)\b)', code):
        d = os.path.join(folder(code[:m.start()], cwd), os.path.expanduser(m.group(2) or ''))
        r = subprocess.run(['git', '-C', d, 'rev-parse', '--git-path', 'MERGE_HEAD'], capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(os.path.join(d, r.stdout.strip())):
            return ('A merge is in progress (MERGE_HEAD exists): `git stash` would drop it and turn the resolved merge '
                    'into plain changes. Commit the merge first, or copy a file aside and back, or work in another '
                    'worktree.')
    if re.search(AT + r'git\b[^;&|\n]*\s--no-verify\b|git\s+-c\s+core\.hooksPath=', code) or re.search(
            AT + r'git\s+(?:-C\s+\S+\s+)?commit\b[^;&|\n]*\s-[a-zA-Z]*n[a-zA-Z]*(\s|$)', code):
        return ('`--no-verify` (or `git commit -n`, or another core.hooksPath) skips the hooks, which are the checks. '
                'Fix what the hook named and '
                'run the same command without it; a refused commit leaves its files staged (`git reset -q` first).')
    for seg in re.split(r'&&|\|\||;', code):
        pipes = [p.lstrip('&') for p in seg.split('|')]      # `|&` pipes stderr too
        listing = re.search(r'\s--list\b|nextest\s+list\b', pipes[0])
        kept = any(re.match(r'\s*tee\b', p) for p in pipes[1:])      # the whole output is in the file tee writes
        cut = any(re.match(r'\s*(head|tail)\b', p) for p in pipes[1:]) or re.search(r'\|\s*sort\b[^|]*\|\s*uniq\b', seg)
        if re.search(TEST_RUN, pipes[0]) and cut and not listing and not kept:
            return ('A test run piped into head, tail or sort|uniq hides failures (and its exit code). Write it to a '
                    'file (`> /tmp/t.log 2>&1`), then grep it: '
                    '`grep -n -E "^not ok|FAILED|panicked|Error" /tmp/t.log`.')
    git_overwrite = r'git\s+(?:-C\s+(\S+)\s+)?(reset\s[^;&|\n]*--hard|checkout\b|restore\b)([^;&|\n]*)'
    for m in re.finditer(AT + git_overwrite, code):
        d = os.path.join(folder(code[:m.start()], cwd), os.path.expanduser(m.group(2) or ''))
        if m.group(3).startswith('reset'):
            if git_out(d, 'diff', '--name-only', '--diff-filter=d', 'HEAD', '--', '.', NOT_GRAPH):
                return ('`git reset --hard` with tracked files modified throws that work away. Commit it first (a work '
                        'commit you drop later), or copy the files to the scratchpad and back; to push part of a '
                        'branch, use a worktree of its own.')
            continue
        lost = overwritten(d, m.group(3).split()[0], m.group(4).split())
        if lost:
            return (f'`git {m.group(3).split()[0]}` would overwrite {", ".join(lost)}, which differ from HEAD: that '
                    'work is lost. Copy it to the scratchpad first (`cp <path> <scratchpad>/`) and back after, or '
                    'commit it.')
    npm = re.search(AT + r'npm\s+(ci|install|i)\b(?![^;&|\n]*\s(-g|--global)\b)', code)
    if npm and os.path.islink(os.path.join(folder(code[:npm.start()], cwd), 'node_modules')):
        return ('node_modules here is a symbolic link to another checkout\'s: `npm ci` or `npm install` would empty or '
                'rewrite it for every worktree that links it. Install in the main checkout while no worker runs, or '
                'remove the link (`rm node_modules`, the link only) and install a folder of this worktree\'s own.')
    return None


CI_READ = (r'gh\s+(pr\s+checks|api\s+\S*(check-runs|actions/(runs|jobs)(/(\d+|\$\{?\w+\}?))?(/jobs)?)'
           r'(?![\w/]))')
NOT_GRAPH = ':!graphify-out'                # graphify update . rewrites it every session: never work to keep
TEST_RUN = (r'(^|\s)(cargo\s+(\+\S+\s+)?(test|nextest)\b(?!-)|cargo\s+xtask\s+check\b|node\s+(\S+\s+)*?--test\b|'
            r'npm\s+(run\s+(-s\s+)?)?test\b)')


def unquoted(code):
    """The command with each quoted string of several words emptied (over several lines too), so a message's words are
    never read as options or commands; a quoted single word (a path, a URL) keeps its text. Comments go too."""
    def plain(m):
        inner = m.group(0)[1:-1]
        if re.fullmatch(r'[^\s;&|<>()`-][^\s;&|<>()`]*', inner):
            return inner
        # A command run inside double quotes (`"$(gh api ...)"`) still runs: keep it, empty only the words around it.
        runs = re.findall(r'\$\((?:[^()]|\([^()]*\))*\)|`[^`]*`', inner) if m.group(0)[0] == '"' else []
        return ' '.join(runs) or '""'
    code = re.sub(r'"(?:[^"\\]|\\.)*"|\'[^\']*\'', plain, code)
    return re.sub(r'(^|\s)#[^\n]*', r'\1', code)


def folder(before, cwd):
    """The folder a command runs in: the session's, moved by each `cd <dir>` typed before it (earlier lines too).
    shortcut: a `cd` inside a subshell or a branch not taken counts as well; track scopes if that bites."""
    for m in re.finditer(AT + r'cd\s+([^\s;&|)]+)', PRIOR + before):
        to = os.path.join(cwd, os.path.expanduser(m.group(2)))
        cwd = to if os.path.isdir(to) else cwd        # a cd that fails leaves the folder as it was
    return cwd


def git_out(d, *a):
    r = subprocess.run(['git', '-C', d, *a], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else ''


def overwritten(d, verb, args):
    """The paths `git checkout|restore <args>` would overwrite that hold changes: for a checkout from a revision,
    changes against HEAD; else (from the index) changes in the work tree. A branch switch names no path."""
    opts_with_value = {'-b', '-B', '--orphan', '-s', '--source', '--conflict', '--pathspec-from-file'}
    words, skip = [], False
    for w in args:
        if skip:
            skip = False
        elif w in opts_with_value:
            skip = True
            if w in ('-s', '--source'):
                words.append(('--source', ''))
        elif w.startswith('-') and w != '--':
            if w.startswith('--source='):
                words.append(('--source', ''))
            elif w in ('--ours', '--theirs'):
                return []                  # one side of a conflict, mid-merge: nothing in the work tree to keep
            elif verb == 'restore' and w in ('--staged', '-S'):
                return []                  # unstages only, unless --worktree too (shortcut: --staged --worktree passes)
        else:
            words.append(('word', w))
    plain = [w for k, w in words if k == 'word']
    from_rev = any(k == '--source' for k, _ in words)
    if '--' in plain:
        at = plain.index('--')
        from_rev, paths = from_rev or at > 0, plain[at + 1:]
    elif verb == 'checkout':
        paths = [w for w in plain[1:] if os.path.exists(os.path.join(d, w))]
        if plain and os.path.exists(os.path.join(d, plain[0])) and not git_out(d, 'rev-parse', '-q', '--verify',
                                                                                   plain[0] + '^{commit}'):
            paths = plain                  # `git checkout <path>`: from the index
        else:
            from_rev = from_rev or bool(paths)
    else:
        paths = plain
    if not paths:
        return []
    against = ['HEAD'] if from_rev else []
    return git_out(d, 'diff', '--name-only', '--diff-filter=d', *against, '--', *paths, NOT_GRAPH).split()


CHECK = (AT + r'(!\s*)?(cargo\s+(xtask|test|nextest|clippy|check|fmt\s[^;&|\n]*--check)|node\s+--test|npx\s+(eslint|'
         r'tsc|prettier\s[^;&|\n]*--check)|npm\s+(run\s+(-s\s+)?)?(test|types|lint|format:check)|tsc|eslint|pytest)\b')
# Value-taking options of `cargo test`, so their values are not read as a test filter.
CARGO_VALUED = {'-p', '--package', '-F', '--features', '-j', '--jobs', '--target', '--profile', '--manifest-path',
                '--target-dir', '--color', '--message-format', '--bin', '--example', '--bench', '--exclude', '-Z',
                '--test-threads'}


def whole_refusal(whole, cwd, tool):
    """Refusals judged over the whole command: what an earlier line set or joined reaches a later one."""
    bare = re.sub(r'(&&|\|\||\||\\)[ \t]*\n', r'\1 ', unquoted(whole))   # a line ending in && or \\ goes on
    if not re.search(r'(^|[;\n&|(]\s*)set\s+(-\w*e|-o\s+errexit)', bare):
        checked = False
        for st in re.split(r'[;\n]', bare):
            commit = re.search(r'(^|&&|\|\||\bdo\b)\s*git\s+(-C\s+\S+\s+)?commit\b', st)
            gated = re.match(r'\s*then\b', st) or (commit and re.search(CHECK, st[:commit.start()]) and '&&' in st)
            if checked and commit and not gated:
                return ('A `git commit` after a check joined by `;` or a new line runs even when the check fails. Join '
                        'them with `&&` (`cargo xtask repo && git commit ...`), or start the command with `set -e`.')
            checked = (checked or bool(re.search(CHECK, st))) and not re.search(r'(\|\||\bthen)\s*(exit|return)\b', st)
    if re.search(r'(^|[\s;&|(])cargo\s+(\S+\s+)*?(build|test|check|clippy|run|xtask|nextest|bench|doc)\b', bare):
        own = git_out(cwd, 'rev-parse', '--show-toplevel')
        for m in re.finditer(r'(?:^|[\s;&|(])(?:export\s+)?CARGO_TARGET_DIR=(\S+)|--target-dir[= ](\S+)', whole):
            path = os.path.join(cwd, os.path.expandvars(os.path.expanduser((m.group(1) or m.group(2)).strip('\'"'))))
            while not os.path.isdir(path) and os.path.dirname(path) != path:
                path = os.path.dirname(path)
            top = git_out(path, 'rev-parse', '--show-toplevel')
            if top and top != own:
                return (f'The build folder {m.group(1) or m.group(2)} lies inside another checkout ({top}): two '
                        'checkouts building into one target/ overwrite each other\'s binaries. Leave CARGO_TARGET_DIR '
                        'unset; each worktree builds into its own target/.')
    if not tool.get('run_in_background'):
        for m in re.finditer(r'cargo\s+(?:test|nextest\s+run)\b([^;&|\n]*)', bare):
            packages, whole, filtered, skip = [], False, False, None
            for w in m.group(1).split():
                if re.search(r'[<>]', w):
                    break                  # a redirection: the test's own words have ended
                if skip:
                    packages += [w] if skip in ('-p', '--package') else []
                    skip = None
                elif w in CARGO_VALUED or w == '--test':
                    skip, filtered = w, filtered or w == '--test'
                elif w.startswith(('--package=', '-p=')):
                    packages.append(w.split('=', 1)[1])
                elif w in ('--workspace', '--all'):
                    whole = True
                elif w in ('--no-run', '--list') or not w.startswith('-'):
                    filtered = True        # a test filter, or nothing run at all
            if (whole or not packages or 'room' in packages) and not filtered:
                return ('The room suite (`cargo test -p room`, or the whole workspace\'s, with no test filter) runs 8 '
                        'to 15 minutes, past a foreground call\'s limit. Start it with run_in_background and its output '
                        'in a log, or run it per test name or `--test <file>`.')
    return None


_cwd = (json.loads(raw).get('cwd') or os.getcwd())
WHOLE = '\n'.join(line for line, code in code_lines(orig) if code)
BARE = unquoted(WHOLE)
_why = whole_refusal(WHOLE, _cwd, json.loads(raw).get('tool_input') or {})
PRIOR = ''
for _line in BARE.split('\n'):
    _why = _why or refusal(_line, _cwd)
    PRIOR += _line + '\n'
    if _why:
        print(json.dumps({'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'deny',
                                                 'permissionDecisionReason': 'kit Bash guard: Nothing in this command '
                                                 'ran, edits in it included. ' + _why}}))
        sys.exit(0)
try:
    out = subprocess.run(['rtk', 'hook', 'claude'], input=raw, capture_output=True, text=True, timeout=20).stdout.strip()
    o = json.loads(out) if out else None
    cmd = o['hookSpecificOutput']['updatedInput']['command'] if o else orig
except (OSError, subprocess.TimeoutExpired, ValueError, KeyError, TypeError):
    o, cmd = None, orig                # rtk missing, hung or odd output: no compaction, the other fixes still apply
alts = '|'.join(re.escape(e) for e in sorted(EXCL, key=len, reverse=True))
STRIP = re.compile(AT + r'rtk (?=[A-Za-z_][A-Za-z0-9_]*=' + (r'|(?:' + alts + r')(?:[\s;|&)]|$))' if alts else ')'))
PULL = re.compile(AT + r'(rtk )?git ((?:-C \S+ )?)(pull|rebase|merge)\b(?! --(?:continue|abort|skip|quit))')


def fix(code):
    code = STRIP.sub(r'\1', code)
    return PULL.sub(r'\1{ git \3checkout -q -- graphify-out 2>/dev/null; true; } && \2git \3\4', code)


cmd = '\n'.join(fix(line) if code else line for line, code in code_lines(cmd))
if cmd == orig:
    sys.exit(0)                        # no output: run the command as typed
if o is None:
    o = {'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecisionReason': 'kit Bash guard',
                                'updatedInput': dict(json.loads(raw)['tool_input'])}}
o['hookSpecificOutput']['updatedInput']['command'] = cmd
print(json.dumps(o))
