"""Shrinks a VRoid .vrm: merges same-material primitives (hair ships ~100 of them), drops the
thumbnail, unused morph targets and bufferViews, and recompresses textures to WebP.
usage: python3 optimize_vrm.py in.vrm out.glb [maxTex]"""
import io, json, struct, sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
max_tex = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
opts = sys.argv[4:]  # drop=<material substring>  leggings=<r,g,b>: paints leg skin with opaque cloth
b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + jl]); BIN = b[28 + jl:]
bvs, acc = j['bufferViews'], j['accessors']
CT = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def view(i):
    v = bvs[i]; o = v.get('byteOffset', 0); return BIN[o:o + v['byteLength']]
def read(i):
    a = acc[i]; o = a.get('byteOffset', 0)
    return np.frombuffer(view(a['bufferView']), CT[a['componentType']], a['count'] * NC[a['type']], o)

out, nbv, nacc, amap = bytearray(), [], [], {}
def put(data, target=None):
    while len(out) % 4: out.append(0)
    v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data)}
    if target: v['target'] = target
    out.extend(data); nbv.append(v); return len(nbv) - 1
def keep(i):
    if i not in amap:
        a = dict(acc[i]); a.pop('byteOffset', None)
        a['bufferView'] = put(read(i).tobytes()); nacc.append(a); amap[i] = len(nacc) - 1
    return amap[i]

# morph targets that a blend-shape clip actually uses
ext = j['extensions']['VRM']
used = {}
for g in ext['blendShapeMaster']['blendShapeGroups']:
    for x in g['binds']: used.setdefault(x['mesh'], set()).add(x['index'])

for mi, m in enumerate(j['meshes']):
    order = sorted(used.get(mi, [])); remap = {o: n for n, o in enumerate(order)}
    groups = {}
    drops = [o[5:] for o in opts if o.startswith('drop=')]
    m['primitives'] = [p for p in m['primitives'] if not any(d in j['materials'][p['material']]['name'] for d in drops)]
    for p in m['primitives']:
        groups.setdefault((json.dumps(p['attributes'], sort_keys=True), p['material']), []).append(p)
    prims = []
    for (_, mat), ps in groups.items():
        idx = np.concatenate([read(p['indices']) for p in ps]).astype('u4')
        nacc.append({'bufferView': put(idx.tobytes(), 34963), 'componentType': 5125, 'count': len(idx), 'type': 'SCALAR'})
        ii = len(nacc) - 1
        q = {'attributes': {k: keep(v) for k, v in ps[0]['attributes'].items()}, 'indices': ii, 'material': mat, 'mode': 4}
        if ps[0].get('targets') and order:
            # normals of facial morphs are dropped: flat anime face shading does not need them
            q['targets'] = [{'POSITION': keep(ps[0]['targets'][o]['POSITION'])} for o in order]
            names = (ps[0].get('extras') or {}).get('targetNames')
            if names: q['extras'] = {'targetNames': [names[o] for o in order]}
        prims.append(q)
    m['primitives'] = prims
    if 'weights' in m: m['weights'] = [0.0] * len(order)
    m.pop('extras', None)
    for g in ext['blendShapeMaster']['blendShapeGroups']:
        for x in g['binds']:
            if x['mesh'] == mi and not x.get('_d'): x['index'] = remap[x['index']]; x['_d'] = 1
for g in ext['blendShapeMaster']['blendShapeGroups']:
    for x in g['binds']: x.pop('_d', None)
for s in j['skins']: s['inverseBindMatrices'] = keep(s['inverseBindMatrices'])

thumb = ext['meta'].pop('texture', None)
ti = j['textures'][thumb]['source'] if isinstance(thumb, int) and thumb >= 0 else -1
paint = {}
for o in opts:
    if not o.startswith('leggings='): continue
    from PIL import ImageDraw
    col = tuple(int(c) for c in o[9:].split(','))
    nodes = j['nodes']; bone = {h['bone']: h['node'] for h in ext['humanoid']['humanBones']}
    legs = set()
    def down(n):
        legs.add(n)
        for c in nodes[n].get('children', []): down(c)
    down(bone['leftUpperLeg']); down(bone['rightUpperLeg']); legs.add(bone['hips'])
    sj = json.loads(b[20:20 + jl])  # original accessors, before remapping
    for ni, nd in enumerate(sj['nodes']):
        if 'mesh' not in nd or 'skin' not in nd: continue
        jt = np.array([x in legs for x in sj['skins'][nd['skin']]['joints']])
        for p in sj['meshes'][nd['mesh']]['primitives']:
            mt = sj['materials'][p['material']]
            if '_Body_' not in mt['name']: continue
            J = read(p['attributes']['JOINTS_0']).reshape(-1, 4); W = read(p['attributes']['WEIGHTS_0']).reshape(-1, 4)
            uv = read(p['attributes']['TEXCOORD_0']).reshape(-1, 2); inleg = (jt[J] * W).sum(1) > .5
            img = sj['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
            w = 1024; mask = Image.new('L', (w, w)); d = ImageDraw.Draw(mask)
            for t in read(p['indices']).reshape(-1, 3):
                if inleg[t].any(): pts = [tuple(x) for x in (uv[t] % 1.0001 * w).tolist()]; d.polygon(pts, fill=255); d.line(pts + pts[:1], fill=255, width=5)
            paint[img] = (mask, col)
neutral = {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j['materials'] if ('HAIR' in m['name'] or 'Hair' in m['name'] or 'Iris' in m['name']) and 'baseColorTexture' in m.get('pbrMetallicRoughness', {})} if 'neutral' in opts else set()
lift = {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j['materials'] if ('CLOTH' in m['name'] or 'Shoes' in m['name']) and 'baseColorTexture' in m.get('pbrMetallicRoughness', {})} if 'lift' in opts else set()
for i, im in enumerate(j['images']):
    pic = Image.open(io.BytesIO(view(im['bufferView'])))
    if i == ti: pic = Image.new('RGB', (1, 1))
    name = (im.get('name') or '').lower()
    lim = max_tex // 2 if 'nml' in name or 'eyewhite' in name else max_tex
    if max(pic.size) > lim: pic = pic.resize([max(1, s * lim // max(pic.size)) for s in pic.size], Image.LANCZOS)
    pic = pic.convert('RGBA' if 'A' in pic.getbands() or 'transparency' in pic.info else 'RGB')
    if i in paint:
        mask, col = paint[i]; mask = mask.resize(pic.size); a = pic.getchannel('A') if pic.mode == 'RGBA' else None
        lum = np.asarray(pic.convert('L')).astype(float) / 230  # keep the painted skin shading as cloth folds
        cloth = Image.fromarray(np.clip(lum[..., None] ** 1.6 * np.array(col), 0, 255).astype('u1'))
        rgb = pic.convert('RGB'); rgb.paste(cloth, (0, 0), mask); pic = rgb
        if a: pic.putalpha(a)
    if i in neutral:  # greyscale + normalised, so the in-game tint alone decides hair and eye colour
        a = pic.getchannel('A') if pic.mode == 'RGBA' else None; L = np.asarray(pic.convert('L')).astype(float); hi = np.percentile(L, 97) or 1
        pic = Image.fromarray((np.clip(L / hi, 0, 1) ** .62 * 255).astype('u1')).convert('RGB')
        if a: pic.putalpha(a)
    for o in opts:  # erase=<image name part>:x0,y0,x1,y1:dx  covers a printed logo with cloth copied from dx to the side
        if o.startswith('erase=') and o[6:].split(':')[0].lower() in name:
            q = [float(v) for v in o.split(':')[1].split(',')]; W, H = pic.size; box = [int(q[0] * W), int(q[1] * H), int(q[2] * W), int(q[3] * H)]; d = int(float(o.split(':')[2]) * W)
            pic.paste(pic.crop((box[0] + d, box[1], box[2] + d, box[3])), box[:2])
    if i in lift:  # opens crushed blacks to slate so folds stay readable from the gameplay camera
        a = pic.getchannel('A') if pic.mode == 'RGBA' else None; x = np.asarray(pic.convert('RGB')).astype(float) / 255; k = (1 - x.max(2, keepdims=True)) ** 2; x = np.clip(x * 1.25, 0, 1) * (1 - k) + (x * 1.5 + np.array([.21, .26, .33])) * k
        pic = Image.fromarray((np.clip(x, 0, 1) * 255).astype('u1'))
        if a: pic.putalpha(a)
    f = io.BytesIO(); pic.save(f, 'WEBP', quality=88, method=6, exact=True)
    im['bufferView'] = put(f.getvalue()); im['mimeType'] = 'image/webp'

j['bufferViews'], j['accessors'], j['buffers'] = nbv, nacc, [{'byteLength': len(out)}]
while len(out) % 4: out.append(0)
js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode()
js += b' ' * (-len(js) % 4)
with open(dst, 'wb') as f:
    f.write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(js) + len(out), len(js), b'JSON') + js)
    f.write(struct.pack('<I4s', len(out), b'BIN\0') + out)
print(dst, len(b) // 1024, 'KB ->', (28 + len(js) + len(out)) // 1024, 'KB', 'prims', sum(len(m['primitives']) for m in j['meshes']))
