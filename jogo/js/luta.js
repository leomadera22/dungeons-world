/* Regras da luta. Nada aqui sabe se do outro lado tem um boneco ou outra pessoa: cada lado é um Lutador,
   cada ataque é uma área com hora marcada, e julga() diz o que aconteceu. */
/* a esquiva tem três cargas, e cada uma leva dez segundos para voltar. Correr de um lado para o outro com ela é de graça: a carga só sai
   quando a esquiva tira a pessoa de um combo ou quando um golpe ia pegar e passou no vazio. Sem carga ela ainda anda, mas não livra de nada */
export const ESQUIVA={livra:.5,perfeita:.42,folga:.55,respiro:.75,cargas:3,volta:10};
/* quem leva um golpe fica preso: não anda, não defende e não bate, só pode gastar uma esquiva. min = o menor tempo preso;
   dentro de uma sequência dura até o próximo golpe dela poder chegar. forte = jogado longe, tonto = aparado, quebra = guarda quebrada */
export const PRESO={min:.4,forte:.6,tonto:1.5,quebra:1.15,emenda:.34};
// m = movimento de quem bate. Verdade enquanto ainda pode sair mais um corte desta sequência
export const aindaBate=(m,combos)=>{if(!/^golpe/.test(m.nome))return false;const ev=m.m.evs.findLast(e=>/^(corte|impacto)$/.test(e[1])&&!e[2].mudo)?.[0]??0;let ate=ev+.06;for(const k in combos){const i=combos[k].indexOf(m.nome);if(i>=0&&i<combos[k].length-1)ate=Math.max(ate,(m.m.liga??0)+PRESO.emenda)}return m.t<ate};
// defesa: 0 nada, 1 golpe pesado saindo (vermelho), 2 suprema (azul). O número é quanto do dano ainda passa
// (tempo do movimento: a cena está em câmera lenta ali) segundos entre a lâmina cravar no chão e a lua escura estourar: é na hora do estouro que a suprema fere
export const ESTOURO=.1;
export const PASSA=[1,.2,0,.3];
/* 3 = defesa, no F, para todo mundo. Cada pancada gasta fôlego, e um combo inteiro quebra a guarda; o ataque de perto (R)
   e o clique de quem está defendendo quebram na hora. Levantar a guarda em cima da hora (perfeita) não gasta nada e deixa tonto quem bateu.
   abre = até que ângulo ela cobre, contado da frente; suprema = quanto passa de uma ultimate */
export const DEFESA={perfeita:.24,entre:.9,minimo:.3,abre:1.75,volta:.3,descanso:1.2,suprema:.5};
// quanto dano de cada personagem a guarda aguenta antes de quebrar: um pouco menos que o combo do chão dele
export const FOLEGO={morgana:470,kael:400,ronin:320};
// golpe que sai no clique do contra-ataque, e em que ponto ele já começa
export const CONTRA={morgana:['golpe5',.34],kael:['golpedash3',.22],ronin:['golpe5',.21]};
// carga da suprema, de 0 a 1: quanto cada coisa enche. Na luta ela sai cheia e volta a zero; FORCA é quanto ela bate a mais ali
export const CARGA={golpe:.011,fim:.035,perfeita:.07,contra:.05,dor:.05,segundo:.006},FORCA=3;
// segundos até poder usar de novo cada ataque especial
// quanto cada um bate a mais que um corte comum
export const PESO={golpeperto:2,golpelonge:1.6,golpear1:.85,golpear2:.85,golpear3:.85};
// estes quebram a defesa na hora: o ataque de perto (R) e o clique de quem está defendendo
export const ROMPE=new Set(['golpeperto','golpeguarda']);
export const RECARGA={golpeperto:7,golpelonge:5};
export class Lutador{
 constructor(max){this.max=max;this.renova()}
 renova(){this.vida=this.max;this.livre=0;this.levou=0;this.guarda=0;this.energia=0;this.folego=1;this.tf=0;this.esq=ESQUIVA.cargas;this.tq=0;this.deve=this.solto=0;this.pagou=false}
 // aperto = está apanhando: aí a carga sai na hora, e sem carga não tem saída (false). Fora disso ela fica devendo, e só paga em salva()
 foge(aperto){const tem=this.esq>0;if(aperto&&!tem)return false;this.pagou=!!aperto;if(aperto)this.esq--;this.solto=this.livre;this.deve=tem&&!aperto?ESQUIVA.livra:0;if(tem)this.livre=Math.max(this.livre,ESQUIVA.livra);return true}
 // um golpe ia pegar e a esquiva livrou: agora ela custa uma carga, uma vez só
 salva(){if(!(this.deve>0)||this.solto>0||this.esq<1)return false;this.deve=0;this.esq--;return true}
 devolve(){this.esq=Math.min(ESQUIVA.cargas,this.esq+1)}
 // enche a suprema; devolve true no instante em que ela fica pronta
 ganha(q){const a=this.energia;this.energia=Math.min(1,a+q);return a<1&&this.energia>=1}
 get pronta(){return this.energia>=1}
 gasta(){if(!this.pronta)return false;this.energia=0;return true}
 get frac(){return this.vida/this.max}
 get caiu(){return this.vida<=0}
 passo(dt){this.livre=Math.max(0,this.livre-dt);this.deve-=dt;this.solto-=dt;if(this.esq<ESQUIVA.cargas){if((this.tq+=dt)>=ESQUIVA.volta){this.tq=0;this.esq++}}else this.tq=0;if(this.tf>0)this.tf-=dt;else if(this.folego<1&&this.guarda!=3)this.folego=Math.min(1,this.folego+DEFESA.volta*dt)}
 // gasta fôlego da defesa; devolve true quando a guarda quebra
 cansa(q){this.tf=DEFESA.descanso;this.folego=Math.max(0,this.folego-q);if(this.folego>0)return false;this.folego=.45;return true}
 // tira vida e devolve quanto tirou de verdade
 fere(n){const q=Math.min(this.vida,Math.max(0,Math.round(n*PASSA[this.guarda])));this.vida-=q;if(q)this.levou++;return q}
}
/* área: {forma:'roda',x,z,r} ou {forma:'faixa',x,z,yaw,l,w}, sempre no chão, em metros */
export const dentro=(a,x,z,folga=0)=>{const dx=x-a.x,dz=z-a.z;if(a.forma=='roda')return Math.hypot(dx,dz)<=a.r+folga;const s=Math.sin(a.yaw),c=Math.cos(a.yaw),f=dx*s+dz*c,l=dx*c-dz*s;return f>-.4-folga&&f<a.l+folga&&Math.abs(l)<a.w/2+folga};
// na hora do golpe: 'livre' se passou no meio da esquiva ou da cena do poder
export const julga=(a,alvo,x,z)=>!dentro(a,x,z,.12)?'errou':alvo.livre>0?(alvo.salva(),'livre'):'acertou';
// ao apertar a esquiva: falta pouco para o golpe e ela estava na área
export const naHora=(a,falta,x,z)=>falta>=-.02&&falta<=ESQUIVA.perfeita&&dentro(a,x,z,ESQUIVA.folga);
/* área de cada golpe de lâmina: alc = até onde fere (a ponta da lâmina mais o corpo de quem leva), ab = abertura para cada lado
   em radianos (9 = em volta toda) e fr = quanto o centro fica para a frente de quem bate. Vale igual contra o boneco e no 1x1 */
export const pega=(p,yaw,x,z,{alc=2.4,ab=1.5,fr=0},folga=0)=>{const dx=x-p.x-Math.sin(yaw)*fr,dz=z-p.z-Math.cos(yaw)*fr,l=Math.hypot(dx,dz);if(l>alc+folga)return false;if(ab>3||l<.6)return true;const a=Math.atan2(dx,dz)-yaw;return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<=ab};
export const poeAreas=(movs,areas)=>{for(const n in areas)for(const e of movs[n].evs)if(/^(corte|impacto)$/.test(e[1])){const a=areas[n][e[1]]??(areas[n].alc?areas[n]:null);if(a)e[2].area=a}};
