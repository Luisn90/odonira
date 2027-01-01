import {localPlan} from './nira-plan.mjs';
import {readOrder} from './dictation.mjs';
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
export const prohibited=/\b(no|nunca|sin|borra|elimina|confirma|confirmar|deshaz|descarta|niega|posible|quizas|duda|posiblemente|probable|sospecha)\b/;
export function safeCommand(raw,current){
 if(typeof raw!=='string'||raw.length>600||prohibited.test(norm(raw)))return null;
 const cmd=readOrder(raw,current);
 if(cmd.finding||cmd.finish)return null;
 if(cmd.type==='batch')return cmd;
 if(allowed.has(cmd.type))return cmd;
 if(cmd.type==='add'&&cmd.entry.id&&cmd.entry.kind&&!cmd.entry.note)return cmd;
 // Only dispatch compound instructions that our local parser validated in full.
 if(cmd.type==='unknown'&&localPlan(raw,current).length)return cmd;
 return null
}

// The same utterance may arrive twice: once as user_transcript and again as
// control_odonira. Reuse the local result for the agent, not the side effect.
// A fresh transcript starts a new turn even for two identical zoom requests.
export function voiceTurns({transcript,control,now=Date.now}){
 const seen=new Set();
 let turn=null;
 return {
  user(text,eventId){
   if(eventId!=null){
    if(seen.has(eventId))return;
    seen.add(eventId)
   }
   turn={time:now(),text,result:transcript(text)}
  },
  tool(raw){
   const recent=turn&&now()-turn.time<10000?turn:null;
   if(recent?.result)return recent.result;
   return control(raw,recent?.text)
  }
 }
}

// Inspect samples already handed to the WebSocket, without a second microphone
// or recording. vad_score is optional and may never arrive for a working agent.
export function pcmLevel(chunk){
 const data=atob(chunk);
 let sum=0,count=0;
 for(let i=0;i+1<data.length;i+=4){
  const value=(data.charCodeAt(i)|data.charCodeAt(i+1)<<8)<<16>>16;
  sum+=value*value;count++
 }
 return count?Math.sqrt(sum/count)/32768:0
}

export function elevenSession({agentId,state,display,control,transcript,level,activity,load=()=>import('./eleven-sdk.mjs')}){
 let generation=0,active=false,session,timer,watch,deadline=0;
 let quietReply=false;
 function quiet(value){
  if(!session||value===quietReply)return;
  quietReply=value;
  session.setVolume?.({volume:value?0:1})
 }
 function stop(message){
  generation++;active=false;clearTimeout(timer);clearInterval(watch);level?.(null);
  const old=session;session=null;
  if(old)void old.endSession().catch(()=>{});
  state(message?'error':'off',message)
 }
 async function start(retry=false,rtc=false){
  if(active)return;
  const id=++generation;
  if(!retry&&deadline<=Date.now())deadline=0;
  active=true;state('starting',rtc?'Probando WebRTC tras el corte de WebSocket…':'Permite el micrófono · Solo datos ficticios');
  const current=()=>id===generation;
  const fail=(reason,context)=>{
   if(!current())return;
   const code=[reason?.name,reason?.message||reason,reason?.closeReason,reason?.context?.code,context?.errorType,context?.code,context?.message,context?.closeReason].join(' ');
   if(/NotAllowedError|Permission denied/i.test(code))return stop('Permite el micrófono en Chrome y vuelve a intentarlo.');
   if(/NotFoundError|NotReadableError|TrackStartError/i.test(code))return stop('No se pudo abrir el micrófono. Revisa la entrada de audio de Chrome.');
   if(/authentication|unauthorized|allowlist|401|403/i.test(code))return stop('ElevenLabs denegó el acceso. Revisa la publicación y el dominio del agente.');
   if(/quota|credit|limit|429/i.test(code))return stop('ElevenLabs rechazó la sesión por un límite de uso. Revisa la cuota.');
   if(context?.clientToolName)return display('Nira recibió la orden pero no pudo ejecutarla. Revisa la ficha.');
   const close=Number(reason?.closeCode??context?.closeCode);
   const detail=Number.isInteger(close)&&close>=1000&&close<=4999?' ('+close+')':'';
   if(close===1008)return stop('ElevenLabs rechazó la sesión (1008). Revisa las restricciones del agente.');
   // Only retry once, within the original time budget. Ignore late events.
   if(!retry&&(!deadline||deadline-Date.now()>3000)){
    const token=++generation, old=session;
    session=null;clearTimeout(timer);clearInterval(watch);level?.(null);
    if(old)void old.endSession().catch(()=>{});
    timer=setTimeout(()=>{
     if(token!==generation)return;
     active=false;
     void start(true,!old&&(close===1006||/socket error/i.test(code)))
    },1200);
    state('waiting',(old?'Dictado interrumpido':'No se abrió la sesión')+detail+'. Espera a que aparezca «Escuchando» y repite la última orden si falta.');
    return
   }
   if(rtc)return stop('WebSocket interrumpido. WebRTC '+(session?'se desconectó':'no pudo iniciar')+detail+'. Prueba otra red.');
   stop('No se pudo conectar con ElevenLabs'+detail+'. Revisa el registro y vuelve a activar el micrófono.')
  };
  timer=setTimeout(()=>{if(current())stop(rtc?'WebRTC no conectó en 20 s después del corte de WebSocket. Prueba otra red.':'No se inició el audio en 20 s. Comprueba el permiso y pulsa el micrófono para reintentar.')},20000);
  quietReply=false;
  const turns=voiceTurns({control,transcript:text=>{quiet(false);return transcript(text)}});
  let connectedAt=0,lastPacket=0,lastSound=0,firstSound=0,frames=0;
  let speaking=false,pcm=true,phase='',notice=false,answered=false;
  const early=[];
  const show=next=>{if(phase!==next){phase=next;activity?.(next)}};
  function received(){firstSound=0;frames=0;answered=true;notice=false}
  function deliver({role,source,message,event_id}){
   if(!current())return;
   if((role||source)==='user'){
    received();turns.user(message,event_id)
   }else if(!quietReply)display(message)
  }
  function monitor(){
   if(!current()||!session)return;
   const now=Date.now();
   // WebRTC carries microphone audio outside the SDK message stream.
   if(rtc){
    const rms=(session.getInputVolume?.()||0)/5;
    level?.(rms);
    show(speaking&&!quietReply?'speaking':rms>.007?'input':'ready');
    return
   }
   if(now-(lastPacket||connectedAt)>5500)return stop('El micrófono dejó de enviar audio. Pulsa el micrófono para reconectar.');
   if(!lastPacket)return;
   show(speaking&&!quietReply?'speaking':now-lastSound<420?'input':'ready');
   if(speaking&&!quietReply||notice)return;
   if(!lastSound&&!answered&&now-connectedAt>9000){
    notice=true;
    display('El micrófono envía silencio. Revisa qué entrada de audio usa Chrome.')
   }else if(firstSound&&now-firstSound>6500&&(now-lastSound>700||now-firstSound>11000)){
    notice=true;
    display('Se envió audio, pero no llegó la transcripción. Repite «pieza once».')
   }
  }
  try{
   const {Conversation}=await load();
   if(!current())return;
   const call=await Conversation.startSession({
    agentId,connectionType:rtc?'webrtc':'websocket',inputChunkDurationMs:50,
    onConversationMetadata(meta){pcm=!meta.user_input_audio_format||meta.user_input_audio_format.startsWith('pcm_')},
    onOutgoingEvent(event){
     if(!current()||!event.user_audio_chunk)return;
     const rms=pcm?pcmLevel(event.user_audio_chunk):(session?.getInputVolume?.()||0)/5;
     lastPacket=Date.now();level?.(rms);
     frames=rms>.007?frames+1:0;
     if(frames>=2){
      if(notice&&lastPacket-lastSound>700){notice=false;firstSound=0}
      lastSound=lastPacket;
      if(!firstSound)firstSound=lastPacket
     }
    },
    onModeChange({mode}){if(current())speaking=mode==='speaking'},
    clientTools:{control_odonira:async args=>{
     if(!current())return 'Sesión inactiva';
     received();
     return turns.tool(args?.orden)
    }},
    onUnhandledClientToolCall(){if(current())display('La herramienta debe llamarse control_odonira.')},
    onMessage(event){
     if(!current()||!event.message)return;
     if(!session){early.push(event);return}
     deliver(event)
    },
    onDisconnect(info){
     if(!current())return;
     if(info?.reason==='error')fail(info);
     else stop('Conversación finalizada. Pulsa el micrófono para volver a iniciar.')
    },
    onError:fail
   });
   if(!current()){await call.endSession();return}
   session=call;clearTimeout(timer);connectedAt=Date.now();
   state('active');show('opening');
   watch=setInterval(monitor,150);
   if(retry&&deadline&&deadline<=connectedAt)return stop('Fin de la prueba de 2 minutos.');
   if(deadline<=connectedAt)deadline=connectedAt+120000;
   timer=setTimeout(()=>stop('Fin de la prueba de 2 minutos. Pulsa el micrófono para otra sesión.'),deadline-connectedAt);
   for(const event of early.splice(0))deliver(event)
  }catch(e){fail(e)}
 }
 return {get running(){return active},start,stop,quietReply:()=>quiet(true)}
}
