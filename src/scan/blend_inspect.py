"""Run by Lexicon inside Blender: describes a .blend and writes a GLB preview of it. Never saves the .blend."""
import bpy, json, os, sys
out_json, out_glb = sys.argv[sys.argv.index('--') + 1:][:2]
D = bpy.data; S = bpy.context.scene; info = {}
deps = bpy.context.evaluated_depsgraph_get(); tris = verts = 0; objs = []
for o in S.objects:
    e = {'name': o.name, 'type': o.type.title(), 'hidden': bool(o.hide_render)}
    if o.type in {'MESH', 'CURVE', 'SURFACE', 'FONT', 'META'} and not o.hide_render:
        try:
            ev = o.evaluated_get(deps); m = ev.to_mesh(); m.calc_loop_triangles(); e['tris'] = len(m.loop_triangles); tris += e['tris']; verts += len(m.vertices); ev.to_mesh_clear()
        except Exception as x: e['error'] = str(x)[:120]
    if o.modifiers: e['modifiers'] = [m.type.title().replace('_', ' ') for m in o.modifiers]
    objs.append(e)
info.update(tris=tris, verts=verts, objects=len(objs), parts=[{'name': o['name'], 'tris': o.get('tris', 0), 'materials': [], 'type': o['type'], 'modifiers': o.get('modifiers')} for o in objs if o.get('tris') or o['type'] in ('Armature',)][:600],
    names=[o['name'] for o in objs] + [m.name for m in D.materials], materialNames=[m.name for m in D.materials if m.users][:300], collections=[c.name for c in D.collections][:100],
    images=[{'name': i.name, 'width': i.size[0], 'height': i.size[1], 'packed': bool(i.packed_file), 'path': bpy.path.abspath(i.filepath) if i.filepath else None, 'missing': bool(i.filepath and not i.packed_file and i.source == 'FILE' and not os.path.exists(bpy.path.abspath(i.filepath)))} for i in D.images if i.type != 'RENDER_RESULT'][:300],
    actions=[a.name for a in D.actions][:50], blender='.'.join(map(str, D.version)), cameras=len(D.cameras), lights=len(D.lights))
json.dump(info, open(out_json, 'w', encoding='utf8'))
try:
    args = dict(filepath=out_glb, export_format='GLB', export_apply=True, use_renderable=True, export_cameras=False, export_lights=False, export_yup=True, export_image_format='WEBP', export_image_quality=80)
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys(); bpy.ops.export_scene.gltf(**{k: v for k, v in args.items() if k in known})
except Exception as x: info['exportError'] = str(x)[:300]
if not os.path.exists(out_glb): info.setdefault('exportError', 'Blender could not export a preview')
json.dump(info, open(out_json, 'w', encoding='utf8'))
