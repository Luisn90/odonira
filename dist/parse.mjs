export const kinds=['Caries','Restauración','Fractura','Ausente','Corona','Implante','Endodoncia','Otro'];
export const noteNames=['Motivo de consulta','Exploración','Diagnóstico','Tratamiento realizado','Plan de tratamiento','Indicaciones','Nota libre','Por revisar'];
export const faces=['Mesial','Distal','Oclusal','Incisal','Vestibular','Palatina','Lingual'];
const digits='cero uno dos tres cuatro cinco seis siete ocho nueve'.split(' '),
teens='diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve'.split(' ');
export const nums=Array.from({length:32},(_,i)=>10*(1+Math.floor(i/8))+1+i%8);
export const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const names={};
for(let n of nums){
 let a=Math.floor(n/10),b=n%10;
 for(let key of [String(n),a+' '+b,digits[a]+' '+digits[b],a===1?teens[b]:a===2?'veinti'+digits[b]:(a===3?'treinta':'cuarenta')+' y '+digits[b]]) names[key]=n
}
const numbers=Object.keys(names).sort((a,b)=>b.length-a.length);
const spokenNumber=new RegExp('\\b(?:'+numbers.join('|')+')\\b','g');
export function numericTeeth(text){
 return text.replace(spokenNumber,n=>String(names[n]))
}
const kindWords=new Map(kinds.map(kind=>[norm(kind),kind]));
const faceWords=new Map(faces.map(face=>[norm(face),face]));
export function normalizeDental(text){
 return text.replace(/\b(?:mes ial|me sial|mecial|mesia|mecia)\b/g,'mesial')
  .replace(/\bcarie\b/g,'caries').replace(/\b(?:obturacion|resina)\b/g,'restauracion')
  .replace(/\bpalatino\b/g,'palatina')
}
export function orderedFaces(parts){
 return faces.filter(f=>parts.includes(f)).join(', ')
}

// Keep the number intact ("treinta y seis") before interpreting connectors
// between faces. Reject unconsumed words, conflicting teeth and negations.
export function spokenFinding(words,current){
 const s=normalizeDental(words).replace(/^(?:ahora |y ahora |tambien |aqui |por favor )/,'')
  .replace(/^(?:quiero (?:que )?|quisiera |me gustaria |(?:me )?(?:puedes|podrias) )/,'');
 if(!/^[a-z0-9 ]+$/.test(s)||!s.split(' ').some(t=>kindWords.has(t)))return null;
 const ids=[];
 const text=s.replace(spokenNumber,n=>{ids.push(names[n]);return '#'});
 const tokens=text.split(' '),parts=[];
 if(/^(?:nota|motivo|diagnostico|tratamiento|plan|indicaciones|exploracion)\b/.test(text))return null;
 if(ids.length>1||/\d/.test(text))return {invalidTooth:true};
 let kind,area=false,verb=false;
 for(const [i,t] of tokens.entries()){
  if(t==='#'||/^(?:a|al|en|de|del|para|por|con|la|las|el|una|un|esta|este|esa|ese|misma|mismo|aqui|pieza|dental|diente|molar|muela|tiene|presenta|hay|veo|tenemos)$/.test(t))continue;
  if(t==='otra'&&kindWords.has(tokens[i+1]))continue;
  if(t==='numero'&&tokens[i+1]==='#')continue;
  if(/^(?:guard|anot|registr|agreg|marc|apunt|coloc)(?:a|ar|ale|ame|es)$|^(?:pon|ponle|anade|anadir|anadele|escribe|dicta)$/.test(t)){
   if(verb)return null;
   verb=true;continue
  }
  if(/^(?:areas?|zonas?|caras?|superficies?)$/.test(t)){area=true;continue}
  if(t==='y'&&parts.length&&i<tokens.length-1)continue;
  const face=faceWords.get(t);
  if(face){parts.push(face);continue}
  const k=kindWords.get(t);
  if(!k||kind)return null;
  kind=k
 }
 if(!kind||kind==='Otro'&&!verb&&!ids.length||area&&!parts.length)return null;
 const id=ids[0]??current,face=orderedFaces(parts);
 if(!id)return {kind,face,missing:true};
 if(!validFaces(id,parts)||kind==='Ausente'&&parts.length)return {invalid:true,kind,face,id};
 return {id,kind,face,note:''}
}
export function parse(input){
 const raw=input.trim(),s=norm(raw).replace(/(\d)[.,](\d)/g,'$1 $2').replace(/[.,;:!?¿¡–-]/g,' ').replace(/\s+/g,' ').trim();
 const review={raw,category:7,note:raw};
 for(const [i,key] of ['motivo(?: de consulta)?','exploracion','diagnostico','tratamiento(?: realizado)?','plan(?: de tratamiento)?','indicaciones','nota(?: libre)?'].entries()){
  let m=s.match(new RegExp('^'+key+' '));
  if(m){
    const lead=new RegExp('^(?:[^,:.\\s]+[,:.\\s]+){'+m[0].trim().split(' ').length+'}');
    return {raw,category:i,note:raw.replace(lead,'')||raw}
  }
 }
 let words=s.replace(/^(?:pieza dental|pieza|diente|el diente|la pieza) (?:numero )?/,'');
 let token=numbers.find(k=>words.startsWith(k+' '));
 if(!token)return review;
 let id=names[token],rest=words.slice(token.length).trim().replace(/^con /,'').replace(/^(resina|obturacion)\b/,'restauracion');
 let kind=kinds.slice(0,7).find(k=>rest===norm(k)||rest.startsWith(norm(k)+' '));
 if(!kind)return review;
 rest=rest.slice(kind.length).trim().replace(/^(?:en la |en )?(?:cara |superficie )?/,'').replace(/ y /g,' ');
 const parts=rest?rest.split(' ').map(f=>faces.find(x=>norm(x)===f)):[];
 if(parts.some(x=>!x)||parts.length&&kind==='Ausente'||!validFaces(id,parts))return review;
 return {raw,id,kind,face:orderedFaces(parts),note:''}
}
export function validFaces(id,parts){
 return nums.includes(id)&&parts.every(f=>faces.includes(f))&&
  !(parts.includes(id%10<=3?'Oclusal':'Incisal')||parts.includes(id<30?'Lingual':'Palatina'))
}
