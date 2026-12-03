"""The CC0 picks' files as the dungeon build takes them: each pick of content/dungeon/cc0.json as the mirror holds it
(a zip's slim copy), from a folder or the mirror, checked against the manifest, and the members its modules use
unpacked into a folder of its own.

Plain Python, so the tests read it without Blender; a 7z needs py7zr, which only the build job installs.
"""
import io
import os
import sys
import time
import zipfile

import cc0_mirror
import r2

ARCHIVES = ('zip', '7z')
# R2's public address limits a burst of downloads (429) and can answer busy (5xx): seconds to wait before each try
# again, two and a half minutes in all.
WAITS = (10, 20, 40, 80)


def picks(manifest=None):
    """The manifest's picks by id, in its order."""
    listed = cc0_mirror.entries(manifest)
    return {entry['id']: entry for entry in listed if 'uses' in entry}


def fetched(entry, folder=None, fetch=r2.fetch, wait=time.sleep):
    """A pick as the mirror holds it (its slim copy where it has one), checked against the manifest: from `folder`,
    where each is named as on the mirror, else from the mirror, then kept in `folder` for the next build."""
    key = cc0_mirror.key_of(entry)
    path = os.path.join(folder, os.path.basename(key)) if folder else None
    if path and os.path.isfile(path):
        with open(path, 'rb') as file:
            return cc0_mirror.checked(entry, file.read(), cc0_mirror.pinned(entry))
    status, data = fetch('GET', r2.PUBLIC + key)
    for seconds in WAITS:
        if status != 429 and status < 500:
            break
        wait(seconds)
        status, data = fetch('GET', r2.PUBLIC + key)
    if status == 404:
        sys.exit(f"{entry['id']}: {key} is not mirrored yet: the dungeon-modules workflow's mirror job puts it on R2, "
                 "and it needs the repository's CLOUDFLARE_TOKEN secret")
    if status != 200:
        sys.exit(f'{r2.PUBLIC + key} answered {status}: {data[:200]!r}')
    data = cc0_mirror.checked(entry, data, cc0_mirror.pinned(entry))
    if path:
        os.makedirs(folder, exist_ok=True)
        with open(path, 'wb') as file:
            file.write(data)
    return data


def unpacked(entry, data, members, into):
    """Writes the named members of a pick's archive, or the pick's own file for the member None, into `into`, a new
    folder; gives each member's path there."""
    os.makedirs(into)
    kind = cc0_mirror.extension(entry)
    named = [member for member in members if member is not None]
    if named and kind not in ARCHIVES:
        sys.exit(f"{entry['id']}: {entry['file']} is no archive, so it holds no {named[0]}")
    if kind == '7z' and named:
        import py7zr
        with py7zr.SevenZipFile(io.BytesIO(data)) as archive:
            archive.extract(path=into, targets=named)
    elif named:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            for member in named:
                if member in archive.namelist():
                    archive.extract(member, into)
    paths = {}
    for member in members:
        path = os.path.join(into, member if member is not None else entry['file'])
        if member is None:
            with open(path, 'wb') as file:
                file.write(data)
        elif not os.path.isfile(path):
            sys.exit(f"{entry['id']}: {entry['file']} holds no {member}")
        paths[member] = path
    return paths
