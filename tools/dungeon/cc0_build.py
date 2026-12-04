"""Makes the CC0 pack's modules from the owner's picks: each module of content/dungeon/kits.json's `cc0` section out
of its pick's file (content/dungeon/cc0.json), in Blender.

A contract shapes its pick in this order: `objects` or `without`, `turn` (degrees counter-clockwise from above), `tilt`
([degrees its top falls north, then east]), `join` (a share of the width taken out at the middle, the cut bridged),
`keep` (a box of the bounds by fractions, x east, y south, z up), `cut` (a plane `at` fractions, removing the side
`toward` points to), `largest`, `breach` and `split`. Every module is cleaned, cut to its budget, turned outward, its
open pieces made thin solids, seated facing north, put in its parts, given UVs in metres and shaded (`flat`: flat
faces).
"""
import math
import os
import re
import shutil
import tempfile

import bmesh
import bpy
from mathutils import Matrix, Vector

import catalog
import cc0_dae
import cc0_files
import kit
import shapes

# Blender renames a datablock that meets another's name by a numbered suffix: a pick's material named 'floor', like
# the part, comes in as 'floor.001'.
SUFFIX = re.compile(r'\.\d{3}$')
# What an import brings: each kind is removed after its module is made, so the next import meets none of its names
# and no pick's text (a script) or font is saved into the published model.
KINDS = ('objects', 'meshes', 'materials', 'armatures', 'images', 'cameras', 'lights', 'collections', 'actions',
         'node_groups', 'textures', 'curves', 'worlds', 'libraries', 'texts', 'fonts')
# Doubles closer than this share of a piece's size merge.
MERGE = 1e-5
# How many times the budget's collapse is tried, each with a smaller share, before the piece is refused: many loose
# pieces (a chain's links) keep a least each that no share goes under.
TRIES = 8
# How thick an open piece (a sheet, a pane) is made, a share of its size: its two sides never meet, nor does it show.
SHEET = 0.002
# A heightmap's grid, cells a side, before the budget thins it.
RELIEF_CELLS = 160


def build(folder=None):
    """Every CC0 module as an object, {name: object} in kits.json's order, and the problems of those it could not make:
    each pick fetched once (from `folder`, by SHA-256, else the mirror) and the members its modules use unpacked into a
    scratch folder, removed after."""
    picks = cc0_files.picks()
    scratch = tempfile.mkdtemp(prefix='cc0-')
    try:
        members = {}
        for contract in catalog.CC0_MODULES.values():
            members.setdefault(contract['pick'], [])
            if contract.get('file') not in members[contract['pick']]:
                members[contract['pick']].append(contract.get('file'))
        files = {}
        for pick, wanted in members.items():
            data = cc0_files.fetched(picks[pick], folder)
            files[pick] = cc0_files.unpacked(picks[pick], data, wanted, os.path.join(scratch, pick))
        collection = kit.start(catalog.CC0)
        made, problems = {}, []
        for module, contract in catalog.CC0_MODULES.items():
            path = files[contract['pick']][contract.get('file')]
            try:
                made[module] = make(module, contract, picks[contract['pick']], path, collection)
            except ValueError as refusal:
                problems.append(str(refusal))
                continue
            print(f"{module}: {_triangles(made[module].data)} triangles of {contract['pick']}", flush=True)
        return made, problems
    finally:
        shutil.rmtree(scratch)


def _datablocks():
    return {kind: set(getattr(bpy.data, kind)) for kind in KINDS}


def _clear(before):
    """Removes every datablock an import brought."""
    brought = [block for kind in KINDS for block in getattr(bpy.data, kind) if block not in before[kind]]
    bpy.data.batch_remove(brought)


def _part(entry, name):
    """The part a source material wears: the pick's map's, else its default part."""
    found = entry.get('parts', {})
    if name is not None and name not in found:
        name = SUFFIX.sub('', name)
    return catalog.PARTS.index(found.get(name, entry['part']))


def _chosen(found, contract, what):
    """The (name, thing) pairs a contract's `objects` or `without` choose, refusing a name the file lacks."""
    names = [name for name, _ in found]
    for name in contract.get('objects', []) + contract.get('without', []):
        if name not in names:
            raise ValueError(f'{what} holds no {name!r}: it holds {", ".join(map(str, names))}')
    if 'objects' in contract:
        return [(name, thing) for name, thing in found if name in contract['objects']]
    return [(name, thing) for name, thing in found if name not in contract.get('without', [])]


def _imported(path):
    """The meshes a model file holds, [(name, object)], by the file's own names."""
    extension = os.path.splitext(path)[1].lower()
    if extension == '.blend':
        with bpy.data.libraries.load(path, link=False) as (source, target):
            names = list(source.objects)
            target.objects = list(names)
        objects = list(zip(names, target.objects))
        for _, item in objects:
            bpy.context.scene.collection.objects.link(item)
        return sorted(((name, item) for name, item in objects if item.type == 'MESH'), key=lambda pair: pair[0])
    before = set(bpy.data.objects)
    if extension == '.obj':
        bpy.ops.wm.obj_import(filepath=path)
    elif extension == '.fbx':
        bpy.ops.import_scene.fbx(filepath=path)
    elif extension in ('.gltf', '.glb'):
        bpy.ops.import_scene.gltf(filepath=path)
    else:
        raise ValueError(f'{path}: no importer for {extension}')
    return sorted(((item.name, item) for item in bpy.data.objects if item not in before and item.type == 'MESH'),
                  key=lambda pair: pair[0])


def _from_objects(bm, path, contract, entry):
    before = _datablocks()
    try:
        chosen = _chosen(_imported(path), contract, os.path.basename(path))
        depsgraph = bpy.context.evaluated_depsgraph_get()
        for _, item in chosen:
            parts = [_part(entry, slot.material.name if slot.material else None) for slot in item.material_slots]
            evaluated = item.evaluated_get(depsgraph)
            data = evaluated.to_mesh()
            data.transform(item.matrix_world)
            first = len(bm.faces)
            bm.from_mesh(data)
            bm.faces.ensure_lookup_table()
            for face in bm.faces[first:]:
                face.material_index = parts[min(face.material_index, len(parts) - 1)] if parts else _part(entry, None)
            evaluated.to_mesh_clear()
    finally:
        _clear(before)


def _from_collada(bm, path, contract, entry):
    nodes = [(name or f'node{number}', faces) for number, (name, faces) in enumerate(cc0_dae.read(path))]
    for _, faces in _chosen(nodes, contract, os.path.basename(path)):
        for corners, material in faces:
            if len(set(corners)) < 3:
                continue
            face = bm.faces.new([bm.verts.new(corner) for corner in corners])
            face.material_index = _part(entry, material)


def _from_heightmap(bm, path, contract, entry):
    """A relief raised from a heightmap's red: a slab `base` thick, its face toward the north raised up to `rise`
    more, both as fractions of its width; closed behind and round its edges."""
    base, rise = contract['heightmap']
    before = _datablocks()
    try:
        image = bpy.data.images.load(path)
        width, height = image.size
        pixels = [0.0] * (width * height * 4)
        image.pixels.foreach_get(pixels)
    finally:
        _clear(before)
    cells = RELIEF_CELLS
    across, up = width // cells, height // cells

    def raised(column, row):
        # Each grid point the mean of the pixels about it, so a point does not land on one pixel's noise; the points
        # spread over the whole picture, its last row and column on its far edges.
        x0, y0 = column * (width - across) // cells, row * (height - up) // cells
        values = [pixels[((y0 + dy) * width + x0 + dx) * 4] for dy in range(up) for dx in range(across)]
        return base + rise * sum(values) / len(values)

    part = _part(entry, None)
    front = [[bm.verts.new((column / cells, raised(column, row), row / cells)) for column in range(cells + 1)]
             for row in range(cells + 1)]
    ring = ([(0, column) for column in range(cells + 1)] + [(row, cells) for row in range(1, cells + 1)]
            + [(cells, column) for column in range(cells - 1, -1, -1)] + [(row, 0) for row in range(cells - 1, 0, -1)])
    # The back is one face on the edge's own points, so the sides and the back share every edge: a closed slab.
    back = {(row, column): bm.verts.new((column / cells, 0.0, row / cells)) for row, column in ring}
    faces = []
    for row in range(cells):
        for column in range(cells):
            faces.append([front[row][column], front[row + 1][column], front[row + 1][column + 1],
                          front[row][column + 1]])
    faces.append([back[point] for point in ring])
    for (row, column), (row_next, column_next) in zip(ring, ring[1:] + ring[:1]):
        faces.append([front[row][column], back[row, column], back[row_next, column_next],
                      front[row_next][column_next]])
    for face in faces:
        bm.faces.new(face).material_index = part
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-9)


def _bounds(bm):
    low = Vector([min(vertex.co[axis] for vertex in bm.verts) for axis in range(3)])
    high = Vector([max(vertex.co[axis] for vertex in bm.verts) for axis in range(3)])
    return low, high


def _at(bm, fractions):
    """A point of the bounds, by fractions in the dungeon's frame (y south), in Blender's (y north)."""
    low, high = _bounds(bm)
    x, y, z = fractions
    return Vector((low.x + x * (high.x - low.x), high.y - y * (high.y - low.y), low.z + z * (high.z - low.z)))


def _centre(face):
    return face.calc_center_median()


def _delete(bm, faces):
    bmesh.ops.delete(bm, geom=list(faces), context='FACES')


def _islands(bm):
    """The loose pieces, each its faces, the biggest first (ties by where they lie, so the order holds)."""
    seen, found = set(), []
    bm.faces.index_update()
    bm.faces.ensure_lookup_table()
    for face in bm.faces:
        if face.index in seen:
            continue
        stack, members = [face], []
        seen.add(face.index)
        while stack:
            here = stack.pop()
            members.append(here)
            for edge in here.edges:
                for other in edge.link_faces:
                    if other.index not in seen:
                        seen.add(other.index)
                        stack.append(other)
        found.append(members)
    return sorted(found, key=lambda members: (-len(members), min(face.index for face in members)))


def _outward(bm):
    """Turns over each loose piece whose faces enclose less than nothing about its own middle: Blender's guess at
    outward fails on an open sheet (a rock arch's skin, a lantern's pane), which only its volume orients. Each face
    is cut into the triangles the pack will hold, so a hollow-sided face counts as the envelope counts it."""
    islands = _islands(bm)
    triangles = {}
    for loops in bm.calc_loop_triangles():
        triangles.setdefault(loops[0].face.index, []).append([loop.vert.co for loop in loops])
    for island in islands:
        corners = [vertex.co for face in island for vertex in face.verts]
        middle = (Vector([min(axis) for axis in zip(*corners)]) + Vector([max(axis) for axis in zip(*corners)])) / 2
        volume = 0.0
        for face in island:
            for a, b, c in triangles[face.index]:
                volume += (a - middle).dot((b - middle).cross(c - middle))
        if volume < 0:
            bmesh.ops.reverse_faces(bm, faces=island)


def _cut(bm, cut, part):
    """Cuts the piece by a plane, removing the side `toward` points to, and closes the cut in `part`."""
    x, y, z = cut['toward']
    normal = Vector((x, -y, z)).normalized()
    made = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6,
                                  plane_co=_at(bm, cut['at']), plane_no=normal, clear_outer=True)
    edges = [edge for edge in made['geom_cut'] if isinstance(edge, bmesh.types.BMEdge) and edge.is_valid
             and edge.is_boundary]
    if edges:
        filled = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges, normal=normal)
        for face in filled['geom']:
            if isinstance(face, bmesh.types.BMFace):
                face.material_index = part


def _breach(bm, breach):
    """Opens a ragged hole in the faces of the piece's north half: an ellipse about a point of its length and height,
    its edge wavering by a fixed pattern, so the hole is the same every build."""
    low, high = _bounds(bm)
    (along, up), (wide, tall) = breach['at'], breach['radius']
    centre_x, centre_z = low.x + along * (high.x - low.x), low.z + up * (high.z - low.z)
    reach_x, reach_z = wide * (high.x - low.x), tall * (high.z - low.z)
    middle = (low.y + high.y) / 2
    gone = []
    for face in bm.faces:
        centre = _centre(face)
        across, rise = (centre.x - centre_x) / reach_x, (centre.z - centre_z) / reach_z
        edge = 1 + 0.22 * math.sin(9 * across + 4 * rise) * math.cos(6 * rise - 3 * across)
        if centre.y > middle and across * across + rise * rise < edge * edge:
            gone.append(face)
    _delete(bm, gone)


def _join(bm, share):
    """Takes out the middle `share` of the width, east to west, and bridges the two cut edges: two halves that taper
    to meet at a point (a rock arch's horns) become one piece, as deep where they join as where they were cut."""
    low, high = _bounds(bm)
    middle, half = (low.x + high.x) / 2, share * (high.x - low.x) / 2
    for x in (middle - half, middle + half):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6, plane_co=(x, 0, 0),
                               plane_no=(1, 0, 0))
    _delete(bm, [face for face in bm.faces if abs(_centre(face).x - middle) < half])
    near = (high.x - low.x) * MERGE
    bmesh.ops.bridge_loops(bm, edges=[edge for edge in bm.edges if edge.is_boundary and
                                      all(abs(abs(vertex.co.x - middle) - half) < near for vertex in edge.verts)])


def _shape(bm, contract, module):
    """The contract's turns and cuts, then the clean, in the order the module's docstring gives; a contract that cuts
    `module` to nothing is refused, naming it."""
    first = catalog.PARTS.index(contract['parts'][0])
    if 'turn' in contract:
        bmesh.ops.rotate(bm, verts=bm.verts[:], cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.radians(contract['turn']), 3, 'Z'))
    if 'tilt' in contract:
        north, east = contract['tilt']
        # Blender's y is north: the top falls north by turning about x the other way.
        turn = Matrix.Rotation(math.radians(east), 3, 'Y') @ Matrix.Rotation(math.radians(-north), 3, 'X')
        bmesh.ops.rotate(bm, verts=bm.verts[:], cent=(0, 0, 0), matrix=turn)
    if 'join' in contract:
        _join(bm, contract['join'])
    low, high = _bounds(bm)
    size = max(high - low)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=size * MERGE)
    if 'keep' in contract:
        corners = [_at(bm, corner) for corner in contract['keep']]
        least = [min(corner[axis] for corner in corners) for axis in range(3)]
        most = [max(corner[axis] for corner in corners) for axis in range(3)]
        _delete(bm, [face for face in bm.faces
                     if not all(least[axis] <= _centre(face)[axis] <= most[axis] for axis in range(3))])
    if 'cut' in contract:
        _cut(bm, contract['cut'], first)
    if 'largest' in contract:
        _delete(bm, [face for island in _islands(bm)[contract['largest']:] for face in island])
    if 'breach' in contract:
        _breach(bm, contract['breach'])
    bmesh.ops.dissolve_degenerate(bm, dist=size * MERGE, edges=bm.edges[:])
    bmesh.ops.delete(bm, geom=[edge for edge in bm.edges if not edge.link_faces], context='EDGES')
    bmesh.ops.delete(bm, geom=[vertex for vertex in bm.verts if not vertex.link_faces], context='VERTS')
    if not bm.faces:
        raise ValueError(f'{module}: its keep, cut, largest or breach leaves no face')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if 'split' in contract:
        low, high = _bounds(bm)
        above = low.z + contract['split']['above'] * (high.z - low.z)
        part = catalog.PARTS.index(contract['split']['part'])
        for face in bm.faces:
            if _centre(face).z > above:
                face.material_index = part


def _triangles(data):
    return sum(len(polygon.vertices) - 2 for polygon in data.polygons)


def _open(bm):
    """The loose pieces with an open edge: a sheet, a pane, a box with no lid."""
    return [island for island in _islands(bm) if any(edge.is_boundary for face in island for edge in face.edges)]


def _backed_triangles(data):
    """A mesh's triangles once its open pieces are made solid (_back)."""
    bm = bmesh.new()
    bm.from_mesh(data)
    _back(bm)
    count = sum(len(face.verts) - 2 for face in bm.faces)
    bm.free()
    return count


def _back(bm):
    """Makes each open piece a thin solid, SHEET of its size thick: its faces again behind it on points of their own,
    wound the other way, and its open edges closed between the two. The page draws only a face's front, so a sheet
    would vanish seen from behind, and a back on the front's own points would fight it wherever both are lit."""
    # Triangles first: a bent quad's back would be cut along its other diagonal and cross its front.
    bmesh.ops.triangulate(bm, faces=[face for island in _open(bm) for face in island])
    seen = set()
    for face in [face for island in _open(bm) for face in island]:
        if frozenset(face.verts) in seen:
            # A face on another's corners (the pick's own, or a folded quad's) goes: its back would be the other's.
            bm.faces.remove(face)
        else:
            seen.add(frozenset(face.verts))
    bm.normal_update()
    for island in _open(bm):
        corners = [vertex.co for face in island for vertex in face.verts]
        depth = SHEET * max(max(axis) - min(axis) for axis in zip(*corners))
        # Each point goes back along its own piece's faces only: a point another piece touches is not bent by it.
        behind = {}
        for face in island:
            for vertex in face.verts:
                behind[vertex] = behind.get(vertex, Vector()) + face.normal
        copies = {vertex: bm.verts.new(vertex.co - way.normalized() * depth) for vertex, way in behind.items()}
        for face in island:
            bm.faces.new([copies[vertex] for vertex in reversed(face.verts)]).material_index = face.material_index
            for loop in face.loops:
                if loop.edge.is_boundary:
                    a, b = loop.vert, loop.link_loop_next.vert
                    bm.faces.new([b, a, copies[a], copies[b]]).material_index = face.material_index


def _budget(item, budget):
    """Thins an object's mesh to at most `budget` triangles, its open pieces made solid (_back), by collapsing edges,
    trying a smaller share each time the last left too many."""
    count = _backed_triangles(item.data)
    share = budget / count
    for _ in range(TRIES):
        if count <= budget:
            return
        modifier = item.modifiers.new('budget', 'DECIMATE')
        modifier.ratio = share * 0.97
        evaluated = item.evaluated_get(bpy.context.evaluated_depsgraph_get())
        data = bpy.data.meshes.new_from_object(evaluated)
        item.modifiers.remove(modifier)
        count = _backed_triangles(data)
        if count <= budget:
            old, item.data = item.data, data
            data.name = old.name
            bpy.data.meshes.remove(old)
        else:
            bpy.data.meshes.remove(data)
            share *= budget / count
    if count > budget:
        raise ValueError(f'{item.name}: {count} triangles after {TRIES} tries, over its budget of {budget}')


def _seat(data, size):
    """Scales a mesh whole to the largest that fits `size`, its foot on z 0 and its middle on x 0, y 0."""
    low = Vector([min(vertex.co[axis] for vertex in data.vertices) for axis in range(3)])
    high = Vector([max(vertex.co[axis] for vertex in data.vertices) for axis in range(3)])
    scale = min(size[axis] / (high[axis] - low[axis]) for axis in range(3) if high[axis] > low[axis])
    data.transform(Matrix.Scale(scale, 4) @ Matrix.Translation((-(low.x + high.x) / 2, -(low.y + high.y) / 2, -low.z)))


def _paint(data):
    """Gives a mesh UVs in metres: each face laid on the plane of its normal's main axis, as the kit lays a flat face,
    so the faces turned one way share one unbroken projection."""
    for layer in list(data.uv_layers):
        data.uv_layers.remove(layer)
    layer = data.uv_layers.new(name=kit.UV_LAYER)
    for polygon in data.polygons:
        normal = (polygon.normal.x, -polygon.normal.y, polygon.normal.z)
        axis = max(range(3), key=lambda each: abs(normal[each]))
        snapped = tuple(math.copysign(1.0, normal[each]) if each == axis else 0.0 for each in range(3))
        for loop_index in polygon.loop_indices:
            x, y, z = data.vertices[data.loops[loop_index].vertex_index].co
            layer.data[loop_index].uv = shapes.planar_uvs([(x, -y, z)], snapped)[0]


def make(module, contract, entry, path, collection):
    """One module's object, in `collection`, from its pick's unpacked file."""
    bm = bmesh.new()
    try:
        if 'heightmap' in contract:
            _from_heightmap(bm, path, contract, entry)
        elif path.lower().endswith('.dae'):
            _from_collada(bm, path, contract, entry)
        else:
            _from_objects(bm, path, contract, entry)
        if not bm.faces:
            raise ValueError(f'{module}: {os.path.basename(path)} gave no faces')
        _shape(bm, contract, module)
        data = bpy.data.meshes.new(module)
        # A slot for every part, in the parts' order, before the faces come: Blender keeps no index past the slots.
        for part in catalog.PARTS:
            data.materials.append(bpy.data.materials.get(part) or bpy.data.materials.new(part))
        bm.to_mesh(data)
    finally:
        bm.free()
    item = bpy.data.objects.new(module, data)
    collection.objects.link(item)
    _budget(item, contract['budget'])
    # After the collapse, which can turn an open sheet over.
    bm = bmesh.new()
    bm.from_mesh(item.data)
    _outward(bm)
    _back(bm)
    # A point in no face, drawn nowhere, would set where the piece is seated.
    bmesh.ops.delete(bm, geom=[vertex for vertex in bm.verts if not vertex.link_faces], context='VERTS')
    bm.to_mesh(item.data)
    bm.free()
    _seat(item.data, contract['size'])
    _paint(item.data)
    return kit.shade(item, None if contract.get('flat') else 35.0)
