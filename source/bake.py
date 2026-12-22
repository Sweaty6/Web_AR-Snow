import bpy, math, struct, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath='SnowGlobe.blend')
objs=[o for o in bpy.data.objects if o.type=='MESH']
vs=[]; fs=[]
for o in objs:
    off=len(vs); vs.extend([v.co.copy() for v in o.data.vertices]);fs.extend([tuple(off+i for i in p.vertices) for p in o.data.polygons])
bvh=BVHTree.FromPolygons(vs,fs,all_triangles=False)
light=Vector((-5,-7,11)).normalized()
lamps=[((-1.67,-4.35,1.86),1.85),((1.25,-.78,1.86),1.75),((-2.39,3.75,1.86),1.65),((4.5,-2.8,1.86),1.7),((-1.05,1.2,1.45),2.1)]
verts=[];indices=[];colors=[]
for o in objs:
    name=o.name
    # Retain sharp architecture, lower tessellation of organic geometry.
    ratio=.43 if len(o.data.polygons)>140 else .9
    if 'pines' in name or 'snow_roof' in name or 'drift' in name:ratio=.33
    if 'logs' in name:ratio=.65
    if 'ground' in name:ratio=.7
    if len(o.data.polygons)>180:
        bpy.context.view_layer.objects.active=o
        mod=o.modifiers.new('Mobile_lod','DECIMATE');mod.ratio=ratio
        bpy.ops.object.modifier_apply(modifier=mod.name)
    me=o.data;me.calc_loop_triangles()
    off=len(verts);verts.extend((v.co.x,v.co.z,-v.co.y) for v in me.vertices)
    p=me.materials[0].node_tree.nodes.get('Principled BSDF');base=p.inputs['Base Color'].default_value[:3]; emission=p.inputs['Emission Color'].default_value[:3]; es=p.inputs['Emission Strength'].default_value
    for tri in me.loop_triangles:
        ids=tri.vertices;indices.extend(off+i for i in ids)
        coords=[me.vertices[i].co for i in ids];c=sum(coords,Vector())/3;n=tri.normal
        if n.length<.01:n=Vector((0,0,1))
        if tri.polygon_index<len(me.polygons) and me.polygons[tri.polygon_index].use_smooth:
            n=sum((me.vertices[i].normal for i in ids),Vector()).normalized()
        hemi=.5+.5*n.z; nd=max(0,n.dot(light)); sh=1.
        if nd>.02:
            hit=bvh.ray_cast(c+n*.045,light,40)
            if hit[0] is not None:sh=.56
        amb=[.18+.43*hemi,.28+.44*hemi,.40+.44*hemi]
        illum=[amb[i]+[.91,.99,1.16][i]*nd*.78*sh for i in range(3)]
        for pp,power in lamps:
            d=Vector(pp)-c;dd=d.length;fac=power*max(.18,n.dot(d.normalized()))/(1+dd*dd*1.8)
            for i,k in enumerate([1,.51,.18]):illum[i]+=k*fac
        color=[max(0,min(255,round((1-math.exp(-(base[i]*illum[i]+emission[i]*es*.72)*1.31))**(1/2.2)*255))) for i in range(3)]
        colors.append(color[0]|(color[1]<<8)|(color[2]<<16)|(255<<24))
with open('snowglobe-lod.bin','wb') as f:
    f.write(struct.pack('<II',len(verts),len(colors)))
    for v in verts:f.write(struct.pack('<fff',*v))
    f.write(struct.pack('<%dI'%len(indices),*indices))
    f.write(struct.pack('<%dI'%len(colors),*colors))
print('LOD',len(verts),len(colors))
