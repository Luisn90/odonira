import {interpret} from './commands.mjs';
import {faces,kinds,norm,normalizeDental,numericTeeth} from './parse.mjs';

const diagnoses=new Set(kinds.map(norm));
const tooth=/^\d+$/;
const connector=/^(?:,|y|luego|despues|tambien|ademas|ahora)$/;
const action=/^(?:anota|registra|agrega|guarda|marca|pon|coloca|anade|apunta)$/;
const prefix=/^(?:en|a|al|la|el|del|de|para|numero|pieza|dental|diente|muela|molar)$/;
const rejected={type:'unparsed'};

// Find the start of the next finding. Keep "treinta y seis" and "mesial y
// oclusal" together. A tooth can precede its finding or follow it ("en la 36").
function boundary(tokens,start,left,right){
 const hasNumber=tokens.slice(start,left).some(t=>tooth.test(t));
 let separator=left;
 for(let i=left+1;i<right;i++){
  if(connector.test(tokens[i]))separator=i;
  if(action.test(tokens[i]))return i;
  if(!tooth.test(tokens[i]))continue;
  let j=i;
  while(j>left+1&&prefix.test(tokens[j-1]))j--;
  if(hasNumber||connector.test(tokens[j-1]))return j
 }
 let j=right;
 while(j>left+1&&/^(?:una?|la|otra)$/.test(tokens[j-1]))j--;
 if(separator>left&&/^(?:en|por|cara|superficie)$/.test(tokens[separator+1]))return separator+1;
 return j
}

// One explicitly shared finding, e.g. "caries oclusal en las piezas 36 y 37".
// Validate the named surface against every tooth before accepting the list.
function sharedFinding(tokens){
 const positions=tokens.flatMap((word,i)=>tooth.test(word)?[i]:[]);
 if(positions.length<2)return null;
 const first=positions[0],last=positions.at(-1);
 const group=tokens.slice(first,last+1).join(' ');
 if(!/^\d{2}(?:(?: ,(?: y)? | y )(?:(?:en |de )?(?:la |el )?(?:pieza |diente |muela )?)\d{2})+$/.test(group))return rejected;
 if(!group.includes(' y ')&&!tokens.some(t=>['piezas','dientes','muelas'].includes(t)))return rejected;
 const entries=[];
 for(const i of positions){
  const words=[...tokens.slice(0,first),tokens[i],...tokens.slice(last+1)].join(' ')
   .replace(/\b(?:las )?(?:piezas|muelas)\b|\b(?:los )?dientes\b/g,'pieza');
  const cmd=interpret(words);
  if(cmd.type!=='add'||cmd.entry.id!==Number(tokens[i]))return rejected;
  entries.push(cmd.entry)
 }
 return {type:'batch',entries}
}

function series(text,current){
 const tokens=numericTeeth(normalizeDental(norm(text).replace(/(\d)[.,](\d)/g,'$1 $2')))
  .replace(/[.,;:]+/g,' , ').replace(/[¿?¡!]/g,'').trim().split(/\s+/);
 const indices=tokens.flatMap((word,i)=>diagnoses.has(word)?[i]:[]);
 if(!indices.length)return null;
 if(indices.length===1)return sharedFinding(tokens);
 const entries=[];
 let start=0,active=current;
 for(const [i,index] of indices.entries()){
  const end=i===indices.length-1?tokens.length:boundary(tokens,start,index,indices[i+1]);
  const clause=tokens.slice(start,end);
  while(connector.test(clause[0]))clause.shift();
  while(connector.test(clause.at(-1)))clause.pop();
  const words=clause.filter(t=>t!==',').join(' ');
  const cmd=interpret(words,active);
  if(cmd.type!=='add'||!cmd.entry.id||!cmd.entry.kind)return rejected;
  entries.push(cmd.entry);active=cmd.entry.id;start=end
 }
 return {type:'batch',entries}
}

// Only an explicit user utterance can finish the consultation. Notes are
// literal text and never contain commands.
export function readOrder(raw,current,last){
 const cmd=interpret(raw,current,last);
 if((cmd.type==='add'&&!cmd.entry.id)||cmd.type==='finish')return cmd;
 if(raw.length>600)return rejected;
 const suffix=raw.match(/^(.*?)(?:\s*[,.;]\s*|\s+y\s+)(?:nira[, ]+)?(?:terminar?|finalizar?|cierra|cerrar) (?:la )?consulta[.! ]*$/i);
 const text=suffix?suffix[1]:raw;
 const batch=series(text,current);
 if(!suffix)return batch||cmd;
 const order=batch||interpret(text,current,last);
 if(order.type==='batch'||order.type==='add'&&order.entry.id)return {...order,finish:true};
 return rejected
}

// A model may rephrase a conversational turn, but may not invent the tooth,
// finding or surfaces when there is no confirmation step.
export function groundedFinding(source,entry,current){
 if(!source)return false;
 const words=numericTeeth(normalizeDental(norm(source).replace(/[^a-z0-9]+/g,' ').trim())).split(' ');
 const ids=words.filter(t=>tooth.test(t));
 const types=words.filter(t=>diagnoses.has(t));
 const selected=faces.filter(f=>words.includes(norm(f)));
 return (ids.length===1?Number(ids[0])===entry.id:!ids.length&&current===entry.id)
  &&types.length===1&&types[0]===norm(entry.kind)&&selected.join(', ')===entry.face
}
