import {norm,numericTeeth} from '../dist/parse.mjs';
import {readOrder} from '../dist/dictation.mjs';
export function normalizeLocal(text){
 return text.replace(/\bmesía(?: al)?\b|\bme si al\b/g,'mesial')
  .replace(/\bo club sal\b/g,'oclusal').replace(/\ben sí sal\b/g,'incisal')
  .replace(/^(silencio|pausa|escucha) mira$/,'$1 nira')
}
export function localSession(bridge,state,route,display,paused,context){
 let seq=0,running=false,turn=0;
 const reply=t=>{display(t);bridge.speak(t)};
 const describe=e=>[e.kind,e.face,'en la pieza',e.id].filter(Boolean).join(' ');
 function respond(code){
  const entries=context().entries.filter(e=>e.id);
  if(code===1||code===9){
   if(!entries.length)return reply('Aún no tengo hallazgos en esta consulta.');
   if(code===9)return reply('Lo último fue '+describe(entries[0])+'.');
   return reply('Tengo '+entries.length+(entries.length===1?' hallazgo. ':' hallazgos. ')+entries.slice(0,3).map(describe).join('. ')+(entries.length>3?'. Los demás están en el registro.':'.'))
  }
  if(code===8)return reply('Hola, te escucho. ¿Por dónde empezamos?');
  if(code===7)return reply('Puedes pedirme una vista, dictar hallazgos o preguntarme qué llevamos.');
  const action=['','','vista superior','vista inferior','vista completa','acerca','aleja'][code];
  if(action)return route(action);
  reply('No entendí bien. ¿Me lo repites?')
 }
 function speakTurn(raw){
  turn++;
  const {entries,selected,last}=context();
  let s=numericTeeth(norm(raw).replace(/[¡!¿?,.:;]+/g,' ').replace(/\s+/g,' ').trim())
   .replace(/^(?:oye )?nira /,'').replace(/ por favor$/,'').replace(/^(escucha|silencio|pausa) mira$/,'$1 nira');
  if(paused()||/^(escucha|silencio|pausa) nira$/.test(s))return route(s);
  if(!s||s==="model"||/\[|\]|<|>|\b(?:subtitulos|suscribete)\b/.test(s))return display('No entendí la frase. Repite la orden.');
  if(/^(hola|hola nira|estas ahi|me escuchas|como estas)$/.test(s))return respond(8);
  if(/^(?:me recuerdas todo lo que he encontrado|que llevamos|que tenemos anotado|como vamos|hazme un resumen|dame un resumen|resumen)(?: hasta ahora| de la consulta)?$/.test(s))return respond(1);
  if(/ultimo.*(?:registr|anot)|repite lo ultimo/.test(s))return respond(9);
  if(/^(?:no quiero|no hay|no tiene|no anotes|no guardes|no cierres)|\b(?:posible|quizas|creo que|probable|parece que)\b/.test(s))return reply('No he cambiado el registro. Dime el hallazgo cuando esté claro.');
  if(/^(?:puedes |me gustaria |vamos a |quiero |a ver |ver |muestrame |revisemos |ensename )/.test(s)&&!/[0-9]|caries|fractura|restauracion/.test(s)){
   if(/\b(arriba|superiores)\b/.test(s)&&!/abajo|inferiores/.test(s))return respond(2);
   if(/\b(abajo|inferiores)\b/.test(s)&&!/arriba|superiores/.test(s))return respond(3)
  }
  s=s.replace(/^a ver /,'').replace(/^(?:ahora )?(?:en )?(?:el|la) (\d+) (?:tenemos|veo|tiene|hay) (?:una )?/,'pieza $1 ')
   .replace(/^(?:perdon |no )?(?:en )?(?:la |el )?(\d+) era (\w+)$/,(_,n,f)=>last?.id===+n?'era '+f:s);
  const same=s.match(/^y (?:en )?(?:el |la |la pieza )?(\d+) (?:tambien|igual|lo mismo)$/);
  if(same){
   if(!last||!entries.includes(last)||selected&&selected!==last.id)return reply('¿Qué hallazgo quieres anotar ahí?');
   s='pieza '+same[1]+' '+last.kind+' '+(last.face||'')
  }
  const cmd=readOrder(s,selected,last);
  if(cmd.type!=='unknown'||/\d|caries|fractura|restauracion|consulta|mesial|distal|oclusal|corrige|era |quise decir|anota|guarda|borra|elimina|cancelar|otra vez|un poco mas|que hay|que tengo|que pieza|donde estamos/.test(s))return route(s);
  display('Nira está interpretando tu pregunta…');
  bridge.ask(turn,s.slice(0,280))
 }
 window.localEvent=(id,type,value)=>{
  if(id!==seq||!running)return;
  if(type==='error'){running=false;state('error',value);return}
  if(type==='active'){state('active');return}
  if(type==='partial'){if(value&&!paused())display(normalizeLocal(value));return}
  if(type==='intent'){
   const [key,code]=value.split(':').map(Number);
   if(key===turn&&!paused())respond(code);
   return
  }
  if(type==='phrase'){
   if(!value||value==='!model'){if(!paused())display('No se aplicó la orden. Repite la frase.');return}
   return speakTurn(value)
  }
  const {text}=JSON.parse(value);
  if(text)return speakTurn(normalizeLocal(text))
 };
 return {
  get running(){return running},
  start(){running=true;state('starting','Preparando voz local · Solo datos ficticios');bridge.start(++seq)},
  stop(){running=false;seq++;bridge.stop();state('off')}
 }
}
