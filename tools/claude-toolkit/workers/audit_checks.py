"""The checks audit.py makes of a worker's change, apart from its transcript's tool counts. Each returns the lines to
print; audit_checks_test.py runs each on a scratch repository."""
import os, re, signal, subprocess

TEST = re.compile(r'(_tests?\.rs|/tests/.*\.rs|\.test\.(ts|mjs|cjs))$')
# What draws: a shader, or code that touches the GPU or a canvas.
DRAWS = re.compile(r'\b(GPU\w*|WGSL|@vertex|@fragment|CanvasRenderingContext2D|getContext|drawImage|fillRect)\b')


def git(wt, *args):
    # quotePath off: a name such as a decision's "45°" comes back as itself, not quoted with octal escapes.
    return subprocess.run(['git', '-C', wt, '-c', 'core.quotePath=false', *args], capture_output=True, text=True).stdout


def base_of(wt):
    """The commit the worker's own change starts at: the fork commit run-worker.sh wrote to <reports>/<name>.base, moved
    to main's newest merge into the branch when the worker merged a newer main since; with none written,
    origin/main's merge-base."""
    w = os.path.abspath(wt.rstrip('/'))
    path = os.path.join(os.path.dirname(w), 'reports', os.path.basename(w) + '.base')
    base = open(path).read().strip() if os.path.exists(path) else ''
    merged = git(wt, 'merge-base', 'HEAD', 'origin/main').strip()
    if not base:
        return merged or 'origin/main'
    newer = merged and merged != base and subprocess.run(
        ['git', '-C', wt, 'merge-base', '--is-ancestor', base, merged]).returncode == 0
    return merged if newer else base


def changed(wt, base):
    return [f for f in git(wt, 'diff', '--no-renames', '--name-only', '-z', f'{base}...HEAD').split('\0') if f]


def packages(wt):
    """Each crate folder's package name and the crate folders it depends on by path."""
    out = {}
    for toml in glob_crates(wt):
        text = open(toml).read()
        name = re.search(r'^name\s*=\s*"([^"]+)"', text, re.M)
        deps = set(re.findall(r'path\s*=\s*"\.\./([^"/]+)"', text))
        out[os.path.basename(os.path.dirname(toml))] = (name.group(1) if name else '', deps)
    return out


def glob_crates(wt):
    root = os.path.join(wt, 'crates')
    return [os.path.join(root, d, 'Cargo.toml') for d in sorted(os.listdir(root))
            if os.path.exists(os.path.join(root, d, 'Cargo.toml'))] if os.path.isdir(root) else []


def reach(crates, start):
    """The crate folders `start` builds on, itself included."""
    seen, todo = set(), [start]
    while todo:
        c = todo.pop()
        if c in crates and c not in seen:
            seen.add(c); todo.extend(crates[c][1])
    return seen


def pins_not_run(wt, files, cmds):
    """The tests a change's code reaches that the transcript never ran: each changed crate's whole tests (not `--lib`
    alone), the room-wasm fingerprints and the server's tests of the room's WebAssembly for a crate the WebAssembly
    builds on, and the room's planned-layout tests for a layout change."""
    crates = packages(wt)
    moved = {f.split('/')[1] for f in files if f.startswith('crates/') and f.count('/') >= 2 and not TEST.search(f)}
    cargo = [c for c in cmds if re.search(r'\bcargo (\+\S+ )?(test|nextest)\b', c)]
    if any(re.search(r'\bcargo xtask check\b', c) for c in cmds):
        return []   # the whole check runs every test
    ran = lambda pkg, whole=True: any(re.search(rf'(-p|--package)[ =]{re.escape(pkg)}(?![\w-])', c) or '--workspace' in c
                                      for c in cargo if not whole or ' --lib' not in c or '--tests' in c)
    want = []
    for c in sorted(moved & set(crates)):
        if not ran(crates[c][0]):
            want.append(f'cargo test --no-fail-fast -p {crates[c][0]} (its lib and integration tests, not --lib alone)')
    wasm = 'room-wasm' in crates and any(c in reach(crates, 'room-wasm') for c in moved)
    if wasm and not ran('room-wasm', whole=False):
        want.append('cargo test --no-fail-fast -p room-wasm (the pinned fingerprints)')
    if wasm:
        tests = subprocess.run(['git', '-C', wt, 'grep', '-l', 'room_wasm.wasm', '--', 'server/*.test.ts'],
                               capture_output=True, text=True).stdout.split()
        node = [c for c in cmds if 'node --test' in c or re.search(r'npm (run -s )?test\b', c)]
        missed = [t for t in tests if not any(t in c or 'server/**' in c or re.search(r'npm (run -s )?test\b', c) for c in node)]
        if missed:
            want.append('node --test ' + ' '.join(missed) + ' (the server reads the room\'s WebAssembly)')
    if 'layout' in moved and 'room' in crates and not any(re.search(r'-p room\b', c) and ' --lib' not in c for c in cargo):
        want.append('cargo test --no-fail-fast -p room --tests (the planned-layout tests a layout change moves)')
    return [f'PINS NOT RUN (defect): {w}' for w in want]


def drawn_without_picture(wt, base, files, report):
    """A change to what the game draws with no picture newer than the change's last commit: none under target/ (where
    Browser QA stages them), beside the report, or named in the report."""
    drawn = [f for f in files if f.startswith('client/src/') and not TEST.search(f) and os.path.exists(os.path.join(wt, f))
             and (f.endswith('.wgsl') or DRAWS.search(open(os.path.join(wt, f), errors='replace').read()))]
    if not drawn:
        return []
    # Newer than the commit before the drawn change's last one: a picture is often taken just before that commit.
    times = git(wt, 'log', '-2', '--format=%ct', f'{base}..HEAD', '--', *drawn).split()
    when = int(times[1] if len(times) > 1 else git(wt, 'log', '-1', '--format=%ct', base).strip() or 0)
    pictures = []
    for root, dirs, names in os.walk(os.path.join(wt, 'target')):
        dirs[:] = [d for d in dirs if d not in ('debug', 'release', 'wasm32-unknown-unknown', 'doc')]
        pictures += [os.path.join(root, n) for n in names if n.endswith('.png')]
    text = open(report).read() if os.path.exists(report) else ''
    for name in re.findall(r'[\w./~-]+\.png', text):
        name = os.path.expanduser(name)
        pictures += [name if os.path.isabs(name) else os.path.join(wt, name), os.path.join(os.path.dirname(report), name)]
    if any(os.path.exists(p) and os.path.getmtime(p) > when for p in pictures):
        return []
    return ['DRAWN, NO PICTURE (check): ' + ', '.join(drawn[:5]) + ': no picture under target/ or named in the report is '
            'newer than its last commit; a drawn change is done only with a picture of the real code']


def numbers(lines):
    found = set()
    for l in lines:
        for n in re.findall(r'(?<![\w.])\d[\d_]*(?:\.\d+)?(?![\w.])', l[1:]):
            n = n.replace('_', '')
            if len(n.replace('.', '')) >= 2:
                found.add(n)
    return found


def note_quotes(wt, diff, files):
    """Each line of a note on the changed code (its front matter's `code:` lists a changed file, or its text names one)
    that quotes a number the diff took out of code or a test and put nowhere back."""
    code = [f for f in files if not f.startswith('bible/') and not f.endswith('.md')]
    lines, f = [], ''
    for l in diff.splitlines():
        if l.startswith('+++ '):
            f = l[6:]
        elif l[:1] in '+-' and not l.startswith(('+++', '---')) and f in code:
            lines.append(l)
    gone = numbers(l for l in lines if l[0] == '-') - numbers(l for l in lines if l[0] == '+')
    if not gone or not code:
        return []
    out = []
    for note in sorted(git(wt, 'ls-files', 'bible/*.md').splitlines()):
        text = open(os.path.join(wt, note), errors='replace').read()
        if not any(c in text or os.path.basename(c) in text for c in code):
            continue
        for i, line in enumerate(text.splitlines(), 1):
            for n in sorted(gone & numbers(['+' + line])):
                out.append(f'NOTE QUOTES {n}: {note}:{i}: the diff took {n} out of the code; check the note still holds')
    return out[:12]


def decision_edits(files):
    """A worker's edit to an owner's decision or a note of Claude's calls: the owner's choices are neither filled nor
    overridden by a worker."""
    hit = [f for f in files if f.startswith('bible/05-Decisions/') or 'claude-calls' in f.lower()]
    return [f'DECISION EDIT (check): {f}: a worker changed an owner\'s decision or a note of Claude\'s calls; read it '
            'before the merge' for f in hit]


def unshown_findings(report):
    """Each P0 or P1 finding in the report that says neither how it was shown ("reproduced: <test or command>") nor
    "unchecked"."""
    text = open(report).read() if os.path.exists(report) else ''
    # A finding opens with its mark (`- P1 a.rs:3 ...`, `**P0**`); prose that names P0 or P1 mid-line is no finding.
    bad = [l.strip() for l in text.splitlines() if re.match(r'\s*(?:[-*+]|\d+[.)])?\s*(?:\*\*|\[)?P[01]\b', l)
           and not re.search(r'reproduced:|unchecked', l, re.I)]
    return [f'FINDING UNSHOWN (defect): {l[:100]}: say "reproduced: <test or command>" or "unchecked"' for l in bad]


def new_tests(diff):
    """The tests the diff adds: Rust `#[test]` functions and node:test `test(...)` or `it(...)` names, by file."""
    found, f, armed = {}, '', False
    for l in diff.splitlines():
        if l.startswith('+++ '):
            f, armed = l[6:], False
        elif l.startswith('+') and TEST.search(f):
            body = l[1:].strip()
            if re.match(r'#\[(\w+::)?test\b', body):
                armed = True
            elif armed and (m := re.match(r'(?:pub )?(?:async )?fn (\w+)', body)):
                found.setdefault(f, []).append(m.group(1)); armed = False
            elif m := re.match(r'''(?:test|it)\(\s*(['"`])(.+?)\1''', body):
                found.setdefault(f, []).append(m.group(2))
    return found


def never_fails(wt, base, diff, files, dirty, report=''):
    """Each new test that passes with the change's own code taken back to the base (its test files kept): a test that
    cannot fail. A test the report names on a "not needed, because" line is not run. Run in the worktree, which must be
    clean; every file comes back from HEAD after."""
    text = open(report).read().lower() if report and os.path.exists(report) else ''
    items = []   # a list item wrapped over several lines reads as one
    for l in text.splitlines():
        if items and l[:1].isspace() and l.strip():
            items[-1] += ' ' + l.strip()
        else:
            items.append(l)
    said = [i for i in items if 'not needed, because' in i]
    tests = {f: [n for n in names if not any(n.lower() in l for l in said)] for f, names in new_tests(diff).items()}
    tests = {f: names for f, names in tests.items() if names}
    code = [f for f in files if not TEST.search(f) and not f.endswith('.md')]
    if not tests or not code:
        return []
    if dirty:
        return ['NEVER FAILS not checked: the worktree has uncommitted files']
    # A worker still running would have its files swapped under it: only its own run-worker.sh audits it live.
    w = os.path.abspath(wt.rstrip('/'))
    pidf = os.path.join(os.path.dirname(w), 'reports', os.path.basename(w) + '.pid')
    pid = open(pidf).read().strip() if os.path.exists(pidf) else ''
    if pid and pid != os.environ.get('RUN_WORKER_PID') and os.path.exists('/proc/' + pid):
        return [f'NEVER FAILS not checked: the worker is still running (pid {pid}); audit it once it ends']
    crates = packages(wt)
    at_base = set(git(wt, 'ls-tree', '-r', '-z', '--name-only', base, '--', *code).split('\0')) - {''}
    before = git(wt, 'status', '--porcelain')
    out = []
    # stop-worker.sh's TERM must still write the worktree back: Python skips `finally` on a TERM it does not handle.
    def stop(*_): raise SystemExit(143)
    signal.signal(signal.SIGTERM, stop)
    try:
        if at_base and subprocess.run(['git', '-C', wt, 'checkout', base, '--', *sorted(at_base)],
                                      capture_output=True).returncode:
            return ['NEVER FAILS not checked: the base\'s code could not be checked out (is the worktree\'s git busy?)']
        for f in set(code) - at_base:
            if os.path.exists(os.path.join(wt, f)):
                os.remove(os.path.join(wt, f))
        for f, names in tests.items():
            for name in names:   # one at a time: a sibling failing on the base's code must not hide one that passes
                if f.startswith('crates/'):
                    run = ['cargo', 'test', '-p', crates.get(f.split('/')[1], ('',))[0], '--', name]
                    passed = rf'(?m)^test (\S+::)?{re.escape(name)} \.\.\. ok$'
                    ran = rf'(?m)^test (\S+::)?{re.escape(name)} \.\.\. '
                else:
                    run = ['node', '--test', f'--test-name-pattern=^{re.escape(name)}$', f]
                    passed = ran = r'(?m)^# pass [1-9]'
                # coreutils timeout stops its whole group: flock, cargo and the test, not flock alone.
                r = subprocess.run(['timeout', '-k', '10', '1800', *run], cwd=wt, capture_output=True, text=True)
                if r.returncode == 124:
                    out.append(f'NEVER FAILS not checked: {f}: {name} took over 30 min on the base\'s code'); continue
                if f.startswith('crates/') and not re.search(ran, r.stdout + r.stderr):
                    out.append(f'NEVER FAILS not checked: {f}: {name} did not run on the base\'s code'); continue
                if r.returncode == 0 and re.search(passed, r.stdout + r.stderr):
                    out.append(f'NEVER FAILS (defect): {f}: {name} passes with the change\'s code taken back to '
                               f'{base[:12]}; a test that cannot fail proves nothing, unless the report says "not needed, because"')
    finally:
        # The check runs only on a clean worktree, so HEAD is the whole of it: files, the index and deletions alike.
        # Ignored files (target/, node_modules) stay as they are.
        subprocess.run(['git', '-C', wt, 'reset', '-q', '--hard', 'HEAD'], capture_output=True)
        if (left := git(wt, 'status', '--porcelain')) != before:
            print(f'  NEVER FAILS LEFT THE WORKTREE CHANGED: run `git -C {wt} reset --hard HEAD`: {left.strip()[:200]}')
    return out
