import * as T from 'three';
import{V,lerp,toon,contorno}from'./base.js';
import{MToonMaterial}from'three-vrm';
// Pano com física simples (verlet): capas, abas de casaco, faixas e laços.
const a=V(),b=V(),c=V(),d=V(),inv=new T.Matrix4;
export class Tecido{
 // osso: onde prende; pontos(u): posição de repouso do corpo; queda(u,v): deslocamento do repouso; cores/mapa
 constructor(h,{osso,pontos,queda,cols=8,lins=10,comp=.6,mapa,forro,colide=['pernas'],vento=1,peso=1,rigidez=.0,alpha,grossura=.0022,atras}){Object.assign(this,{atras,h,osso,cols,lins,vento,peso,rigidez,comp});const N=this.N=cols*lins;this.rep=[];this.p=new Float32Array(N*3);this.o=new Float32Array(N*3);const r=h.rep[osso];
  this.ancora=h.liga(osso,null,[0,0,0]);for(let j=0;j<lins;j++)for(let i=0;i<cols;i++){const u=i/(cols-1),v=j/(lins-1),q=pontos(u),k=queda(u,v);this.rep.push(V(q[0]+k[0],q[1]+k[1],q[2]+k[2]))}
  this.lig=[];const L=(m,n,f)=>this.lig.push([m,n,this.rep[m].distanceTo(this.rep[n]),f]);for(let j=0;j<lins;j++)for(let i=0;i<cols;i++){const k=j*cols+i;if(i<cols-1)L(k,k+1,1);if(j<lins-1)L(k,k+cols,1);if(i<cols-1&&j<lins-1){L(k,k+cols+1,.5);L(k+1,k+cols,.5)}if(j<lins-2)L(k,k+2*cols,.35);if(i<cols-2)L(k,k+2,.35)}
  {const l=this.lig.filter(q=>q[0]>=cols||q[1]>=cols);this.li=Int32Array.from(l.flatMap(q=>[q[0]*3,q[1]*3]));this.lf=Float64Array.from(l.flatMap(q=>[q[2],q[3]]))}
  const g=this.g=new T.BufferGeometry,uv=[],ix=[];for(let j=0;j<lins;j++)for(let i=0;i<cols;i++)uv.push(i/(cols-1),1-j/(lins-1));for(let j=0;j<lins-1;j++)for(let i=0;i<cols-1;i++){const k=j*cols+i;ix.push(k,k+cols,k+1,k+1,k+cols,k+cols+1)}g.setAttribute('position',new T.BufferAttribute(this.p,3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
  const cfg={alphaTest:.5};const m1=toon({map:mapa,side:T.FrontSide,sombra:'#9484bc',rim:.18}),m2=toon({map:forro||mapa,side:T.BackSide,sombra:'#9484bc'});for(const m of[m1,m2]){m.alphaTest=.5;if(alpha){m.transparent=true;m.alphaTest=.02;m.depthWrite=false}m.update(0)}this.malha=new T.Group;this.malha.add(new T.Mesh(g,m1),new T.Mesh(g,m2));
  if(grossura&&!alpha){const m=new MToonMaterial({side:T.BackSide,map:mapa,alphaTest:.5});m.isOutline=true;m.outlineWidthMode='worldCoordinates';m.outlineWidthFactor=grossura;m.outlineColorFactor=new T.Color('#2a1c30');m.outlineLightingMixFactor=0;m.alphaTest=.5;m.update(0);this.malha.add(new T.Mesh(g,m))}
  this.malha.traverse(o=>{o.frustumCulled=false;o.castShadow=o.isMesh&&!o.material.isOutline});h.raiz.add(this.malha);this.caps=caps(h,colide);this.novo=true}
 reinicia(){this.novo=true}
 passo(dt,t){const{h,p,o,N,cols,rep}=this,M=this.ancora.matrixWorld,R=h.raiz;const s=R.matrixWorld.elements[0]?1:1;
  const mundo=k=>a.copy(rep[k]).applyMatrix4(M);
  if(this.novo){for(let k=0;k<N;k++){mundo(k).toArray(p,k*3);o.set(p.subarray(k*3,k*3+3),k*3)}this.w=new Float32Array(p);this.novo=false}
  else p.set(this.w);
  const caps=this.caps.map(q=>q.s?{a:q.s.getWorldPosition(V()),b:q.s.getWorldPosition(V()).add(d.set(0,.001,0)),r:q.r,r2:q.r}:({a:h.o[q.a].getWorldPosition(V()).add(d.set(0,q.ya||0,0)),b:h.o[q.b].getWorldPosition(V()).add(d.set(0,q.yb||0,0)),r:q.r,r2:q.r2??q.r,tr:q.tr}));const tz=new T.Vector3(0,0,-1).transformDirection(M);
  const ar=h.ar??d.set(0,0,0),va=Math.hypot(ar.x,ar.z),solto=1-.86*Math.min(1,va/8);const n=2,hh=dt/n,amort=Math.pow(.965,dt*60/n);for(let e=0;e<n;e++){
   const wx=Math.sin(t*1.3)*.5+Math.sin(t*2.9)*.25,wz=-.7+Math.sin(t*1.1+2)*.35;
   for(let k=cols;k<N;k++){const q=k*3,v=k/N,f=this.vento*(.7+Math.sin(t*3.1+k*.37)*.5)*v;for(let i=0;i<3;i++){const x=p[q+i],fl=va*v*(.55+.45*Math.sin(t*13-(k/cols|0)*.9+(k%cols)*.35)),ac=i==1?-7.5*this.peso+va*v*Math.sin(t*10.3-(k/cols|0)*1.1)*.9:(i==0?wx-ar.x*fl*.22:wz-ar.z*fl*.22)*(i==0||i==2?1:1)*(va>1?1:f);p[q+i]=x+(x-o[q+i])*amort+ac*hh*hh;o[q+i]=x}
    // memória de forma: mantém o caimento desenhado
    const m=mundo(k),g=(this.rigidez+.02)*(1-v*.55)*solto;p[q]+=(m.x-p[q])*g;p[q+1]+=(m.y-p[q+1])*g*.6;p[q+2]+=(m.z-p[q+2])*g}
   for(let k=0;k<cols;k++){mundo(k).toArray(p,k*3)}
   const LI=this.li,LF=this.lf,nl=LF.length/2;
   for(let r=0;r<4;r++){for(let e=0;e<nl;e++){const i=LI[e*2],j=LI[e*2+1],x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2],D=Math.sqrt(x*x+y*y+z*z)||1e-6,fm=i<cols*3,fl=j<cols*3,g=(D-LF[e*2])/D*LF[e*2+1]*(fm||fl?1:.5);if(!fm){p[i]+=x*g;p[i+1]+=y*g;p[i+2]+=z*g}if(!fl){p[j]-=x*g;p[j+1]-=y*g;p[j+2]-=z*g}}
    if(r%2)for(const q of caps){const ax=q.a.x,ay=q.a.y,az=q.a.z,cx=q.b.x-ax,cy=q.b.y-ay,cz=q.b.z-az,L2=cx*cx+cy*cy+cz*cz||1e-6,mr=Math.max(q.r,q.r2);for(let i=cols*3;i<N*3;i+=3){const bx=p[i],by=p[i+1],bz=p[i+2];let u=((bx-ax)*cx+(by-ay)*cy+(bz-az)*cz)/L2;u=u<0?0:u>1?1:u;const X=ax+cx*u,Y=ay+cy*u,Z=az+cz*u,x=bx-X,y=by-Y,z=bz-Z,D2=x*x+y*y+z*z;if(D2>=mr*mr)continue;const R=q.r+(q.r2-q.r)*u,D=Math.sqrt(D2);if(D<R&&q.tr){const s=x*tz.x+y*tz.y+z*tz.z,g=Math.min(.03,-s+Math.sqrt(s*s-D2+R*R));p[i]+=tz.x*g;p[i+1]+=tz.y*g;p[i+2]+=tz.z*g}else if(D<R&&D>1e-5){const k=R/D;p[i]=X+x*k;p[i+1]=Y+y*k;p[i+2]=Z+z*k}}}}
   if(h.saia)for(let k=cols;k<N;k++){const i=k*3;b.set(p[i],p[i+1],p[i+2]);if(h.saia.fora(b)){p[i]=b.x;p[i+1]=b.y;p[i+2]=b.z}}
   if(this.atras!=null){inv.copy(M).invert();for(let k=cols;k<N;k++){const i=k*3,v=(k/cols|0)/this.lins;a.set(p[i],p[i+1],p[i+2]).applyMatrix4(inv);const mx=this.atras+v*.07,u=Math.abs(a.x)>.2?.12:0;if(a.z>mx+u){a.z=lerp(a.z,mx+u,.6);a.applyMatrix4(M);p[i]=a.x;p[i+1]=a.y;p[i+2]=a.z}}}
   const ch=R.position.y+.02;for(let k=cols;k<N;k++)if(p[k*3+1]<ch)p[k*3+1]=ch}
  this.w.set(p);inv.copy(R.matrixWorld).invert();for(let k=0;k<N;k++){a.fromArray(p,k*3).applyMatrix4(inv).toArray(p,k*3)}this.g.attributes.position.needsUpdate=true;this.g.computeVertexNormals()}
}
function caps(h,q){const o=[];if(q.includes('pernas'))for(const s of['left','right'])o.push({a:s+'UpperLeg',b:s+'LowerLeg',r:.115,r2:.085},{a:s+'LowerLeg',b:s+'Foot',r:.085,r2:.065});if(q.includes('tronco'))o.push({a:'hips',b:'spine',r:.15,ya:-.04},{a:'spine',b:'neck',r:.14,r2:.085,yb:-.07});if(q.includes('saia')&&!h.saia)h.vrm.scene.traverse(b=>{if(b.isBone&&/Skirt(Back|Side)(2|\d_end|\d+_end)/.test(b.name))o.push({s:b,r:/end/.test(b.name)?.075:.085})});if(q.includes('quadril'))o.push({a:'hips',b:'spine',r:.14,ya:-.05});if(q.includes('bracos'))for(const s of['left','right'])o.push({a:s+'UpperArm',b:s+'LowerArm',r:.085,r2:.1,tr:1},{a:s+'LowerArm',b:s+'Hand',r:.1,r2:.07,tr:1});return o}
