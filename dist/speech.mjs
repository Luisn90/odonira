// Retry transient startup failures, never permission denials or explicit stops.
export function speechSession({Speech,state,interim,execute,visible,monitor,level,notice,activity,directFirst=()=>false,turns=false,standby=()=>false}){
 let paused=false,running=false,recognizer=null,retry=null,failures=0;
 let direct=false,track,closeMeter,watch,generation=0,transient=0,alternate=false,signal=false,measured=false,peakFrames=0;
 function arm(ms,callback){clearTimeout(watch);watch=setTimeout(callback,ms)}
 function useTrack(){
  const session=generation;
  direct=false;
  const close=monitor(rms=>{
   if(generation!==session||standby()||!running||paused)return;
   measured=true;level?.(rms);
   peakFrames=rms>.009?peakFrames+1:0;
   if(peakFrames>=5)sound()
  },error=>{if(session===generation)stop(error)},input=>{
   if(session===generation&&running){track=input;listen()}
  });
  if(session===generation)closeMeter=close;else close?.()
 }
 function reconnect(){
  if(!visible())return stop();
  if(transient>=2)return stop('No se pudo iniciar el dictado. Revisa la conexión y el permiso del micrófono.');
  ++transient;
  const old=recognizer;recognizer=null;
  clearTimeout(watch);
  try{old?.abort()}catch{}
  // Retry with the browser's own input if the supplied track never started.
  if(track){track=null;closeMeter?.();closeMeter=null;level?.(null)}
  state('waiting','Reconectando el dictado…');
  retry=setTimeout(direct&&monitor?useTrack:listen,transient*500)
 }
 function stalled(){
  if(!running||paused||!recognizer)return;
  if(standby())return;
  if(!signal){
   if(!measured)return;
   notice?.('Sin señal. Revisa la entrada de audio.');
   return
  }
  if(alternate){
   if(track&&transient<2)return reconnect();
   return stop('Hay sonido, pero el navegador no transcribe. Vuelve a intentarlo o escribe la orden.')
  }
  alternate=true;
  const old=recognizer;recognizer=null;
  try{old.abort()}catch{}
  state('waiting','Sin transcripción. Reintentando en español…');
  retry=setTimeout(listen,350)
 }
 function sound(){
  if(standby()||!running||paused||signal||!recognizer)return;
  signal=true;notice?.('Sonido detectado · Esperando texto…');arm(8500,stalled)
 }
 const errors={
  'not-allowed':'Permite el micrófono en los ajustes del sitio y vuelve a intentarlo.',
  'service-not-allowed':'El navegador bloqueó el reconocimiento de voz. Prueba en Chrome.',
  'audio-capture':'No hay un micrófono disponible. Revisa la entrada de audio.',
  'network':'La transcripción perdió la conexión. Revisa tu red y reintenta.',
  'language-not-supported':'Este navegador no admite el dictado en español.',
  'aborted':'El navegador interrumpió la escucha.'
 };
 function stop(error=''){
  ++generation;running=false;paused=false;clearTimeout(retry);clearTimeout(watch);closeMeter?.();closeMeter=null;track=null;level?.(null);
  const active=recognizer;recognizer=null;
  try{active?.abort()}catch{}
  state(error?'error':'off',error)
 }
 function resume(){
  if(!visible())return stop();
  if(failures>=3)return stop('Se interrumpió la escucha. Pulsa el micrófono para reintentar.');
  state('waiting','Retomando la escucha…');
  retry=setTimeout(listen,350+failures*450)
 }
 function listen(){
  if(paused)return;
  if(!running||!visible())return stop();
  let r;
  try{
   r=new Speech();recognizer=r;r.lang=alternate?'es-ES':turns?'es-MX':'es-VE';r.continuous=standby()||!turns;r.interimResults=!standby();r.maxAlternatives=1;
   const started=Date.now(),handled=new Set();
   signal=false;peakFrames=0;
   let audioStarted=false;
   arm(15000,()=>{if(r===recognizer)reconnect()});
   r.onstart=()=>{
    if(r!==recognizer)return;
    state('active');
    if(direct&&!audioStarted&&!signal)arm(4000,reconnect);
    else arm(signal?8500:6500,stalled);
    if(alternate&&!signal)notice?.('Repite «pieza 24»')
   };
   r.onaudiostart=()=>{
    if(r!==recognizer)return;
    audioStarted=true;
    if(!signal)arm(6500,stalled);
    if(!standby())activity?.('ready')
   };
   r.onsoundstart=r.onspeechstart=()=>{if(r===recognizer&&!standby()){sound();activity?.('sound')}};
   r.onsoundend=r.onspeechend=()=>{if(r===recognizer&&!standby())activity?.('ready')};
   r.onnomatch=()=>{if(r===recognizer)notice?.('No distinguí la frase. Repite «pieza 24».')};
   r.onresult=e=>{
    if(r!==recognizer)return;
    if(!visible())return stop();
    let live='',batched=false;
    for(let i=e.resultIndex||0;i<e.results.length&&recognizer===r;i++){
     const result=e.results[i],text=result[0].transcript.trim();
     if(!text||handled.has(i))continue;
     failures=0;transient=0;
     if(!standby())activity?.(result.isFinal?'ready':'sound');
     if(!result.isFinal){if(standby())continue;signal=true;arm(8500,stalled);live+=text+' ';}
     else{
      clearTimeout(watch);signal=false;handled.add(i);
      const wasQuiet=standby();
      execute(text,undefined,batched);
      batched=true;
      if(r===recognizer&&wasQuiet!==standby()){
       // Discard any additional results from the previous listening mode.
       recognizer=null;
       try{r.abort()}catch{}
       retry=setTimeout(listen,180);
       return
      }
     }
    }
    if(live&&!standby()&&recognizer===r)interim(live.trim())
   };
   const ended=()=>{
    if(r!==recognizer)return;
    clearTimeout(watch);
    if(!standby()&&signal&&!handled.size)return stalled();
    recognizer=null;
    failures=Date.now()-started<2400&&!handled.size?failures+1:0;
    resume()
   };
   r.onerror=e=>{
    if(r!==recognizer)return;
    if(!standby()&&e.error==='language-not-supported'&&!alternate){signal=true;return stalled()}
    if(e.error==='no-speech'&&direct&&!audioStarted&&!handled.size)return reconnect();
    if(e.error==='no-speech')return ended();
    if(['network','aborted','audio-capture'].includes(e.error))return reconnect();
    stop(errors[e.error]||'No se pudo escuchar. Vuelve a intentarlo.')
   };
   r.onend=ended;
   if(track?.readyState==='live'){
    try{r.start(track)}catch{r.start()}
   }else r.start()
  }catch{stop('No se pudo activar la voz. Revisa el permiso del micrófono.')}
 }
 return {
  get running(){return running},
  start(){
   if(running)return;
   if(!Speech)return stop('Este navegador no admite voz. Prueba en Chrome o escribe la orden.');
   ++generation;running=true;failures=0;transient=0;alternate=false;measured=false;
   state('starting','Solo datos ficticios · El navegador puede enviar audio a su servicio de voz.');
   direct=directFirst();
   if(direct||!monitor)return listen();
   useTrack()
  },
  pause(){
   if(!running||paused)return;
   paused=true;clearTimeout(retry);clearTimeout(watch);level?.(null);
   const active=recognizer;recognizer=null;
   try{active?.abort()}catch{}
  },
  resumeAfterSpeech(){
   if(running&&paused){paused=false;listen()}
  },
  stop
 }
}
