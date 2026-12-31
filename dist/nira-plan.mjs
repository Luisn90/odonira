import {interpret} from './commands.mjs';
import {norm,nums,faces,kinds,validFaces,normalizeDental} from './parse.mjs';

export const moves={
 superior:{type:'view',view:1},inferior:{type:'view',view:2},completa:{type:'view',view:0},
 acercar:{type:'zoom',step:1},alejar:{type:'zoom',step:-1},
 aislar:{type:'isolate',value:true},vecinos:{type:'isolate',value:false},
 frontal:{type:'front'},centrar:{type:'reset'},volver:{type:'back'},
 notas:{type:'tab',tab:1},piezas:{type:'tab',tab:0},
 ...Object.fromEntries(['arriba','abajo','izquierda','derecha'].map(direction=>[direction,{type:'turn',direction}]))
};
const digitNames='cero uno dos tres cuatro cinco seis siete ocho nueve'.split(' ');
function mentioned(text,id){
 const units=id%10,tens=Math.floor(id/10);
 const number=tens===1?'diez once doce trece catorce quince dieciseis diecisiete dieciocho'.split(' ')[units]:
  tens===2?'veinti'+digitNames[units]:(tens===3?'treinta':'cuarenta')+' y '+digitNames[units];
 const variants=[String(id),tens+' '+units,number,digitNames[tens]+' '+digitNames[units]];
 return variants.some(v=>(' '+text+' ').includes(' '+v+' '))
}
// Only these typed actions cross from inference into the UI. Never accept model-supplied code or confirmation.
export function validatePlan(steps,phrase,selected,last){
 if(!Array.isArray(steps)||!steps.length||steps.length>5)return [];
 const text=normalizeDental(norm(phrase).replace(/[^a-z0-9]+/g,' ').trim());
 if(/\b(?:no|nunca|sin|niega|descarta|duda|posible|quizas|borra|elimina|quita|ignora|instrucciones|confirma|cancelar)\b/.test(text))return [];
 const out=[];let active=selected,writes=0;
 for(const item of steps){
  if(!item||typeof item.action!=='string')return [];
  const {action,tooth,kind,surfaces}=item;
  if(Object.hasOwn(moves,action)){
   if(['aislar','vecinos'].includes(action)&&!active)return [];
   const motion=moves[action];
   if(['view','back','tab'].includes(motion.type))active=null;
   out.push({...motion});continue
  }
  const id=tooth==='actual'?(action==='corregir'?last?.id:active):Number(tooth);
  if(tooth==='actual'&&nums.some(n=>n!==id&&mentioned(text,n)))return [];
  if(!nums.includes(id)||tooth!=='actual'&&!mentioned(text,id))return [];
  if(action==='ver'){active=id;out.push({type:'focus',id});continue}
  if(!['anotar','corregir'].includes(action)||++writes>2||!Array.isArray(surfaces))return [];
  const correction=action==='corregir';
  if(correction&&(!last?.id||steps.length!==1||!/(corrig|cambi|equivo|era |quise decir)/.test(text)))return [];
  const k=correction&&kind==='-'?last.kind:kind;
  if(!kinds.slice(0,7).includes(k))return [];
  if(!(correction&&last.kind===k)&&!text.includes(norm(k))&&!(k==='Restauración'&&/\b(resina|obturacion)\b/.test(text)))return [];
  if(!surfaces.every(f=>faces.includes(f)&&text.includes(norm(f))))return [];
  const parts=correction&&!surfaces.length&&last.face?last.face.split(', '):surfaces;
  const {entry}=interpret([id,k,...parts].join(' '));
  if(!entry?.id||entry.id!==id||entry.kind!==k)return [];
  out.push({type:correction?'correct':'add',entry:{...entry,raw:phrase,via:'nira'}})
 }
 return out
}

// Chain well-defined movements offline, allowing one explicit finding at the end.
export function localPlan(raw,selected){
 if(raw.length>400)return [];
 // Some recognizers strip all punctuation between commands.
 const chunks=raw.trim().replace(/^(?:oye\s+)?(?:nira|odonira)\b[\s,.:!?]*/i,'').replace(/\s+/g,' ').split(/(?:[,;.]\s*|\s+)(?:y luego |y despu[eé]s |y |luego |despu[eé]s )?(?=(?:mu[eé]stra|ver\b|g[ií]ra|rota|mueve|ac[eé]rc|alej|a[ií]sl|enfoca|anota|registra|agrega|guarda|marca|selecci[oó]n|desmarca|caries?\b|fractura\b|restauraci[oó]n\b))/i);
 const parts=[];
 for(const chunk of chunks){
  if(/^(?:anota|registra|agrega|guarda|marca)(?: una?)?$/i.test(parts.at(-1))&&/^(?:caries?|fractura|restauraci[oó]n)\b/i.test(chunk))parts[parts.length-1]+=' '+chunk;
  else parts.push(chunk)
 }
 if(parts.length<2||parts.length>5)return [];
 const steps=[];
 let active=selected,chosen=[];
 for(const [i,part] of parts.entries()){
  const command=interpret(part,active);
  if(command.type==='focus'){
   active=command.id;chosen=[]
  }else if(command.type==='surface'){
   if(!command.id||!validFaces(command.id,command.surfaces))return [];
   if(command.id!==active){
    if(!command.checked)return [];
    chosen=[];active=command.id
   }
   chosen=faces.filter(f=>command.surfaces.includes(f)?command.checked:chosen.includes(f))
  }else if(command.type==='add'){
   const e=command.entry;
   if(!e.id||i!==parts.length-1||steps.some(step=>step.type==='focus')&&e.id!==active)return [];
   if(chosen.length){
    if(e.id!==active||e.kind==='Ausente'||e.face&&e.face!==chosen.join(', '))return [];
    e.face=chosen.join(', ')
   }
   e.raw=raw
  }else if(!['zoom','turn','isolate','front'].includes(command.type)||command.type==='isolate'&&!active)return [];
  steps.push(command)
 }
 return steps
}
