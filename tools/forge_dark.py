"""The forge's check of a figures run's strips before forge_publish.py lays them in: a colour strip drawn dark while its
layer's idle strip is not is what a colour pass that failed on a runner draws."""
import io
import json
import os

# A colour strip is dark when no drawn texel has a channel this bright: a runner's failed colour pass drew 0 to 8 where
# the layer's idle strip spans 8 to 232.
DARK = 16


def brightest(data):
    """The brightest channel of any drawn texel of a strip (its PNG or WebP bytes), None when it draws none."""
    from PIL import Image

    picture = Image.open(io.BytesIO(data)).convert('RGBA')
    drawn = picture.getchannel('A').point(lambda a: 255 if a else 0)
    if drawn.getbbox() is None:
        return None
    lit = Image.composite(picture.convert('RGB'), Image.new('RGB', picture.size), drawn)
    return max(high for _low, high in lit.getextrema())


def dark_strips(drawn, art, manifest_path, published):
    """Each strip of `drawn` ((body, layer, move): its colour strip's path) drawn dark while its layer's idle strip is
    not: the idle strip from the same lay-in, else the studio's (under `art`), else, only for a dark strip, the one
    published (the manifest at `manifest_path`, read by `published`)."""
    found, packs, published_index = [], {}, []
    for (body, layer, anim), path in sorted(drawn.items()):
        if anim == 'idle':
            continue
        with open(path, 'rb') as file:
            light = brightest(file.read())
        if light is None or light >= DARK:   # a move the layer draws nothing in is not dark
            continue
        idle = drawn.get((body, layer, 'idle'), os.path.join(art, 'studio', 'forge', 'layers', body, f'{layer}_idle.png'))
        if os.path.exists(idle):
            with open(idle, 'rb') as file:
                data = file.read()
        else:
            if not published_index:
                with open(manifest_path) as file:
                    manifest = json.load(file)
                published_index[:] = [manifest, json.loads(published(manifest, manifest['index']))]
            manifest, index = published_index
            where = index['pictures'].get(f'forge/layers/{body}/{layer}_idle.png')
            if where is None:   # no idle strip anywhere to measure it by
                continue
            pack, offset, length = where[:3]
            if pack not in packs:
                packs[pack] = published(manifest, index['packs'][pack])
            data = packs[pack][offset:offset + length]
        if (brightest(data) or 0) >= DARK:
            found.append(f'{layer} in {anim} ({body})')
    return found
