import * as T from 'three';
import{V,C,clamp,lerp}from'./base.js';
import{mergeVertices,mergeGeometries}from'three/addons/utils/BufferGeometryUtils.js';
import{marcaFx}from'./brilho.js';
const PRE={transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor};
const R3=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float r3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/* Aura da foice: a própria forma da arma repetida em camadas, cada uma um pouco mais longe. O ruído sobe e rasga as
   camadas de fora em línguas de fogo sombrio; quando a foice corre, as chamas ficam para trás. */
const ONDA=`float onda(float c){float t=(pos.x-c)*pos.y,u=(pos.z-c)*pos.w;return exp(-pow((c-pos.x)/.075,2.))+step(0.,t)*exp(-t*6.5)*.55+.6*exp(-pow((c-pos.z)/.06,2.))+step(0.,u)*exp(-u*9.)*.25;}`;
// batida dupla de coração: tum-tum, pausa
// sobe rápido e solta devagar; `solta` alonga a queda para a batida pesar mais
const golpe=(x,c,l,s=1)=>Math.exp(-(((x-c)/(x>c?l*s:l))**2)),batida=(x,s)=>Math.max(golpe(x,.12,.06,s),.62*golpe(x,.36,.065,s*1.15));
// bate e anda: por segundo, [parada, lutando]
export const RITMOS=[{id:'pesado',nome:'Pesado',desc:'Batida lenta e funda',bate:[.62,1.2],anda:[.66,1.5],forca:1.25,solta:1.7},{id:'firme',nome:'Firme',desc:'Um coração no ritmo normal',bate:[1.05,2.1],anda:[1.35,3],forca:1,solta:1.1},{id:'furioso',nome:'Furioso',desc:'Coração disparado',bate:[1.6,2.9],anda:[2.1,4.2],forca:.95,solta:1}];
const CAM=12;export class Aura{
 constructor(cena){this.cena=cena;this.f=.3;this.alvo=.3;this.v=V();this.m=new T.ShaderMaterial({...PRE,side:T.DoubleSide,uniforms:{tm:{value:0},f:{value:.3},vel:{value:V()},cor:{value:C('#b45cff')},fora:{value:C('#fff')},atras:{value:0},viva:{value:0},bat:{value:0},pos:{value:new T.Vector4(0,1,1,-1)},base:{value:new T.Matrix4}},vertexShader:`attribute float k;attribute float w;attribute float c;uniform float tm,f,atras,viva,bat;uniform vec4 pos;uniform vec3 vel;varying vec3 q;varying float a,g,o;${R3}
${ONDA}
void main(){o=viva>0.?onda(c):0.;float vv=1.+viva*(.12+.55*bat+1.15*o);vec4 p=modelMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelMatrix)*normal);float s=r3(p.xyz*5.-vec3(0.,tm*3.,0.));float e=k*max(w,min(1.,o*viva));p.xyz+=n*(.003+e*(.022+.040*f)*vv);p.xyz+=(vec3(0.,(.34*f+.12)*vv,0.)-vel*.022)*e*e*(.15+1.5*s);p.x+=sin(tm*6.+p.y*11.+e*4.)*.022*e;p.z+=cos(tm*5.+p.y*9.+e*4.)*.018*e;q=p.xyz;a=k;g=max(w,min(1.,o*viva));vec4 m=viewMatrix*p;gl_Position=projectionMatrix*m;if(atras>0.){vec4 d=projectionMatrix*(m-vec4(0.,0.,atras,0.));gl_Position.z=d.z/d.w*gl_Position.w;}}`,
  fragmentShader:`uniform float tm,f,atras,viva,bat;uniform vec3 cor,fora;varying vec3 q;varying float a,g,o;${R3}
void main(){vec3 s=q*vec3(17.,7.5,17.)-vec3(0.,tm*4.2,0.);float n=r3(s)*.62+r3(s*2.3+4.)*.38;float c=smoothstep(a*.62+.10,a*.62+.26,n);float v=c*pow(1.-a,.75)*g*min(1.3,.2+1.1*f);v*=.10+.62*smoothstep(0.,.3,a);if(atras>0.)v*=mix(.8,.34,smoothstep(.75,1.1,f));v*=mix(1.,.62+.75*bat+.75*min(o,1.3),viva);vec3 k=mix(mix(mix(cor,vec3(1.),.3),cor,smoothstep(0.,.3,a)),fora,smoothstep(.25,.85,a));k=mix(k,mix(fora,vec3(1.,.86,1.),.6),min(.7,o*.6)*viva*(1.-a));gl_FragColor=vec4(k*v*.52,v*mix(.08,.34,a));}`});
  this.ms=new T.ShaderMaterial({...PRE,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:this.m.uniforms,vertexShader:`attribute float c;uniform vec4 pos;varying vec3 l;varying float o;${ONDA}void main(){l=position;o=onda(c);gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.0022,1.);}`,fragmentShader:`uniform float tm,bat,f;uniform vec3 cor,fora;varying vec3 l;varying float o;${R3}void main(){float n=r3(l*vec3(60.,26.,60.)-vec3(0.,tm*2.,0.)),ve=1.-smoothstep(0.,.16,abs(n-.5));float v=min(1.,.45+f)*o*(.30+.75*ve)+bat*(.10+.42*ve)+.05*ve;vec3 k=mix(fora,vec3(1.,.8,1.),clamp(o*.55*ve+bat*.2,0.,.8));gl_FragColor=vec4(k*v*.8,0.);}`})}
 // o coração acelera na luta; a cada batida a energia dá um arranco no caminho
 ritmo(dt,u){const v=this.viva=this.trilha?1:0;u.viva.value=v;if(!v)return;const R=this.rit??RITMOS[0],l=this.calmo?0:clamp((this.f-.72)/.5),dx=dt*(this.calmo?Math.min(.6,R.bate[0]):lerp(...R.bate,l)),x=this.bt=(this.bt??0)+dx,b=batida(x%1,R.solta);this.tum=Math.floor(x-.12)!=Math.floor(x-.12-dx);this.b=b*(this.calmo?.35:R.forca);u.bat.value=this.b;const F=this.fa=(this.fa??0)+dt*(this.calmo?.8:lerp(...R.anda,l))*(.55+1.5*b);u.pos.value.set(.5-.54*Math.cos(F),Math.sin(F)<0?-1:1,.5+.54*Math.cos(F),Math.sin(F)<0?1:-1)}
 // ponto do caminho no espaço da foice (0 = pé do cabo, 1 = ponta da lâmina)
 ponto(c){const t=this.trilha,n=t.length-1,f=clamp(c)*n,i=Math.min(n-1,f|0),q=f-i;return V(lerp(t[i][0],t[i+1][0],q),lerp(t[i][1],t[i+1][1],q),0)}
 veste(h){const a=h.gArma?.children[0];if(!a||a==this.de)return;this.de=a;this.o?.removeFromParent();this.o?.geometry.dispose();a.updateMatrixWorld(true);const inv=a.matrixWorld.clone().invert(),gs=[];a.traverse(x=>{if(!x.isMesh||x.material.isOutline||x.isSprite)return;let g=x.geometry.clone();for(const k of Object.keys(g.attributes))if(k!='position')g.deleteAttribute(k);if(g.index)g=g.toNonIndexed();gs.push(g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,x.matrixWorld)))});if(!gs.length)return;let g=mergeVertices(mergeGeometries(gs),1.5e-3);g.computeVertexNormals();
  const i=new T.InstancedBufferGeometry;i.index=g.index;i.attributes.position=g.attributes.position;i.attributes.normal=g.attributes.normal;const p=g.attributes.position,w=new Float32Array(p.count),cb=h.infoArma?.cabo??.2;for(let j=0;j<p.count;j++){const y=p.getY(j);w[j]=y>.45?1:cb+(1-cb)*clamp((y-.1)/.35)}const tr=h.infoArma?.trilha,cs=new Float32Array(p.count);if(tr){const n=tr.length;for(let j=0;j<p.count;j++){let m=9,b=0;for(let t=0;t<n;t++){const d=Math.hypot(p.getX(j)-tr[t][0],p.getY(j)-tr[t][1]);if(d<m){m=d;b=t}}cs[j]=b/(n-1)}}this.trilha=tr;const ac=new T.BufferAttribute(cs,1);i.setAttribute('c',ac);
  // seiva: luz que corre pela própria foice, por cima dos espinhos
  this.s?.removeFromParent();this.s?.geometry.dispose();this.s=null;if(tr){const G=new T.BufferGeometry;G.setIndex(g.index);G.setAttribute('position',g.attributes.position);G.setAttribute('normal',g.attributes.normal);G.setAttribute('c',ac);this.s=marcaFx(new T.Mesh(G,this.ms));this.s.frustumCulled=false;this.s.renderOrder=3;a.add(this.s)}
  i.setAttribute('w',new T.BufferAttribute(w,1));i.setAttribute('k',new T.InstancedBufferAttribute(Float32Array.from({length:CAM},(_,j)=>j/(CAM-1)*.94),1));i.instanceCount=CAM;this.o=marcaFx(new T.Mesh(i,this.m));this.o.frustumCulled=false;this.o.renderOrder=4;a.add(this.o)}
 passo(h,dt,cor){this.veste(h);if(!this.o)return;const u=this.m.uniforms;u.tm.value+=dt;this.f=lerp(this.f,this.alvo,1-Math.exp(-dt*(this.alvo>this.f?14:3.2)));u.f.value=this.f;this.ritmo(dt,u);u.cor.value.copy(cor);u.atras.value=h.infoArma?.atras||0;h.infoArma?.fora?u.fora.value.set(h.infoArma.fora):u.fora.value.setRGB(cor.r*.46,cor.g*.12,cor.b*.95);const p=V(.3,.8,0).applyMatrix4(this.de.matrixWorld);if(this.p&&dt>1e-4){const v=p.clone().sub(this.p).divideScalar(dt);if(v.length()>14)v.setLength(14);this.v.lerp(v,1-Math.exp(-dt*16))}this.p=p;u.vel.value.copy(this.v)}
}
/* Vultos: uma foto do corpo dela parada no ar, feita de luz, que se desfaz. */
const VF={vertexShader:`#include <common>
#include <skinning_pars_vertex>
varying vec3 n;varying vec3 q;varying vec3 o;void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.);o=w.xyz;vec4 m=viewMatrix*w;q=m.xyz;n=normalize(mat3(viewMatrix)*mat3(modelMatrix)*objectNormal);gl_Position=projectionMatrix*m;}`,
 fragmentShader:`varying vec3 n,q,o;uniform float t;uniform vec3 cor,fu;${R3}
void main(){float f=1.-abs(dot(normalize(n),normalize(-q)));float d=r3(o*vec3(9.,5.,9.)-vec3(0.,t*3.,0.));float v=smoothstep(t*1.1-.15,t*1.1+.15,d)*(1.-t);vec3 c=mix(fu,mix(cor,vec3(1.),.55),pow(f,2.))*(.22+f*.85);gl_FragColor=vec4(c*v,v*.18);}`};
export class Vultos{constructor(cena){this.cena=cena;this.l=[];this.m0=new T.ShaderMaterial({...PRE,...VF,uniforms:{t:{value:0},cor:{value:C('#b45cff')},fu:{value:C('#fff')}}})}
 tira(h,cor,vida=.5,mae){const g=new T.Group,m=mae?this.m0:this.m0.clone(),sks=new Map,lixo=mae?[]:[m];m.uniforms.cor.value.copy(cor);this.tinta?m.uniforms.fu.value.copy(this.tinta).multiplyScalar(.85):m.uniforms.fu.value.setRGB(cor.r*.3,cor.g*.12,cor.b*.75);g.matrixAutoUpdate=false;
  const copia=(x,geo)=>{let o;if(x.isSkinnedMesh){let s=sks.get(x.skeleton);if(!s){x.skeleton.update();s=new T.Skeleton(x.skeleton.bones,x.skeleton.boneInverses);s.boneMatrices.set(x.skeleton.boneMatrices.subarray(0,s.boneMatrices.length));s.computeBoneTexture();s.update=()=>{};sks.set(x.skeleton,s);lixo.push(s)}o=new T.SkinnedMesh(geo,m);o.skeleton=s;o.bindMatrix.copy(x.bindMatrix)}else o=new T.Mesh(geo,m);o.matrixAutoUpdate=false;o.matrix.copy(x.matrixWorld);o.matrixWorldNeedsUpdate=true;o.frustumCulled=false;o.renderOrder=3;g.add(o)};
  h.vrm.scene.traverse(x=>{if(x.isSkinnedMesh&&/SKIN|CLOTH|HAIR/i.test([].concat(x.material)[0].name)&&!/FACE_|EYE/i.test([].concat(x.material)[0].name))copia(x,x.geometry)});
  for(const p of h.panos){const q=p.malha.isMesh?p.malha:p.malha.children[0];if(!q)continue;const G=new T.BufferGeometry,s=q.geometry;G.setAttribute('position',s.attributes.position.clone());G.setAttribute('normal',s.attributes.normal.clone());G.setIndex(s.index);lixo.push(G);copia(q,G)}
  marcaFx(g);this.cena.add(g);this.l.push({g,m,lixo,t:0,vida});return g}
 passo(dt){this.l=this.l.filter(q=>{q.t+=dt;q.m.uniforms.t.value=Math.min(1,q.t/q.vida);if(q.t<q.vida)return true;q.g.removeFromParent();for(const x of q.lixo)x.dispose();return false})}
 limpa(){for(const q of this.l)q.t=9;this.passo(0)}}
