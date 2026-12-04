"""Checks the forge publisher's refusals, offline: R2 stood in for by a dictionary, git by scratch repositories.
`add` publishes only over the manifest `pull` read and only over `main`'s published art (`Pinned`); `layin.py` lays in
the layers it is told to keep (`LayIn`); and a figures job's colour strip drawn all dark while its layer's idle strip
is not is refused (`DarkStrip`, which needs Pillow, run by the figures workflow's publish job: `Workflow`); and no
scratch repository reaches one GIT_DIR names (`Isolated`).

    python3 -I tools/test_forge_publish.py [Pinned LayIn DarkStrip Workflow Isolated]
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import unittest

# Run from a hook or a worktree, git's local variables (GIT_DIR and the rest) would point the scratch repositories'
# commands at the outer repository.
for name in subprocess.run(['git', 'rev-parse', '--local-env-vars'], capture_output=True, text=True).stdout.split():
    os.environ.pop(name, None)
# CI sets it; the refusals are tested as a session sees them, and the workflow's wording by the test that sets it.
os.environ.pop('GITHUB_ACTIONS', None)
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'lattice')]
import forge_publish  # noqa: E402
import layin  # noqa: E402

PATH = 'content/forge/renders.json'


class Stand:
    """R2 for the publisher: `put` keeps bytes under their hash, `published` gives them back."""

    def __init__(self):
        self.objects = {}

    def put(self, data, folder, extension, _kind):
        key = f'{folder}/{hashlib.sha256(data).hexdigest()}.{extension}'
        self.objects[key] = data
        return key

    def published(self, _manifest, key):
        return self.objects[key]


def git(cwd, *words):
    return subprocess.run(['git', *words], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


class Pinned(unittest.TestCase):
    """A checkout with an origin whose main holds a manifest; the publisher's paths pointed into it."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        top = self.tmp.name
        self.repo = os.path.join(top, 'w')
        git(top, 'init', '-q', '--bare', '-b', 'main', 'origin.git')
        git(top, 'init', '-q', '-b', 'main', 'w')
        for words in (('config', 'user.email', 't@t'), ('config', 'user.name', 't'),
                      ('remote', 'add', 'origin', os.path.join(top, 'origin.git'))):
            git(self.repo, *words)
        self.r2 = Stand()
        self.saved = {name: getattr(forge_publish, name)
                      for name in ('REPO', 'MANIFEST', 'TABLES_DIR', 'ART', 'put', 'published', 'packed')}
        forge_publish.REPO = self.repo
        forge_publish.MANIFEST = os.path.join(self.repo, PATH)
        forge_publish.TABLES_DIR = os.path.join(top, 'tables')
        forge_publish.ART = os.path.join(top, 'art')
        forge_publish.put, forge_publish.published = self.r2.put, self.r2.published
        forge_publish.packed = lambda: {'packs': [], 'pictures': {}}
        os.makedirs(forge_publish.TABLES_DIR)
        self.manifest('main 1')
        git(self.repo, 'add', '-A')
        git(self.repo, 'commit', '-qm', 'main 1')
        git(self.repo, 'push', '-q', 'origin', 'main')

    def tearDown(self):
        for name, value in self.saved.items():
            setattr(forge_publish, name, value)
        self.tmp.cleanup()

    def manifest(self, looks, *pictures):
        """A manifest written into the checkout whose looks table reads `looks` and whose index holds `pictures` too,
        its objects put on R2."""
        for name, file_name in forge_publish.TABLES.items():
            with open(os.path.join(forge_publish.TABLES_DIR, file_name), 'w') as file:
                json.dump(looks if name == 'looks' else {}, file)
        index = {'packs': [], 'pictures': {'p': [0, 0, 1, 'webp'], 'looks': [looks],
                                           **{path: [0, 0, 1, 'webp'] for path in pictures}}}
        forge_publish.write_manifest(index)
        os.remove(os.path.join(forge_publish.TABLES_DIR, forge_publish.PULLED))   # as if another checkout wrote it

    def commit(self, message):
        git(self.repo, 'add', '-A')
        git(self.repo, 'commit', '-qm', message)

    def add(self):
        """`add` run in the checkout: the refusal it stops with, or None."""
        try:
            forge_publish.add()
        except SystemExit as stop:
            return str(stop)
        return None

    def test_an_add_after_a_pull_of_mains_manifest_publishes(self):
        forge_publish.pull(False)
        self.assertIsNone(self.add())
        self.assertIsNone(self.add(), 'the manifest add wrote is the one its tables are')

    def test_an_add_with_no_pull_is_refused(self):
        why = self.add()
        self.assertIn('forge_publish.py pull', why)

    def test_an_add_after_the_checkout_changed_its_manifest_is_refused(self):
        git(self.repo, 'switch', '-qc', 'side')
        self.manifest('side')
        self.commit('side')
        git(self.repo, 'switch', '-q', 'main')
        forge_publish.pull(False)
        git(self.repo, 'switch', '-q', 'side')
        why = self.add()
        self.assertIn('pull', why)
        self.assertIn('another manifest', why)

    def test_a_branch_whose_manifest_main_has_moved_past_is_refused_naming_mains_commit(self):
        git(self.repo, 'switch', '-qc', 'side')
        self.manifest('side')
        self.commit('side')
        git(self.repo, 'switch', '-q', 'main')
        self.manifest('main 2')
        self.commit('main 2')
        git(self.repo, 'push', '-q', 'origin', 'main')
        main = git(self.repo, 'rev-parse', 'HEAD')
        git(self.repo, 'switch', '-q', 'side')
        forge_publish.pull(False)
        why = self.add()
        self.assertIn(main[:9], why)
        self.assertIn('git merge origin/main', why)

    def test_a_manifest_naming_the_same_index_but_other_tables_is_refused(self):
        """A table-only publish names the same index: the tables pulled are not the manifest's."""
        forge_publish.pull(False)
        with open(forge_publish.MANIFEST) as file:
            manifest = json.load(file)
        manifest['tables']['dyes'] = forge_publish.put(b'{"new dye":1}', 'tables', 'json', '')
        with open(forge_publish.MANIFEST, 'w') as file:
            json.dump(manifest, file)
        why = self.add()
        self.assertIn('another manifest', why)

    def test_a_merge_that_kept_the_branchs_manifest_is_refused_naming_what_it_lacks(self):
        git(self.repo, 'switch', '-qc', 'side')
        self.manifest('side')
        self.commit('side')
        git(self.repo, 'switch', '-q', 'main')
        self.manifest('main 2', 'forge/layers/male/belt_chop.png')
        self.commit('main 2')
        git(self.repo, 'push', '-q', 'origin', 'main')
        git(self.repo, 'switch', '-q', 'side')
        git(self.repo, 'merge', '-q', '-X', 'ours', '--no-edit', 'main')
        forge_publish.pull(False)
        why = self.add()
        self.assertIn('forge/layers/male/belt_chop.png', why)

    def test_in_a_workflow_the_refusal_says_to_run_it_again_from_main(self):
        git(self.repo, 'switch', '-qc', 'side')
        self.manifest('side')
        self.commit('side')
        git(self.repo, 'switch', '-q', 'main')
        self.manifest('main 2')
        self.commit('main 2')
        git(self.repo, 'push', '-q', 'origin', 'main')
        git(self.repo, 'switch', '-q', 'side')
        forge_publish.pull(False)
        os.environ['GITHUB_ACTIONS'] = 'true'
        try:
            why = self.add()
        finally:
            del os.environ['GITHUB_ACTIONS']
        self.assertIn('run the workflow again from main', why)

    def test_a_shallow_checkout_of_mains_manifest_publishes_without_deepening(self):
        """figures.yml's publish-from: the manifest is main's, so nothing deeper is fetched."""
        top = os.path.dirname(self.repo)
        git(top, 'clone', '-q', '--depth', '1', 'file://' + os.path.join(top, 'origin.git'), 'shallow')
        forge_publish.REPO = os.path.join(top, 'shallow')
        forge_publish.MANIFEST = os.path.join(forge_publish.REPO, PATH)
        forge_publish.pull(False)
        self.assertIsNone(self.add())
        self.assertEqual(git(forge_publish.REPO, 'rev-parse', '--is-shallow-repository'), 'true')

    def test_a_branch_built_on_mains_manifest_publishes(self):
        """The chain: the branch's manifest is its own (a run committed), but main's is the one it began from."""
        git(self.repo, 'switch', '-qc', 'side')
        self.manifest('side')
        self.commit('side')
        forge_publish.pull(False)
        self.assertIsNone(self.add())


    def test_a_shallow_checkout_of_a_branch_built_on_mains_manifest_publishes(self):
        """A workflow's checkout, one commit deep, still finds where the branch met main."""
        git(self.repo, 'switch', '-qc', 'side')
        self.manifest('side')
        self.commit('side')
        git(self.repo, 'push', '-q', 'origin', 'side')
        top = os.path.dirname(self.repo)
        git(top, 'clone', '-q', '--depth', '1', '-b', 'side', 'file://' + os.path.join(top, 'origin.git'), 'shallow')
        forge_publish.REPO = os.path.join(top, 'shallow')
        forge_publish.MANIFEST = os.path.join(forge_publish.REPO, PATH)
        forge_publish.pull(False)
        self.assertIsNone(self.add())


class Isolated(unittest.TestCase):
    def test_the_scratch_repositories_never_reach_a_repository_named_by_git_dir(self):
        """Run from a hook or a worktree, GIT_DIR names the outer repository: the tests' git must not use it."""
        with tempfile.TemporaryDirectory() as victim:
            git(victim, 'init', '-q')
            env = {**os.environ, 'GIT_DIR': os.path.join(victim, '.git')}
            subprocess.run([sys.executable, '-I', os.path.abspath(__file__),
                            'Pinned.test_an_add_after_a_pull_of_mains_manifest_publishes'],
                           env=env, capture_output=True, check=False)
            subprocess.run(['bash', os.path.join(HERE, 'claude-toolkit', 'push-render-test.sh')], env=env,
                           capture_output=True, check=False)
            touched = subprocess.run(['git', 'config', '--local', 'user.email'], cwd=victim, capture_output=True, text=True,
                                     env={k: v for k, v in os.environ.items() if not k.startswith('GIT_')})
            commits = subprocess.run(['git', 'rev-parse', '-q', '--verify', 'HEAD'], cwd=victim, capture_output=True,
                                     text=True, env={k: v for k, v in os.environ.items() if not k.startswith('GIT_')})
        self.assertEqual(touched.stdout, '')
        self.assertEqual(commits.stdout, '')


class Workflow(unittest.TestCase):
    def test_the_figures_publish_job_runs_the_dark_strip_tests_before_it_lays_strips_in(self):
        with open(os.path.join(os.path.dirname(HERE), '.github', 'workflows', 'figures.yml')) as file:
            text = file.read()
        publish = text[text.index('\n  publish:'):]
        checked = publish.find('tools/test_forge_publish.py DarkStrip')
        self.assertGreater(checked, publish.index('pip install'), 'after Pillow is installed')
        self.assertLess(checked, publish.index('tools/forge_publish.py figures'))


class LayIn(unittest.TestCase):
    def job(self, folder, layers):
        cell = {'frames': 1, 'cell': [37, 29], 'root': [18, 113]}
        index = {'bodies': {'male': {'anims': {'idle': cell}, 'layers': {layer: ['idle'] for layer in layers},
                                     'cells': {}}}}
        with open(os.path.join(folder, 'forgeLooks.json'), 'w') as file:
            json.dump(index, file)
        os.makedirs(os.path.join(folder, 'male'))
        for layer in layers:
            open(os.path.join(folder, 'male', f'{layer}_idle.png'), 'w').close()

    def cut(self, keep):
        with tempfile.TemporaryDirectory() as folder:
            self.job(folder, ['hair_braids', 'cloak_wool', 'cuirass_lattice'])
            layin.cut(folder, keep)
            with open(os.path.join(folder, 'forgeLooks.json')) as file:
                return sorted(json.load(file)['bodies']['male']['layers'])

    def test_the_lattice_by_default(self):
        self.assertEqual(self.cut(layin.keeping('')), ['cuirass_lattice'])

    def test_the_layers_named_by_their_patterns(self):
        self.assertEqual(self.cut(layin.keeping('hair_*,cloak_*')), ['cloak_wool', 'hair_braids'])

    def test_a_layers_keys_are_kept_by_its_name(self):
        keep = layin.keeping('cloak_wool,*_braids')
        self.assertTrue(layin.kept_key(keep, 'cloak_wool_crouch_idle'))
        self.assertTrue(layin.kept_key(keep, 'hair_braids_idle'))
        self.assertFalse(layin.kept_key(keep, 'cloak_silk_idle'))

    def test_the_kept_layers_keys_are_merged(self):
        saved = layin.SPRITE
        with tempfile.TemporaryDirectory() as top:
            layin.SPRITE = top
            try:
                os.makedirs(os.path.join(top, 'keys'))
                os.makedirs(os.path.join(top, 'job'))
                for body in ('male', 'female'):
                    with open(os.path.join(top, 'keys', f'keys-{body}.json'), 'w') as file:
                        json.dump({}, file)
                    with open(os.path.join(top, 'job', f'keys-{body}.json'), 'w') as file:
                        json.dump({'cloak_wool_crouch_idle': 'a', 'cloak_silk_idle': 'b'}, file)
                layin.keys([os.path.join(top, 'job')], layin.keeping('cloak_wool'))
                with open(os.path.join(top, 'keys', 'keys-male.json')) as file:
                    got = json.load(file)
            finally:
                layin.SPRITE = saved
        self.assertEqual(got, {'cloak_wool_crouch_idle': 'a'})

    def test_the_jobs_named_are_laid_in_and_first_person_is_not(self):
        with tempfile.TemporaryDirectory() as work:
            for name in ('redraw-hair-male', 'suit-male-idle', 'firstperson', 'notes'):
                os.makedirs(os.path.join(work, 'jobs', name))
            for name in ('redraw-hair-male', 'suit-male-idle'):
                self.job(os.path.join(work, 'jobs', name), ['hair_braids'])
            got = [os.path.basename(job) for job in layin.figure_jobs(work, '')]
            only = [os.path.basename(job) for job in layin.figure_jobs(work, 'redraw-*')]
        self.assertEqual(got, ['suit-male-idle'], "the Lattice run's own by default")
        self.assertEqual(only, ['redraw-hair-male'])


class DarkStrip(unittest.TestCase):
    """A figures job's strips laid in, Pillow drawing them: a body's `belt` in `chop`, its idle strip beside it."""

    def setUp(self):
        from PIL import Image
        self.image = Image
        self.tmp = tempfile.TemporaryDirectory()
        self.saved = {name: getattr(forge_publish, name) for name in ('ART', 'TABLES_DIR', 'MANIFEST', 'published')}
        forge_publish.ART = os.path.join(self.tmp.name, 'art')
        forge_publish.TABLES_DIR = os.path.join(self.tmp.name, 'tables')
        os.makedirs(forge_publish.TABLES_DIR)
        with open(os.path.join(forge_publish.TABLES_DIR, forge_publish.TABLES['looks']), 'w') as file:
            json.dump({'bodies': {}}, file)

    def tearDown(self):
        for name, value in self.saved.items():
            setattr(forge_publish, name, value)
        self.tmp.cleanup()

    def strip(self, path, light, empty=False):
        """A strip whose drawn half is `light` grey, the rest clear; all clear when `empty`."""
        picture = self.image.new('RGBA', (8, 4), (0, 0, 0, 0))
        for x in range(0 if empty else 4):
            for y in range(4):
                picture.putpixel((x, y), (light, light, light, 255))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        picture.save(path)

    def job(self, chop, idle=None, empty=False):
        folder = os.path.join(self.tmp.name, 'figures-classic-male-chop')
        cell = {'frames': 1, 'cell': [8, 4], 'root': [4, 4]}
        anims = {'chop': cell, **({'idle': cell} if idle is not None else {})}
        with open(os.path.join(folder if os.path.isdir(folder) else (os.makedirs(folder) or folder),
                               'forgeLooks.json'), 'w') as file:
            json.dump({'bodies': {'male': {'anims': anims, 'layers': {'belt': list(anims)}, 'cells': {}}}}, file)
        for anim, light in (('chop', chop), ('idle', idle)):
            if light is not None or empty:
                self.strip(os.path.join(folder, 'male', f'belt_{anim}.png'), light or 0, empty and light is None)
                self.strip(os.path.join(folder, 'male', f'belt_{anim}_z.png'), 0)
        return folder

    def figures(self, folder):
        try:
            forge_publish.figures([folder])
        except SystemExit as stop:
            return str(stop)
        return None

    def test_a_dark_strip_beside_a_lit_idle_is_refused_naming_layer_and_move(self):
        why = self.figures(self.job(chop=6, idle=120))
        self.assertIn('belt', why)
        self.assertIn('chop', why)

    def test_a_lit_strip_is_laid_in(self):
        self.assertIsNone(self.figures(self.job(chop=90, idle=120)))

    def test_a_strip_that_draws_nothing_is_laid_in(self):
        self.assertIsNone(self.figures(self.job(chop=None, idle=120, empty=True)))

    def test_a_dark_layer_dark_in_its_idle_too_is_laid_in(self):
        self.assertIsNone(self.figures(self.job(chop=6, idle=5)))

    def test_the_idle_strip_is_found_among_what_is_published(self):
        """No idle in the run: the published one, read from its pack, is the measure."""
        lit = os.path.join(self.tmp.name, 'lit.webp')
        self.strip(lit + '.png', 120)
        self.image.open(lit + '.png').save(lit, lossless=True)
        with open(lit, 'rb') as file:
            data = file.read()
        index = {'packs': ['packs/p.webp'], 'pictures': {'forge/layers/male/belt_idle.png': [0, 0, len(data), 'webp']}}
        objects = {'index/i.json': json.dumps(index).encode(), 'packs/p.webp': data}
        forge_publish.MANIFEST = os.path.join(self.tmp.name, 'renders.json')
        with open(forge_publish.MANIFEST, 'w') as file:
            json.dump({'base': '', 'index': 'index/i.json', 'tables': {}}, file)
        forge_publish.published = lambda _manifest, key: objects[key]
        why = self.figures(self.job(chop=6))
        self.assertIn('belt', why)


if __name__ == '__main__':
    unittest.main()
