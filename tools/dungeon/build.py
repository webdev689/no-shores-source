"""Builds every dungeon style's modules in Blender, and the CC0 picks', checks each against its envelope, and writes
the packs.

    <python with bpy> -I tools/dungeon/build.py --out DIR [--style S ...] [--cc0 DIR] [--preview [flat]] [--pictures D]

Each style (all of kits.json's, the passages' and cc0, by default) is built (styles/<style>.py, or cc0_build.py over
the picks as the mirror holds them, kept in --cc0's folder for the next build) and checked (envelope.py). It writes
DIR/<style>.modules for each that passes, DIR/modules.blend, and with --preview DIR/previews/<sheet>.png by torchlight
in the pictures from --pictures (else painted by previewPictures.ts) or in flat parts. It fails listing every problem.
Point --out outside the repository: packs, models and renders are kept out of git.
"""
import argparse
import importlib
import math
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
# Run with -I, the script's own folder is not on the path: the kit and the styles sit beside it.
sys.path.insert(0, HERE)

import bpy  # noqa: E402

import catalog  # noqa: E402
import cc0_build  # noqa: E402
import cc0_files  # noqa: E402
import envelope  # noqa: E402
import export  # noqa: E402
import kit  # noqa: E402
import preview  # noqa: E402

WATER = catalog.PARTS.index('water')


def named(style, made):
    """The style's objects by module name, in the pack's order, and the problems with what build(kit) gave."""
    problems, found, seen = [], {}, {}
    if not isinstance(made, dict):
        return {}, [f'{style}: build(kit) gave {type(made).__name__}, not {{name: object}}']
    for key, item in made.items():
        module = f'{style}.{key}' if key in catalog.PIECES else key
        if module in found:
            problems.append(f'{module}: given twice (as {key!r} and by its other name): give it once')
        elif not isinstance(item, bpy.types.Object) or item.type != 'MESH':
            problems.append(f'{module}: {item!r} is not a mesh object')
        elif item.name in seen:
            problems.append(f'{module}: the same object as {seen[item.name]}: give each its own (kit.copy)')
        else:
            seen[item.name] = module
            found[module] = item
    required = catalog.required(style)
    problems += [f'{module}: missing' for module in required if module not in found]
    problems += [f'{module}: no module of {style} (kits.json, landmarks.json)' for module in found
                 if module not in required]
    return {module: found[module] for module in required if module in found}, problems


def tidy(collection, kept):
    """Removes what a style left in its collection besides its modules, saying what went."""
    left = [item for item in collection.objects if item not in kept]
    if left:
        print(f'{collection.name}: removed {len(left)} object(s) in no module: {", ".join(item.name for item in left)}')
    for item in left:
        bpy.data.objects.remove(item)


def build_style(style):
    """A style's modules, their triangles, and the problems with them."""
    collection = kit.start(style)
    made = importlib.import_module(f'styles.{style}').build(kit)
    modules, problems = named(style, made)
    tidy(collection, set(modules.values()))
    for module, item in modules.items():
        item.name = item.data.name = module
    depsgraph = bpy.context.evaluated_depsgraph_get()
    triangles = {}
    for module, item in modules.items():
        try:
            triangles[module] = export.gather(item, depsgraph)
        except ValueError as refusal:
            # The refusal names the object, which is named by its module.
            problems.append(str(refusal))
            continue
        water = [[corner[0] for corner in corners] for corners in triangles[module] if corners[0][3] == WATER]
        problems += envelope.problems(module, [[corner[0] for corner in corners] for corners in triangles[module]],
                                      water=water)
    return modules, triangles, problems


def build_cc0(folder):
    """The CC0 picks' modules (cc0_build.py), their triangles, and the problems with them."""
    modules, problems = cc0_build.build(folder)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    triangles = {}
    for module, item in modules.items():
        try:
            triangles[module] = export.gather(item, depsgraph)
        except ValueError as refusal:
            problems.append(str(refusal))
            continue
        problems += envelope.cc0_problems(module, catalog.CC0_MODULES[module],
                                          [[corner[0] for corner in corners] for corners in triangles[module]],
                                          [corners[0][3] for corners in triangles[module]])
    return modules, triangles, problems


def sheets_of(style, modules, kind):
    """The contact sheets a pack makes, each (its name, the style whose pictures it wears or None for flat parts, its
    modules): a passage piece wears the barrow's pictures, and a CC0 piece has a sheet in each style its pick fits."""
    worn = catalog.PASSAGE_PICTURES if style == catalog.PASSAGE else style
    if style != catalog.CC0 or kind == 'flat':
        return [(style, worn if kind == 'pictures' else None, modules)]
    picks = cc0_files.picks()
    fits = {module: picks[catalog.CC0_MODULES[module]['pick']]['styles'] for module in modules}
    return [(f'{style}.{each}', each, {module: item for module, item in modules.items() if each in fits[module]})
            for each in catalog.STYLES if any(each in found for found in fits.values())]


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--out', required=True, help='the folder to write into, outside the repository')
    parser.add_argument('--style', action='append', choices=[*catalog.PACKS, catalog.CC0],
                        help='a style, passage or cc0 (repeat for more)')
    parser.add_argument('--cc0', help='a folder of the CC0 picks as the mirror names them; one missing is fetched '
                        'and kept there')
    parser.add_argument('--preview', nargs='?', const='pictures', choices=['pictures', 'flat'],
                        help="render a contact sheet a style, in the game's pictures (the default) or flat parts")
    parser.add_argument('--pictures', help="previewPictures.ts's folder, for pictures of another climate or season")
    args = parser.parse_args()
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)
    styles = args.style or [*catalog.PACKS, catalog.CC0]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    problems, built = [], {}
    for style in styles:
        began = time.time()
        # A style that fails writes no pack, so an older one left in the folder would be published beside it.
        stale = os.path.join(out, f'{style}.modules')
        if os.path.exists(stale):
            os.remove(stale)
        modules, triangles, found = build_cc0(args.cc0) if style == catalog.CC0 else build_style(style)
        problems += found
        built[style] = (modules, triangles)
        if not found:
            data = export.pack(style, [(module, triangles[module]) for module in modules])
            with open(os.path.join(out, f'{style}.modules'), 'wb') as file:
                file.write(data)
            print(f'{style}: {len(modules)} modules, {sum(map(len, triangles.values()))} triangles, '
                  f'{len(data) / 1024:.0f} KiB ({time.time() - began:.1f} s)', flush=True)
        else:
            print(f'{style}: {len(found)} problem(s), no pack written', flush=True)
    preview.paint()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'modules.blend'), compress=True)
    if args.preview:
        folder = args.pictures or os.path.join(out, 'pictures')
        sheets = [sheet for style, (modules, _) in built.items() for sheet in sheets_of(style, modules, args.preview)]
        if args.preview == 'pictures' and not args.pictures:
            painter = ['node', os.path.join(HERE, 'previewPictures.ts'), folder]
            painted = dict.fromkeys(worn for _, worn, _ in sheets)
            subprocess.run(painter + [word for worn in painted for word in ('--style', worn)], check=True)
        # A CC0 piece's front is to the north and the sheets' camera stands south-east: each turns to show it.
        for item in built.get(catalog.CC0, ({}, {}))[0].values():
            item.rotation_euler.z = math.pi
        counts = {module: len(found) for _, triangles in built.values() for module, found in triangles.items()}
        for name, worn, modules in sheets:
            pictures = preview.read_pictures(os.path.join(folder, f'{worn}.pictures')) if worn else None
            path = preview.sheet(name, modules, counts, os.path.join(out, 'previews'), pictures)
            print(f'{name}: {path}', flush=True)
    if problems:
        sys.exit('\n'.join([f'{len(problems)} problem(s):'] + problems))


if __name__ == '__main__':
    main()
