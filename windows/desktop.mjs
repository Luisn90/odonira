let serial=0,stream,context,processor,mute=0,queue=Promise.resolve(),backlog=0;
function release(){
 serial++;
 if(processor){processor.onaudioprocess=null;processor.disconnect();processor=null}
 stream?.getTracks().forEach(t=>t.stop());stream=null;
 context?.close().catch(()=>{});context=null;
 window.speechSynthesis?.cancel();mute=0
}
async function request(path,data){
 const response=await fetch(path,{method:'POST',headers:{'X-Odonira':'1'},body:data,signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error();
 return response.text()
}
window.OfflineNira={
 async start(id){
  release();this.id=id;const key=serial;
  const event=(type,value='')=>{if(key===serial)window.localEvent(id,type,value)};
  function fail(text){if(key===serial){release();window.localEvent(id,'error',text)}}
  try{
   const mic=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(key!==serial){mic.getTracks().forEach(t=>t.stop());return}
   stream=mic;
   mic.getAudioTracks()[0].onended=()=>fail('Micrófono desconectado. Revisa la entrada de Windows.');
   context=new AudioContext({sampleRate:16000});
   if(context.state!=='running')await Promise.race([context.resume(),new Promise((_,reject)=>setTimeout(reject,5000))]);
   if(key!==serial)return;
   processor=context.createScriptProcessor(1024,1,1);
   let frames=[],voice=0,silence=0,noise=.002;
   function reset(){voice=0;silence=0;frames=[]}
   function flush(){
    if(backlog>=3){event('partial','Espera un momento y repite la última frase.');reset();return}
    const pcm=new Int16Array(frames.length*1024);
    frames.forEach((f,i)=>pcm.set(f,1024*i));reset();
    event('partial','Transcribiendo en este equipo…');backlog++;
    queue=queue.then(async()=>{
     if(key!==serial)return;
     const text=await request('hear',pcm);
     if(text==='!model')return fail('No se pudo abrir el motor de voz local. Reinstala Odonira.');
     if(text.startsWith('V:'))event('final',JSON.stringify({text:text.slice(2)}));
     else event('phrase',text)
    }).catch(()=>fail('Falló el dictado local. Vuelve a activar el micrófono.')).finally(()=>backlog--)
   }
   processor.onaudioprocess=e=>{
    if(key!==serial)return;
    if(performance.now()<mute){reset();return}
    const samples=e.inputBuffer.getChannelData(0),frame=new Int16Array(1024);
    let sum=0;
    for(let i=0;i<samples.length;i++){sum+=samples[i]*samples[i];frame[i]=32767*Math.max(-1,Math.min(1,samples[i]))}
    const rms=Math.sqrt(sum/samples.length);
    frames.push(frame);
    if(rms>Math.max(.008,noise*3)){
     if(++voice===2)event('partial','Te escucho…');
     silence=0
    }else{
     silence++;
     if(!voice)noise=.95*noise+.05*Math.min(.015,rms)
    }
    if(!voice&&frames.length>5)frames.shift();
    if(voice&&silence>=9){if(voice>=3)flush();else reset()}
    if(frames.length>=224){reset();event('partial','Frase demasiado larga. Repite en partes más cortas.')}
   };
   context.createMediaStreamSource(stream).connect(processor);processor.connect(context.destination);
   event('active')
  }catch(e){fail(e.name==='NotAllowedError'?'Permite el micrófono en Windows y en Odonira.':'No se abrió el audio. Revisa la entrada y pulsa el micrófono.')}
 },
 stop:release,
 async ask(turn,text){
  const key=serial;
  try{const type=await request('ask',text);if(key===serial)window.localEvent(window.OfflineNira.id,'intent',turn+':'+type)}
  catch{if(key===serial)window.localEvent(window.OfflineNira.id,'intent',turn+':0')}
 },
 speak(text){
  const synth=window.speechSynthesis;
  const voice=synth?.getVoices().find(v=>v.localService&&/^es[-_]/i.test(v.lang));
  if(!voice)return;
  const msg=new SpeechSynthesisUtterance(text);msg.voice=voice;msg.lang=voice.lang;
  const key=serial;
  msg.onstart=()=>{if(key===serial)mute=performance.now()+18000};
  msg.onend=msg.onerror=()=>{if(key===serial)mute=performance.now()+320};
  synth.cancel();synth.speak(msg)
 }
};
window.speechSynthesis?.getVoices();
