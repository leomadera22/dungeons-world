import{V,clamp}from'./base.js';
import{Lutador,PESO,CARGA,ESTOURO,DEFESA,RECARGA,PASSA,PRESO,FOLEGO,ROMPE,aindaBate}from'./luta.js';
import{HEROIS}from'./dados.js';import{Sangria,SANGRIA}from'./sangria.js';
import{DANO,PELE,SANGUE,RITMO,ARENA,MAXIMO}from'./amigo.js';
/* Um bot que joga com um personagem de verdade no 1x1. Para o Versus ele é uma rede como as outras: responde onde está, que
   movimento faz e quanta vida tem. Por dentro ele vê o que a pessoa vê (distância e o golpe que está saindo), demora para
   reagir como gente e usa os mesmos ataques, com as mesmas áreas, recargas e danos. */
export const MENTES={
 normal:{nome:'Normal',desc:'Erra bastante e dá tempo de respirar',defende:.3,perfeito:.03,foge:.05,folga:[.7,1.5],emenda:.62,ousa:.45,reage:.16,dano:.8},
 dificil:{nome:'Difícil',desc:'Defende bem e quase não para',defende:.5,perfeito:.08,foge:.1,folga:[.3,.85],emenda:.82,ousa:.7,reage:.1,dano:1},
 insano:{nome:'Insano',desc:'Lê os seus golpes e pune cada erro',defende:.72,perfeito:.17,foge:.17,folga:[.05,.35],emenda:.95,ousa:.92,reage:.05,dano:1.15}};
const R=Math.random,entre=(a,b)=>a+R()*(b-a),sorte=p=>R()<p,dif=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const j0=r=>r.vs.j.motor.nome!='tonto';
export class Robo{
 constructor(){this.bot=true;this.morta=false;this.L=new Lutador(1);this.sg=new Sangria;this.s=1e6;this.vem=V();this.d={r:[]};this.depois=[]}
 prepara(h,nivel){this.h=h;this.nivel=MENTES[nivel]?nivel:'normal';this.c=MENTES[this.nivel]}
 get nome(){return HEROIS[this.h].nome}
 /* ---------- o que uma rede responde ---------- */
 async liga(){this.m=1;this.p=0;this.b=0;this.x=-3.4;this.z=0;this.a=0;this.n='guarda';this.zera();return true}
 get eu(){return'eu'}
 get ligada(){return true}
 poe(){}
 sai(){this.depois.length=0}
 outros(){const vs=this.vs,L=this.L;if(vs.m>this.m){this.m=vs.m;this.p=0}return[{id:'bot',d:Object.assign(this.d,{h:this.h,sg:this.sg.n,q:'eu',m:this.m,k:vs.pronto??-1,p:this.p,vi:L.frac,en:L.energia,n:this.n,s:this.s,t:0,al:this.al??7,x:this.x,z:this.z,a:this.a,vx:0,vz:0,w:this.h=='morgana'?3:0,b:++this.b})}]}
 zera(){this.stun=0;this.combo=false;this.fuga=null;this.rec={golpeperto:2,golpelonge:1};this.espera=entre(.2,.7);this.visto=0;this.susto=null;this.segura=0;this.seguidos=this.soma=0;this.pegou=false;this.lua=null;this.jaLua=false;this.t0=0;this.vem.set(0,0,0);this.lado=sorte(.5)?1:-1;this.depois.length=0}
 // começo de rodada: canto dele, vida cheia
 rodada(){const vs=this.vs,l=vs.lado,en=vs.rodada?this.L.energia:0;this.L.max=HEROIS[this.h].vida;this.L.renova();this.L.energia=en;this.sg.zera();this.zera();this.x=-l*3.4;this.z=0;this.a=l*Math.PI/2;this.toca('guarda')}
 /* ---------- corpo ---------- */
 toca(n,al=7){this.n=n;this.s++;this.al=al;Object.assign(this.d,{n,s:this.s,al})}
 get motor(){return this.vs.A.h.motor}
 // a cópia só troca de movimento no quadro seguinte; até lá o golpe novo ainda está no zero
 get t(){return this.vs.A.seq==this.s?this.motor.t:0}
 get mov(){return this.motor.movs[this.n]}
 get presa(){return this.stun>0||this.combo}
 prendeu(t,combo=false){this.stun=Math.max(this.stun,t);this.combo=combo;this.susto=null}
 livre(){if(this.presa)return false;const m=this.mov;return m.laco||this.t>(m.liga??m.dur*.72)}
 get guarda(){return this.vs.A.seq==this.s?this.vs.A.s.guardaDela:0}
 andou(d){const s=Math.sin(this.a),c=Math.cos(this.a);this.x+=d.x*c+d.z*s;this.z+=d.z*c-d.x*s}
 vira(alvo,w,dt){this.a+=dif(alvo,this.a)*(1-Math.exp(-dt*w))}
 passo(dt){const vs=this.vs,j=vs.j,L=this.L,e=j.h.raiz.position;for(const f of this.depois.splice(0))f();
  this.x+=this.vem.x*dt;this.z+=this.vem.z*dt;this.vem.multiplyScalar(Math.exp(-dt*6.5));
  const dx=e.x-this.x,dz=e.z-this.z,l=Math.hypot(dx,dz)||.01,yaw=Math.atan2(dx,dz),m=this.mov,t=this.t;
  if(l<.85&&this.n!='esquiva'&&!m.passa){const k=(.85-l)*.3/l;this.x-=dx*k;this.z-=dz*k}
  {const q=Math.hypot(this.x,this.z);if(q>ARENA){this.x*=ARENA/q;this.z*=ARENA/q}}
  Object.assign(this.d,{x:this.x,z:this.z,a:this.a});
  if(!m.laco&&t>=m.dur-.02)this.toca(this.n=='caida'?'ajoelha':this.n=='montar'?'disparada':'guarda');
  if(!vs.viva){if(!L.caiu&&m.laco&&this.n!='guarda'&&!/ajoelha/.test(this.n))this.toca('guarda');return}
  L.guarda=this.guarda;L.passo(dt);if(L.ganha(CARGA.segundo*RITMO*dt))this.espera=Math.min(this.espera,.3);for(const n in this.rec)this.rec[n]=Math.max(0,this.rec[n]-dt);
  if(j.motor.nome!='poder')this.sangra(dt);if(L.caiu)return;
  // apanhando: não faz nada além de, às vezes, gastar uma esquiva para sair do combo
  if(this.stun>0)this.stun-=dt;if(this.combo&&(!aindaBate(j.motor,j.h.combos)||l>5.5))this.combo=false;if(/^golpe/.test(this.n))L.livre=0;
  if(this.presa){if(this.n=='dano'&&this.t>.36)this.motor.t=.36;if(this.fuga!=null&&this.n!='tonto'&&(this.fuga-=dt)<=0){this.fuga=null;this.esquiva(yaw+Math.PI+(sorte(.5)?1:-1)*entre(.2,1.3))}return}
  this.fuga=null;if(this.n=='tonto'){this.toca('guarda');return}
  this.olha(dt,l);if(this.susto&&(this.susto-=dt)<=0){this.susto=null;if(this.escapa(yaw,l))return}
  if(this.n=='defesa'){this.vira(yaw,9,dt);this.naDefesa(dt,l,yaw);return}
  // a Tomoe atravessa o alvo na ultimate: mira nele até o arranque
  if(this.n=='poder'&&m.passa&&t<3)this.vira(yaw,14,dt);
  // golpe saindo: gruda no alvo igual ao da pessoa, e emenda o próximo na mesma janela
  if(/^golpe/.test(this.n)){const g=m.golpe??m.evs.findLast(q=>q[1]=='corte')?.[0]??.4;if(t<g*.7)this.vira(yaw,m.passa?46:12,dt);if(j.motor.nome=='esquiva')this.parou=this.largou=true;if(!m.fica&&!this.largou&&t>.05&&t<g&&l>1.55&&l<4.5&&Math.abs(dif(yaw,this.a))<1.2){const k=(l-1.55)/l*(1-Math.exp(-dt*13));this.x+=dx*k;this.z+=dz*k}
   const C=this.vs.A.h.combos;for(const k in C){const i=C[k].indexOf(this.n);if(i<0||t<m.liga)continue;if(i<C[k].length-1&&!this.parou){if(l<4.4&&sorte(this.c.emenda+(this.pegou?.15:-.12))){this.golpe(C[k][i+1],l,yaw);return}this.parou=true}}
   if(this.livre()&&this.espera<=0)this.espera=entre(...this.c.folga);if(!this.livre())return}
  if(this.n=='esquiva'){if(t>.3&&l<5.5&&!this.ja&&(this.ja=true)&&sorte(this.c.ousa*.75))this.golpe(this.vs.A.h.combos.dash[0],l,yaw);if(!this.livre())return}
  if(this.n=='pular'){this.vira(yaw,12,dt);if(t>.3&&t<.8&&l<4)this.golpe('golpear1',l,yaw);else if(!this.livre())return;else this.toca('guarda');return}
  if(!this.livre())return;
  // a pessoa está na cena da ultimate: ele só espera a hora de escapar
  if(j.motor.nome=='poder'){if(this.n!='guarda')this.toca('guarda');this.vira(yaw,8,dt);return}
  /* deixou a pessoa tonta: é agora */if(j.motor.nome=='tonto')this.espera=0;
  this.espera-=dt;if(this.espera>0){this.respira(dt,l,yaw);return}
  this.decide(dt,l,yaw)}
 golpe(n,l,yaw){const m=this.motor.movs[n];this.pegou=this.parou=this.largou=false;if(m.passa)this.a=yaw;this.toca(n,n=='golpelonge'?clamp(l+.1,3,10):n=='golpeperto'?clamp(l+.1,3,9):m.passa?(l<7?clamp(l+1.7,2.4,8.5):3.6):7)}
 // entre um ataque e outro: rodeia, recua ou, se for o Kael, espera atrás da espada
 respira(dt,l,yaw){if(l<4&&this.n!='defesa'&&this.L.folego>.6&&sorte(dt*.4)){this.defende(entre(.5,1.1));return}
  if(sorte(dt*.5))this.lado*=-1;const q=l<2.6?yaw+Math.PI-this.lado*.9:l>5?yaw+this.lado*.5:yaw+this.lado*1.45;if(this.n!='correr'&&this.n!='andar'){this.toca(l<3.4?'correr':'andar')}this.vira(q,8,dt)}
 decide(dt,l,yaw){const r=R(),c=this.c,D=this.rec,K=this.vs.A.h.combos;
  if(this.L.pronta&&l<8.5&&sorte(dt*4)){this.L.gasta();this.a=yaw;this.toca('poder');this.espera=.4;return}
  if(l<({kael:2.5,ronin:2.4}[this.h]??2.7)){this.a=yaw;/* a pessoa está atrás da guarda: levanta a dele um instante e quebra a dela */if(j0(this)&&this.vs.j.motor.nome=='defesa'&&sorte(c.defende)){this.defende(.05);return}if(!D.golpeperto&&r<.3){D.golpeperto=RECARGA.golpeperto*1.3;this.golpe('golpeperto',l,yaw)}else if(r<.45){this.toca('pular')}else if(r<.51&&j0(this))this.defende(entre(.25,.6));else this.golpe(K.chao[0],l,yaw);this.espera=0;return}
  if(this.pensa==null||(this.pensa-=dt)<=0){this.pensa=entre(.35,.8);
   if(l>4&&l<11&&!D.golpelonge&&r<.45){D.golpelonge=RECARGA.golpelonge*1.35;this.a=yaw;this.golpe('golpelonge',l,yaw);return}
   if(l<6.5&&!D.golpeperto&&r<.25){D.golpeperto=RECARGA.golpeperto*1.3;this.a=yaw;this.golpe('golpeperto',l,yaw);return}
   if(l<6&&r>.85&&this.L.esq>1){this.esquiva(yaw);this.ja=false;return}
   if(l>7.5&&r>.55&&this.n!='disparada'){this.a=yaw;this.toca('montar');return}this.desvio=entre(-.5,.5)}
  if(this.n=='disparada'){this.vira(yaw,10,dt);if(l<3.6)this.golpe('golpe5',l,yaw);return}
  if(this.n=='montar')return;if(this.n!='correr')this.toca('correr');this.vira(yaw+(l>4?this.desvio||0:0),11,dt)}
 /* ---------- reação ---------- */
 // vê o golpe vindo uma vez por golpe e decide, com atraso de gente, se faz alguma coisa
 olha(dt,l){const vs=this.vs,M=vs.j.motor,n=M.nome;if(n=='poder'){this.olhaLua(M,dt);return}this.lua=null;this.jaLua=false;if(!/^golpe/.test(n)||this.visto==vs.seq)return;const ev=M.m.evs.find(q=>q[0]>M.t&&/^(corte|impacto|travessa|sulco|lanca)$/.test(q[1])&&!q[2].mudo);if(!ev)return;const lg=n=='golpelonge',al=lg?11:(ev[2].area?.alc??2.6)+(M.m.passa?(M.alcance??3.6)*.7:1);if(l>al)return;const falta=(ev[0]-M.t)/(M.vel||1)+(lg?l/22:0);if(falta>.5)return;this.visto=vs.seq;
  if(!sorte(this.c.defende*(this.n=='dano'?.6:1)))return;this.mirou=sorte(this.c.perfeito*2);const cedo=this.mirou?.12:.3;this.susto=Math.max(.001,this.c.reage*R(),falta-cedo)}
 // a ultimate da pessoa: a marca anda com ele, trava meio segundo antes e cai ali
 olhaLua(M,dt){const h=this.hora??={};const H=h[this.vs.j.h.id]??=(M.m.evs.find(q=>q[1]=='eclipse')?.[0]??4.8)+ESTOURO,falta=H-M.t;if(falta>DANO.trava||!this.lua&&falta>0)this.lua={x:this.x,z:this.z};if(!this.jaLua&&falta<.3&&falta>0){this.jaLua=true;if(sorte(.12+this.c.defende*.65))this.susto=.001}}
 // a lâmina gigante ou a lua da pessoa acabou de cair
 minhaLua(){const a=this.lua;this.lua=null;if(!a||!this.vs.viva)return;if(Math.hypot(this.x-a.x,this.z-a.z)<DANO.raio+.1)this.leva(DANO.lua*(this.vs.j.h.id=='kael'?.9:1),true,3,3)}
 esquiva(yaw){if(!this.L.foge(this.presa))return false;this.stun=0;this.combo=false;this.seguidos=this.soma=0;this.vem.set(0,0,0);this.a=yaw;this.ja=true;this.toca('esquiva');return true}
 defende(dur,mirou){this.fresca=!!mirou&&this.vs.dur-(this.tDef??-9)>DEFESA.entre;this.segura=dur;this.toca('defesa')}
 escapa(yaw,l){const m=this.mov,t=this.t;if(this.n=='dano'?t<.24:!m.laco&&!this.livre()&&(this.guarda||t<.12||/pular|poder|caida|golpear/.test(this.n))||this.presa)return false;
  // o ataque de perto e a ultimate quebram a guarda: desses ele foge, se ainda tiver esquiva. O resto ele segura
  const q=this.vs.j.motor.nome,rompe=ROMPE.has(q)||q=='poder';if(this.L.esq&&!this.mirou&&(rompe||this.L.folego<.3||sorte(.2))){const s=sorte(.5)?1:-1;this.esquiva(sorte(.3)&&q!='poder'?yaw:yaw+Math.PI+s*entre(.3,1.4));this.ja=sorte(.5);return true}
  if(this.n!='defesa'){this.a=yaw;this.defende(entre(.45,1),this.mirou)}return true}
 // atrás da espada: solta quando a pessoa para de bater, e devolve com o golpe que quebra a guarda
 naDefesa(dt,l,yaw){this.tDef=this.vs.dur;this.segura-=dt;if(/^golpe/.test(this.vs.j.motor.nome)&&l<4&&this.L.folego>.3)this.segura=Math.max(this.segura,.12);if(this.segura>0||this.t<DEFESA.minimo)return;if(l<3.2&&sorte(this.c.ousa))this.golpe('golpeguarda',l,yaw);else this.toca('guarda')}
 /* ---------- o que ele leva ---------- */
 conta(n,c,u){this.depois.push(()=>this.vs.on&&this.vs.contou([0,n,c,u?1:0]))}
 // golpe da pessoa que encostou nele: mesmas contas de quem joga do outro lado
 bateram(ultimo,f){const j=this.vs.j,n=j.motor.nome;this.leva(DANO.corte*PELE[j.h.id]*f*(PESO[n]||1)*(ultimo?DANO.fim:1),ultimo||n=='golpeperto'&&f>1.3,f,ultimo?2:1)}
 leva(dano,forte,f,fer){const vs=this.vs,j=vs.j,L=this.L,e=j.h.raiz.position,rompe=ROMPE.has(j.motor.nome);if(!vs.viva||L.caiu)return;const d=V(this.x-e.x,0,this.z-e.z).normalize();
  if(L.livre>0){L.salva();if(this.n=='esquiva'&&vs.dur-(this.tDis??-9)>.6){this.tDis=vs.dur;this.conta(0,3)}j.marcado=false;return}
  let G=this.guarda;if(G==3&&Math.abs(dif(Math.atan2(-d.x,-d.z),this.a))>DEFESA.abre)G=0;L.guarda=G;if(G==2){this.conta(0,2);return}
  if(G==3){if(this.t<DEFESA.perfeita&&this.fresca&&fer!=3){L.livre=.45;this.conta(0,6,1);this.segura=this.espera=0;return}if(fer==3)dano*=DEFESA.suprema/PASSA[3];else if(L.cansa(rompe?9:dano/FOLEGO[j.h.id])){this.quebra(d);return}}
  const n=L.fere(dano*(.94+R()*.12));this.conta(n,G==3?7:G,forte);
  if(j.h.id=='kael'&&!L.caiu&&G!=3){const S=this.sg;if(fer==2&&S.cheia){S.zera();const h=L.fere(SANGUE.hemo*(.95+R()*.1));this.conta(h,5,true)}else S.abre(fer==3?SANGRIA.max:1)}
  if(L.caiu){this.cai(d);return}if(G==3){if(fer==3){L.cansa(9);this.quebra(d);return}L.livre=Math.max(L.livre,.06);this.vem.addScaledVector(d,forte?2.6:.8);return}
  L.ganha(CARGA.dor*.3*RITMO);if(vs.dur-(this.tHit??-9)>1.3)this.seguidos=this.soma=0;this.tHit=vs.dur;this.seguidos++;this.soma+=n;const longe=forte||this.seguidos>=16||this.soma>L.max*MAXIMO;this.vem.addScaledVector(d,longe?7.5:1.3);this.prendeu(longe?PRESO.forte:PRESO.min,!longe);if(longe){L.livre=1.15;this.seguidos=this.soma=0;this.fuga=null;this.espera=entre(.1,.5)}else if(this.fuga==null&&L.esq&&this.seguidos>1&&sorte(this.c.foge))this.fuga=entre(.06,.2);
  this.a=Math.atan2(-d.x,-d.z);if(this.n!='dano'||this.t>.1||longe)this.toca('dano')}
 quebra(d){this.conta(0,6,0);this.L.livre=.1;this.vem.addScaledVector(d,4);this.seguidos=this.soma=0;this.prendeu(PRESO.quebra);this.toca('dano')}
 sangra(dt){const k=this.sg.passo(dt);if(!k||this.guarda==2)return;const L=this.L;L.guarda=0;const n=L.fere(SANGUE.gota*k*(.92+R()*.16));if(n)this.conta(n,4);if(L.caiu)this.cai(V())}
 cai(d){this.p++;this.vem.addScaledVector(d,8);this.toca('caida')}
 // a pessoa contou o que aconteceu com o golpe dele
 soube(n,c,u){if(!n&&c!=6)return;this.depois.push(()=>{const L=this.L;if(c==5)return;if(c==6){const e=this.vs.j.h.raiz.position;if(u&&this.n!='poder'&&Math.hypot(e.x-this.x,e.z-this.z)<4.6){this.prendeu(PRESO.tonto);this.seguidos=this.soma=0;this.toca('tonto')}else if(!u)this.espera=0;return}if(c==4)return;this.pegou=c<2;L.ganha((u?CARGA.fim:CARGA.golpe)*(c==7?.6:1)*RITMO)})}
}
