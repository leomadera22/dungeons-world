import*as T from'three';
import{V,C,Peca,clamp,lerp,suave}from'./base.js';
import{marcaFx,marcaCorpo}from'./brilho.js';
import{Lutador,ESQUIVA,RECARGA,CARGA,FORCA,CONTRA,DEFESA,julga,naHora}from'./luta.js';import{muralha}from'./sangue.js';
import{som}from'./som.js';import{Colheita}from'./colheita.js';
/* O boneco que revida. Ele sempre avisa: o chão marca onde vai pegar, a marca enche e, um instante antes, ele pisca com um
   toque agudo. Esquivar nesse instante abre o contra-ataque. As regras ficam em luta.js; aqui é só o jeito dele de lutar. */
export const NIVEIS={
 revida:{nome:'Revida',desc:'Bate forte e emenda ataques, mas avisa bem',vida:340000,dano:1.35,aviso:.88,pausa:[.55,1.15],emenda:.4,cansa:.85,paciencia:9,carga:34,chuva:3},
 furioso:{nome:'Furioso',desc:'Pouca folga, sequências longas e aviso curto',vida:450000,dano:1.75,aviso:.75,pausa:[.3,.7],emenda:.65,cansa:.6,paciencia:7,carga:27,chuva:4},
 pesadelo:{nome:'Pesadelo',desc:'Dois erros e acabou',vida:680000,dano:2.6,aviso:.64,pausa:[.12,.4],emenda:.88,cansa:.4,paciencia:5,carga:21,chuva:6}};
const COR=C('#ff4a56'),RAPIDO=C('#ffd9a8'),PALHA=C('#e6c477'),PISCA=.4;
// T: hora do golpe. trava: quanto antes a marca para de seguir. dano em vida dela. segura: pode prender o golpe para enganar
const ATAQUES={pancada:{T:1.0,pesado:1,trava:.5,dano:2700,cansa:1.05,segura:1},giro:{T:.95,trava:.95,dano:2200,cansa:.95,segura:1},investida:{T:1.05,pesado:1,trava:.34,dano:3000,cansa:1.15,segura:1},onda:{T:1.0,pesado:1,trava:1,dano:2000,cansa:.9},chuva:{T:.85,trava:.85,dano:1700,cansa:.5}};
const PERTO=[['giro'],['pancada'],['onda']],LONGE=[['investida'],['chuva'],['pancada']];
const PERTO2=[['giro','giro'],['giro','investida'],['pancada','onda'],['onda','giro']],LONGE2=[['investida','investida'],['investida','giro'],['chuva','investida'],['pancada','onda'],['chuva','pancada']];
const FURIA=[['giro','giro','investida'],['investida','pancada','onda'],['chuva','investida','giro'],['pancada','giro','onda'],['investida','investida','giro']];
const VELANEL=8.5,FIMANEL=7.5,sorteia=L=>L[Math.random()*L.length|0];
const PRE={transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor};
// a marca no chão: contorno fixo e um miolo que cresce até a hora do golpe
class Marca{constructor(cena){const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);this.u={k:{value:0},f:{value:0},tam:{value:new T.Vector2(1,1)},faixa:{value:0},cor:{value:COR.clone()},tm:{value:0}};
  this.o=marcaFx(new T.Mesh(g,new T.ShaderMaterial({...PRE,uniforms:this.u,vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float k,f,faixa,tm;uniform vec2 tam;uniform vec3 cor;void main(){vec2 p=v*tam;float b,m,li;
if(faixa<.5){float r=length(p),R=tam.x*.5-.06;b=R-r;m=step(r,R*k);li=smoothstep(.05,.0,abs(r-R*k));}
else{vec2 h=tam*.5-.06;b=min(h.x-abs(p.x),h.y-abs(p.y));float a=.5-p.y/(2.*h.y);a=1.-a;m=step(1.-a,k);li=smoothstep(.06,.0,abs((1.-a)-k)*tam.y);float s=fract((p.y+abs(p.x)*.8)*1.3+tm*2.);m*=.72+.5*step(.5,s);}
if(faixa>1.5){float r=length(p),e=tam.x*.5-.08-r,g=step(0.,e)*smoothstep(.95,0.,e),q=smoothstep(.1,.0,abs(e-.05));gl_FragColor=vec4((cor*g*.8+vec3(1.,.9,.85)*q)*f,(g*.45+q)*f);return;}
float d=step(0.,b),c=smoothstep(.055,.0,abs(b-.03));float a=d*(.13+.30*m)+c*.95+d*li*.9;vec3 q=mix(cor,vec3(1.,.93,.88),clamp(c*.35+li*.6+step(.999,k)*.5,0.,1.));gl_FragColor=vec4(q*a*f,a*f*.75);}`})));this.o.renderOrder=3;this.o.frustumCulled=false;this.o.visible=false;cena.add(this.o)}
 poe(a,k,f,dt){const u=this.u,o=this.o;o.visible=f>.01;if(!o.visible)return;u.k.value=k;u.f.value=f;u.tm.value+=dt;const fx=a.forma=='faixa';u.faixa.value=fx?1:a.forma=='anel'?2:0;if(fx){u.tam.value.set(a.w,a.l);o.scale.set(a.w,1,a.l);o.position.set(a.x+Math.sin(a.yaw)*a.l/2,.045,a.z+Math.cos(a.yaw)*a.l/2);o.rotation.y=a.yaw}else{u.tam.value.set(a.r*2,a.r*2);o.scale.set(a.r*2,1,a.r*2);o.position.set(a.x,.045,a.z);o.rotation.y=0}}}
// abóbora que cai do céu: gomos, cabinho e cara de poucos amigos
const abobora=()=>{const p=new Peca;for(let i=0;i<9;i++){const a=i/9*6.283;p.pano(new T.SphereGeometry(.2,10,8),(x,y)=>C('#ff9a3c').lerp(C('#c2470f'),.5-y*2),[Math.sin(a)*.17,0,Math.cos(a)*.17],[0,a,0],[.75,1.12,1])}p.pano(new T.CylinderGeometry(.025,.05,.16,6),'#5d7a35',[0,.26,0],[.25,0,.2]);for(const s of[1,-1])for(const r of[.7,-.7])p.pano(new T.BoxGeometry(.11,.026,.02),'#2a0f1c',[s*.13,.07,.35],[0,s*.35,r]);p.pano(new T.TorusGeometry(.1,.014,5,14,2.4),'#2a0f1c',[0,-.02,.37],[0,0,3.5]);const g=new T.Group;g.add(p.fim(.0045));marcaCorpo(g);g.visible=false;return g};
export class Duelo{
 // leve: sem abóboras nem suprema de boneco (é assim que o 1x1 com amigo usa as regras daqui)
 constructor(j,leve){this.j=j;this.marca=new Marca(j.cena);if(leve){this.aneis=[];this.bombas=[];this.ult9={vez:0,t:0,zera(){},limpa(){},esconde(){},filma:()=>false}}else{this.aneis=[0,1].map(()=>({m:new Marca(j.cena),on:false}));const ab=abobora();this.bombas=[0,1,2,3,4,5,6].map(i=>{const g=i?ab.clone():ab;j.cena.add(g);return{m:new Marca(j.cena),g,on:false}});this.ult9=new Colheita(this,Marca,ab.clone())}this.on=false;this.nivel='revida';this.ela=new Lutador(12700);this.ele=new Lutador(NIVEIS.revida.vida);this.zera()}
 zera(){this.j.sg?.zera();if(this.j.sulcos)this.j.sulcos.length=0;this.rec={golpeperto:0,golpelonge:0};this.fase='espera';this.t=0;this.espera=1.4;this.at=null;this.f=0;this.contra=0;this.lento=0;this.ko=0;this.fim=null;this.perfeitas=0;this.dur=0;this.tEsq=-9;this.esq=[];this.salto=0;this.mexe=9;this.fila=[];this.cai=[];this.firme=false;this.furia=false;this.apanha=0;this.ta=0;this.flash=0;this.vem=V();this.exausto=this.quer=false;this.ult9.zera();this.limpa()}
 // tira do campo o que já estava voando
 limpa(){this.ult9.limpa();this.cai=[];for(const q of[...this.aneis,...this.bombas]){q.on=false;q.m.o.visible=false;if(q.g)q.g.visible=false}}
 get cfg(){return NIVEIS[this.nivel]}
 // em luta de verdade: ligado, sem menu por cima e ninguém caiu
 // a carga dele mora no lutador, igual à dela
 get energia(){return this.ele.energia}
 set energia(v){this.ele.energia=v}
 carrega(q){if(this.viva&&this.j.motor.nome!='poder'&&this.ela.ganha(CARGA[q]??q)){som.sino([784,1175,1568,2349],.07,1.4);this.ao?.('pronta')}}
 // no duelo a suprema dela só sai carregada; no treino livre sai sempre
 // recarga dos dois ataques especiais, só no duelo
 usa(n){if(this.rec[n]>0){som.tom('triangle',240,150,.16,.07);this.ao?.('espera',n);return false}this.rec[n]=RECARGA[n];return true}
 podeSuprema(){if(!this.viva)return true;if(this.ela.gasta())return true;som.tom('triangle',240,150,.16,.09);this.ao?.('falta',this.ela.energia);return false}
 get viva(){return this.on&&!this.parada&&!this.fim}
 comeca(nivel){if(NIVEIS[nivel])this.nivel=nivel;const j=this.j;this.zera();this.on=true;this.parada=false;this.ela.max=j.vidaMax||12700;this.ele.max=this.cfg.vida;this.ela.renova();this.ele.renova();j.preso=false;j.vida=1;j.lista=null;j.fx.alvoNoite=0;j.usaBoneco(true);const b=j.boneco;b.solta();b.g.scale.setScalar(.9);b.g.position.copy(j.h.raiz.position).add(V(Math.sin(j.h.raiz.rotation.y)*3.4,0,Math.cos(j.h.raiz.rotation.y)*3.4));b.olhos(true);j.fx.fumaca(b.g.position,10,2,'#ff9aa0',.5);j.fx.disco('onda',{pos:b.g.position.clone().setY(.04),raio:2.4,dur:.6,cor:COR});som.bate(1.1);som.sino([196,294,392],.08,1.2);if(!/^(guarda|vitrine)$/.test(j.motor.nome)||j.motor.nome=='vitrine')j.comeca('guarda');this.ao?.('comeca')}
 // volta ao boneco parado
 termina(){if(!this.on)return;const j=this.j;this.zera();this.on=false;j.preso=false;j.vida=1;j.fx.alvoNoite=0;j.boneco.solta();j.boneco.g.scale.setScalar(.9);j.boneco.olhos(false);this.marca.o.visible=false;if(/^(caida|ajoelha)$/.test(j.motor.nome))j.comeca('guarda');this.ao?.('termina')}
 // o menu para a luta; ao voltar ele recua um pouco antes de atacar
 para(v){if(!this.on)return;this.parada=v;this.larga();this.limpa();this.contra=this.lento=0;if(!v){this.j.usaBoneco(true);const b=this.j.boneco,p=this.j.h.raiz.position;if(b.g.position.distanceTo(p)<2)b.g.position.copy(p).add(V(Math.sin(this.j.h.raiz.rotation.y)*3,0,Math.cos(this.j.h.raiz.rotation.y)*3));b.olhos(true)}this.espera=1.6}
 larga(){this.at=null;this.fila=[];this.firme=false;this.j.boneco.torce=0;this.fase='espera';this.f=0;this.marca.o.visible=false;this.j.boneco.pose(0,0);this.j.boneco.guia=null}
 /* ---------- tempo: quanto o mundo todo anda e quanto ele anda em relação a ela ---------- */
 tempo(dtR){let k=1;this.flash-=dtR;if(this.lento>0){this.lento-=dtR;k=lerp(1,.26,suave(clamp(this.lento/.16)))}if(this.ko>0){this.ko-=dtR;k=Math.min(k,lerp(1,.22,suave(clamp(this.ko/.35))))}return k}
 get rel(){return this.contra>0&&this.lento<=0&&this.fase!='ultra'?.12:1}
 /* ---------- ela ---------- */
 // a carga só sai apanhando ou quando um golpe ia pegar (luta.js); no treino livre não gasta
 podeEsquivar(){const m=this.j.motor;if(m.nome=='esquiva'&&m.t<.42||/tonto|caida|ajoelha/.test(m.nome))return false;if(!this.viva)return true;if(this.ela.foge(this.presa||!this.rede&&m.nome=='dano'))return true;som.tom('triangle',240,150,.16,.07);this.ao?.('semEsquiva');return false}
 // preso apanhando: só o 1x1 usa
 get presa(){return false}
 esquivou(){if(!this.viva)return;const j=this.j,R=j.h.raiz,p=R.position,b=j.boneco.g.position,e=j.ent;j.yawAlvo=Math.hypot(e.x,e.z)>.15?Math.atan2(e.x,e.z)+j.ori.y+Math.PI:Math.atan2(p.x-b.x,p.z-b.z);
  /* a esquiva perfeita pede uma carga guardada e um toque pensado: apertar sem parar não vale */const seg=this.dur-(this.tEsq??-9);this.tEsq=this.dur;if(seg<ESQUIVA.respiro||!(this.ela.livre>0))return;
  if(this.at&&this.at.nome!='chuva'&&this.fase=='avisa'&&naHora(this.area,this.at.T-this.t,p.x,p.z)||this.bombas.some(q=>q.on&&naHora(q.a,q.T-q.t,p.x,p.z))||this.aneis.some(q=>{if(!q.on)return false;const f=(Math.hypot(p.x-q.a.x,p.z-q.a.z)-q.a.r)/VELANEL;return!q.pegou&&f>-.03&&f<ESQUIVA.perfeita*.8}))this.perfeita();else{const q=this.ult9.emCima(p);if(q)this.perfeita(q)}}
 // o mundo perde a cor e fica lento; a silhueta dela fica onde o golpe ia pegar
 perfeita(ult){const j=this.j,fx=j.fx,p=j.h.raiz.position.clone();this.perfeitas++;if(this.ela.pagou)this.ela.devolve();this.ela.pagou=false;this.ela.deve=0;this.carrega('perfeita');this.lento=.6;this.contra=ult=='fila'?0:ult?4:1.9;this.quer=false;this.ela.livre=ult=='fila'?.8:1.2;fx.para=.07;fx.alvoNoite=.75;fx.noite=Math.max(fx.noite,.45);fx.linhas=1;fx.vultos.tira(j.h,fx.cor,.95);fx.disco('estrela',{pos:p.clone().setY(1.2),raio:2.1,dur:.4,chao:false});fx.disco('anel',{pos:p.clone().setY(1.1),raio:1.7,dur:.36,chao:false});fx.disco('onda',{pos:p.setY(.04),raio:3.6,dur:.7});som.corta();som.varre(5200,420,.5,.24,{q:.8,sobe:.01,solta:.3});som.sino([1319,1976,2637],.06,1.1);this.chuta({f:-260,d:-16,r:1});this.ao?.('perfeita',ult=='fila')}
 // empurrão na câmera, em cada mola: f lente, d distância, r inclinação, x altura
 chuta(o){const K=this.j.gk;if(!K||this.j.calmo)return;for(const k in o)K[k][1]+=o[k]}
 // clique dentro da janela: ela some, aparece em cima dele e desce a foice
 contraAtaca(){if(!(this.contra>0)||!this.viva)return false;/* no fim da suprema dele o clique fica guardado até ele cair */if(this.fase=='ultra'){this.quer=true;return true}const j=this.j,R=j.h.raiz,b=j.boneco.g.position,d=R.position.clone().sub(b);d.y=0;const l=d.length()||1;d.divideScalar(l);this.contra=Math.min(this.contra,1.0);this.lento=0;this.larga();this.espera=1.6;this.limpa();const fx=j.fx;if(j.h.id!='morgana')fx.evento('risca',{},j.h);else{fx.penas(R.position.clone().setY(1),14,2.6);j.h.vulto=.1}if(l>2.5||l<1.4)R.position.copy(b).addScaledVector(d,2.2).setY(0);R.rotation.y=Math.atan2(-d.x,-d.z);j.yawAlvo=R.rotation.y;this.forte=2.3;const[gc,tc]=CONTRA[j.h.id];j.comeca(gc);const m=j.motor;m.t=tc;while(m.iEv<m.m.evs.length&&m.m.evs[m.iEv][0]<tc)m.iEv++;this.ela.livre=.3;fx.linhas=1.1;som.saca();this.chuta({f:-210,d:-20,x:-1.5,r:-1.6});
  for(let i=0;i<3;i++)fx.depois(.03+i*.055,()=>{if(!this.viva)return;const a=(i-1)*.9+.3,q=V(b.x,1.15+(i-1)*.22,b.z),lado=V(Math.cos(a),0,Math.sin(a));fx.marca(q,1.1,true,lado);if(i==1)fx.vultos.tira(j.h,fx.cor,.4);som.corta();j.boneco.bate(lado,.55,0);this.chuta({r:i%2?1.1:-1.1});this.apanha=0;this.ele.guarda=this.guardaDele;const n=this.ele.fere(1500+Math.random()*500);if(n)j.aoDano?.(q,n,false,false);this.ao?.('vida');if(this.ele.caiu)this.ganhou()});this.ao?.('contra');return true}
 // dano que ela causa: devolve o número que aparece na tela
 get guardaDele(){return!this.on||this.fim?0:this.fase=='furia'||this.fase=='ultra'?2:this.firme&&!this.forte?1:0}
 bateu(n,pesado,fim){this.sinal=0;if(!this.on||this.parada)return n;if(this.fim)return 0;this.sinal=this.ele.guarda=this.guardaDele;const contra=this.j.motor.nome==CONTRA[this.j.h.id][0]&&this.forte;const sup=this.j.motor.nome=='poder';n=this.ele.fere(n*(contra||1)*(sup?FORCA:1));if(this.sinal==2)return 0;this.carrega(contra?'contra':fim?'fim':'golpe');this.ta=1.3;if(this.ele.caiu){this.ganhou();return n}
  if(contra&&pesado){this.flash=.06;this.j.fx.para=.15;this.j.fx.linhas=1.2;this.chuta({f:160,d:12})}
  if(!this.furia&&this.ele.frac<=.5){this.enfurece();this.ao?.('vida');return n}
  if((pesado||fim)&&(contra||!this.firme)){const resta=this.exausto?this.zonzo-(this.fase=='tonto'?this.t:0):0;this.larga();this.fase='tonto';this.t=0;this.zonzo=Math.max(resta,contra?(this.furia?1:1.45):fim?1.3:.6);this.apanha=0;this.contra=0;this.j.fx.alvoNoite=0}
  else if(!(this.contra>0)&&++this.apanha>=this.cfg.paciencia&&/espera|cansa/.test(this.fase))this.revida();
  this.ao?.('vida');return n}
 // as feridas do Kael doendo; não atordoa nem enche a suprema
 sangra(n){if(!this.on)return n;if(this.fim||this.parada)return 0;this.ele.guarda=this.guardaDele;/* no duelo os contra-ataques multiplicam tudo; o sangue acompanha */n=this.ele.fere(n*2.5);if(!n)return 0;if(this.ele.caiu)this.ganhou();else if(!this.furia&&this.ele.frac<=.5&&!/ultra|furia/.test(this.fase))this.enfurece();this.ao?.('vida');return n}
 // marcado pelas Mil Luas: fica preso até os cortes chegarem, se não estava com guarda
 congela(t){if(!this.viva||this.guardaDele||this.firme||!/espera|cansa|avisa|tonto/.test(this.fase))return;const r=this.fase=='tonto'?this.zonzo-this.t:0;this.larga();this.fase='tonto';this.t=0;this.zonzo=Math.max(r,t);this.apanha=0}
 // cansou de apanhar: gira no meio do combo dela, e nesse giro o golpe pesado não segura ele
 revida(){const j=this.j,g=j.boneco.g.position;this.larga();this.limpaSalto();this.apanha=0;this.ataca(1.5,sorteia(this.furia?[['giro','investida'],['onda','giro'],['giro','pancada']]:[['giro'],['onda'],['giro','onda']]));this.firme=true;j.fx.disco('anel',{pos:g.clone().setY(1.2),raio:1.5,dur:.35,chao:false,cor:COR});som.bate(1.2)}
 limpaSalto(){const b=this.j.boneco;b.alto=b.va=b.ang=b.vang=0}
 // metade da vida: ele incha, pega fogo e muda de ritmo
 enfurece(){const j=this.j,b=j.boneco,g=b.g.position,p=j.h.raiz.position,fx=j.fx;this.larga();this.limpa();this.limpaSalto();this.furia=true;this.exausto=false;this.energia=this.ult9.vez?Math.max(this.energia,.45):1;this.fase='furia';this.t=0;this.firme=true;this.apanha=0;this.contra=this.lento=0;fx.alvoNoite=0;this.ko=.35;this.flash=.05;const d=p.clone().sub(g).setY(0).normalize();this.vem.addScaledVector(d,9);this.ela.livre=Math.max(this.ela.livre,1);fx.treme(j.calmo?0:.7);this.chuta({f:240,d:18});fx.linhas=1.1;for(const[r,t]of[[3,.4],[5,.6],[7.5,.85]])fx.disco('onda',{pos:g.clone().setY(.05),raio:r,dur:t,cor:COR});fx.disco('estrela',{pos:g.clone().setY(1.4),raio:2.6,dur:.45,chao:false,cor:COR});fx.fumaca(g,16,4.4,'#7a2436',.7);som.bate(2.4);som.tom('sawtooth',62,140,1,.16,{sobe:.05});som.varre(240,3600,.9,.3,{q:.6,sobe:.5,solta:.2});j.campo.sopra();this.ao?.('furia')}
 /* ---------- laço ---------- */
 passo(dt){const j=this.j,b=j.boneco,p=j.h.raiz.position,g=b.g.position;if(!this.on)return;if(this.parada){this.marca.o.visible=false;return}
  if(j.motor.nome!=CONTRA[j.h.id][0])this.forte=0;this.ela.passo(dt);if(this.vem.lengthSq()>.01){p.addScaledVector(this.vem,dt);this.vem.multiplyScalar(Math.exp(-dt*6.5))}if(this.fim){this.marca.o.visible=false;return}this.dur+=dt;if(dt>0)this.carrega(CARGA.segundo*dt);for(const n in this.rec)if(this.rec[n]>0){this.rec[n]=Math.max(0,this.rec[n]-dt);if(!this.rec[n])this.ao?.('volta',n)}if((this.ta-=dt)<0)this.apanha=0;
  if(this.contra>0&&this.lento<=0&&(this.contra-=dt)<=0)j.fx.alvoNoite=0;
  if(j.motor.nome=='esquiva'&&j.motor.t>.45)j.yawAlvo??=Math.atan2(g.x-p.x,g.z-p.z);
  if(j.motor.nome=='poder'&&this.ela.guarda==2){if(this.fase=='ultra'){this.ult9.esconde();return}if(this.at)this.larga();this.limpa();this.espera=Math.max(this.espera,.35);return}
  const e=dt*this.rel;this.t+=e;const dx=p.x-g.x,dz=p.z-g.z,l=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),voando=b.alto>.02&&!b.guia;this.perigos(e,p,g);if(this.fim)return;
  if(this.furia&&this.fase!='furia'&&(this.tf=(this.tf||0)-e)<0){this.tf=.03;for(let i=0;i<4;i++){const a=Math.random()*6.283;j.fx.part.poe({p:V(g.x+Math.sin(a)*.32,b.alto+.2+Math.random()*1.5,g.z+Math.cos(a)*.32),v:V(Math.sin(a)*.3,1.5+Math.random()*1.6,Math.cos(a)*.3),vida:.35+Math.random()*.4,tam:.58,tam1:.08,tipo:0,cor:Math.random()<.3?C('#ff9a4a'):COR,ar:1.2,al:.9})}}
  if(this.fase=='furia'){const u=Math.min(1,this.t/.5);b.g.scale.setScalar(lerp(.9,1.06,suave(u)));b.pose(.1*Math.sin(this.t*46),.1*Math.cos(this.t*39),.1*Math.sin(u*3.14));if(this.t>1){b.pose(0,0);this.fase='espera';this.firme=false;this.espera=.1}return}
  if(this.fase=='tonto'){b.pose(.12*Math.sin(this.t*7),.1*Math.cos(this.t*5.3));if((this.tz=(this.tz||0)-e)<0){this.tz=.3;const a=this.t*5;j.fx.disco('estrela',{pos:g.clone().add(V(Math.sin(a)*.34,2.2+b.alto,Math.cos(a)*.34)),raio:.2,dur:.45,chao:false,cor:RAPIDO})}if(this.t>this.zonzo&&!voando){this.larga();this.exausto=false;this.espera=this.nivel=='revida'?.35:.05;/* acordou com raiva: emenda uma sequência */if(this.furia||this.nivel=='pesadelo')this.proximo??=l>3.3?sorteia(LONGE2):sorteia(this.furia?FURIA:PERTO2)}return}
  if(this.fase=='ultra'){this.ult9.passo(e,p,g);return}
  if(this.fase!='tonto')this.energia=Math.min(1,this.energia+e/this.cfg.carga);
  if(this.fase=='espera'){this.f=Math.max(0,this.f-e*8);if(voando)return;this.espera-=e;
   if(this.energia>=1&&l<9){this.ult9.comeca();return}
   // chega perto aos pulinhos, com o corpo jogado para a frente
   if((this.salto-=e)<0&&(l>3.1||l<1.25)){this.salto=.5;const s=l>3.1?1:-1,f=Math.min(1,Math.abs(l-2.4)/1.4);b.salta(1.9);b.v.add(V(dx/l*6.4*f*s,0,dz/l*6.4*f*s));j.fx.fumaca(g,3,.9,'#cdb4dc',.3);som.pisa('fenda',.8)}
   if(this.espera<=0&&l<9)this.ataca(l,this.escolhe(l));return}
  if(this.fase=='avisa'){const A=this.at,falta=A.T-this.t,k=A.seg?falta<A.pisca?1-.3*falta/A.pisca:Math.min(.7,this.t/(A.T-A.seg-A.pisca)*.7):clamp(this.t/A.T);this.f=Math.min(1,this.f+e*7);
   if(falta>A.trava)this.mira(p,yaw);
   if(falta<A.pisca&&!this.piscou){this.piscou=true;const q=g.clone().setY(Math.min(2.5,1.75+b.alto));j.fx.disco('estrela',{pos:q,raio:1.15,dur:.32,chao:false,cor:RAPIDO});j.fx.disco('anel',{pos:q,raio:.7,dur:.3,chao:false,cor:COR});som.sino([1760,2637],.085,.45);b.pisca()}
   if(A.nome=='pancada'){const u=1-falta/A.trava;if(u<0){b.pose(-.1*suave(k*2),0,-.24*suave(k*2))}else{b.guia??={de:g.clone()};const q=b.guia.de,ax=this.area.x-q.x,az=this.area.z-q.z,al=Math.hypot(ax,az)||1,vai=Math.max(0,al-.95)/al*suave(clamp(u));g.x=q.x+ax*vai;g.z=q.z+az*vai;b.guia.alto=1.65*(1-Math.pow(Math.abs(u*1.75-1),u*1.75<1?2:3.2));if(u*1.75>1)b.guia.alto=1.65*(1-Math.pow((u-.571)/.429,3));b.pose(.35*u,0,.12)}}
   else if(A.nome=='giro')b.pose(-.06,-.34*suave(k*1.4),-.14*k),b.torce=-1.1*suave(clamp(k*1.3));
   else if(A.nome=='onda'){const u=1-falta/.26;if(u<0)b.pose(-.05,0,-.3*suave(k*1.3));else{b.guia??={de:g.clone()};b.guia.alto=.75*Math.sin(Math.min(1,u)*3.14);b.pose(.1,0,.14)}}
   else if(A.nome=='chuva'){b.torce=12.566*suave(k);b.pose(-.12,0,.1*Math.sin(k*3.14))}
   else b.pose(-.42*suave(k*1.5)+(A.seg&&k>.69?.03*Math.sin(this.t*60):0),0,-.16*k);
   this.marca.poe(this.area,k,this.f,dt);if(falta<=0)this.solta();return}
  if(this.fase=='bate'){const A=this.at,u=this.t/.3;this.f=Math.max(0,1-this.t*5);this.marca.poe(this.area,1,this.f,dt);
   if(A.nome=='giro'){b.torce=-1.1+(6.283*2+1.1)*(1-Math.pow(1-clamp(u),2));b.pose(.05,.1)}
   if(A.nome=='investida'){const q=b.guia.de,s=(1-Math.pow(1-clamp(this.t/.26),2.2))*(this.area.l-.5);g.x=q.x+Math.sin(this.area.yaw)*s;g.z=q.z+Math.cos(this.area.yaw)*s;b.guia.alto=0;b.pose(.55*(1-u*.4),0);if((this.tr=(this.tr||0)-e)<0){this.tr=.035;j.fx.fumaca(g,3,1.3,'#cdb4dc',.45);j.fx.lascas.poe({p:V(g.x,.4,g.z),v:V((Math.random()-.5)*3,2+Math.random()*2,(Math.random()-.5)*3),tam:.03+Math.random()*.03,cor:PALHA,vida:.6,g:9,tipo:0})}if(!this.julgou&&this.t>.1){this.julgou=true;this.pega()}}
   if(this.t>.3){b.torce=0;b.guia=null;b.pose(0,0);this.marca.o.visible=false;if(this.fila.length)this.ataca(l,this.fila,true);else{this.fase='cansa';this.t=0;this.firme=false}}return}
  if(this.fase=='cansa'){b.pose(.16*Math.sin(Math.min(1,this.t*3)*1.57)*(1-clamp((this.t-.6)*2)),0,-.05);if(this.t>this.at.cansa*this.cfg.cansa*(this.furia?.75:1)){const v=this.cfg.pausa;this.at=null;this.fase='espera';b.pose(0,0);this.espera=lerp(v[0],v[1],Math.random())*(this.furia?.6:1)}}}
 // sequência conforme a distância; na segunda fase entram as de três
 escolhe(l){if(this.proximo){const n=[].concat(this.proximo);this.proximo=null;return n}const longe=l>3.3,c=this.cfg,r=Math.random();for(let i=0;;i++){const q=sorteia(this.furia&&r<c.emenda*.6?FURIA:r<c.emenda+(this.furia?.2:0)?longe?LONGE2:PERTO2:longe?LONGE:PERTO);if(q[0]!=this.ult||i>3)return q}}
 // segue: golpe emendado, com aviso mais curto
 ataca(l,seq,segue){const j=this.j,g=j.boneco.g.position,p=j.h.raiz.position,n=seq[0],A=ATAQUES[n],c=this.cfg,k=c.aviso*(this.furia?.9:1)*(segue?.74:1),seg=A.segura&&!segue&&!this.firme&&Math.random()<(this.furia?.4:.18)?.28+Math.random()*.22:0,T0=Math.max(.52,A.T*k);this.fila=seq.slice(1);this.ult=n;
  this.at={...A,nome:n,T:T0+seg,seg,pisca:Math.min(PISCA,T0*.62),trava:Math.min(A.trava,T0-.05)};if(n=='giro'||n=='onda'||n=='chuva')this.at.trava=this.at.T;this.firme=!!A.pesado||this.furia&&this.nivel!='revida';this.fase='avisa';this.t=0;this.f=0;this.piscou=this.julgou=false;this.mira(p,Math.atan2(p.x-g.x,p.z-g.z));som.tom('sawtooth',110,170,this.at.T*.8,.05,{sobe:.25})}
 mira(p,yaw){const g=this.j.boneco.g.position,n=this.at.nome;this.area=n=='pancada'?{forma:'roda',x:p.x,z:p.z,r:1.55}:n=='giro'?{forma:'roda',x:g.x,z:g.z,r:2.5}:n=='onda'?{forma:'roda',x:g.x,z:g.z,r:1.25}:n=='chuva'?{forma:'roda',x:g.x,z:g.z,r:.6}:{forma:'faixa',x:g.x,z:g.z,yaw,l:Math.max(5.2,Math.hypot(p.x-g.x,p.z-g.z)+2),w:1.35}}
 // a hora do golpe
 solta(){const j=this.j,b=j.boneco,g=b.g.position,fx=j.fx,n=this.at.nome;this.fase='bate';this.t=0;if(n=='investida'){b.guia={de:g.clone(),alto:0};som.varre(300,3400,.3,.34,{q:.7,sobe:.03,solta:.12});fx.fumaca(g,8,2.4,'#cdb4dc',.45);return}
  const perto=clamp(1.4-Math.hypot(j.h.raiz.position.x-g.x,j.h.raiz.position.z-g.z)/7);
  if(n=='chuva'){b.torce=0;const q=c=>.05+c*.3*Math.max(.7,this.cfg.aviso);this.cai=Array.from({length:this.cfg.chuva+(this.furia?1:0)},(_,i)=>q(i));som.sopro(2.2,.8);this.julgou=true;return}
  if(n=='pancada'||n=='onda'){b.guia=null;b.alto=0;b.vsq-=7;const f=n=='onda'?.8:1;fx.treme(j.calmo?0:.55*f*perto+.1);this.chuta({f:190*perto*f,d:9*perto*f,r:.8*perto*(Math.random()<.5?1:-1)});som.bate(1.9*f);fx.disco('fenda',{pos:g.clone().setY(.03),raio:1.9*f,dur:1.6,k0:Math.random(),cor:COR});fx.disco('onda',{pos:g.clone().setY(.05),raio:3*f,dur:.5,cor:COR});fx.disco('clarao',{pos:g.clone().setY(.5),raio:.9*f,dur:.16,chao:false,cor:RAPIDO});fx.fumaca(g,16,4,'#8a6a86',.65);this.estilhaca(g,20,COR,1);j.campo.sopra();
   if(n=='onda')this.anel(g)}
  else{som.varre(900,3000,.3,.34,{q:.7,sobe:.03,solta:.12});som.sopro(1.6,.9);for(const[y,r]of[[1.2,2.6],[.75,2.1]])fx.disco('vento',{pos:g.clone().setY(y),raio:r,dur:.4,cor:COR});fx.disco('onda',{pos:g.clone().setY(.05),raio:2.7,dur:.45,cor:COR});this.estilhaca(g,12,PALHA,.9);fx.treme(j.calmo?0:.22*perto);this.chuta({r:1.1*perto})}
  this.julgou=true;this.pega()}
 anel(g){const q=this.aneis.find(q=>!q.on)||this.aneis[0];Object.assign(q,{on:true,pegou:false,a:{forma:'anel',x:g.x,z:g.z,r:.7}});som.varre(180,900,.7,.22,{q:.7,sobe:.05,solta:.3})}
 estilhaca(g,n,cor,r){for(let i=0;i<n;i++){const a=Math.random()*6.283,f=2+Math.random()*3;this.j.fx.lascas.poe({p:V(g.x+Math.sin(a)*r*.7,.1+Math.random()*.5,g.z+Math.cos(a)*r*.7),v:V(Math.sin(a)*f,2.4+Math.random()*3.2,Math.cos(a)*f),tam:.03+Math.random()*.05,cor,vida:.8,g:10,tipo:0})}}
 // abóboras caindo e anéis correndo pelo chão: seguem vivos mesmo que ele já esteja em outro golpe
 perigos(e,p,g){const j=this.j,fx=j.fx,vx=(p.x-(this.px??p.x))/Math.max(e,.001),vz=(p.z-(this.pz??p.z))/Math.max(e,.001);if(e>0){this.vx=lerp(this.vx||0,clamp(vx,-6,6),.12);this.vz=lerp(this.vz||0,clamp(vz,-6,6),.12)}this.px=p.x;this.pz=p.z;
  for(let i=0;i<this.cai.length;i++)this.cai[i]-=e;while(this.cai.length&&this.cai[0]<=0){this.cai.shift();const q=this.bombas.find(q=>!q.on);if(!q)break;const s=Math.random()*.55;Object.assign(q,{on:true,t:0,T:Math.max(.62,.95*this.cfg.aviso),piscou:false,gira:Math.random()*6,a:{forma:'roda',x:p.x+this.vx*s,z:p.z+this.vz*s,r:1.2}});q.g.visible=true}
  for(const q of this.bombas){if(!q.on)continue;q.t+=e;const k=clamp(q.t/q.T),falta=q.T-q.t;q.m.poe(q.a,k,Math.min(1,q.t*8),e);q.g.position.set(q.a.x,.3+8.5*(1-k*k),q.a.z);q.g.rotation.set(k*5,q.gira,k*3);if(falta<.34&&!q.piscou){q.piscou=true;som.sino([1976],.04,.25)}
   if(falta<=0){q.on=false;q.g.visible=false;q.m.o.visible=false;const c=V(q.a.x,.3,q.a.z);fx.disco('estrela',{pos:c.clone().setY(.6),raio:1.5,dur:.26,chao:false,cor:RAPIDO});fx.disco('onda',{pos:c.clone().setY(.05),raio:1.7,dur:.4,cor:COR});fx.fumaca(c,7,2.6,'#8a5a3a',.5);this.estilhaca(c,12,C('#ff8a2a'),.4);fx.treme(j.calmo?0:.2);som.bate(1.1);if(julga(q.a,this.ela,p.x,p.z)=='acertou')this.fere(ATAQUES.chuva.dano,c)}}
  const noAr=j.motor.nome=='pular'&&j.motor.t>.24&&j.motor.t<.98;for(const q of this.aneis){if(!q.on)continue;const r0=q.a.r;q.a.r+=e*VELANEL;const l=Math.hypot(p.x-q.a.x,p.z-q.a.z);q.m.poe(q.a,1,clamp((FIMANEL-q.a.r)/1.5),e);if((q.td=(q.td||0)-e)<0){q.td=.05;const a=Math.random()*6.283;fx.fumaca(V(q.a.x+Math.sin(a)*q.a.r,0,q.a.z+Math.cos(a)*q.a.r),2,.6,'#b0707c',.35)}
   if(!q.pegou&&l>r0-.25&&l<q.a.r+.2){if(this.ela.livre>0||noAr){if(!noAr)this.ela.salva();if(l<q.a.r-.1)q.pegou=true}else{q.pegou=true;this.fere(ATAQUES.onda.dano,V(q.a.x,0,q.a.z))}}if(q.a.r>=FIMANEL){q.on=false;q.m.o.visible=false}}}
 pega(){const p=this.j.h.raiz.position;if(julga(this.area,this.ela,p.x,p.z)=='acertou')this.fere(this.at.dano,this.j.boneco.g.position)}
 // ela leva o golpe, vindo de um ponto
 fere(dano,de){if(this.fim)return;const j=this.j,p=j.h.raiz.position,fx=j.fx,G=this.ela.guarda;if(G==2){this.ela.livre=.5;j.aoDano?.(p.clone().setY(1.5),0,false,false,2);som.sino([1568,2093],.05,.5);return}
  if(G==3){if(j.naHora){muralha(fx,j.h,1,de);this.aparei(de);return}if(this.ela.cansa(clamp(dano*this.cfg.dano/9000,.15,.7))){this.quebra(de);return}}
  const n=this.ela.fere(dano*this.cfg.dano*(.94+Math.random()*.12)),d=p.clone().sub(de).setY(0),q=p.clone().setY(1.1);if(d.lengthSq()<.01)d.set(-Math.sin(j.h.raiz.rotation.y),0,-Math.cos(j.h.raiz.rotation.y));d.normalize();if(G==3&&!this.ela.caiu){this.ela.livre=.3;j.vida=this.ela.frac;fx.para=.05;fx.treme(j.calmo?0:.28);this.vem.addScaledVector(d,2.4);muralha(fx,j.h,0,de);this.carrega('dor');j.aoDano?.(q.setY(1.5),n,false,false,3);return}if(G==1&&!this.ela.caiu){this.ela.livre=.5;j.vida=this.ela.frac;fx.para=.06;fx.treme(j.calmo?0:.3);fx.disco('estrela',{pos:q,raio:.9,dur:.22,chao:false,cor:COR});som.bate(.9);som.tom('triangle',620,410,.2,.1);j.aoDano?.(q.setY(1.5),n,false,false,1);return}this.ela.livre=.95;j.fila=0;j.pend=0;j.vida=this.ela.frac;fx.para=.13;fx.treme(j.calmo?0:.7);this.chuta({f:-200,d:-12,r:(Math.random()<.5?1:-1)*1.7});this.vem.addScaledVector(d,6.5);fx.disco('clarao',{pos:q,raio:1.1,dur:.2,chao:false,cor:COR});fx.disco('estrela',{pos:q,raio:1.5,dur:.3,chao:false,cor:COR});fx.disco('anel',{pos:q,raio:.95,dur:.28,chao:false,cor:COR});this.estilhaca(p,8,COR,.4);som.bate(1.8);som.varre(1800,200,.2,.3,{q:.7,sobe:.005,solta:.1});j.h.raiz.rotation.y=Math.atan2(-d.x,-d.z);j.yawAlvo=null;
  this.ao?.('dor',n);if(this.ela.caiu)this.perdeu();else{this.carrega('dor');j.comeca('dano')}}
 // guarda em cima da hora: quem bateu de perto fica tonto
 aparei(de){const j=this.j,b=j.boneco.g.position;this.ela.livre=.45;this.perfeitas++;this.carrega('perfeita');this.chuta({f:-160,d:-8});this.ao?.('parry');if(/furia|ultra/.test(this.fase)||Math.hypot(de.x-b.x,de.z-b.z)>1)return;this.larga();this.fase='tonto';this.t=0;this.zonzo=1.7;this.apanha=0}
 // o fôlego acabou com a guarda levantada: ela abre e ele fica tonto um instante
 quebra(de){const j=this.j,p=j.h.raiz.position,fx=j.fx,q=p.clone().setY(1.2);this.ela.livre=1;j.fila=j.pend=0;fx.para=.12;fx.treme(j.calmo?0:.6);this.vem.addScaledVector(p.clone().sub(de).setY(0).normalize(),5);fx.disco('estrela',{pos:q,raio:2.2,dur:.35,chao:false,cor:C('#e8eeff')});fx.disco('anel',{pos:q,raio:1.6,dur:.35,chao:false,cor:C('#e8eeff')});this.estilhaca(p,18,C('#aab4cf'),.5);som.bate(2);som.varre(5200,300,.4,.3,{q:1.2,sobe:.004,solta:.25});this.chuta({f:-220,d:-12,r:1.6});j.comeca('dano');this.ao?.('quebrou')}
 ganhou(){if(this.fim)return;const j=this.j,b=j.boneco,g=b.g.position;this.larga();this.limpa();this.flash=.07;j.fx.para=.16;this.fim='vitoria';this.contra=this.lento=0;this.ko=1.1;j.fx.alvoNoite=0;j.fx.linhas=1.1;b.salta(6.4);b.vang=6.283*1.6;b.olhos(false);som.bate(2.2);som.estoura();this.chuta({f:300,d:20,r:1.4});j.fx.depois(1.05,()=>{if(this.fim!='vitoria')return;const q=g.clone().setY(.9);j.fx.fumaca(q,18,3.6,'#cdb4dc',.7);j.fx.penas(q,26,4);j.fx.faiscas(q,30,8);j.usaBoneco(false);som.sino([523,784,1047,1568],.07,2.2)});this.ao?.('vida');this.ao?.('fim','vitoria')}
 perdeu(){const j=this.j;this.larga();this.limpa();this.flash=.05;this.fim='derrota';this.contra=this.lento=0;this.ko=.9;j.preso=true;j.fx.alvoNoite=.6;j.comeca('caida');{const q=j.boneco.g.position.clone().sub(j.h.raiz.position).setY(0);j.boneco.v.addScaledVector(q.normalize(),9)}som.sino([392,330,262],.08,2.4);this.ao?.('fim','derrota')}
 // enquadramento do fim: ela de três quartos, com ele para o lado de fora
 final(){const j=this.j,p=j.h.raiz.position,g=j.boneco.g.position,ganhou=this.fim=='vitoria',a=ganhou?j.h.raiz.rotation.y+.38:Math.atan2(g.x-p.x,g.z-p.z)-1.05,o=j.ori.y;if(ganhou&&j.livre())j.comeca('vitrine');j.oriA={y:o+Math.atan2(Math.sin(a-o),Math.cos(a-o)),x:ganhou?.05:.16,d:ganhou?4.6:4.9}}
 get cena(){return this.ult9.cena}
 // direção em que a câmera deve se acomodar, se a pessoa não estiver mexendo nela
 camera(dtR){if(!this.on||this.parada||this.fim=='derrota')return null;this.mexe+=dtR;const p=this.j.h.raiz.position,g=this.j.boneco.g.position,d=g.clone().sub(p);d.y=0;const l=d.length();if(l<.01||!this.j.boneco.g.visible)return null;d.divideScalar(l);return{d,l,yaw:Math.atan2(-d.x,-d.z)+.92,solta:this.mexe>1.1,longe:this.fase=='ultra'?3.4:0,sobe:this.fase=='ultra'?1.15:0}}
}
