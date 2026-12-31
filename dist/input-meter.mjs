// Monitor only while dictation is active. No recording or upload from the meter.
export function monitorInput(level,failed,ready){
 let closed=false,ctx,stream,frame,source;
 function wake(){ctx?.resume().catch(()=>{})}
 function close(){
  document.removeEventListener('pointerdown',wake);
  closed=true;cancelAnimationFrame(frame);source?.disconnect();
  stream?.getTracks().forEach(t=>t.stop());ctx?.close().catch(()=>{});
 }
 async function start(){
  try{
   if(!navigator.mediaDevices?.getUserMedia)return ready();
   const media=await navigator.mediaDevices.getUserMedia({audio:true});
   if(closed){media.getTracks().forEach(t=>t.stop());return}
   stream=media;
   stream.getAudioTracks()[0].onended=()=>{if(!closed)failed('Se desconectó el micrófono.')};
   try{
    ctx=new AudioContext();wake();
    document.addEventListener('pointerdown',wake);
    source=ctx.createMediaStreamSource(stream);
   }catch{return ready(stream.getAudioTracks()[0])}
   const analyser=ctx.createAnalyser();analyser.fftSize=1024;source.connect(analyser);
   const samples=new Float32Array(analyser.fftSize);
   function tick(){
    if(closed)return;
    if(ctx.state==='running'){
     analyser.getFloatTimeDomainData(samples);
     let energy=0;for(const x of samples)energy+=x*x;
     level(Math.sqrt(energy/samples.length))
    }
    frame=requestAnimationFrame(tick)
   }
   tick();ready(stream.getAudioTracks()[0])
  }catch(e){
   if(!closed&&e.name==='NotAllowedError')failed('Permite el micrófono en los ajustes del sitio.');
   else if(!closed&&e.name==='NotFoundError')failed('No se encontró un micrófono.');
   else if(!closed)failed('No se pudo abrir la entrada de audio. Revisa si otra app la está usando.');
  }
 }
 start();return close
}
