"""Mirrors the owner's CC0 picks to R2, so the dungeon build never depends on the sites they came from.

    python3 -I tools/dungeon/cc0_mirror.py

Each file content/dungeon/cc0.json names, a pick's or a texture's, is downloaded from its source, checked against the
manifest's SHA-256 and size, and put on R2 under dungeon/cc0/<its SHA-256>.<its extension> through tools/r2.py. One R2
already serves is not downloaded again. A file that comes other than the manifest says stops the run, naming it,
before anything after it is sent. Python's own library alone: the job that runs it holds the token and installs nothing.
"""
import hashlib
import json
import os
import re
import sys
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
# Run with -I, the script's own folder is not on the path: R2's door is one up, the contracts beside it.
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
import catalog  # noqa: E402
import r2  # noqa: E402

MANIFEST = os.path.join(catalog.CONTENT, 'cc0.json')
FOLDER = 'dungeon/cc0'


def entries(manifest=None):
    """Every file the manifest names: the picks', then the textures'."""
    if manifest is None:
        with open(MANIFEST) as file:
            manifest = json.load(file)
    return manifest['picks'] + manifest['textures']


def extension(entry):
    """The file's kind, from its name: zip, 7z, blend, obj, png, jpg."""
    return os.path.splitext(entry['file'])[1][1:].lower()


def key_of(entry):
    """Where R2 holds the file: by its hash, as r2.put names what it sends."""
    return f"{FOLDER}/{entry['sha256']}.{extension(entry)}"


def get(url, fetch):
    """The bytes a URL serves; else the run stops, naming it."""
    status, data = fetch('GET', url)
    if status != 200:
        sys.exit(f'{url} answered {status}: {data[:200]!r}')
    return data


def _itch_link(url, fetch):
    """A link that serves an itch.io upload for a minute: its page's form token posted to the upload's `file` URL, as
    the page's own Download button does for a pack its author gives free."""
    page = get(url.split('/file/')[0], fetch).decode('utf-8', 'replace')
    token = re.search(r'name="csrf_token" value="([^"]+)"', page)
    if token is None:
        sys.exit(f'{url}: its page holds no form token')
    form = urllib.parse.urlencode({'csrf_token': token.group(1)}).encode()
    status, answer = fetch('POST', f'{url}?source=game_download', form, 'application/x-www-form-urlencoded')
    link = json.loads(answer).get('url') if status == 200 else None
    if not link:
        sys.exit(f'{url} gave no download ({status}): {answer[:200]!r}')
    return link


def download(entry, fetch=r2.fetch):
    """A file's bytes from its source, checked against the manifest."""
    url = _itch_link(entry['url'], fetch) if entry.get('via') == 'itch' else entry['url']
    return checked(entry, get(url, fetch))


def checked(entry, data):
    """The bytes, if they are the file the manifest names; else the run stops, naming it."""
    found = hashlib.sha256(data).hexdigest()
    if (found, len(data)) != (entry['sha256'], entry['size']):
        sys.exit(f"{entry['id']}: {entry['url']} gave {len(data)} bytes of {found}, not the manifest's "
                 f"{entry['size']} of {entry['sha256']}")
    return data


def mirror(listed, fetch=r2.fetch, put=r2.put):
    """Puts each file on R2 that R2 does not already serve; gives the keys, in the manifest's order."""
    keys = []
    for entry in listed:
        key = key_of(entry)
        if fetch('HEAD', r2.PUBLIC + key)[0] != 200:
            sent = put(download(entry, fetch), FOLDER, extension(entry), r2.OCTET)
            if sent != key:
                sys.exit(f"{entry['id']}: R2 named it {sent}, not {key}")
        print(f"{entry['id']}: {key}", flush=True)
        keys.append(key)
    return keys


if __name__ == '__main__':
    found = mirror(entries())
    print(f'{len(found)} CC0 files on R2', flush=True)
