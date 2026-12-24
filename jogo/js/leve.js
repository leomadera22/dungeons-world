import * as T from 'three';
/* Deixa um personagem leve de desenhar sem mudar a aparência. Cada peça de armadura era um desenho separado, repetido na cor, no
   contorno, na sombra e no brilho. Aqui as peças duras do mesmo material viram uma malha só, presa nos mesmos ossos, e a sombra e o
   recorte do brilho passam a usar uma cópia simples do corpo, que ninguém vê. */
// casa da grade, em metros: a da sombra é o tamanho de um ponto do mapa de sombra; a do vulto pode ser maior, porque ele é só luz
const PASSO=.013,VULTO=.022,F=new Float32Array(1),I=new Uint32Array(F.buffer),um=new T.Matrix4;
const mSombra=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false,fog:false});mSombra.name='sombra';mSombra.userData.sil=1;
const tri=g=>(g.index?g.index.count:g.attributes.position.count)/3;
// junta vértices iguais bit a bit: a placa faz a conta de cada ponto uma vez só, em vez de uma por triângulo
export function indexa(g){if(g.index)return g;const A=Object.values(g.attributes),nm=Object.keys(g.attributes),n=A[0].count,tam=1<<Math.ceil(Math.log2(n*2+2)),tb=new Int32Array(tam).fill(-1),de=[],ix=new Uint32Array(n);
 for(let i=0;i<n;i++){let h=2166136261;for(const a of A){const s=a.itemSize,v=a.array;for(let e=0;e<s;e++){F[0]=v[i*s+e]+0;h=Math.imul(h^I[0],16777619);h^=h>>>13}}let k=(h>>>0)&(tam-1);for(;;){const j=tb[k];if(j<0){tb[k]=de.length;ix[i]=de.length;de.push(i);break}const q=de[j];let ig=true;for(const a of A){const s=a.itemSize,v=a.array;for(let e=0;e<s&&ig;e++)if(v[i*s+e]!==v[q*s+e])ig=false}if(ig){ix[i]=j;break}k=(k+1)&(tam-1)}}
 const o=new T.BufferGeometry;nm.forEach((q,z)=>{const a=A[z],s=a.itemSize,v=new a.array.constructor(de.length*s);for(let i=0;i<de.length;i++)for(let e=0;e<s;e++)v[i*s+e]=a.array[de[i]*s+e];o.setAttribute(q,new T.BufferAttribute(v,s,a.normalized))});o.setIndex(new T.BufferAttribute(de.length>65535?ix:Uint16Array.from(ix),1));return o}
// versão simples: pontos na mesma casa de uma grade viram um, e o triângulo que some não é desenhado. sep separa o que não pode grudar
export function simples(g,passo=PASSO,nomes=['position','normal','skinIndex','skinWeight'],sep){const P=g.attributes.position,n=P.count,mapa=new Map,rep=new Uint32Array(n),de=[],ix=[],G=g.index?.array,tot=g.groups.length?g.groups[0].count:G?G.length:n;
 for(let i=0;i<n;i++){const k=(sep?sep(i):0)*2097152+((Math.round(P.getX(i)/passo)+512&1023)*1048576+(Math.round(P.getY(i)/passo)+256&1023)*1024+(Math.round(P.getZ(i)/passo)+512&1023))*256;let v=mapa.get(k);if(v==null){mapa.set(k,v=de.length);de.push(i)}rep[i]=v}
 const vi=new Set,N=de.length;for(let i=0;i<tot;i+=3){const a=rep[G?G[i]:i],b=rep[G?G[i+1]:i+1],c=rep[G?G[i+2]:i+2];if(a==b||b==c||a==c)continue;const m=Math.min(a,b,c),x=a==m?b:b==m?c:a,y=a==m?c:b==m?a:b,k=(m*N+x)*N+y;if(vi.has(k))continue;vi.add(k);ix.push(a,b,c)}
 const o=new T.BufferGeometry;for(const q of nomes){const a=g.attributes[q];if(!a)continue;const s=a.itemSize,v=new a.array.constructor(N*s);for(let i=0;i<N;i++)for(let e=0;e<s;e++)v[i*s+e]=a.array[de[i]*s+e];o.setAttribute(q,new T.BufferAttribute(v,s,a.normalized))}o.setIndex(ix);return o}
const pele=(g,m,sk,bind)=>{const o=new T.SkinnedMesh(g,m);o.bind(sk,bind);o.frustumCulled=false;o.receiveShadow=false;return o};
export function alivia(h){const cena=h.vrm.scene;cena.updateMatrixWorld(true);
 /* ---------- peças duras ---------- */
 const L=[];(function anda(o){if(o==h.gArma||!o.visible)return;if(o.isMesh&&!o.isSkinnedMesh&&o.userData.peca&&!o.children.length)L.push(o);for(const c of o.children)anda(c)})(cena);
 if(L.length){const ossos=[],de=new Map,G=new Map;for(const m of L){let b=de.get(m.parent);if(b==null){de.set(m.parent,b=ossos.length);ossos.push(m.parent)}const k=m.userData.peca+(m.material.isOutline?Math.round(m.material.outlineWidthFactor*2500):'');(G.get(k)??G.set(k,[]).get(k)).push([m,b])}
  const sk=new T.Skeleton(ossos,ossos.map(()=>new T.Matrix4));
  for(const[k,ms]of G){const nomes=k[0]=='c'?['position','normal']:['position','normal','color'],n=ms.reduce((s,[m])=>s+m.geometry.attributes.position.count,0),g=new T.BufferGeometry,si=new Uint16Array(n*4),sw=new Float32Array(n*4),ix=[],D=nomes.map(()=>new Float32Array(n*3));let o=0;
   for(const[m,b]of ms){m.updateMatrix();const q=m.matrix.equals(um)?m.geometry:m.geometry.clone().applyMatrix4(m.matrix),c=q.attributes.position.count;nomes.forEach((e,z)=>D[z].set(q.attributes[e].array,o*3));for(let i=0;i<c;i++){si[(o+i)*4]=b;sw[(o+i)*4]=1}if(q.index)for(const i of q.index.array)ix.push(i+o);o+=c;m.removeFromParent()}
   nomes.forEach((e,z)=>g.setAttribute(e,new T.BufferAttribute(D[z],3)));g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4));if(ix.length)g.setIndex(ix);
   /* material só deste personagem: a aura de um não pinta mais a armadura do outro */const mt=ms[0][0].material.clone();if(mt.isMToonMaterial){mt.isOutline=!!ms[0][0].material.isOutline;mt.update(0)}const e=pele(indexa(g),mt,sk,um);e.name='pecas '+k;cena.add(e);e.castShadow=false;e.userData.semCorpo=1;
   if(k[0]=='c'){const s=pele(simples(e.geometry,PASSO,undefined,i=>e.geometry.attributes.skinIndex.getX(i)),mSombra,sk,um);s.name='sombra pecas';s.castShadow=true;cena.add(s)}}}
 /* ---------- corpo: a sombra e o recorte do brilho usam uma cópia simples ---------- */
 const B=[];cena.traverse(o=>{if(o.isSkinnedMesh&&o.castShadow&&o.visible&&o.material!=mSombra&&tri(o.geometry)>1200&&!Object.keys(o.geometry.morphAttributes).length)B.push(o)});
 for(const o of B){const g=simples(o.geometry),s=pele(g,mSombra,o.skeleton,o.bindMatrix);s.name='sombra '+o.name;s.position.copy(o.position);s.quaternion.copy(o.quaternion);s.scale.copy(o.scale);s.castShadow=true;o.parent.add(s);o.castShadow=false;o.userData.semCorpo=1;o.userData.leve=simples(o.geometry,VULTO);}}
