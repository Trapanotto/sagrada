"""Build the Cycles reference from the exact browser instance stream (Blender 4.5 LTS)."""
import bpy, json, os, math, numpy as np
from mathutils import Matrix, Vector
from pathlib import Path

root = Path(__file__).resolve().parents[1]
folder = root / '.local/comparison'
data = json.loads((folder / 'scene.json').read_text())
stream = (folder / 'scene.bin').read_bytes()
assert len(stream) == data['bytes']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = int(os.getenv('SAMPLES', '40'))
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 3
scene.cycles.transparent_max_bounces = 14
scene.cycles.use_denoising = True
scene.cycles.sample_clamp_indirect = 7
scene.cycles.seed = 71
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.use_persistent_data = True
if not os.getenv('CPU'):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for api in ['OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI']:
        try:
            prefs.compute_device_type = api
            prefs.refresh_devices()
            if not any(d.type == api for d in prefs.devices):
                continue
            for d in prefs.devices:
                d.use = d.type == api
            scene.cycles.device = 'GPU'
            print('Reference', api, flush=True)
            break
        except TypeError:
            pass

convert = Matrix.Rotation(math.pi / 2, 4, 'X')


def obj(name, mesh):
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    return ob


def array(span, t='<f4'):
    return np.frombuffer(stream, dtype=t, count=span[1], offset=span[0])


def photo(name):
    return bpy.data.images.load(str((folder if name.endswith('.png') else root / 'public/materials') / name), check_existing=True)


def material(key, d):
    mat = bpy.data.materials.new(d['name'] or 'Finish ' + key)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    new = nodes.new
    bs = nodes.get('Principled BSDF')
    output = nodes.get('Material Output')
    color = tuple(d['base']) + (1.,)
    bs.inputs['Metallic'].default_value = d.get('metal', 0)
    bs.inputs['Roughness'].default_value = d.get('rough', .83)
    coords = new('ShaderNodeTexCoord')
    coords.location = (-1290, 0)
    project = bool(d.get('scale') and not d.get('wrap')) or d['name'] == 'plaza'
    if project:
        world = new('ShaderNodeNewGeometry')
        world.location = (-1340, 150)
        unit = new('ShaderNodeVectorMath')
        unit.operation = 'SCALE'
        unit.inputs[3].default_value = 1 / d.get('scale', 2.18)
        unit.location = (-1100, 150)
        link(world.outputs['Position'], unit.inputs[0])
        vector = unit.outputs[0]
    else:
        vector = coords.outputs['UV']
        if d.get('scale'):
            scale = new('ShaderNodeVectorMath')
            scale.operation = 'SCALE'
            scale.inputs[3].default_value = 1 / d['scale']
            scale.location = (-1100, 0)
            link(vector, scale.inputs[0])
            vector = scale.outputs[0]

    def texture(prop, y):
        tex = new('ShaderNodeTexImage')
        tex.location = (-870, y)
        tex.image = photo(d[prop])
        if project:
            tex.projection = 'BOX'
            tex.projection_blend = .16
        if prop != 'surface':
            tex.image.colorspace_settings.name = 'Non-Color'
        if d['basic']:
            tex.extension = 'MIRROR'
        link(vector, tex.inputs['Vector'])
        return tex
    if d.get('normal'):
        normal = texture('normal', -520)
        bump = new('ShaderNodeNormalMap')
        bump.inputs['Strength'].default_value = d['strength'] * .62
        bump.location = (-460, -460)
        link(normal.outputs[0], bump.inputs['Color'])
        link(bump.outputs[0], bs.inputs['Normal'])
    if d.get('roughness'):
        rough = texture('roughness', -140)
        mult = new('ShaderNodeMath')
        mult.operation = 'MULTIPLY'
        mult.inputs[1].default_value = d.get('rough', 1)
        mult.location = (-480, -130)
        link(rough.outputs[0], mult.inputs[0])
        link(mult.outputs[0], bs.inputs['Roughness'])
    if d['basic']:
        em = new('ShaderNodeEmission')
        em.inputs['Color'].default_value = color
        if d['surface']:
            stain = texture('surface', 260)
            link(stain.outputs[0], em.inputs['Color'])
            em.inputs['Strength'].default_value = 2.2
            # Reflected stained glass radiance plus transmitted, coloured sunlight.
            through = new('ShaderNodeBsdfTransparent')
            link(stain.outputs[0], through.inputs[0])
            add = new('ShaderNodeAddShader')
            link(em.outputs[0], add.inputs[0])
            link(through.outputs[0], add.inputs[1])
            link(add.outputs[0], output.inputs[0])
        else:
            link(em.outputs[0], output.inputs[0])
        return mat
    if d.get('emission'):
        bs.inputs['Emission Color'].default_value = tuple(d['emission']) + (1.,)
        bs.inputs['Emission Strength'].default_value = 1.
    if d['surface']:
        img = texture('surface', 300)
        mix = new('ShaderNodeMixRGB')
        mix.location = (-540, 280)
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        mix.inputs[1].default_value = color
        link(img.outputs[0], mix.inputs[2])
        tint = mix.outputs[0]
        if d['cut']:
            test = new('ShaderNodeMath')
            test.operation = 'GREATER_THAN'
            test.inputs[1].default_value = d['cut']
            link(img.outputs[1], test.inputs[0])
            link(test.outputs[0], bs.inputs['Alpha'])
        if d['name'] in ('carved', 'familia', 'verdigris','honeyStone','chalkStone','dressed','copper','gilt') or d['name'].startswith('portal-'):
            attr = new('ShaderNodeAttribute')
            attr.attribute_name = 'pigment'
            attr.location = (-550, 560)
            more = new('ShaderNodeMixRGB')
            more.location = (-315, 320)
            more.blend_type = 'MULTIPLY'
            more.inputs[0].default_value = 1
            link(attr.outputs[0], more.inputs[1])
            link(tint, more.inputs[2])
            tint = more.outputs[0]
        link(tint, bs.inputs['Base Color'])
    elif d['name'] in ('leaf', 'neighbourhood','ceramic'):
        attr = new('ShaderNodeAttribute')
        attr.attribute_name = 'pigment'
        link(attr.outputs[0], bs.inputs['Base Color'])
    else:
        bs.inputs['Base Color'].default_value = color
    return mat


materials = {int(key): material(key, d) for key, d in data['materials'].items()}
scene.world = bpy.data.worlds.new('Barcelona')
scene.world.use_nodes = True
nodes = scene.world.node_tree.nodes
env = nodes.new('ShaderNodeTexEnvironment')
env.image = photo('sky.hdr')
env.location = (-600, 0)
bg = nodes.get('Background')
scene.world.node_tree.links.new(env.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = .43
sun = bpy.data.lights.new('Morning', 'SUN')
sun.energy = 5.7
sun.color = (1, .823, .615)
sun.angle = math.radians(.72)
lamp = obj('Morning', sun)
lamp.rotation_euler = (convert.to_3x3() @ Vector(data['sun'])).to_track_quat('Z', 'Y').to_euler()
lamp.location = (0, 60, 142)


def vectors(mesh, key, a):
    attr = mesh.attributes.new(name=key, type='FLOAT_VECTOR', domain='POINT')
    attr.data.foreach_set('vector', np.ascontiguousarray(a, dtype=np.float32).ravel())


def vertices(mesh, p):
    mesh.vertices.add(p.size // 3)
    mesh.vertices.foreach_set('co', np.ascontiguousarray(p, dtype=np.float32).ravel())


def build(key):
    d = data['meshes'][str(key)]
    mesh = bpy.data.meshes.new(d['name'] or 'Part ' + str(key))
    vertices(mesh, array(d['pos']))
    indices = array(d['indices'], '<i4') if d['indices'] else np.arange(len(mesh.vertices), dtype=np.int32)
    mesh.loops.add(len(indices))
    mesh.loops.foreach_set('vertex_index', indices)
    mesh.polygons.add(len(indices) // 3)
    mesh.polygons.foreach_set('loop_start', np.arange(0, len(indices), 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    mesh.polygons.foreach_set('use_smooth', np.ones(len(indices) // 3, dtype=bool))
    if d['normal']:
        mesh.normals_split_custom_set_from_vertices(array(d['normal']).reshape((-1, 3)))
    if d['uv']:
        uv = mesh.uv_layers.new(do_init=False)
        uv.data.foreach_set('uv', array(d['uv']).reshape((-1, 2))[indices].ravel())
    if d['color']:
        vectors(mesh, 'pigment', array(d['color']))
    else:
        vectors(mesh, 'pigment', np.ones((len(mesh.vertices),3), dtype=np.float32))
    mesh.materials.append(None)
    return mesh


meshes = {int(key): build(key) for key in data['meshes']}
print('Built meshes', len(meshes), flush=True)

# Keep every instance as a transform. One geometry node tree per instanced material and part.
source = bpy.data.collections.new('Originals')
scene.collection.children.link(source)
source.hide_render = True
source.hide_viewport = True
nodes_by_part = {}


def assign(ob, mat):
    ob.material_slots[0].link = 'OBJECT'
    ob.material_slots[0].material = materials[mat]


def nodes_for(part, mat):
    key = (part, mat)
    if key in nodes_by_part:
        return nodes_by_part[key]
    template = bpy.data.objects.new('Prototype ' + str(part), meshes[part])
    assign(template, mat)
    source.objects.link(template)
    tree = bpy.data.node_groups.new('Copies ' + str(part), 'GeometryNodeTree')
    tree.interface.new_socket(name='Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    tree.interface.new_socket(name='Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    new = tree.nodes.new
    link = tree.links.new
    points = new('NodeGroupInput')
    instances = new('GeometryNodeInstanceOnPoints')
    original = new('GeometryNodeObjectInfo')
    original.inputs['Object'].default_value = template
    output = new('NodeGroupOutput')
    points.location = (-500, 200)
    original.location = (-500, 0)
    link(points.outputs[0], instances.inputs['Points'])
    finish = new('GeometryNodeSetMaterial')
    finish.inputs['Material'].default_value = materials[mat]
    finish.location = (-240, 0)
    link(original.outputs['Geometry'], finish.inputs['Geometry'])
    link(finish.outputs['Geometry'], instances.inputs['Instance'])
    for i, name in enumerate(['Rotation', 'Scale']):
        attr = new('GeometryNodeInputNamedAttribute')
        attr.data_type = 'FLOAT_VECTOR'
        attr.inputs['Name'].default_value = name
        attr.location = (-450 + i * 230, -285)
        link(attr.outputs['Attribute'], instances.inputs[name])
    link(instances.outputs[0], output.inputs[0])
    output.location = (250, 0)
    nodes_by_part[key] = tree
    return tree


groups = []
for i, b in enumerate(data['batches']):
    transforms = array(b['instances']).reshape((-1, 4, 4)).transpose(0, 2, 1)
    mat = b['material']
    if len(transforms) > 1:
        pts = bpy.data.meshes.new('Transforms')
        vertices(pts, transforms[:, :3, 3])
        parts = [Matrix(matrix).decompose() for matrix in transforms]
        vectors(pts, 'Rotation', [tuple(q.to_euler('XYZ')) for _, q, s in parts])
        vectors(pts, 'Scale', [tuple(s) for _, q, s in parts])
        pts.update()
    for part in set(b['variants']):
        if len(transforms) == 1:
            batch = obj(meshes[part].name, meshes[part])
            assign(batch, mat)
            batch.matrix_world = convert @ Matrix(transforms[0])
        else:
            batch = obj('Cell ' + str(i), pts)
            batch.matrix_world = convert
            batch.modifiers.new('Instances', 'NODES').node_group = nodes_for(part, mat)
        groups.append((batch, part, b['variants']))
views = []
for d in data['cameras']:
    cam = bpy.data.cameras.new(d['id'])
    cam.sensor_fit = 'HORIZONTAL'
    cam.clip_start = .09
    cam.clip_end = 1100
    cam.lens = cam.sensor_width / (2 * 16 / 9 * math.tan(math.radians(d['fov']) / 2))
    camera = obj(d['id'], cam)
    camera.matrix_world = convert @ Matrix(np.array(d['matrix']).reshape((4, 4)).T)
    views.append(camera)


def shot(i):
    scene.camera = views[i]
    for ob, key, lods in groups:
        ob.hide_viewport = ob.hide_render = lods[i] != key
    scene.view_settings.exposure = [.1, .13, .39, 1.15, 1.28][i]
    scene.render.filepath = str(root / 'docs/vergleich' / (views[i].name + '-cycles.png'))


shot(0)
bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'Vergleich.blend'), compress=True)
for i, camera in enumerate(views):
    if os.getenv('SHOT') and camera.name not in os.getenv('SHOT').split(','):
        continue
    shot(i)
    bpy.ops.render.render(write_still=True)
    print('Rendered', camera.name, flush=True)

if os.getenv('PROBES'):
    import sys
    sys.path.insert(0, str(root / 'blender'))
    from irradiance import bake
    shot(2)
    bake(root, int(os.environ['PROBES']))
