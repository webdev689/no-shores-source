"""Reads the meshes of a COLLADA file (.dae), which Blender no longer imports: each node's geometry placed by its
node's transforms, z up, in metres, as faces of corner positions with each face's material name.

Plain Python, so the build reads a pick's COLLADA without an importer and the tests read it without Blender. Only
what the picks use: triangles, polylists and polygons, nodes placed by matrix, translate, rotate and scale.
"""
import math
import xml.etree.ElementTree as ElementTree

NS = '{http://www.collada.org/2005/11/COLLADASchema}'
IDENTITY = [[float(row == column) for column in range(4)] for row in range(4)]


def _tag(name):
    return f'{NS}{name}'


def _numbers(text):
    return [float(value) for value in (text or '').split()]


def _times(first, second):
    return [[sum(first[row][k] * second[k][column] for k in range(4)) for column in range(4)] for row in range(4)]


def _turn(axis, degrees):
    """The 4 × 4 rotation about a unit axis by degrees (Rodrigues)."""
    x, y, z = axis
    length = math.sqrt(x * x + y * y + z * z) or 1.0
    x, y, z = x / length, y / length, z / length
    cos, sin = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    rest = 1 - cos
    return [[cos + x * x * rest, x * y * rest - z * sin, x * z * rest + y * sin, 0],
            [y * x * rest + z * sin, cos + y * y * rest, y * z * rest - x * sin, 0],
            [z * x * rest - y * sin, z * y * rest + x * sin, cos + z * z * rest, 0], [0, 0, 0, 1]]


def _placement(node):
    """A node's own transform, its elements composed in the order they are written."""
    matrix = IDENTITY
    for element in node:
        values = _numbers(element.text)
        if element.tag == _tag('matrix'):
            step = [values[row * 4:row * 4 + 4] for row in range(4)]
        elif element.tag == _tag('translate'):
            step = [[1, 0, 0, values[0]], [0, 1, 0, values[1]], [0, 0, 1, values[2]], [0, 0, 0, 1]]
        elif element.tag == _tag('rotate'):
            step = _turn(values[:3], values[3])
        elif element.tag == _tag('scale'):
            step = [[values[0], 0, 0, 0], [0, values[1], 0, 0], [0, 0, values[2], 0], [0, 0, 0, 1]]
        else:
            continue
        matrix = _times(matrix, step)
    return matrix


def _positions(mesh):
    """A mesh's vertex positions, by its <vertices>' POSITION source and that source's accessor stride."""
    sources = {source.get('id'): source for source in mesh.iter(_tag('source'))}
    position = mesh.find(f"{_tag('vertices')}/{_tag('input')}[@semantic='POSITION']")
    source = sources[position.get('source').lstrip('#')]
    values = _numbers(source.find(_tag('float_array')).text)
    accessor = source.find(f"{_tag('technique_common')}/{_tag('accessor')}")
    stride = int(accessor.get('stride', 3)) if accessor is not None else 3
    return [tuple(values[at:at + 3]) for at in range(0, len(values) - 2, stride)]


def _faces(mesh):
    """Each face of a mesh as (its corners' vertex numbers, its material symbol)."""
    for primitive in mesh:
        kind = primitive.tag[len(NS):]
        if kind not in ('triangles', 'polylist', 'polygons'):
            continue
        inputs = primitive.findall(_tag('input'))
        width = max(int(item.get('offset', 0)) for item in inputs) + 1
        vertex = next(int(item.get('offset', 0)) for item in inputs if item.get('semantic') == 'VERTEX')
        symbol = primitive.get('material')
        if kind == 'polygons':
            rings = [[int(value) for value in (ring.text or '').split()] for ring in primitive.findall(_tag('p'))]
        else:
            flat = [int(value) for value in (primitive.findtext(_tag('p')) or '').split()]
            counts = ([3] * (len(flat) // (3 * width)) if kind == 'triangles'
                      else [int(value) for value in primitive.findtext(_tag('vcount')).split()])
            rings, at = [], 0
            for count in counts:
                rings.append(flat[at:at + count * width])
                at += count * width
        for ring in rings:
            yield [ring[corner * width + vertex] for corner in range(len(ring) // width)], symbol


def read(path):
    """The file's mesh nodes: [(node name, [(corner positions, material name), ...])], in the scene's order, each
    corner z up and in metres."""
    root = ElementTree.parse(path).getroot()
    meter = float(root.find(f"{_tag('asset')}/{_tag('unit')}").get('meter', 1)) \
        if root.find(f"{_tag('asset')}/{_tag('unit')}") is not None else 1.0
    up = (root.findtext(f"{_tag('asset')}/{_tag('up_axis')}") or 'Y_UP').strip()
    geometries = {item.get('id'): item.find(_tag('mesh')) for item in root.iter(_tag('geometry'))}
    materials = {item.get('id'): item.get('name') or item.get('id') for item in root.iter(_tag('material'))}
    found = []

    def visit(node, parent):
        matrix = _times(parent, _placement(node))
        for instance in node.findall(_tag('instance_geometry')):
            mesh = geometries.get(instance.get('url', '').lstrip('#'))
            if mesh is None:
                continue
            bound = {item.get('symbol'): materials.get(item.get('target', '').lstrip('#'), item.get('symbol'))
                     for item in instance.iter(_tag('instance_material'))}
            points = [_placed(matrix, point, meter, up) for point in _positions(mesh)]
            faces = [([points[index] for index in ring], bound.get(symbol, symbol)) for ring, symbol in _faces(mesh)]
            found.append((node.get('name') or node.get('id'), faces))
        for child in node.findall(_tag('node')):
            visit(child, matrix)

    for scene in root.iter(_tag('visual_scene')):
        for node in scene.findall(_tag('node')):
            visit(node, IDENTITY)
    return found


def _placed(matrix, point, meter, up):
    x, y, z = (sum(matrix[row][k] * value for k, value in enumerate((*point, 1.0))) * meter for row in range(3))
    # Y up turns to z up the way Blender's importer turned it: y becomes z, z becomes -y.
    return (x, -z, y) if up == 'Y_UP' else (x, y, z)
