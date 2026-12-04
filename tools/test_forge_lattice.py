"""Checks that the Lattice's renders lay into the forge's tables as `forge_publish.py lattice` lays them: each move of
a foe beside its other moves, the wardrobe's own values kept, the skin in the dead's colour (none for a beast), and the
wave cut into its frames.

    python3 -I tools/test_forge_lattice.py
"""
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'lattice'), os.path.join(HERE, 'beasts')]
import forge_publish  # noqa: E402
import jobs  # noqa: E402
import layin  # noqa: E402
import moves  # noqa: E402

NORD = [[61.6, 55.1, 38.2], [183.0, 140.0, 88.0]]
DARK_ELF = [[40.9, 40.1, 40.9], [110.0, 110.0, 110.0]]


def tables():
    looks = {'bodies': {'male': {'anims': {'idle': {}}, 'layers': {'belt': ['idle']}}}, 'order': {'belt': 0.0075},
             'dye': ['belt']}
    skins = {'bodies': {'male': {'skin': [NORD] * 5, 'races': {'nord': NORD, 'darkelf': DARK_ELF}}}}
    return looks, skins


def render(move, layers, cell, order):
    """A render.py index for the Husk's `move`."""
    return {'bodies': {'husk': {'anims': {move: {'frames': 4, 'cell': cell, 'root': [50, 116]}},
                                'layers': {layer: [move] for layer in layers}}},
            'depth': {'base': -3.0, 'scale': 10000.0}, 'order': order, 'dye': ['belt', 'breeches']}


class MergeFoe(unittest.TestCase):
    def test_moves_from_two_jobs_lie_side_by_side(self):
        looks, skins = tables()
        forge_publish.merge_foe(looks, skins, render('husk_hurt', ['body', 'lattice_husk'], [101, 119],
                                                     {'lattice_husk': 0.009}))
        forge_publish.merge_foe(looks, skins, render('husk_walk', ['body', 'belt'], [90, 120],
                                                     {'belt': 0.5, 'breeches': 0.0015}))
        husk = looks['bodies']['husk']
        self.assertEqual(sorted(husk['anims']), ['husk_hurt', 'husk_walk'])
        self.assertEqual(husk['layers']['body'], ['husk_hurt', 'husk_walk'])
        self.assertEqual(husk['anims']['husk_walk']['cell'], [90, 120])
        self.assertEqual(looks['order'], {'belt': 0.0075, 'lattice_husk': 0.009, 'breeches': 0.0015},
                         "the wardrobe's own order is kept")
        self.assertEqual(looks['dye'], ['belt', 'breeches'])
        self.assertIn('male', looks['bodies'])

    def test_a_move_drawn_again_replaces_what_was_published_of_it(self):
        looks, skins = tables()
        first = render('husk_hurt', ['body', 'lattice_husk'], [101, 119], {'lattice_husk': 0.009})
        first['bodies']['husk']['cells'] = {'lattice_husk': {'husk_hurt': {'cell': [140, 160]}}}
        forge_publish.merge_foe(looks, skins, first)
        forge_publish.merge_foe(looks, skins, render('husk_hurt', ['body'], [101, 119], {'lattice_husk': 0.01}))
        husk = looks['bodies']['husk']
        self.assertEqual(husk['layers']['lattice_husk'], [], 'a layer no longer drawn in it is not listed')
        self.assertEqual(husk['cells']['lattice_husk'], {}, 'nor its old cell kept')
        self.assertEqual(looks['order']['lattice_husk'], 0.01, "a Lattice layer's own order is the new one")

    def test_its_skin_is_the_mans_light_in_the_deads_colour(self):
        looks, skins = tables()
        forge_publish.merge_foe(looks, skins, render('husk_hurt', ['body'], [101, 119], {}))
        own = skins['bodies']['husk']
        light = sum(NORD[1]) / 3
        dead = [round(light * w, 1) for w in forge_publish.DEAD_SKIN]
        self.assertEqual(own['skin'][0][1], dead, 'its own skin')
        self.assertEqual(own['races']['nord'][1], dead, 'and every race the same, so no tone changes it')
        self.assertEqual(own['races']['darkelf'][1], [round(110.0 * w, 1) for w in forge_publish.DEAD_SKIN])
        red, green, blue = dead
        self.assertTrue(green > red > blue, 'grey graded green, never a living tone')


    def test_a_beast_is_laid_in_with_no_skin(self):
        looks, skins = tables()
        own = {'bodies': {'rat': {'anims': {'rat_walk': {'frames': 8, 'cell': [121, 50], 'root': [60, 46]}},
                                  'layers': {'body': ['rat_walk']}}}, 'beasts': ['rat']}
        self.assertEqual(forge_publish.merge_foe(looks, skins, own), ['rat'])
        self.assertEqual(looks['bodies']['rat']['layers'], {'body': ['rat_walk']})
        self.assertNotIn('rat', skins['bodies'], 'its colours are its own: the page skins no body the table lacks')
        skins['bodies']['rat'] = skins['bodies']['male']   # a skin laid in before, by mistake
        forge_publish.merge_foe(looks, skins, own)
        self.assertNotIn('rat', skins['bodies'], 'and one laid in before is taken away')

    def test_a_body_named_as_a_path_is_refused(self):
        looks, skins = tables()
        for name in ('../../site', 'husk/x', 'Husk', ''):
            own = render('husk_hurt', ['body'], [101, 119], {})
            own['bodies'] = {name: own['bodies']['husk']}
            with self.assertRaises(SystemExit):
                forge_publish.merge_foe(looks, skins, own)
        self.assertEqual(sorted(looks['bodies']), ['male'], 'nothing laid in before the refusal')


class Beside(unittest.TestCase):
    def test_a_pack_published_again_keeps_its_one_place(self):
        index = {'packs': ['packs/a.webp', 'packs/b.webp'], 'pictures': {'old': [1, 0, 9, 'w'], 'kept': [0, 0, 4, 'w']}}
        new = {'packs': ['packs/b.webp', 'packs/c.webp'], 'pictures': {'old': [0, 3, 9, 'w'], 'new': [1, 0, 5, 'w']}}
        forge_publish.beside(index, new)
        self.assertEqual(index['packs'], ['packs/a.webp', 'packs/b.webp', 'packs/c.webp'])
        self.assertEqual(index['pictures'], {'old': [1, 3, 9, 'w'], 'kept': [0, 0, 4, 'w'], 'new': [2, 0, 5, 'w']})


class WaveFrames(unittest.TestCase):
    def test_the_strip_is_cut_into_its_frames(self):
        from PIL import Image

        with tempfile.TemporaryDirectory() as folder, tempfile.TemporaryDirectory() as art:
            strip = Image.new('RGBA', (30, 4))
            strip.putpixel((25, 1), (200, 200, 200, 255))
            strip.save(os.path.join(folder, 'lattice_wave.png'))
            with open(os.path.join(folder, 'lattice_wave.json'), 'w') as file:
                json.dump({'frames': 3, 'cell': [10, 4], 'root': [5, 3]}, file)
            kept, forge_publish.WAVE_FRAMES = forge_publish.WAVE_FRAMES, art
            try:
                self.assertEqual(forge_publish.wave_frames(folder), 3)
            finally:
                forge_publish.WAVE_FRAMES = kept
            last = Image.open(os.path.join(art, 'wave-2.png'))
            self.assertEqual(last.size, (10, 4))
            self.assertEqual(last.getpixel((5, 1)), (200, 200, 200, 255))



class Jobs(unittest.TestCase):
    """The lattice workflow's plan (jobs.py): a job a Lattice move, the wave where a Lattice foe is asked for, a job a
    beast, and the first job alone checking the publisher."""

    def test_beasts_alone_plan_a_job_each_and_no_wave(self):
        planned = jobs.jobs(['rat', 'scorpion'])
        self.assertEqual([(job['foe'], job['move']) for job in planned], [('rat', 'beast-rat'), ('scorpion', 'beast-scorpion')])
        self.assertEqual([job['check'] for job in planned], [True, False])

    def test_a_lattice_foe_plans_its_moves_and_the_wave_and_one_job_checks(self):
        planned = jobs.jobs(['husk', 'rat'])
        self.assertIn({'foe': 'wave', 'move': 'wave', 'check': False}, planned)
        self.assertEqual(sum(job['check'] for job in planned), 1)
        self.assertTrue(planned[0]['check'])

    def test_the_old_saltworm_plans_a_job_a_move_and_no_wave(self):
        planned = jobs.jobs(['saltworm'])
        self.assertEqual([job['move'] for job in planned], jobs.moves_of('saltworm'))
        self.assertTrue(all(job['foe'] == 'saltworm' and 'beast' not in job for job in planned))
        self.assertEqual([job['check'] for job in planned], [True] + [False] * (len(planned) - 1))

    def test_a_request_naming_none_still_plans_the_wave(self):
        self.assertEqual(jobs.jobs([]), [{'foe': 'wave', 'move': 'wave', 'check': True}])

    def test_every_beast_render_draws_is_one_jobs_plans(self):
        self.assertEqual(set(jobs.BEASTS), set(moves.MOVES))


class Moves(unittest.TestCase):
    def test_each_death_has_a_share_of_its_fall_for_each_frame(self):
        moves.frames_check()

class Cut(unittest.TestCase):
    def test_a_job_keeps_only_the_lattice_strips_it_drew(self):
        """Begun from a published index that names the Lattice already, a job keeps only what its folder holds."""
        cell = {'frames': 1, 'cell': [37, 29], 'root': [18, 113]}
        index = {'bodies': {
            'male': {'anims': {'roll': cell, 'idle': cell},
                     'layers': {'body': ['idle', 'roll'], 'cuirass_lattice': ['idle', 'roll']},
                     'cells': {'cuirass_lattice': {'idle': cell, 'roll': cell}, 'cuirass_steel': {'roll': cell}}},
            'female': {'anims': {'idle': cell}, 'layers': {'axe_lattice': ['idle']}, 'cells': {}}}}
        with tempfile.TemporaryDirectory() as folder:
            with open(os.path.join(folder, 'forgeLooks.json'), 'w') as file:
                json.dump(index, file)
            os.makedirs(os.path.join(folder, 'male'))
            open(os.path.join(folder, 'male', 'cuirass_lattice_roll.png'), 'w').close()
            layin.cut(folder, layin.keeping(''))
            with open(os.path.join(folder, 'forgeLooks.json')) as file:
                got = json.load(file)['bodies']
        self.assertEqual(list(got), ['male'])
        self.assertEqual(got['male']['layers'], {'cuirass_lattice': ['roll']})
        self.assertEqual(got['male']['cells'], {'cuirass_lattice': {'roll': cell}})
        self.assertEqual(got['male']['anims'], {'roll': cell})


if __name__ == '__main__':
    unittest.main()
