import {interpret} from './commands.mjs';
import {norm,faces,parse,normalizeDental,validFaces,orderedFaces} from './parse.mjs';
const clean=s=>norm(s).replace(/[¿?¡!,.:;]+/g,' ').replace(/\s+/g,' ').trim()
 .replace(/^(?:oye )?(?:nira|moli|odonira) /,'').replace(/ por favor$/,'');
const describe=e=>[e.kind,e.face].filter(Boolean).join(' ').toLowerCase();
const tooth=s=>interpret('ver '+s).id;
export function dialogue(){
 let follow=null,previousMotion=null;
 function reset(){follow=null;previousMotion=null}
 function remember(cmd){
  previousMotion=['turn','zoom'].includes(cmd.type)?cmd:null
 }
 function read(raw,current,last,entries,proposal,now=Date.now()){
  const s=clean(raw);
  const old=follow;follow=null;
  const reply=message=>({message});
  const ask=(message,finding='')=>{
   follow={finding,until:now+20000,current};return reply(message)
  };
  if(/^(hola|hola nira|nira|me escuchas|estas ahi|me oyes|estas escuchando|hola me escuchas)$/.test(s))
   return reply(current?'Sí, te escucho. Estamos en la pieza '+current+'.':'Te escucho. ¿Qué pieza quieres ver?');
  if(/^(que estamos viendo|que (?:pieza|diente) (?:es|es esta|es este|vemos|estamos viendo|tengo abierta)|en (?:que|cual) (?:pieza|diente) estamos|donde estamos)$/.test(s))
   return reply(current?'Estamos viendo la pieza '+current+'.':'Estás en la vista general. ¿Qué pieza quieres ver?');
  if(/^(que (?:anotaste|anotamos|registraste|registre|fue lo ultimo que anotaste)|que llevo anotado|lee el borrador|resume la consulta)$/.test(s)){
   const records=entries.filter(e=>e.id);
   return reply(records.length?'En el borrador tengo '+records.slice(0,3).map(e=>describe(e)+' en la '+e.id).join(', ')+(records.length>3?' y '+(records.length-3)+' registros más.':'.'):'Aún no hay piezas en el borrador.')
  }
  const lookup=s.match(/^que (?:hay|tengo|tenemos|anotaste|anotamos|registraste) (?:en (.+)|aqui)$/);
  if(lookup){
   const id=lookup[1]?tooth(lookup[1]):current;
   if(!id)return reply('¿Puedes repetir la pregunta con el número de la pieza?');
   const records=entries.filter(e=>e.id===id);
   return reply(records.length?'En la '+id+' tengo '+records.slice(0,3).map(describe).join(', ')+', en borrador.':'No tengo anotaciones para la '+id+' en este borrador.')
  }
  if(proposal?.length===1&&/^(que vas a anotar|que escuchaste|que entendiste|repite|repite la propuesta)$/.test(s)){
   return {message:'Tengo '+describe(proposal[0])+' en la '+proposal[0].id+'. ¿Lo anoto?',keepProposal:true}
  }
  if(proposal){
   const intent=interpret(s).type;
   if(/^(si|si confirmo|si confirma|correcto|asi es|confirmado)$/.test(s)||intent==='save')return {type:'confirm'};
   if(/^(dejalo|mejor cancela)$/.test(s)||intent==='cancel')return {type:'cancel'};
   // The clinician may dictate the surface in a separate breath.
   if(proposal.length===1){
    const base=proposal[0];
    const cmd=interpret(s.replace(/^(?:y |tambien |guarda(?:r|lo)? )/,''),base.id);
    if(cmd.type==='surface'&&cmd.checked){
     if(cmd.id!==base.id||base.kind==='Ausente'||!validFaces(base.id,cmd.surfaces))
      return {type:'cancel',message:'Repite la pieza, el hallazgo y una superficie válida.'};
     const face=orderedFaces([...(base.face||'').split(', '),...cmd.surfaces]);
     return {type:'add',refines:true,entry:{...base,face,raw:base.raw+' · '+raw}}
    }
   }
  }
  if(/^(si|si confirmo|confirmado)$/.test(s))return reply('No tengo una propuesta pendiente. ¿Qué quieres anotar?');
  const fix=s.match(/^(?:no |perdon )?(?:era|quise decir|me equivoque es|cambialo a|corrige a) (.+)$/);
  const base=proposal?.length===1?proposal[0]:proposal?null:last;
  if(fix&&base?.id){
   const id=tooth(fix[1]),face=faces.find(f=>norm(f)===normalizeDental(fix[1]).replace(/^(?:la )?cara /,''));
   if(id||face){
    const entry=parse([id||base.id,base.kind,face||base.face].filter(Boolean).join(' '));
    if(!entry.id)return {type:'cancel',message:'Esa combinación no es válida. Repite la pieza y la cara.'};
    return {type:proposal?'add':'correct',refines:!!proposal,entry:{...entry,raw,dictated:true}}
   }
  }
  if(!proposal&&!last?.id&&fix&&tooth(fix[1]))return {type:'focus',id:tooth(fix[1])};
  if(/^(?:un (?:poco|poquito) mas|mas|otro poco|otra vez)$/.test(s)&&previousMotion)
   return {...previousMotion,small:true};
  if(/^(?:ahora )?(?:abre|muestrame|quiero ver|enfoca|acercame|ver) (?:una |la |el )?(?:pieza|diente|muela)$/.test(s))
   return ask('Claro. ¿Qué número de pieza?');
  const id=tooth(s.replace(/^(?:ahora |y )/,''));
  if(id&&old&&old.current===current&&old.until>=now&&old.finding){
   const cmd=interpret(id+' '+old.finding);
   return cmd.entry?.id?cmd:reply('No pude asociar esa cara a la pieza. ¿Puedes repetir el hallazgo?')
  }
  if(id)return {type:'focus',id};
  if(current&&/^(?:mas cerca|acercala|acercalo|acercame|ampliala|haz zoom)(?: un (?:poco|poquito))?$/.test(s))return {type:'zoom',step:1};
  const simplified=s.replace(/^(?:ahora |y ahora |por favor )/,'')
   .replace(/^(?:me puedes|puedes|podrias|quiero que me|quisiera|me gustaria) (?:mostrarme|mostrar|ensenarme|ensenar|muestres|ver|enfocar|abrir) /,'ver ')
   .replace(/^ensename /,'ver ').replace(/un (?:poco|poquito)(?: mas)?/g,'un poco').replace(/^mueve (?:esto|eso) /,'mueve ')
   .replace(/^(?:podrias |puedes )?(?:girarla|girarlo|moverla|moverlo) /,'gira ')
   .replace(/^(?:aqui |en esta pieza )?(?:tenemos|veo|hay|ponle|anotale|registrale|agregale|tiene) /,'anota ');
  const command=interpret(simplified,current,last);
  if(['focus','turn','zoom','view','isolate'].includes(command.type)||command.type==='add'&&command.entry?.id)return command;
  const f=command.finding;
  if(f?.invalidTooth)return reply('Indica una sola pieza con un número FDI válido. Por ejemplo, «Caries mesial en la 36».');
  if(f?.missing)return ask('¿En qué pieza anoto '+describe(f)+'?',describe(f));
  if(f?.invalid)return reply(f.kind==='Ausente'?'Ausente se registra en la pieza completa.':'Revisa la superficie de la pieza '+f.id+'. Esa cara no está disponible.');
  return null
 }
 return {read,remember,reset}
}
