// Keep the session explicit and stop permanently on permission, network or audio errors.
export function speechSession({Speech,state,interim,execute,visible}){
 let paused=false,running=false,recognizer=null,retry=null,failures=0;
 const errors={
  'not-allowed':'Permite el micrófono en los ajustes del sitio y vuelve a intentarlo.',
  'service-not-allowed':'El navegador bloqueó el reconocimiento de voz. Prueba en Chrome.',
  'audio-capture':'No hay un micrófono disponible. Revisa la entrada de audio.',
  'network':'La transcripción perdió la conexión. Revisa tu red y reintenta.',
  'language-not-supported':'Este navegador no admite el dictado en español.',
  'aborted':'El navegador interrumpió la escucha.'
 };
 function stop(error=''){
  running=false;paused=false;clearTimeout(retry);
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
   r=new Speech();recognizer=r;r.lang='es-VE';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
   const started=Date.now(),handled=new Set();
   r.onstart=()=>{if(r===recognizer)state('active')};
   r.onresult=e=>{
    if(r!==recognizer)return;
    if(!visible())return stop();
    let live='';
    for(let i=e.resultIndex||0;i<e.results.length&&recognizer===r;i++){
     const result=e.results[i],text=result[0].transcript.trim();
     if(!text||handled.has(i))continue;
     failures=0;
     if(!result.isFinal)live+=text+' ';
     else{handled.add(i);execute(text)}
    }
    if(live&&recognizer===r)interim(live.trim())
   };
   const ended=()=>{
    if(r!==recognizer)return;
    recognizer=null;
    failures=Date.now()-started<2400&&!handled.size?failures+1:0;
    resume()
   };
   r.onerror=e=>{
    if(r!==recognizer)return;
    if(e.error==='no-speech')return ended();
    stop(errors[e.error]||'No se pudo escuchar. Vuelve a intentarlo.')
   };
   r.onend=ended;
   r.start()
  }catch{stop('No se pudo activar la voz. Revisa el permiso del micrófono.')}
 }
 return {
  get running(){return running},
  start(){
   if(running)return;
   if(!Speech)return stop('Este navegador no admite voz. Prueba en Chrome o escribe la orden.');
   running=true;failures=0;
   state('starting','Permite el micrófono · Solo datos ficticios');
   listen()
  },
  pause(){
   if(!running||paused)return;
   paused=true;clearTimeout(retry);
   const active=recognizer;recognizer=null;
   try{active?.abort()}catch{}
  },
  resumeAfterSpeech(){
   if(running&&paused){paused=false;listen()}
  },
  stop
 }
}
