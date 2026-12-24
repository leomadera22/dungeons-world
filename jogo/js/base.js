import * as T from 'three';
import{MToonMaterial}from'three-vrm';
import{mergeVertices,mergeGeometries}from'three/addons/utils/BufferGeometryUtils.js';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),C=c=>new T.Color(c);
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,suave=t=>t*t*(3-2*t);
// esfera de reflexo para metais, desenhada em canvas
let mc;const matcap=()=>{if(mc)return mc;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,128,128);let g=x.createRadialGradient(44,34,2,44,34,34);g.addColorStop(0,'#fff');g.addColorStop(.35,'#a8a29a');g.addColorStop(1,'#0000');x.fillStyle=g;x.fillRect(0,0,128,128);g=x.createLinearGradient(0,60,0,82);g.addColorStop(0,'#0000');g.addColorStop(.5,'#5a5668');g.addColorStop(1,'#0000');x.fillStyle=g;x.fillRect(0,0,128,128);mc=new T.CanvasTexture(c);mc.colorSpace=T.SRGBColorSpace;return mc};
export function toon(o={}){const m=new MToonMaterial({side:o.side??T.FrontSide,vertexColors:!!o.vc,transparent:!!o.alpha});m.ignoreVertexColor=false;m.litFactor=C(o.cor??'#fff');m.shadeColorFactor=C(o.sombra??'#8f7fb0').multiply(C(o.cor??'#fff'));if(o.map){m.map=o.map;m.shadeMultiplyTexture=o.map}m.shadingToonyFactor=.93;m.shadingShiftFactor=-.05;m.giEqualizationFactor=.9;m.parametricRimColorFactor=C('#fff').multiplyScalar(o.rim??.16);m.parametricRimFresnelPowerFactor=4;m.parametricRimLiftFactor=.02;m.rimLightingMixFactor=1;if(o.metal){m.matcapTexture=matcap();m.matcapFactor=C(o.metal===true?'#a89878':o.metal)}m.update(0);return m}
export function contorno(geo,w=.0022,cor='#2a1c2e'){let g=geo.clone();for(const k of Object.keys(g.attributes))if(k!='position')g.deleteAttribute(k);g=mergeVertices(g,1e-4);g.computeVertexNormals();const m=new MToonMaterial({side:T.BackSide});m.isOutline=true;m.outlineWidthMode='worldCoordinates';m.outlineWidthFactor=w;m.outlineColorFactor=C(cor);m.outlineLightingMixFactor=0;m.update(0);return new T.Mesh(g,m)}
let mPano,mMetal,mLuz,mAco;
// Junta várias formas numa peça só: pano, metal e luz (3 desenhos por peça)
export class Peca{constructor(){this.g={pano:[],metal:[],luz:[],aco:[],forro:[]}}
 add(tipo,geo,cor,pos,rot,esc){let g=geo.index?geo.toNonIndexed():geo.clone();g.deleteAttribute('uv');if(!g.attributes.normal)g.computeVertexNormals();
  const n=g.attributes.position.count,a=new Float32Array(n*3),p=g.attributes.position,c=C('#fff');if(typeof cor!='function'){const k=C(cor);cor=()=>k}for(let i=0;i<n;i++){c.copy(cor(p.getX(i),p.getY(i),p.getZ(i),i));a.set([c.r,c.g,c.b],i*3)}g.setAttribute('color',new T.BufferAttribute(a,3));for(const k of Object.keys(g.attributes))if(!['position','normal','color'].includes(k))g.deleteAttribute(k);g.morphAttributes={};
  const e=Array.isArray(esc)?V(...esc):V(esc??1,esc??1,esc??1),m=new T.Matrix4().compose(V(...(pos||[0,0,0])),new T.Quaternion().setFromEuler(new T.Euler(...(rot||[0,0,0]))),e);g.applyMatrix4(m);
  if(m.determinant()<0){for(const k of['position','normal','color']){const b=g.attributes[k];for(let i=0;i<n;i+=3)for(let q=0;q<3;q++){const t=b.array[i*3+3+q];b.array[i*3+3+q]=b.array[i*3+6+q];b.array[i*3+6+q]=t}}}
  this.g[tipo].push(g);return this}
 pano(...a){return this.add('pano',...a)}metal(...a){return this.add('metal',...a)}luz(...a){return this.add('luz',...a)}aco(...a){return this.add('aco',...a)}/* avesso: nunca leva contorno nem faz sombra */forro(...a){return this.add('forro',...a)}
 par(f){f(1);f(-1);return this}
 fim(w=.0022){mPano??=toon({vc:1});mMetal??=toon({vc:1,metal:true,sombra:'#9a7a98',rim:.3});mAco??=toon({vc:1,metal:'#5a6076',sombra:'#6d6a92',rim:.34});mLuz??=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});const o=new T.Group,s=[];for(const[k,m]of[['pano',mPano],['metal',mMetal],['aco',mAco],['luz',mLuz],['forro',mPano]])if(this.g[k].length){const g=mergeGeometries(this.g[k]);const e=new T.Mesh(g,m);e.userData.peca=k=='forro'?'pano':k;e.userData.forro=k=='forro';o.add(e);if(k!='luz'&&k!='forro')s.push(g)}if(s.length&&w){const e=contorno(s.length>1?mergeGeometries(s):s[0],w);e.userData.peca='contorno';o.add(e)}o.traverse(x=>{x.castShadow=x.isMesh&&!x.material.isOutline&&!x.userData.forro;x.frustumCulled=false});return o}}
// lâmina facetada: perfil [y, x esquerda, x direita], com fio e nervura
export function lamina(P,esp=.012,cores=['#6f88c8','#dfeaff','#ffffff']){const v=[],col=[],A=C(cores[0]),B=C(cores[1]),F=C(cores[2]),y0=P[0][0],y1=P[P.length-1][0];
 const pt=(p,k,s)=>{const[y,l,r]=p,m=(l+r)/2,w=r-l;return k==0?[l,y,0]:k==1?[l+w*.2,y,s*esp*.55]:k==2?[m,y,s*esp]:k==3?[r-w*.2,y,s*esp*.55]:[r,y,0]};
 for(let i=0;i<P.length-1;i++)for(const s of[1,-1])for(let k=0;k<4;k++){const a=pt(P[i],k,s),b=pt(P[i],k+1,s),c=pt(P[i+1],k+1,s),d=pt(P[i+1],k,s),t=s>0?[a,b,c,a,c,d]:[a,c,b,a,d,c];for(const q of t){v.push(...q);const u=(q[1]-y0)/(y1-y0),cc=k==0||k==3?F.clone().lerp(B,.25*(1-u)):A.clone().lerp(B,k==1?.35+u*.5:u*.45);col.push(cc.r,cc.g,cc.b)}}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();const c=C('#fff');return[g,(x,y,z,i)=>c.setRGB(col[i*3],col[i*3+1],col[i*3+2])]}
export function chapa(f,d=.012,b=.004,seg=10){const s=new T.Shape;f(s);const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:1,curveSegments:seg});g.translate(0,0,-d/2);return g}
export const espelhada=(pts)=>s=>{s.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)s.lineTo(...pts[i]);for(let i=pts.length-1;i>=0;i--)s.lineTo(-pts[i][0],pts[i][1])};
export const tubo=(pts,r=.01,seg=24,lados=6,af)=>{const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),seg,r,lados);if(af){const p=g.attributes.position,c=g.parameters.path;for(let i=0;i<=seg;i++){const o=c.getPointAt(i/seg),k=af(i/seg);for(let j=0;j<=lados;j++){const q=i*(lados+1)+j;p.setXYZ(q,o.x+(p.getX(q)-o.x)*k,o.y+(p.getY(q)-o.y)*k,o.z+(p.getZ(q)-o.z)*k)}}g.computeVertexNormals()}return g};
export const gema=(a=.02,b=.03,c=a*.7)=>{const g=new T.OctahedronGeometry(1,0);g.scale(a,b,c);return g};
export const facetas=(cor)=>{const k=C(cor),c=C('#fff');let n=0;return(x,y,z,i)=>{const f=(i/3|0)*7%5/5;return c.copy(k).lerp(C('#fff'),f*.55)}};
let mb;export function halo(cor,t=.3,op=.8){if(!mb){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.25,'#ffffff80');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64);mb=new T.CanvasTexture(c)}const s=new T.Sprite(new T.SpriteMaterial({map:mb,color:cor,blending:T.AdditiveBlending,depthWrite:false,opacity:op,transparent:true}));s.scale.setScalar(t);return s}
// regra do jogo: todo ataque, de qualquer personagem, toca nesta velocidade (Motor.toca e Heroi.golpeia)
export const VEL_ATAQUE=1.5;
// quem é pesado bate um pouco mais devagar que o resto
export const PESADO={kael:.86};
