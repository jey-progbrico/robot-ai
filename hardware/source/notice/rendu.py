# Notice illustrée, étape 2. blender -b --factory-startup -P rendu.py -- module_des_vues vue1,vue2,... : rend chaque vue (image + identifiants + normales + reperes)
import bpy,sys,os,json,math,time,numpy as np
from mathutils import Vector,Matrix
from bpy_extras.object_utils import world_to_camera_view as w2c
ICI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ICI)
arg=sys.argv[sys.argv.index('--')+1:]; import importlib; V=importlib.import_module(arg[0]); want=arg[1].split(',') if len(arg)>1 and arg[1]!='tout' else list(V.VUES); OUT=os.path.join(ICI,arg[2] if len(arg)>2 else 'out'); os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
Z=dict(np.load(ICI+'/pieces.npz'))
def mat(n,rgb,rough=.55,metal=0,emit=0,alpha=1):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*rgb,1); b.inputs['Emission Strength'].default_value=emit
    if alpha<1: b.inputs['Alpha'].default_value=alpha
    return m
lin=lambda h:tuple(((c/12.92) if c<=.04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2],16)/255 for i in (0,2,4)))
M={n:mat(n,lin(h),**k) for n,h,k in (('gris','a3a09b',{}),('noir','3f4247',{}),('neuf','f58a1f',{}),('neuf2','ffc21a',{}),('clair','dfeaf0',dict(rough=.25)),('verre','dfeaf0',dict(rough=.2,alpha=.28)),('argent','c9cdd2',dict(rough=.35,metal=.5)),('acier','b9bec6',dict(rough=.3,metal=.8)),('laiton','d6a93a',dict(rough=.3,metal=.7)),
  ('rouge','d92626',{}),('blanc','f2f2f2',{}),('jaune','e9c400',{}),('bleu','2878c8',{}),('orange','d97706',{}),('vert','2e9e46',{}),('vertc','57d483',{}),('violet','8f3fd0',{}),('marron','6d4526',{}),('olive','7d8a34',{}),('pale','d5d8dc',{}),('ecran','15171c',dict(rough=.15)),
  ('lueur','4fa8ff',dict(emit=1.6)),('lueurr','ff3b22',dict(emit=1.6)),('oeil','f5c23a',dict(emit=.9)),('sol','1b1d24',dict(rough=.45)))}
ME={}
def angle(k): return 30
def mesh(k):
    if k not in ME:
        v,f=Z[k+'|v'],Z[k+'|f']; me=bpy.data.meshes.new(k); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); n=len(f); me.loops.add(3*n); me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,3*n,3,dtype='int32')); me.update(calc_edges=True); me.validate()
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angle(k))); ME[k]=me
    return ME[k]
PL={}
def plat(k):
    if k not in PL: me=ME[k].copy(); me.shade_flat(); PL[k]=me
    return PL[k]
W=bpy.data.worlds.new('w'); sc.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); W.node_tree.nodes['Background'].inputs[1].default_value=.75
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.clip_end=5000
key=bpy.data.objects.new('key',bpy.data.lights.new('key','SUN')); sc.collection.objects.link(key); key.data.energy=2.6; key.data.angle=.25
sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
pr=bpy.context.preferences.addons['cycles'].preferences; gpu=False
for t in ('OPTIX','CUDA'):
    try:
        pr.compute_device_type=t; pr.get_devices()
        if any(d.type==t for d in pr.devices):
            for d in pr.devices: d.use=d.type==t
            gpu=True; print('GPU',t); break
    except Exception as e: print(t,e)
sc.cycles.device='GPU' if gpu else 'CPU'; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3
for n in want:
    if os.path.exists(f'{OUT}/{n}_no.png') and '--neuf' not in arg and '--pts' not in arg: continue
    t0=time.time(); s=V.VUES[n]; obs=[]
    for i,(k,o) in enumerate(s['obj'].items()):
        key_=o.get('m',k); ob=bpy.data.objects.new(k,mesh(key_)); sc.collection.objects.link(ob); obs.append(ob)
        if ob.material_slots: pass
        ob.data=mesh(key_)
        if not ob.data.materials: ob.data.materials.append(None)
        ob.material_slots[0].link='OBJECT'; ob.material_slots[0].material=M[o['c']]
        ob.matrix_world=Matrix.Translation(Vector(o.get('off',(0,0,0))))@(Matrix(o['mat']) if 'mat' in o else Matrix())
        r=np.random.default_rng(i*7+3).uniform(.15,1,3); ob.color=(1,1,1,1) if k.startswith('f_') else (*r*.93,1)
    d=Vector(s['dir']).normalized(); up=Vector(s.get('up',(0,0,1))); zc=d; xc=up.cross(zc).normalized(); yc=zc.cross(xc); c=Vector(s.get('cible',(0,0,0)))
    w,h=s.get('px',(1500,1100)); w,h=(w//2,h//2) if '--essai' in arg else (w,h)
    if 'auto' in s:
        P=np.concatenate([np.array(Z[o.get('m',k)+'|v'],dtype='float64')+np.array(o.get('off',(0,0,0))) for k,o in s['obj'].items()]); A=np.array([xc[:],yc[:],zc[:]]); p=P@A.T; lo,hi=p.min(0),p.max(0); mid=(lo+hi)/2; c=Vector((A.T@mid).tolist()); s['larg']=float(max(hi[0]-lo[0],(hi[1]-lo[1])*w/h)*s['auto'])
    cam.matrix_world=Matrix.Translation(c+d*1500)@Matrix((xc,yc,zc)).transposed().to_4x4(); cam.data.ortho_scale=s['larg']
    l=(xc*-.55+yc*.75+zc*1.0).normalized(); key.matrix_world=l.to_track_quat('Z','Y').to_matrix().to_4x4()
    sc.render.resolution_x,sc.render.resolution_y=w,h; sc.render.resolution_percentage=100; cam.data.sensor_fit='HORIZONTAL'
    if '--pts' in arg:
        bpy.context.view_layer.update(); json.dump({k:[w2c(sc,cam,Vector(p)).x*w,(1-w2c(sc,cam,Vector(p)).y)*h] for k,p in s.get('pts',{}).items()},open(f'{OUT}/{n}.json','w'))
        for ob in obs: bpy.data.objects.remove(ob)
        continue
    sc.render.engine='CYCLES'; sc.cycles.samples=10 if '--essai' in arg else s.get('ech',40); sc.render.filepath=f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True); t1=time.time()
    bpy.context.view_layer.update(); a=w/h
    json.dump({k:[w2c(sc,cam,Vector(p)).x*w,(1-w2c(sc,cam,Vector(p)).y)*h] for k,p in s.get('pts',{}).items()},open(f'{OUT}/{n}.json','w'))
    sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading; sc.display.render_aa='OFF'; sc.render.resolution_percentage=200
    sh.light='FLAT'; sh.color_type='OBJECT'; sh.show_cavity=False; sh.show_shadows=False; sh.show_object_outline=False; sc.render.filepath=f'{OUT}/{n}_id.png'; bpy.ops.render.render(write_still=True)
    for ob in obs: ob.data=plat(ob.data.name)
    sh.light='MATCAP'; sh.studio_light='check_normal+y.exr'; sh.color_type='SINGLE'; sh.single_color=(1,1,1); sc.render.filepath=f'{OUT}/{n}_no.png'; bpy.ops.render.render(write_still=True)
    print(f'VUE {n} {t1-t0:.1f}s + {time.time()-t1:.1f}s',flush=True)
    for ob in obs: bpy.data.objects.remove(ob)
