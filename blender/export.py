"""Export evaluated geometry after editing the source in Blender. Transforms belong to the layout."""
import bpy, gzip, json, struct, numpy as np
from pathlib import Path
root = Path(__file__).resolve().parents[1]
groups = ('Archivolt', 'Palm', 'Reed', 'Tortuga')
mats = {key: bpy.data.materials[key] for key in ('limestone', 'shadow', 'chalk', 'bronze', 'shell')}
assert all(key in bpy.data.collections for key in groups)
(root / 'public/atelier').mkdir(exist_ok=True, parents=True)
deps = bpy.context.evaluated_depsgraph_get()
payload = bytearray()
items = []


def weather(samples):
    # Horizon of each vertex across the entire group, including adjacent materials.
    p = np.concatenate([xyz for xyz, _ in samples])
    d = p - p.mean(axis=0)
    exposure = np.zeros(len(p), dtype='f4')
    for i in range(24):
        phi = 2.39996323*i
        h = (i+.5)/17 - .437
        q = np.sqrt(1.-h*h)
        eye = np.array([np.cos(phi)*q, h, np.sin(phi)*q], 'f4')
        u = np.array([-np.sin(phi), 0, np.cos(phi)], 'f4')
        x, y, z = (d @ np.stack([u, np.cross(u, eye), eye], 1)).T
        scale = min(105., 920./max(np.ptp(x), np.ptp(y), .001))
        pos = np.rint((x-x.min())*scale).astype('i4') + 928*np.rint((y-y.min())*scale).astype('i4') + 930
        depth = np.full(928*928, -1000., dtype='f4')
        np.maximum.at(depth, pos, z)
        top = np.maximum.reduce([depth[pos+j] for j in (0, 1, -1, 928, -928)])
        exposure += np.clip((top-z-1.62/scale)*8., 0., 1.)/24.
    start = 0
    for xyz, index in samples:
        occlusion = exposure[start:start+len(xyz)]
        start += len(xyz)
        adj = index.reshape((-1, 3))
        neighbours = adj[:, [1,2,0]].reshape(-1)
        others = adj[:, [2,0,1]].reshape(-1)
        degree = np.maximum(1, np.bincount(index, minlength=len(xyz)))
        for i in range(5):
            total = np.bincount(index, weights=occlusion[neighbours]+occlusion[others], minlength=len(xyz))
            occlusion = .39*occlusion + .305*total/degree
        x, y, z = xyz.T
        # Local bedding and oxidised inclusions, in linear reflectance.
        seam = np.sin(y*7.9+x*1.87+z*.812+np.sin(x*4.1+y*1.7))
        grit = np.sin(17*x+y*3.2)*np.sin(z*14.6-y*11.32)
        iron = np.clip(.94*seam + .45*grit - .4, 0., 1.)
        tone = (1.061-.669*occlusion) * (1.+.062*grit+.049*seam)
        pigment = tone[:,None] * (1. - iron[:,None]*np.array([.028,.187,.321]))
        packed = np.ones((len(xyz), 4), dtype='u1')*255
        packed[:, :3] = np.clip(np.rint(pigment*204),0,255)
        payload.extend(xyz.tobytes())
        payload.extend(index.tobytes())
        payload.extend(packed.tobytes())
for c in bpy.data.collections:
    if c.name not in groups:
        continue
    samples = []
    for key in mats:
        positions = []
        indices = []
        offset = 0
        for ob in c.objects:
            if ob.type != 'MESH' or ob.hide_render:
                continue
            if ob.active_material != mats[key]:
                continue
            mesh = ob.evaluated_get(deps).data
            mesh.calc_loop_triangles()
            p = np.empty(len(mesh.vertices) * 3, dtype='<f4')
            ix = np.empty(len(mesh.loop_triangles) * 3, dtype='<u4')
            mesh.vertices.foreach_get('co', p)
            mesh.loop_triangles.foreach_get('vertices', ix)
            p = p.reshape((-1, 3))
            positions.append(p[:, [0, 2, 1]] * np.array([1, 1, -1], dtype='<f4'))
            indices.append(ix + offset)
            offset += len(p)
        if offset:
            index = np.concatenate(indices)
            items.append(dict(group=c.name, material=key, rgb=list(
                mats[key].diffuse_color[:3]), count=offset, indices=len(index)))
            samples.append((np.concatenate(positions), index))
    if samples:
        weather(samples)
header = json.dumps(dict(version=2, items=items)).encode()
header += b' ' * (-len(header) % 4)
with open(root / 'public/atelier/portal.sgz', 'wb') as fp:
    fp.write(gzip.compress(struct.pack('<I', len(header)) + header + payload, compresslevel=6, mtime=0))
print('Portal exported', sum(it['indices'] // 3 for it in items), 'triangles')
