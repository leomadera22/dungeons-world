import * as T from 'three';
import{V,C}from'./base.js';import{arcoReal,riscos}from'./magia.js';
/* Efeitos da katana: aço, faísca e poeira. Entram no lugar das luas, penas e borboletas da foice. */
export const POEIRA='#c9bfae';
const S=(n=1)=>(Math.random()-.5)*2*n;
export function aco(fx,n,o,h){const p=h.raiz.position,yw=h.raiz.rotation.y,f=V(Math.sin(yw),0,Math.cos(yw)),branco=C('#ffffff');
 if(n=='poeira')fx.fumaca(p,7,1.5,POEIRA,.34);
 if(n=='pouso'||n=='toque'){fx.fumaca(p,8,2,POEIRA,.36);fx.disco('onda',{pos:p.clone().setY(.03),raio:1.6,dur:.5})}
 if(n=='corte'&&o.cabo){// pancada com o cabo: um baque seco na altura do estômago
  const q=p.clone().addScaledVector(f,.95).setY(1.08);fx.disco('anel',{pos:q,raio:.75,dur:.24,chao:false,rot:[0,yw,0]});fx.disco('clarao',{pos:q,raio:.5,dur:.16,chao:false});riscos(fx,q,9,7,f);fx.fumaca(p,5,1.6,POEIRA,.3)}
 else if(n=='corte'&&o.ponta){// estocada: um risco reto que sai da ponta
  const q=p.clone().addScaledVector(f,1.9).setY(1.12),lado=V(0,1,0);for(const[r,d]of[[1.7,.3],[1.1,.2]]){const s=fx.disco('risco',{pos:q,raio:r,dur:d,chao:false,rot:[0,0,0],cor:r>1.5?fx.cor:branco});s.o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(f,lado,f.clone().cross(lado)))}
  fx.disco('anel',{pos:p.clone().addScaledVector(f,1.5).setY(1.12),raio:.6,dur:.26,chao:false,rot:[0,yw,0]});riscos(fx,p.clone().addScaledVector(f,1.7).setY(1.12),9,8,f.clone().multiplyScalar(1.6));fx.fumaca(p.clone().addScaledVector(f,-.3),5,1.6,POEIRA,.3)}
 else if(n=='corte')fx.depois(.055,()=>arcoReal(fx,o.g>1.6?1.5:1));
 if(n=='giro')fx.disco('vento',{pos:p.clone().setY(.05),raio:1.9,dur:.42});
 if(n=='impacto'){const g=o.g,q=p.clone().addScaledVector(f,1.3).setY(.03);fx.treme(.16*g);fx.linhas=Math.max(fx.linhas,.8);fx.disco('onda',{pos:q,raio:2.1*g,dur:.55});fx.disco('clarao',{pos:q.clone().setY(.45),raio:.6*g,dur:.2,chao:false});
  // racha reta no chão, na direção do corte
  fx.disco('talho',{pos:q.clone().addScaledVector(f,.7).setY(.034),raio:2.3*g,dur:1.5,giro:yw+Math.PI/2,k0:Math.random()});fx.disco('fenda',{pos:q.clone().setY(.03),raio:1.4*g,dur:2,k0:Math.random()});
  fx.fumaca(q,12,3*g,POEIRA,.55*g);fx.faiscas(q.clone().setY(.2),22,7);riscos(fx,q.clone().setY(.3),14,10,f);
  for(let i=0;i<20*g;i++){const a=Math.random()*6.283,e=.2+Math.random()*.9*g;fx.lascas.poe({p:q.clone().add(V(Math.sin(a)*e,.05,Math.cos(a)*e)),v:V(Math.sin(a)*(1+Math.random()*2.5),2.4+Math.random()*3.8,Math.cos(a)*(1+Math.random()*2.5)),tam:.03+Math.random()*.07,cor:C('#8d8478'),vida:.9+Math.random()*.6,g:10,tipo:3})}}
 if(n=='risca'){// arranque: sombras dele ficam para trás
  for(let i=0;i<3;i++)fx.depois(i*.05,()=>fx.vultos.tira(h,fx.cor,.45));fx.disco('anel',{pos:p.clone().setY(1.05),raio:1.3,dur:.3,chao:false,rot:[0,yw,0]});fx.disco('onda',{pos:p.clone().setY(.04),raio:2,dur:.45});riscos(fx,p.clone().setY(1.05),12,12,f);fx.fumaca(p,10,2.2,POEIRA,.42);fx.linhas=Math.max(fx.linhas,1)}
 if(n=='travessa'||n=='abre'){fx.depois(.055,()=>arcoReal(fx,1.5));fx.disco('talho',{pos:p.clone().setY(.034),raio:3,dur:1.5,giro:yw+Math.PI/2,k0:Math.random()});const s=fx.disco('risco',{pos:p.clone().setY(1.1),raio:2.6,dur:.34,chao:false,rot:[0,0,0],cor:branco}),c=V(0,1,0);s.o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(f,c,f.clone().cross(c)))}
 if(n=='desfecho'&&h.alvoMil){const q=h.alvoMil.clone().setY(1.1);if(q.distanceTo(p)<6&&o.g){for(let i=0;i<3;i++)fx.depois(i*.03,()=>fx.disco('risco',{pos:q,raio:1.7-i*.25,dur:.34,chao:false,giro:.5+i*1.05}));fx.disco('onda',{pos:q.clone().setY(.04),raio:2.6,dur:.55});riscos(fx,q,18,11);fx.fumaca(q.clone().setY(.1),9,2.6,POEIRA,.45);fx.linhas=Math.max(fx.linhas,.7)}}
 // esquiva: um fio de aço rente ao chão e duas sombras; quem freia levanta poeira do lado da lâmina
 if(n=='desliza'){for(const e of[.03,.1])fx.depois(e,()=>fx.vultos.tira(h,fx.cor,.34));fx.disco('onda',{pos:p.clone().setY(.04),raio:1.5,dur:.38});fx.fumaca(p,6,1.7,POEIRA,.34);riscos(fx,p.clone().setY(.7),8,9,f.clone().multiplyScalar(-1));fx.linhas=Math.max(fx.linhas,.5);for(let i=1;i<4;i++)fx.depois(.05*i,()=>fx.disco('talho',{pos:h.raiz.position.clone().addScaledVector(f,-.5).setY(.034),raio:.8,dur:.9,giro:yw+Math.PI/2,k0:Math.random()}))}
 if(n=='freia'){fx.fumaca(p.clone().addScaledVector(f,.35),8,1.9,POEIRA,.4);terra(fx,p.clone().addScaledVector(f,.4),7,1.7);const q=p.clone().addScaledVector(f,-.45).setY(.75);fx.disco('estrela',{pos:q,raio:.42,dur:.2,chao:false})}
 // arranque do Passo de Raposa: um anel no chão e uma sombra que fica
 if(n=='dispara'){fx.vultos.tira(h,fx.cor,.42);fx.disco('anel',{pos:p.clone().addScaledVector(f,.5).setY(.95),raio:1.15,dur:.3,chao:false,rot:[0,yw,0]});fx.disco('onda',{pos:p.clone().setY(.04),raio:2.1,dur:.45});fx.fumaca(p,10,2.4,POEIRA,.45);terra(fx,p,8,2.2);riscos(fx,p.clone().setY(.8),10,9,f.clone().negate());fx.linhas=Math.max(fx.linhas,.8)}
 // corte que sobe do chão: a grama sobe com ele
 if(n=='relva'){const q=p.clone().addScaledVector(f,1.1);fx.disco('talho',{pos:q.clone().setY(.034),raio:1.5,dur:1.2,giro:yw+Math.PI/2,k0:Math.random()});fx.fumaca(q.clone().setY(.05),7,2,POEIRA,.42);riscos(fx,q.clone().setY(.5),10,8,V(0,1.2,0));terra(fx,q,9,2.6)}
 if(n=='presa'){const q=p.clone().add(V(Math.sin(yw-.5)*.5,1.42,Math.cos(yw-.5)*.5));fx.disco('estrela',{pos:q,raio:.7,dur:.26,chao:false});fx.disco('onda',{pos:p.clone().setY(.04),raio:1.7,dur:.4})}
 if(n=='rasga'){fx.depois(.055,()=>arcoReal(fx,1.5));const q=p.clone().addScaledVector(f,1.6).setY(1.2);for(let i=0;i<2;i++)fx.depois(i*.04,()=>fx.disco('risco',{pos:q,raio:1.8-i*.4,dur:.32,chao:false,giro:.7+i*.5}));fx.disco('onda',{pos:q.clone().setY(.04),raio:2.4,dur:.5});riscos(fx,q,18,11,V(0,1.4,0));fx.fumaca(q.clone().setY(.1),9,2.4,POEIRA,.45);terra(fx,q.clone().setY(0),10,3);fx.linhas=Math.max(fx.linhas,.8)}
 if(n=='ceu'){const al=h.motor.m?.alt?.(h.motor.t)||0,q=p.clone().setY(2.1+al);fx.disco('estrela',{pos:q,raio:1.3,dur:.32,chao:false});for(const e of[.08,.16])fx.depois(e,()=>fx.vultos.tira(h,fx.cor,.35));fx.linhas=Math.max(fx.linhas,.6)}
 // Racha-céu: a racha corre em linha reta para a frente
 if(n=='meteoro'){for(let i=0;i<4;i++)fx.depois(.03*i,()=>{const q=p.clone().addScaledVector(f,1.6+i*.95);fx.disco('fenda',{pos:q.clone().setY(.03),raio:1.2-i*.16,dur:1.9,k0:Math.random()});fx.disco('talho',{pos:q.clone().setY(.035),raio:1.3,dur:1.6,giro:yw+Math.PI/2,k0:Math.random()});fx.fumaca(q.setY(.05),6,2.4,POEIRA,.5);terra(fx,q,8,3.4)});fx.disco('onda',{pos:p.clone().addScaledVector(f,1.3).setY(.04),raio:3.6,dur:.6});fx.linhas=1}
 if(n=='sacode'){const q=p.clone().add(V(Math.sin(yw-1.4)*1.2,.55,Math.cos(yw-1.4)*1.2));riscos(fx,q,7,5,V(Math.sin(yw-1.4),-.3,Math.cos(yw-1.4)))}
 // Retorno da Andorinha: o corte que sobe arranca terra do chão
 if(n=='ergue'){const q=p.clone().addScaledVector(f,1.35);fx.disco('fenda',{pos:q.clone().setY(.028),raio:1.1,dur:1.3,k0:Math.random()});fx.disco('onda',{pos:q.clone().setY(.04),raio:2.4,dur:.45});fx.disco('talho',{pos:q.clone().setY(.034),raio:1.8,dur:1.4,giro:yw+Math.PI/2,k0:Math.random()});fx.fumaca(q.clone().setY(.05),9,2.4,POEIRA,.5);riscos(fx,q.clone().setY(.4),16,11,V(0,1.5,0));fx.linhas=Math.max(fx.linhas,.7);terra(fx,q,14,3.4)}
 if(n=='recolhe'){fx.disco('onda',{pos:p.clone().setY(.04),raio:1.8,dur:.4});fx.fumaca(p,6,1.4,POEIRA,.32);const q=p.clone().add(V(Math.sin(yw+1.1)*.35,.95,Math.cos(yw+1.1)*.35));fx.depois(.05,()=>fx.disco('estrela',{pos:q,raio:.5,dur:.24,chao:false}))}
 if(n=='sulco'){const q=p.clone().addScaledVector(f,1.1);fx.disco('onda',{pos:q.clone().setY(.04),raio:2.2,dur:.45});fx.disco('anel',{pos:q.clone().setY(1.05),raio:1.2,dur:.3,chao:false,rot:[0,yw,0]});fx.fumaca(p,8,2.4,POEIRA,.45);riscos(fx,q.clone().setY(1.05),16,13,f.clone().multiplyScalar(2));fx.linhas=Math.max(fx.linhas,.8);fx.treme(.12)}
 if(n=='finca'){const q=p.clone().add(V(Math.sin(yw-.75)*.62,.04,Math.cos(yw-.75)*.62));fx.disco('onda',{pos:q,raio:1.3,dur:.45});fx.disco('fenda',{pos:q.clone().setY(.03),raio:.7,dur:5,k0:Math.random()});fx.fumaca(q,6,1.3,POEIRA,.3);terra(fx,q,7,1.6);fx.treme(.06)}
 if(n=='arranca'){const q=p.clone().add(V(Math.sin(yw-.75)*.62,.06,Math.cos(yw-.75)*.62));fx.fumaca(q,5,1.2,POEIRA,.28);terra(fx,q,6,1.8);riscos(fx,q,6,5,V(0,1,0))}}
const terra=(fx,q,n,v)=>{for(let i=0;i<n;i++)fx.lascas.poe({p:q.clone().add(V(S(.35),.05,S(.35))),v:V(S(1.4),v*(.6+Math.random()*.8),S(1.4)),tam:.02+Math.random()*.045,cor:C('#8d8478'),vida:.7+Math.random()*.4,g:9,tipo:3})};
// enquanto ela corre no Shift: a ponta da lâmina risca o ar, a grama abre e brasas de raposa ficam para trás
export const passoRaposa=(fx,h,dt,calmo)=>{const p=h.raiz.position,yw=h.raiz.rotation.y,f=V(Math.sin(yw),0,Math.cos(yw)),M=h.gArma.children[0].matrixWorld,r=h.infoArma.rasto,e=V(r[0][0],r[0][1],0).applyMatrix4(M),i=V(r[0][0]*.62,r[0][1]-.24,0).applyMatrix4(M);if(!fx.voando)fx.voa[0].abre(fx.cor,2,fx.tom,fx.tinta);fx.voando=true;fx.voa[0].poe(e,i,dt);
 fx.linhas=Math.max(fx.linhas,calmo?0:.34);fx.nR=(fx.nR||0)+dt;while(fx.nR>.035){fx.nR-=.035;const c=Math.random();fx.part.poe({p:p.clone().add(V(S(.3),.25+Math.random()*1,S(.3))).addScaledVector(f,-.5),v:f.clone().multiplyScalar(-1.5-Math.random()*2).add(V(S(.5),.3+Math.random()*.7,S(.5))),vida:.35+Math.random()*.45,tam:.05+Math.random()*.07,tam1:.01,tipo:c<.3?2:0,cor:c<.5?fx.tinta.clone().lerp(C('#fff'),Math.random()*.3):fx.cor,ar:1.2,g:-.4});if(c<.5)riscos(fx,p.clone().addScaledVector(f,-.3).setY(.3+Math.random()*1.1),1,7,f.clone().multiplyScalar(-2));if(c>.7)fx.fumaca(p.clone().addScaledVector(f,-.3),1,1.2,POEIRA,.34)}};
// Vento Cortante: a lâmina de ar é uma só e corre junto com q; atrás dela fica o rasgo na grama
export const ventania=(fx,p,q,dt)=>{const yw=Math.atan2(q.d.x,q.d.z);if(!q.o){q.o=1;for(const[r,t,c]of[[1.25,.34,0],[.95,-.5,1]])fx.disco('crescente',{pos:p.clone().setY(1.02),raio:r,dur:.56,chao:false,cor:c?C('#ffffff'):fx.cor,rot:[0,yw-Math.PI/2,0],anda:(m,_,__,s)=>{m.position.copy(q.p).addScaledVector(q.d,q.l-c*.35).setY(1.02);m.quaternion.setFromAxisAngle(V(0,1,0),yw-Math.PI/2);m.rotateX(1.57+t)}})}
 q.ac=(q.ac||0)+dt;while(q.ac>.03){q.ac-=.03;const e=p.clone().addScaledVector(q.d,-Math.random()*.7);fx.disco('talho',{pos:e.clone().setY(.034),raio:.8,dur:1.1,giro:yw+Math.PI/2,k0:Math.random()});fx.fumaca(e.setY(.05),2,1.6,POEIRA,.34);riscos(fx,p.clone().setY(.5+Math.random()*1.1),3,7,q.d.clone().multiplyScalar(-.8))}};
// som, tela e dano dos golpes que só ele tem
export const golpeRonin=(j,n,o,h,som)=>{const c=j.calmo,K=j.gk,fx=j.fx,campo=j.campo;
 if(n=='corte'&&o.cabo){som.bate(1.2);if(!c&&K)K.f[1]-=90}
 if(n=='ergue'){campo.sopra();if(!c&&K)K.x[1]-=.7}
 if(n=='recolhe'){som.varre(2600,900,.2,.12,{q:2.4,sobe:.02,solta:.1});som.tom('sine',1760,1740,.5,.03,{em:.06,sobe:.004})}
 if(n=='sulco'){som.corta();som.lamina(1.4);som.varre(700,5200,.4,.36,{q:.8,sobe:.01,solta:.3});campo.sopra();h.impulso?.(.4);const y=j.rumoVem??h.raiz.rotation.y,d=V(Math.sin(y),0,Math.cos(y));j.sulcos.push({p:h.raiz.position.clone().setY(0),d,l:.8,vento:1});if(!c&&K){fx.treme(.2);K.f[1]+=170;K.r[1]+=.8}}
 if(n=='alinha')j.rumo('poder');
 if(n=='abre'){som.corta();som.sopro(1.5,1.2)}
 if(n=='desliza'){som.sopro(1.8,.9);som.varre(420,2600,.2,.2,{q:.8,sobe:.02,solta:.12});campo.sopra();if(!c&&K){K.f[1]+=80;K.d[1]-=4}}
 if(n=='dispara'){som.sopro(2,1.2);som.varre(300,1900,.28,.2,{q:.8,sobe:.02,solta:.2});campo.sopra();h.impulso?.(.4);if(!c&&K)K.d[1]+=5}
 if(n=='freia'){som.sopro(1.2,1.4);som.lamina(.45)}
 if(n=='relva')campo.sopra();
 if(n=='presa')som.varre(2600,900,.2,.12,{q:2.4,sobe:.02,solta:.1});
 if(n=='rasga'){som.corta();som.lamina(1.5);som.sopro(1.5,1.1);h.impulso?.(.7);campo.sopra();if(!c&&K)K.r[1]-=1;j.acerta({alc:3.1,ab:1.2},o.g,false,true)}
 if(n=='assento')j.pedra?.poe(h);
 if(n=='finca'){som.bate(1);som.lamina(.8)}
 if(n=='arranca'){som.saca()}
 if(n=='eclipse')j.boneco.v.set(0,0,0)};
