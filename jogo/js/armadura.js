import * as T from 'three';
import{C,Peca,lerp,clamp,chapa,espelhada,gema,tubo}from'./base.js';
/* Armadura colada: aço que segue o corpo esculpido por baixo. O peitoral tem músculo de verdade, a cintura fecha em lâminas e
   cada peça é medida no corpo e fica presa no osso da parte dela. Aço frio, prata velha nas bordas, couro nas correias;
   vermelho só na fenda do peito, na máscara e no forro. O ombro esquerdo é o do carrasco: grande, com lâminas. */
const PI2=6.28319,acaso=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)},perto=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
export const ACO={escuro:'#10121a',meio:'#363c4f',claro:'#8f99b3',fio:'#b9bab2'};
/* eixo 'y' (tronco e pernas) ou 'x' (braços, com sinal s). em = meio da placa, h = altura, abre = quanto a barra de baixo afasta,
   bojo = barriga, pontas = [[ângulo, quanto desce, largura]], crista = [[ângulo, quanto sai, largura]], ini/fim = arco em radianos */
export const placa=(h,p,o)=>{const{eixo='y',em,h:H,folga=.005,abre=.003,bojo=.002,esp=.004,liso=1,ini=0,fim=PI2,pontas=[],crista=[],cx=0,cy=0,cz=0,lim=.2,tipos=[0,1,2],lado,s=1,R,n=84,sem=1,aco=ACO}=o,vy=eixo=='y',m=v=>h.mede({eixo,em:vy?v:s*v,cx,cy,cz,lim,tipos,lado,alt:.022,n:36}),d0=R?null:m(em+(vy?H/2:-H/2)),d1=R?null:m(em+(vy?-H/2:H/2));
 const le=(d,a)=>{const f=((a/PI2)%1+1)%1*d.length,i=f|0;return lerp(d[i%d.length],d[(i+1)%d.length],f-i)},soma=(L,a)=>L.reduce((q,[b,k,w])=>q+k*Math.max(0,1-perto(a,b)/w),0);
 const VV=[0,.16,.36,.58,.78,.91,1],NV=6,ps=[],col=[],ix=[],E=C(aco.escuro),M=C(aco.meio),L=C(aco.claro),F=C(aco.fio),c=C('#fff');
 for(let i=0;i<=n;i++){const a=ini+(fim-ini)*i/n,po=soma(pontas,a),cr=soma(crista,a),r0=R?R(a,0):le(d0,a),r1=R?R(a,1):le(d1,a),risco=acaso(i%n*3.7+sem*11.3);
  for(let k=0;k<=NV+1;k++){const v=VV[Math.min(NV,k)],fora=k>NV?-esp:0,raio=lerp(r0,r1,v)+folga+abre*v*v+bojo*Math.sin(v*Math.PI)+cr*(.4+.6*v)+fora,ao=-H/2+H*v+po*v*v;
   if(vy)ps.push(cx+Math.sin(a)*raio,em-ao,cz+Math.cos(a)*raio);else ps.push(s*(em+ao),cy+Math.sin(a)*raio,cz+Math.cos(a)*raio);
   // risco de lima por cima do aço escuro, claro na crista e na borda
   const q=acaso(i%n*7.1+sem*5.9);c.copy(E).lerp(M,.1+.62*v+(liso?.12:.55)*(risco-.5));if(q>.9)c.lerp(L,(liso?.12:.42)*Math.sin(v*2.6));c.lerp(L,clamp(cr*22)*.6);if(k>=NV)c.copy(k>NV?E:F).lerp(M,k>NV?.4:.35+.35*risco);if(k==NV-1)c.copy(E);col.push(c.r,c.g,c.b)}}
 const W=NV+2,vira=(vy||s>0)==(fim>ini);for(let i=0;i<n;i++)for(let k=0;k<W-1;k++){const a=i*W+k,b=a+1,e=a+W,f=e+1;vira?ix.push(a,b,e,b,f,e):ix.push(a,e,b,b,e,f)}
 let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('cor',new T.Float32BufferAttribute(col,3));g.setIndex(ix);g=g.toNonIndexed();g.computeVertexNormals();
 // alisa ao longo da volta, sem perder a quina da borda
 {const g2=new T.BufferGeometry;g2.setAttribute('position',new T.Float32BufferAttribute(ps,3));g2.setIndex(ix);g2.computeVertexNormals();const N=g2.attributes.normal,A=g.attributes.normal;for(let i=0;i<ix.length;i++){const k=ix[i]%W;if(k<NV)A.setXYZ(i,N.getX(ix[i]),N.getY(ix[i]),N.getZ(ix[i]))}}
 const q=g.attributes.cor,cc=C('#fff');p.aco(g,(x,y,z,i)=>cc.setRGB(q.getX(i),q.getY(i),q.getZ(i)))};
// pano firme dos dois lados: f(u,v) dá o ponto; de dentro ele mostra o forro. bordas = linhas (u,v) que levam fio de aço
const dobra=(p,f,nu,nv,fora,forro,esp=.004,inv=0)=>{const g=(vira,cor,d)=>{const ps=[],ix=[],q=[];for(let i=0;i<=nu;i++)for(let k=0;k<=nv;k++)q.push(f(i/nu,k/nv));const G=new T.BufferGeometry,W=nv+1;for(let i=0;i<nu;i++)for(let k=0;k<nv;k++){const a=i*W+k,b=a+1,e=a+W,h=e+1;(vira^inv)?ix.push(a,b,e,b,h,e):ix.push(a,e,b,b,e,h)}for(const v of q)ps.push(...v);G.setAttribute('position',new T.Float32BufferAttribute(ps,3));G.setIndex(ix);G.computeVertexNormals();if(d){const P=G.attributes.position,N=G.attributes.normal;for(let i=0;i<P.count;i++)P.setXYZ(i,P.getX(i)+N.getX(i)*d,P.getY(i)+N.getY(i)*d,P.getZ(i)+N.getZ(i)*d)}const uv=q.map((_,i)=>[(i/W|0)/nu,i%W/nv]),I=G.index.array;return p.pano(G,(x,y,z,i)=>cor(...uv[I[i]]))};g(0,fora,0);g(1,forro,esp)};
const espinho=(p,pos,rot,a=.02,b=.09,c=.014)=>p.aco(chapa(espelhada([[0,b],[a*.45,b*.35],[a,0],[a*.5,-b*.22],[0,-b*.3]]),c,.003),(x,y)=>C(ACO.escuro).lerp(C(ACO.claro),clamp(y/b)*.8),pos,rot);
const PRETO='#1b1a20',PRETO2='#0b0a0e',SANGUE='#7a0f20',SANGUE2='#2a040b',COURO='#4a3024',COURO2='#22140f',PRATA='#a3a69f';
const PI=Math.PI,S=x=>{x=clamp(x);return x*x*(3-2*x)},sino=(x,m,w)=>Math.exp(-Math.pow((x-m)/w,2));
const tinta=(t,o=C('#fff'))=>{t=clamp(t);return t<.5?o.set(ACO.escuro).lerp(C(ACO.meio),t*2):o.set(ACO.meio).lerp(C(ACO.claro),t*2-1)};
/* painel: chapa curva com espessura. f(u,v) = ponto; tom(u,v) = 0 escuro, 1 claro; fios = bordas que levam filete de prata */
const painel=(p,{f,nu=40,nv=20,tom=()=>.45,esp=.006,fios=['cima','baixo','lado0','lado1'],r=.0032,tipo='aco',cor,inv=0,dentro='#07070b'})=>{const W=nv+1,P=[],N=[],ix=[];for(let i=0;i<=nu;i++)for(let k=0;k<=nv;k++)P.push(f(i/nu,k/nv));
 for(let i=0;i<nu;i++)for(let k=0;k<nv;k++){const a=i*W+k,b=a+1,c=a+W,d=c+1;inv?ix.push(a,c,b,b,c,d):ix.push(a,b,c,b,d,c)}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(P.flat(),3));g.setIndex(ix);g.computeVertexNormals();const n=g.attributes.normal,co=C('#fff'),pinta=cor??((u,v)=>tinta(tom(u,v),co));
 p[tipo](g,(x,y,z,q)=>{const i=ix[q];return pinta((i/W|0)/nu,(i%W)/nv)});
 // avesso
 const Q=P.map((q,i)=>[q[0]-n.getX(i)*esp,q[1]-n.getY(i)*esp,q[2]-n.getZ(i)*esp]),g2=new T.BufferGeometry,i2=[],sal=n=>{const o=[];for(let i=0;i<n;i+=2)o.push(i);o.push(n);return o},A=sal(nu),D=sal(nv);for(let i=0;i<A.length-1;i++)for(let k=0;k<D.length-1;k++){const a=A[i]*W+D[k],b=A[i]*W+D[k+1],c=A[i+1]*W+D[k],d=A[i+1]*W+D[k+1];inv?i2.push(a,b,c,b,d,c):i2.push(a,c,b,b,c,d)}g2.setAttribute('position',new T.Float32BufferAttribute(Q.flat(),3));g2.setIndex(i2);g2.computeVertexNormals();p.forro(g2,dentro);
 const B={cima:[...Array(nu+1)].map((_,i)=>i*W),baixo:[...Array(nu+1)].map((_,i)=>i*W+nv),lado0:[...Array(W)].map((_,k)=>k),lado1:[...Array(W)].map((_,k)=>nu*W+k)};
 for(const b in B){const L=B[b],M=L.map(i=>P[i].map((x,q)=>(x+Q[i][q])/2));if(fios.includes(b))p.metal(tubo(M,r+esp*.32,Math.min(64,L.length-1),5),PRATA);else p.aco(tubo(M,esp*.52,Math.min(40,L.length-1),4),ACO.escuro)}};
// fita sobre uma superfície: pts = [[x,y,largura]...], s(x,y) = z da superfície
const fita=(pts,s,sobe=.002,n=26)=>{const c=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(q[0],q[1],q[2]))),v=[],ix=[],K=6,W=K+1;for(let i=0;i<=n;i++){const q=c.getPoint(i/n),t=c.getTangent(i/n),l=Math.hypot(t.x,t.y)||1,w=Math.max(0,q.z)/2;for(let j=0;j<=K;j++){const k=1-2*j/K,x=q.x-t.y/l*w*k,y=q.y+t.x/l*w*k;v.push(x,y,s(x,y)+sobe+w*.2*(1-k*k))}}for(let i=0;i<n;i++)for(let k=0;k<K;k++){const a=i*W+k;ix.push(a,a+W,a+1,a+1,a+W,a+W+1)}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(v,3));/* sempre virada para a frente */{let z=0;for(let i=0;i<ix.length;i+=3){const[a,b,d]=[ix[i]*3,ix[i+1]*3,ix[i+2]*3];z+=(v[b]-v[a])*(v[d+1]-v[a+1])-(v[b+1]-v[a+1])*(v[d]-v[a])}if(z<0)for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]]}g.setIndex(ix);g.computeVertexNormals();return g};
const brasa=()=>C('#ff2436').lerp(C('#ffb49a'),.16);
const rebite=(p,q,r=.0055)=>p.metal(new T.SphereGeometry(r,10,8),PRATA,q);
// raio do tronco por ângulo e altura, medido uma vez e lido liso
const tronco=(h,y0,y1)=>{const n=14,L=[];for(let i=0;i<=n;i++){const d=h.mede({em:lerp(y0,y1,i/n),lim:.19,alt:.024});L.push(d.map((x,k)=>(d[(k+35)%36]+2*x+d[(k+1)%36])/4))}const le=(d,a)=>{const f=((a/PI2)%1+1)%1*36,i=f|0;return lerp(d[i%36],d[(i+1)%36],f-i)};return(a,y)=>{const k=clamp((y-y0)/(y1-y0))*n,i=Math.min(n-1,k|0);return lerp(le(L[i],a),le(L[i+1],a),k-i)}};
export function armadura(h){const r=h.rep,up=h.o.upperChest?'upperChest':'chest',n=r.neck.y,q=r.hips.y,R=tronco(h,q+.02,n-.03);
 /* ---------- peitoral: duas placas de músculo, quilha no meio e a barra em V ---------- */
 const musc=(a,y)=>{const s=Math.abs(Math.sin(a))*.15,b=n-.215+.10*s,cima=n-.052-.25*Math.max(0,s-.07);return .015*S((y-b)/.016)*S((cima-y)/.05)*S((.150-s)/.05)*(1-.35*S((y-b)/.13))+.010*Math.pow(clamp(1-s/.030),1.2)*S((n-.05-y)/.04)},
  peito=(a,y)=>{const d=R(a,y)+.012+musc(a,y);return[Math.sin(a)*d,y,Math.cos(a)*d]};
 {const p=new Peca,A=1.42,f=(u,v)=>{const a=lerp(-A,A,u),k=Math.abs(a)/A,alto=n-.040-.030*S(1-k*2.2)-.075*Math.pow(clamp((k-.55)/.45),1.6),baixo=n-.236-.040*Math.pow(1-k,1.6)+.030*Math.sin(k*PI)+.012*k;return peito(a,lerp(alto,baixo,v))};
  const tom=(u,v)=>{const a=lerp(-A,A,u),y=f(u,v)[1],m=musc(a,y),dm=(musc(a,y+.010)-musc(a,y-.010))/.02;const s=Math.abs(Math.sin(a))*.15;return .34+m*11-clamp(dm*1.6)*.55+.22*sino(y,n-.206+.10*s,.006)*S((.15-s)/.04)+.22*sino(s,0,.006)-.20*S((s-.09)/.06)-.20*sino(v,1,.10)};
  painel(p,{f,nu:60,nv:32,tom,esp:.007,r:.0030});
  // filete gravado por cima do músculo
  for(const s of[1,-1]){const L=[];for(let i=0;i<=14;i++){const t=i/14,a=s*lerp(.16,1.22,t),y=n-.076-.012*Math.sin(t*PI)-.030*t*t;const w=peito(a,y);L.push([w[0]*1.012,w[1],w[2]*1.012+.001])}p.metal(tubo(L,.0022,40,5),PRATA);for(const[a,y]of[[1.24,n-.135],[1.27,n-.185]]){const w=peito(s*a,y);rebite(p,[w[0]*1.03,w[1],w[2]*1.03])}}
  h.veste(up,p,.0015);
  // a fenda: nasce na quilha e racha os dois lados
  const z=(x,y)=>{const a=Math.atan2(x,.15);return peito(a,y)[2]*1.0+.0005},e=new Peca,c=n-.158,lin=(P,k=.0022)=>e.luz(fita(P,z,k),brasa);
  lin([[.001,c+.088,0],[-.003,c+.052,.007],[.005,c+.022,.013],[-.004,c-.010,.019],[.003,c-.045,.012],[-.001,c-.092,0]]);
  lin([[.003,c+.018,.007],[.024,c+.030,.0055],[.040,c+.024,.004],[.066,c+.046,0]]);lin([[-.003,c+.004,.007],[-.022,c-.006,.005],[-.040,c+.008,.0035],[-.058,c+.002,0]]);lin([[.002,c-.026,.006],[.020,c-.040,.004],[.034,c-.036,0]]);lin([[-.003,c+.040,.005],[-.018,c+.054,.003],[-.026,c+.070,0]]);h.veste(up,e,0)}
 /* ---------- costas: trapézio e grande dorsal, com a espinha de prata ---------- */
 {const p=new Peca,A=1.36,rel=(a,y)=>{const s=Math.abs(Math.sin(a))*.15;return .012*S((y-(n-.250+.28*s))/.07)*S((n-.035-y)/.07)*S((.150-s)/.04)-.005*sino(s,0,.012)},pt=(a,y)=>{const d=R(PI+a,y)+.012+rel(a,y);return[Math.sin(PI+a)*d,y,Math.cos(PI+a)*d]},
  f=(u,v)=>{const a=lerp(-A,A,u),k=Math.abs(a)/A;return pt(a,lerp(n-.034-.07*Math.pow(clamp((k-.5)/.5),1.6),n-.255-.035*(1-k)+.02*Math.sin(k*PI),v))},tom=(u,v)=>{const a=lerp(-A,A,u),y=f(u,v)[1],dm=(rel(a,y+.012)-rel(a,y-.012))/.024;return .28+rel(a,y)*15-clamp(dm)*.5+clamp(-dm)*.2-.2*sino(v,1,.1)};
  painel(p,{f,nu:44,nv:22,tom,esp:.007,r:.0030});for(let i=0;i<6;i++){const y=n-.075-i*.036,w=pt(0,y);p.metal(chapa(espelhada([[0,.020],[.013,.006],[.008,-.008],[0,-.024]]),.010,.003),(x,yy)=>C(PRATA).multiplyScalar(.75+yy*9),[w[0],w[1],w[2]-.004],[.18,PI,0],1-i*.05)}h.veste(up,p,.0014)}
 /* ---------- correias de couro dos lados ---------- */
 {const p=new Peca;for(const s of[1,-1])for(const y of[n-.150,n-.196]){const f=(u,v)=>{const a=s*lerp(1.22,2.0,u),yy=y+(v-.5)*.024-.01*u,d=R(a,yy)+.021+.004*Math.sin(u*PI);return[Math.sin(a)*d,yy,Math.cos(a)*d]};painel(p,{f,nu:16,nv:3,esp:.005,tipo:'pano',cor:(u,v)=>C(COURO).lerp(C(COURO2),Math.abs(v-.5)*1.5),fios:[],inv:s<0,dentro:COURO2});const w=f(.34,.5),a=s*lerp(1.22,2,.34);const t=new T.TorusGeometry(.015,.0032,6,4,PI2);t.rotateZ(PI/4);p.metal(t,PRATA,[w[0]*1.03,w[1],w[2]*1.03],[0,a,0])}h.veste(up,p,.0012)}
 /* ---------- abdômen: lâminas que fecham na cintura ---------- */
 {const b=h.o.spine?'spine':'chest',p=new Peca,L=5,y0=n-.262,y1=q+.105;for(let i=L-1;i>=0;i--){const y=lerp(y0,y1,i/(L-1)),al=.052,f=(u,v)=>{const a=lerp(-PI,PI,u),k=Math.abs(a)/PI,s=Math.abs(Math.sin(a))*.13,yy=y+al/2-al*v-.026*Math.pow(1-clamp(k*2.6),1.3)*v-.012*Math.pow(clamp(k*2.2-1.2),2)*v,d=R(a,yy)+.008-i*.0007+.004*v+.006*Math.pow(clamp(1-Math.abs(s-.036)/.034),.7)*(Math.cos(a)>0?1:0);return[Math.sin(a)*d,yy,Math.cos(a)*d]};
   painel(p,{f,nu:52,nv:5,esp:.004,r:.0016,fios:['baixo'],tom:(u,v)=>{const a=Math.abs(lerp(-PI,PI,u)),s=Math.abs(Math.sin(a))*.13,fr=Math.cos(a)>0?1:0;return .10+.34*v+fr*.26*Math.pow(clamp(1-Math.abs(s-.036)/.034),.8)-fr*.22*sino(s,0,.007)-.18*S((s-.09)/.04)}})}h.veste(b,p,.0012)}
 pernas(h);bracos(h);ombro(h,1,1.0,4);ombro(h,-1,.74,3);gorjal(h,up);mascara(h)}
/* ---------- gorjal de aço e a gola de pano atrás da cabeça ---------- */
function gorjal(h,up){const n=h.rep.neck,p=new Peca;
 for(const[y0,y1,d0,d1,i]of[[-.050,.004,.122,.092,0],[-.016,.052,.090,.083,1]]){const f=(u,v)=>{const a=lerp(-PI,PI,u),c=Math.cos(a),y=lerp(y1,y0,v)-(i?.012:.034)*Math.pow(Math.max(0,c),2)*(i?1:v)+(i?.016*Math.max(0,-c)*(1-v):0),d=lerp(d1,d0,Math.pow(v,1.4))*(1+.16*Math.abs(Math.sin(a))*(1-i*.6));return[Math.sin(a)*d,n.y+y,n.z+.002+c*d*.92]};painel(p,{f,nu:44,nv:6,esp:.005,r:.0026,fios:['cima','baixo'],tom:(u,v)=>.62-.42*v+.22*sino(u,.5,.03)})}
 const g=(u,v)=>{const a=lerp(1.62,PI2-1.62,u),k=Math.sin((u)*PI),d=lerp(.112,.150+.012*Math.sin(u*40),v);return[Math.sin(a)*d*1.02,n.y-.030+v*(.055+.075*Math.pow(k,.7))+.007*v*Math.sin(u*53),n.z-.004+Math.cos(a)*d*.95]};
 painel(p,{f:g,nu:48,nv:6,esp:.005,tipo:'pano',cor:(u,v)=>C(PRETO).lerp(C(PRETO2),.6-.5*v),fios:[],inv:1,dentro:SANGUE});p.pano(tubo(Array.from({length:61},(_,i)=>g(i/60,1)),.0036,120,5),COURO);h.veste(up,p,.0014)}
/* ---------- ombreiras: presas no ombro, seguem metade do giro do braço (h.ombros, em heroi.js) ---------- */
function ombro(h,s,g,L){const N=s>0?'left':'right',o=h.rep[N+'UpperArm'],p=new Peca,ang=1.95;
 // t: volta do eixo do braço, 0 em cima, + para a frente; x: para fora
 const pt=(t,x,d)=>[s*x*1,Math.cos(t)*d,Math.sin(t)*d*1.02];
 for(let i=L-1;i>=0;i--){const x0=(i?-.004+i*.047:-.062)*g,x1=(i?.082+i*.047:.090)*g,m=(i?.122-.011*i:.128)*g,f=(u,v)=>{const t=lerp(-ang,ang,u)*(1-.07*i),k=Math.abs(t)/ang,pico=Math.pow(1-clamp(k*1.5),1.4),x=lerp(x0,x1+.026*g*pico-.030*g*k*k,v),cup=i?1-.05*(1-v):lerp(.70,1,S(v*1.5)),d=m*cup*(1+.07*Math.pow(1-clamp(k*3.2),1.2))+.007*g*v;return pt(t,x,d)};
  painel(p,{f,nu:36,nv:i?6:12,esp:.007,r:.0030,fios:i?['baixo']:['baixo','cima'],inv:s>0,tom:(u,v)=>{const k=Math.abs(u-.5)*2;return .22+.30*v+.42*sino(k,0,.10)-.26*S((k-.45)/.5)+.10*Math.sin(u*47+i*9)*Math.sin(v*11+u*20)-.25*sino(v,1,.10)+(i?0:.1*sino(k,.36,.05))}});
  for(const t of[-.95,.95]){const w=f(.5+t/ang/2,.80);rebite(p,[w[0],w[1]*1.03,w[2]*1.03],.0055*g)}}
 if(s>0){// aba que protege o pescoço
  const f=(u,v)=>{const t=lerp(-1.05,1.15,u),k=Math.sin(u*PI),pt_=1-Math.abs(u-.44)/(u<.44?.44:.56),d=.098+v*(.010+.066*Math.pow(pt_,1.1)),x=-.050-.024*v*k+.010*(1-k);return pt(t,x,d)};painel(p,{f,nu:36,nv:10,esp:.007,r:.0030,dentro:'#262b39',inv:1,fios:['baixo','lado0','lado1'],tom:(u,v)=>.24+.46*v*Math.sin(u*PI)+.18*sino(u,.5,.05)});
  // três lâminas de machado em cima, a do meio partida
  for(const[x,b,a,rx,q]of[[-.004,.150,.021,-.50,0],[.052,.112,.020,-.78,1],[.104,.112,.016,-1.05,0]]){const c=chapa(sh=>{const P=q?[[-a,-.02],[-a*.92,b*.28],[-a*.5,b*.62],[-a*.05,b*.50],[a*.35,b*.70],[a*.8,b*.22],[a,-.02]]:[[-a,-.02],[-a*1.05,b*.25],[-a*.2,b],[a*.75,b*.38],[a,-.02]];P.forEach((w,i)=>i?sh.lineTo(...w):sh.moveTo(...w))},.007,.0045);p.aco(c,(X,Y)=>tinta(.25+clamp(Y/b)*.75),[x,.122-(x>.02?.006:0),0],[0,0,rx*.55])}}
 else{const f=(u,v)=>{const t=lerp(-.55,.55,u),k=Math.sin(u*PI);return pt(t,-.046*g-.012*v*k,(.092+v*.034*k)*g)};painel(p,{f,nu:18,nv:5,esp:.006,r:.0028,inv:0,fios:['baixo','lado0','lado1'],tom:(u,v)=>.3+.4*v})}
 // correia que prende a ombreira no peito
 const piv=new T.Group,osso=h.o[N+'Shoulder']?N+'Shoulder':h.o.upperChest?'upperChest':'chest',B=h.rep[osso],G=p.fim(.0016);G.rotation.y=PI;piv.position.set(-(o.x-B.x),o.y-B.y,-(o.z-B.z));piv.add(G);h.o[osso].add(piv);(h.ombros??=[]).push({g:piv,b:h.o[N+'UpperArm'],k:.52})}
/* ---------- máscara: cobre o rosto todo. Sem boca, sem expressão; só as duas frestas e a mesma rachadura do peito ---------- */
function mascara(h){const c=h.rep.head,TB=[[-.118,.080,.018],[-.085,.095,.044],[-.045,.108,.068],[0,.119,.088],[.030,.124,.097],[.058,.126,.102],[.092,.122,.104],[.125,.106,.098],[.165,.084,.086]],le=(y,k)=>{let i=0;while(i<TB.length-2&&y>TB[i+1][0])i++;const a=TB[i],b=TB[i+1];return lerp(a[k],b[k],S((y-a[0])/(b[0]-a[0])))},ZC=.004;
 // relevo: uma quilha só, da testa ao queixo, a testeira em V e a órbita funda; nada que lembre nariz ou boca
 const fresta=x=>.044+.33*(x-.018),rel=(x,y)=>{const s=Math.abs(x),f=fresta(s),e=(y-f)/.012;return .015*Math.pow(clamp(1-s/.042),1.25)*(1-S((y-.085)/.05))-.0075*Math.exp(-e*e)*S((s-.006)/.012)*(1-S((s-.078)/.012))+.0062*S((y-f-.010)/.006)*(1-.6*S((y-f-.016)/.07))*(1-S((s-.090)/.008))-.0035*S((f-.030-.55*s-y)/.004)*S((s-.012)/.012)};
 const X=y=>le(y,2),sup=(t,y)=>{const w=X(y),x=Math.sin(t)*w,co=Math.max(0,Math.cos(t));return[x,y,ZC+(le(y,1)-ZC)*Math.pow(co,.80)+rel(x,y)*co]},z=(x,y)=>{const k=clamp(x/X(y),-.995,.995);return sup(Math.asin(k),y)[2]};
 const p=new Peca,A=1.46,f=(u,v)=>{const t=lerp(-A,A,u),k=Math.abs(t)/A,y=lerp(.150-.022*Math.pow(k,3),-.116+.118*Math.pow(k,1.25),v);const w=sup(t,y);return[w[0],c.y+w[1],c.z+w[2]]};
 painel(p,{f,nu:76,nv:70,esp:.004,r:.0022,tom:(u,v)=>{const w=f(u,v),x=w[0],y=w[1]-c.y,s=Math.abs(x),d=rel(x,y),gy=(rel(x,y+.004)-rel(x,y-.004))/.008;return .46+d*9+clamp(-gy)*.35-clamp(gy)*.45+.34*sino(s,0,.0035)+.20*sino(y,fresta(s)+.017,.003)*(1-S((s-.08)/.01))-.24*S((s-.045)/.05)-.14*S((-.01-y)/.09)-.30*sino(y-fresta(s),0,.013)*(1-S((s-.08)/.01))}});
 const pz=(x,y)=>c.z+z(x,y-c.y),F=(q,P,cor,k,n)=>q(fita(P.map(([x,y,w])=>[x,c.y+y,w]),pz,k,n),cor);
 const e=new Peca,D=(...a)=>F((g,co)=>p.pano(g,co),...a),B=(...a)=>F((g,co)=>e.luz(g,co),...a),M=(...a)=>F((g,co)=>p.metal(g,co),...a);
 for(const s of[1,-1]){// órbita escura e a fresta acesa
  D([[s*.010,fresta(.010)-.002,.001],[s*.026,fresta(.026),.0150],[s*.054,fresta(.054)+.001,.0170],[s*.084,fresta(.084)+.004,.001]],'#040306',.0016);B([[s*.015,fresta(.015)-.002,.0002],[s*.028,fresta(.028)-.001,.0062],[s*.052,fresta(.052)+.0005,.0082],[s*.080,fresta(.080)+.004,.0002]],(x,y)=>C('#ff1f30').lerp(C('#ffc9b4'),.75*sino(Math.abs(x),.050,.016)),.0042);
  // respiros: três cortes de cada lado, em leque
  for(let i=0;i<3;i++)D([[s*.020,-.030-i*.021,.0005],[s*(.036-i*.003),-.018-i*.019,.0072],[s*(.062-i*.009),.004-i*.020,.0005]],'#040306',.0022,16);
  // lâmina que cobre a orelha e varre para trás
  const lam=chapa(q=>{[[.036,.012],[.020,-.040],[-.012,-.062],[-.034,-.030],[-.052,.030],[-.105,.112],[-.030,.078],[.018,.062]].forEach((v,i)=>i?q.lineTo(...v):q.moveTo(...v))},.007,.0045);p.aco(lam,(x,y)=>tinta(.30+clamp((y+.05)*4)*.55),[s*.112,c.y+.040,c.z+.004],[0,-PI/2+s*.10,0],[1,1,1]);
  p.metal(new T.CylinderGeometry(.0115,.013,.010,18),PRATA,[s*.119,c.y+.052,c.z+.014],[0,0,PI/2]);p.aco(new T.CylinderGeometry(.006,.006,.014,6),ACO.escuro,[s*.119,c.y+.052,c.z+.014],[0,0,PI/2])}
 // testa: filete em V
 M([[-.088,.112,.001],[-.045,.095,.0036],[0,.070,.0052],[.045,.095,.0036],[.088,.112,.001]],PRATA,.0028,40);
 // a rachadura desce da fresta esquerda até a mandíbula
 B([[.050,.050,.0040],[.044,.034,.0052],[.051,.018,.0044],[.041,-.002,.0050],[.046,-.022,.0034],[.034,-.050,0]],brasa,.0038,34);B([[.045,.016,.003],[.057,.010,.0022],[.066,.016,0]],brasa,.0038,10);B([[.039,-.004,.003],[.026,-.012,.002],[.018,-.008,0]],brasa,.0038,10);B([[.048,.062,.003],[.043,.076,.0034],[.047,.090,.0024],[.042,.106,0]],brasa,.0038,16);
 // correia de couro que fecha a máscara atrás da cabeça
 {const cor=(u,v)=>C(COURO).lerp(C(COURO2),Math.abs(v-.5)*1.6),g=(u,v)=>{const a=lerp(1.5,PI2-1.5,u),k=Math.max(0,-Math.cos(a)),b=.121+.003*k;return[Math.sin(a)*b,c.y+.052+.034*k+(v-.5)*.030,c.z+.006+Math.cos(a)*(.176+.004*k)]};painel(p,{f:g,nu:60,nv:3,esp:.006,tipo:'pano',cor,fios:[],inv:1,dentro:COURO2});
  const w=g(.5,.5);p.metal(chapa(q=>{q.moveTo(-.024,-.022);q.lineTo(.024,-.022);q.lineTo(.024,.022);q.lineTo(-.024,.022);q.closePath();const e=new T.Path;e.moveTo(-.015,-.013);e.lineTo(-.015,.013);e.lineTo(.015,.013);e.lineTo(.015,-.013);q.holes.push(e)},.006,.002),PRATA,[w[0],w[1],w[2]-.005]);p.metal(new T.BoxGeometry(.028,.004,.005),PRATA,[w[0]+.004,w[1],w[2]-.008]);for(const u of[.36,.41,.59,.64]){const q=g(u,.5);rebite(p,[q[0]*1.02,q[1],q[2]-.002],.0042)}}
 h.mascara=h.veste('head',p,.0011);h.veste('head',e,0)}
function pernas(h){const r=h.rep;
 /* ---------- pernas ---------- */
 for(const s of[1,-1]){const L=s>0?'left':'right',co=r[L+'UpperLeg'],jo=r[L+'LowerLeg'],pe=r[L+'Foot'],em=(y,a,b)=>{const k=(y-b.y)/(a.y-b.y);return{cx:lerp(b.x,a.x,k),cz:lerp(b.z,a.z,k)}};
  {const p=new Peca;for(let i=2;i>=0;i--){const y=co.y-.135-i*.098;placa(h,p,{em:y,h:.135,...em(y,co,jo),lim:.13,tipos:[2],lado:s,folga:.009-i*.001,abre:.003,bojo:.002,ini:-s*1.0,fim:s*2.5,pontas:[[s*.3,.05,.8],[s*1.7,.02,.6]],crista:[[s*.3,.006,.16]],n:40,sem:30+i+s})}h.veste(L+'UpperLeg',p,.0013)}
  {const p=new Peca;for(let i=3;i>=0;i--){const y=jo.y-.13-i*.082;placa(h,p,{em:y,h:.125,...em(y,jo,pe),lim:.12,tipos:[2,3],lado:s,folga:.008-i*.0006,abre:.003,bojo:.002,ini:-PI,fim:PI,pontas:[[0,.045,.8],[PI,.02,.8]],crista:[[0,.007,.16]],n:44,sem:40+i+s})}
   const e=em(jo.y,jo,pe);placa(h,p,{em:jo.y+.004,h:.115,...e,lim:.12,tipos:[2],lado:s,folga:.012,abre:0,bojo:.010,ini:-1.15,fim:1.15,pontas:[[0,.055,.7]],crista:[[0,.010,.2]],n:30,sem:50+s});espinho(p,[e.cx,jo.y+.05,e.cz+h.raioEm({em:jo.y,...e,lim:.12,tipos:[2],lado:s},0)+.020],[.12,0,0],.015,.040,.007);h.veste(L+'LowerLeg',p,.0013)}
  {const p=new Peca;for(let i=0;i<6;i++){const k=i/5,g=new T.SphereGeometry(1,18,10,0,PI2,0,1.42);g.scale(.056-.013*k*k,.080-.040*k,.052);p.aco(g,(x,y)=>C(ACO.escuro).lerp(C(y<.018?ACO.fio:ACO.meio),y<.018?.75:.75),[pe.x+s*.003,.034-.014*k,pe.z+.026+i*.031],[.30,0,0])}p.aco(new T.ConeGeometry(.032,.085,6),(x,y)=>C(ACO.escuro).lerp(C(ACO.claro),clamp(y*14)),[pe.x+s*.003,.026,pe.z+.212],[1.5,0,0],[1,1,.62]);h.veste(L+'Foot',p,.0012)}
  // correias da coxa
  {const p=new Peca;for(const y of[co.y-.20,co.y-.335]){const o={em:y,...em(y,co,jo),lim:.13,tipos:[2],lado:s};p.pano(h.cinta({...o,h:.024,folga:.013,esp:.006,abre:0}),COURO);const a=s*.95,d=h.raioEm(o,a)+.022,t=new T.TorusGeometry(.0135,.003,6,4);t.rotateZ(PI/4);p.metal(t,PRATA,[o.cx+Math.sin(a)*d,y,o.cz+Math.cos(a)*d],[0,a,0])}h.veste(L+'UpperLeg',p,.0012)}}}
function bracos(h){const r=h.rep;for(const s of[1,-1]){const L=s>0?'left':'right';
/* o corpo está de braços abertos: para cima aqui é para fora depois */
  const om=r[L+'UpperArm'],ct=r[L+'LowerArm'],mo=r[L+'Hand'],X=v=>Math.abs(v.x),C0=(x)=>{const k=clamp((x-X(ct))/(X(mo)-X(ct)));return{cy:lerp(ct.y,mo.y,k),cz:lerp(ct.z,mo.z,k)}};
  {const p=new Peca;
   for(let i=1;i>=0;i--){const x=X(om)+.132+i*.034;placa(h,p,{eixo:'x',s,em:x,h:.044,cy:om.y,cz:om.z,lim:.11,tipos:[0,1],folga:.005,abre:.002,bojo:.001,pontas:[[PI/2,.014,.6]],n:36,sem:75+i+s})}h.veste(L+'UpperArm',p,.0013)}
  {const p=new Peca,x0=X(ct),x1=X(mo);placa(h,p,{eixo:'x',s,em:x0+.010,h:.07,...C0(x0),lim:.11,tipos:[0,1],folga:.009,abre:.001,bojo:.006,pontas:[[PI/2,.02,.6]],crista:[[PI/2,.008,.25]],n:36,sem:80+s});
   for(let i=2;i>=0;i--){const x=x0+.075+i*.040;placa(h,p,{eixo:'x',s,em:x,h:.058,...C0(x),lim:.1,tipos:[0],folga:.006,abre:.003,bojo:.002,pontas:[[PI/2,.020,.6]],crista:[[PI/2,.005,.18]],n:36,sem:84+i+s})}
   // punho da manopla: aço que abre, couro por dentro
   const cc=C0(x1-.05),F=(u,v)=>{const a=u*PI2,d=lerp(.043,.066,v*v)+.016*v*Math.max(0,Math.sin(a))+.004*Math.sin(a*2);return[s*(x1-.105+.075*v+.018*v*Math.max(0,-Math.sin(a))),cc.cy+Math.sin(a)*d,cc.cz+Math.cos(a)*d*.92]};
   dobra(p,s>0?F:(u,v)=>F(1-u,v),36,6,(u,v)=>tinta(.18+.42*v+.16*Math.sin(u*PI2*3)),()=>C(COURO2),.003,1);p.aco(tubo(Array.from({length:37},(_,i)=>F(i/36,1)),.0026,72,5),ACO.fio);p.aco(tubo(Array.from({length:37},(_,i)=>F(i/36,.02)),.0026,72,5),ACO.claro);h.veste(L+'LowerArm',p,.0013)}
  {const d=r[L+'MiddleProximal'],p=new Peca;for(let i=0;i<3;i++)placa(h,p,{eixo:'x',s,em:X(mo)+.018+i*.024,h:.032,cy:mo.y+.004,cz:mo.z+.004,lim:.07,tipos:[0],folga:.004,abre:.002,bojo:.001,ini:.35,fim:PI-.35,pontas:[[PI/2,.008,.7]],n:16,sem:95+i});for(let i=0;i<4;i++)p.aco(gema(.010,.009,.009),ACO.claro,[s*(X(d)+.004),d.y+.012,d.z+.032-i*.022]);h.veste(L+'Hand',p,.001)}}}
