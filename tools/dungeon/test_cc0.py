"""The CC0 picks' files, their mirror and their manifest, without Blender.

    python3 -I tools/dungeon/test_cc0.py
"""
import contextlib
import hashlib
import io
import json
import os
import re
import shutil
import sys
import tempfile
import unittest
import urllib.error
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
DECISION = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'bible', '05-Decisions',
                        "The Dungeons May Wear Free CC0 Models and Textures, Each the Owner's Pick.md")
import catalog  # noqa: E402
import cc0_dae  # noqa: E402
import cc0_files  # noqa: E402
import cc0_mirror  # noqa: E402
import r2  # noqa: E402

COLLADA = '''<?xml version="1.0"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
  <asset><unit meter="0.01"/><up_axis>Y_UP</up_axis></asset>
  <library_materials><material id="m1" name="Stone"/></library_materials>
  <library_geometries><geometry id="g"><mesh>
    <source id="p"><float_array id="pa" count="9">0 0 0 100 0 0 0 100 0</float_array>
      <technique_common><accessor source="#pa" count="3" stride="3"/></technique_common></source>
    <vertices id="v"><input semantic="POSITION" source="#p"/></vertices>
    <polylist material="sym" count="1"><input semantic="VERTEX" source="#v" offset="0"/>
      <input semantic="NORMAL" source="#n" offset="1"/><vcount>3</vcount><p>0 0 1 0 2 0</p></polylist>
  </mesh></geometry></library_geometries>
  <library_visual_scenes><visual_scene id="s">
    <node name="Rock"><translate>0 0 200</translate><rotate>0 1 0 90</rotate><instance_geometry url="#g">
      <bind_material><technique_common><instance_material symbol="sym" target="#m1"/></technique_common>
      </bind_material></instance_geometry></node>
    <node><instance_geometry url="#g"/></node>
  </visual_scene></library_visual_scenes>
</COLLADA>'''


class CC0Files(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.folder)

    def entry(self, data, name='pick.zip', **more):
        return dict(id='pick', url=f'https://maker.test/{name}', file=name, sha256=hashlib.sha256(data).hexdigest(),
                    size=len(data), **more)

    def test_a_collada_is_read_placed_by_its_nodes_in_metres_and_z_up_with_its_materials(self):
        path = os.path.join(self.folder, 'rock.dae')
        with open(path, 'w') as file:
            file.write(COLLADA)
        (rock, placed), (unnamed, bare) = cc0_dae.read(path)
        self.assertEqual((rock, unnamed), ('Rock', None))
        # A quarter turn about y takes x to -z, then the node moves 200 cm along z; z up, a file's z is -y.
        corners, material = placed[0]
        for got, want in zip(corners, [(0, -2, 0), (0, -1, 0), (0, -2, 1)]):
            for value, expected in zip(got, want):
                self.assertAlmostEqual(value, expected, places=9)
        self.assertEqual(material, 'Stone')
        self.assertEqual([material for _, material in bare], ['sym'])
        self.assertEqual(bare[0][0][1], (1.0, -0.0, 0.0))

    def test_the_mirror_sends_only_what_r2_lacks_each_checked_and_named_by_its_hash(self):
        held, lacked = self.entry(b'held'), self.entry(b'lacked', name='lacked.7z')
        answers = {('HEAD', r2.PUBLIC + cc0_mirror.key_of(held)): 200, ('GET', lacked['url']): 200}
        asked, sent = [], []

        def fetch(method, url, data=None, kind=None):
            asked.append((method, url))
            return answers.get((method, url), 404), b'lacked'

        def put(data, folder, extension, kind):
            sent.append((data, folder, extension))
            return f'{folder}/{hashlib.sha256(data).hexdigest()}.{extension}'

        keys = cc0_mirror.mirror([held, lacked], fetch, put)
        self.assertEqual(keys, [f"dungeon/cc0/{held['sha256']}.zip", f"dungeon/cc0/{lacked['sha256']}.7z"])
        self.assertEqual(sent, [(b'lacked', 'dungeon/cc0', '7z')])
        self.assertNotIn(('GET', held['url']), asked, 'what R2 holds is not downloaded')

    def test_a_file_not_as_the_manifest_says_stops_the_mirror_naming_it_before_it_is_sent(self):
        wrong = self.entry(b'expected')
        with self.assertRaises(SystemExit) as stop:
            cc0_mirror.mirror([wrong], lambda method, url, *rest: (404 if method == 'HEAD' else 200, b'other'),
                              lambda *args: self.fail('sent'))
        self.assertIn('pick:', str(stop.exception))

    def test_an_itch_upload_is_fetched_through_the_link_its_page_form_gives(self):
        entry = dict(self.entry(b'pack', via='itch'), url='https://maker.itch.io/pack/file/7')
        answers = {('GET', 'https://maker.itch.io/pack'): b'<input name="csrf_token" value="t0k" />',
                   ('POST', 'https://maker.itch.io/pack/file/7?source=game_download'): b'{"url": "https://cdn.test/p"}',
                   ('GET', 'https://cdn.test/p'): b'pack'}
        posted = []

        def fetch(method, url, data=None, kind=None):
            if method == 'POST':
                posted.append(data)
            return (200, answers[(method, url)]) if (method, url) in answers else (404, b'')

        self.assertEqual(cc0_mirror.download(entry, fetch), b'pack')
        self.assertEqual(posted, [b'csrf_token=t0k'])

    def test_only_an_https_link_is_followed_so_a_forged_itch_answer_reads_no_local_file(self):
        entry = dict(self.entry(b'pack', via='itch'), url='https://maker.itch.io/pack/file/7')
        for link in ('file:///proc/self/environ', 'ftp://elsewhere.test/p', 'http://cdn.test/p'):
            answers = {('GET', 'https://maker.itch.io/pack'): b'<input name="csrf_token" value="t0k" />',
                       ('POST', 'https://maker.itch.io/pack/file/7?source=game_download'):
                           json.dumps({'url': link}).encode()}
            asked = []

            def fetch(method, url, data=None, kind=None):
                asked.append(url)
                return (200, answers[(method, url)]) if (method, url) in answers else (200, b'pack')

            with self.assertRaises(SystemExit) as stop:
                cc0_mirror.download(entry, fetch)
            self.assertIn('https', str(stop.exception))
            self.assertNotIn(link, asked, 'refused before it is asked')

    def test_a_busy_r2_is_asked_again_and_never_makes_the_mirror_download_what_r2_may_hold(self):
        entry, waits, asked = self.entry(b'held'), [], []
        head = r2.PUBLIC + cc0_mirror.key_of(entry)
        answers = iter([(429, b''), (0, b'reset'), (200, b'')])

        def fetch(method, url, data=None, kind=None):
            asked.append((method, url))
            return next(answers) if method == 'HEAD' else (200, b'held')

        cc0_mirror.mirror([entry], fetch, lambda *args: self.fail('sent'), waits.append)
        self.assertEqual((waits, asked), ([10, 20], [('HEAD', head)] * 3))
        waits.clear(), asked.clear()
        with self.assertRaises(SystemExit) as stop:
            cc0_mirror.mirror([entry], lambda *args: asked.append(args) or (503, b''),
                              lambda *args: self.fail('sent'), waits.append)
        self.assertEqual(waits, [10, 20, 40, 80])
        self.assertEqual({args[0] for args in asked}, {'HEAD'}, 'the source is never asked')
        self.assertIn(f'{head} answered 503', str(stop.exception))

    def test_a_redirect_is_followed_only_to_another_https_link(self):
        handler, request = cc0_mirror.HttpsOnly(), urllib.request.Request('https://maker.test/pick.zip')
        for link in ('ftp://elsewhere.test/p', 'http://cdn.test/p'):
            with self.assertRaises(urllib.error.HTTPError) as refused:
                handler.redirect_request(request, None, 302, 'Found', {}, link)
            self.assertEqual(refused.exception.read(), f'a redirect to {link}: not an https link'.encode())
        followed = handler.redirect_request(request, None, 302, 'Found', {}, 'https://cdn.test/p')
        self.assertEqual(followed.full_url, 'https://cdn.test/p')

    def test_the_mirror_follows_redirects_only_by_https_once_it_runs(self):
        ran = []
        self.addCleanup(urllib.request.install_opener, None)
        with contextlib.redirect_stdout(io.StringIO()) as said:
            cc0_mirror.main([self.entry(b'pick')], lambda listed: ran.append(listed) or ['key'])
        self.assertEqual((len(ran), said.getvalue()), (1, '1 CC0 files on R2, 4 bytes\n'))
        handlers = urllib.request._opener.handlers
        self.assertTrue(any(isinstance(handler, cc0_mirror.HttpsOnly) for handler in handlers))
        self.assertFalse(any(type(handler) is urllib.request.HTTPRedirectHandler for handler in handlers))

    def test_a_pick_comes_from_a_folder_by_its_hash_checked_and_its_members_unpacked(self):
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, 'w') as packed:
            packed.writestr('a/rock.obj', 'v 0 0 0\n')
            packed.writestr('other.txt', 'not asked for')
        data = archive.getvalue()
        entry = self.entry(data)
        with open(os.path.join(self.folder, f"{entry['sha256']}.zip"), 'wb') as file:
            file.write(data)
        self.assertEqual(cc0_files.fetched(entry, self.folder), data)
        paths = cc0_files.unpacked(entry, data, ['a/rock.obj'], os.path.join(self.folder, 'out'))
        with open(paths['a/rock.obj']) as file:
            self.assertEqual(file.read(), 'v 0 0 0\n')
        self.assertFalse(os.path.exists(os.path.join(self.folder, 'out', 'other.txt')))
        with self.assertRaises(SystemExit):
            cc0_files.unpacked(entry, data, ['a/none.obj'], os.path.join(self.folder, 'again'))
        with self.assertRaises(SystemExit):
            cc0_files.fetched(dict(entry, size=1), self.folder)

    def slimmed(self, order, deflated):
        """crystals-lowpoly's entry and a zip of the build's two members and another, in `order`, packed as asked."""
        archive = io.BytesIO()
        kind = zipfile.ZIP_DEFLATED if deflated else zipfile.ZIP_STORED
        with zipfile.ZipFile(archive, 'w', kind) as packed:
            for name in order:
                packed.writestr(zipfile.ZipInfo(name, date_time=(2020, 5, 1, 12, 0, 0) if deflated else
                                                (2024, 1, 2, 3, 4, 6)), f'{name} in full\n' * 50, kind)
        data = archive.getvalue()
        return dict(self.entry(data, name='crystals.zip'), id='crystals-lowpoly'), data

    def test_a_zip_is_mirrored_as_its_slim_copy_the_same_bytes_however_its_source_was_packed(self):
        wanted, other = ['OBJ/crystal_1.obj', 'OBJ/crystal_18.obj'], 'Textures/crystal.png'
        self.assertEqual(cc0_mirror.members({'id': 'crystals-lowpoly'}), wanted)
        first, data = self.slimmed([other, *reversed(wanted)], True)
        second, again = self.slimmed([*wanted, other], False)
        self.assertNotEqual(data, again)
        kept = cc0_mirror.slim(first, data)
        self.assertEqual(kept, cc0_mirror.slim(second, again))
        with zipfile.ZipFile(io.BytesIO(kept)) as copy:
            self.assertEqual(copy.namelist(), wanted)
            self.assertEqual({(info.compress_type, info.date_time) for info in copy.infolist()},
                             {(zipfile.ZIP_STORED, cc0_mirror.STAMP)})
            self.assertEqual(copy.read(wanted[1]), b'OBJ/crystal_18.obj in full\n' * 50)
        entry = dict(first, slim={'sha256': hashlib.sha256(kept).hexdigest(), 'size': len(kept), 'members': wanted})
        sent = []

        def put(data, folder, extension, kind):
            sent.append(data)
            return f'{folder}/{hashlib.sha256(data).hexdigest()}.{extension}'

        answer = lambda method, url, *rest: (404, b'') if method == 'HEAD' else (200, data)  # noqa: E731
        self.assertEqual(cc0_mirror.mirror([entry], answer, put), [f"dungeon/cc0/{entry['slim']['sha256']}.zip"])
        self.assertEqual(sent, [kept])
        with self.assertRaises(SystemExit) as stop:
            cc0_mirror.mirror([dict(entry, slim=dict(entry['slim'], size=1))], answer, put)
        self.assertIn('its slim copy', str(stop.exception))
        # A module that reads a member the pinned slim copy lacks stops the mirror before it asks R2, naming the pin.
        with self.assertRaises(SystemExit) as stale:
            cc0_mirror.mirror([dict(entry, slim=dict(entry['slim'], members=wanted[:1]))],
                              lambda *args: self.fail('asked'), put)
        self.assertIn('crystals-lowpoly: its slim copy holds', str(stale.exception))

    def test_a_file_over_what_r2_takes_in_one_request_is_refused_before_it_is_downloaded(self):
        big = dict(self.entry(b'big'), size=cc0_mirror.MOST_BYTES + 1)
        with self.assertRaises(SystemExit) as stop:
            cc0_mirror.mirror([big], lambda *args: self.fail('asked'), lambda *args: self.fail('sent'))
        self.assertIn('pick: 95000001 bytes', str(stop.exception))

    def test_a_pick_missing_from_the_folder_comes_from_the_mirror_and_is_kept_or_names_the_mirror_job(self):
        entry = self.entry(b'pick bytes')
        asked = []

        def fetch(method, url):
            asked.append(url)
            return 200, b'pick bytes'

        held = os.path.join(self.folder, 'held')
        self.assertEqual(cc0_files.fetched(entry, held, fetch), b'pick bytes')
        self.assertEqual(cc0_files.fetched(entry, held, fetch), b'pick bytes')
        self.assertEqual(asked, [r2.PUBLIC + cc0_mirror.key_of(entry)], 'the second build takes the kept copy')
        with self.assertRaises(SystemExit) as stop:
            cc0_files.fetched(self.entry(b'not yet'), held, lambda *args: (404, b''))
        self.assertIn('not mirrored yet', str(stop.exception))
        self.assertIn('CLOUDFLARE_TOKEN', str(stop.exception))

    def test_a_mirror_that_says_wait_is_asked_again_after_a_longer_wait_each_time_then_the_run_stops(self):
        entry, waits = self.entry(b'pick bytes'), []
        answers = iter([(429, b'error code: 1015'), (503, b''), (200, b'pick bytes')])
        self.assertEqual(cc0_files.fetched(entry, None, lambda *args: next(answers), waits.append), b'pick bytes')
        self.assertEqual(waits, [10, 20])
        waits.clear()
        with self.assertRaises(SystemExit) as stop:
            cc0_files.fetched(entry, None, lambda *args: (429, b'error code: 1015'), waits.append)
        self.assertEqual(waits, [10, 20, 40, 80])
        self.assertIn('answered 429', str(stop.exception))

    def test_a_pick_that_is_one_file_is_written_whole_and_holds_no_member(self):
        entry = self.entry(b'blend', name='statue.blend')
        paths = cc0_files.unpacked(entry, b'blend', [None], os.path.join(self.folder, 'one'))
        with open(paths[None], 'rb') as file:
            self.assertEqual(file.read(), b'blend')
        with self.assertRaises(SystemExit):
            cc0_files.unpacked(entry, b'blend', ['a.obj'], os.path.join(self.folder, 'two'))


class CC0Manifest(unittest.TestCase):
    with open(os.path.join(catalog.CONTENT, 'cc0.json')) as file:
        MANIFEST = json.load(file)

    def test_the_fifty_picks_are_named_each_with_its_source_hash_and_licence(self):
        listed = self.MANIFEST['picks'] + self.MANIFEST['textures']
        self.assertEqual((len(self.MANIFEST['picks']), len(self.MANIFEST['textures'])), (47, 3))
        self.assertEqual(len({entry['id'] for entry in listed}), 50)
        for entry in listed:
            self.assertRegex(entry['sha256'], '^[0-9a-f]{64}$')
            self.assertGreater(entry['size'], 0)
            for key in ('name', 'source', 'author', 'page', 'licence', 'url', 'file'):
                self.assertTrue(entry[key], f"{entry['id']} names no {key}")
        for texture in self.MANIFEST['textures']:
            self.assertEqual(len(texture['pixels']), 2)
            self.assertGreaterEqual(texture['frames'], 1)

    def test_the_picks_are_the_owners_by_name(self):
        with open(DECISION) as file:
            note = file.read()
        listed = note.split('## The picks', 1)[1].split('Left out as', 1)[0]
        named = set()
        for bullet in re.split(r'\n(?=- )', listed.strip()):
            kinds = re.match(r'- \*\*[^*]+\*\*: (.*)', ' '.join(bullet.split()))
            if kinds:
                named |= {re.sub(r' \([^()]+\)\.?$', '', pick.strip()) for pick in kinds.group(1).split('; ')}
        self.assertEqual(len(named), 50)
        self.assertEqual({entry['name'] for entry in self.MANIFEST['picks'] + self.MANIFEST['textures']}, named)

    def test_each_zip_the_build_reads_is_mirrored_slim_and_nothing_mirrored_is_over_what_r2_takes(self):
        for entry in self.MANIFEST['picks'] + self.MANIFEST['textures']:
            read = cc0_mirror.extension(entry) == 'zip' and cc0_mirror.members(entry)
            self.assertEqual('slim' in entry, bool(read), entry['id'])
            if read:
                self.assertEqual(entry['slim']['members'], read, f"{entry['id']}: its slim copy is stale")
            pin = cc0_mirror.pinned(entry)
            self.assertRegex(pin['sha256'], '^[0-9a-f]{64}$')
            self.assertLessEqual(pin['size'], cc0_mirror.MOST_BYTES, entry['id'])

    def test_each_pick_names_the_modules_made_of_it_and_each_module_its_pick(self):
        picks = cc0_files.picks(self.MANIFEST)
        self.assertEqual(len(picks), 47)
        for pick, entry in picks.items():
            made = [name for name, module in catalog.CC0_MODULES.items() if module['pick'] == pick]
            self.assertTrue(made, f'{pick} makes no module')
            self.assertEqual(entry['uses'], made)
            self.assertTrue(set(entry['styles']) <= set(catalog.STYLES))
            self.assertIn(entry['part'], catalog.PARTS)
            self.assertTrue(set(entry.get('parts', {}).values()) <= set(catalog.PARTS))
        for name, module in catalog.CC0_MODULES.items():
            self.assertTrue(name.startswith('cc0.'))
            self.assertIn(module['pick'], picks)
            self.assertTrue(module['parts'] and set(module['parts']) <= set(catalog.PARTS), name)
            self.assertTrue(all(side > 0 for side in module['size']) and len(module['size']) == 3, name)
            self.assertLessEqual(module['budget'], 4000, name)


if __name__ == '__main__':
    unittest.main()
