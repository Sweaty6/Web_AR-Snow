import bpy,bmesh
bpy.ops.wm.open_mainfile(filepath='SnowGlobe.blend')
for o in bpy.data.objects:
    if 'snow_ground' in o.name or 'snow_path' in o.name:
        bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.reverse_faces(bm,faces=list(bm.faces));bm.to_mesh(o.data);bm.free();o.data.update()
bpy.ops.wm.save_as_mainfile(filepath='SnowGlobe.blend')
bpy.ops.export_scene.gltf(filepath='snowglobe.glb',export_format='GLB',export_apply=True,export_yup=True,export_materials='EXPORT',export_texcoords=False,export_normals=True,export_cameras=False,export_lights=False)
