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
 let token=Object.keys(names).sort((a,b)=>b.length-a.length).find(k=>words.startsWith(k+' '));
 if(!token)return review;
 let id=names[token],rest=words.slice(token.length).trim().replace(/^con /,'').replace(/^(resina|obturacion)\b/,'restauracion');
 let kind=kinds.slice(0,7).find(k=>rest===norm(k)||rest.startsWith(norm(k)+' '));
 if(!kind)return review;
 rest=rest.slice(kind.length).trim().replace(/^(?:en la |en )?(?:cara |superficie )?/,'').replace(/ y /g,' ');
 const parts=rest?rest.split(' ').map(f=>faces.find(x=>norm(x)===f)):[];
 if(parts.some(x=>!x)||parts.length&&kind==='Ausente'||!validFaces(id,parts))return review;
 return {raw,id,kind,face:[...new Set(parts)].join(', '),note:''}
}
export function validFaces(id,parts){
 return !(parts.includes(id%10<=3?'Oclusal':'Incisal')||parts.includes(id<30?'Lingual':'Palatina'))
}
