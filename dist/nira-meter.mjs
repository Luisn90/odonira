// Process a muted microphone input in 32 ms blocks at 16 kHz.
class NiraMeter extends AudioWorkletProcessor{
 constructor(){super();this.chunk=new Float32Array(512);this.size=0}
 process(inputs){
  const samples=inputs[0]?.[0];
  if(samples)for(const s of samples){
   this.chunk[this.size++]=s;
   if(this.size===512){
    this.port.postMessage(this.chunk,[this.chunk.buffer]);
    this.chunk=new Float32Array(512);this.size=0
   }
  }
  return true
 }
}
registerProcessor('nira-meter',NiraMeter)
