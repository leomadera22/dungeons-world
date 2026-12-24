import*as T from'three';
import{V,C,clamp,lerp}from'./base.js';
import{fazHeroi}from'./heroi.js';
import{Efeitos}from'./efeitos.js';
import{marcaCorpo}from'./brilho.js';
import{silhueta}from'./torre.js';
import{PODERES}from'./jogo.js';import{HEROIS,JOGAVEIS}from'./dados.js';import{passoRaposa}from'./aco.js';import{Sangria,SANGRIA}from'./sangria.js';import{hemorragia,pinga,muralha,zonzo}from'./sangue.js';
import{corpo,borboletas}from'./magia.js';
import{Guarda}from'./guarda.js';
import{Duelo}from'./rival.js';
import{Lutador,PESO,CARGA,ESTOURO,DEFESA,PASSA,PRESO,FOLEGO,ROMPE,aindaBate,pega}from'./luta.js';
import{mola}from'./danca.js';
import{ARMAS}from'./armas.js';
import{som}from'./som.js';
/* 1x1 com um amigo. Cada página conta para a outra só o estado dela: onde está, que movimento faz e quanta vida tem.
   Aqui o personagem do amigo repete esses movimentos, com lâmina e tudo, e quem decide se um golpe pegou é sempre quem ia
   levar. Assim a esquiva vale pelo que a pessoa viu na própria tela, e ninguém manda dano pela rede. */
const OURO='#ffb43a',MATIZ=.9,ENVIO=1/25,PRECISA=2;
export const ARENA=13;
const VALE=new Set(['guarda','vitrine','andar','correr','parar','pular','esquiva','defesa','dano','tonto','montar','descer','disparada','golpe1','golpe2','golpe3','golpe4','golpe5','golpeperto','golpelonge','golpear1','golpear2','golpear3','golpedash1','golpedash2','golpedash3','golpeguarda','poder','caida','ajoelha']);
// feito para cada rodada durar de 2 a 3 minutos: combo inteiro tira uns 7% e a suprema uns 14%. RITMO é quanto a suprema enche aqui
export const RITMO=.55;
export const DANO={corte:58,fim:1.5,lua:1800,raio:3.4,trava:.38},MAXIMO=.14;
// até que ponto da cena da suprema os dois assistem, no tempo do movimento. O que falta depois disso é o tempo de reagir
export const VISTA={morgana:3,kael:2.4,ronin:2.62};
// o Kael bate mais leve por corte, e o resto vem do sangue: gota por ferida e a Hemorragia
export const PELE={morgana:1,kael:.95,ronin:1},SANGUE={gota:3,hemo:220};
const QUEM=h=>JOGAVEIS.includes(h)?h:'morgana',LAMINAS=h=>ARMAS[HEROIS[h].arma];
const giro=(v,a)=>V(v.x*Math.cos(a)+v.z*Math.sin(a),v.y,v.z*Math.cos(a)-v.x*Math.sin(a)),dif=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
/* ---------- a sala ---------- */
const num=(v,a,b,d=0)=>typeof v=='number'&&Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;
// o que chega vem de outra página: tudo é conferido e limitado antes de usar
export const le=d=>{if(!d||typeof d!='object'||d.v!==5)return null;const h=QUEM(d.h);const n=k=>num(d[k],-30,30);return{h,sg:num(d.sg,0,SANGRIA.max)|0,q:typeof d.q=='string'?d.q.slice(0,64):'',m:num(d.m,0,999)|0,k:num(d.k,-1,99)|0,p:num(d.p,0,PRECISA)|0,vi:num(d.vi,0,1,1),en:num(d.en,0,1),n:VALE.has(d.n)?d.n:'guarda',s:num(d.s,0,1e9)|0,t:num(d.t,0,60),al:num(d.al,2,10,7),x:n('x'),z:n('z'),a:num(d.a,-1e4,1e4),vx:n('vx'),vz:n('vz'),w:num(d.w,0,LAMINAS(h).length-1)|0,b:num(d.b,0,1e9),
 r:(Array.isArray(d.r)?d.r:[]).slice(0,8).filter(Array.isArray).map(r=>[num(r[0],0,1e9)|0,num(r[1],0,20000)|0,num(r[2],0,7)|0,num(r[3],0,1)|0])}};
export class Rede{
 constructor(){this.ps=[];this.morta=false}
 async liga(){if(this.sala&&!this.morta)return true;const c=window.claude;if(!c?.use)return false;const r=await Promise.race([c.use('room').catch(()=>null),new Promise(k=>setTimeout(()=>k(null),65000))]);if(!r)return false;this.morta=false;this.sala=r;r.onPeers(m=>{this.ps=m.peers},()=>{this.morta=true;this.ps=[]});return true}
 get eu(){return this.ps.find(p=>p.sameTab)?.peer||''}
 get ligada(){return!!this.sala&&!this.morta&&!!this.sala.connected?.()}
 // quem mais está com o 1x1 aberto
 outros(){return this.ps.filter(p=>!p.sameTab&&p.kind!='agent'&&p.presence?.d).map(p=>({id:p.peer,d:le(p.presence.d)})).filter(p=>p.d).sort((a,b)=>a.id<b.id?-1:1)}
 poe(d){if(this.sala&&!this.morta)this.sala.presence({d}).catch(()=>{})}
 sai(){this.poe(null)}
}
/* ---------- o personagem do outro lado ---------- */
// por fora ela responde como o boneco (g, bate, passo…), então mira, câmera e números valem para os dois
class Amiga{
 static async faz(j,vs,id='morgana'){const a=new Amiga;a.j=j;a.vs=vs;const h=a.h=await fazHeroi(id),grupo=a.grupo=new T.Group;j.cena.add(grupo);const fx=a.fx=new Efeitos(grupo,j.cam,.36*(j.calmo?.5:1));h.P=PODERES[id];fx.paleta(id);fx.pisada=j.fx.pisada;fx.aura.rit=j.fx.aura.rit;
  grupo.add(h.raiz);for(const p of h.panos)if(p.malha.parent!=null&&!a.dentro(p.malha,h.raiz))grupo.add(p.malha);marcaCorpo(h.raiz);for(const p of h.panos)marcaCorpo(p.malha);silhueta(h.raiz);for(const p of h.panos)silhueta(p.malha);
  a.gu=new Guarda(fx,MATIZ).veste(h.raiz);for(const p of h.panos)a.gu.veste(p.malha);a.arma(id=='morgana'?3:0);fx.semPenas=h.tipoArma=='katana';h.raiz.traverse(o=>{if(o.isMesh)o.receiveShadow=false});
  // sumir vale para o corpo, os panos e os efeitos de uma vez
  const g=a.g=h.raiz;let vis=true;Object.defineProperty(g,'visible',{get:()=>vis,set:v=>{vis=v;grupo.visible=v},configurable:true});
  a.v=V();a.vc=V();a.va=a.vang=a.alto=a.ang=a.torce=a.vsq=0;a.guia={alto:0};a.vy=[0,0];a.mx=[0,0];a.mz=[0,0];
  // os eventos dela passam pelas mesmas contas do jogo, com o corpo, os efeitos e o alvo trocados
  const s=a.s=Object.create(j);Object.assign(s,{h,fx,calmo:true,boneco:{g:{position:null,visible:true},v:vs.vem,vc:V(),bate(){},va:0,alto:0,vang:0},P:h.P,coroa:new h.P.Cena(fx),sulcos:[],rumoVem:null,duelo:{viva:true,on:true,rede:false,sinal:0,get guardaDele(){return vs.escapa?2:j.guardaDela},bateu:()=>0},aoDano:null,aoEvento:null,passos:[],serras:0,ts:0,vel:1,mudoEv:false,pesa:0,noPoder:false});
  s.acerta=(alc,f,fim,ultimo,de)=>{/* quem esquivou da passada não leva os cortes que vêm depois */if(de&&de===s.p0&&vs.escapa)s.marcado=false;if(!fim)vs.recebe(alc,f,ultimo,de)};fx.estouro=()=>vs.caiuLua();
  h.aoEvento=(n,o,q)=>{if(n=='eclipse')vs.tLua=ESTOURO;/* para onde ela mirou, direto da rede: o corpo daqui ainda pode estar virando */s.rumoVem=vs.dele?.a;s.evento(n,o,q)};h.move('guarda');h.passo(1/60);h.solta();
  /* tudo o que ele pode soltar é montado agora, atrás da espera: montar no meio da luta era o que dava tranco a cada golpe */
  const E=fx.ensaio(h),G=new T.Group,co=s.coroa.o,vc=co?.visible;for(const o of E)G.add(o);grupo.add(G);if(co)co.visible=true;for(const q of[...fx.ra,...fx.voa]){q.g.setDrawRange(0,6);q.o.visible=true}fx.lascas.o.visible=a.gu.h.visible=true;fx.vive(h,.016);
  g.visible=true;await j.prepara(grupo).catch(()=>{});
  // e um desenho pequeno, para as formas e texturas já ficarem na placa
  try{const r=j.r,rt=r.getRenderTarget(),L=j.cam.layers.mask;r.setRenderTarget(j.brilho.rt.at(-1));j.cam.layers.enableAll();r.render(j.cena,j.cam);j.cam.layers.mask=L;r.setRenderTarget(rt)}catch(e){console.error(e)}
  if(co)co.visible=vc;for(const q of[...fx.ra,...fx.voa])q.o.visible=false;a.gu.h.visible=false;G.removeFromParent();fx.limpa();g.visible=false;return a}
 dentro(o,r){for(;o;o=o.parent)if(o==r)return true;return false}
 arma(i){if(this.iArma===i)return;this.iArma=i;const h=this.h;h.arma(HEROIS[h.id].arma,i);if(this.ouro)h.infoArma={...h.infoArma,cor:OURO,...(h.infoArma.fora?{fora:'#ff7a1e'}:{}),...(h.infoArma.tinta?{tinta:'#e8720c'}:{})};marcaCorpo(h.gArma);h.passo(0)}
 // só fica dourado quando os dois jogam com o mesmo personagem; senão cada um luta com as próprias cores
 cores(ouro){if(this.ouro===ouro)return;this.ouro=ouro;this.gu.mt.value=ouro?MATIZ:0;const i=this.iArma;this.iArma=null;this.arma(i??0)}
 bate(dir,f=1){this.h.impulso?.(-.35*f)}
 salta(){}solta(){}pose(){}olhos(){}pisca(){}
 // aparece já no lugar, sem escorregar de onde estava
 poe(x,z,a){this.g.position.set(x,0,z);this.g.rotation.y=a;this.mx=[x,0];this.mz=[z,0];this.vy=[0,0];this.h.solta()}
 toca(n,s,al){const h=this.h,m=h.motor,mv=m.movs[n];if(n=='descer'&&!/disparada|montar/.test(m.nome)){m.m=null;m.vz=12}m.alcance=al;this.seq=s;this.s.p0=this.g.position.clone();this.s.marcado=false;this.s.serras=this.s.ts=0;h.geleia=n=='poder';h.alvoRosto={};h.olhos=0;h.move(n,{forca:mv.laco?.62:n=='parar'?1.3:1});if(/golpe|poder/.test(n))h.emo('angry',mv.dur*.7/(m.vel||1));if(/golpe[35]|dash|ar3/.test(n)&&!this.j.calmo)this.fx.vultos.tira(h,this.fx.cor,.3)}
 passo(dt){const d=this.vs.dele,h=this.h,m=h.motor,fx=this.fx,g=this.g,s=this.s;if(!d||!(dt>0))return;s.boneco.g.position=this.j.h.raiz.position;s.boneco.v=this.vs.vem;this.arma(d.w);
  if(d.s!=this.seq)this.toca(d.n,d.s,d.al);
  // o relógio do movimento persegue o que veio da rede: adianta ou segura um pouco, sem pular pedaço
  const id=this.vs.idade,mv=m.m,al=d.t+Math.min(id+.05,.4)*(m.vel||1);let e=al-m.t;if(mv.laco)e=((e%mv.dur)+mv.dur*1.5)%mv.dur-mv.dur/2;const bot=this.vs.rede.bot,po=m.nome=='poder',dm=bot?dt*(po?h.P.ritmoPoder(m.t):1):clamp(dt+e/(m.vel||1)*(1-Math.exp(-dt*(mv.laco?3:14))),dt*.35,dt+.034);
  // o lugar também: mola até onde ela deve estar agora
  const av=bot?0:Math.min(id+.03,.16),tx=d.x+d.vx*av,tz=d.z+d.vz*av,w=Math.hypot(tx-g.position.x,tz-g.position.z)>2.6||bot?60:20;g.position.x=mola(this.mx,tx,w,dt);g.position.z=mola(this.mz,tz,w,dt);const q=[-dif(d.a,g.rotation.y),this.vy[1]],r0=g.rotation.y;mola(q,0,26,dt);g.rotation.y=r0+q[0]+dif(d.a,r0);this.vy[1]=q[1];m.vira=q[1];const ve=po&&this.vs.vista&&!this.j.calmo;if(po){h.olhos=ve?h.P.olhosPoder(m.t):0;if(ve){h.alvoRosto=h.P.rostoPoder(m.t);h.tEmo=.2;h.pisca=Math.max(h.pisca,.3)}}
  h.passo(dm,ve?this.j.cam:null);if(m.nome=='tonto')zonzo(fx,h,dt);if(bot)this.vs.rede.andou(m.desloca);g.updateMatrixWorld(true);if(m.nome=='golpelonge')this.serra(dt);if(s.sulcos.length)s.corre(dt);
  if(s.passos.length)for(const o of s.passos.splice(0)){const q=giro(V(o.x,0,o.z+.05),g.rotation.y).add(g.position),f=o.v<0?1:clamp(.72+o.v*.075,.72,1.15);fx.pisa(q,g.rotation.y+(o.g||0)*Math.PI/180*.4,f)}
  const vis=!(h.vulto>0);h.vrm.scene.visible=vis;for(const p of h.panos)p.malha.visible=vis;fx.rastro(h,dt);fx.vive(h,dt);if(h.id=='ronin'&&(m.nome=='disparada'||m.nome=='montar'&&m.t>.22))passoRaposa(fx,h,dt,true);fx.voo(h,dt,m.nome=='disparada'||m.nome=='montar'&&m.t>.22||m.nome=='descer'&&m.t<.15);fx.passo(dt,this.j.cam)}
 // a foice dela voando: aqui o alvo sou eu
 serra(dt){const m=this.h.motor,s=this.s;if(!(m.solta>.6))return;const p=this.h.gArma.getWorldPosition(this.pf??=V()),e=this.j.h.raiz.position;this.fx.serra(p,dt,this.h);if((s.ts-=dt)>0||s.serras>5)return;if(Math.hypot(e.x-p.x,e.z-p.z)<1.55){s.ts=.082;s.serras++;s.acerta(9,s.serras>5?1:.62,false,false,p)}}
}
/* ---------- a luta ---------- */
export class Versus extends Duelo{
 constructor(j,rede=new Rede){super(j,true);this.rede=rede;this.est='fora';this.ela=new Lutador(12700);this.ele=new Lutador(12700);this.As={};this.sg=new Sangria;this.relogio=0;this.tEnvio=0;this.idade=0;this.zeraPar()}
 zeraPar(){this.par='';this.dele=null;this.m=0;this.p=0;this.p2=0;this.seq=1;this.res=[];this.nRes=0;this.vistos=0;this.sumiu=0;this.tE=0;this.stun=0;this.combo=this.vista=false;this.rodada=this.pronto=-1;this.longe=false;this.lua=null}
 get cfg(){return{nome:this.rede.nome||'Amigo',vida:this.ele.max}}
 get viva(){return this.on&&this.est=='luta'}
 get rel(){return 1}
 get cena(){return false}
 get eu(){return this.rede.eu}
 muda(e){this.est=e;this.tE=0;this.ao?.('sala',e)}
 /* ---------- entrar, achar o par e sair ---------- */
 async entra(){this.muda('ligando');const n=this.vez=(this.vez||0)+1,ok=await this.rede.liga();if(n!=this.vez)return;if(!ok){this.muda('sem');return}this.zeraPar();this.muda('busca');}
 // o corpo de quem está do outro lado só é montado quando se sabe quem é
 traz(id){const g=this.As[id];if(g)return g.pronta||null;const n=this.vez,q=this.As[id]={};Amiga.faz(this.j,this,id).then(a=>{q.pronta=a},e=>{delete this.As[id];console.error(e);if(n==this.vez&&this.est=='busca'){this.rede.sai();this.muda('erro')}});return null}
 sai(){this.vez=(this.vez||0)+1;this.solta();this.rede.sai();this.zeraPar();this.muda('fora')}
 // devolve o campo para o treino
 solta(){const j=this.j;if(!this.on)return;this.on=false;this.vista=false;this.solto();this.fim=null;this.contra=0;this.marca.o.visible=false;delete j.h.motor.toca;j.duelo=this.velho.duelo;j.boneco=this.velho.boneco;j.gb=this.velho.gb;this.A.gu.apaga();this.A.fx.limpa();this.A.g.visible=false;som.calaCena();j.puxa=null;j.preso=false;j.vida=1;j.fx.alvoNoite=0;j.oriA=null;if(/^(caida|ajoelha|dano|tonto)$/.test(j.motor.nome))j.comeca('guarda');this.ao?.('termina')}
 // troca o boneco pelo personagem do amigo
 prende(){const j=this.j;this.velho={duelo:j.duelo,boneco:j.boneco,gb:j.gb};j.boneco.g.visible=false;this.A.cores(this.A.h.id==j.h.id);j.boneco=this.A;j.duelo=this;j.gb=this.A.gu;j.lista=null;this.on=true;const mo=j.h.motor,vs=this,de=Object.getPrototypeOf(mo).toca;mo.toca=function(...a){vs.seq++;return de.apply(this,a)};this.ao?.('comeca')}
 // roda a cada quadro, mesmo antes de achar alguém
 tique(dt){if(/^(fora|ligando|sem|erro)$/.test(this.est))return;this.relogio+=dt;this.tE+=dt;const R=this.rede;if(R.morta){this.solta();this.zeraPar();this.muda('sem');return}const eu=this.eu,L=eu?R.outros():[];
  if(!this.par){const q=L.find(p=>p.d.q==eu)||L.find(p=>!p.d.q||!L.some(o=>o.id==p.d.q)&&p.d.q!=eu);this.quer=q?.id||'';const A=q&&this.traz(q.d.h);if(q&&q.d.q==eu&&A){this.A=A;this.par=q.id;this.m=1;this.p=this.p2=0;this.res=[];this.vistos=Math.max(0,...q.d.r.map(r=>r[0]));this.recebeRede(q.d);this.muda('conta');this.lado=eu<q.id?-1:1}}
  else{const q=L.find(p=>p.id==this.par);if(q&&(q.d.q==eu||!q.d.q&&this.tE<1.5)){if(q.d.b!=this.b2){this.b2=q.d.b;this.idade=0;this.recebeRede(q.d)}else this.idade+=dt}else this.idade+=dt;
   const some=q&&q.d.q==eu?0:this.sumiu+dt;this.sumiu=some;if(some>3||this.idade>20||this.dele?.h!=this.A.h.id){const luta=this.on;this.solta();this.zeraPar();this.muda('busca');if(luta)this.ao?.('saiu');return}
   const longe=this.idade>2.5;if(longe!=this.longe){this.longe=longe;this.ao?.('longe',longe)}this.juiz(dt)}
  if((this.tEnvio-=dt)<=0){this.tEnvio=this.par?ENVIO:.5;this.envia()}}
 recebeRede(d){this.dele=d;const q=this.res2;for(const r of d.r)if(r[0]>this.vistos){this.vistos=r[0];if(this.on)this.contou(r)}if(d.m==this.m){this.p2=d.p;if(this.est!='conta')this.ele.vida=d.vi*this.ele.max;this.sgDele=d.sg;this.ele.energia=d.en}}
 envia(){const j=this.j,p=j.h.raiz.position,m=j.motor,f=(v,k=1e3)=>Math.round(v*k)/k;const d=this.par&&this.on?{n:VALE.has(m.nome)?m.nome:'guarda',s:this.seq,t:f(m.m.laco?m.t%m.m.dur:m.t),al:f(m.alcance??7,10),x:f(p.x),z:f(p.z),a:f(j.h.raiz.rotation.y),vx:f(this.vx||0,100),vz:f(this.vz||0,100),vi:f(this.ela.frac,1e4),en:f(this.ela.energia,100),r:this.res}:{n:'guarda',s:this.seq,t:0};
  this.rede.poe({v:5,h:j.h.id,sg:this.sg.n,q:this.par||this.quer||'',m:this.m,k:this.pronto??-1,p:this.p,w:Math.max(0,LAMINAS(j.h.id).findIndex(a=>a.nome==j.h.infoArma?.nome)),b:f(this.relogio),...d})}
 /* ---------- rodadas ---------- */
 juiz(dt){const j=this.j,d=this.dele;
  if(this.est=='conta'){const k=this.p+(d.m==this.m?d.p:0);if(k!=this.rodada){this.rodada=k;this.pronto=k;this.arruma()}const ok=d.m==this.m&&d.k==k;if(!ok){this.falta=3;this.tE=0;return}const n=Math.ceil(3-this.tE);if(n!=this.falta&&n>0){this.ao?.('numero',n);som.sino([523],.05,.6)}this.falta=n;if(n<=0){j.preso=false;this.fim=null;this.ela.livre=.4;this.dur=0;som.bate(1.4);som.sino([523,784,1047],.05,1);this.muda('luta');this.ao?.('numero',0)}}
  else if(this.est=='luta'){if(d.m==this.m&&d.p>this.pv)this.venceu()}
  else if(this.est=='fimrodada'&&this.tE>3){this.ko=0;if(this.p>=PRECISA||this.p2>=PRECISA){this.muda('fim');this.fim=this.p<this.p2?'vitoria':this.p>this.p2?'derrota':'empate';this.ao?.('fim',this.fim)}else{this.muda('conta')}}}
 // os dois nos cantos, vida cheia, um de frente para o outro
 arruma(){const j=this.j,R=j.h.raiz,l=this.lado;if(!this.on)this.prende();this.zera();this.rec={golpeperto:0,golpelonge:0};this.dur=0;this.livreAte=0;this.seguidos=0;this.soma=0;this.pv=this.p2;this.fim='pausa';const en=this.rodada?[this.ela.energia,this.ele.energia]:[0,0];this.ela.max=HEROIS[j.h.id].vida;this.ele.max=HEROIS[this.A.h.id].vida;this.sg.zera();this.sgDele=0;this.ela.renova();this.ele.renova();this.ela.energia=en[0];this.ele.energia=en[1];j.vida=1;j.preso=true;this.solto();this.vista=false;j.fila=j.pend=0;j.puxa=null;this.vem.set(0,0,0);this.lua=null;this.tLua=0;j.fx.alvoNoite=0;j.yawAlvo=null;R.position.set(l*3.4,0,0);R.rotation.y=-l*Math.PI/2;j.h.pAnt=null;j.comeca('guarda');j.h.solta();this.A.poe(-l*3.4,0,l*Math.PI/2);j.usaBoneco(true);this.A.g.visible=true;j.oriA=null;j.ori={y:R.rotation.y+Math.PI+.75*1,x:.13,d:6.9};this.px=null;this.rede.rodada?.();this.ao?.('rodada',this.rodada)}
 revanche(){if(this.est!='fim')return;this.m=Math.max(this.m+1,this.dele?.m||0);this.p=this.p2=0;this.rodada=-1;this.pronto=-1;this.muda('conta')}
 get querem(){return this.est=='fim'&&(this.dele?.m||0)>this.m}
 venceu(){const j=this.j;this.p2=this.dele.p;this.ele.vida=0;this.fim='vitoria';this.vista=false;this.solto();this.contra=0;this.ko=.9;this.flash=.06;j.fx.linhas=1;j.fx.alvoNoite=0;this.marca.o.visible=false;som.bate(2);som.sino([523,784,1047,1568],.07,2.2);this.ao?.('vida');this.muda('fimrodada');this.ao?.('ponto','vitoria')}
 perdeu(){const j=this.j;this.p++;this.fim='derrota';this.vista=false;this.solto();this.contra=0;this.ko=.9;this.flash=.06;j.preso=true;j.fx.alvoNoite=.5;this.marca.o.visible=false;j.comeca('caida');som.sino([392,330,262],.08,2.4);this.muda('fimrodada');this.ao?.('ponto','derrota');this.tEnvio=0}
 /* ---------- o que ela faz ---------- */
 comeca(){}congela(){}termina(){this.sai()}para(){}larga(){this.at=null;this.fase='espera'}limpa(){}final(){}
 esquivou(){if(!this.viva)return;const j=this.j,p=j.h.raiz.position,b=this.A.g.position,e=j.ent;this.solto();this.seguidos=this.soma=0;this.vem.set(0,0,0);j.yawAlvo=Math.hypot(e.x,e.z)>.15?Math.atan2(e.x,e.z)+j.ori.y+Math.PI:Math.atan2(p.x-b.x,p.z-b.z)}
 // aqui não há contra-ataque: a esquiva só tira do aperto, e quem apara é que ganha a abertura
 contraAtaca(){return false}
 get guardaDele(){return this.viva&&this.A?this.A.s.guardaDela:0}
 // o meu golpe encostou: a faísca sai já, o número só quando a página dele confirma
 bateu(n,ultimo,fim,f){this.sinal=0;if(this.rede.bot&&!fim)this.rede.bateram(ultimo,f);return 0}
 minhaLua(){this.rede.minhaLua?.()}
 contou([,n,c,u]){const j=this.j,q=this.A.g.position.clone().setY(1.15);if(c==3){this.ao?.('esquivaram');return}if(c==2){j.aoDano?.(q,0,false,false,2);return}if(c==6){/* ele aparou em cima da hora: a minha lâmina volta e eu fico tonto. De longe só perde o golpe */muralha(this.A.fx,this.A.h,u,q);const d=j.h.raiz.position.clone().sub(q).setY(0);if(u&&this.viva&&j.motor.nome!='poder'&&d.length()<4.6){this.vem.addScaledVector(d.normalize(),3);this.prendeu(PRESO.tonto);this.seguidos=this.soma=0;j.comeca('tonto')}this.ao?.('aparou',u);return}if(c==7){if(this.dur-(this.tMd??-9)>.09){this.tMd=this.dur;muralha(this.A.fx,this.A.h,0,q)}this.carrega(CARGA.golpe*.6*RITMO);j.aoDano?.(q,n,false,false,3);return}if(c==4){pinga(j.fx,q,2);j.aoDano?.(q,n,false,false,0,'sg');return}if(c==5){hemorragia(j.fx,q);som.varre(1200,120,.4,.36,{q:.7,sobe:.005,solta:.3});som.bate(1.6);j.aoDano?.(q.setY(1.5),n,true,false,0,'hemo');j.aoHemo?.();return}this.carrega((u?CARGA.fim:CARGA.golpe)*RITMO);j.aoDano?.(q,n,!!u,n>=DANO.lua*.8,c);if(u&&!c){j.fx.para=Math.max(j.fx.para,.05);this.chuta({f:120,d:8})}}
 /* ---------- o que ela leva ---------- */
 get escapa(){return this.ela.livre>0||!this.viva}
 recebe(alc,f,ultimo,de){if(!this.viva)return;const e=this.j.h.raiz.position,g=this.A.g,o=de??g.position,dx=e.x-o.x,dz=e.z-o.z;if(!de&&!pega(o,g.rotation.y,e.x,e.z,alc.alc?alc:{alc},.2))return;const n=this.A.h.motor.nome;this.leva(DANO.corte*(this.rede.c?.dano||1)*PELE[this.A.h.id]*f*(PESO[n]||1)*(ultimo?DANO.fim:1),ultimo||n=='golpeperto'&&f>1.3,o,f,ultimo?2:1)}
 // a lua do amigo cai onde a marca parou
 caiuLua(){const a=this.lua;this.lua=null;this.tLua=0;this.marca.o.visible=false;if(!a||!this.viva)return;const fx=this.A.fx,c=V(a.x,0,a.z),e=this.j.h.raiz.position;corpo(fx,'domo',{pos:c.clone(),raio:a.r,dur:.55,cresce:.3});corpo(fx,'pilar',{pos:c.clone(),raio:a.r*.55,alto:6,dur:.8});fx.disco('onda',{pos:c.clone().setY(.04),raio:a.r*1.8,dur:.7});fx.disco('fenda',{pos:c.clone().setY(.03),raio:a.r,dur:1.8,k0:Math.random()});borboletas(fx,c.clone().setY(1),16,4);som.bate(2.4);som.estoura();this.j.fx.treme(this.j.calmo?0:.5);if(Math.hypot(e.x-a.x,e.z-a.z)<a.r+.1)this.leva(DANO.lua*(this.rede.c?.dano||1)*(this.A.h.id=='kael'?.9:1),true,c,3,3)}
 conta(n,c,u){this.res=[...this.res,[++this.nRes,n,c,u?1:0]].slice(-8);this.tEnvio=0;this.rede.soube?.(n,c,u)}
 leva(dano,forte,de,f,fer=1){const j=this.j,L=this.ela,p=j.h.raiz.position,rompe=ROMPE.has(this.A.h.motor.nome);if(this.vista)return;if(L.livre>0){L.salva();if(j.motor.nome=='esquiva'&&this.dur-(this.tDis??-9)>.6){this.tDis=this.dur;this.conta(0,3)}return}
  let G=j.guardaDela;const v=p.clone().sub(de).setY(0);/* a defesa cobre a frente; quem chega pelas costas passa */if(G==3&&v.lengthSq()>.02&&Math.abs(dif(Math.atan2(-v.x,-v.z),j.h.raiz.rotation.y))>DEFESA.abre)G=0;L.guarda=G;
  if(G==3){if(j.naHora&&fer!=3){muralha(j.fx,j.h,1,de);this.conta(0,6,1);this.aparei();return}if(fer==3)dano*=DEFESA.suprema/PASSA[3];else if(L.cansa(rompe?9:dano/FOLEGO[this.A.h.id])){this.conta(0,6,0);this.quebra(de);return}}
  if(G==2){j.aoDano?.(p.clone().setY(1.5),0,false,false,2);this.conta(0,2);return}const n=L.fere(dano*(.94+Math.random()*.12)),fx=j.fx,q=p.clone().setY(1.1),d=p.clone().sub(de).setY(0);if(d.lengthSq()<.01)d.set(-Math.sin(j.h.raiz.rotation.y),0,-Math.cos(j.h.raiz.rotation.y));d.normalize();j.vida=L.frac;this.conta(n,G==3?7:G,forte);const x=this.A.fx;x.faiscas(q,5+f*4|0,5+f*2);x.disco('clarao',{pos:q,raio:.34+f*.14,dur:.14,chao:false});x.marca(q,f,forte,d);this.ao?.('dor',n);
  if(this.A.h.id=='kael'&&!L.caiu&&G!=3){const S=this.sg;if(fer==2&&S.cheia){S.zera();const h=L.fere(SANGUE.hemo*(.95+Math.random()*.1));j.vida=L.frac;hemorragia(x,q.clone());this.conta(h,5,true);this.ao?.('dor',h)}else S.abre(fer==3?SANGRIA.max:1)}
  if(L.caiu){this.vem.addScaledVector(d,8);j.fx.para=.14;this.perdeu();return}
  if(G==3){if(fer==3){L.cansa(9);this.conta(0,6,0);this.quebra(de);return}L.livre=Math.max(L.livre,.06);fx.para=Math.max(fx.para,.03);fx.treme(j.calmo?0:.16);this.vem.addScaledVector(d,forte?2.6:.8);if(this.dur-(this.tMu??-9)>.09){this.tMu=this.dur;muralha(fx,j.h,0,de)}j.aoDano?.(q.setY(1.5),n,false,false,3);this.carrega(CARGA.dor*.3*RITMO);return}
  if(G==1){som.tom('triangle',620,410,.2,.1);j.aoDano?.(q.clone().setY(1.5),n,false,false,1)}
  // daqui em diante quem levou está preso: o golpe que ela ia dar morre ali, e só a esquiva tira ela do combo
  this.carrega(CARGA.dor*.3*RITMO);if(this.dur-(this.tHit??-9)>1.3){this.seguidos=0;this.soma=0}this.tHit=this.dur;this.seguidos++;this.soma+=n;
  // fim da sequência, ou apanhou demais sem respirar: é jogada longe e fica livre por um instante
  const longe=forte||this.seguidos>=16||this.soma>L.max*MAXIMO;fx.para=Math.max(fx.para,longe?.1:.04);fx.treme(j.calmo?0:longe?.6:.22);this.chuta(longe?{f:-200,d:-12,r:(Math.random()<.5?1:-1)*1.7}:{f:-60,r:(Math.random()<.5?1:-1)*.7});this.vem.addScaledVector(d,longe?7.5:1.3);this.prendeu(longe?PRESO.forte:PRESO.min,!longe);if(longe){L.livre=1.15;this.seguidos=0;this.soma=0;fx.disco('estrela',{pos:q,raio:1.5,dur:.3,chao:false,cor:C(OURO)})}som.bate(longe?1.8:.8);j.h.raiz.rotation.y=Math.atan2(-d.x,-d.z);if(j.motor.nome!='dano'||j.motor.t>.1||longe)j.comeca('dano')}
 /* ---------- preso, tonto e a cena do outro ---------- */
 get presa(){return this.on&&(this.vista||this.stun>0||this.combo)}
 prendeu(t,combo=false){const j=this.j;this.stun=Math.max(this.stun,t);this.combo=combo;j.fila=j.pend=j.quer=0;j.yawAlvo=null}
 solto(){this.stun=0;this.combo=false}
 // defesa em cima da hora: quem bateu é que fica tonto
 aparei(){this.ela.livre=.45;this.perfeitas++;this.carrega('perfeita');this.chuta({f:-160,d:-8});this.ao?.('parry')}
 quebra(de){super.quebra(de);this.ela.livre=.1;this.seguidos=this.soma=0;this.tHit=this.dur;this.prendeu(PRESO.quebra)}
 // a cena dele: tudo trava aqui também, a câmera vai para ele, e volta a tempo de reagir
 olhaCena(){const j=this.j,m=this.A.h.motor,v=this.viva&&m.nome=='poder'&&m.t<(j.calmo?.8:VISTA[this.A.h.id])&&j.motor.nome!='poder';if(v==!!this.vista)return;this.vista=v;if(v){this.solto();this.vem.set(0,0,0);j.fila=j.pend=j.quer=0;j.yawAlvo=null;j.comeca('guarda')}else if(this.viva&&m.nome=='poder')this.ao?.('ulta')}
 /* ---------- laço ---------- */
 passo(dt){const j=this.j,p=j.h.raiz.position,g=this.A.g.position;if(!this.on)return;this.ela.passo(dt);if(dt>0)this.rede.passo?.(dt);
  if(this.vem.lengthSq()>.01){p.addScaledVector(this.vem,dt);this.vem.multiplyScalar(Math.exp(-dt*6.5))}
  // os corpos não se atravessam, e ninguém sai da arena
  if(j.motor.nome!='esquiva'&&!j.motor.m.passa){const dx=p.x-g.x,dz=p.z-g.z,l=Math.hypot(dx,dz);if(l<.85&&l>.001){const e=(.85-l)*.3/l;p.x+=dx*e;p.z+=dz*e}}{const l=Math.hypot(p.x,p.z);if(l>ARENA){p.x*=ARENA/l;p.z*=ARENA/l}}
  if(this.px!=null&&dt>0){const k=1-Math.exp(-dt*18);this.vx=lerp(this.vx||0,clamp((p.x-this.px)/dt,-14,14),k);this.vz=lerp(this.vz||0,clamp((p.z-this.pz)/dt,-14,14),k)}this.px=p.x;this.pz=p.z;
  this.olhaCena();if(!this.viva)return;this.dur+=dt;
  if(this.stun>0)this.stun-=dt;if(this.combo&&(!aindaBate(this.A.h.motor,this.A.h.combos)||Math.hypot(p.x-g.x,p.z-g.z)>5.5))this.combo=false;if(j.motor.nome=='tonto'){if(this.presa)zonzo(j.fx,j.h,dt);else j.comeca('guarda')}/* bater abre mão do instante livre: ninguém ataca sem poder levar */if(/^golpe/.test(j.motor.nome))this.ela.livre=0;
  if(!this.vista){const S=this.sg,L=this.ela,k=S.passo(dt);if(k&&j.guardaDela!=2){const e=L.guarda;L.guarda=0;const n=L.fere(SANGUE.gota*k*(.92+Math.random()*.16));L.guarda=e;j.vida=L.frac;if(n){pinga(this.A.fx,p.clone().setY(1.1),k);this.conta(n,4,false)}if(L.caiu){this.perdeu();return}}}if(dt>0)this.carrega(CARGA.segundo*RITMO*dt);for(const n in this.rec)if(this.rec[n]>0){this.rec[n]=Math.max(0,this.rec[n]-dt);if(!this.rec[n])this.ao?.('volta',n)}
  if(j.motor.nome=='esquiva'&&j.motor.t>.45)j.yawAlvo??=Math.atan2(g.x-p.x,g.z-p.z);this.ao?.('vida');
  // a suprema do amigo: a marca anda atrás de mim e trava pouco antes de cair
  const m=this.A.h.motor;if(this.tLua>0)this.tLua-=dt;if(m.nome=='poder'&&(this.tLua>0||m.t<this.hora-ESTOURO)){/* a cena dela tem câmera lenta: no fim conta o relógio, não o movimento */const falta=this.falta=this.tLua>0?this.tLua:this.hora-m.t,a=this.lua??={forma:'roda',x:p.x,z:p.z,r:DANO.raio};if(falta>DANO.trava){a.x=lerp(a.x,p.x,1-Math.exp(-dt*60));a.z=lerp(a.z,p.z,1-Math.exp(-dt*60))}if(falta<.45&&!a.piscou){a.piscou=true;som.sino([1760,2637],.085,.45)}this.marca.poe(a,clamp(1-falta/(this.hora-VISTA[this.A.h.id])),this.vista?0:clamp((m.t-VISTA[this.A.h.id])*5),dt)}else if(this.lua&&m.nome!='poder'){this.lua=null;this.marca.o.visible=false}}
 // instante em que a lua cai, no tempo do movimento dela
 get hora(){return this.A._h??=(this.A.h.motor.movs.poder.evs.find(e=>e[1]=='eclipse')?.[0]??4.8)+ESTOURO}
 camera(dtR){if(!this.on)return null;this.mexe+=dtR;const p=this.j.h.raiz.position,g=this.A.g.position,d=g.clone().sub(p);d.y=0;const l=d.length();if(l<.01)return null;d.divideScalar(l);return{d,l,yaw:Math.atan2(-d.x,-d.z)+.75,solta:this.mexe>1.1,longe:0,sobe:0}}
}
