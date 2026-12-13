"""Build two indexed levels, pigment, cavity and a high-poly object-normal atlas.

    blender -b blender/Familia.blend -P blender/bake_family.py

One frontal chart per portrait. The map is depth gated in the renderer, so
side views and hidden surfaces retain their own geometry normals.
"""
import gzip, json, struct
from pathlib import Path
import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
deps = bpy.context.evaluated_depsgraph_get()
objects = sorted([ob for ob in bpy.context.scene.objects if ob.type == 'MESH' and not ob.hide_render],
                 key=lambda ob: ob.name)
size = 1024
charts = {}
atlas = []
levels = []
payload = bytearray()

def read(ob, normals=False):
    obj = ob.evaluated_get(deps)
    mesh = obj.data
    mesh.calc_loop_triangles()
    p = np.empty(3*len(mesh.vertices), 'f4')
    ix = np.empty(3*len(mesh.loop_triangles), 'i4')
    mesh.vertices.foreach_get('co', p)
    mesh.loop_triangles.foreach_get('vertices', ix)
    matrix = np.asarray(obj.matrix_world, 'f4')[[0, 2, 1]]
    matrix[2] *= -1
    p = p.reshape(-1, 3) @ matrix[:, :3].T + matrix[:, 3]
    if normals:
        n = np.empty(p.size, 'f4')
        mesh.vertices.foreach_get('normal', n)
        n = n.reshape(-1, 3) @ np.linalg.inv(matrix[:, :3])
        n /= np.maximum(1.e-7, np.linalg.norm(n, axis=1, keepdims=True))
        return p, ix.reshape(-1, 3), n
    return p, ix

def raster(ob):
    p, tri, n = read(ob, True)
    origin = p[:, :2].min(axis=0)
    scale = (size-8) / np.ptp(p[:, :2], axis=0)
    charts[ob.name] = (origin, scale, len(atlas))
    xy = (p[:, :2]-origin)*scale + 4
    # Sort triangles on bounding box area. Bound the scratch space even
    # when a large triangle bridges many texels across a flat cut.
    lo = np.ceil(xy[tri].min(axis=1)-.5).astype('i4')
    extent = np.floor(xy[tri].max(axis=1)-.5).astype('i4')-lo+1
    area = extent[:, 0]*extent[:, 1]
    buffer = np.zeros(size*size, 'u4')
    values = np.column_stack((p[:, 2], n))
    for exponent in range(21):
        span = 2**exponent
        ids = np.flatnonzero((area > span//2) & (area <= span))
        step = max(1, 393216//span)
        for start in range(0, len(ids), step):
            group = ids[start:start+step]
            j, k = np.nonzero(np.arange(span) < area[group, None])
            face = group[j]
            width = extent[face, 0]
            x = lo[face, 0] + k % width
            y = lo[face, 1] + k // width
            a, b, c = tri[face].T
            dx, dy = (xy[b]-xy[a]).T
            ex, ey = (xy[c]-xy[a]).T
            det = dx*ey-dy*ex
            r = x+.5-xy[a, 0]
            s = y+.5-xy[a, 1]
            safe = np.where(abs(det)<1.e-9, 1., det)
            u = (r*ey-s*ex)/safe
            v = (s*dx-r*dy)/safe
            good = (abs(det)>1.e-9) & (u>=0) & (v>=0) & (u+v<=1)
            a, b, c = a[good], b[good], c[good]
            uvw = values[a]+(values[b]-values[a])*u[good,None]+(values[c]-values[a])*v[good,None]
            z, nx, ny, nz = uvw.T
            q = np.sign(nz)*127./np.maximum(.001, np.sqrt(nx*nx+ny*ny+nz*nz))
            packed = (np.clip(np.rint((z+.6)*30000.),1,65535).astype('u4') << 16 |
                      np.rint(128.+nx*q).astype('u4') << 8 | np.rint(128.+ny*q).astype('u4'))
            np.maximum.at(buffer, y[good]*size+x[good], packed)
    buffer = buffer.reshape(size, size)
    depth = (buffer >> 16).astype('f4') / 30000.
    image = np.empty((size, size, 4), 'u1')
    image[:, :, 0] = (buffer >> 8) & 255
    image[:, :, 1] = buffer & 255
    image[:, :, 2] = np.clip(np.rint(depth*120.),0,255)
    # Concavity at three physical scales, rejecting unrelated silhouettes.
    cavity = np.zeros_like(depth)
    for radius in (2, 5, 13):
        for axis in (0,1):
            a, b = [np.roll(depth, direction*radius, axis) - depth for direction in (-1,1)]
            cavity += np.where(np.maximum(abs(a),abs(b))<.033,np.clip((a+b)*scale[1-axis]/radius,0,1),0)
    image[:, :, 3] = np.rint(255.-cavity*39.)
    image[buffer==0] = 0
    print(ob.name, len(tri), 'faces, chart coverage', np.count_nonzero(buffer), flush=True)
    atlas.append(image)

def weather(p, triangles, tint):
    # Sky visibility over 40 stratified directions, in the assembled pose.
    d = p-p.mean(axis=0)
    cover = np.zeros(len(p), 'f4')
    for i in range(40):
        a = i*2.39996323
        y = (i+.5)*.036-.44
        r = np.sqrt(1-y*y)
        eye = np.array([r*np.cos(a),y,r*np.sin(a)], 'f4')
        side = np.array([-np.sin(a),0,np.cos(a)], 'f4')
        x,h,z = (d @ np.stack((side,np.cross(eye,side),eye),1)).T
        scale = 499./max(np.ptp(x), np.ptp(h))
        slot = np.rint((x-x.min())*scale).astype('i4')+512*np.rint((h-h.min())*scale).astype('i4')+1026
        depth = np.full(512*512,-100,'f4')
        np.maximum.at(depth,slot,z)
        horizon = np.maximum.reduce([depth[slot+k] for k in (-1,0,1,512,-512)])
        cover += np.clip((horizon-z-.016)*19.,0,1)/40.
    # Preserve contacts at fingers, locks of hair, drapery and eyelids.
    ids = triangles.reshape(-1,3)
    a = ids[:,[1,2,0]].ravel()
    b = ids[:,[2,0,1]].ravel()
    degree = np.maximum(1,np.bincount(triangles,minlength=len(p)))
    for _ in range(4):
        cover = cover*.48 + .26*np.bincount(triangles,weights=cover[a]+cover[b],minlength=len(p))/degree
    x,h,z = p.T
    bedding = np.sin(12.4*h+1.4*x+np.sin(5.6*z-4*x))
    iron = np.clip(.61*bedding+.28*np.sin(x*28-h*11)+.25*np.cos(z*36+x*16)-.25,0,1)
    pigment = tint*(1.173-.927*cover)*(1.+.038*bedding)
    packed = np.empty((len(p),4),'u1')
    packed[:,:3] = np.clip(np.rint(180*pigment[:,None]*(1.-iron[:,None]*[.047,.204,.308])),0,255)
    packed[:,3] = np.rint(np.clip(cover,0,1)*255)
    return packed

high = sum(len(ob.evaluated_get(deps).data.polygons) for ob in objects)
for ob in objects:
    if 'source' in ob:
        raster(ob)
assert len(atlas)==3
for ob in objects:
    ob.modifiers.new('Runtime', 'DECIMATE')
for lod in [1., .142]:
    positions, indices, tones, coords = [], [], [], []
    offset = 0
    for ob in objects:
        mod = ob.modifiers[-1]
        mod.ratio = min(1.,max(34./max(1,len(ob.data.polygons)), ob.get('ratio', .147)*lod))
        mod.use_collapse_triangulate = True
    deps.update()
    for ob in objects:
        p, ix = read(ob)
        if not len(ix): continue
        positions.append(p)
        indices.append(ix+offset)
        tones.append(np.full(len(p),ob.get('tone',1.),'f4'))
        st = np.zeros((len(p),2),'<u2')
        if ob.name in charts:
            origin, scale, tile = charts[ob.name]
            uv = (p[:,:2]-origin)*scale+4
            uv[:,1] += tile*size
            st[:] = np.clip(np.rint(uv*[65535./size,65535./(size*len(atlas))]),1,65535)
        coords.append(st)
        offset += len(p)
    p = np.concatenate(positions)
    ix = np.concatenate(indices)
    color = weather(p,ix,np.concatenate(tones))
    levels.append(dict(count=len(p),indices=len(ix)))
    payload.extend(p.astype('<f4').tobytes())
    payload.extend(ix.astype('<u4').tobytes())
    payload.extend(color.tobytes())
    payload.extend(np.concatenate(coords).tobytes())
    print('Level',lod,levels[-1],flush=True)
payload.extend(np.concatenate(atlas).tobytes())
header = json.dumps(dict(version=1,levels=levels,width=size,height=size*len(atlas))).encode()
header += b' ' * (-len(header)%4)
dest = root/'public/atelier/familia.sgz'
dest.parent.mkdir(parents=True,exist_ok=True)
dest.write_bytes(gzip.compress(struct.pack('<I',len(header))+header+payload,compresslevel=6,mtime=0))
print('Familia', high, 'source polygons,',dest.stat().st_size,'bytes')
