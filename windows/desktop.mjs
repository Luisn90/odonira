let source,watch,controller;
const bar=document.querySelector('#voice');
const picker=document.createElement('select');
picker.id='audioInput';picker.title='Entrada de audio';picker.setAttribute('aria-label','Entrada de audio');
bar.querySelector('.feedback').append(picker);
let choice=localStorage.getItem('odonira.input')||'';
function list(inputs=[]){
 picker.replaceChildren(new Option('Micrófono predeterminado',''),new Option('Entrada directa de Windows','native'));
 for(const d of inputs)if(d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default')picker.add(new Option(d.label||'Micrófono '+(picker.length-1),d.deviceId));
 picker.value=[...picker.options].some(o=>o.value===choice)?choice:''
}
list();
picker.onchange=()=>{
 choice=picker.value;
 localStorage.setItem('odonira.input',choice);
 window.dispatchEvent(new Event('restart-mic'))
};
async function inputs(){try{list(await navigator.mediaDevices.enumerateDevices())}catch{}}
inputs();
let serial=0,stream,context,processor,mute=0,queue=Promise.resolve(),backlog=0;
function release(){
 serial++;clearInterval(watch);controller?.abort();controller=null;
 source?.disconnect();source=null;bar.style.removeProperty('--volume');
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
   let lastFrame=performance.now(),peak=0,notified=false;
   let frames=[],voice=0,silence=0,noise=.0007;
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
   function processFrame(samples){
    if(key!==serial)return;
    lastFrame=performance.now();if(lastFrame<mute){reset();return}
    const frame=new Int16Array(1024);
    let sum=0;
    for(let i=0;i<samples.length;i++){sum+=samples[i]*samples[i];frame[i]=32767*Math.max(-1,Math.min(1,samples[i]))}
    const rms=Math.sqrt(sum/samples.length);
    bar.style.setProperty('--volume',Math.min(1.6,.12+rms*38));
    peak=Math.max(peak,rms);
    frames.push(frame);
    if(rms>Math.max(.002,noise*2.6)){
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
   function ready(){
    lastFrame=performance.now();
    const since=lastFrame;
    event('active');
    watch=setInterval(()=>{
     const now=performance.now();
     if(now-lastFrame>3800)return fail('La captura se detuvo. Cambia la entrada de audio aquí abajo.');
     if(now-since>6000&&!notified&&peak<.002){
      notified=true;event('partial','No hay señal de voz. Elige otro micrófono o la entrada directa de Windows.')
     }
    },1000)
   }
   if(choice==='native'){
    controller=new AbortController();
    const response=await fetch('capture',{method:'POST',headers:{'X-Odonira':'1'},signal:controller.signal});
    if(key!==serial)return;
    if(!response.ok)return fail('Revisa el micrófono predeterminado y el permiso para aplicaciones de escritorio en Windows.');
    const reader=response.body.getReader();
    let frame=new Uint8Array(2048),pos=0;
    ready();
    while(key===serial){
     const {value,done}=await reader.read();
     if(done)return fail('Se detuvo la entrada de Windows. Revisa el dispositivo.');
     for(let i=0;i<value.length;){
      const size=Math.min(2048-pos,value.length-i);
      frame.set(value.subarray(i,i+size),pos);pos+=size;i+=size;
      if(pos===2048){processFrame(Float32Array.from(new Int16Array(frame.buffer),x=>x/32768));pos=0}
     }
    }
    return
   }
   const audio={channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true};
   if(choice)audio.deviceId={exact:choice};
   const mic=await navigator.mediaDevices.getUserMedia({audio});
   if(key!==serial){mic.getTracks().forEach(t=>t.stop());return}
   stream=mic;inputs();
   mic.getAudioTracks()[0].onended=()=>fail('Micrófono desconectado. Elige otra entrada.');
   const audioContext=context=new AudioContext({sampleRate:16000});
   source=context.createMediaStreamSource(mic);
   processor=context.createScriptProcessor(1024,1,1);
   processor.onaudioprocess=e=>processFrame(e.inputBuffer.getChannelData(0));
   source.connect(processor);processor.connect(context.destination);
   if(context.state!=='running')await Promise.race([audioContext.resume(),new Promise((_,reject)=>setTimeout(reject,4500))]);
   if(key===serial)ready()
  }catch(e){fail(e.name==='NotAllowedError'?'Permite el micrófono en Windows y en Odonira.':'No se abrió el audio. Elige la entrada directa de Windows.');inputs()}
 },
 stop:release,
 async ask(text){
  try{return Number(await request('ask',text))}catch{return 0}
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
