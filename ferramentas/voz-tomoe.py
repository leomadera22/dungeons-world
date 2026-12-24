# Falas da Tomoe com o VOICEVOX CORE: python -I voz-tomoe.py <pasta de trabalho> <site-packages com numpy> <tomoe-tsurugi|tomoe-itako>
# A pasta de trabalho precisa de vv/core/x (wheel aberta), vv/ort/x, vv/dic/x, vv/v18/18.vvm, vv/v21/21.vvm e uma pasta vozgen. Sai .wav e .json;
# o .json vai para VOZES_TOMOE em jogo/js/vozes.js e o .wav, em MP3, para jogo/voz.
import sys,json,wave,io,glob,array
sys.stdout.reconfigure(encoding='utf8')
S=sys.argv[1];sys.path.insert(0,S+'/vv/core/x');sys.path.append(sys.argv[2])
from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
import numpy as np
rt=Onnxruntime.load_once(filename=glob.glob(S+'/vv/ort/x/*/lib/voicevox_onnxruntime.dll')[0])
sy=Synthesizer(rt,OpenJtalk(glob.glob(S+'/vv/dic/x/*')[0]),acceleration_mode='CPU')
SO=sys.argv[3]
for p in(['v18/18'] if 'tsurugi' in SO else ['v21/21']):
    with VoiceModelFile.open(f'{S}/vv/{p}.vvm') as m: sy.load_voice_model(m)
# chave: (leitura, legenda ja, legenda pt, jeito, velocidade). jeito g=grito, c=calma
F={
'a1':('ハッ！',None,None,'g',1.15),'a2':('セイッ！',None,None,'g',1.15),'a3':('ヤアッ！',None,None,'g',1.15),
'a4':('そこだ！','そこだ！','Aí!','g',1.2),'a5':('きる！','斬る！','Corta!','g',.95),'a6':('フッ！',None,None,'g',1.1),
'f1':('ちれ！','散れ！','Cai!','g',.85),'f2':('おわりだ！','終わりだ！','Fim da linha!','g',.98),'f3':('たちきる！','断ち斬る！','Corto ao meio!','g',1.0),
'd1':('クッ',None,None,'g',1.1),'d2':('ウッ',None,None,'g',1.1),'d3':('まだだ。','まだだ。','Ainda não.','g',.95),
'e1':('それは、きつねび。','それは、狐火。','Era só fogo de raposa.','c',1.25),'e2':('あたらない。','当たらない。','Não pega.','c',1.25),'e3':('こっちだ。','こっちだ。','Por aqui.','c',1.2),
'u1':('ひとたちで、たりる。','一太刀で、足りる。','Um corte basta.','c',1.05),'u2':('いっせん！','一閃！','Um só corte!','g',.8),
'u3':('もうきった。','もう斬った。','Já cortei.','c',1.15),
'v1':('まいる。','参る。','Lá vou eu.','c',.9),'v2':('おくれるなよ。','遅れるなよ。','Vê se não fica para trás.','c',1.2),
'p1':('あるじはいない。このかたなだけだ。','主はいない。この刀だけだ。','Não tenho senhor. Só esta espada.','c',1.0),
'p2':('いそがないなら、すわるといい。','急がないなら、座るといい。','Se não tem pressa, senta.','c',1.0),
'p3':('みちにまよったか？わたしもだ。','道に迷ったか？私もだ。','Se perdeu? Eu também.','c',1.0),
'p4':('いいかぜだ。きるにはおしい。','いい風だ。斬るには惜しい。','Vento bom. Dá até pena de cortar.','c',1.0)}
C=[('みちは、ここまでか。','道は、ここまでか。','Então a estrada acaba aqui.','c',.95),('ならば、きりひらく。','ならば、斬り拓く。','Então eu abro caminho.','c',1.05),('トモエ。あるじなききつねだ。','トモエ。主なき狐だ。','Tomoe. A raposa sem senhor.','c',.95)]
V={'tomoe-tsurugi':dict(g=95,c=94,pg=-.03,pc=-.05,ig=1.25,ic=.9),'tomoe-itako':dict(g=109,c=109,pg=-.01,pc=-.05,ig=1.45,ic=.85)}
SR=24000
def faz(v,l,n):
    te,ja,pt,j,sp=l;st=v[j];q=sy.create_audio_query(te,st)
    q.speed_scale=sp;q.pitch_scale=v['p'+j];q.intonation_scale=v['i'+j];q.volume_scale=1;q.pre_phoneme_length=.1;q.post_phoneme_length=.12;q.output_sampling_rate=SR;q.output_stereo=False
    w=wave.open(io.BytesIO(sy.synthesis(q,st)));x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
    b=[];t=q.pre_phoneme_length
    for ap in q.accent_phrases:
        for m in ap.moras+([ap.pause_mora] if ap.pause_mora else []):
            if isinstance(m,dict): m=type('M',(),m)
            t+=m.consonant_length or 0;c=m.vowel
            b.append([t/sp,'n' if c=='N' else '-' if c in('cl','pau') else c.lower()]);t+=m.vowel_length
    b.append([t/sp,'-'])
    # tira o silencio das pontas
    a=np.abs(x);k=np.where(a>.012)[0];i0=max(0,k[0]-int(.02*SR));i1=min(len(x),k[-1]+int(.05*SR));x=x[i0:i1].copy()
    r=np.sqrt(np.convolve(x*x,np.ones(1200)/1200,'same').max());x*=min(.2/r if j=='c' else .24/r,.92/np.abs(x).max())
    f=int(.008*SR);x[:f]*=np.linspace(0,1,f);f=int(.03*SR);x[-f:]*=np.linspace(1,0,f)
    d=len(x)/SR;b=[[round(max(0,s-i0/SR),2),c] for s,c in b if s-i0/SR<d];
    print(f'  {n:3} {d:.2f}s  {q.kana}  pico {np.abs(x).max():.2f}')
    return x,d,b
def grava(n,x):
    with wave.open(f'{S}/vozgen/{n}.wav','wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
sai={}
for id,v in[(SO,V[SO])]:
    print(id);P=[np.zeros(int(.12*SR))];t=.12;f={}
    for k,l in F.items():
        x,d,b=faz(v,l,k);f[k]={'i':round(t,3),'d':round(d,3),'b':b,**({'ja':l[1],'pt':l[2]} if l[1] else {})}
        s=np.zeros(int(.4*SR));P+=[x,s];t+=(len(x)+len(s))/SR
    grava(id+'-golpes',np.concatenate(P))
    P=[np.zeros(int(.15*SR))];t=.15;boca=[];cena=[]
    for n,l in enumerate(C):
        x,d,b=faz(v,l,f'c{n+1}');cena.append({'a':round(t,3),'d':round(d,3),'ja':l[1],'pt':l[2]});boca+=[[round(s+t,2),c] for s,c in b]
        s=np.zeros(int(.5*SR));P+=[x,s];t+=(len(x)+len(s))/SR
    grava(id,np.concatenate(P));sai[id]={'boca':boca,'cena':cena,'f':f}
json.dump(sai,open(S+f'/vozgen/{SO}.json','w',encoding='utf8'),ensure_ascii=False)
