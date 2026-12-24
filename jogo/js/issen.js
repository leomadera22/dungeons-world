import * as T from 'three';
import{ESTOURO}from'./luta.js';
import{V,C,clamp,lerp,suave}from'./base.js';
import{marcaFx}from'./brilho.js';
import{corpo,riscos}from'./magia.js';import{POEIRA}from'./aco.js';
/* Um Só Corte: a cena do poder do Ronin. Ele recolhe a lâmina, o sol sobe atrás dele, e num instante ele já está do outro
   lado do inimigo. O risco só aparece depois, e abre o sol ao meio. Mesma forma das outras cenas (coroa.js, veredito.js):
   tudo é função do tempo do movimento. O sol também é o da chegada (estrada.js). */
export const CORTE=3.0,GOLPE=3.1,ABRE=3.72,SOLTA=4.5,FALA=[.1,1.95,3.2],NOME={t:[1.86,2.7],nome:'Um Só Corte',ja:'一閃'};
const passa=(t,a,b)=>suave(clamp((t-a)/(b-a)));
export const PLANOS=[
 // 1. recolhe a lâmina, a câmera desce com ele
 {p:[[0,1.25,46,8,5.6,38,0],[.34,1.0,30,-3,3.9,42,0],[.95,.95,20,-5,3.3,42,0]]},
 // 2. os olhos fechados se abrem
 {p:[[.95,.0,-34,2,1.25,26,0,0,-7],[1.22,.0,-30,1,1.02,24,0,0,-5],[1.5,.0,-27,1,.92,22,0,0,-4]],cab:1},
 // 3. contra o sol
 {p:[[1.5,1.5,-7,-7,8.2,34,0],[2.1,1.35,1,-7,7.0,34,0],[2.62,1.3,5,-7,6.6,34,0]]},
 // 4. enche a mola: rente ao chão, quase encostada nele
 {p:[[2.62,.85,-38,-5,3.0,44,0,0,8],[3.0,.8,-24,-7,2.1,54,0,0,13]]},
 // 5. o instante do dash, de lado
 {p:[[3.0,1.0,76,1,4.4,54,0,0,-5],[3.17,1.0,62,0,4.6,50,0,0,-4]]},
 // 6. ele na frente, o inimigo parado atrás; o risco abre e a câmera recua
 {p:[[3.17,1.0,34,-3,3.9,40,0,-.5,-5],[3.72,1.05,29,-3,3.5,38,0,-.6,-4],[3.86,1.3,27,-2,6.2,46,0,-1,-1],[4.6,1.35,24,0,6.9,42,0,-1.1,0]]}];
const RIT=[[0,1.2],[.34,1],[.9,1.2],[1.22,.8],[1.5,1.1],[1.9,.85],[2.4,.85],[2.62,1.15],[2.95,.8],[3.0,.45],[3.1,.3],[3.2,.55],[3.6,.75],[3.7,.6],[3.76,.3],[3.95,.7],[4.4,1.3],[4.8,1.5]];
export const ritmoPoder=t=>{if(t>=4.8)return 1.5;let i=0;while(t>RIT[i+1][0])i++;const a=RIT[i],b=RIT[i+1];return lerp(a[1],b[1],suave((t-a[0])/(b[0]-a[0])))};
export const faixaEm=t=>{for(const c of[1.5,2.62]){const u=(t-c+.085)/.2;if(u>0&&u<1)return u}return-1};
export const quadroEm=t=>t>=GOLPE&&t<GOLPE+.03||t>=ABRE+.02&&t<ABRE+.05;
export const silPoder=t=>t>1.5&&t<2.62?.94:t>3.17&&t<ABRE?.8:0;
export const TOM=.6;
export const olhosPoder=t=>t<.2?0:t<1.12?passa(t,.2,.45):1-passa(t,1.14,1.24);
export const rostoPoder=()=>({angry:.55});
export const auraPoder=()=>0;
export const corteEm=()=>-1;
export const noitePoder=t=>t<ABRE?passa(t,.05,.4):0;
export const luaDoCeu=t=>t<4.2?0:passa(t,4.2,5);
const RU=`float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
const PRE={transparent:true,depthWrite:false,fog:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor},VS='varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',ANG=.32,LONGE=70,RAIO=15;
export class Issen{
 constructor(fx){this.fx=fx;this.ac=0;this.lado=0;const u=this.u={tm:{value:0},f:{value:0},k:{value:0},c:{value:0},g:{value:0},l:{value:0},cor:{value:C('#c4d2ff')}},q=new T.PlaneGeometry(2,2),G=this.o=new T.Group;
  // sol chapado de gravura: borda limpa, faixas de névoa embaixo. c separa as duas metades no traço do corte
  const s=this.s=new T.Mesh(q,new T.ShaderMaterial({...PRE,uniforms:u,vertexShader:VS,fragmentShader:`varying vec2 u;uniform float tm,f,k,c;${RU}
void main(){vec2 p=u*2.2;float ca=cos(${ANG}),sa=sin(${ANG});vec2 q=vec2(ca*p.x+sa*p.y,ca*p.y-sa*p.x);float lado=q.y>0.?1.:-1.,vao=c*.075;float dentro=smoothstep(vao,vao+.008,abs(q.y))+step(c,.0001);dentro=min(1.,dentro);q.x-=lado*c*.42;q.y-=lado*vao;p=vec2(ca*q.x-sa*q.y,sa*q.x+ca*q.y);
float r=length(p);float d=1.-smoothstep(.992,1.004,r);vec3 cor=mix(vec3(1.,.33,.12),vec3(.86,.045,.06),smoothstep(-.9,.55,p.y));cor*=.96+.08*rn(p*3.);
float nv=smoothstep(.48,.62,rn(vec2(u.x*2.4+tm*.05,u.y*13.)))*(1.-smoothstep(-.42,.06,u.y));float a=d*dentro*(1.-nv*.8);float ha=exp(-max(r-1.,0.)*3.4)*(1.-d)*.42*(1.-smoothstep(.8,1.,max(abs(u.x),abs(u.y))));
gl_FragColor=vec4((cor*a+vec3(.95,.16,.08)*ha)*f,(a+ha*.3)*f);}`}));
  // o risco: atravessa a paisagem inteira, abre uma fresta e fecha
  const l=this.l=marcaFx(new T.Mesh(q,new T.ShaderMaterial({...PRE,uniforms:u,vertexShader:VS,fragmentShader:`varying vec2 u;uniform float l,g;uniform vec3 cor;void main(){float x=u.x,y=abs(u.y);float on=step(x,mix(-1.05,1.05,l)),pf=pow(max(0.,1.-x*x),.6);float ab=g*pf*.5,w=.012*pf+.002;float li=(1.-smoothstep(w*.4,w,abs(y-ab)))*on,mi=(1.-smoothstep(ab-.004,ab,y))*step(.004,g)*on;float gl=exp(-abs(y-ab)*16.)*pf*on;vec3 c=vec3(1.)*li*1.6+mix(cor,vec3(1.),.4)*gl*.8+vec3(.03,.0,.05)*mi;gl_FragColor=vec4(c,max(mi*.96,li));}`})));
  for(const o of[s,l]){o.frustumCulled=false;G.add(o)}s.renderOrder=-5;l.renderOrder=9;G.visible=false;fx.cena.add(G)}
 // o sol fica parado num rumo do mundo, atrás do que a câmera filma. alto: 0 no horizonte, 1 inteiro de fora
 sol(p,yaw,alto,forca,corte){const G=this.o,s=this.s;G.position.set(0,0,0);G.quaternion.identity();G.scale.setScalar(1);G.visible=forca>.001||this.l.visible;s.visible=forca>.001;this.u.f.value=forca;this.u.c.value=corte;s.position.set(p.x+Math.sin(yaw)*LONGE,lerp(-RAIO,RAIO*.62,alto),p.z+Math.cos(yaw)*LONGE);s.scale.setScalar(RAIO*2.2);s.rotation.set(0,yaw+Math.PI,0)}
 poe(t,cam,h){const p=h.raiz.position,q=h.alvoMil,l=this.l,on=t>=ABRE-.12&&t<ABRE+.62&&q;l.visible=!!on;this.u.cor.value=this.fx.cor;
  if(on){l.position.copy(q).setY(1.15);l.quaternion.copy(cam.quaternion);l.rotateZ(-ANG*.55);l.scale.set(16,3.2,1);this.u.l.value=clamp((t-ABRE+.12)/.1);this.u.g.value=t<ABRE?0:Math.pow(1-clamp((t-ABRE)/.6),2)*passa(t,ABRE,ABRE+.03)*.2}
  if(t<3.2)this.rumo=h.raiz.rotation.y+Math.PI+(t<3?-.03:.42);this.sol(t<3?p:this.p0??=p.clone(),this.rumo,passa(t,1.35,2.3),t<1.4?0:t<ABRE+.35?passa(t,1.4,1.55):1-passa(t,ABRE+.35,ABRE+.75),t<ABRE?0:1-Math.pow(1-clamp((t-ABRE)/.8),3));if(t<3)this.p0=null}
 passo(t,dt,h){this.u.tm.value+=dt;if(!(dt>0)||t>CORTE)return;this.folhas(h.raiz.position,h.raiz.rotation.y+1.2,dt*(t<1.5?16:34))}
 // folhas secas e poeira levadas pelo vento
 folhas(p,yaw,n){const fx=this.fx,w=V(Math.sin(yaw),0,Math.cos(yaw));this.ac+=n*fx.dens;while(this.ac>1){this.ac--;const a=Math.random()*6.283,r=1+Math.random()*4,i=Math.random();fx.part.poe({p:V(p.x+Math.sin(a)*r,.1+Math.random()*2.4,p.z+Math.cos(a)*r).addScaledVector(w,-2),v:w.clone().multiplyScalar(2.4+Math.random()*3).setY((Math.random()-.3)*.8),vida:1+Math.random(),tam:i<.6?.05+Math.random()*.05:.02+Math.random()*.03,tam1:.03,tipo:i<.6?1:0,ad:i<.6?0:.6,cor:C(i<.3?'#a5281c':i<.6?'#d2622a':'#ffd9b0'),ar:.3,g:.05,onda:.5,gira:i<.6?5+Math.random()*4:0,vr:3,al:.9})}}
 apaga(){this.o.visible=false;this.l.visible=false;this.p0=null}
 evento(n,o,h,som,campo){const fx=this.fx,p=h.raiz.position.clone(),y=h.raiz.rotation.y,f=V(Math.sin(y),0,Math.cos(y)),chao=(v,a=.04)=>v.clone().setY(a);
  if(n=='carga'){som.varre(1200,90,1.5,.22,{q:.5,sobe:.03,solta:.7});for(const[q,v]of[[49,.13],[73.4,.07],[98,.05]])som.tom('sine',q,q*.99,3.2,v,{sobe:.3});campo.sopra();fx.disco('onda',{pos:chao(p),raio:3.6,dur:.8});fx.fumaca(p,10,2.4,POEIRA,.5)}
  if(n=='olhar'){som.sino([1174,1760],.05,1);som.tom('sine',62,48,.6,.25,{sobe:.01})}
  if(n=='invoca'){som.varre(140,1500,1.0,.3,{q:.7,sobe:.6,solta:.12});for(const[q,v]of[[73.4,.12],[110,.09],[146.8,.07],[220,.03]])som.tom('sine',q,q,1.8,v,{sobe:.4});som.lamina(.8);campo.sopra();fx.disco('onda',{pos:chao(p),raio:6,dur:.9});fx.fumaca(p,14,3.6,POEIRA,.6)}
  if(n=='issen'){som.corta();som.lamina(2);som.varre(5200,200,.5,.3,{q:.6,sobe:.005,solta:.3});fx.linhas=1.2;fx.treme(.35);for(let i=0;i<7;i++)fx.disco('talho',{pos:chao(p.clone().addScaledVector(f,-i*.9),.034),raio:1.5,dur:2,giro:y+Math.PI/2,k0:Math.random()});for(let i=0;i<6;i++)fx.depois(i*.015,()=>fx.vultos.tira(h,fx.cor,.6));fx.fumaca(p,12,3,POEIRA,.6)}
  if(n=='eclipse'){const q=(h.alvoMil??p.clone().addScaledVector(f,-1.9)).clone().setY(1.15);som.corta();som.bate(2.6);som.varre(9000,300,.7,.42,{q:.6,sobe:.004,solta:.4});fx.para=.1;fx.alvoNoite=0;fx.treme(.7);fx.linhas=1.1;fx.escuro=.5;for(const a of[-.35,.9,2.2])fx.disco('talho',{pos:chao(q,.036),raio:3.6,dur:2.2,giro:y+a,k0:Math.random()});
   fx.depois(ESTOURO,()=>{corpo(fx,'domo',{pos:q.clone(),raio:4.4,dur:.6,cresce:.2});fx.disco('onda',{pos:chao(q),raio:6.5,dur:.75});for(let i=0;i<5;i++)fx.depois(i*.03,()=>fx.disco('risco',{pos:q,raio:2.6-i*.3,dur:.4,chao:false,giro:-.18+i*1.26}));riscos(fx,q,34,14);fx.fumaca(chao(q,.1),16,4,POEIRA,.7);campo.sopra();som.estoura();fx.estouro?.(q)})}
  if(n=='gel')h.gel(o.s||0,o.x||0,o.z||0)}
}
export{Issen as Cena};
