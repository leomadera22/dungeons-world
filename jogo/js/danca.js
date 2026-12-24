import * as T from 'three';
import{V,clamp,lerp,suave,VEL_ATAQUE,PESADO}from'./base.js';
/* Motor de movimento. Cada movimento é um conjunto de trilhas (mãos, pés, quadril, arma...) e cada trilha é uma curva
   contínua: nada para de se mexer porque chegou num quadro-chave. A troca entre movimentos guarda a velocidade do corpo
   (inercialização) e as mãos e os pés são resolvidos por último, então a pegada na arma e o pé no chão nunca escapam.
   Eixos: +x esquerda dela, +y cima, +z frente. Ângulos em graus, distâncias em metros; mãos em braços a partir do peito.
   y giro do corpo | h altura do quadril | hx balanço | q quadril | s coluna | c peito | n olhar (absoluto) | R L mãos
   d ponta da arma, f lado da lâmina | w rodopio | m mão esquerda presa (0..1), k a que distância | g quanto a arma escorrega para fora
   E D pés [x,y,z,giro,calcanhar] no chão do golpe | b pés giram junto com o corpo | p caminho [x,z] | a arma solta, ap onde | r rastro
   u mãos [direita, esquerda] agarradas na arma solta, uk em que ponto do cabo
   laco + passada: velocidade em m/s; anda(t, alvo): velocidade de um movimento que não fica preso ao chão; voa: sem pisadas */
const G=Math.PI/180;
export const CAMPOS={y:1,h:1,hx:1,q:3,s:3,c:3,n:3,R:3,L:3,m:1,k:1,g:1,E:5,D:5,b:1,p:2,w:1,a:1,ap:3,r:1,o:2,u:2,uk:2};
const INI={y:0,h:-.03,hx:0,q:[0,0,0],s:[0,0,0],c:[0,0,0],n:[0,0,0],R:[-.45,-.85,.15],L:[.45,-.85,.15],m:0,k:.4,g:0,E:[.1,0,.02,10,0],D:[-.1,0,-.02,-14,0],b:0,p:[0,0],w:0,a:0,ap:[0,0,0],r:0,o:[.35,.35],u:[0,0],uk:[-.45,.3]};
export const az=(a,e)=>[Math.sin(a*G)*Math.cos(e*G),Math.sin(e*G),Math.cos(a*G)*Math.cos(e*G)];
/* ---------- curvas ---------- */
const NOMES=Object.keys(CAMPOS);let TAM=0;const INICIO={};for(const c of NOMES){INICIO[c]=TAM;TAM+=CAMPOS[c]}
export const INDICE=INICIO;
// Hermite cúbica: sem ultrapassar os extremos (golpes) ou cíclica (passadas)
class Trilha{constructor(n,ts,vs,ciclo){this.n=n;this.t=ts;this.v=vs;this.ciclo=ciclo;const N=ts.length;this.d=vs.map(()=>new Array(n).fill(0));if(N>1)for(let i=0;i<N;i++){let a=i-1,b=i+1,ha,hb;if(ciclo){if(i==0||i==N-1){a=N-2;b=1;ha=ts[N-1]-ts[N-2];hb=ts[1]-ts[0]}}else if(i==0||i==N-1)continue;ha??=ts[i]-ts[a];hb??=ts[b]-ts[i];for(let j=0;j<n;j++){const x=(vs[i][j]-vs[a][j])/ha,y=(vs[b][j]-vs[i][j])/hb;this.d[i][j]=ciclo?(x*hb+y*ha)/(ha+hb):x*y<=0?0:3*(ha+hb)/((2*hb+ha)/x+(hb+2*ha)/y)}}}
 em(t,out,o){const{t:T_,v,d,n}=this,N=T_.length;if(N==1||t<=T_[0]){for(let j=0;j<n;j++)out[o+j]=v[0][j];return}if(t>=T_[N-1]){for(let j=0;j<n;j++)out[o+j]=v[N-1][j];return}let i=this.i|0;if(!(T_[i]<=t&&t<T_[i+1])){i=0;while(t>=T_[i+1])i++}this.i=i;const h=T_[i+1]-T_[i],u=(t-T_[i])/h,u2=u*u,u3=u2*u,a=2*u3-3*u2+1,b=u3-2*u2+u,c=3*u2-2*u3,e=u3-u2;for(let j=0;j<n;j++)out[o+j]=a*v[i][j]+b*h*d[i][j]+c*v[i+1][j]+e*h*d[i+1][j]}}
const logq=(q,o=V())=>{let{x,y,z,w}=q;if(w<0){x=-x;y=-y;z=-z;w=-w}const s=Math.hypot(x,y,z);if(s<1e-7)return o.set(x*2,y*2,z*2);const k=2*Math.atan2(s,w)/s;return o.set(x*k,y*k,z*k)};
const expq=(v,o=new T.Quaternion)=>{const a=v.length();if(a<1e-7)return o.set(v.x/2,v.y/2,v.z/2,1).normalize();const s=Math.sin(a/2)/a;return o.set(v.x*s,v.y*s,v.z*s,Math.cos(a/2))};
class TrilhaQ{constructor(ts,qs,ciclo){this.t=ts;this.q=qs;const N=ts.length;for(let i=1;i<N;i++)if(qs[i].dot(qs[i-1])<0)qs[i].set(-qs[i].x,-qs[i].y,-qs[i].z,-qs[i].w);const D=(a,b,h)=>logq(a.clone().invert().multiply(b)).divideScalar(h);this.w=qs.map((q,i)=>{if(N<2)return V();let x,y,ha,hb;if(i==0||i==N-1){if(!ciclo)return V();ha=ts[N-1]-ts[N-2];hb=ts[1]-ts[0];x=D(qs[N-2],qs[N-1],ha);y=D(qs[0],qs[1],hb)}else{ha=ts[i]-ts[i-1];hb=ts[i+1]-ts[i];x=D(qs[i-1],q,ha);y=D(q,qs[i+1],hb)}const lx=x.length(),ly=y.length(),c=lx&&ly?x.dot(y)/(lx*ly):0,r=x.multiplyScalar(hb/(ha+hb)).addScaledVector(y,ha/(ha+hb));if(ciclo)return r;if(c<=0)return V();const mx=2.6*Math.min(lx,ly);if(r.length()>mx)r.setLength(mx);return r.multiplyScalar(Math.min(1,c*1.6))})}
 em(t,o){const{t:T_,q,w}=this,N=T_.length;if(N==1||t<=T_[0])return o.copy(q[0]);if(t>=T_[N-1])return o.copy(q[N-1]);let i=0;while(t>=T_[i+1])i++;const h=T_[i+1]-T_[i],u=(t-T_[i])/h,a=q[i],e=q[i+1],b=a.clone().multiply(expq(w[i].clone().multiplyScalar(h/3))),c=e.clone().multiply(expq(w[i+1].clone().multiplyScalar(-h/3)));const ab=a.clone().slerp(b,u),bc=b.slerp(c,u),cd=c.slerp(e,u);ab.slerp(bc,u);bc.slerp(cd,u);return o.copy(ab.slerp(bc,u))}}
/* ---------- movimento ---------- */
const v1=V(),v2=V(),v3=V(),mat=new T.Matrix4,arr=x=>Array.isArray(x)?x:[x];
const transporta=(x,a,b)=>x.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(a,b));
export class Movimento{constructor(def){Object.assign(this,def);const K=def.k,ciclo=!!def.laco;this.dur=def.dur??K[K.length-1].t;
  // pés espelhados: o pé direito repete o esquerdo meio ciclo depois
  this.tr={};for(const c of NOMES){const ks=K.filter(k=>c in k);let ts=ks.map(k=>k.t),vs=ks.map(k=>arr(k[c]).slice());if(!ks.length){ts=[0];vs=[arr(INI[c]).slice()]}if(c=='E'||c=='D')for(const v of vs){while(v.length<5)v.push(v.length==3?(c=='E'?12:-16):0);if(def.larga)v[0]*=v[1]<.09?def.larga:1.2}if(c=='h'&&def.baixa&&ks.length)for(const v of vs)if(v[0]<-.06)v[0]-=def.baixa;if(ciclo&&ts.length>1&&ts[ts.length-1]<this.dur){ts.push(this.dur);vs.push(vs[0])}this.tr[c]=new Trilha(CAMPOS[c],ts,vs,ciclo)}
  // arma: ponta dada pelos quadros, fio da lâmina vira sozinho para onde ela está indo
  let ks=K.filter(k=>k.d);if(!ks.length)ks=[{t:0,d:[0,1,0],f:[1,0,0]}];if(ciclo&&ks.length>1&&ks[ks.length-1].t<this.dur)ks=[...ks,{...ks[0],t:this.dur}];const ts=ks.map(k=>k.t),ds=ks.map(k=>V(...k.d).normalize()),td=new Trilha(3,ts,ds.map(d=>d.toArray()),ciclo),b=[],r=[];
  const vel=t=>{const e=.012,P=(t,o)=>{td.em(t,b,0);o.fromArray(b,0).normalize().multiplyScalar(1.6);this.tr.R.em(t,r,0);o.x+=r[0];o.y+=r[1];o.z+=r[2];this.tr.y.em(t,r,0);return o.applyAxisAngle(V(0,1,0),r[0]*G)};const v=P(t+e,v1).sub(P(t-e,v2)).divideScalar(2*e).clone();this.tr.y.em(t,r,0);return v.applyAxisAngle(V(0,1,0),-r[0]*G)};
  const xs=ks.map((k,i)=>{if(Array.isArray(k.f))return V(...k.f);if(k.f=='=')return'=';const v=vel(k.t);v.addScaledVector(ds[i],-v.dot(ds[i]));return v.length()>2.2?v.normalize():null});
  for(let i=0;i<xs.length;i++)if(xs[i]=='='&&i)xs[i]=transporta(xs[i-1]?.isVector3?xs[i-1]:V(1,0,0),ds[i-1],ds[i]);
  for(let i=xs.length-2;i>=0;i--)if(!xs[i]&&xs[i+1])xs[i]=transporta(xs[i+1],ds[i+1],ds[i]);for(let i=0;i<xs.length;i++)if(!xs[i])xs[i]=i&&xs[i-1]?transporta(xs[i-1],ds[i-1],ds[i]):V(1,0,0);
  this.arma=new TrilhaQ(ts,ks.map((k,i)=>{const y=ds[i],x=xs[i].addScaledVector(y,-xs[i].dot(y)).normalize(),z=v3.crossVectors(x,y);return new T.Quaternion().setFromRotationMatrix(mat.makeBasis(x,y,z))}),ciclo);
  this.evs=[];for(const k of K)if(k.ev)for(let i=0;i<k.ev.length;i++)if(typeof k.ev[i]=='string')this.evs.push([k.t,k.ev[i],typeof k.ev[i+1]=='object'?k.ev[i+1]:{}]);{const c=this.evs.filter(e=>e[1]=='corte'&&!e[2].mudo);if(c.length==1&&!def.anda)this.golpe=(this.evs.find(e=>e[1]=='impacto')||c[0])[0]}}
 // valores no tempo t; quadril e coluna chegam um tiquinho antes do peito, o que puxa o golpe pelo corpo
 em(t,o){const T_=this.laco?x=>((x%this.dur)+this.dur)%this.dur:x=>x;for(const c of NOMES)this.tr[c].em(T_(c=='q'?t+.03:c=='s'?t+.015:this.laco?t:c=='n'?t+.05:c=='L'?t-.04:t),o,INICIO[c]);
  for(const s of this.saltos||[]){const u=(t-s[0])/(s[1]-s[0]);if(u>0&&u<1){const y=4*s[2]*u*(1-u)*(1-Math.exp(-u/.05))*(1-Math.exp(-(1-u)/.018));/* o impulso cresce, não aparece pronto */o[INICIO.h]+=y;o[INICIO.E+1]+=y;o[INICIO.D+1]+=y}}
  this.extra?.(t,o,INICIO);
  // pés do chão do golpe para o corpo
  const px=o[INICIO.p],pz=o[INICIO.p+1],B=o[INICIO.b],yy=o[INICIO.y];for(const c of['E','D']){const i=INICIO[c];let x=o[i]-(this.laco?0:px),z=o[i+2]-(this.laco?0:pz);if(B>0){const a=yy*G,cx=x*Math.cos(a)+z*Math.sin(a),cz=z*Math.cos(a)-x*Math.sin(a);x=lerp(x,cx,B);z=lerp(z,cz,B);o[i+3]+=volta(yy)*B}o[i]=x;o[i+2]=z}
  if(o.length!=TAM)o.length=TAM;return this.arma.em(T_(t),this.qa??=new T.Quaternion)}}
/* ---------- motor ---------- */
const VOLTA=.5;
const FORCA={y:11,h:11,hx:9,q:11,s:12,c:13,n:12,R:15,L:12,m:13,k:13,g:13,E:12,D:12,b:0,p:0,w:16,a:12,ap:12,r:0,o:10,u:13,uk:12};
const volta=a=>a-360*Math.round(a/360);
// mola crítica exata: anda até o alvo acelerando e freando, sem partir de uma vez e sem passar do ponto. o = [posição, velocidade]
export const mola=(o,alvo,w,dt)=>{const a=o[0]-alvo,b=o[1]+w*a,k=Math.exp(-w*dt);o[0]=alvo+(a+b*dt)*k;o[1]=(b-w*(a+b*dt))*k;return o[0]};
// estalo do golpe: a lâmina dispara na chegada e a pose segura um instante depois. Na média não muda a duração
const morro=x=>x>-1&&x<1?(1-x*x)**2:0,estalo=u=>1+.42*morro((u+.06)/.09)-.3*morro((u-.085)/.085);
export class Motor{constructor(h,movs){this.h=h;this.forma=h.forma;this.movs=movs;this.o=[];this.x=new Float64Array(TAM);this.xa=new Float64Array(TAM);this.off=new Float64Array(TAM);this.ve=new Float64Array(TAM);this.vv=new Float64Array(TAM);this.q=new T.Quaternion;this.qx=new T.Quaternion;this.qant=new T.Quaternion;this.oq=V();this.vq=V();this.wq=V();this.cab=[0,0];this.desloca=V();this.t=0;this.vel=1;this.xr=new Float64Array(TAM);this.vz=0;this.alvoV=0;this.resto=0;this.inc=0;this.vInc=0;this.mol=new Float64Array(6);this.vMol=new Float64Array(6);this.ar=[0,0];this.tr=0;this.folego=0;this.resp=0;this.vivo=0;this.guia=0;this.vira=0;this.mg=[0,0];this.ma=[0,0];this.mk=[0,0];this.mL=[0,0,0];this.vL=[0,0,0]}
 // passada do tamanho da velocidade real
 escala(m,o){if(m.laco&&m.passada&&!m.voa){const k=clamp(this.vz/m.passada,.4,1.45);o[INICIO.E+2]*=k;o[INICIO.D+2]*=k}}
 toca(nome,{vel=/^golpe/.test(nome)?VEL_ATAQUE*(PESADO[this.h.id]||1):1,fim,ini=0,forca=1}={}){const m=this.movs[nome];if(!m)throw Error('movimento '+nome);m.alcance=this.alcance;const novo=this.m;/* tirar ou pôr no ombro: a espada dá a volta por fora, não por dentro do peito */if(this.forma&&novo&&(!!novo.ombro!=!!m.ombro||novo.fincada&&!m.fincada)){this.volta=0;/* arrancar do chão: levanta e abre para a direita */this.arco=novo.fincada?[-.12,.2,.24,-.9]:[-.3,.02,.1,.75];this.dv&&(this.lado.length=0)}this.m=m;this.nome=nome;this.atq=/^golpe/.test(nome);this.t=ini;this.vel=vel;this.fim=fim;this.iEv=0;while(this.iEv<m.evs.length&&m.evs[this.iEv][0]<ini)this.iEv++;this.forca=forca;const o=this.o;let vo,wo;if(novo){// o novo movimento já começa com velocidade própria: a sobra leva só a diferença
   const e=1/240,o2=this.o2??=[],qb=m.em(ini+e,o2).clone(),qa=m.em(ini,o).clone();this.escala(m,o);this.escala(m,o2);vo=o2.map((v,i)=>(v-o[i])/e*vel);for(const i of[INICIO.y,INICIO.w,INICIO.E+3,INICIO.D+3])vo[i]=volta(o2[i]-o[i])/e*vel;wo=logq(qb.multiply(qa.invert()),V()).divideScalar(e).multiplyScalar(vel)}const q=m.em(ini,o);this.escala(m,o);this.pant=[o[INICIO.p],o[INICIO.p+1]];this.g0=volta(o[INICIO.y])*G*o[INICIO.b];
  this.resto=novo&&!m.laco&&!m.anda&&this.vz>1.5?this.vz*(m.leva??.5):0;if(novo){for(let i=0;i<TAM;i++){this.off[i]=this.x[i]-o[i];this.ve[i]=(this.vv[i]-vo[i])/vel}for(const c of['y','w'])this.off[INICIO[c]]=volta(this.off[INICIO[c]]);for(const c of['E','D']){const i=INICIO[c]+3;this.off[i]=volta(this.off[i])}for(let i=INICIO.p;i<INICIO.p+2;i++)this.off[i]=this.ve[i]=0;logq(this.qx.clone().multiply(q.clone().invert()),this.oq);this.vq.copy(this.wq).sub(wo).divideScalar(vel);if(this.vq.length()>30)this.vq.setLength(30);
   // giros longos do movimento anterior não vazam para o novo
   for(const c of['y','w'])this.ve[INICIO[c]]=clamp(this.ve[INICIO[c]],-420,420);this.d0=['E','D'].map(c=>Math.hypot(this.off[INICIO[c]],this.off[INICIO[c]+2]));this.c0=['R','L'].map(c=>Math.abs(this.off[INICIO[c]]))}else{this.d0=[0,0];this.c0=[0,0]}}
 passo(dt,out){const m=this.m;m.alcance=this.alcance;const d=dt*this.vel*(m.golpe!=null&&this.atq?estalo(this.t-m.golpe):1);this.t+=d;const o=this.o,q=m.em(this.t,o);const x=this.x;this.xa.set(x);this.qant.copy(this.qx);
  const vAnt=this.vz;
  if(m.laco||m.anda){const al=m.laco?m.passada||0:m.anda(this.t,this.alvoV);this.vz=m.laco?al+(this.vz-al)*Math.exp(-(al?7.5:11)*d):al;this.desloca.set(0,0,this.vz*d);this.escala(m,o)}
  else{this.desloca.set(o[INICIO.p]-this.pant[0],0,o[INICIO.p+1]-this.pant[1]);if(this.resto){this.desloca.z+=this.resto*dt;if(!(m.leva&&this.t<(m.solo??0)))this.resto*=Math.exp(-9*d)}if(d>1e-5)this.vz=clamp(this.desloca.z/dt,-2,12)}this.pant=[o[INICIO.p],o[INICIO.p+1]];
  // sobra do movimento anterior, amortecida como mola crítica
  for(const c of NOMES){const w=FORCA[c]*this.forca;for(let i=INICIO[c],e=i+CAMPOS[c];i<e;i++){if(!w){x[i]=o[i];continue}const a=this.off[i],b=this.ve[i]+w*a,k=Math.exp(-w*d);this.off[i]=(a+b*d)*k;this.ve[i]=(b-w*(a+b*d))*k;x[i]=o[i]+this.off[i]}}
  {const w=15*this.forca,k=Math.exp(-w*d),b=this.vq.clone().addScaledVector(this.oq,w);this.oq.addScaledVector(b,d).multiplyScalar(k);this.vq.copy(b.multiplyScalar(k)).addScaledVector(this.oq,-w);this.qx.copy(expq(this.oq)).multiply(q)}
  // no giro, a sobra da passada anterior acompanha o corpo em vez de ficar parada no mundo
  if(o[INICIO.b]>0||this.g0){const g=volta(o[INICIO.y])*G*o[INICIO.b]-this.g0,cg=Math.cos(g),sg=Math.sin(g);for(const c of['E','D']){const i=INICIO[c],a=this.off[i],b=this.off[i+2];x[i]=o[i]+a*cg+b*sg;x[i+2]=o[i+2]+b*cg-a*sg}}
  // mão que cruza o corpo contorna pela frente
  ['R','L'].forEach((c,i)=>{const D0=this.c0[i];if(D0>.75){const f=clamp(Math.abs(this.off[INICIO[c]])/D0);x[INICIO[c]+2]+=4*f*(1-f)*Math.min(.6,(D0-.75)*1.7)}});
  // pé que precisa mudar de lugar levanta para dar o passo
  ['E','D'].forEach((c,i)=>{const s=INICIO[c],D0=this.d0[i];if(D0>.05){const f=clamp(Math.hypot(this.off[s],this.off[s+2])/D0);x[s+1]+=4*f*(1-f)*Math.min(.11,D0*.35);if(f>.02)x[s+4]+=4*f*(1-f)*18}x[s+1]=Math.max(0,x[s+1])});
  if(d>1e-5){for(let i=0;i<TAM;i++)this.vv[i]=(x[i]-this.xa[i])/dt;for(const i of[INICIO.y,INICIO.w,INICIO.E+3,INICIO.D+3])this.vv[i]=volta(x[i]-this.xa[i])/dt;if(!this.rodou)this.vv.fill(0);this.rodou=1;logq(this.qx.clone().multiply(this.qant.clone().invert()),this.wq).divideScalar(dt);if(this.wq.length()>30)this.wq.setLength(30)}
  // camada final: passada do tamanho da velocidade, corpo que reage à aceleração e tronco que chega um pouco depois
  const r=this.xr;r.set(x);
  const mol=[INICIO.s,INICIO.c];if(d>1e-5){const ac=clamp((this.vz-vAnt)/d,-40,40)*(m.laco&&!m.voa?.34:.1);const w=30,N=Math.ceil(d*60),e=d/N;/* mola em passos curtos: não estoura quando o aparelho engasga */for(let k=0;k<N;k++){this.vInc+=((ac-this.inc)*130-this.vInc*17)*e;this.inc+=this.vInc*e}for(let j=0;j<6;j++){const al=x[mol[j/3|0]+j%3];for(let k=0;k<N;k++){this.vMol[j]+=((al-this.mol[j])*w*w-this.vMol[j]*2*.66*w)*e;this.mol[j]+=this.vMol[j]*e}r[mol[j/3|0]+j%3]=this.mol[j]}r[INICIO.q]+=clamp(this.inc,-11,11);
   // respiração: puxa o ar mais rápido do que solta, e fica mais forte depois do esforço
   const es=m.laco?(m.passada>8?.25:m.passada>3?.75:.0):.95;this.folego+=(es-this.folego)*(1-Math.exp(-d*(es>this.folego?.9:.28)));this.tr+=d*(.24+this.folego*.34);const u=this.tr%1,pu=u<.4?suave(u/.4):1-suave((u-.4)/.6);this.resp=(pu*2-1)*(1+this.folego*.9);this.vivo+=((m.laco&&!m.passada?1:.35)-this.vivo)*(1-Math.exp(-d*4))}
  else for(let j=0;j<6;j++){this.mol[j]=x[mol[j/3|0]+j%3];this.vMol[j]=0}
  // nas curvas o olhar vai primeiro, o peito acompanha e a foice fica um pouco para trás; a mão livre chega depois do braço
  if(d>1e-5){const g=mola(this.mg,this.guia,13,d);r[INICIO.n+1]+=g;r[INICIO.c+1]+=g*.24;r[INICIO.s+1]+=g*.14;mola(this.ma,m.laco?clamp(-this.vira*.085,-.5,.5):0,9,d);
   const w=30,N=Math.ceil(d*90),e=d/N,sl=1-clamp(Math.max(x[INICIO.m],x[INICIO.a]));for(let j=0;j<3;j++){const al=x[INICIO.L+j];if(!this.lOk){this.mL[j]=al;this.vL[j]=0}for(let k=0;k<N;k++){this.vL[j]+=((al-this.mL[j])*w*w-this.vL[j]*2*.6*w)*e;this.mL[j]+=this.vL[j]*e}r[INICIO.L+j]=lerp(al,this.mL[j],sl)}this.lOk=1}else this.lOk=0;
  {const b=this.resp*(.35+.65*this.vivo),t=this.tr;r[INICIO.c]-=1.9*b;r[INICIO.s]-=.5*b;r[INICIO.q]+=.35*b;r[INICIO.h]+=.0035*b;r[INICIO.R+1]+=.012*b;r[INICIO.L+1]+=.014*b;r[INICIO.n]+=.7*b;this.om=1.9*b;
   if(this.vivo>.4){const v=this.vivo;r[INICIO.n+1]+=v*(3.2*Math.sin(t*1.9)+2.2*Math.sin(t*4.3+1));r[INICIO.n+2]+=v*1.1*Math.sin(t*2.7+2);r[INICIO.hx]+=v*.006*Math.sin(t*2.2)}}
  if(!this.molOk){this.molOk=1;for(let j=0;j<6;j++)this.mol[j]=x[mol[j/3|0]+j%3]}
  this.resolve(r,out,dt);
  // cada pé que encosta no chão avisa
  if(d>1e-5&&!m.voa)for(const[i,c]of[[0,'E'],[1,'D']]){const k=INICIO[c],y=r[k+1];if(y>.03)this.ar[i]=1;else if(this.ar[i]&&y<.012){this.ar[i]=0;this.h.aoEvento?.('pisa',{x:r[k],z:r[k+2],g:r[k+3],v:this.vz},this.h);if(this.m!=m)return}}
  while(this.iEv<m.evs.length&&m.evs[this.iEv][0]<=this.t){const e=m.evs[this.iEv++];this.h.aoEvento?.(e[1],e[2],this.h);if(this.m!=m)return}
  if(!m.laco&&this.t>=m.dur&&this.fim){const f=this.fim;this.fim=null;f()}}
 // cotovelo: gira em volta do braço, com velocidade máxima, em vez de trocar de lado de uma vez
 gira(s,d,polo,g,dt,k){const M=this.pol??={},inv=g.clone().invert(),D=d.clone().applyQuaternion(inv),P=polo.clone().applyQuaternion(inv);P.addScaledVector(D,-P.dot(D)).normalize();const m=M[s];let vn=0;
  if(m&&dt>0){const a=m.p.applyQuaternion(new T.Quaternion().setFromUnitVectors(m.d,D));a.addScaledVector(D,-a.dot(D)).normalize();const an=Math.atan2(V().crossVectors(a,P).dot(D),a.dot(P)),mx=15*dt;let al;if(k<60){const o=[-an,m.v||0];mola(o,0,k*1.7,dt);al=clamp(o[0]+an,-mx*1.2,mx*1.2);vn=al/dt}else al=clamp(an*(1-Math.exp(-dt*k)),-mx,mx);P.copy(a.applyAxisAngle(D,al))}
  M[s]={d:D,p:P,v:vn};polo.copy(P).applyQuaternion(g)}
 /* a espada não atravessa o corpo: cada parte dele é uma cápsula, e onde a lâmina, a guarda ou o cabo entram, a espada sai pelo
    caminho mais curto, um pouco andando com a mão e um pouco virando. forma = pontos da arma, [largura, altura] */
 desvia(mao,arma,ombro,pos,g,tr,m,x,dt,Y){const L_=this.lado??=[],F=this.forma,E=this.dv??={d:V(),w:V()},caps=[],cap=(a,b,R,um=1,nm)=>caps.push({a,b,R,um,nm}),it=g[tr];
  const cab=V(0,.075,.012).applyQuaternion(g.head).add(pos.head);
  cap(cab,cab.clone().add(V(0,.05,0)),.125,1,'cabeca');cap(pos.hips,pos[tr].clone().add(V(0,.06,0).applyQuaternion(it)),.135,1,'tronco');
  for(const s of['left','right']){const p=pos[s+'Perna'],o=ombro[s];if(p){cap(p[0],p[1],.085,1,s+'coxa');cap(p[1],p[2],.06,1,s+'canela')}cap(o,pos[tr].clone().add(V(0,.1,0).applyQuaternion(it)),.08,1,s+'ombro')}
  const cd=this.cot?.right?.clone().applyQuaternion(it).add(ombro.right),ce=this.cot?.left?.clone().applyQuaternion(it).add(ombro.left);
  // as ombreiras acompanham metade do braço; a esquerda é a maior
  for(const[s,S,c,R]of[['left',1,ce,.118],['right',-1,cd,.082]]){const o=ombro[s],e=V(S,0,0).applyQuaternion(it);if(c)e.add(c.clone().sub(o).normalize()).normalize();cap(o,o.clone().addScaledVector(e,s=='left'?.08:.05),R,1,s+'pad')}
  const D=V(),A=V(),q=new T.Quaternion,h=V(),O=V(),z=V(),gr=(this.gripe??V()).clone().applyQuaternion(it),p=V(),k=V(),n=V(),r=V(),ax=V(),RO=.5;
  if(this.volta<1){this.volta=Math.min(1,this.volta+dt/VOLTA);const s=Math.sin(Math.PI*Math.pow(this.volta,.62));const c=this.arco;mao.add(V(c[0]*s,c[1]*s,c[2]*s).applyQuaternion(Y));arma.premultiply(expq(V(0,0,c[3]*s).applyQuaternion(Y)))}
  for(let i=0;i<10;i++){q.copy(expq(A)).multiply(arma);h.copy(mao).add(D);z.set(0,1,0).applyQuaternion(q);
   O.copy(h).add(gr);
   let pior=0;const vivas=caps.slice();if(cd){vivas.push({a:ombro.right,b:cd,R:.056,um:1},{a:cd,b:h,R:.047,um:.8})}if(ce){vivas.push({a:ombro.left,b:ce,R:.056,um:1});if(m<.5)vivas.push({a:ce,b:V(x[INICIO.L],x[INICIO.L+1],x[INICIO.L+2]).multiplyScalar(this.braco0).applyQuaternion(Y).add(this.peito0),R:.047,um:.9});else vivas.push({a:ce,b:h.clone().addScaledVector(z,-x[INICIO.k]),R:.047,um:.8})}
   for(let ic=0;ic<vivas.length;ic++){const c=vivas[ic];let dm=0,kn=null;const mem=L_[ic],mm=mem?mem.clone().applyQuaternion(it):null;for(let j=0;j<F.length;j++){p.set(F[j][0],F[j][1],0).applyQuaternion(q).add(O);ax.copy(c.b).sub(c.a);const u=Math.min(c.um,clamp(p.clone().sub(c.a).dot(ax)/Math.max(1e-6,ax.lengthSq())));k.copy(c.a).addScaledVector(ax,u);const l=p.distanceTo(k);if(l>c.R+.012)continue;n.copy(p).sub(k).divideScalar(l||1);/* do outro lado de onde vinha: atravessou, volta por onde entrou */const d=c.R+.012+(mm&&n.dot(mm)<-.1?l:-l);if(d>dm){dm=d;(kn??={p:V(),n:V()}).p.copy(p);kn.n.copy(n);if(mm&&n.dot(mm)<-.1)kn.n.negate()}}
    if(!kn)continue;pior=Math.max(pior,dm);n.copy(kn.n);r.copy(kn.p).sub(h);const t=V().crossVectors(r,n),la=dm*.75/(1+t.lengthSq()/(RO*RO));D.addScaledVector(n,la);A.addScaledVector(t,la/(RO*RO));O.addScaledVector(n,la)}
   if(pior<.004)break}
  if(D.length()>.2||A.length()>.75){/* não dá para contornar: aceita passar, e rápido */L_.length=0;D.clampLength(0,.2);A.clampLength(0,.75)}const f=dt>0&&this.dvOk?1-Math.exp(-dt*26):1;this.dvOk=1;E.d.lerp(D,f);E.w.lerp(A,f);mao.add(E.d);arma.premultiply(expq(E.w));q.copy(arma);O.copy(mao).add(gr);const inv=it.clone().invert();for(let ic=0;ic<caps.length;ic++){const c=caps[ic];let lm=9;for(let j=0;j<F.length;j++){p.set(F[j][0],F[j][1],0).applyQuaternion(q).add(O);ax.copy(c.b).sub(c.a);k.copy(c.a).addScaledVector(ax,clamp(p.clone().sub(c.a).dot(ax)/Math.max(1e-6,ax.lengthSq())));const l=p.distanceTo(k);if(l<lm){lm=l;n.copy(p).sub(k)}}if(lm>c.R*.6&&lm<.5)(L_[ic]??=V()).copy(n).normalize().applyQuaternion(inv);else if(lm>=.5)L_[ic]=null}}
 resolve(x,out,dt){const h=this.h,rp=h.rep,I=INICIO,off=(b,p)=>V().subVectors(rp[b],rp[p]),g={},pos={},eu=(i,k=1)=>new T.Quaternion().setFromEuler(e0.set(x[i]*G*k,x[i+1]*G*k,x[i+2]*G*k,'YXZ'));
  const Y=new T.Quaternion().setFromAxisAngle(V(0,1,0),x[I.y]*G),A=rp.leftUpperArm.distanceTo(rp.leftLowerArm)+rp.leftLowerArm.distanceTo(rp.leftHand),P=rp.hips.y,bom=(n,q)=>(out[n]??=new T.Quaternion).copy(q);
  out.y=x[I.h]/P;out.x=x[I.hx]*Math.cos(x[I.y]*G);out.z=-x[I.hx]*Math.sin(x[I.y]*G);
  g.hips=Y.clone().multiply(eu(I.q));bom('hips',g.hips);pos.hips=V(out.x,P+x[I.h],out.z+rp.hips.z);
  let pai='hips';const soma=(n,q)=>{bom(n,q);g[n]=g[pai].clone().multiply(q);pos[n]=off(n,pai).applyQuaternion(g[pai]).add(pos[pai]);pai=n};
  soma('spine',eu(I.s));if(rp.upperChest){soma('chest',eu(I.c,.5));soma('upperChest',eu(I.c,.5))}else soma('chest',eu(I.c));const tr=pai;
  // cabeça: mira um ponto; em giros ela segura o olhar e depois vira de uma vez
  const cy=x[I.y]+x[I.q+1]+x[I.s+1]+x[I.c+1],cx=x[I.q]+x[I.s]+x[I.c],ry=clamp(volta(x[I.n+1]-cy),-66,66),mc=this.mc??=[[0,0],[0,0]];if(!this.cabOk)mc[0]=[ry,0];this.cab[0]=mola(mc[0],ry,30/(1+Math.max(0,Math.abs(ry-mc[0][0])-25)/45),dt);const rx=clamp(x[I.n]-cx*.9,-38,32);if(!this.cabOk)mc[1]=[rx,0];this.cab[1]=mola(mc[1],rx,30,dt);this.cabOk=1;
  const Hq=new T.Quaternion().setFromEuler(e0.set((cx*.9+this.cab[1])*G,(cy+this.cab[0])*G,x[I.n+2]*G,'YXZ')),loc=g[tr].clone().invert().multiply(Hq);bom('neck',new T.Quaternion().slerp(loc,.42));bom('head',out.neck.clone().invert().multiply(loc));g.head=Hq;pos.head=off('head','neck').applyQuaternion(g[tr].clone().multiply(out.neck)).add(off('neck',tr).applyQuaternion(g[tr])).add(pos[tr]);
  // pernas
  for(const s of['left','right']){const S=s=='left'?1:-1,i=S>0?I.E:I.D,a=off(s+'UpperLeg','hips').applyQuaternion(g.hips).add(pos.hips),l1=rp[s+'UpperLeg'].distanceTo(rp[s+'LowerLeg']),l2=rp[s+'LowerLeg'].distanceTo(rp[s+'Foot']),tz=rp[s+'Toes']?off(s+'Toes',s+'Foot'):V(0,-.07,.1),py=new T.Quaternion().setFromAxisAngle(V(0,1,0),x[i+3]*G),mx=(l1+l2)*.985;
   const chao=V(x[i],x[i+1]+rp[s+'Foot'].y,x[i+2]),t=V(),qf=new T.Quaternion;
   // o pé nunca passa colado no quadril nem por cima dele: o joelho não teria para onde dobrar
   {const R=.34,hh=((chao.x-a.x)**2+(chao.z-a.z)**2)/(R*R),teto=a.y-R*(1-hh),e=(chao.y-teto)/.03;if(e>-6)chao.y-=.03*(e>30?e:Math.log1p(Math.exp(e)))}
   const dedo=tz.clone().applyQuaternion(py).add(chao);let pt=x[i+4];const pe=()=>{qf.copy(py).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),pt*G));t.copy(tz).negate().applyQuaternion(qf).add(dedo)};pe();
   // perna esticada demais: o calcanhar sobe o necessário, aos poucos
   {const ex=(t.distanceTo(a)-mx*.975)/(.8*tz.length()),k=(1-suave(clamp(x[i+1]/.18)))*clamp((70-pt)/50);const al=ex>0&&k>0?62*Math.tanh(ex*1.1)*k:0,C=this.calc??={};C[s]=C[s]!=null&&dt>0?lerp(C[s],al,1-Math.exp(-dt*28)):al;if(C[s]>.01){pt+=C[s];pe()}}
   const fr=V(0,0,1).applyQuaternion(py).multiplyScalar(.75).add(V(S*.12,0,.5).applyQuaternion(g.hips));fr.y+=.12;{const dp=t.clone().sub(a).normalize(),fo=dp.dot(fr)/fr.length();if(fo>.45)fr.y+=1.1*(fo-.45)/.55;this.gira(s+'Leg',dp,fr.addScaledVector(dp,-fr.dot(dp)).normalize(),g.hips,dt,60)}braco(a,t,l1,l2,fr,V(0,-1,0),V(1,0,0),g.hips,out,s+'UpperLeg',s+'LowerLeg',g);if(this.forma)pos[s+'Perna']=[a,V(0,-l1,0).applyQuaternion(g[s+'UpperLeg']).add(a),t.clone()];bom(s+'Foot',g[s+'LowerLeg'].clone().invert().multiply(qf));const ar=x[i+1]>.03?0:clamp(pt,0,65);bom(s+'Toes',new T.Quaternion().setFromAxisAngle(V(1,0,0),-ar*G*.9))}
  // mãos e arma
  const peito=off('leftUpperArm',tr).add(off('rightUpperArm',tr)).multiplyScalar(.5).applyQuaternion(g[tr]).add(pos[tr]),mao=i=>V(x[i],x[i+1],x[i+2]).multiplyScalar(A).applyQuaternion(Y).add(peito);
  const pega=new T.Quaternion().setFromAxisAngle(V(0,1,0),this.ma[0]*(1-clamp(x[I.a]))).multiply(Y).multiply(this.qx),dir=V(0,1,0).applyQuaternion(pega),arma=pega.clone();if(x[I.w])arma.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),x[I.w]*G));
  this.braco0=A;this.peito0=peito;const alvo={right:mao(I.R),left:mao(I.L)},m=clamp(x[I.m]),so=clamp(x[I.a]),uR=clamp(x[I.u])*so,uL=clamp(x[I.u+1])*so;if(so>0){this.livre=V(x[I.ap],x[I.ap+1],x[I.ap+2]).applyQuaternion(Y).add(pos.hips);const sob=V(0,.035,0);if(uR>0)alvo.right.lerp(this.livre.clone().addScaledVector(dir,x[I.uk]).add(sob),suave(uR));if(uL>0)alvo.left.lerp(this.livre.clone().addScaledVector(dir,x[I.uk+1]).add(sob),suave(uL))}
  const ombro={};for(const s of['left','right']){const S=s=='left'?1:-1;const cl=off(s+'Shoulder',tr).applyQuaternion(g[tr]).add(pos[tr]),v=alvo[s].clone().sub(cl).applyQuaternion(g[tr].clone().invert()).normalize(),el=(clamp(v.y*30+4,-6,30)+(this.om||0))*G,fr=clamp(-v.z*S*0+(-S)*v.z*20-S*12*suave(clamp(.5-S*v.x*1.7)),-24,24)*G;const q=new T.Quaternion().setFromEuler(e0.set(0,fr,S*el,'YXZ'));bom(s+'Shoulder',q);g[s+'Shoulder']=g[tr].clone().multiply(q);ombro[s]=off(s+'UpperArm',s+'Shoulder').applyQuaternion(g[s+'Shoulder']).add(cl)}
  const comp=s=>[rp[s+'UpperArm'].distanceTo(rp[s+'LowerArm']),rp[s+'LowerArm'].distanceTo(rp[s+'Hand'])];
  // a mão direita alcança o que dá; a esquerda desliza pelo cabo até onde o braço chega
  const alcanca=()=>{const[l1,l2]=comp('right'),v=alvo.right.clone().sub(ombro.right),mx=(l1+l2)*.985,c0=mx*.9,L=v.length();if(L>c0)alvo.right.copy(ombro.right).addScaledVector(v.normalize(),c0+(mx-c0)*(1-Math.exp(-(L-c0)/(mx-c0))))};alcanca();
  if(this.forma&&so<.01){this.desvia(alvo.right,arma,ombro,pos,g,tr,m,x,dt,Y);dir.set(0,1,0).applyQuaternion(arma);alcanca()}
  if(m>.001){const[l1,l2]=comp('left'),mx=(l1+l2)*.97,o=alvo.right.clone().sub(ombro.left),b=o.dot(dir),cc=o.lengthSq()-mx*mx,D=b*b-cc;let kk=x[I.k];const sg=Math.sign(kk)||1;if(D<=0)kk=b;else{const r=Math.sqrt(D);kk=clamp(kk,b-r,b+r)}if(kk*sg<.1)kk=.1*sg;/* a mão desliza pelo cabo, não salta */if(this.kk!=null&&dt>0)kk=lerp(this.kk,kk,1-Math.exp(-dt*30));this.kk=kk;const cabo=alvo.right.clone().addScaledVector(dir,-kk);/* cabo curto: as duas palmas fecham no cabo, e não os pulsos. Usa a posição das palmas do quadro anterior */if(this.palmas)cabo.add(this.palmas.right.clone().sub(this.palmas.left).applyQuaternion(Y));alvo.left.lerp(cabo,suave(m))}
  else this.kk=null;
  for(const s of['left','right']){const S=s=='left'?1:-1,[l1,l2]=comp(s),d=alvo[s].clone().sub(ombro[s]).normalize(),dl=d.clone().applyQuaternion(g[tr].clone().invert()),polo=V(0,-.25,-1).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(S,0,0),dl)).applyQuaternion(g[tr]).multiplyScalar(.55),fx=V(S*x[I.o+(S>0?0:1)],-.9,-.4).applyQuaternion(Y);fx.addScaledVector(d,-fx.dot(d));polo.add(fx);this.gira(s,d,polo,g[tr],dt,26);
   braco(ombro[s],alvo[s],l1,l2,polo,V(S,0,0),V(0,-S,0),g[s+'Shoulder'],out,s+'UpperArm',s+'LowerArm',g);if(this.forma){const c=V(S*l1,0,0).applyQuaternion(g[s+'UpperArm']);(this.cot??={})[s]=c.applyQuaternion(g[tr].clone().invert())}
   const ante=V(S,0,0).applyQuaternion(g[s+'LowerArm']),pr=s=='right'?Math.max(1-so,uR):Math.max(suave(m),uL);let hq=new T.Quaternion;
   const z=dir.clone(),c=z.dot(ante);if(Math.abs(c)>.62)z.addScaledVector(ante,-(c-Math.sign(c)*.62)).normalize();const xx=ante.clone().addScaledVector(z,-ante.dot(z)).normalize().multiplyScalar(S),yy=V().crossVectors(z,xx);hq.setFromRotationMatrix(m0.makeBasis(xx,yy,z)).premultiply(g[s+'LowerArm'].clone().invert());
   // torção dividida entre antebraço e punho
   let tw=2*Math.atan2(hq.x,hq.w);if(tw>Math.PI)tw-=6.28319;if(tw<-Math.PI)tw+=6.28319;// passando do limite do punho a mão desliza para a pegada invertida, sem tranco
   const at=Math.abs(tw),lim=Math.sign(tw)*(at<1.55?at:1.55*Math.cos((at-1.55)/(Math.PI-1.55)*Math.PI/2))*pr,lm=(this.lms??={}),li=lm[s]!=null&&dt>0?lm[s]+(lim-lm[s])*(1-Math.exp(-dt*30)):lim,QT=a=>new T.Quaternion().setFromAxisAngle(V(1,0,0),a),bal=QT(-tw).multiply(hq);bal.slerp(new T.Quaternion,1-pr);out[s+'LowerArm'].multiply(QT(li*.55));lm[s]=li;bom(s+'Hand',QT(li*.45).multiply(bal));
   // onde a palma ficou de verdade, já com o punho no limite: a pegada do cabo curto usa isso no quadro seguinte
   if(h.tipoArma=='katana'){const P=this.palmas??={left:V(),right:V()},p=V(S*.86*rp[s+'Hand'].distanceTo(rp[s+'MiddleProximal']),-.03,0).applyQuaternion(g[s+'LowerArm'].clone().multiply(QT(li)).multiply(bal)).applyQuaternion(Y.clone().invert());P[s].lerp(p,dt>0?1-Math.exp(-dt*110):1)}else this.palmas=null;
   if(pr<1){const sol=new T.Quaternion().setFromEuler(e0.set(0,0,-S*.12));out[s+'Hand'].multiply(sol.slerp(new T.Quaternion,pr))}}
  // onde o cabo ficou em relação ao pulso, para o próximo quadro saber por onde a espada passa
  if(this.forma)this.gripe=V(-.065,-.03,-.004).applyQuaternion(g[tr].clone().multiply(out.rightShoulder).multiply(out.rightUpperArm).multiply(out.rightLowerArm).multiply(out.rightHand)).applyQuaternion(g[tr].clone().invert());
  this.arma=arma;this.maos=Math.max(m,uL);this.solta=so;
  return out}}
const m0=new T.Matrix4,m1=new T.Matrix4,e0=new T.Euler;
const base=(d,n,out)=>{const c=V().crossVectors(d,n).normalize();return out.makeBasis(d,V().crossVectors(c,d).normalize(),c)};
function braco(a,t,l1,l2,polo,rd,rn,pai,out,b1,b2,g){const v=t.clone().sub(a);let D=v.length();const mx=(l1+l2)*.997,mn=Math.abs(l1-l2)+.03;{const da=mx*.945,fo=mx-da;if(D>da)D=da+fo*(1-Math.exp(-(D-da)/fo));const db=mn*2.2;if(D<db)D=mn+(db-mn)*Math.exp((D-db)/(db-mn))}const d=v.normalize(),x=(l1*l1-l2*l2+D*D)/(2*D),y=Math.sqrt(Math.max(1e-6,l1*l1-x*x)),p=polo.clone().addScaledVector(d,-polo.dot(d)).normalize(),cot=d.clone().multiplyScalar(x).addScaledVector(p,y),d1=cot.clone().normalize(),d2=d.clone().multiplyScalar(D).sub(cot).normalize(),n=V().crossVectors(p,d).normalize();
 // n é o eixo da dobra; o sinal segue a referência do osso em repouso
 const s=V().crossVectors(d1,d2);if(s.lengthSq()>1e-8&&s.dot(n)<0)n.negate();base(rd,rn,m1).invert();const Q1=new T.Quaternion().setFromRotationMatrix(m0.multiplyMatrices(base(d1,n,m0.clone()),m1)),Q2=new T.Quaternion().setFromRotationMatrix(m0.multiplyMatrices(base(d2,n,m0.clone()),m1));g[b1]=Q1;g[b2]=Q2;(out[b1]??=new T.Quaternion).copy(pai).invert().multiply(Q1);(out[b2]??=new T.Quaternion).copy(Q1).invert().multiply(Q2)}
