"""The CC0 picks' files as the dungeon build takes them: each pick of content/dungeon/cc0.json fetched by its SHA-256
from a folder or from the mirror, checked against the manifest, and the members its modules use unpacked into a
folder of its own.

Plain Python, so the tests read it without Blender; a 7z needs py7zr, which only the build job installs.
"""
import io
import os
import sys
import zipfile

import cc0_mirror
import r2

ARCHIVES = ('zip', '7z')


def picks(manifest=None):
    """The manifest's picks by id, in its order."""
    listed = cc0_mirror.entries(manifest)
    return {entry['id']: entry for entry in listed if 'uses' in entry}


def fetched(entry, folder=None, fetch=r2.fetch):
    """A pick's bytes: from `folder`, where each file is named by its SHA-256 and extension, else from the mirror;
    checked against the manifest either way."""
    name = f"{entry['sha256']}.{cc0_mirror.extension(entry)}"
    if folder:
        path = os.path.join(folder, name)
        if not os.path.isfile(path):
            sys.exit(f"{entry['id']}: {path} is missing (--cc0 holds each pick named by its SHA-256)")
        with open(path, 'rb') as file:
            return cc0_mirror.checked(entry, file.read())
    return cc0_mirror.checked(entry, cc0_mirror.get(r2.PUBLIC + cc0_mirror.key_of(entry), fetch))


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
