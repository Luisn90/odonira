// PCM mono, up to 12 seconds per utterance. Keep only a short pre-roll between phrases.
export function wav(samples){
 const bytes=new Uint8Array(44+samples.length*2),view=new DataView(bytes.buffer);
 const chars=(n,s)=>bytes.set(new TextEncoder().encode(s),n);
 const word=(n,v)=>view.setUint16(n,v,true),long=(n,v)=>view.setUint32(n,v,true);
 chars(0,'RIFF');long(4,bytes.length-8);chars(8,'WAVEfmt ');long(16,16);word(20,1);word(22,1);
 long(24,16000);long(28,32000);word(32,2);word(34,16);chars(36,'data');long(40,samples.length*2);
 for(let i=0;i<samples.length;i++)view.setInt16(44+i*2,Math.max(-1,Math.min(1,samples[i]))*32767,true);
 let data='';
 for(let offset=0;offset<bytes.length;offset+=8192)data+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
 return btoa(data)
}
export function detector(emit,begin=()=>{}){
 let lead=0,blocks=[],length=0,talk=0,silence=0,floor=.004,overflow=false;
 return (chunk,level)=>{
  const n=chunk.length,voiced=level>Math.max(.012,floor*3.2);
  if(overflow){
   silence=voiced?0:silence+n;
   if(silence>11520){overflow=false;silence=0}
   return
  }
  blocks.push(chunk);length+=n;
  if(voiced){if(!talk){lead=length-n;begin()}talk+=n;silence=0}
  else{
   silence+=n;
   if(!talk)floor=floor*.96+level*.04
  }
  if(!talk&&length>5500)length-=blocks.shift().length;
  if(talk&&(silence>=6144||length>191000)){
   const taken=blocks,total=length,valid=talk>=2048;
   blocks=[];length=0;talk=0;silence=0;
   if(total>191000){overflow=true;emit(null);return}
   if(valid){
    const pcm=new Float32Array(total);let at=0;
    for(const b of taken){pcm.set(b,at);at+=b.length}
    // Keep at least 160 ms before speech. Only trim near-silent leading blocks.
    let start=0;
    while(start+3072<=lead&&pcm.subarray(start,start+512).every(v=>Math.abs(v)<.003))start+=512;
    emit(pcm.subarray(start))
   }
  }
 }
}
export function whisperSession({state,execute,visible,transcribe,level,report,muted=()=>false,context:revision=()=>null}){
 let live=false,serial=0,context,stream,source,node,controller;
 function stop(error=''){
  live=false;++serial;
  controller?.abort();controller=null;
  if(node){node.port.onmessage=null;node.disconnect();node=null}
  source?.disconnect();source=null;
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  context?.close().catch(()=>{});context=null;
  level(null);state(error?'error':'off',error)
 }
 async function start(){
  if(live)return;
  live=true;const epoch=++serial;
  state('starting','Permite el micrófono · Solo ejemplos ficticios');
  try{
   const ctx=context=new AudioContext({sampleRate:16000});
   await ctx.resume();
   if(serial!==epoch)return;
   const media=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1},video:false});
   if(serial!==epoch){media.getTracks().forEach(t=>t.stop());return}
   stream=media;
   await ctx.audioWorklet.addModule(new URL('./nira-meter.mjs',import.meta.url));
   if(serial!==epoch)return;
   source=ctx.createMediaStreamSource(media);
   node=new AudioWorkletNode(ctx,'nira-meter');
   source.connect(node);node.connect(ctx.destination);
   for(const track of media.getTracks())track.onended=()=>{if(serial===epoch)stop('El micrófono se desconectó.')};
   // Capture short follow-ups while the previous request is in flight.
   // Never send buffered audio across a pause, context change or failed turn.
   let queue=[],blocked=false,overrun=false,buffered=false,initial=null;
   const discard=()=>{queue=[];blocked=true;overrun=false};
   const drain=async()=>{
    if(controller||!queue.length||serial!==epoch)return;
    const item=queue.shift();
    if(muted()||!visible()){discard();return}
    if(item.context!==revision()){discard();return report('Cambió la ficha. Repite la orden.')}
    const token=controller=new AbortController();
    try{
     report('Transcribiendo…');
     const data=await transcribe(wav(item.samples),token.signal);
     if(serial!==epoch||!visible())return;
     if(!data.text){discard();return report('No distinguí la frase. Repite desde la pieza.')}
     await execute(data.text,data.steps,item.buffered);
     if(serial!==epoch)return;
     if(muted()||overrun){
      const lost=overrun;
      discard();
      if(lost)report('Hay demasiadas órdenes seguidas. Revisa la última y repite.')
     }
    }catch(e){if(serial===epoch)stop(e.message)}
    finally{
     if(controller===token)controller=null;
     if(serial===epoch&&queue.length)void drain()
    }
   };
   const receive=samples=>{
    if(!samples){discard();return report('Orden demasiado larga. Haz una pausa antes de 12 segundos.')}
    if(overrun||queue.length>=2){overrun=true;return}
    queue.push({samples,buffered,context:initial});
    buffered=false;initial=null;
    void drain()
   };
   const begin=()=>{initial=revision();buffered=!!controller};
   let process=detector(receive,begin);
   node.port.onmessage=({data})=>{
    if(serial!==epoch)return;
    if(!visible())return stop();
    if(muted()){discard();return}
    if(blocked){process=detector(receive,begin);blocked=false;initial=null;buffered=false}
    let energy=0;for(const sample of data)energy+=sample*sample;
    const rms=Math.sqrt(energy/data.length);
    level(rms);process(data,rms)
   };
   state('active')
  }catch(e){
   if(epoch===serial)stop(e.name==='NotAllowedError'?'Permite el micrófono para usar el audio.':'Este dispositivo no pudo iniciar el audio. Prueba el modo híbrido.')
  }
 }
 return {get running(){return live},start,stop}
}
