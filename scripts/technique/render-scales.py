"""Rebuild the offline scale references with Blender 4.3, Node and DejaVu Sans Condensed Bold.
From the repository root: blender -b -t 8 --factory-startup --python-exit-code 1 -P scripts/technique/render-scales.py
Optional arguments after -- are scale IDs to render, e.g. -- D-major 'F#-major'.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
FONT = os.getenv('SPINO_FONT', '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf')
catalogue = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import {TARGETS} from './src/companion/curriculum.js';
import {scalePianoKeys} from './src/companion/scale-preview.js';
import {setAppLanguage} from './src/companion/locale.js';
const scenes = [];
for (const language of ['es','en']) {
  setAppLanguage(language);
  for (const {id} of TARGETS) scenes.push({language,id,keys:scalePianoKeys(id)});
}
console.log(JSON.stringify(scenes));
"""], cwd=ROOT))
requested = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 0
scene.cycles.use_adaptive_sampling = False
scene.render.resolution_x, scene.render.resolution_y = 1150, 460
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.quality = 86
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (0,0,0)
scene.render.use_persistent_data = True
bpy.ops.object.camera_add(location=(225,92,600))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 460
scene.camera.data.clip_end = 1000
bpy.ops.object.light_add(type='SUN')
sun = bpy.context.object
sun.rotation_euler = Vector((.21,-.19,-1)).to_track_quat('-Z','Y').to_euler()
sun.data.energy = 1.95
sun.data.angle = .15

def finish(name, rgb, roughness=.38, spec=.2):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    surface = mat.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = (*rgb,1)
    surface.inputs['Roughness'].default_value = roughness
    surface.inputs['Specular IOR Level'].default_value = spec
    surface.inputs['Emission Color'].default_value = (*rgb,1)
    # Keep the studio fill visible to the camera only. Otherwise the sloped
    # black key fronts mirror the white keys, including the gaps between them.
    mat.cycles.emission_sampling = 'NONE'
    nodes, connect = mat.node_tree.nodes, mat.node_tree.links.new
    path = nodes.new('ShaderNodeLightPath')
    strength = nodes.new('ShaderNodeMath')
    strength.operation = 'MULTIPLY'
    strength.inputs[1].default_value = .46
    connect(path.outputs['Is Camera Ray'],strength.inputs[0])
    connect(strength.outputs[0],surface.inputs['Emission Strength'])
    if name in ('Porcelain','Ebony','Scale blue','Midnight blue'):
        # Soft studio reflection along each key, independent of its position.
        pos = nodes.new('ShaderNodeTexCoord')
        split = nodes.new('ShaderNodeSeparateXYZ')
        connect(pos.outputs['Generated'],split.inputs[0])
        ramp = nodes.new('ShaderNodeValToRGB')
        connect(split.outputs['Y'],ramp.inputs['Fac'])
        stops = ramp.color_ramp.elements
        stops.remove(stops[1])
        black = name in ('Ebony','Midnight blue')
        for y,factor in [(0,.72),(.25,.97),(.74,1),(.98,.86),(1,.58)]:
            stop = stops.new(y) if y else stops[0]
            stop.color = (*(c*factor for c in rgb),1)
        if black:
            # A single soft highlight across the full width of the front face.
            for y,factor,lift in [(.018,.72,.04),(.037,.85,.062),(.049,.85,.05),(.058,.77,0)]:
                stops.new(y).color = (*(c*factor+lift for c in rgb),1)
            stops.new(.52).color = (*(c*.9 for c in rgb),1)
            stops.new(.91).color = (*(c*1.1+.012 for c in rgb),1)
        else:
            stops.new(.025).color = (*(c*.87 for c in rgb),1)
        connect(ramp.outputs['Color'],surface.inputs['Base Color'])
        connect(ramp.outputs['Color'],surface.inputs['Emission Color'])
    return mat

shell = finish('Graphite',(.009,.013,.022))
felt = finish('Felt',(.45,.018,.036),.85)
ivory = finish('Porcelain',(.875,.89,.92))
ebony = finish('Ebony',(.008,.012,.018),.34)
pale = finish('Scale blue',(.33,.63,.985))
blue = finish('Midnight blue',(.004,.069,.235))
dark = finish('Dark inlay',(.003,.018,.05),.65,.04)
light = finish('Light inlay',(1,1,1),.6,.02)
rim = finish('Cut edge',(.12,.25,.48),.7,.04)

def prism(name, outline, bottom, top, radius, mat):
    n = len(outline)
    mesh = bpy.data.meshes.new(name)
    verts = [(x,y,z) for z in (bottom,top) for x,y in outline]
    faces = [list(reversed(range(n))),list(range(n,n*2))]
    for i in range(n):
        j = (i+1) % n
        faces.append((i,j,n+j,n+i))
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    bevel = obj.modifiers.new('Rounded edges','BEVEL')
    bevel.width, bevel.segments = radius, 5
    bevel.harden_normals = True
    return obj

def box(name,x1,y1,x2,y2,z1,z2,r,material):
    return prism(name,[(x1,y1),(x2,y1),(x2,y2),(x1,y2)],z1,z2,r,material)

box('Case',-9,-3,459,188,-8,0,1.1,shell)
box('Rear rail',-9,181,459,188,0,13,.9,shell)
box('Felt',0,177,450,181,0,12,.5,felt)
black_centres = [x+octave*210 for octave in range(2) for x in (27,63,115,150,185)]
keys = {}
for i,midi in enumerate(k['midi'] for k in catalogue[0]['keys'] if not k['black']):
    l,r = 30*i+.48,30*(i+1)-.48
    rear_l = next((x+10.9 for x in black_centres if abs(x-l)<7),l)
    rear_r = next((x-10.9 for x in black_centres if abs(x-r)<7),r)
    shape = [(l,5),(r,5)]
    if rear_r != r:
        shape.extend([(r,70),(rear_r,70)])
    shape.extend([(rear_r,177),(rear_l,177)])
    if rear_l != l:
        shape.extend([(rear_l,70),(l,70)])
    obj = prism('White',shape,1,11,1.55,ivory)
    keys[midi] = (obj,30*i+15,11)
for x,midi in zip(black_centres,[k['midi'] for k in catalogue[0]['keys'] if k['black']]):
    obj = box('Black',x-10,72,x+10,179,1,22,2.2,ebony)
    # The upper playing surface stops short of the sloped black key nose.
    for vertex in obj.data.vertices:
        if vertex.co.y < 73 and vertex.co.z > 21:
            vertex.co.y += 6
        if vertex.co.z > 21:
            vertex.co.x += .55 if vertex.co.x < x else -.55
    obj.data.update()
    keys[midi] = (obj,x,22)

font = bpy.data.fonts.load(FONT)
type_cache = {}

def inscription(body, black, degree, x):
    # A shallow light-catching lower lip and shaded upper wall give the
    # contrasting enamel inlay a recessed profile at small display sizes.
    key = (body,black,degree,x)
    if key in type_cache:
        return type_cache[key]
    curve = bpy.data.curves.new(body,'FONT')
    curve.font = font
    curve.body = body.replace('𝄪','♯♯')
    small_name = black and not degree
    curve.size = 15 if degree else (17 if small_name else 20)
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.resolution_u = 5
    obj = bpy.data.objects.new(body,curve)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    # Keep accidentals inside the flat part of the key, clear of the bevel.
    w = 14.28 if small_name else (16.8 if black else 26)
    obj.scale.x = min(1,w/obj.dimensions.x)
    obj.scale.y = min(1,(10.4 if degree else 13)/obj.dimensions.y)
    centre = sum(v[1] for v in obj.bound_box)/8 * obj.scale.y
    curve.extrude = .04
    curve.bevel_depth = .07
    curve.bevel_resolution = 2
    curve.materials.append(light if black else dark)
    layers = [(obj,0,.68)]
    obj.visible_shadow = False
    for dy,z,material in [(-.88,.22,rim if black else light),(.82,.45,dark)]:
        edge = obj.copy()
        edge.data = curve.copy()
        edge.data.materials[0] = material
        scene.collection.objects.link(edge)
        layers.append((edge,dy,z))
    type_cache[key] = (layers,centre)
    return layers,centre

for item in catalogue:
    if requested and item['id'] not in requested:
        continue
    for layers,_ in type_cache.values():
        for obj,_,_ in layers:
            obj.hide_render = True
    for k in item['keys']:
        obj,x,z = keys[k['midi']]
        black = k['black']
        obj.data.materials[0] = (blue if black else pale) if k['marked'] else (ebony if black else ivory)
        if k['marked']:
            for degree,text in [(True,k['degree']),(False,k['label'])]:
                layers,centre = inscription(text,black,degree,x)
                y = (93 if black else 24) + (20 if degree else 0)
                for glyph,dy,dz in layers:
                    glyph.hide_render = False
                    glyph.location = (x,y-centre+dy,z+dz)
    name = item['id'].replace('#','s')
    bank = 'solfege' if item['language']=='es' else 'letters'
    scene.render.filepath = str(ROOT / 'public' / 'scale-keys' / bank / (name+'.webp'))
    bpy.ops.render.render(write_still=True)
