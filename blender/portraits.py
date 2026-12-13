"""Re-cut three relief studies from public museum scans using Blender's BVH.
Run with blender -b --factory-startup --python-exit-code 1 -P blender/portraits.py.
Sources and attributions in README.md. Inputs stay in the local artist cache.
"""
from pathlib import Path
from math import pi, cos, sin
from mathutils.bvhtree import BVHTree
import bpy
import numpy as np
import hashlib, urllib.request, gzip, struct, zipfile, io

root = Path(__file__).resolve().parents[1]
cache = root / '.local/carvers'
cache.mkdir(parents=True, exist_ok=True)
archive = 'https://s3-eu-west-1.amazonaws.com/lincoln-3d-project/'
# Centre, inward depth, neck length, and anterior drift of the jaw vary with each sitter.
subjects = [
    ('Womans_Head', 'cbc66a40610e63bf19934032c0d9b6b4482eed49c8b66cd93858dec351286481',
     'https://threedscans.com/wp-content/uploads/2016/02/Womans_Head.stl.zip',
     .955,1.085,2.51,.087,.14),
    ('tennyson-bust-marble','45d3cde2491169b695eb095ef035a4c5adf3b96a926c413d29045834eb38413f',
     archive+'tennyson%2Bbust%2Bmarble%2B2.stl',1.026,.728,1.964,.021,.096),
    ('queen-margaret','ab60984e3497cab82dcef48073d007dc02bf23ffaad2f998ca6f64d0dd17b736',
     archive+'queen+margaret+LCNUG1927+656.stl',1.856,1.06,1.973,-.066,-.114),
]
N,H=224,155
data=bytearray(struct.pack('<HH',N,H))
bpy.ops.wm.read_factory_settings(use_empty=True)
for key,digest,url,x,z,height,drift,bend in subjects:
    path=cache/(key+'.stl')
    if not path.exists():
        source=urllib.request.urlopen(url,timeout=90).read()
        if url.endswith('.zip'):
            with zipfile.ZipFile(io.BytesIO(source)) as files:
                source=next(files.read(f) for f in files.namelist() if f.endswith(key+'.stl'))
        if hashlib.sha256(source).hexdigest()!=digest:
            raise ValueError(key)
        path.write_bytes(source)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
        raise ValueError(key)
    bpy.ops.wm.stl_import(filepath=str(path))
    tree=BVHTree.FromObject(bpy.context.object,bpy.context.evaluated_depsgraph_get())
    radii=np.empty((H+1,N),dtype='f4')
    for j in range(H+1):
        t=j/H
        y=.009+(1-t)*(height-.009)
        for k in range(N):
            # Put extra samples across the lips and the bridge of the nose.
            a=2*pi*k/N
            a-=.499*sin(a)
            u,v=sin(a),-cos(a)
            hit=tree.ray_cast((x+3*u+drift*(.5-t),y,z+3*v+bend*(.5-t)),(-u,0,-v),3)
            radii[j,k]=3-hit[3] if hit[0] is not None else 0.
    for j,row in enumerate(radii):
        ii=np.where(row>.001)[0]
        if ii.size!=N:
            row[:]=np.interp(np.arange(N),ii,row[ii],period=N) if ii.size else radii[max(0,j-1)]*.8
    # A very small return closes the crown at the last row.
    radii[-1]*=.01
    data.extend(np.rint(radii*16384).astype('<u2').tobytes())
    print(key,radii.shape,radii.max(),flush=True)
out=root/'public/atelier/portraits.sgz'
out.write_bytes(gzip.compress(data,compresslevel=9,mtime=0))
print('Relief profiles',out.stat().st_size)
