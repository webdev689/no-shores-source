"""Mirrors the owner's CC0 picks to R2, so the dungeon build never depends on the sites they came from.

    python3 -I tools/dungeon/cc0_mirror.py

Each file content/dungeon/cc0.json names is downloaded from its source and checked against its SHA-256 and size. A zip
the build reads goes up as its slim copy (only those members, checked against the copy's own hash), any other whole,
under dungeon/cc0/<SHA-256>.<extension> through tools/r2.py; one R2 serves is skipped. Anything else stops the run,
naming it. Python's own library alone: the job that runs it holds the token and installs nothing.
"""
import hashlib
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
# Run with -I, the script's own folder is not on the path: R2's door is one up, the contracts beside it.
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
import catalog  # noqa: E402
import r2  # noqa: E402

MANIFEST = os.path.join(catalog.CONTENT, 'cc0.json')
FOLDER = 'dungeon/cc0'
# r2.put sends an object in one request through Cloudflare's API, which takes 100 MB at most on most plans.
MOST_BYTES = 95_000_000
# A slim copy's every member dated alike, so its bytes are the same whenever and wherever it is made.
STAMP = (1980, 1, 1, 0, 0, 0)
# R2's public address limits a burst of requests (429), and can answer busy (5xx) or drop the line (0): seconds to
# wait before each try again, two and a half minutes in all.
WAITS = (10, 20, 40, 80)


def entries(manifest=None):
    """Every file the manifest names: the picks', then the textures'."""
    if manifest is None:
        with open(MANIFEST) as file:
            manifest = json.load(file)
    return manifest['picks'] + manifest['textures']


def extension(entry):
    """The file's kind, from its name: zip, 7z, blend, obj, png, jpg."""
    return os.path.splitext(entry['file'])[1][1:].lower()


def pinned(entry):
    """The SHA-256 and size of what R2 holds of a file: its slim copy's where it has one, else its own."""
    return entry.get('slim', entry)


def key_of(entry):
    """Where R2 holds the file: by its hash, as r2.put names what it sends."""
    return f"{FOLDER}/{pinned(entry)['sha256']}.{extension(entry)}"


def members(entry):
    """The members of a pick's archive the build reads, sorted: its modules' files."""
    return sorted({module['file'] for module in catalog.CC0_MODULES.values()
                   if module['pick'] == entry['id'] and module.get('file')})


def slim(entry, data):
    """A zip of only the members of a pick's zip the build reads: stored, sorted and dated alike."""
    kept = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(data)) as source, zipfile.ZipFile(kept, 'w') as copy:
        for name in members(entry):
            info = zipfile.ZipInfo(name, date_time=STAMP)
            info.create_system, info.external_attr = 3, 0o644 << 16
            copy.writestr(info, source.read(name))
    return kept.getvalue()


def asked(fetch, method, url, wait=time.sleep):
    """A request's status and bytes, asked again after each of WAITS while R2 says wait, is busy or does not answer."""
    status, data = fetch(method, url)
    for seconds in WAITS:
        if status not in (0, 429) and status < 500:
            break
        wait(seconds)
        status, data = fetch(method, url)
    return status, data


class HttpsOnly(urllib.request.HTTPRedirectHandler):
    """Follows a redirect only to another https link: a source's answer may name an ftp one, which reaches anywhere
    from the job that holds the token, past get()'s check of the first link."""

    def redirect_request(self, request, answer, code, message, headers, url):
        if urllib.parse.urlsplit(url).scheme != 'https':
            refusal = f'a redirect to {url}: not an https link'.encode()
            raise urllib.error.HTTPError(url, code, message, headers, io.BytesIO(refusal))
        return super().redirect_request(request, answer, code, message, headers, url)


def get(url, fetch):
    """The bytes a URL serves; else the run stops, naming it. Only an https link is asked: a forged answer's file or
    ftp link would read the runner's own files, or reach anywhere, in the job that holds the token."""
    if urllib.parse.urlsplit(url).scheme != 'https':
        sys.exit(f'{url}: not an https link')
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


def checked(entry, data, pin=None):
    """The bytes, if they are the file the manifest names (or `pin`, its slim copy's); else the run stops, naming it."""
    pin = pin or entry
    found = hashlib.sha256(data).hexdigest()
    if (found, len(data)) != (pin['sha256'], pin['size']):
        what = 'its slim copy' if pin is not entry else entry['url']
        sys.exit(f"{entry['id']}: {what} gave {len(data)} bytes of {found}, not the manifest's "
                 f"{pin['size']} of {pin['sha256']}")
    return data


def mirrored(entry, data):
    """What R2 holds of a downloaded file: its slim copy, checked, where it has one; else the file."""
    return checked(entry, slim(entry, data), entry['slim']) if 'slim' in entry else data


def mirror(listed, fetch=r2.fetch, put=r2.put, wait=time.sleep):
    """Puts each file on R2 that R2 does not already serve; gives the keys, in the manifest's order. Only a file R2
    answers it lacks is downloaded: a busy R2 that never answers stops the run, not sends every source a request."""
    keys = []
    for entry in listed:
        key, size = key_of(entry), pinned(entry)['size']
        if 'slim' in entry and entry['slim'].get('members') != members(entry):
            sys.exit(f"{entry['id']}: its slim copy holds {entry['slim'].get('members')}, the build reads "
                     f'{members(entry)}: slim it again and pin its hash, size and members')
        if size > MOST_BYTES:
            sys.exit(f"{entry['id']}: {size} bytes, over the {MOST_BYTES} R2 takes in one request: mirror a slim "
                     'copy of it (its "slim" in content/dungeon/cc0.json)')
        held = asked(fetch, 'HEAD', r2.PUBLIC + key, wait)[0]
        if held not in (200, 404):
            sys.exit(f'{r2.PUBLIC + key} answered {held}')
        if held == 404:
            sent = put(mirrored(entry, download(entry, fetch)), FOLDER, extension(entry), r2.OCTET)
            if sent != key:
                sys.exit(f"{entry['id']}: R2 named it {sent}, not {key}")
        print(f"{entry['id']}: {key}, {size} bytes", flush=True)
        keys.append(key)
    return keys


def main(listed=None, run=mirror):
    """Mirrors the manifest's files, every urllib request following a redirect only to another https link."""
    urllib.request.install_opener(urllib.request.build_opener(HttpsOnly))
    listed = entries() if listed is None else listed
    found = run(listed)
    print(f'{len(found)} CC0 files on R2, {sum(pinned(entry)["size"] for entry in listed)} bytes', flush=True)


if __name__ == '__main__':
    main()
