import{clamp,suave}from'./base.js';import{voz}from'./vozes.js';import{bocaDe}from'./cena.js';
import{riscos}from'./magia.js';import{C,V}from'./base.js';import{POEIRA}from'./aco.js';
/* Fim da Estrada: a chegada do Ronin. Ele caminha contra o sol, para, abre os olhos e corta o sol ao meio.
   Ela fala três vezes: andando, ao abrir os olhos e no nome. Não tem torre; o sol é o da suprema dele (issen.js). Tudo é função do tempo do movimento. */
const passa=(t,a,b)=>suave(clamp((t-a)/(b-a)));
export const FENDE=6.84,NOMAO=[8.15,10.45];
// yaw 0 é de frente para ele e 180 é por trás, olhando para o sol
export const PLANOS=[
 // 1. a estrada: ele pequeno, de costas, dentro do sol
 {p:[[0,1.7,186,-4,11.5,30,0],[2.35,1.45,181,-5,8.2,30,0]]},
 // 2. os pés e a ponta da lâmina, rente à grama
 {p:[[2.35,.42,132,-1,2.5,40,0,-.1,3],[3.75,.5,108,-2,2.7,40,0,0,2]]},
 // 3. o rosto. Os olhos se abrem
 {p:[[3.75,.0,38,2,1.5,26,0],[4.9,.0,30,1,1.2,25,0],[5.4,.0,27,1,1.1,24,0]],cab:1},
 // 4. por trás, contra o sol: arma e corta
 {p:[[5.4,1.45,171,-6,6.6,36,0],[6.72,1.4,177,-7,5.4,36,0],[6.9,1.45,178,-7,6.1,40,0],[7.55,1.5,180,-7,6.8,38,0]]},
 // 5. a luz volta, ele sacode a lâmina e o nome aparece
 {p:[[7.55,1.05,-34,-3,3.0,36,-.3],[8.3,1.08,-26,-3,3.3,36,-.5],[9.4,1.14,-12,-2,3.6,35,-.66],[10.6,1.16,-6,-2,3.6,34,-.66]]}];
export const olhos=t=>t<3.6?0:t<4.85?1:1-passa(t,4.88,5.05);
// t: quando a fala começa na cena, f: quando a legenda sai. O texto e o trecho do áudio vêm da voz em uso
const QUANDO=[{t:.42,f:2.5},{t:5.06,f:6.76},{t:8.08,f:10.5}];
export const falas=()=>(voz.v.cena||[]).map((c,i)=>({...c,...QUANDO[i]}));
const qual=t=>QUANDO.findIndex(f=>t>=f.t-.08&&t<f.f);let ult=null,ultV=null;
export const falando=t=>{const i=qual(t),v=voz.v;if(i<0||!v.cena)return null;if(ultV!=v){ultV=v;ult=falas()}return ult[i]};
export const boca=t=>{const f=falando(t);return f?bocaDe(voz.v.boca,t-f.t+f.a):null};
export const rosto=t=>({angry:t>5&&t<7.6?.22:0,relaxed:t>8.6?.3:0});
export const silEm=t=>t<2.35?.92:t>5.4&&t<FENDE+.35?.92*(1-passa(t,FENDE,FENDE+.35)):0;
export const TOM=.6;
// o que existe em cada instante. Só depende do tempo, então dá para pausar e voltar
export const poe=(c,t,h)=>{const p=h.raiz.position,y=h.raiz.rotation.y;c.sol(p,y,t<2.35?.62+.1*passa(t,0,2.35):.8,1-passa(t,FENDE+.35,FENDE+1),t<FENDE?0:1-Math.pow(1-clamp((t-FENDE)/.9),3))};
export const passo=(c,t,dt,h)=>{c.u.tm.value+=dt;if(dt>0&&t<7.4)c.folhas(h.raiz.position,h.raiz.rotation.y+2.2,dt*(t>5.4?34:18));/* a ponta da lâmina raspa o chão enquanto ele anda */if(dt>0&&t>2.2&&t<3.7&&Math.random()<dt*26){const q=V(-.1,1.12,0).applyMatrix4(h.gArma.children[0].matrixWorld).setY(.05);riscos(c.fx,q,2,2.4,V(0,.7,0),C('#ffc58a'))}};
export const evento=(n,o,h,fx,som,campo)=>{const p=h.raiz.position.clone(),y=h.raiz.rotation.y,f=V(Math.sin(y),0,Math.cos(y));
 if(n=='comeca'){som.varre(500,240,6,.1,{q:.6,sobe:1.2,solta:1.4});for(const[q,v]of[[73.4,.07],[110,.045],[146.8,.03]])som.tom('sine',q,q,6.2,v,{sobe:1.5})}
 if(n=='olhar'){som.sino([1174,1760],.05,1.1);som.tom('sine',62,48,.6,.2,{sobe:.01})}
 if(n=='invoca'){som.saca();campo.sopra()}
 if(n=='fende'){som.corta();som.lamina(2);som.bate(1.8);campo.sopra();fx.alvoNoite=0;fx.linhas=.9;fx.treme(.4);fx.para=Math.max(fx.para,.12);
  for(let i=0;i<8;i++)fx.depois(i*.03,()=>fx.disco('talho',{pos:p.clone().addScaledVector(f,1.4+i*1.3).setY(.034),raio:1.5,dur:2,giro:y+Math.PI/2,k0:Math.random()}));fx.disco('crescente',{pos:p.clone().addScaledVector(f,1.4).setY(1.15),raio:1.3,dur:.8,chao:false,rot:[0,y-Math.PI/2,.32],anda:(m,t,dt)=>m.position.addScaledVector(f,dt*26)});fx.fumaca(p.clone().addScaledVector(f,.8),12,3,POEIRA,.6);riscos(fx,p.clone().addScaledVector(f,1.3).setY(1),20,12,f);fx.depois(.35,()=>{som.bate(1.4);som.estoura();som.sino([294,440,587],.08,3)})}};
