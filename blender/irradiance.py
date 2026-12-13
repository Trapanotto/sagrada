"""Sample six cosine lobes per point with Cycles. Called by cycles.py after the image export."""
import bpy, numpy as np, gzip, struct, json
from pathlib import Path


def bake(root, samples=48):
    scene = bpy.context.scene
    scene.render.use_persistent_data = False
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    # Sun follows the visitor's clock in WebGL. Capture the static sky, glazing and bounced light only.
    for ob in scene.objects:
        if ob.type == 'LIGHT' and ob.data.type == 'SUN':
            ob.hide_render = True
    size = (52, 16, 48)
    nx, ny, nz = size
    start = (-35, 0.36, -91)
    step = (2., 2., 2.)
    z, y, x = np.indices((nz, ny, nx), dtype=np.float32)
    centers = np.stack([x, y, z], axis=-1).reshape(-1, 3) * step + start
    # face index order +X, -X, +Y, -Y, +Z, -Z in the runtime coordinate system
    normals = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]])
    u = np.roll(normals, 1, axis=1)
    v = np.cross(normals, u)
    width = nx * ny
    height = nz * 6
    corners = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]])
    offsets = (u[:, None, :] * corners[None, :, 0, None] + v[:, None, :] * corners[None, :, 1, None]) * .018
    points = centers[None, :, None, :] + offsets[:, None, :, :]
    points = points.reshape(-1, 3)[:, [0, 2, 1]] * [1, -1, 1]
    mesh = bpy.data.meshes.new('Irradiance samples')
    mesh.vertices.add(len(points))
    mesh.vertices.foreach_set('co', points.astype(np.float32).ravel())
    mesh.loops.add(len(points))
    mesh.loops.foreach_set('vertex_index', np.arange(len(points), dtype=np.int32))
    mesh.polygons.add(width * height)
    mesh.polygons.foreach_set('loop_start', np.arange(0, len(points), 4, dtype=np.int32))
    mesh.update(calc_edges=True)
    layer = mesh.uv_layers.new(do_init=False)
    j, i = np.indices((height, width))
    uv = (np.stack([i, j], axis=-1).reshape(-1, 1, 2) + .5 + .47 * corners) / [width, height]
    layer.data.foreach_set('uv', uv.astype(np.float32).ravel())
    ob = bpy.data.objects.new('Sensors', mesh)
    scene.collection.objects.link(ob)
    ob.visible_diffuse = ob.visible_glossy = ob.visible_shadow = ob.visible_transmission = False
    mat = bpy.data.materials.new('Receiver')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    diffuse = nodes.new('ShaderNodeBsdfDiffuse')
    diffuse.inputs[0].default_value = (1, 1, 1, 1)
    mat.node_tree.links.new(diffuse.outputs[0], nodes.get('Material Output').inputs[0])
    image = bpy.data.images.new('Daylight', width, height, alpha=False, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    nodes.active = tex
    mesh.materials.append(mat)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    print('Sampling', len(centers), 'points', samples, 'rays per lobe', flush=True)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    values = pixels.reshape(6, nz, ny, nx, 4)
    print('Field percentiles', np.percentile(values[..., :3], [0, 10, 25, 50, 75, 90, 99, 100]), flush=True)
    print('Interior', values[:, 15, 3, 17, :3], flush=True)
    print('Exterior', values[:, 15, 3, 43, :3], flush=True)
    assert np.all(np.isfinite(values)) and np.mean(values[..., :3]) > 1.e-4
    # Clip Monte Carlo outliers, quantize after a square-root transfer for the shaded range.
    rgb = np.round(255 * np.sqrt(np.clip(values[..., :3] / 1.6, 0, 1))).astype('u1')
    header = json.dumps(dict(size=size, start=start, step=step, peak=1.6, samples=samples)).encode()
    buf = struct.pack('<I', len(header)) + header + rgb.tobytes()
    (root / 'public/atelier/indirect.sgz').write_bytes(gzip.compress(buf, mtime=0))
