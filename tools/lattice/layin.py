"""Lays a run of the public forge mirror into the source, for forge_publish.py add to stage: the Lattice's by default.

    python3 -I tools/lattice/layin.py <work folder> [<release tag>] [--jobs 'redraw-*'] [--keep 'hair_*,cloak_*']

Each figure job's index (the jobs `--jobs` names, suit-* and arms-* by default: begun from the published index) is cut
to the layers `--keep` names (`*lattice*` by default) and the jobs laid in by forge_publish.py figures; first person's
Lattice frames go where the published frames of their kind lie; the kept layers are filed in the fitted lists under
each move's current body (the mark most layers are filed under: a body drawn again moves every layer to its new mark),
and their keys merged into the forge's. A release tag's tars are fetched into <work>/jobs first."""
import argparse
import fnmatch
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SPRITE = os.path.join(REPO, 'tools', 'forge', 'tools', 'sprite-forge')
STUDIO = os.path.join(REPO, 'tools', 'forge', 'public', 'art', 'studio')
LOOKS = os.path.join(REPO, 'tools', 'forge', 'src', 'systems', 'studioArt', 'forgeLooks.json')
MIRROR = 'webdev689/no-shores-forge'


def fetch(work, tag):
    names = subprocess.run(['gh', 'api', f'repos/{MIRROR}/releases/tags/{tag}', '--jq', '.assets[].name'],
                           check=True, capture_output=True, text=True).stdout.split()
    os.makedirs(os.path.join(work, 'tars'), exist_ok=True)
    for name in names:
        path = os.path.join(work, 'tars', name)
        if not os.path.exists(path):
            subprocess.run(['curl', '-sSfL', '--retry', '3', '-o', path,
                            f'https://github.com/{MIRROR}/releases/download/{tag}/{name}'], check=True)
        with tarfile.open(path) as tar:
            tar.extractall(os.path.join(work, 'jobs'), filter='data')
    print(f'{len(names)} tars fetched and opened')


def keeping(patterns):
    """Whether a layer is one to lay in: its name matches one of `patterns` (comma-separated), the Lattice's if none."""
    kept = [p for p in patterns.split(',') if p] or ['*lattice*']
    return lambda layer: any(fnmatch.fnmatchcase(layer, p) for p in kept)


def kept_key(keep, name):
    """Whether a key (`<layer>_<move>`, both of which may hold underscores) is a kept layer's."""
    return any(keep(name[:at]) for at in range(len(name)) if name[at] == '_') or keep(name)


def figure_jobs(work, patterns):
    """The figure jobs among a run's folders: those whose names match `patterns` (comma-separated), the Lattice
    run's suit-* and arms-* if none, that hold an index."""
    named = [p for p in patterns.split(',') if p] or ['suit-*', 'arms-*']
    return [job for job in sorted(glob.glob(os.path.join(work, 'jobs', '*')))
            if any(fnmatch.fnmatchcase(os.path.basename(job), p) for p in named)
            and os.path.exists(os.path.join(job, 'forgeLooks.json'))]


def cut(folder, keep):
    """A job's index cut to the kept strips it drew, its folder's own: the rest is the published index it began from,
    which may name those strips already."""
    path = os.path.join(folder, 'forgeLooks.json')
    own = json.load(open(path))
    for name, body in own['bodies'].items():
        def drew(layer, move, name=name):
            return keep(layer) and os.path.exists(os.path.join(folder, name, f'{layer}_{move}.png'))
        layers = {k: [m for m in v if drew(k, m)] for k, v in body.get('layers', {}).items()}
        body['layers'] = {k: v for k, v in layers.items() if v}
        cells = {k: {m: c for m, c in v.items() if drew(k, m)} for k, v in body.get('cells', {}).items()}
        body['cells'] = {k: v for k, v in cells.items() if v}
        body['anims'] = {m: c for m, c in body.get('anims', {}).items() if any(m in v for v in body['layers'].values())}
    # the job's own body: the Lattice foes' bodies (bulwark ...) name layers of their own
    own['bodies'] = {name: body for name, body in own['bodies'].items() if name in ('male', 'female') and body['layers']}
    json.dump(own, open(path, 'w'))


def first_person(folder):
    """First person's Lattice frames, each where the published frames of its kind lie."""
    laid = 0
    for path in glob.glob(os.path.join(folder, '**', '*.png'), recursive=True):
        name = os.path.basename(path)
        if 'Lattice' not in name:   # a run's hands in other sets are the published ones drawn again: never laid
            continue
        archive = re.match(r'(WEAPON\d\d)\.CIF_', name)
        if archive and '_weapon_' in name:
            to = os.path.join('forge', archive.group(1), 'layers')
        elif archive:
            to = os.path.join('forge', archive.group(1))
        elif re.match(r'(CROSSBOW_|\d{6}_)', name):
            to = os.path.join('forge', 'held')
        else:
            sys.exit(f'a first-person frame of no known kind: {name}')
        os.makedirs(os.path.join(STUDIO, to), exist_ok=True)
        shutil.copyfile(path, os.path.join(STUDIO, to, name))
        laid += 1
    print(f'{laid} first-person frames laid in')


def fitted(keep):
    looks = json.load(open(LOOKS))
    for body in ('male', 'female'):
        path = os.path.join(SPRITE, 'fitted', f'{body}.json')
        lists = json.load(open(path))
        filed, unfiled = 0, set()
        for layer, moves in looks['bodies'][body]['layers'].items():
            if not keep(layer):
                continue
            for move in moves:
                marks = lists.get(move)
                if not marks:
                    unfiled.add(move)
                    continue
                current = max(marks, key=lambda m: len(marks[m]))
                for mark, names in marks.items():
                    if mark != current and layer in names:
                        names.remove(layer)
                if layer not in marks[current]:
                    marks[current] = sorted(marks[current] + [layer])
                    filed += 1
        with open(path, 'w') as out:
            json.dump(lists, out, indent=1, sort_keys=True)
            out.write('\n')
        print(f'{body}: {filed} strips filed in the fitted lists; moves with no body there: {sorted(unfiled)}')


def keys(folders, keep):
    for body in ('male', 'female'):
        path = os.path.join(SPRITE, 'keys', f'keys-{body}.json')
        ours = json.load(open(path))
        for folder in folders:
            theirs = os.path.join(folder, f'keys-{body}.json')
            if os.path.exists(theirs):
                ours.update({n: v for n, v in json.load(open(theirs)).items() if kept_key(keep, n)})
        with open(path, 'w') as out:   # as fanout.py's merge writes them
            out.write('{\n' + ',\n'.join(f' {json.dumps(n)}: {json.dumps(ours[n], separators=(",", ":"))}'
                                         for n in sorted(ours)) + '\n}\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('work')
    parser.add_argument('tag', nargs='?')
    parser.add_argument('--jobs', default='', help="the figure jobs' folder names, as patterns (suit-*,arms-*)")
    parser.add_argument('--keep', default='', help='the layers to lay in, as patterns of their names (*lattice*)')
    args = parser.parse_args()
    work, keep = os.path.abspath(args.work), keeping(args.keep)
    if args.tag:
        fetch(work, args.tag)
    jobs = sorted(glob.glob(os.path.join(work, 'jobs', '*')))
    figures = figure_jobs(work, args.jobs)
    for folder in figures:
        cut(folder, keep)
    subprocess.run([sys.executable, '-I', os.path.join(REPO, 'tools', 'forge_publish.py'), 'figures', *figures],
                   check=True, cwd=REPO)
    for folder in jobs:
        if os.path.basename(folder) == 'firstperson':
            first_person(folder)
    fitted(keep)
    keys(figures, keep)


if __name__ == '__main__':
    main()
