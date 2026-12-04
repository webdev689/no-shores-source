"""audit_checks.py on a scratch repository with a worker's worktree: the diff starts at the worker's own base, a change
to a crate the room's WebAssembly builds on names its pins until the transcript ran them, a drawn change needs a newer
picture, a note on the changed code quoting a removed number is named, and a new test that passes on the base's code
is NEVER FAILS while one that fails there is not, with the worktree back as it was. Exits non-zero naming what failed;
check_tools.py runs it. usage: python3 audit_checks_test.py"""
import atexit, os, shutil, subprocess, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audit_checks as a

T = tempfile.mkdtemp(); wt = os.path.join(T, 'wt', 'w1'); atexit.register(shutil.rmtree, T, True)


def sh(*cmd, cwd=None):
    return subprocess.run(cmd, cwd=cwd or wt, check=True, capture_output=True, text=True).stdout


def write(path, text):
    os.makedirs(os.path.dirname(os.path.join(wt, path)), exist_ok=True)
    open(os.path.join(wt, path), 'w').write(text)


def fail(why):
    sys.exit('audit_checks_test: ' + why)


os.makedirs(wt); sh('git', 'init', '-q', '-b', 'main')
sh('git', 'config', 'user.email', 'test@example.invalid'); sh('git', 'config', 'user.name', 'test')
write('crates/gear/Cargo.toml', '[package]\nname = "gear"\n')
write('crates/gear/src/lib.rs', 'pub const SPEED: u32 = 42;\n')
write('crates/room-wasm/Cargo.toml', '[package]\nname = "room-wasm"\n[dependencies]\ngear = { path = "../gear" }\n')
write('crates/lone/Cargo.toml', '[package]\nname = "lone"\n')
write('server/reads.test.ts', "const wasm = '../target/wasm32-unknown-unknown/release/room_wasm.wasm';\n")
write('client/src/draw.ts', 'export const look = (d: GPUDevice) => d;\n')
write('client/src/sum.mjs', 'export const sum = (a, b) => a - b;\n')
write('bible/note.md', '# Note\n\nThe ship sails at 42 knots (`crates/gear/src/lib.rs`).\nAnother 42 unrelated.\n')
write('bible/other.md', '# Other\n\nIt holds 42 too.\n')
write('client/src/old.mjs', 'export const old = 1;\n')
write('bible/05-Decisions/Within 45° of Square.md', '# Within 45° of Square\n')
sh('git', 'add', '-A'); sh('git', 'commit', '-qm', 'base'); base = sh('git', 'rev-parse', 'HEAD').strip()
os.makedirs(os.path.join(T, 'wt', 'reports')); open(os.path.join(T, 'wt', 'reports', 'w1.base'), 'w').write(base + '\n')
time.sleep(1.1)  # the change's commit is a second newer than anything before it
write('crates/gear/src/lib.rs', 'pub const SPEED: u32 = 50;\n')
write('client/src/draw.ts', 'export const look = (d: GPUDevice) => d.queue;\n')
write('client/src/sum.mjs', 'export const sum = (a, b) => a + b;\n')
write('client/src/sum.test.mjs', "import test from 'node:test';\nimport assert from 'node:assert';\nimport { sum } from "
      "'./sum.mjs';\ntest('adds two numbers', () => assert.equal(sum(2, 2), 4));\ntest('always holds', () => "
      "assert.ok(true));\n")
os.remove(os.path.join(wt, 'client/src/old.mjs'))
write('bible/05-Decisions/Within 45° of Square.md', '# Within 45° of Square\n\nChanged.\n')
sh('git', 'add', '-A'); sh('git', 'commit', '-qm', 'change')

if a.base_of(wt) != base: fail('the base is not the fork commit run-worker.sh wrote')
files = a.changed(wt, base); diff = sh('git', 'diff', '-U0', f'{base}...HEAD')
pins = '\n'.join(a.pins_not_run(wt, files, []))
for want in ('-p gear', '-p room-wasm', 'node --test server/reads.test.ts'):
    if want not in pins: fail(f'no pin "{want}" in: {pins}')
if '-p lone' in pins: fail('a crate nobody changed was named')
if '-p gear' not in '\n'.join(a.pins_not_run(wt, files, ['cargo test -p gear --lib'])): fail('--lib alone passed')
ran = ['cargo test -q -p gear', 'cargo test -p room-wasm', 'node --test server/reads.test.ts']
if a.pins_not_run(wt, files, ran): fail('pins run were named: ' + str(a.pins_not_run(wt, files, ran)))

report = os.path.join(T, 'wt', 'reports', 'w1.md'); open(report, 'w').write('No picture.\n')
if not any('client/src/draw.ts' in l for l in a.drawn_without_picture(wt, base, files, report)):
    fail('a drawn change with no picture was not marked')
write('target/shots/v2_look.png', 'png')
if a.drawn_without_picture(wt, base, files, report): fail('a picture newer than the change was not seen')

quotes = a.note_quotes(wt, diff, files)
if quotes != [l for l in quotes if 'bible/note.md' in l] or not any('NOTE QUOTES 42: bible/note.md:3' in l for l in quotes):
    fail('the note on the changed code quoting the removed 42 was not named, alone: ' + str(quotes))

before = sh('git', 'status', '--porcelain')
said = a.never_fails(wt, base, diff, files, [])
if len(said) != 1 or 'always holds' not in said[0] or 'adds two numbers' in said[0]:
    fail('only the test that passes on the base\'s code is NEVER FAILS: ' + str(said))
if sh('git', 'status', '--porcelain') != before or 'a + b' not in open(os.path.join(wt, 'client/src/sum.mjs')).read():
    fail('the worktree did not come back as it was')
open(report, 'w').write('- always holds and\n  the like: Not needed, because it guards future merges\n')
if a.never_fails(wt, base, diff, files, [], report): fail('a test the report excuses was still marked')
if a.never_fails(wt, base, diff, files, ['?? x']) != ['NEVER FAILS not checked: the worktree has uncommitted files']:
    fail('a dirty worktree was reverted')
if not any('Within 45° of Square' in l for l in a.decision_edits(files)):
    fail('a decision note whose name git quotes was not named: ' + str(files))
if len(a.decision_edits(['bible/05-Decisions/X.md', 'bible/Claude-Calls.md', 'bible/03-Code/Y.md'])) != 2:
    fail('an edit to a decision or a calls note was not named')
open(report, 'w').write('- P0 a.rs:3 crash. reproduced: cargo test -p a crash\n- P1 b.rs:9 wrong sum\n'
                        '- P1 c.rs:1 maybe slow, unchecked\n- P2 d.rs:2 naming\n'
                        '- audit.py prints FINDING UNSHOWN for a P0 or P1 finding with neither mark.\n')
said = a.unshown_findings(report)
if len(said) != 1 or 'b.rs:9' not in said[0]: fail('only the P1 with no "reproduced:" or "unchecked" is marked: ' + str(said))
open(os.path.join(T, 'wt', 'reports', 'w1.pid'), 'w').write(str(os.getpid()))
if 'still running' not in ''.join(a.never_fails(wt, base, diff, files, [])):
    fail('a running worker\'s worktree was reverted')
print('audit_checks_test: ok')
