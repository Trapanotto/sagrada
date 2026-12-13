"""Bake local sunlight shelter and pigmentation, then pack two levels per group."""
import bpy, struct, gzip, json
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
parts=[]
payload=bytearray()
deps=bpy.context.evaluated_depsgraph_get()

def extract(ob):
    obj=ob.evaluated_get(deps)
    mesh=obj.data
    mesh.calc_loop_triangles()
    pos=np.empty(len(mesh.vertices)*3,'f4')
    ix=np.empty(len(mesh.loop_triangles)*3,'i4')
    rgba=np.empty(len(mesh.vertices)*4,'f4')
    mesh.vertices.foreach_get('co',pos)
    mesh.loop_triangles.foreach_get('vertices',ix)
    mesh.color_attributes['Tint'].data.foreach_get('color',rgba)
    pos=pos.reshape(-1,3)[:,[0,2,1]]*np.array([1,1,-1],'f4')
    return pos,ix,rgba.reshape(-1,4)[:,:3]

def darken(data):
    xyz=np.concatenate([g[0] for g in data])
    dim=1024
    shadow=np.zeros(len(xyz),dtype='f4')
    for j in range(28):
        a=j*2.39996323
        y=(j+.5)/23.-.22
        r=np.sqrt(1-y*y)
        look=np.array([np.cos(a)*r,y,np.sin(a)*r],dtype='f4')
        u=np.array([-np.sin(a),0,np.cos(a)],'f4')
        view=np.stack((u,np.cross(u,look),look),1)
        x,h,z=(xyz@view).T
        scale=(dim-9)/max(np.ptp(x),np.ptp(h))
        cells=np.rint((x-x.min())*scale).astype('i4')+dim*np.rint((h-h.min())*scale).astype('i4')+dim*3+3
        depth=np.full(dim*dim,-100.,'f4')
        np.maximum.at(depth,cells,z)
        near=np.maximum.reduce([depth[cells+i] for i in (0,-1,1,-dim,dim)])
        shadow+=np.clip((near-z-.069)*3.2,0,1)/28.
    offset=0
    for p,idx,rgb in data:
        occ=shadow[offset:offset+len(p)]
        offset+=len(p)
        faces=idx.reshape(-1,3)
        degree=np.maximum(1,np.bincount(idx,minlength=len(p)))
        adj=faces[:,[1,2,0]].ravel()
        adj2=faces[:,[2,0,1]].ravel()
        for _ in range(3):
            occ=.42*occ+.29*np.bincount(idx,weights=occ[adj]+occ[adj2],minlength=len(p))/degree
        x,h,z=p.T
        wash=np.sin(x*2.59+z*1.303+h*.216)*np.sin(.546*h+np.sin(z*1.131))
        bed=np.clip((1.37-h)*.66,0,1)
        dirt=bed*.183+np.maximum(0,wash)*.088
        rgb*=(1.069-.716*occ[:,None])*(1.-dirt[:,None]*[.81,1.,1.31])

def pack(mesh):
    p,idx,rgb=mesh
    low=p.min(axis=0)
    span=np.maximum(.0001,np.ptp(p,axis=0))
    encoded=np.rint((p-low)/span*65535.).astype('<u2')
    # Remove faces collapsed by the final 16-bit coordinate encoding.
    triangles=idx.reshape(-1,3)
    points=encoded[triangles].astype(np.int64)
    area=np.cross(points[:,1]-points[:,0],points[:,2]-points[:,0])
    idx=triangles[np.any(area!=0,axis=1)].ravel()
    colors=np.clip(np.rint(rgb*195.),0,255).astype('u1')
    payload.extend(encoded.tobytes())
    payload.extend(colors.tobytes())
    payload.extend(b'\0'*(-len(payload)%4))
    payload.extend(idx.astype('<u4').tobytes())
    return dict(n=len(p),i=len(idx),origin=low.tolist(),extent=span.tolist())
for side in ['West','South']:
    objects=sorted((o for o in bpy.data.collections[side].objects if o.type=='MESH' and not o.hide_render),key=lambda ob:ob.name)
    data=[extract(ob) for ob in objects]
    darken(data)
    for ob,mesh in zip(objects,data):
        # Transmit baked colours through the collapse pass. Sharp face
        # boundaries are kept separate on the close mesh.
        tint=np.ones((len(mesh[0]),4),'f4')
        tint[:,:3]=mesh[2]
        if ob.modifiers:raise ValueError('Apply modelling modifiers before export')
        ob.data.color_attributes['Tint'].data.foreach_set('color',tint.ravel())
        weld=ob.modifiers.new('Weld edges at distance','WELD')
        weld.merge_threshold=.0012
        mod=ob.modifiers.new('Distance','DECIMATE')
        mod.ratio=.32 if ob['stone']=='lime' else .23
        mod.use_collapse_triangulate=True
    deps.update()
    for ob,mesh in zip(objects,data):
        far=extract(ob)
        print(ob.name,len(mesh[1])//3,len(far[1])//3,flush=True)
        parts.append(dict(side=side,part=ob['part'],stone=ob['stone'],high=pack(mesh),low=pack(far)))
header=json.dumps(dict(version=1,parts=parts)).encode()
header+=b' '*(-len(header)%4)
out=root/'public/atelier/fronts.sgz'
out.write_bytes(gzip.compress(struct.pack('<I',len(header))+header+payload,compresslevel=6,mtime=0))
print('Fronts',out.stat().st_size,'bytes',sum(p['high']['i']//3 for p in parts),'triangles')
