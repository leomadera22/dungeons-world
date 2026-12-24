# Segunda etapa do Ronin: passa o modelo feito pelo monta-ronin.py para o estilo anime.
#   python -I ferramentas/anime-ronin.py [pasta com ronin.json e ronin/]      (sem a pasta, usa jogo/modelos)
# Rosto com expressoes, pele do tronco e dos bracos, e franja vem de base-anime.npz (Base_Male e HairSample_Male do VRoid, CC0).
# Da malha dele ficam a roupa, os acessorios, a juba e a mascara, com cor chapada e sombra lisa; a mascara vai para o lado da cabeca.
# Eixos: -z frente, -x esquerda dele, metros.
import base64, io, json, os, sys
try:
    import numpy as np, scipy, cv2
except ModuleNotFoundError:
    import site; sys.path.append(site.getusersitepackages())
    import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
AQUI = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.join(AQUI, '..', 'jogo', 'modelos'); DE = sys.argv[1] if len(sys.argv) > 1 else MOD
A = lambda *v: np.array(v, float)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
hexa = lambda s: A(*(int(s[i:i + 2], 16) for i in (1, 3, 5)))
E0 = json.load(open(DE + '/ronin.json', encoding='utf8')); G0, B0 = E0['gltf'], base64.b64decode(E0['dados'])
assert G0['asset']['generator'] == 'monta-ronin.py', 'este ronin.json ja passou por aqui: rode o monta-ronin.py antes'
TEX0 = np.asarray(Image.open(DE + '/ronin/0.webp').convert('RGB')).astype(float); LUVA = open(DE + '/ronin/2.webp', 'rb').read()
def acc(i):
    a = G0['accessors'][i]; v = G0['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; d = np.dtype({5126: '<f4', 5125: '<u4', 5121: 'u1'}[a['componentType']]); return np.frombuffer(B0, d, a['count'] * c, v['byteOffset']).reshape(-1, c)
def le(p): a = p['attributes']; return dict(P=acc(a['POSITION']).astype(float), N=acc(a['NORMAL']).astype(float), U=acc(a['TEXCOORD_0']).astype(float), J=acc(a['JOINTS_0']).astype(int), W=acc(a['WEIGHTS_0']) / 255., I=acc(p['indices']).reshape(-1, 3).astype(int))
PR = {G0['materials'][p['material']]['name']: le(p) for p in G0['meshes'][0]['primitives']}
OSSOS = [n['name'] for n in G0['nodes'][2:]]; NB = len(OSSOS); ix = lambda n: OSSOS.index(n if n in OSSOS else 'J_' + n)
T = np.zeros((NB, 3))
def desce(i, p):
    t = p + A(*G0['nodes'][i].get('translation', (0, 0, 0)))
    if i > 1: T[i - 2] = t
    for c in G0['nodes'][i].get('children', []): desce(c, t)
desce(1, np.zeros(3)); jt = lambda n: T[ix(n)]
Z = np.load(os.path.join(AQUI, 'base-anime.npz')); ME = json.loads(Z['META'].tobytes()); JB = {k: A(*v) for k, v in ME['juntas'].items()}; imgz = lambda k: Image.open(io.BytesIO(Z[k].tobytes()))
solda = lambda P: np.unique(np.round(P * 4e4).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
def pecas(P, I): v = solda(P); F = v[I]; n = v.max() + 1; return connected_components(coo_matrix((np.ones(2 * len(F)), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(n, n)), directed=False)[1][F[:, 0]]
def cor_face(m, tx): c = m['U'][m['I']].mean(1); h, w = tx.shape[:2]; return tx[np.clip((c[:, 1] * h).astype(int), 0, h - 1), np.clip((c[:, 0] * w).astype(int), 0, w - 1)]
def corta(m, fica):  # so as faces escolhidas, sem vertice sobrando
    u, i = np.unique(m['I'][fica].ravel(), return_inverse=True); return dict({k: v[u] for k, v in m.items() if k != 'I'}, I=i.reshape(-1, 3))
def normais(P, I):
    v = solda(P); n = np.zeros((v.max() + 1, 3)); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    for j in range(3): np.add.at(n, v[I[:, j]], f)
    return nrm(n)[v]
def sombra_lisa(P, N, raio, voltas=2, k=40):  # normais medias da vizinhanca que olha para o mesmo lado: a sombra vira mancha limpa, sem facetas
    _, a, v = np.unique(np.round(P * 4e3).astype(np.int64), axis=0, return_index=True, return_inverse=True); v = v.ravel(); q = P[a]; n = np.zeros((len(q), 3)); np.add.at(n, v, N); n = nrm(n); d, j = cKDTree(q).query(q, k, workers=-1); w = np.exp(-(d / raio) ** 2)
    for _ in range(voltas): n = nrm((n[j] * (w * np.clip((n[j] * n[:, None]).sum(-1) - .1, 0, 1))[..., None]).sum(1) + 1e-6 * n)
    r = n[v]; m = (r * N).sum(1) < 0; r[m] = N[m]; return r

# ---------- saida ----------
SAI = os.path.join(MOD, 'ronin'); arqs = {}; dados = bytearray(); BV, AC, IMGS, MAT, MTO, PRIM = [], [], [], [], [], []
def poe(a, tipo, comp, alvo=None, norm=False):
    while len(dados) % 4: dados.append(0)
    BV.append(dict(buffer=0, byteOffset=len(dados), byteLength=a.nbytes, **({'target': alvo} if alvo else {}))); dados.extend(a.tobytes())
    AC.append(dict(bufferView=len(BV) - 1, componentType=comp, count=len(a), type=tipo, **({'normalized': True} if norm else {}), **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if tipo == 'VEC3' and comp == 5126 else {}))); return len(AC) - 1
def imagem(x, q=92):
    if not isinstance(x, bytes):
        o = io.BytesIO(); (x if isinstance(x, Image.Image) else Image.fromarray(np.clip(x, 0, 255).astype('u1'))).save(o, 'webp', quality=q, method=6, exact=True); x = o.getvalue()
    n = f'{len(IMGS)}.webp'; arqs[n] = x; IMGS.append(dict(mimeType='image/webp', uri='modelos/ronin/' + n)); return len(IMGS) - 1
P1 = next(m for m in G0['extensions']['VRM']['materialProperties'])
def material(nome, img, cor=(1, 1, 1), modo='OPAQUE', base=None, dois=False):
    MAT.append(dict(name=nome, pbrMetallicRoughness=dict(baseColorTexture=dict(index=img), baseColorFactor=[*cor, 1], metallicFactor=0, roughnessFactor=.9), doubleSided=dois, alphaMode=modo, **({'alphaCutoff': .5} if modo == 'MASK' else {}), extensions=dict(KHR_materials_unlit={})))
    if base: m = json.loads(json.dumps(base)); m.pop('tex', None)
    else: m = json.loads(json.dumps({k: P1[k] for k in ('renderQueue', 'floatProperties', 'vectorProperties', 'keywordMap', 'tagMap')}))
    if modo == 'MASK' and not base: m['floatProperties'].update(_BlendMode=1, _AlphaToMask=1); m['keywordMap']['_ALPHATEST_ON'] = True; m['tagMap']['RenderType'] = 'TransparentCutout'; m['renderQueue'] = 2450
    m['vectorProperties'].update(_Color=[*cor, 1], _ShadeColor=[*cor, 1]); m.update(name=nome, shader='VRM/MToon', textureProperties=dict(_MainTex=img, _ShadeTexture=img)); MTO.append(m); return len(MAT) - 1
def pesos(J, W):
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); j = np.take_along_axis(J, o, 1); w = w / w.sum(1, keepdims=True); j = np.where(w > 0, j, 0); w8 = np.round(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1); return j, w8
def atributos(m): j, w = pesos(m['J'], m['W']); return dict(POSITION=poe(m['P'].astype('<f4'), 'VEC3', 5126, 34962), NORMAL=poe(m['N'].astype('<f4'), 'VEC3', 5126, 34962), TEXCOORD_0=poe(m['U'].astype('<f4'), 'VEC2', 5126, 34962), JOINTS_0=poe(j.astype('u1'), 'VEC4', 5121, 34962), WEIGHTS_0=poe(w.astype('u1'), 'VEC4', 5121, 34962, True))
def prim(m, mat): PRIM.append(dict(attributes=atributos(m), indices=poe(m['I'].ravel().astype('<u4'), 'SCALAR', 5125, 34963), material=mat, mode=4)); print(MAT[mat]['name'], len(m['I']), 'triangulos')

# ---------- encaixe do corpo da base no esqueleto dele ----------
CAB = 1.07  # tamanho da cabeca em relacao a base
JH, TH = JB['J_Bip_C_Head'], jt('head')
cabeca = lambda p: TH + (p - JH) * CAB
yb = [.6, JB['J_Bip_C_Hips'][1], JB['J_Bip_C_Spine'][1], JB['J_Bip_C_Chest'][1], JB['J_Bip_C_UpperChest'][1], JB['J_Bip_C_Neck'][1], JH[1], 2]; yr = [.6, *(jt(n)[1] for n in ('hips', 'spine', 'chest', 'upperChest', 'neck', 'head')), 2.06]
zb = [0, *(JB['J_Bip_C_' + n][2] for n in ('Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head')), 0]; zr = [0, *(jt(n)[2] for n in ('hips', 'spine', 'chest', 'upperChest', 'neck', 'head')), 0]
xb = [0, *(-JB['J_Bip_L_' + n][0] for n in ('UpperArm', 'LowerArm', 'Hand'))]; xr = [0, *(-jt('left' + n)[0] for n in ('UpperArm', 'LowerArm', 'Hand'))]
def tronco(p):
    x, y, z = p.T; ax = np.abs(x); X = np.interp(ax, xb, xr) + np.maximum(ax - xb[-1], 0) * 1.06; h = ss(1.43, 1.51, y) * ss(.13, .07, ax); X = X * (1 - h) + 1.12 * ax * h
    ky = np.interp(y, yb, yr); s = 1.24 - .13 * ss(1.42, 1.50, y); kz = np.interp(y, yb, zr) + (z - np.interp(y, yb, zb)) * s
    yj = np.interp(ax, xb, [1.405, *(JB['J_Bip_L_' + n][1] for n in ('UpperArm', 'LowerArm', 'Hand'))]); zj = np.interp(ax, xb, [0, *(JB['J_Bip_L_' + n][2] for n in ('UpperArm', 'LowerArm', 'Hand'))]); yt = jt('leftUpperArm')[1]; zt = np.interp(ax, xb, [0, *(jt('left' + n)[2] for n in ('UpperArm', 'LowerArm', 'Hand'))])
    r = np.interp(ax, [.12, .22, .30, .367, .42, .50, .60, .63], [1.24, 1.30, 1.24, 1.16, 1.24, 1.16, 1.06, 1.06]); k = ss(.105, .19, ax); return np.stack([np.sign(x) * X, ky * (1 - k) + (yt + (y - yj) * r) * k, kz * (1 - k) + (zt + (z - zj) * r) * k], 1)
DD = dict(L='left', R='right'); FAL = ('', 'Proximal', 'Intermediate', 'Distal')
def osso(n):  # nome da base -> indice no esqueleto dele
    while True:
        q = n.split('_')
        if n.startswith('J_Bip_C_'): return ix(q[3][0].lower() + q[3][1:])
        if n.startswith('J_Bip_') and q[2] in DD:
            c = q[3]; d = c[:-1] + FAL[int(c[-1])] if c[-1] in '123' and not c.startswith(('Upper', 'Lower')) else c
            if len(q) == 4 and 'J_' + DD[q[2]] + d in OSSOS: return ix(DD[q[2]] + d)
        n = ME['pai'].get(n) or ME['pai_cabelo'][n]
def base(nome):
    M_ = np.array([osso(n) if n != 'Root' else 0 for n in ME[nome + '_ossos']]); return dict(P=Z[nome + '_P'].astype(float), N=Z[nome + '_N'].astype(float), U=Z[nome + '_U'].astype(float), J=M_[Z[nome + '_J']], W=Z[nome + '_W'].astype(float), **({'I': Z[nome + '_I'].astype(int)} if nome != 'rosto' else {}))
def veste(m): c = (m['W'] * (m['J'] == ix('head'))).sum(1)[:, None]; return cabeca(m['P']) * c + tronco(m['P']) * (1 - c)

# ---------- pecas da malha dele ----------
R = PR['Ronin_Corpo_CLOTH']; l = pecas(R['P'], R['I']); cf = cor_face(R, TEX0); ce = R['P'][R['I']].mean(1); r_, g_, b_ = cf.T
fica = np.ones(len(l), bool); masc = np.zeros(len(l), bool)
for i in np.unique(l):
    m = l == i; p = R['P'][R['I'][m]].reshape(-1, 3); lo, hi = p.min(0), p.max(0)
    if m.sum() > 900 and lo[1] > 1.5: masc |= m; fica[m] = False  # mascara fundida com a cabeca
    elif lo[1] > 1.41 and hi[0] < .2: fica[m] = False  # gola solta, brinco e migalhas da cabeca antiga
    elif lo[1] > 1.24 and hi[1] < 1.41 and np.median(cf[m], 0).min() > 120: fica[m] = False  # forro da faixa antiga
    elif lo[1] > 1.29 and hi[2] > .08 and lo[2] > .08 and m.sum() < 90: fica[m] = False  # pingos de cabelo nas costas
pele = (r_ > 1.22 * b_) & (g_ > .52 * r_) & (g_ < .9 * r_) & (r_ > 95) & (ce[:, 1] > 1.05); vinho = (r_ > 1.5 * g_) & (b_ < .62 * r_) & (r_ < 175)
masc &= ~((ce[:, 2] > -.022) & ~((g_ > .8 * r_) & (ce[:, 1] > 1.70)) | pele & (ce[:, 1] < 1.625) | vinho & (ce[:, 2] > -.045) | (ce[:, 1] < 1.60) & (g_ < .8 * r_))
q = pecas(R['P'], np.where(masc[:, None], R['I'], R['I'][:, :1])); cont = np.bincount(q[masc]); masc &= q == cont.argmax(); print('mascara', masc.sum(), 'faces')
ROUPA, MASC = corta(R, fica), corta(R, masc)

# ---------- roupa: cor chapada ----------
Hh = TEX0.shape[0]; idt = np.full((Hh, Hh), -1, np.int32); FF = np.concatenate([ROUPA['I'], MASC['I'] + len(ROUPA['P'])]); UU = np.r_[ROUPA['U'], MASC['U']]; PP = np.r_[ROUPA['P'], MASC['P']]
Mp = np.full((Hh, Hh, 3), np.nan, 'f4'); uv = UU * Hh - .5
for t in FF:
    a, b, c = uv[t]; x0, y0 = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 2, Hh); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(d) < 1e-9: continue
    gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); v = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / d; w = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / d; m = (v > -.02) & (w > -.02) & (v + w < 1.02); pa, pb, pc = PP[t]; Mp[gy[m], gx[m]] = pa + v[m][:, None] * (pb - pa) + w[m][:, None] * (pc - pa)
ok = ~np.isnan(Mp[..., 0]); pt = Mp[ok]; rgb = TEX0[ok]; r_, g_, b_ = rgb.T
lab = lambda c: cv2.cvtColor((np.clip(c, 0, 255) / 255).astype('f4').reshape(-1, 1, 3), cv2.COLOR_RGB2LAB).reshape(-1, 3); rgb_ = lambda c: cv2.cvtColor(c.astype('f4').reshape(-1, 1, 3), cv2.COLOR_LAB2RGB).reshape(-1, 3) * 255
# cabelo e pele que ficaram pintados no quimono viram pano
alto = (pt[:, 1] > 1.09) & (pt[:, 1] < 1.57); borrao = alto & (((b_ < .38 * r_) & (g_ < .45 * r_) & (r_ < 120)) | (g_ > 75)) & ((pt[:, 2] > .0) | (pt[:, 0] > .1))
L = lab(rgb); L[borrao] = lab(A(24, 18, 34))
rng = np.random.default_rng(3); am = rng.choice(len(pt), min(160000, len(pt)), replace=False); f0 = np.c_[pt[am] / .011, L[am] / 9.]; f = f0.copy()
for _ in range(3): _, j = cKDTree(f).query(f, 40, workers=-1); f[:, 3:] = f[j][..., 3:].mean(1)
_, um_, iv = np.unique(np.round(np.c_[pt / .003, L / 3.]).astype(np.int16).view('V12').ravel(), return_index=True, return_inverse=True); print('texels', len(pt), 'distintos', len(um_)); _, j = cKDTree(f0).query(np.c_[pt / .011, L / 9.][um_], 5, workers=-1); Ls = (np.median(f[j][..., 3:], 1) * 9.)[iv.ravel()]
# paleta: escuro sobe para dar leitura, cor mais viva, meio-tom em degraus
l_ = Ls[:, 0]; l2 = np.interp(l_, [0, 8, 20, 35, 55, 75, 100], [9, 17, 29, 44, 64, 86, 100]); deg = 7.; l2 = l2 * .35 + .65 * (np.round(l2 / deg) * deg); cr = np.hypot(Ls[:, 1], Ls[:, 2]); g = np.interp(cr, [0, 4, 15, 40, 80], [1.1, 1.35, 1.5, 1.32, 1.1])[:, None]; C2 = np.c_[l2, Ls[:, 1:] * g]
pano = (cr < 13) & (l_ < 24) & (Ls[:, 2] < 3.5) & (pt[:, 1] > .80); C2[pano, 1:] = C2[pano, 1:] * .55 + A(5, -13)  # preto do quimono puxa para o indigo
idm = np.zeros((Hh, Hh), 'u1'); [cv2.fillConvexPoly(idm, np.round(q).astype(np.int32), 1) for q in (MASC['U'] * Hh - .5)[MASC['I']]]; nm = idm[ok] > 0  # mascara: branco, vermelho e preto puros
cm = Ls[nm]; verm = cm[:, 1] > 17; esc = ~verm & (cm[:, 0] < 38); C2[nm] = np.where(verm[:, None], lab(hexa('#c8202c')), np.where(esc[:, None], lab(hexa('#2a2026')), np.where((cm[:, 0] < 58)[:, None], lab(hexa('#cfc6c4')), lab(hexa('#f6f1ea')))))
TX = np.zeros((Hh, Hh, 3)); TX[ok] = rgb_(C2); _, (yy, xx) = distance_transform_edt(~ok, return_indices=True); TX = TX[yy, xx]
im_r = imagem(TX, 90); ROUPA['N'] = sombra_lisa(ROUPA['P'], ROUPA['N'], .016, 3)

# ---------- pele ----------
C = base('corpo'); C['P'] = veste(C); xm = C['P'][C['I']]; C = corta(C, (xm[:, :, 1].min(1) > 1.03) & ~((xm[:, :, 0].min(1) > .135) & (xm[:, :, 1].min(1) > 1.30)) & (xm[:, :, 0].max(1) < .30)); C['N'] = normais(C['P'], C['I'])
# onde a pele encosta no pano ela recua para dentro
av = cKDTree(ROUPA['P']); lado = C['P'][:, 1] > 1.0; d, j = av.query(C['P'], 6); dn = ROUPA['N'][j]; fora = ((C['P'][:, None] - ROUPA['P'][j]) * dn).sum(-1); mesma = (dn * C['N'][:, None]).sum(-1) > .2; w = np.exp(-(d / .012) ** 2) * mesma * (d < .035); rec = np.where(w.sum(1) > 1e-6, ((fora + .006) * w).sum(1) / np.maximum(w.sum(1), 1e-6), 0); rec = np.clip(rec, 0, .035)
F = C['I']; g = coo_matrix((np.ones(6 * len(F)), (np.r_[F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]], np.r_[F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]])), shape=(len(C['P']),) * 2).tocsr(); g = diags(1 / np.maximum(np.asarray(g.sum(1)).ravel(), 1)) @ g
for _ in range(3): rec = np.maximum(rec, g @ rec)*.5+.5*(g @ rec)
v = solda(C['P']); rm = np.zeros(v.max() + 1); np.maximum.at(rm, v, rec); C['P'] = C['P'] - C['N'] * rm[v][:, None]; q = 1 - .30 * ss(1.125, 1.06, C['P'][:, 1]); C['P'][:, 0] *= q; C['P'][:, 2] = jt('spine')[2] + (C['P'][:, 2] - jt('spine')[2]) * q  # a cintura some para dentro do cinto
C['N'] = normais(C['P'], C['I']); print('pele recuada', (rec > .002).sum(), 'de', len(rec))
tp = np.asarray(imgz('corpo_T').convert('RGB')).astype(float); fd = cv2.GaussianBlur(tp, (0, 0), 38); claro_ = (tp.min(-1) > 120)[..., None]; yy_, xx_ = np.mgrid[0:len(tp), 0:len(tp)] / len(tp); gan = 1 + .9 * (ss(.245, .29, xx_) * ss(.755, .71, xx_) * ss(.13, .19, yy_) * ss(.43, .40, yy_))[..., None]; tp = np.where(claro_, fd + (tp - fd) * gan, tp) * A(1, .955, .925); im_p = imagem(tp)

# ---------- faixa do peito ----------
tc = C['P'][C['I']]; tc = tc[(np.abs(tc[..., 0]).max(1) < .215)]; nv, na = 57, 72; Y0, Y1 = 1.235, 1.405; ys = np.linspace(Y0, Y1, nv); an = np.linspace(0, 2 * np.pi, na, endpoint=False); cz = np.interp(1.32, yr, zr); RA = np.zeros((nv, na))
for i, y in enumerate(ys):
    q = tc[(tc[..., 1].min(1) <= y) & (tc[..., 1].max(1) >= y)]; pt_ = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        pa, pb = q[:, a], q[:, b]; m = (pa[:, 1] - y) * (pb[:, 1] - y) < 0; t = ((y - pa[m][:, 1]) / (pb[m][:, 1] - pa[m][:, 1]))[:, None]; pt_.append(pa[m] + t * (pb[m] - pa[m]))
    pt_ = np.concatenate(pt_); th = np.arctan2(pt_[:, 0], pt_[:, 2] - cz); rr = np.hypot(pt_[:, 0], pt_[:, 2] - cz); m = rr < .2; th, rr = th[m], rr[m]
    for k, a in enumerate(an): d = np.abs((th - a + np.pi) % (2 * np.pi) - np.pi); RA[i, k] = np.average(rr, weights=np.exp(-(d / .09) ** 2) + 1e-9)
RA = cv2.GaussianBlur(np.tile(RA, (1, 3)), (0, 0), 1.5)[:, na:2 * na]; VO = 7; tt_, aa = np.meshgrid(np.linspace(0, 1, nv), np.r_[an, 2 * np.pi], indexing='ij'); RA = np.c_[RA, RA[:, :1]]; fase = (tt_ * VO + .22 * np.sin(aa + .6) + 10) % 1
rf = RA + .0065 + .0032 * (1 - fase) - .006 * (ss(.03, 0, tt_) + ss(.97, 1, tt_)); fx = dict(P=np.stack([rf * np.sin(aa), Y0 + (Y1 - Y0) * tt_, cz + rf * np.cos(aa)], -1).reshape(-1, 3), U=np.stack([aa / (2 * np.pi), tt_], -1).reshape(-1, 2)); i0 = (np.arange(nv - 1)[:, None] * (na + 1) + np.arange(na)).ravel(); fx['I'] = np.r_[np.c_[i0, i0 + 1, i0 + na + 1], np.c_[i0 + 1, i0 + na + 2, i0 + na + 1]]
fx['N'] = normais(fx['P'], fx['I'])
if (fx['N'] * (fx['P'] - A(0, 0, cz)) * A(1, 0, 1)).sum() < 0: fx['I'] = fx['I'][:, ::-1]; fx['N'] = -fx['N']
_, j = cKDTree(C['P']).query(fx['P']); fx['J'], fx['W'] = C['J'][j].copy(), C['W'][j].copy()
br = np.isin(fx['J'], [ix(s + n) for s in ('left', 'right') for n in ('UpperArm', 'LowerArm')]); fx['W'] = np.where(br, fx['W'] * .55, fx['W']); fx['W'] /= fx['W'].sum(1, keepdims=True); fx['N'] = sombra_lisa(fx['P'], fx['N'], .02, 2)
y_, th = C['P'][:, 1], np.arctan2(C['P'][:, 0], C['P'][:, 2] - cz); rf_ = RA[np.clip(np.round((y_ - Y0) / (Y1 - Y0) * (nv - 1)).astype(int), 0, nv - 1), np.round((th % (2 * np.pi)) / (2 * np.pi) * na).astype(int) % na]; coberta = (y_ > Y0 + .012) & (y_ < Y1 - .008) & (np.hypot(C['P'][:, 0], C['P'][:, 2] - cz) < rf_ + .012); C = corta(C, ~coberta[C['I']].all(1)); print('pele sob a faixa', coberta.sum())  # escondida: sairia pela axila com o braco no alto
gx, gy = np.meshgrid((np.arange(1024) + .5) / 1024, (np.arange(512) + .5) / 512); fs = (gy * VO + .22 * np.sin(gx * 2 * np.pi + .6) + 10) % 1; vinco = .5 + .5 * np.sin(gx * 2 * np.pi * 9 + np.floor(gy * VO + .22 * np.sin(gx * 2 * np.pi + .6)) * 2.4)
k1 = (fs > .80 - .16 * vinco)[..., None]; k2 = (fs < .045)[..., None]; FXT = np.where(k2, hexa('#8d7a80'), np.where(k1, hexa('#d3c3bd'), hexa('#f7efe2'))); im_f = imagem(cv2.GaussianBlur(FXT.astype('f4'), (0, 0), .8))

# pele coberta pelo cinto fica escura: a malha da roupa tem furos, e por eles se ve so sombra
rp = ROUPA['P'][(ROUPA['P'][:, 1] > 1.0) & (ROUPA['P'][:, 1] < 1.30)]; ar_ = np.arctan2(rp[:, 0], rp[:, 2] - cz); mt = C['P'][C['I']].mean(1); ac_ = np.arctan2(mt[:, 0], mt[:, 2] - cz); topo_ = np.array([(lambda q: np.any((q > y + .008) & (q < y + .06)))(rp[np.abs((ar_ - a + np.pi) % (2 * np.pi) - np.pi) < .10][:, 1]) for a, y in zip(ac_, mt[:, 1])]) & (mt[:, 1] < 1.13)
n0 = len(C['P']); it = C['I'][topo_]; C = dict({k: np.r_[C[k], C[k][it.ravel()]] for k in 'PNUJW'}, I=np.r_[C['I'][~topo_], n0 + np.arange(it.size).reshape(-1, 3)]); C['U'][n0:] = A(.5, .50); print('pele escura sob o cinto', topo_.sum())

# ---------- mascara no lado da cabeca ----------
def gira(eixo, g): e = nrm(eixo); K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]]); return np.eye(3) + np.sin(g) * K + (1 - np.cos(g)) * K @ K
GR = np.pi / 180; CC = cabeca(A(0, 1.655, 0)); c0 = A(.002, 1.685, -.028); Q = gira(A(0, 0, 1), 12 * GR) @ gira(A(0, 1, 0), 58 * GR) @ gira(A(1, 0, 0), 24 * GR)
dir_ = Q @ A(0, 0, -1); MASC['N'] = sombra_lisa(MASC['P'], normais(MASC['P'], MASC['I']), .010, 2); MASC['P'] = (Q @ ((MASC['P'] - c0) * 1.0).T).T + CC + dir_ * .105 + A(0, .058, 0); MASC['N'] = (Q @ MASC['N'].T).T; MASC['J'] = np.full((len(MASC['P']), 4), ix('head')); MASC['W'] = np.tile(A(1, 0, 0, 0), (len(MASC['P']), 1)); print('mascara olha para', dir_.round(2))

# ---------- colar e cordao da mascara: tubos ----------
def tubo(pts, r, fecha=False, n=7):
    P = np.array(pts, float); m = len(P); T_ = nrm(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if fecha else nrm(np.gradient(P, axis=0)); r = np.broadcast_to(r, m); a = nrm(np.cross(T_, A(.13, .31, .94))); b = np.cross(T_, a); g = np.linspace(0, 2 * np.pi, n, endpoint=False)
    N_ = a[:, None] * np.cos(g)[None, :, None] + b[:, None] * np.sin(g)[None, :, None]; V_ = P[:, None] + N_ * r[:, None, None]; i, k = np.meshgrid(np.arange(m if fecha else m - 1), np.arange(n), indexing='ij'); i, k = i.ravel(), k.ravel(); i2, k2 = (i + 1) % m, (k + 1) % n
    return V_.reshape(-1, 3), N_.reshape(-1, 3), np.r_[np.c_[i * n + k, i2 * n + k, i * n + k2], np.c_[i * n + k2, i2 * n + k, i2 * n + k2]]
def junta(L_, cor, nome):  # L_: (P, N, I); os pesos vem da pele mais perto, ou da cabeca
    o = 0; P, N, I = [], [], []
    for p, n, i in L_: P.append(p); N.append(n); I.append(i + o); o += len(p)
    P, N, I = map(np.concatenate, (P, N, I)); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); m = (f * N[I].mean(1)).sum(1) < 0; I[m] = I[m][:, ::-1]; return dict(P=P, N=N, I=I, U=np.tile(A(cor, .5), (len(P), 1)))
def na_pele(q, folga):  # empurra para a frente ate ficar em cima da pele
    d, j = cKDTree(C['P']).query(q, 4); w = 1 / (d + 1e-3); w /= w.sum(1, keepdims=True); p = (C['P'][j] * w[..., None]).sum(1); n = nrm((C['N'][j] * w[..., None]).sum(1)); return p + n * folga
th = np.linspace(0, 2 * np.pi, 72, endpoint=False); fr_ = ss(-.15, 1, np.cos(th)); cz_ = jt('neck')[2]; al = 1.555 - .125 * fr_ ** 1.5; larg = .062 + .012 * fr_; q = np.stack([larg * np.sin(th), al, cz_ - (.060 + .055 * fr_) * np.cos(th)], 1)
for _ in range(6):
    e_ = na_pele(q, .0045) - q
    for _ in range(12): e_ = (np.roll(e_, 1, 0) + 2 * e_ + np.roll(e_, -1, 0)) / 4
    q = q + e_
ping = q[0] + A(0, -.018, -.006); L1 = [tubo(q, .0026, True)]; L2 = []
for a_ in (90, 30, 150): d_ = A(np.cos(a_ * GR), np.sin(a_ * GR), 0) * .0235; L2.append(tubo([ping - d_ * k + A(0, 0, .001 * a_ / 90) for k in (1.02, 1, .5, 0, -.5, -1, -1.02)], [.001, .0056, .0050, .0046, .0050, .0056, .001]))
COL = [junta(L1, .125, ''), junta(L2, .375, '')]
for m in COL: _, j = cKDTree(C['P']).query(m['P'] if m is COL[0] else np.tile(ping, (len(m['P']), 1))); m['J'], m['W'] = C['J'][j], C['W'][j]
laco = []  # cordao vermelho da mascara em volta da cabeca
n_ = nrm(np.cross(dir_, A(.35, .10, -1))); e1 = dir_ - n_ * (dir_ @ n_); e1 = nrm(e1); e2 = np.cross(n_, e1); laco = [CC + A(0, .045, .004) + (e1 * np.cos(t) * 1.0 + e2 * np.sin(t)) * .1235 for t in np.linspace(.75, 2 * np.pi - .75, 60)]
m = junta([tubo(laco, .0036)], .375, ''); m['J'] = np.full((len(m['P']), 4), ix('head')); m['W'] = np.tile(A(1, 0, 0, 0), (len(m['P']), 1)); COL.append(m)
AC_ = dict(I=np.concatenate([m['I'] + sum(len(x['P']) for x in COL[:k]) for k, m in enumerate(COL)]), **{c: np.concatenate([m[c] for m in COL]) for c in 'PNUJW'}); im_a = imagem(np.repeat(np.repeat(np.array([[hexa('#241a2c'), hexa('#c8202c'), hexa('#c8202c'), hexa('#c8202c')]]), 8, 0), 8, 1), 100)

# ---------- cabelo ----------
FU, BA, LU = hexa('#560d25'), hexa('#a3192d'), hexa('#d93a3a')
def tons(u, v):  # u: tom da mecha, v: raiz 0 -> ponta 1; faixas de cor com borda curta
    u = u[..., None]; v = v[..., None]; b = BA + (hexa('#bd2431') - BA) * v; f = FU + (hexa('#8a1628') - FU) * v; k = ss(.30, .34, u); c = f * (1 - k) + b * k; k = ss(.74, .78, u); return c * (1 - k) + (LU + (hexa('#ef5a48') - LU) * v) * k
gu, gv = np.meshgrid((np.arange(256) + .5) / 256, (np.arange(256) + .5) / 256); im_c = imagem(tons(gu, gv), 95)
K = PR['Ronin_Cabelo_HAIR']; hh = TEX0.shape[0]; lum = TEX0[np.clip((K['U'][:, 1] * hh).astype(int), 0, hh - 1), np.clip((K['U'][:, 0] * hh).astype(int), 0, hh - 1)] @ A(.5, .35, .15); v = solda(K['P']); nw = v.max() + 1; q = np.bincount(v, minlength=nw); lw = np.bincount(v, lum, nw) / q; F = v[K['I']]
g = coo_matrix((np.ones(6 * len(F)), (np.r_[F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]], np.r_[F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]])), shape=(nw, nw)).tocsr(); g = diags(1 / np.maximum(np.asarray(g.sum(1)).ravel(), 1)) @ g
for _ in range(2): lw = .5 * lw + .5 * (g @ lw)
u = np.argsort(np.argsort(lw)) / nw; K['U'] = np.stack([np.interp(u[v], [0, 1], [.02, .98]), np.clip(1 - (K['P'][:, 1] - .40) / 1.45, .02, .98)], 1)
SK, EI = cabeca(A(0, 1.655, -.002)), A(.099, .108, .111) * CAB; e = (K['P'] - SK) / (EI * 1.05); ne = np.linalg.norm(e, axis=1); m = (ne < 1) & (K['P'][:, 1] > SK[1] - .09); K['P'][m] = SK + (e[m] / np.maximum(ne[m], .05)[:, None]) * EI * 1.05 * (1 + .03 * ne[m][:, None])
c = K['P'][K['I']].mean(1); K = corta(K, ~((c[:, 2] < SK[2] - .035) & (c[:, 1] < SK[1] + .10) & (c[:, 1] > 1.42) & (np.abs(c[:, 0]) < .125))); K['N'] = sombra_lisa(K['P'], normais(K['P'], K['I']), .022, 3)
FR = base('franja'); FR['P'] = SK + (cabeca(FR['P']) - SK) * 1.012; FR['J'][:] = ix('head'); RS = base('raspado'); RS['P'] = veste(RS)
t = np.asarray(imgz('franja_T').convert('RGB')).astype(float).mean(-1); t = cv2.GaussianBlur(t, (0, 0), sigmaX=2.2, sigmaY=9); pr_ = np.argsort(np.argsort(t.ravel())).reshape(t.shape) / t.size; vv = np.linspace(0, 1, t.shape[0])[:, None] * np.ones_like(t); im_fr = imagem(tons(.24 + .62 * pr_, vv * .75), 94)
ra = np.asarray(imgz('raspado_T')).astype(float); t = ra[..., :3].mean(-1); o = np.clip((t - 120) / 110, 0, 1); im_ra = imagem(Image.fromarray(np.dstack([tons(.2 + .4 * o, o * 0), ra[..., 3]]).astype('u1'), 'RGBA'))

# ---------- rosto ----------
Ro = base('rosto'); P_, c_ = Ro['P'], (Ro['W'] * (Ro['J'] == ix('head'))).sum(1)[:, None]; Ro['P'] = veste(Ro); MO = Z['rosto_M'].astype(float) * CAB
def pinta_rosto():  # riscos vermelhos de raposa no canto dos olhos
    I = imgz('img8').convert('RGB'); S_ = 4; o = Image.new('L', (1024 * S_, 1024 * S_), 0); D = ImageDraw.Draw(o)
    for e_ in (0, 1):
        for p0, p1, p2, esp in (((258, 516), (222, 508), (180, 462), 25), ((252, 566), (226, 580), (190, 588), 17)):
            q0, q1, q2 = (A(1024 - p[0] if e_ else p[0], p[1]) for p in (p0, p1, p2))
            for t in np.linspace(0, 1, 160): c = (1 - t) ** 2 * q0 + 2 * t * (1 - t) * q1 + t * t * q2; r = esp * (.35 + .65 * np.sin(np.pi * min(1, t * 1.15 + .12)) ** .8) * (1 - t ** 3) / 2; D.ellipse([*(S_ * (c - r)), *(S_ * (c + r))], fill=255)
    return Image.composite(Image.new('RGB', I.size, (201, 38, 44)), I, o.resize(I.size, Image.LANCZOS))
def iris():  # azul -> ambar
    I = np.asarray(imgz('img5')).astype(float); c = I[..., :3]; k = c.max(-1) / 255; esc = np.interp(k, [0, .2, .45, .8, 1], [0, .22, .55, .95, 1])[..., None]; am = np.where(esc < .5, hexa('#3a0d08') + (hexa('#c65a10') - hexa('#3a0d08')) * esc * 2, hexa('#c65a10') + (hexa('#ffd65a') - hexa('#c65a10')) * (esc - .5) * 2); return Image.fromarray(np.dstack([am, I[..., 3]]).clip(0, 255).astype('u1'), 'RGBA')

# ---------- grava ----------
m_r = material('Ronin_Corpo_CLOTH', im_r); prim(ROUPA, m_r); prim(MASC, material('N00_Ronin_Mascara_CLOTH', im_r, dois=True)); prim(K, material('Ronin_Cabelo_HAIR', im_c)); prim(PR['Ronin_Luva_CLOTH'], material('Ronin_Luva_CLOTH', imagem(LUVA)))
prim(C, material('N00_Ronin_Body_00_SKIN', im_p)); prim(fx, material('N00_Ronin_Faixa_CLOTH', im_f)); prim(AC_, material('N00_Ronin_Colar_CLOTH', im_a)); prim(FR, material('N00_Ronin_Franja_HAIR', im_fr, dois=True)); prim(RS, material('N00_000_HairBack_00_HAIR', im_ra, modo='MASK'))
at = atributos(Ro); alvos = [dict(POSITION=poe(m.astype('<f4'), 'VEC3', 5126, 34962)) for m in MO]; ros, ig = [], {}
for k, m in enumerate(ME['rosto_mats']):
    i = m['img']; cor = m['vrm']['vectorProperties'].get('_Color', [1, 1, 1, 1])[:3]
    if i not in ig: ig[i] = imagem(pinta_rosto()) if i == 8 else imagem(iris(), 95) if i == 5 else imagem(Z[f'img{i}'].tobytes())
    if 'Brow' in m['nome']: cor = [.42, .06, .09]
    if 'Extra' in m['nome']: continue
    ros.append(dict(attributes=at, indices=poe(Z[f'rosto_I{k}'].ravel().astype('<u4'), 'SCALAR', 5125, 34963), material=material(m['nome'], ig[i], cor, m['mat'].get('alphaMode', 'OPAQUE'), m['vrm'], m['mat'].get('doubleSided', False)), mode=4, targets=alvos))
g = G0; ib = acc(g['skins'][0]['inverseBindMatrices']); g['skins'][0]['inverseBindMatrices'] = poe(ib.astype('<f4'), 'MAT4', 5126); g['nodes'].append(dict(name='Rosto', mesh=1, skin=0)); g['scenes'][0]['nodes'].append(len(g['nodes']) - 1)
g.update(bufferViews=BV, accessors=AC, images=IMGS, textures=[dict(sampler=0, source=i) for i in range(len(IMGS))], materials=MAT, meshes=[dict(name='Corpo', primitives=PRIM), dict(name='Rosto', primitives=ros, weights=[0.] * len(MO), extras=dict(targetNames=ME['alvos']))], buffers=[dict(byteLength=len(dados))]); g['asset']['generator'] = 'anime-ronin.py'
V = g['extensions']['VRM']; cg = V['secondaryAnimation']['colliderGroups']; no = lambda n: ix(n) + 2; de_ = {c['node']: c for c in cg}  # ombro novo: a juba passa por fora dele
v3 = lambda x_, y_, z_: dict(x=x_, y=y_, z=z_); de_[no('upperChest')]['colliders'] += [dict(offset=v3(-.10, .115, .02), radius=.085), dict(offset=v3(.10, .115, .02), radius=.085)]; de_[no('leftUpperArm')]['colliders'] = [dict(offset=v3(0, 0, 0), radius=.085), dict(offset=v3(-.11, 0, 0), radius=.07)]
V['materialProperties'] = MTO; V['exporterVersion'] = 'anime-ronin'; V['blendShapeMaster'] = dict(blendShapeGroups=[dict(name=y['name'], presetName=y['presetName'], isBinary=False, materialValues=[], binds=[dict(mesh=1, index=b['index'], weight=b['weight']) for b in y['binds']]) for y in ME['grupos']])
os.makedirs(SAI, exist_ok=True)
for f in os.listdir(SAI): os.remove(os.path.join(SAI, f))
for n, b in arqs.items(): open(os.path.join(SAI, n), 'wb').write(b)
json.dump(dict(gltf=g, dados=base64.b64encode(bytes(dados)).decode()), open(MOD + '/ronin.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print('json', round(os.path.getsize(MOD + '/ronin.json') / 1e6, 1), 'MB, imagens', round(sum(map(len, arqs.values())) / 1e6, 2), 'MB')
