import {norm,numericTeeth,normalizeDental,nums} from './parse.mjs';
import {readOrder} from './dictation.mjs';

export const quantity=e=>e?.quantity||1;
export const finding=e=>(quantity(e)>1?quantity(e)+' ':'')+e.kind;
const digits=['cero','una','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez'];
const amount=t=>/^\d+$/.test(t)?Number(t):digits.indexOf(t);
const countRE=/\b(\d+|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) caries\b/;
const total=rows=>rows.reduce((n,e)=>n+quantity(e),0);
const hint='Dime la pieza, la cantidad y la cara. Por ejemplo, «pieza 35, dos caries en mesial».';
export function understand(raw,{entries,selected,last}){
 const s=normalizeDental(numericTeeth(norm(raw).replace(/[¡!¿?,.:;]+/g,' ').replace(/\s+/g,' ').trim()))
  .replace(/^(?:oye )?nira /,'').replace(/ por favor$/,'');
 if(/^(nota|motivo|plan|diagnostico|indicaciones|tratamiento|exploracion)\b/.test(s))return {literal:true};
 const rows=entries.filter(e=>e.id);
 const id=+(s.match(/\b([1-4][1-8])\b/)||[])[1];
 if(/^(?:cuantas caries|cuantos hallazgos|que (?:tiene|hay|anotaste|registraste|llevamos|tenemos|encontramos)|dime que (?:hay|tenemos)|dame (?:el |un )?resumen|resume la consulta|como vamos|hazme un resumen)\b/.test(s)){
  if((s.match(/\b\d+\b/g)||[]).length>(id?1:0))return {reply:'¿Qué pieza quieres consultar?'};
  const here=id||(/\b(aqui|esta pieza|este diente)\b/.test(s)?selected:null);
  const items=rows.filter(e=>(!here||e.id===here)&&(!/caries/.test(s)||e.kind==='Caries')&&(!/\b(mesial|distal|oclusal|incisal|palatina|lingual|vestibular)\b/.test(s)||e.face?.split(', ').some(f=>s.split(' ').includes(norm(f)))));
  const n=total(items);
  if(!n)return {reply:'No tengo ese registro en el borrador'+(here?' de la pieza '+here:'')+'.'};
  if(items.length===1){
   const e=items[0];
   return {reply:'En la pieza '+e.id+' tengo '+(quantity(e)===1?'una ':quantity(e)+' ')+e.kind.toLowerCase()+(e.face?' en '+e.face.toLowerCase():'')+'.'}
  }
  return {reply:'Tengo '+n+(n===1?' hallazgo. ':' hallazgos. ')+items.slice(0,4).map(e=>[finding(e),e.face,'en la pieza',e.id].filter(Boolean).join(' ')).join('. ')+(items.length>4?'. El resto está en el registro.':'.')};
 }
 const fix=s.match(/^(?:no |perdon |corrige |rectifica )?(?:eran?|son|quise decir|cambia (?:la )?cantidad a) (\w+)(?: caries)?$/);
 if(fix&&amount(fix[1])>=0&&amount(fix[1])<=10){
  if(!last||!entries.includes(last)||last.kind!=='Caries'||!amount(fix[1]))return {reply:'Indica la cantidad y la pieza que quieres corregir.'};
  return {cmd:{type:'correct',entry:{...last,quantity:amount(fix[1]),raw}}}
 }
 if(/\b(no|sin|posible|quizas|sospecha|creo|probable|descarta|parece|niega)\b/.test(s)&&/caries/.test(s))return {reply:'No hice cambios. ¿Qué hallazgo quieres registrar?'};
 if(!/caries/.test(s))return null;
 if(/^(?:tengo|hay|tiene|tenemos) /.test(s)&&/[¿?]/.test(raw))return {reply:'Si quieres consultar el borrador, dime «qué hay en la pieza» y el número.'};
 if(/\b(borra|quita|elimina|deshaz|retira)\b/.test(s))return null;
 let text=s.replace(/^(?:por favor |puedes |me puedes |quiero que |necesito que )+/,'')
  .replace(/^(?:coloque|coloca|colocame|registres|registra|registrame|anotes|anota|anotame|agrega|agregame|pon|ponme|apunta|apuntame|encontre|observamos|veo|tengo|hay|tenemos) /,'')
  .replace(/\b(?:encontre|detecte|observo|presenta|tiene|tengo|vemos|le veo|tenemos|se observan|hay)\b/g,'hay');
 text=text.replace(/^(?:quiero que |necesito que )?(?:me )?(?:anades|anadas|agregues|coloques|pongas|apuntes|anote|registre|apunte|ponga|agregue) /,'');
 let count=1;
 const m=text.match(countRE);
 if(m){
  const before=text.slice(0,m.index).trim();
  if(!(/\b(?:pieza|diente|muela|la|el|en)$/.test(before)&&nums.includes(+m[1]))){
   count=amount(m[1]);
   if(count<1||count>10){
    if(nums.includes(count)&&!before&&!text.slice(m[0].length).match(/\d/))return null;
    return {reply:hint}
   }
   text=text.replace(countRE,'caries');
  }
 }
 if(!m&&text===s)return null;
 const cmd=readOrder(text,selected,last);
 if(cmd.type==='add'&&cmd.entry?.id&&cmd.entry.kind==='Caries'){
  return {cmd:{...cmd,entry:{...cmd.entry,quantity:count,raw}}}
 }
 if(count>1&&cmd.finding?.missing)return {ask:raw,reply:'¿En qué pieza anoto las '+count+' caries?'};
 if(count>1)return {reply:hint};
 return null
}
