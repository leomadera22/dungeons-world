import{voz}from'./vozes.js';
import{bocaDe}from'./cena.js';
import{som}from'./som.js';
/* Voz de combate. Usa o pacote de falas da voz escolhida (vozes.js) e aqui fica quando cada uma sai:
   golpe, golpe final, dano, esquiva, poder, voo e parada. Fala mais importante corta a menos importante,
   nunca repete a mesma duas vezes seguidas e um grito não atropela o outro. */
const TIPO={parada:[0,/^p/,.28],esquiva:[2,/^e/,.28],voo:[1,/^v/,.28],golpe:[1,/^a/,.25],fim:[3,/^f/,.29],dano:[4,/^d/,.28],poder:[5,/^u1/,.30],lua:[5,/^u2/,.31],depois:[5,/^u3/,.31]};
export class Falante{
 constructor(){this.usa();this.ult={};this.fila=[];this.livre=0;this.t=0;this.quieto=0}
 usa(){if(this.a)this.cala();this.id=voz.v.id+'-golpes';this.f=voz.v.f}
 // baixa cedo, para o primeiro grito já sair; só toca depois de um clique
 carrega(){som.baixa(this.id).catch(e=>console.error(e))}
 cala(){this.fila.length=0;if(this.a){if(som.f?.id==this.id)som.quieta();this.a=null;this.aoFalar?.(null)}}
 // daqui a "em" segundos do movimento
 marca(tipo,em,mov){this.fila.push({tipo,em,mov})}
 diz(tipo){const[p,re,g]=TIPO[tipo];if(this.a&&(this.a.p>p||this.a.p==p&&this.a.t<this.a.f.d*.75))return false;const l=Object.keys(this.f).filter(k=>re.test(k)),o=l.length>1?l.filter(k=>k!=this.ult[tipo]):l;if(!o.length)return false;const k=o[Math.random()*o.length|0],f=this.f[k];
  const toca=som.fala(f.i,f.d+.12,this.id,g);if(!toca&&!f.ja)return false;this.ult[tipo]=k;this.a={k,f,p,t:0,toca};this.aoFalar?.(f.ja?f:null);return true}
 passo(dt,m){this.t+=dt;for(let i=this.fila.length-1;i>=0;i--){const q=this.fila[i];if(m.nome!=q.mov)this.fila.splice(i,1);else if(m.t>=q.em){this.fila.splice(i,1);this.diz(q.tipo)}}
  const a=this.a;if(!a)return null;if(a.toca){const s=som.f?.id==this.id?som.falaT():null;a.t=s==null?99:s-a.f.i}else a.t+=dt;if(a.t>a.f.d+(a.f.ja&&a.f.d<1.2?.7:.25)){if(a.toca&&a.t==99&&a.f.ja&&!a.resto){a.resto=1;a.toca=false;a.t=a.f.d;return null}this.a=null;this.aoFalar?.(null);return null}
  return bocaDe(a.f.b,a.t)}
}
