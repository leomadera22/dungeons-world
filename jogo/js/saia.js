import * as T from 'three';
import{V,clamp,lerp,suave}from'./base.js';
/* Saia de tecido de verdade. A saia sai da malha do corpo e vira um pano em anel: uma grade (ângulo x altura) com física,
   presa na cintura, e uma malha fina que acompanha a grade por curva suave.
   Cada perna empurra o pano sempre para o lado de fora: o "fora" de cada ponto gira junto com a coxa, então se a perna
   sobe a saia sobe por cima dela, e um ponto nunca escolhe o lado errado, por mais rápido que seja o movimento. */
const M=34,K=10,N=M*K,TAU=Math.PI*2,PRESO=2;
const a=V(),b=V(),c=V(),d=V(),q1=new T.Quaternion,q2=new T.Quaternion,inv=new T.Matrix4,mt=new T.Matrix4,qp=V(),es=V();
const catmull=(u,o)=>{const v=u*u,w=v*u;o[0]=-.5*w+v-.5*u;o[1]=1.5*w-2.5*v+1;o[2]=-1.5*w+2*v+.5*u;o[3]=.5*w-.5*v};
export class Saia{
 constructor(h,malha,{corte=1.045,lado=.33,fino=3}={}){this.h=h;this.sm=malha;const g=malha.geometry,P=g.attributes.position,UV=g.attributes.uv,ix=g.index.array,n0=g.groups.length?g.groups[0].count:ix.length;
  // separa os triângulos da saia
  const fica=[],sai=[];for(let i=0;i<n0;i+=3){const t=[ix[i],ix[i+1],ix[i+2]];(t.every(k=>P.getY(k)<corte&&Math.abs(P.getX(k))<lado)?sai:fica).push(t)}
  this.tris=sai;const usados=[...new Set(sai.flat())];this.eixo=[0,-.004];const ang=k=>(Math.atan2(P.getX(k)-this.eixo[0],P.getZ(k)-this.eixo[1])/TAU+1)%1;
  // perfil da saia em cada ângulo, medido na malha original
  const arestas=new Map;for(const t of sai)for(let e=0;e<3;e++){const i=Math.min(t[e],t[(e+1)%3]),j=Math.max(t[e],t[(e+1)%3]);arestas.set(i+'_'+j,[i,j])}
  const perfil=[];for(let m=0;m<M;m++){const u=m/M,l=[];for(const[i,j]of arestas.values()){let x=ang(i)-u,y=ang(j)-u;x-=Math.round(x);y-=Math.round(y);if(Math.abs(x)>.25||Math.abs(y)>.25||x*y>0||x==y)continue;const t=x/(x-y);l.push({i,j,t,p:V(lerp(P.getX(i),P.getX(j),t),lerp(P.getY(i),P.getY(j),t),lerp(P.getZ(i),P.getZ(j),t))})}
   l.sort((x,y)=>y.p.y-x.p.y);const s=[0];for(let k=1;k<l.length;k++)s[k]=s[k-1]+l[k].p.distanceTo(l[k-1].p);perfil.push({l,s,L:s[s.length-1]})}
  const no=(m,v)=>{const f=perfil[m],x=v*f.L;let k=1;while(k<f.l.length-1&&f.s[k]<x)k++;const t=clamp((x-f.s[k-1])/(f.s[k]-f.s[k-1]||1));return{a:f.l[k-1],b:f.l[k],t,p:f.l[k-1].p.clone().lerp(f.l[k].p,t)}};
  this.rep=[];this.pres=[];for(let k=0;k<K;k++)for(let m=0;m<M;m++){const q=no(m,k/(K-1));this.rep.push(q.p);if(k<PRESO)this.pres.push(q)}
  // altura (0 na cintura, 1 na barra) de cada vértice original
  const vv={},sk={};for(const i of usados){const u=ang(i)*M,m=Math.floor(u)%M,f=u-Math.floor(u),va=x=>{const F=perfil[x],y=P.getY(i);let k=1;while(k<F.l.length-1&&F.l[k].p.y>y)k++;const A=F.l[k-1].p.y,B=F.l[k].p.y;return clamp(lerp(F.s[k-1],F.s[k],clamp((A-y)/(A-B||1)))/F.L)};vv[i]=[u,lerp(va(m),va((m+1)%M),f)]}
  const cont={};for(const t of fica)for(const k of t)cont[[P.getX(k),P.getY(k),P.getZ(k)].map(x=>x.toFixed(5))]=1;
  // malha fina: cada triângulo vira fino x fino
  const F=fino,uvs=[],ind=[],mapa=new Map;this.f=[];for(const t of sai){const U=t.map(k=>vv[k][0]),r=U.map(x=>x-Math.round((x-U[0])/M)*M),id=[];for(let i=0;i<=F;i++)for(let j=0;j<=F-i;j++){const w=[(F-i-j)/F,i/F,j/F],ch=t.map((k,e)=>w[e]>1e-6?k+':'+w[e].toFixed(3):'').filter(Boolean).sort().join('|');let v=mapa.get(ch);if(v==null){v=this.f.length;mapa.set(ch,v);const x=w[0]*r[0]+w[1]*r[1]+w[2]*r[2],y=w[0]*vv[t[0]][1]+w[1]*vv[t[1]][1]+w[2]*vv[t[2]][1];this.f.push({t,w,u:x,v:y});uvs.push(t.reduce((s,k,e)=>s+w[e]*UV.getX(k),0),t.reduce((s,k,e)=>s+w[e]*UV.getY(k),0))}id.push(v)}
   const at=(i,j)=>id[i*(F+1)-i*(i-1)/2+j];for(let i=0;i<F;i++)for(let j=0;j<F-i;j++){ind.push(at(i,j),at(i+1,j),at(i,j+1));if(j<F-i-1)ind.push(at(i+1,j),at(i+1,j+1),at(i,j+1))}}
  // pesos da curva suave, prontos
  const nf=this.f.length;this.iw=new Uint16Array(nf*16);this.ww=new Float32Array(nf*16);this.mist=new Float32Array(nf);const cu=[0,0,0,0],cv=[0,0,0,0];this.f.forEach((f,n)=>{const u=((f.u%M)+M)%M,i=Math.floor(u),y=clamp(f.v)*(K-1),k=Math.min(K-2,Math.floor(y));catmull(u-i,cu);catmull(y-k,cv);for(let r=0;r<4;r++)for(let s=0;s<4;s++){let row=k-1+r;const x=n*16+r*4+s;row=clamp(row,0,K-1);this.iw[x]=row*M+(i-1+s+M)%M;this.ww[x]=cv[r]*cu[s]}this.mist[n]=suave(clamp(f.v*(K-1)))});
  this.topo=[...new Set(this.f.flatMap((f,n)=>this.mist[n]<1?f.t:[]))];this.pt=new Map(this.topo.map(k=>[k,V()]));
  // diferença entre a malha original e a curva da grade, para não perder o desenho
  this.dif=new Float32Array(nf*3);const rp=new Float32Array(N*3);this.rep.forEach((q,i)=>q.toArray(rp,i*3));this.f.forEach((f,n)=>{const o=[0,0,0];f.t.forEach((k,e)=>{o[0]+=f.w[e]*P.getX(k);o[1]+=f.w[e]*P.getY(k);o[2]+=f.w[e]*P.getZ(k)});for(let e=0;e<16;e++)for(let x=0;x<3;x++)o[x]-=this.ww[n*16+e]*rp[this.iw[n*16+e]*3+x];const l=Math.hypot(...o),m=l>.012?.012/l:1;for(let x=0;x<3;x++)this.dif[n*3+x]=o[x]*m});
  // tira a saia do corpo
  const novo=fica.flat();g.setIndex(novo);if(g.groups.length)for(const x of g.groups){x.start=0;x.count=novo.length}
  const G=this.g=new T.BufferGeometry;this.fp=new Float32Array(nf*3);this.fn=new Float32Array(nf*3);G.setAttribute('position',new T.BufferAttribute(this.fp,3).setUsage(T.DynamicDrawUsage));G.setAttribute('normal',new T.BufferAttribute(this.fn,3).setUsage(T.DynamicDrawUsage));G.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));G.setIndex(ind);const mats=[].concat(malha.material);if(Array.isArray(malha.material))mats.forEach((_,i)=>G.addGroup(0,ind.length,i));
  this.malha=new T.Mesh(G,malha.material);this.malha.frustumCulled=false;this.malha.castShadow=true;h.raiz.add(this.malha);
  // física
  this.p=new Float32Array(N*3);this.o=new Float32Array(N*3);this.nr=new Float32Array(N*3);this.al=new Float32Array(N*3);this.toca=new Uint8Array(N);this.sc=new Float32Array(N);this.cola=[new Float32Array(N),new Float32Array(N)];this.nx=new Float32Array(N);this.nz=new Float32Array(N);for(let i=0;i<N;i++){const t=(i%M)/M*TAU;this.nx[i]=Math.sin(t);this.nz[i]=Math.cos(t)}
  const L=[];const li=(i,j,puxa,empurra)=>L.push(i,j,this.rep[i].distanceTo(this.rep[j]),puxa,empurra);for(let k=0;k<K;k++)for(let m=0;m<M;m++){const i=k*M+m,r=k*M+(m+1)%M;if(k>=PRESO-1)li(i,r,.8,.45);if(k<K-1){li(i,i+M,1,1);if(k>0){li(i,(k+1)*M+(m+1)%M,.35,.25);li(r,i+M,.35,.25)}}if(k<K-2)li(i,i+2*M,.2,1);if(k<K-3)li(i,i+3*M,.0,.8);if(k>=PRESO){li(i,k*M+(m+2)%M,.1,.3);li(i,k*M+(m+4)%M,0,.12)}}
  {const n=L.length/5,A=this.Lm=new Uint16Array(n*2),B=this.Lf=new Float32Array(n*3);let k=0;for(let i=0;i<n;i++){const[a,b,c,d,e]=L.slice(i*5,i*5+5),fa=a<PRESO*M,fb=b<PRESO*M;if(fa&&fb)continue;const f=fa||fb?1:.5;A[k*2]=a*3;A[k*2+1]=b*3;B[k*3]=c;B[k*3+1]=d*f;B[k*3+2]=e*f;k++}this.nL=k}this.tet=new Float32Array(N);for(let i=M*PRESO;i<N;i++)this.tet[i]=this.rep[i].distanceTo(this.rep[(PRESO-1)*M+i%M]);
  // pernas: raios medidos no corpo
  const r=h.rep;this.pernas=['left','right'].map(s=>({s,c:h.o[s+'UpperLeg'],j:h.o[s+'LowerLeg'],f:h.o[s+'Foot'],co:V(),jo:V(),pe:V(),q:new T.Quaternion,qi:new T.Quaternion,qc:new T.Quaternion,qci:new T.Quaternion,coa:V(),l1:r[s+'UpperLeg'].distanceTo(r[s+'LowerLeg']),l2:r[s+'LowerLeg'].distanceTo(r[s+'Foot'])}));this.novo=true;this.cache=new Map;this.maos=['left','right'].flatMap(s=>[{o:h.o[s+'Hand'],q:h.o[s+'MiddleProximal']||h.o[s+'Hand'],u:.7,r:.062,p:V()},{o:h.o[s+'Hand'],q:h.o[s+'LowerArm'],u:.22,r:.066,p:V()}]);
  const js=h.vrm.springBoneManager;if(js)for(const j of[...js.joints])if(/Skirt/.test(j.bone.name))js.deleteJoint(j);this.quad=h.o.hips;this.quadRep=r.hips.clone()}
 reinicia(){this.novo=true}
 // vértice original já deformado pelo esqueleto, no mundo
 pele(k,o){let v=this.cache.get(k);if(!v)this.cache.set(k,v={p:V(),n:-1});if(v.n!=this.qn){v.n=this.qn;this.sm.getVertexPosition(k,v.p).applyMatrix4(this.sm.matrixWorld)}return o.copy(v.p)}
 passo(dt,t){this.qn=(this.qn||0)+1;const{h,p,o,al,Lm,Lf,nL,nx,nz}=this,FX=PRESO*M*3,R=h.raiz;const Q=this.quad;
  // quadril: do repouso do modelo para o mundo
  mt.copy(Q.matrixWorld);Q.getWorldQuaternion(q1);Q.getWorldPosition(qp);const mundo=(r,out)=>out.copy(r).sub(this.r0).applyQuaternion(q1).add(qp);this.r0??=(()=>{const x=this.quadRep;return V(-x.x,x.y,-x.z)})();
  for(let i=0;i<N;i++){mundo(this.rep[i],a);al[i*3]=a.x;al[i*3+1]=a.y;al[i*3+2]=a.z}
  // cintura presa na pele de verdade
  for(let i=0;i<PRESO*M;i++){const q=this.pres[i],e=(x,out)=>{this.pele(x.i,out);this.pele(x.j,b);return out.lerp(b,x.t)};e(q.a,a);e(q.b,c);a.lerp(c,q.t);al[i*3]=a.x;al[i*3+1]=a.y;al[i*3+2]=a.z}
  for(const c of this.maos){c.o.getWorldPosition(c.p);c.p.lerp(c.q.getWorldPosition(a),c.u)}
  // pernas neste quadro
  for(const l of this.pernas){l.c.getWorldPosition(l.co);l.j.getWorldPosition(l.jo);l.f.getWorldPosition(l.pe);q2.copy(q1).invert();a.copy(l.jo).sub(l.co).normalize().applyQuaternion(q2);l.nq??=new T.Quaternion;l.nq.setFromUnitVectors(c.set(0,-1,0),a);l.nq.premultiply(q1);a.copy(l.pe).sub(l.jo).normalize().applyQuaternion(q2);l.nc??=new T.Quaternion;b.copy(l.jo).sub(l.co).normalize().applyQuaternion(q2);l.nc.setFromUnitVectors(b,a).multiply(q2.setFromUnitVectors(c,b)).premultiply(q1)}
  if(this.novo||!this.ant||qp.distanceTo(this.ant)>1.2){p.set(al);o.set(al);this.novo=false;for(const w of this.cola)w.fill(0);for(const l of this.pernas){l.uq=l.uco=null;l.aq=l.nq.clone();l.aqc=l.nc.clone();l.aco=l.co.clone();l.ajo=l.jo.clone();l.ape=l.pe.clone()}(this.ant??=V()).copy(qp);(this.antq??=new T.Quaternion).copy(q1);this.alA=al.slice();this.desenha();return}
  // acompanha boa parte do deslocamento e do giro do corpo: sobra só o atraso bonito
  {const kd=.86,kg=.72;q2.copy(this.antq).invert().premultiply(q1);const qg=new T.Quaternion().slerp(q2,kg),dx=(qp.x-this.ant.x)*kd,dy=(qp.y-this.ant.y)*.95,dz=(qp.z-this.ant.z)*kd;for(const X of[p,o])for(let i=PRESO*M;i<N;i++){const j=i*3;a.set(X[j]-this.ant.x,X[j+1]-this.ant.y,X[j+2]-this.ant.z).applyQuaternion(qg);X[j]=a.x+this.ant.x+dx;X[j+1]=a.y+this.ant.y+dy;X[j+2]=a.z+this.ant.z+dz}}
  const n=Math.max(1,Math.min(3,Math.ceil(dt*85))),hh=dt/n,am=Math.pow(.93,dt*60/n),ar=h.ar,va=ar?Math.min(9,Math.hypot(ar.x,ar.z)):0;
  for(let e=1;e<=n;e++){const f=e/n;
   for(let i=PRESO*M;i<N;i++){const j=i*3,v=(i/M|0)/(K-1),ond=Math.sin(t*9.5-v*4+(i%M)*.5)*.5+.5,w=v*(va*(.25+.45*ond));const ax=(ar?-ar.x*.2:0)*w+Math.sin(t*1.4+i%M*.2)*.35*v,az=(ar?-ar.z*.2:0)*w+Math.cos(t*1.1+i%M*.16)*.3*v,ay=-9.4+w*.3;
    const x=p[j],y=p[j+1],z=p[j+2],g=.055*(1-v)*(1-v)+.012+(this.toca[i]?0:Math.min(.11,Math.max(0,y-al[j+1]-.05)*.9));p[j]=x+(x-o[j])*am+ax*hh*hh+(al[j]-x)*g;p[j+1]=y+(y-o[j+1])*am+ay*hh*hh+(al[j+1]-y)*g*.8;p[j+2]=z+(z-o[j+2])*am+az*hh*hh+(al[j+2]-z)*g;o[j]=x;o[j+1]=y;o[j+2]=z}
   for(let j=0;j<PRESO*M*3;j++)p[j]=lerp(this.alA[j],al[j],f);
   for(const l of this.pernas){l.fq=l.aq.clone().slerp(l.nq,f);l.fqc=l.aqc.clone().slerp(l.nc,f);l.fco=l.aco.clone().lerp(l.co,f);l.fjo=l.ajo.clone().lerp(l.jo,f)}
   // a perna carrega o pano que está encostado nela: ele sobe esticado por cima da coxa em vez de embolar
   for(const[z,l]of this.pernas.entries()){const q=(l.dq??=new T.Quaternion).copy(l.uq??l.aq).invert().premultiply(l.fq),cx=l.uco??l.aco,w=this.cola[z];for(let i=PRESO*M;i<N;i++)if(w[i]>.01){const j=i*3;for(const X of[p,o]){a.set(X[j]-cx.x,X[j+1]-cx.y,X[j+2]-cx.z).applyQuaternion(q);const g=w[i]*.92;X[j]=lerp(X[j],a.x+l.fco.x,g);X[j+1]=lerp(X[j+1],a.y+l.fco.y,g);X[j+2]=lerp(X[j+2],a.z+l.fco.z,g)}}l.uq=l.fq;l.uco=l.fco}
   this.toca.fill(0);
   for(let r=0;r<4;r++){for(let s=0;s<nL;s++){const i=Lm[s*2],j=Lm[s*2+1],x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2],D=Math.sqrt(x*x+y*y+z*z)+1e-9,df=D-Lf[s*3],g=df/D*(df>0?Lf[s*3+1]:Lf[s*3+2]);if(i>=FX){p[i]+=x*g;p[i+1]+=y*g;p[i+2]+=z*g}if(j>=FX){p[j]-=x*g;p[j+1]-=y*g;p[j+2]-=z*g}}
    for(let i=PRESO*M;i<N;i++){const j=i*3,m=((PRESO-1)*M+i%M)*3,x=p[j]-p[m],y=p[j+1]-p[m+1],z=p[j+2]-p[m+2],D=Math.sqrt(x*x+y*y+z*z),X=this.tet[i]*1.04,Y=this.tet[i]*.86,Z=D>X?X:D<Y?D+(Y-D)*.6:0;if(Z){const g=Z/(D||1e-6);p[j]=p[m]+x*g;p[j+1]=p[m+1]+y*g;p[j+2]=p[m+2]+z*g}}
    this.colide()}
   // atrito: onde encosta na perna, o pano vai com ela
   for(let i=PRESO*M;i<N;i++)if(this.toca[i]){const j=i*3;for(let x=0;x<3;x++)o[j+x]+=(p[j+x]-o[j+x])*.12}
   for(let z=0;z<2;z++){const w=this.cola[z];for(let i=PRESO*M;i<N;i++)w[i]=lerp(w[i],this.toca[i]&(1<<z)?1:0,this.toca[i]&(1<<z)?.5:.22)}
   const ch=R.position.y+.02;for(let i=PRESO*M;i<N;i++)if(p[i*3+1]<ch)p[i*3+1]=ch}
  this.ant.copy(qp);this.antq.copy(q1);this.alA.set(al);for(const l of this.pernas){l.aq.copy(l.nq);l.aqc.copy(l.nc);l.aco.copy(l.co);l.ajo.copy(l.jo);l.ape.copy(l.pe)}
  this.desenha()}
 colide(){const{p,nx,nz}=this;
  // bacia: elipse que segura o pano fora do quadril
  q2.copy(q1).invert();for(let i=M;i<N;i++){const j=i*3;a.set(p[j]-qp.x,p[j+1]-qp.y,p[j+2]-qp.z).applyQuaternion(q2);if(a.y<.1&&a.y>-.13){const k=Math.min(1,(a.y+.13)/.05),rx=.158*k,rz=.112*k,e=Math.hypot(a.x/(rx||1),a.z/(rz||1));if(e<1&&k>.02){const s=1/Math.max(e,.15);a.x*=s;a.z*=s;a.applyQuaternion(q1);p[j]=a.x+qp.x;p[j+1]=a.y+qp.y;p[j+2]=a.z+qp.z}}}
  for(const c of this.maos){const r=c.r,X=c.p;for(let i=PRESO*M;i<N;i++){const j=i*3,x=p[j]-X.x,y=p[j+1]-X.y,z=p[j+2]-X.z,D=x*x+y*y+z*z;if(D<r*r&&D>1e-8){const g=r/Math.sqrt(D)-1;p[j]+=x*g;p[j+1]+=y*g;p[j+2]+=z*g}}}
  for(const l of this.pernas)for(const canela of[0,1]){const q=canela?l.fqc:l.fq,A=canela?l.fjo:l.fco,len=canela?l.l2:l.l1,r1=canela?.072:.104,r2=canela?.06:.08;q2.copy(q).invert();
   const m=q2,x_=1-2*(m.y*m.y+m.z*m.z),xy=2*(m.x*m.y-m.z*m.w),xz=2*(m.x*m.z+m.y*m.w),yx=2*(m.x*m.y+m.z*m.w),yy=1-2*(m.x*m.x+m.z*m.z),yz=2*(m.y*m.z-m.x*m.w),zx=2*(m.x*m.z-m.y*m.w),zy=2*(m.y*m.z+m.x*m.w),zz=1-2*(m.x*m.x+m.y*m.y);
   for(let i=M;i<N;i++){const j=i*3,X=p[j]-A.x,Y=p[j+1]-A.y,Z=p[j+2]-A.z,y=yx*X+yy*Y+yz*Z,s=-y/len;if(!canela)this.sc[i]=s;if(s<-.12||s>1.2)continue;const tras=nz[i]>.3;if(canela&&this.sc[i]<1&&!tras)continue;const x=x_*X+xy*Y+xz*Z,z=zx*X+zy*Y+zz*Z;let r=lerp(r1,r2,clamp(s));if(s<0)r*=Math.sqrt(1-(s/.12)**2);else if(s>1)r*=Math.sqrt(1-((s-1)/.2)**2);const ax=nx[i],az=nz[i],al=x*ax+z*az,la=x*az-z*ax;if(Math.abs(la)>=r||al<(canela?(tras?-.08:-.24):-.34))continue;const pr=Math.sqrt(r*r-la*la);if(al<pr){const g=pr-al,gx=ax*g,gz=az*g;p[j]+=x_*gx+zx*gz;p[j+1]+=xy*gx+zy*gz;p[j+2]+=xz*gx+zz*gz;if(!canela)this.toca[i]|=1<<(l==this.pernas[1])}}}}
 desenha(){const{p,nr,fp,fn,iw,ww,mist,dif}=this,R=this.h.raiz,nf=mist.length;nr.fill(0);
  for(let k=0;k<K;k++)for(let m=0;m<M;m++){const i=(k*M+m)*3,l=(k*M+(m+M-1)%M)*3,r=(k*M+(m+1)%M)*3,u=(Math.max(0,k-1)*M+m)*3,w=(Math.min(K-1,k+1)*M+m)*3,ax=p[r]-p[l],ay=p[r+1]-p[l+1],az=p[r+2]-p[l+2],bx=p[w]-p[u],by=p[w+1]-p[u+1],bz=p[w+2]-p[u+2];let x=by*az-bz*ay,y=bz*ax-bx*az,z=bx*ay-by*ax;const D=Math.hypot(x,y,z)||1;nr[i]=x/D;nr[i+1]=y/D;nr[i+2]=z/D}
  for(const[k,v]of this.pt)this.pele(k,v);inv.copy(R.matrixWorld).invert();const qr=q2.setFromRotationMatrix(inv);
  for(let n=0;n<nf;n++){let x=0,y=0,z=0,X=0,Y=0,Z=0;for(let e=n*16;e<n*16+16;e++){const i=iw[e]*3,w=ww[e];x+=p[i]*w;y+=p[i+1]*w;z+=p[i+2]*w;X+=nr[i]*w;Y+=nr[i+1]*w;Z+=nr[i+2]*w}
   a.set(x,y,z);const j=n*3;b.set(dif[j],dif[j+1],dif[j+2]).applyQuaternion(q1);a.add(b);if(mist[n]<1){const f=this.f[n];c.set(0,0,0);for(let e=0;e<3;e++)if(f.w[e])c.addScaledVector(this.pt.get(f.t[e]),f.w[e]);a.lerpVectors(c,a,mist[n])}
   a.applyMatrix4(inv);fp[j]=a.x;fp[j+1]=a.y;fp[j+2]=a.z;b.set(X,Y,Z).applyQuaternion(qr).normalize();fn[j]=b.x;fn[j+1]=b.y;fn[j+2]=b.z}
  this.g.attributes.position.needsUpdate=true;this.g.attributes.normal.needsUpdate=true}
 // empurra um ponto do mundo para fora da saia (a capa usa isto)
 fora(P,folga=.018){const{p,nr}=this;let m=9,k=-1;a.copy(P).sub(this.ant).applyQuaternion(q2.copy(this.antq).invert());const u=Math.round((Math.atan2(a.x,a.z)/TAU+1)*M);for(let e=-2;e<=2;e++)for(let r=1;r<K;r++){const i=(r*M+(u+e+M)%M)*3,D=(p[i]-P.x)**2+(p[i+1]-P.y)**2+(p[i+2]-P.z)**2;if(D<m){m=D;k=i}}
  if(k<0||m>.03)return false;const s=(P.x-p[k])*nr[k]+(P.y-p[k+1])*nr[k+1]+(P.z-p[k+2])*nr[k+2];if(s>=folga)return false;const g=Math.min(folga-s,.12);P.x+=nr[k]*g;P.y+=nr[k+1]*g;P.z+=nr[k+2]*g;return true}
}
