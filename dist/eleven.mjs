import {interpret} from './commands.mjs';
import {norm} from './parse.mjs';

// Never trust an agent address supplied by an incoming link.
export async function testAgent(hash,search=''){
 const query=new URLSearchParams(search);
 if(query.has('nira'))hash='#nira='+query.get('nira');
 const id=/^#nira=(agent_[a-zA-Z0-9_-]{5,100})$/.exec(hash)?.[1];
 if(!id&&/^#nira/i.test(hash))throw Error('Enlace incompleto');
 if(!id)return '';
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
 const fingerprint=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 if(fingerprint!=='f7e4cad72155f89078aa88d093bbbffc12f31760e7e665b3184bb86df57803fe')throw Error('Agente no autorizado');
 return id
}

// Pair only browsers that opened a verified test link. Validate stored IDs too.
export async function pairedAgent({hash,search,pathname},storage){
 const key='odonira.nira.v1';
 const path=pathname.startsWith('/voz/');
 const explicit=path||new URLSearchParams(search).has('nira')||/^#nira/i.test(hash);
 if(explicit){
  const id=path?await testAgent('#nira='+pathname.slice(5).replace(/\/$/,'')):await testAgent(hash,search);
  if(!id)throw Error('Enlace incompleto');
  try{storage.setItem(key,id)}catch{}
  return id
 }
 let saved;
 try{saved=storage.getItem(key)}catch{}
 return saved?testAgent('#nira='+saved):''
}

const allowed=new Set(['focus','surface','turn','front','zoom','view','reset','isolate','back','tab','help','closeHelp']);
export function safeCommand(raw,current){
 if(typeof raw!=='string'||raw.length>180||/\b(no|sin|borra|elimina|confirma|guarda|deshaz)\b/.test(norm(raw)))return null;
 const cmd=interpret(raw,current);
 if(allowed.has(cmd.type))return cmd;
 if(cmd.type==='add'&&cmd.entry.id&&cmd.entry.kind&&!cmd.entry.note)return cmd;
 return null
}

export function elevenSession({agentId,state,display,control,transcript,level,load=()=>import('./eleven-sdk.mjs')}){
 let generation=0,active=false,session,timer,watch,deadline=0;
 function stop(message){
  generation++;active=false;clearTimeout(timer);clearTimeout(watch);watch=null;level?.(null);
  const old=session;session=null;
  if(old)void old.endSession().catch(()=>{});
  state(message?'error':'off',message)
 }
 async function start(){
  if(active)return;
  const id=++generation;
  active=true;state('starting','Conectando con ElevenLabs…');
  const current=()=>id===generation;
  const fail=()=>{if(current())stop('No se pudo conectar con ElevenLabs. Revisa el agente público, el micrófono y los minutos disponibles.')};
  timer=setTimeout(fail,20000);
  try{
   const {Conversation}=await load();
   if(!current())return;
   const call=await Conversation.startSession({
    agentId,connectionType:'webrtc',
    onVadScore({vadScore}){
     if(!current()||!session)return;
     level?.(vadScore);
     if(vadScore>.55){clearTimeout(watch);watch=setTimeout(()=>{
      if(current())display('ElevenLabs detectó voz sin devolver texto. Repite «pieza once».')
     },8000)}
    },
    clientTools:{control_odonira:async args=>current()&&session?control(args?.orden):'Sesión inactiva'},
    onMessage({role,source,message}){
     if(!current()||!session||!message)return;
     if((role||source)==='user'){clearTimeout(watch);watch=null;transcript(message)}
     else display(message)
    },
    onDisconnect(){if(current())stop('Conversación de ElevenLabs finalizada.')},
    onError:fail
   });
   if(!current()){await call.endSession();return}
   session=call;clearTimeout(timer);state('active');
   if(deadline<=Date.now())deadline=Date.now()+120000;
   timer=setTimeout(()=>stop('Fin de la prueba de 2 minutos.'),deadline-Date.now())
  }catch(e){
   if(current()&&e?.name==='NotAllowedError')stop('Permite el micrófono en Chrome y vuelve a intentarlo.');
   else if(current()&&/authentication enabled|401|403/i.test(e?.message))stop('ElevenLabs denegó el acceso. Revisa si Nira es pública y permite odonira.vercel.app.');
   else if(current()&&/fetch conversation token/i.test(e?.message))stop('ElevenLabs no abrió la sesión. Revisa la conexión y la publicación de Nira.');
   else fail()
  }
 }
 return {get running(){return active},start,stop}
}
