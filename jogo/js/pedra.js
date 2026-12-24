import * as T from 'three';
import{V,C,Peca,clamp,suave}from'./base.js';import{fazArma}from'./armas.js';import{POEIRA}from'./aco.js';
/* O trono do Ronin: uma pedra de campo de batalha com as espadas de quem ficou para trás. Sobe do chão quando ele senta. */
const ruido=(x,y,z)=>Math.sin(x*5.1+y*3.3)*.5+Math.sin(y*6.7+z*4.9+2)*.3+Math.sin(z*7.3-x*4.1+5)*.3;
const bloco=(raio,cor,semente)=>{const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.13*ruido(x+semente,y,z);p.setXYZ(i,x*k,Math.min(.8,y*k),z*k)}g.scale(...raio);g.computeVertexNormals();const a=C(cor),b=C('#6f8a5a');return[g,(x,y,z)=>a.clone().multiplyScalar(.78+.3*clamp(y/raio[1]*.5+.5)).lerp(b,y>raio[1]*.55?.28*clamp(ruido(x*3,semente,z*3)+.5):0)]};
export class Pedra{
 constructor(cena){const g=this.g=new T.Group,p=new Peca;{const[a,b]=bloco([.5,.62,.44],'#7c7686',1);p.pano(a,b,[0,-.06,0])}{const[a,b]=bloco([.34,.36,.3],'#6d6878',4);p.pano(a,b,[.5,-.04,-.16],[0,.6,0])}{const[a,b]=bloco([.3,.3,.28],'#837d8c',7);p.pano(a,b,[-.5,-.05,-.22],[0,1.9,0])}{const[a,b]=bloco([.4,.5,.24],'#6a6474',9);p.pano(a,b,[.06,.06,-.42],[.1,.3,0])}g.add(p.fim(.004));
  // leque de espadas fincadas atrás
  [[-.62,-.5,.42,0,.4],[-.34,-.62,.2,2,-.7],[-.02,-.68,-.03,1,.2],[.32,-.62,-.24,3,1],[.62,-.46,-.46,0,-.3]].forEach(([x,z,inc,k,vira])=>{const a=k<3?fazArma('antigas',k):fazArma('katana',0);a.traverse(o=>{if(o.isMesh)o.castShadow=true});a.position.set(x*1.05,.98-Math.abs(x)*.22,z);a.rotation.set(Math.PI-.14,vira,inc,'ZXY');g.add(a)});
  g.visible=false;this.k=0;this.alvo=0;cena.add(g)}
 poe(h){const y=h.raiz.rotation.y;this.g.position.copy(h.raiz.position).add(V(-Math.sin(y)*.5,0,-Math.cos(y)*.5));this.g.rotation.y=y;this.g.scale.setScalar(1.0);this.alvo=1;this.k=0}
 passo(dt,sentado,fx,som){if(!sentado)this.alvo=0;if(!this.g.visible&&!this.alvo)return;const a=this.k;this.k=clamp(this.k+(this.alvo?dt/.42:-dt/.5));this.g.visible=this.k>0;this.g.position.y=-1.55*(1-suave(this.k));if(a<1&&this.k>=1){fx.treme(.12);som.bate(1.2)}if(this.k<1&&Math.random()<dt*26)fx.fumaca(this.g.position.clone().setY(.03).add(V((Math.random()-.5)*1.2,0,(Math.random()-.5)*.8)),2,1.3,POEIRA,.45)}
}
