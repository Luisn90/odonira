import assert from 'node:assert/strict';
import {localPlan} from '../dist/nira-plan.mjs';
import {speechSession} from '../dist/speech.mjs';
import {whisperSession} from '../dist/nira-audio.mjs';
for(const raw of ['Nira, muéstrame la pieza once, selecciona mesial y anota caries','Pieza 11, selecciona mesial y anota caries','pieza once mesial caries','Muéstrame la pieza once gira a la derecha selecciona mesial y anota caries','pieza 11, mesial, caries']){
 const plan=localPlan(raw);
 const entry=plan.at(-1)?.entry;
 assert.equal(entry?.id,11,raw);assert.equal(entry.face,'Mesial');assert.equal(entry.kind,'Caries');
 assert.equal(plan.at(-2).type,'surface')
}
for(const raw of ['pieza once selecciona oclusal y anota caries','pieza once gira y confirma','pieza 11 selecciona mesial y anota caries distal','pieza once no anotes caries','pieza 11 anota caries y confirma','pieza 11 anota caries y elimina todo'])assert.deepEqual(localPlan(raw),[],raw);
let active,events=[];
class Speech{start(){active=this;this.onstart()}abort(){this.onend()}}
const mic=speechSession({Speech,visible:()=>true,state:()=>{},execute:(s,_,batched)=>events.push([s,batched])});
mic.start();
assert.ok(active.continuous);
const results=['pieza 11','mesial','caries','sí'].map(transcript=>Object.assign([{transcript}],{isFinal:true}));
active.onresult({results});active.onresult({results});mic.stop();
assert.deepEqual(events,[['pieza 11',false],['mesial',true],['caries',true],['sí',true]]);
let port,muted=false,revision=0,replies=[],calls=0;
globalThis.AudioContext=class{
 audioWorklet={addModule:async()=>{}};
 async resume(){} async close(){} createMediaStreamSource(){return {connect(){},disconnect(){}}}
};
globalThis.AudioWorkletNode=class{constructor(){port=this.port={}}connect(){}disconnect(){}};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[]})}}});
const session=whisperSession({state:()=>{},visible:()=>true,muted:()=>muted,context:()=>revision,level:()=>{},report:()=>{},
 transcribe:()=>{calls++;return new Promise(resolve=>replies.push(text=>resolve({text})))},
 execute:(s,_,buffered)=>{events.push([s,buffered]);if(s==='silencio nira')muted=true}
});
function speak(){for(let i=0;i<24;i++)port.onmessage({data:new Float32Array(512).fill(i<12?.1:0)})}
const resolve=async s=>{replies.shift()(s);await new Promise(r=>setImmediate(r))};
await session.start();events=[];
speak();speak();speak();assert.equal(calls,1);
await resolve('pieza 11');await resolve('mesial');await resolve('caries');
assert.deepEqual(events,[['pieza 11',false],['mesial',true],['caries',true]]);
speak();speak();await resolve('silencio nira');assert.equal(calls,4);
muted=false;speak();speak();session.stop();await resolve('pieza 24');assert.equal(events.length,4);assert.equal(calls,5);
console.log('OK · órdenes encadenadas, resultados consecutivos y audio en espera, pausa y parada')
