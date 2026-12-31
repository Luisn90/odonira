// Keep the session explicit and stop permanently on permission, network or audio errors.
export function speechSession({Speech,state,interim,execute,visible,monitor,level,notice,turns=false,standby=()=>false}){
 let paused=false,running=false,recognizer=null,retry=null,failures=0;
 let track,closeMeter,watch,alternate=false,signal=false,measured=false,peakFrames=0;
 function arm(ms,callback){clearTimeout(watch);watch=setTimeout(callback,ms)}
 function stalled(){
  if(!running||paused||!recognizer)return;
  if(standby())return;
  if(!signal){
   notice?.(measured?'Sin señal. Revisa el micrófono de entrada y el silencio.':'Sin dictado. Revisa el micrófono o escribe la orden.');
   return
  }
  if(alternate)return stop('Hay sonido, pero el navegador no transcribe. Vuelve a intentarlo o escribe la orden.');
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
  running=false;paused=false;clearTimeout(retry);clearTimeout(watch);closeMeter?.();closeMeter=null;track=null;level?.(null);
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
   arm(12000,()=>{if(r===recognizer)stop('No se inició el dictado. Revisa el permiso del micrófono.')});
   r.onstart=()=>{
    if(r!==recognizer)return;
    state('active');arm(signal?8500:6500,stalled);
    if(alternate&&!signal)notice?.('Repite «pieza 24»')
   };
   r.onsoundstart=r.onspeechstart=()=>{if(r===recognizer)sound()};
   r.onnomatch=()=>{if(r===recognizer)notice?.('No distinguí la frase. Repite «pieza 24».')};
   r.onresult=e=>{
    if(r!==recognizer)return;
    if(!visible())return stop();
    let live='',batched=false;
    for(let i=e.resultIndex||0;i<e.results.length&&recognizer===r;i++){
     const result=e.results[i],text=result[0].transcript.trim();
     if(!text||handled.has(i))continue;
     failures=0;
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
    if(e.error==='no-speech')return ended();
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
   running=true;failures=0;alternate=false;measured=false;
   state('starting','Solo datos ficticios · El navegador puede enviar audio a su servicio de voz.');
   if(!monitor)return listen();
   closeMeter=monitor(rms=>{
    if(standby()||!running||paused)return;
    measured=true;level?.(rms);
    peakFrames=rms>.009?peakFrames+1:0;
    if(peakFrames>=5)sound()
   },stop,input=>{if(running){track=input;listen()}})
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
