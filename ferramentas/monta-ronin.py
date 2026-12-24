# Faz o corpo do Ronin a partir do modelo do Tripo (malha leve, sem ossos):
#   python -I ferramentas/monta-ronin.py caminho/modelo.glb
# Tira a espada que vem nos ombros, cria o esqueleto e os pesos, abre os bracos em pose T, alonga o antebraco,
# poe mola no cabelo e grava em jogo/modelos/ronin.json + jogo/modelos/ronin/*.webp, o formato que o heroi.js le.
# As maos do arquivo sao um bloco so, sem dedos: do meio do braco para baixo entram os bracos de bracos-base.npz
# (tirados do Base_Male.vrm do VRoid, licenca CC0), com a forma e a cor do braco dele. Na direita, luva e atadura.
# Eixos da entrada: +z frente, +x esquerda dele, altura 1. Na saida: -z frente, -x esquerda, metros.
import base64, io, json, os, struct, sys
try:
    import numpy as np, scipy
    from PIL import Image
except ModuleNotFoundError:  # com -I o Python ignora os pacotes do usuario
    import site; sys.path.append(site.getusersitepackages())
    import numpy as np
    from PIL import Image
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'jogo')
ESC, X0, Z0 = 2.0, .006, .05
A = lambda *v: np.array(v, float)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

BB = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bracos-base.npz')); BJ = BB['J']; BO = BB['OS'].tolist(); MAO = 1.06  # braco esquerdo: x negativo, metros
# ---------- entrada ----------
bruto = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', bruto[12:16])[0]; G = json.loads(bruto[20:20 + n]); BIN = bruto[28 + n:]
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; d = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4', 5122: '<i2', 5120: 'i1', 5121: 'u1'}[a['componentType']])
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or c * d.itemsize
    r = np.lib.stride_tricks.as_strided(np.frombuffer(BIN, 'u1')[o:], (a['count'], c * d.itemsize), (st, 1)).tobytes(); r = np.frombuffer(r, d).reshape(-1, c)
    return r / np.iinfo(d).max if a.get('normalized') else r
pr = G['meshes'][0]['primitives'][0]; at = pr['attributes']
P = acc(at['POSITION']).astype(float); UV = acc(at['TEXCOORD_1']).astype(float); I = acc(pr['indices']).reshape(-1, 3).astype(np.int64)  # as cores estao no segundo mapa
im = G['images'][G['textures'][G['materials'][pr['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; bv = G['bufferViews'][im['bufferView']]
TEX = Image.open(io.BytesIO(BIN[bv.get('byteOffset', 0):][:bv['byteLength']])).convert('RGB')

# ---------- pecas ----------
W, inv = np.unique(np.round(P * 20000).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel(); W = W / 20000; F = inv[I]
def ares(F): i = np.r_[F[:, 0], F[:, 1], F[:, 2]]; j = np.r_[F[:, 1], F[:, 2], F[:, 0]]; g = coo_matrix((np.ones(len(i)), (i, j)), shape=(len(W),) * 2).tocsr(); g = g + g.T; g.data[:] = 1; return g
k, L = connected_components(ares(F), directed=False); q = np.bincount(L[F[:, 0]], minlength=k); o = np.argsort(-q, kind='stable'); r = np.empty(k, int); r[o] = np.arange(k); L = r[L]
tx = np.asarray(TEX) / 1.; h, w = tx.shape[:2]; cuv = UV[I].mean(1); cor = tx[np.clip((cuv[:, 1] * h).astype(int), 0, h - 1), np.clip((cuv[:, 0] * w).astype(int), 0, w - 1)]
fl = L[F[:, 0]]; med = np.array([np.median(cor[fl == i], 0) for i in range(k)]); cen = np.array([W[L == i].mean(0) for i in range(k)]); R_, G_, B_ = med.T
CAB = (R_ > 50) & (G_ < 34) & (B_ < 46) & (R_ > 1.9 * B_) & (R_ > 2.6 * G_)
CORPO, BRACO = [1, 2, 3, 7], 4
for i in np.where(CAB)[0]:  # enfeites vermelhos da roupa nao sao cabelo
    if cen[i][2] > .06 and cen[i][1] < .78 and abs(cen[i][0]) < .15 or cen[i][1] < .19: CAB[i] = False
def eixo(p, pts):  # distancia ate uma linha quebrada
    d = np.full(len(p), 9.)
    for a, b in zip(pts[:-1], pts[1:]): t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); d = np.minimum(d, np.linalg.norm(p - a - t[:, None] * (b - a), axis=1))
    return d
ESP_E = [A(.30, .762, .077), A(.142, .785, .045), A(.0, .795, .012)]; ESP_D = [A(-.33, .745, .13), A(-.205, .771, .085), A(-.10, .79, .045), A(0, .79, .015)]
esp = (np.minimum(eixo(cen, ESP_E), eixo(cen, ESP_D)) < .026) & (R_ < 150) & ~CAB; esp[CORPO + [BRACO]] = False
esp |= (cen[:, 1] > .73) & (cen[:, 0] < -.09) & (cen[:, 0] > -.15) & (R_ > 1.6 * G_) & (B_ > 1.5 * G_) & ~CAB  # fitas roxas da bainha
amarelo = (R_ > 1.2 * G_) & (G_ > 1.5 * B_); roxo = (R_ > 1.6 * G_) & (B_ > 1.5 * G_); esp |= (np.minimum(eixo(cen, ESP_E), eixo(cen, ESP_D)) < .045) & (np.abs(cen[:, 0]) > .1) & (amarelo & (R_ < 176) | roxo) & ~CAB & (np.arange(k) > 7)
esp |= (cen[:, 0] > .235) & (cen[:, 1] > .73) & ~CAB  # pomo
esp |= (q[o] <= 8) | (q[o] < 120) & ~CAB & (cen[:, 0] > .14) & (cen[:, 1] < .62) & (R_ > 1.8 * G_)
solto = cKDTree(W[np.isin(L, np.where(q[o] >= 150)[0])])  # migalhas longe de tudo
for i in range(k):
    if q[o][i] < 150 and solto.query(W[L == i])[0].min() > (.004 if CAB[i] else .012) or CAB[i] and q[o][i] < 40 and solto.query(W[L == i])[0].min() > .0022: esp[i] = True
fora = esp[fl]
# a bainha esta fundida no antebraco: corta o tubo e deixa so o braco
v = W[F]; m = fl == BRACO; c = v.mean(1); dt = eixo(c, ESP_D); cr, cg, cb = cor.T
da = eixo(c, [A(-.168, .655, .056), A(-.184, .71, .064), A(-.195, .75, .064), A(-.205, .78, .065)]); longe = eixo(v.reshape(-1, 3), [A(-.168, .655, .056), A(-.184, .71, .064), A(-.195, .75, .064), A(-.205, .78, .065)]).reshape(-1, 3).max(1); verde = cg > .97 * cr; bege = (cr > 85) & (cb > .7 * cr)
fora |= m & ((c[:, 0] < -.236) | (c[:, 0] > -.166) | (dt < .034) & (da > .0185) & (c[:, 1] < .802) & ~verde & ~bege | (longe > .0205) & (dt < .05) & ((c[:, 1] < .80) & ~verde | (c[:, 1] < .779)) & ~bege | (dt < .0215) & (da > .0185) & (c[:, 2] > .0815))
perto = (eixo(c, ESP_E) < .045) & (c[:, 0] > .1) & ~CAB[fl]
fora |= perto & ((cr > 1.5 * cg) & (cb > 1.3 * cg) & (cr < 170) | (cb < .55 * cr) & (cg > .55 * cr) & (cr > 60))

# ---------- esqueleto na pose do arquivo ----------
OSSO = {}
def osso(n, pai, p, t=None): OSSO[n] = dict(i=len(OSSO), pai=pai, p=A(*p), t=A(*(t or p)))
osso('hips', None, (X0, .50, Z0)); osso('spine', 'hips', (X0, .565, .060)); osso('chest', 'spine', (X0, .61, .060)); osso('upperChest', 'chest', (X0, .66, .054)); osso('neck', 'upperChest', (X0, .768, .040)); osso('head', 'neck', (X0, .806, .044))
ARM = .122; ANT = .112
for s, S, o_, c_, p_ in (('left', 1, (.097, .737, .042), (.199, .705, .048), (.203, .768, .047)), ('right', -1, (-.082, .737, .046), (-.184, .700, .062), (-.205, .777, .064))):
    y, z = .737, .044; x = X0 + S * .091
    osso(s + 'Shoulder', 'upperChest', (X0 + S * .022, .748, .045)); osso(s + 'UpperArm', s + 'Shoulder', o_, (x, y, z)); osso(s + 'LowerArm', s + 'UpperArm', c_, (x + S * ARM, y, z)); osso(s + 'Hand', s + 'LowerArm', p_, (x + S * (ARM + ANT), y, z))
    for d in ('Index', 'Middle', 'Ring', 'Little', 'Thumb'):
        pai = s + 'Hand'
        for j, J in enumerate(('Proximal', 'Intermediate', 'Distal')): e_ = (BJ[BO.index(d + str(j + 1))] - BJ[2]) * MAO / ESC; osso(s + d + J, pai, p_, (x + S * (ARM + ANT) - S * e_[0], y + e_[1], z - e_[2])); pai = s + d + J
for s, S, a, b, c_, d in (('left', 1, (.064, .475, .055), (.076, .262, .050), (.100, .055, .016), (.106, .02, .075)), ('right', -1, (-.054, .475, .050), (-.076, .262, .034), (-.087, .055, .004), (-.093, .02, .063))):
    x = X0 + S * .056; osso(s + 'UpperLeg', 'hips', a, (x, .475, .050)); osso(s + 'LowerLeg', s + 'UpperLeg', b, (x, .262, .053)); osso(s + 'Foot', s + 'LowerLeg', c_, (x, .055, .040)); osso(s + 'Toes', s + 'Foot', d, (x, .02, .099))
MECHA = dict(a=[(0, .83, -.03), (-.04, .74, -.06), (-.07, .65, -.07), (-.03, .58, -.08), (.05, .545, -.07), (.13, .50, -.04), (.19, .42, -.01), (.21, .32, 0), (.22, .21, -.01)], b=[(.02, .83, -.03), (.03, .74, -.07), (.05, .66, -.08), (.11, .60, -.05), (.17, .55, -.01), (.22, .47, .03), (.24, .38, .04), (.23, .27, 0)], c=[(-.06, .82, -.01), (-.12, .75, -.005), (-.145, .67, -.015), (-.155, .59, -.03), (-.15, .53, -.04)])
for n, pts in MECHA.items():
    pai = 'head'
    for j, p in enumerate(pts): osso(f'cab_{n}{j}', pai, p); pai = f'cab_{n}{j}'
NB = len(OSSO); ix = lambda n: OSSO[n]['i']; pp = lambda n: OSSO[n]['p']; tt = lambda n: OSSO[n]['t']

# ---------- pesos ----------
H = np.zeros((len(W), NB)); x, y, z = W.T; vL = L
def reparte(m, peso, nomes_cortes):  # do primeiro ao ultimo osso, trocando em cada altura
    r = peso.copy()
    for n, f in nomes_cortes: H[m, ix(n)] += r * (1 - f); r = r * f
    return r
corpo = np.isin(vL, CORPO + [BRACO])
m = np.where(corpo)[0]; p = W[m]; px, py, pz = p.T; livre = np.ones(len(m))
for s, S in (('left', 1), ('right', -1)):
    a, b, c = pp(s + 'UpperArm'), pp(s + 'LowerArm'), pp(s + 'Hand'); u, f = nrm(b - a), nrm(c - b); larga = S < 0
    lado = np.maximum(ss(.655, .705, py), ss(.095, .125, px * S)) * (py > .6) * (px * S > .04); braco = ss(-.026, .03, (p - a) @ u) * lado
    braco = np.where(vL[m] == BRACO, 1. if S < 0 else 0., braco)
    n_ = nrm(u + f); ra = .034 if larga else .02; ante = ss(-ra, ra, (p - b) @ n_) * ((p - b) @ f > -.05); al = (p - c) @ f; mao = ss(-.007, .007, al) * (ante > .5)
    if S < 0: mao = np.where(vL[m] == 1, 0, mao)
    H[m, ix(s + 'UpperArm')] += braco * (1 - ante); H[m, ix(s + 'LowerArm')] += braco * ante * (1 - mao); H[m, ix(s + 'Hand')] += braco * ante * mao; livre -= braco
livre = np.clip(livre, 0, 1)
perna = 1 - ss(.415, .515, py); esq = ss(-.022, .022, px - X0); tras = ss(.022, -.004, pz) * ss(.29, .33, py) * ss(.07, .045, np.abs(px - X0)); perna = perna * (1 - .72 * tras)
for s, e in (('left', esq), ('right', 1 - esq)):
    w_ = livre * perna * e; pe = pp(s + 'Foot'); r = reparte(m, w_, [(s + 'UpperLeg', ss(.305, .222, py)), (s + 'LowerLeg', ss(.078, .046, py))]); H[m, ix(s + 'Foot')] += r * (1 - ss(-.012, .014, pz - pp(s + 'Toes')[2])); H[m, ix(s + 'Toes')] += r * ss(-.012, .014, pz - pp(s + 'Toes')[2])
r = reparte(m, livre * (1 - perna), [('hips', ss(.52, .59, py)), ('spine', ss(.58, .635, py)), ('chest', ss(.63, .69, py)), ('upperChest', ss(.752, .782, py)), ('neck', ss(.785, .812, py))]); H[m, ix('head')] += r
def alisa(m, n, k=.5):
    g = ares(F)[m][:, m]; g = diags(1 / np.maximum(np.asarray(g.sum(1)).ravel(), 1)) @ g; h = H[m]
    for _ in range(n): h = h * (1 - k) + (g @ h) * k
    H[m] = h
alisa(m, 10)
# cabelo: preso na cabeca em cima, seguindo as mechas com mola embaixo
hc = CAB[vL]; mc = np.where(hc)[0]; p = W[mc]; seg = []
for n, pts in MECHA.items():
    for j in range(len(pts) - 1): seg.append((f'cab_{n}{j}', A(*pts[j]), A(*pts[j + 1])))
D = np.stack([eixo(p, [a, b]) for _, a, b in seg], 1); w_ = 1 / (D + .012) ** 5; w_ /= w_.sum(1, keepdims=True); topo = np.maximum(ss(.70, .82, p[:, 1]), ss(.03, .06, p[:, 2]) * ss(.62, .72, p[:, 1]))
for j, (n, _, _) in enumerate(seg): H[mc, ix(n)] = w_[:, j] * (1 - topo)
H[mc, ix('head')] = topo; alisa(mc, 14)
# cada peca solta pequena vai inteira com a parte do corpo em que encosta
arv = cKDTree(W[corpo])
Hc = H[corpo]
for i in range(k):
    if CAB[i]:
        if cen[i][1] > .80:
            v_ = np.where(vL == i)[0]; H[v_] = 0; H[v_, ix('head')] = 1
        continue
    if i in CORPO + [BRACO]: continue
    v_ = np.where(vL == i)[0]; _, j = arv.query(W[v_], 4); H[v_] = Hc[j].mean((0, 1))
    if cen[i][1] > .735 and abs(cen[i][0] - .035) < .03 and cen[i][2] > .06: H[v_] = 0; H[v_, ix('head')] = 1  # brinco
H /= H.sum(1, keepdims=True)

# ---------- da pose do arquivo para a pose T ----------
def qeixo(a, g): a = nrm(np.asarray(a, float)); g = np.asarray(g, float); return np.concatenate([np.sin(g / 2)[..., None] * a, np.cos(g / 2)[..., None]], -1)
def qentre(a, b): a, b = nrm(a), nrm(b); return nrm(np.append(np.cross(a, b), 1 + a @ b))
def qm(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0); return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def qr(q, v): t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)
N0 = W.copy(); PT = W.copy()
for s, S, g_ in (('left', 1, ESP_E[1] - ESP_E[0]), ('right', -1, ESP_D[2] - ESP_D[1])):
    a, b, c = pp(s + 'UpperArm'), pp(s + 'LowerArm'), pp(s + 'Hand'); u, f = nrm(b - a), nrm(c - b); lu, lf = np.linalg.norm(b - a), np.linalg.norm(c - b)
    wm = H[:, ix(s + 'Hand')]; wf = H[:, ix(s + 'LowerArm')] + wm; wa = H[:, ix(s + 'UpperArm')] + wf; mm = wa > 1e-4; p = PT[mm]; wa, wf, wm = wa[mm], wf[mm], wm[mm]
    al = np.clip((p - b) @ f, 0, lf); p = p + (wf * al * (ANT / lf - 1))[:, None] * f; al = np.clip((p - a) @ u, 0, lu); p = p + (wa * al * (ARM / lu - 1))[:, None] * u
    b2 = a + u * ARM; c2 = b2 + f * ANT
    g = S * np.pi / 2 * ss(0, 1, np.maximum((p - a) @ u / ARM, wf)) * wa; q1 = qeixo(u, g); p = a + qr(q1, p - a); Q = qeixo(u, np.array(S * np.pi / 2)); f2 = qr(Q, f); g2 = qr(Q, nrm(g_)); c2 = b2 + f2 * ANT
    # ombro, cotovelo e punho: gira cada parte ate o eixo do braco
    X = A(S, 0, 0); qa = qentre(u, X); qb = qentre(f2, X); g3 = qr(qb, g2); qh = qm(qeixo(A(0, 0, 1), np.array(S * .44)), qm(qentre(g3, A(0, 0, 1)), qb)); T0, T1, T2 = tt(s + 'UpperArm'), tt(s + 'LowerArm'), tt(s + 'Hand')
    I4 = A(0, 0, 0, 1); parte = [(1 - wa, I4, np.zeros(3), T0 - a), (wa - wf, qa, a, T0), (wf - wm, qb, b2, T1), (wm, qh, c2, T2)]
    Qr = np.zeros((len(p), 4)); Qd = np.zeros((len(p), 4))
    for w_, q_, de, para in parte:
        t_ = para - qr(q_, de) if q_ is not I4 else para * 0; q_ = q_ if q_ @ qb >= 0 or q_ is I4 else -q_; d_ = .5 * qm(np.append(t_, 0), q_); Qr += w_[:, None] * q_; Qd += w_[:, None] * d_
    l = np.linalg.norm(Qr, axis=1, keepdims=True); Qr /= l; Qd /= l; con = Qr * A(-1, -1, -1, 1); p = qr(Qr, p) + 2 * qm(Qd, con)[:, :3]; PT[mm] = p
for s in ('left', 'right'):
    n = [s + j for j in ('UpperLeg', 'LowerLeg', 'Foot', 'Toes')]; a, b, c, d = map(pp, n); ta, tb, tc, td = map(tt, n); w1, w2, w3 = H[:, ix(n[0])], H[:, ix(n[1])], H[:, ix(n[2])] + H[:, ix(n[3])]
    q1, q2 = qentre(b - a, tb - ta), qentre(c - b, tc - tb); D_ = d - c; D_[1] = 0; E_ = td - tc; E_[1] = 0; q3 = qentre(D_, E_)
    PT += w1[:, None] * (qr(q1, W - a) + ta - W) + w2[:, None] * (qr(q2, W - b) + tb - W) + w3[:, None] * (qr(q3, W - c) + tc - W)
# do meio do braco esquerdo para baixo e o antebraco e a mao da direita saem; guarda a forma e a cor do esquerdo para o braco novo
cP = PT[F].mean(1); CORTE = tt('leftUpperArm')[0] + .43 * ARM; be_ = ~CAB[fl] & (H[F].mean(1)[:, [ix('leftUpperArm'), ix('leftLowerArm'), ix('leftHand')]].sum(1) > .85); velho = ~fora & be_ & (fl == 2) & (cP[:, 0] > CORTE - .035)
VP, VC = cP[velho], cor[velho]; fora |= be_ & (cP[:, 0] > CORTE); toco = np.unique(F[~fora & ~CAB[fl] & (be_ | (cP[:, 0] > tt('leftUpperArm')[0] + .10 * ARM))]); PT[toco, 0] = np.minimum(PT[toco, 0], CORTE)  # borda reta
fora |= (fl == BRACO) | ~CAB[fl] & (cP[:, 0] < tt('rightHand')[0] + .004)
# a faixa do peito vem furada do lado: um forro da mesma cor, 3 mm para dentro dela, fecha o que se ve pelos furos
cF = PT[F].mean(1); pe = np.where(~fora & (fl == 2) & (cF[:, 1] > .612) & (cF[:, 1] < .705) & (np.abs(cF[:, 0]) < .13))[0]
pe = pe[(cor[pe].min(1) > 90) & (cor[pe][:, 0] < 1.25 * cor[pe][:, 2] + 12)]; ex = np.array([np.median(cF[pe][:, 0]), 0, (cF[pe][:, 2].min() + cF[pe][:, 2].max()) / 2]); dl = cF[pe] - ex
ya, yb = np.percentile(cF[pe][:, 1], [2, 98]); nl, nc = 9, 48; yy_ = np.linspace(ya, yb, nl); aa_ = np.linspace(-np.pi, np.pi, nc, endpoint=False); R2 = np.full((nl, nc), np.nan); an2 = np.arctan2(dl[:, 0], dl[:, 2]); ra2 = np.hypot(dl[:, 0], dl[:, 2])
for i_, y_ in enumerate(yy_):
    for j_, a_ in enumerate(aa_):
        q_ = (np.abs(cF[pe][:, 1] - y_) < .012) & (np.abs((an2 - a_ + np.pi) % (2 * np.pi) - np.pi) < .12)
        if q_.sum() > 2: R2[i_, j_] = np.percentile(ra2[q_], 60) - .0035
print('forro', len(pe), 'faces, cobre', round(float(np.isfinite(R2).mean()), 2), 'eixo', ex.round(3), 'y', ya.round(3), yb.round(3))
vf = np.stack([ex[0] + np.nan_to_num(R2) * np.sin(aa_), np.repeat(yy_[:, None], nc, 1), ex[2] + np.nan_to_num(R2) * np.cos(aa_)], -1).reshape(-1, 3); okv = np.isfinite(R2).ravel()
i0 = (np.arange(nl - 1)[:, None] * nc + np.arange(nc)).ravel(); i1 = (np.arange(nl - 1)[:, None] * nc + (np.arange(nc) + 1) % nc).ravel(); qf = np.r_[np.c_[i0, i1, i0 + nc], np.c_[i1, i1 + nc, i0 + nc]]; qf = qf[okv[qf].all(1)]
claro = pe[np.argsort(cor[pe].sum(1))[len(pe) // 2]]; b0, p0 = len(W), len(P); perto_ = np.unique(F[pe]); _, vz_ = cKDTree(PT[perto_]).query(vf, 6)
W = np.r_[W, vf]; PT = np.r_[PT, vf]; H = np.r_[H, H[perto_][vz_].mean(1)]; P = np.r_[P, vf]; UV = np.r_[UV, np.tile(UV[I[claro]].mean(0), (len(vf), 1))]; inv = np.r_[inv, b0 + np.arange(len(vf))]
I = np.r_[I, qf + p0]; F = inv[I]; fora = np.r_[fora, np.zeros(len(qf), bool)]; fl = np.r_[fl, np.full(len(qf), 1)]
# tampa os buracos: o da bainha no punho e os furos da faixa do peito
Fv = F[~fora]; Iv = I[~fora]; fv = fl[~fora]
ar = np.r_[Fv[:, [0, 1]], Fv[:, [1, 2]], Fv[:, [2, 0]]]; mk = np.isin(np.r_[fv, fv, fv], [2]); ori = np.r_[Iv[:, [0, 1]], Iv[:, [1, 2]], Iv[:, [2, 0]]][mk]; ar = ar[mk]; ch = {(a, b) for a, b in ar}; bor = {a: (b, o) for (a, b), o in zip(ar, ori) if (b, a) not in ch}
novos = []
while bor:
    a0 = next(iter(bor)); volta = []; a = a0
    while a in bor: b, o_ = bor.pop(a); volta.append((a, o_)); a = b
    if 2 < len(volta) < 40: meio = volta[0][1][0]; novos += [(o_[1], o_[0], meio) for _, o_ in volta[1:-1]]
Fv0 = inv[np.array(novos)[:, 0]] if novos else 0; print('tampa', len(novos), 'triangulos')
ORIG = len(Iv)
if novos:  # cada remendo usa uma cor so, a do vizinho
    nv_ = np.array(novos); b0 = len(P); P = np.r_[P, P[nv_.ravel()]]; UV = np.r_[UV, UV[np.repeat(nv_[:, 0], 3)]]; inv = np.r_[inv, inv[nv_.ravel()]]; Iv = np.r_[Iv, b0 + np.arange(nv_.size).reshape(-1, 3)]; fv = np.r_[fv, L[Fv0]]; Fv = inv[Iv]

# ---------- saida ----------
sai = lambda p: (p - A(X0, 0, Z0)) * A(-ESC, ESC, -ESC)
Nn = np.zeros_like(PT); fn = np.cross(PT[Fv[:, 1]] - PT[Fv[:, 0]], PT[Fv[:, 2]] - PT[Fv[:, 0]])
for j in range(3): np.add.at(Nn, Fv[:, j], fn)
Nn = nrm(Nn) * A(-1, 1, -1)
corv = tx[np.clip((UV[Iv].mean(1)[:, 1] * h).astype(int), 0, h - 1), np.clip((UV[Iv].mean(1)[:, 0] * w).astype(int), 0, w - 1)]; r_, g_, b_ = corv.T
alto = PT[Fv].mean(1)[:, 1]; pele = (fv == 2) & (alto < .80)  # acima disso e a mascara
grupo = np.where(CAB[fv], 2, np.where(pele, 1, 0)); NOMES = ['Ronin_Corpo_CLOTH', 'Ronin_Pele_SKIN', 'Ronin_Cabelo_HAIR']
os.makedirs(RAIZ + '/modelos/ronin', exist_ok=True)
for f in os.listdir(RAIZ + '/modelos/ronin'): os.remove(RAIZ + '/modelos/ronin/' + f)
# cores: borda de ilha que pegou o fundo e pele que ficou com cor de cabelo ganham a cor certa do vizinho
import cv2
from scipy.ndimage import distance_transform_edt
tri = np.round(UV[Iv] * A(w, h) - .5).astype(np.int32); idt = np.full((h, w), -1, np.int32)
for i, t_ in enumerate(tri[:ORIG]): cv2.fillConvexPoly(idt, t_, i)
mk = (idt >= 0).astype('u1'); ce = PT[Fv].mean(1); T3 = np.asarray(TEX).astype(float)
ruim_c = lambda c_: (c_[..., 0] > 1.74 * c_[..., 1]) | (c_.max(-1) < 80)
tp = np.where(pele)[0]; bom = tp[~ruim_c(corv[tp])]; _, vz = cKDTree(ce[bom]).query(ce[tp], 7); certo = np.zeros((len(Iv), 3)); certo[tp] = np.median(corv[bom][vz], 1)
ep = np.zeros(len(Iv) + 1, bool); ep[tp] = ~((ce[tp][:, 2] > .07) & (np.abs(ce[tp][:, 0] - X0) < .045) & (ce[tp][:, 1] > .702)); rm = ep[idt] & ruim_c(T3); T3[rm] = certo[idt[rm]]; print('pele corrigida', rm.sum(), 'texels')
_, ilha = cv2.connectedComponents(mk, connectivity=4); den = cv2.erode(mk, np.ones((3, 3), 'u1')); d_, (yy, xx) = distance_transform_edt(den == 0, return_indices=True)
troca = (mk > 0) & (den == 0) & (d_ < 2.5) & (ilha[yy, xx] == ilha); T3[troca] = T3[yy, xx][troca]
_, (yy, xx) = distance_transform_edt(mk == 0, return_indices=True); TEX = Image.fromarray(T3[yy, xx].astype('u1'))
TEX.save(RAIZ + '/modelos/ronin/0.webp', quality=90, method=6)
dados = bytearray(); BV, AC = [], []
def poe(a, tipo, comp, alvo=None, norm=False):
    while len(dados) % 4: dados.append(0)
    BV.append(dict(buffer=0, byteOffset=len(dados), byteLength=a.nbytes, **({'target': alvo} if alvo else {}))); dados.extend(a.tobytes())
    AC.append(dict(bufferView=len(BV) - 1, componentType=comp, count=len(a), type=tipo, **({'normalized': True} if norm else {}), **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if tipo == 'VEC3' and comp == 5126 else {}))); return len(AC) - 1
# ---------- bracos com dedos ----------
def divide(P, U, H, I, longe):  # corta as arestas compridas do braco para ele poder ganhar musculo
    while True:
        e = np.r_[I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]; e.sort(1); e = np.unique(e, axis=0); m = (np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1) > longe) & (P[e].max(1)[:, 0] > BJ[2][0] + .004)
        if not m.any(): return P, U, H, I
        e = e[m]; meio = {(a, b): len(P) + i for i, (a, b) in enumerate(e.tolist())}; P, U, H = (np.r_[X, (X[e[:, 0]] + X[e[:, 1]]) / 2] for X in (P, U, H)); N = []
        for a, b, c in I.tolist():
            for _ in range(3):  # gira ate a aresta cortada ficar na frente
                ab, bc, ca = (meio.get((min(x_), max(x_))) for x_ in ((a, b), (b, c), (c, a)))
                if ab is None and (bc is not None or ca is not None) or ab is not None and bc is None and ca is not None: a, b, c = b, c, a
            ab, bc, ca = (meio.get((min(x_), max(x_))) for x_ in ((a, b), (b, c), (c, a)))
            if ab is None: N.append((a, b, c))
            elif bc is None and ca is None: N += [(a, ab, c), (ab, b, c)]
            elif ca is None: N += [(ab, b, bc), (a, ab, bc), (a, bc, c)]
            elif bc is None: N += [(a, ab, ca), (ab, b, c), (ab, c, ca)]
            else: N += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
        I = np.array(N)
def normais(p, I):
    _, v_ = np.unique(np.round(p * 1e5).astype(np.int64), axis=0, return_inverse=True); v_ = v_.ravel(); t = v_[I]; n = np.zeros((v_.max() + 1, 3)); f = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]])
    for j in range(3): np.add.at(n, t[:, j], f)
    return nrm(n)[v_]
def mapa(p, U, I, T):  # posicao 3D de cada texel
    M = np.full((T, T, 3), np.nan); uv = U * T - .5
    for t in I:
        a, b, c = uv[t]; x0, y0 = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 2, T); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); v_ = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / d; w_ = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / d; m = (v_ > -.02) & (w_ > -.02) & (v_ + w_ < 1.02)
        M[gy[m], gx[m]] = p[t[0]] + v_[m][:, None] * (p[t[1]] - p[t[0]]) + w_[m][:, None] * (p[t[2]] - p[t[0]])
    return M
def grava(img, M, nome):  # repete a borda para fora das ilhas
    _, (yy, xx) = distance_transform_edt(np.isnan(M[..., 0]), return_indices=True); Image.fromarray(np.clip(img[yy, xx], 0, 255).astype('u1')).save(RAIZ + '/modelos/ronin/' + nome, quality=90, method=6)
bracos = []
def poe_braco(p, U, h, I, lado):
    hh = np.zeros((len(p), NB))
    for j, n in enumerate(BO): hh[:, ix(lado + (n if j < 3 else n[:-1] + ('Proximal', 'Intermediate', 'Distal')[int(n[-1]) - 1]))] = h[:, j]
    o_ = np.argsort(-hh, 1)[:, :4]; w_ = np.take_along_axis(hh, o_, 1); w_ /= w_.sum(1, keepdims=True); w8 = np.round(w_ * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    bracos.append(dict(attributes=dict(POSITION=poe(p.astype('<f4'), 'VEC3', 5126, 34962), NORMAL=poe(normais(p, I).astype('<f4'), 'VEC3', 5126, 34962), TEXCOORD_0=poe(U.astype('<f4'), 'VEC2', 5126, 34962), JOINTS_0=poe(o_.astype('u1'), 'VEC4', 5121, 34962), WEIGHTS_0=poe(w8.astype('u1'), 'VEC4', 5121, 34962, True)), indices=poe(I.ravel().astype('<u4'), 'SCALAR', 5125, 34963), material=3 + len(bracos), mode=4)); print('braco', lado, len(I), 'triangulos')
b_tex = np.asarray(Image.open(io.BytesIO(BB['TEX'].tobytes())).convert('RGB')).astype(float); TB = len(b_tex)
P0, U0, H0, I0 = divide(BB['P'].astype(float), BB['U'].astype(float), BB['H'].astype(float), BB['I'].astype(int), .016)
Ja, Jb, Jc = BJ[:3]; Ta, Tb, Tc = (sai(tt('left' + n)) for n in ('UpperArm', 'LowerArm', 'Hand'))
u1 = (P0[:, 0] - Ja[0]) / (Jb[0] - Ja[0]); u2 = (P0[:, 0] - Jb[0]) / (Jc[0] - Jb[0]); um = np.where(u2 < 0, u1, 1 + u2)  # 0 ombro, 1 cotovelo, 2 punho
ax = np.where((u2 < 0)[:, None], Ja + u1[:, None] * (Jb - Ja), Jb + np.clip(u2, 0, 1)[:, None] * (Jc - Jb)); tx_ = np.where((u2 < 0)[:, None], Ta + u1[:, None] * (Tb - Ta), Tb + np.clip(u2, 0, 1)[:, None] * (Tc - Tb))
off = P0 - ax; mao_ = um >= 2; pb = tx_ + off * MAO; pb[mao_] = Tc + (P0[mao_] - Jc) * MAO
# forma do braco antigo: raio por altura e angulo, bem alisado
vp = sai(VP); xo = np.linspace(vp[:, 0].min(), vp[:, 0].max(), 40); eo = np.stack([[np.average(vp[:, j], weights=np.exp(-((vp[:, 0] - x_) / .022) ** 2)) for x_ in xo] for j in (1, 2)], 1)
cen_ = lambda x_: np.stack([np.interp(x_, xo, eo[:, 0]), np.interp(x_, xo, eo[:, 1])], -1); do = vp[:, 1:] - cen_(vp[:, 0]); to, ro = np.arctan2(do[:, 1], do[:, 0]), np.hypot(do[:, 0], do[:, 1])
ce_ = cen_(pb[:, 0]); dn = pb[:, 1:] - tx_[:, 1:]; tn, rn = np.arctan2(dn[:, 1], dn[:, 0]), np.hypot(dn[:, 0], dn[:, 1]); alvo = np.array([np.average(ro, weights=1e-9 + np.exp(-((vp[:, 0] - x_) / .02) ** 2 - ((to - t_ + np.pi) % (2 * np.pi) - np.pi) ** 2 / .3)) for x_, t_ in zip(pb[:, 0], tn)])
for x_ in np.linspace(.4, 1.9, 7): q_ = np.abs(um - x_) < .1; print('altura', x_.round(2), 'raio base', rn[q_].mean().round(4), 'dele', alvo[q_].mean().round(4), 'centro', (ce_[q_].mean(0) - tx_[q_, 1:].mean(0)).round(4))
k_ = 1 - ss(.55, .92, um); forte = 1 + .13 * ss(.6, 1.1, um) * ss(1.95, 1.45, um); pe_ = pb.copy(); r2 = rn * forte * (1 - k_) + alvo * k_ * (1 - .07 * ss(.42, .29, um)); eixo_ = tx_[:, 1:] * (1 - k_[:, None]) + ce_ * k_[:, None]; pe_[:, 1:] = np.where((um < 1.95)[:, None], eixo_ + r2[:, None] * np.stack([np.cos(tn), np.sin(tn)], 1), pb[:, 1:])
nb = normais(pe_, I0); vo = toco; xv = sai(PT[vo]); _, vz = cKDTree(pe_).query(xv, 3); kn = ss(.05, .30, (xv[:, 0] - Ta[0]) / (Tb[0] - Ta[0]))[:, None]; Nn[vo] = nrm(Nn[vo] * (1 - kn) + nb[vz].mean(1) * kn)
# a borda do braco antigo cola na pele do novo, um tico para dentro, e dobra junto com ele
uv_ = (xv[:, 0] - Ta[0]) / (Tb[0] - Ta[0]); kc = ss(.14, .36, uv_); cx_ = cen_(xv[:, 0]); dv = xv[:, 1:] - cx_; tv = np.arctan2(dv[:, 1], dv[:, 0]); novo_ = (um > .1) & (um < .8); dn = pe_[novo_][:, 1:] - cen_(pe_[novo_][:, 0]); tn_, rn_ = np.arctan2(dn[:, 1], dn[:, 0]), np.hypot(dn[:, 0], dn[:, 1])
rv = np.array([np.average(rn_, weights=1e-9 + np.exp(-((pe_[novo_][:, 0] - x_) / .008) ** 2 - (((tn_ - t_ + np.pi) % (2 * np.pi) - np.pi) / .22) ** 2)) for x_, t_ in zip(xv[:, 0], tv)]) - .007 * ss(.31, .42, uv_)
rr = np.hypot(dv[:, 0], dv[:, 1]) * (1 - kc) + rv * kc; xv[:, 1:] = cx_ + rr[:, None] * np.stack([np.cos(tv), np.sin(tv)], 1); PT[vo] = xv * A(-1, 1, -1) / ESC + A(X0, 0, Z0)
for n in ('leftLowerArm', 'leftHand'): g_ = H[vo, ix(n)] * kc; H[vo, ix(n)] -= g_; H[vo, ix('leftUpperArm')] += g_
q3 = sai(PT[Fv]); m3 = q3.mean(1); d3 = np.c_[np.zeros(len(m3)), m3[:, 1:] - cen_(m3[:, 0])]; n3 = nrm(np.cross(q3[:, 1] - q3[:, 0], q3[:, 2] - q3[:, 0])); avesso = np.isin(Fv, vo).all(1) & ((m3[:, 0] - Ta[0]) / (Tb[0] - Ta[0]) > .16) & ((n3 * nrm(d3)).sum(1) < .15); grupo[avesso] = 9; print('avesso', avesso.sum())
fica = um[I0].min(1) > .26; poe_braco(pe_, U0, H0, I0[fica], 'left')
# cor: a do braco dele em cima, virando a media dele com a sombra dos dedos da base na mao
M = mapa(pe_, U0, I0, TB); ok = ~np.isnan(M[..., 0]); q_ = M[ok]; sp = ~ruim_c(VC) & (VC.min(1) > 60); _, vz = cKDTree(vp[sp]).query(q_, 24); perto_ = np.median(VC[sp][vz], 1); pele_ = np.percentile(VC[sp], 62, axis=0); ref = np.median(b_tex[ok], 0); det = np.clip(b_tex[ok] / ref, .3, 1.15)
k_ = ss(sai(A(CORTE, 0, 0))[0] - .01, Tb[0] + .02, q_[:, 0])[:, None]; img = np.zeros((TB, TB, 3)); img[ok] = perto_ * (1 - k_) + pele_ * det * k_; img = np.where(ok[..., None], img, 0); 
bl = cv2.GaussianBlur(img, (0, 0), 5) / np.maximum(cv2.GaussianBlur(ok.astype(float), (0, 0), 5), 1e-3)[..., None]; kk = np.zeros((TB, TB, 1)); kk[ok] = 1 - k_; img = img * (1 - kk) + bl * kk; grava(img, M, '1.webp'); print('pele do braco', pele_.round())
# direita: o mesmo braco espelhado, de luva; o antebraco leva a atadura por cima
pd = pb * A(-1, 1, 1); I1 = I0[um[I0].min(1) > 1.6][:, ::-1]; pd[:, 0] = pb[:, 0] * -1; Tr, Te = sai(tt('rightHand')), sai(tt('rightLowerArm')); pd += Tr - Tc * A(-1, 1, 1)
nv, na = 56, 24; tu = np.linspace(0, 1, nv); an_ = np.linspace(0, 2 * np.pi, na + 1); VOLTAS = 7; tt_, aa = np.meshgrid(tu, an_, indexing='ij'); fase = (tt_ * VOLTAS + aa / (2 * np.pi)) % 1
pun = pd[(np.abs(um - 1.93) < .1)][:, 1:] - Tr[1:]; ry, rz = np.abs(pun[:, 0]).max() + .0035, np.abs(pun[:, 1]).max() + .0035; cy_, cz_ = (pun.max(0) + pun.min(0)) / 2; ry, rz = np.ptp(pun, 0) / 2 + .0035
gr_ = 1 - tt_; gy, gz = ry + (.037 - ry) * gr_ ** .8, rz + (.039 - rz) * gr_ ** .8; dobra = .0030 * (1 - fase) ** 1.0; fim_ = ss(1, .985, tt_) * .005 - .005 - .010 * ss(.14, 0, tt_); xr = Tr[0] - .165 + .170 * tt_
tb = np.stack([xr, Tr[1] + cy_ * tt_ + (gy + dobra + fim_) * np.cos(aa), Tr[2] + cz_ * tt_ + (gz + dobra + fim_) * np.sin(aa)], -1).reshape(-1, 3); ut = np.stack([.02 + .44 * aa / (2 * np.pi), .02 + .94 * tt_], -1).reshape(-1, 2)
i0 = (np.arange(nv - 1)[:, None] * (na + 1) + np.arange(na)).ravel(); qd = np.r_[np.c_[i0, i0 + 1, i0 + na + 1], np.c_[i0 + 1, i0 + na + 2, i0 + na + 1]]; f_ = np.cross(tb[qd[:, 1]] - tb[qd[:, 0]], tb[qd[:, 2]] - tb[qd[:, 0]]); 
if (f_ * (tb[qd].mean(1) - Tr) * A(0, 1, 1)).sum() < 0: qd = qd[:, ::-1]
f1 = np.cross(pd[I1[:, 1]] - pd[I1[:, 0]], pd[I1[:, 2]] - pd[I1[:, 0]]); assert (f1 * (pd[I1].mean(1) - pd[I1].mean((0, 1)))).sum() > 0
ht = np.zeros((nv * (na + 1), len(BO))); w_ = ss(.965, 1.0, tt_).ravel() * .5; ht[:, 1] = 1 - w_; ht[:, 2] = w_
pj, uj, hj, Ij = np.r_[pd, tb], np.r_[U0, ut], np.r_[H0, ht], np.r_[I1, qd + len(pd)]; poe_braco(pj, uj, hj, Ij, 'right')
M = mapa(pj, uj, Ij, TB); ok = ~np.isnan(M[..., 0]); q_ = M[ok]; gx, gy = np.meshgrid((np.arange(TB) + .5) / TB, (np.arange(TB) + .5) / TB); at_ = (gx < .5)[ok]
lum = np.clip((b_tex[ok] / ref).mean(1), .35, 1.1) ** 1.6; cl = A(50, 58, 46) * lum[:, None]; dx = q_[:, 0] - Tr[0]
fx_ = ss(.030, .034, dx) * ss(.060, .056, dx); br = ss(.030, .036, dx) * ss(.060, .054, dx); cl = cl * (1 - fx_[:, None]) + A(176, 166, 142) * (.55 + .45 * br * lum)[:, None] * fx_[:, None]  # tira clara na palma, como no original
t_, a_ = (gy[ok] - .02) / .94, (gx[ok] - .02) / .44; fs = (t_ * VOLTAS + a_) % 1; som = .62 + .38 * ss(0, .16, fs) - .16 * ss(.55, 1, fs); rng = np.random.default_rng(7); fio = cv2.GaussianBlur(rng.normal(size=(TB, TB)), (0, 0), sigmaX=22, sigmaY=1.6); fio = 1 + .10 * (fio / fio.std())[ok]; at = A(60, 46, 66) * (som * fio)[:, None]; cl[at_] = at[at_]
img = np.zeros((TB, TB, 3)); img[ok] = cl; grava(img, M, '2.webp')
prims = []
for gi in range(3):
    t = Iv[grupo == gi]; us, ni = np.unique(t.ravel(), return_inverse=True); wv = inv[us]; o_ = np.argsort(-H[wv], 1)[:, :4]; w_ = np.take_along_axis(H[wv], o_, 1); w_ /= w_.sum(1, keepdims=True); w8 = np.round(w_ * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    prims.append(dict(attributes=dict(POSITION=poe(sai(PT[wv]).astype('<f4'), 'VEC3', 5126, 34962), NORMAL=poe(Nn[wv].astype('<f4'), 'VEC3', 5126, 34962), TEXCOORD_0=poe(UV[us].astype('<f4'), 'VEC2', 5126, 34962), JOINTS_0=poe(o_.astype('u1'), 'VEC4', 5121, 34962), WEIGHTS_0=poe(w8.astype('u1'), 'VEC4', 5121, 34962, True)), indices=poe(ni.astype('<u4'), 'SCALAR', 5125, 34963), material=gi, mode=4)); print(NOMES[gi], len(t), 'triangulos', len(us), 'vertices')
prims += bracos; NOMES = NOMES + ['Ronin_Mao_SKIN', 'Ronin_Luva_CLOTH']
nos = [dict(name='Corpo', mesh=0, skin=0), dict(name='Root', children=[2])]; ti = [None] * NB
for n, b in OSSO.items(): ti[b['i']] = sai(b['t'])
for n, b in OSSO.items():
    pai = ti[ix(b['pai'])] if b['pai'] else np.zeros(3); f = [c['i'] + 2 for c in OSSO.values() if c['pai'] == n]; nos.append(dict(name=n if n.startswith('cab_') else 'J_' + n, translation=(ti[b['i']] - pai).tolist(), **({'children': f} if f else {})))
ibm = np.tile(np.eye(4), (NB, 1, 1)); ibm[:, 3, :3] = -np.array(ti); ib = poe(ibm.astype('<f4').reshape(NB, 16), 'MAT4', 5126)
v3 = lambda x_, y_, z_: dict(x=x_, y=y_, z=z_); no = lambda n: ix(n) + 2
coli = [dict(node=no(n), colliders=[dict(offset=v3(*o_), radius=r_) for o_, r_ in c]) for n, c in dict(hips=[((0, -.02, 0), .15)], chest=[((0, .02, .02), .13)], upperChest=[((0, .08, .02), .13)], leftUpperLeg=[((0, -.12, 0), .11), ((0, -.28, 0), .1)], rightUpperLeg=[((0, -.12, 0), .11), ((0, -.28, 0), .1)], leftLowerLeg=[((0, -.1, 0), .08)], leftUpperArm=[((0, 0, 0), .07)], rightUpperArm=[((0, 0, 0), .08)]).items()]
mola = [dict(comment='Cabelo', stiffiness=s_, gravityPower=.04, gravityDir=v3(0, -1, 0), dragForce=.42, center=-1, hitRadius=.03, bones=[no(f'cab_{n}0')], colliderGroups=list(range(len(coli)))) for n, s_ in (('a', .9), ('b', .85), ('c', 1.1))]
HUM = [n for n in OSSO if not n.startswith('cab_')]; curva = dict(curve=[0, 0, 0, 1, 1, 1, 1, 0], xRange=90, yRange=8)
IMG = [0, 0, 0, 1, 2]
mat = [dict(name=n, pbrMetallicRoughness=dict(baseColorTexture=dict(index=IMG[i]), baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=.9), doubleSided=False, alphaMode='OPAQUE', extensions=dict(KHR_materials_unlit={})) for i, n in enumerate(NOMES)]
mto = [dict(name=n, renderQueue=2000, shader='VRM/MToon', floatProperties=dict(_Cutoff=.5, _BumpScale=1, _ReceiveShadowRate=1, _ShadingGradeRate=1, _ShadeShift=-.2, _ShadeToony=.9, _LightColorAttenuation=0, _IndirectLightIntensity=.1, _OutlineWidth=.075, _OutlineScaledMaxDistance=4.63, _OutlineLightingMix=1, _DebugMode=0, _BlendMode=0, _OutlineWidthMode=1, _OutlineColorMode=0, _CullMode=2, _OutlineCullMode=1, _SrcBlend=1, _DstBlend=0, _ZWrite=1), vectorProperties=dict(_Color=[1, 1, 1, 1], _ShadeColor=[1, 1, 1, 1], _MainTex=[0, 0, 1, 1], _ShadeTexture=[0, 0, 1, 1], _EmissionColor=[0, 0, 0, 0], _OutlineColor=[.2, .1, .13, 1]), textureProperties=dict(_MainTex=IMG[i], _ShadeTexture=IMG[i]), keywordMap=dict(MTOON_OUTLINE_COLOR_FIXED=True, MTOON_OUTLINE_WIDTH_WORLD=True), tagMap=dict(RenderType='Opaque')) for i, n in enumerate(NOMES)]
vrm = dict(exporterVersion='monta-ronin', specVersion='0.0', meta=dict(version='', author='', contactInformation='', reference='', title='Ronin', texture=-1, allowedUserName='OnlyAuthor', violentUssageName='Allow', sexualUssageName='Disallow', commercialUssageName='Disallow', otherPermissionUrl='', licenseName='Other', otherLicenseUrl=''),
           humanoid=dict(armStretch=.05, legStretch=.05, upperArmTwist=.5, lowerArmTwist=.5, upperLegTwist=.5, lowerLegTwist=.5, feetSpacing=0, hasTranslationDoF=False, humanBones=[dict(bone=n, node=no(n), useDefaultValues=True) for n in HUM]),
           firstPerson=dict(firstPersonBone=no('head'), firstPersonBoneOffset=v3(0, .06, 0), meshAnnotations=[], lookAtTypeName='Bone', lookAtHorizontalInner=curva, lookAtHorizontalOuter=curva, lookAtVerticalDown=curva, lookAtVerticalUp=curva), blendShapeMaster=dict(blendShapeGroups=[]), secondaryAnimation=dict(boneGroups=mola, colliderGroups=coli), materialProperties=mto)
g = dict(extensionsUsed=['KHR_materials_unlit', 'VRM'], extensions=dict(VRM=vrm), asset=dict(generator='monta-ronin.py', version='2.0'), buffers=[dict(byteLength=len(dados))], bufferViews=BV, accessors=AC, images=[dict(mimeType='image/webp', uri=f'modelos/ronin/{i}.webp') for i in range(3)], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)], textures=[dict(sampler=0, source=i) for i in range(3)], materials=mat, meshes=[dict(name='Corpo', primitives=prims)], skins=[dict(inverseBindMatrices=ib, joints=list(range(2, NB + 2)), skeleton=2)], nodes=nos, scenes=[dict(nodes=[0, 1])], scene=0)
json.dump(dict(gltf=g, dados=base64.b64encode(bytes(dados)).decode()), open(RAIZ + '/modelos/ronin.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
if len(sys.argv) > 3:
    usa = np.unique(fv); gr = cKDTree(PT[np.isin(np.r_[L, np.full(len(PT) - len(L), 1)], usa[usa < 60])])
    for i in usa[usa >= 60]:
        v_ = np.where(L == i)[0]; d_ = gr.query(PT[v_])[0]
        if d_.min() > .0025: print('solta', i, q[o][i], cen[i].round(3), med[i].astype(int), 'cab' if CAB[i] else '', d_.min().round(4))
if len(sys.argv) > 2:  # previa: posicao, normal e cor por canto
    kk = Fv.ravel(); cc = tx[np.clip((UV[Iv.ravel()][:, 1] * h).astype(int), 0, h - 1), np.clip((UV[Iv.ravel()][:, 0] * w).astype(int), 0, w - 1)] / 255
    np.concatenate([PT[kk], Nn[kk] * A(-1, 1, -1), cc ** 2.2], 1).astype('<f4').tofile(sys.argv[2])
print('ossos', NB, 'json', round(os.path.getsize(RAIZ + '/modelos/ronin.json') / 1e6, 1), 'MB')
