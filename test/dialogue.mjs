import assert from 'node:assert/strict';
import {dialogue} from '../dist/dialogue.mjs';
import {speechSession} from '../dist/speech.mjs';
import {trial} from '../dist/nira.mjs';
import {randomUUID} from 'node:crypto';

const d=dialogue(),read=(s,id=null,p=null,t=0)=>d.read(s,id,null,[],p,t);
assert.match(read('Hola Nira').message,/escucho/);
assert.match(read('Anota caries oclusal').message,/pieza/);
const proposed=read('La veinticuatro').entry;
assert.equal(proposed.id,24);
assert.equal(proposed.face,'Oclusal');
assert.match(read('¿Qué entendiste?',null,[proposed]).message,/24/);
const fixed=read('Perdón, era la 25',null,[proposed]);
assert.equal(fixed.type,'add');
assert.equal(fixed.entry.id,25);
assert.equal(read('Sí',null,[fixed.entry]).type,'confirm');
assert.ok(!read('Sí').type);
assert.equal(read('no confirmes',null,[fixed.entry]),null);
assert.equal(read('no anotes caries oclusal',24),null);
assert.match(read('¿Qué estamos viendo?',25).message,/25/);
assert.match(d.read('¿qué anotaste?',25,null,[fixed.entry]).message,/caries oclusal en la 25/);
assert.equal(read('ahora la 26',25).id,26);
const turn=read('Gira un poquito más a la derecha',25);
d.remember(turn);
assert.equal(read('un poco más',25).direction,'derecha');
d.reset();assert.equal(read('un poco más',25),null);
read('anota una fractura');
assert.equal(read('la 36',null,null,20001).type,'focus');
read('anota una fractura');d.reset();
assert.equal(read('la 36').type,'focus');
assert.equal(read('aquí tenemos una caries oclusal',24).entry.id,24);
assert.equal(read('¿me puedes mostrar la 24?').id,24);
let active,heard=[],starts=0;
class FakeSpeech{
 start(){active=this;starts++;this.onstart()}
 abort(){this.onend()}
}
const session=speechSession({Speech:FakeSpeech,visible:()=>true,state:()=>{},execute:x=>heard.push(x)});
const event={results:[Object.assign([{transcript:'Confirmar'}],{isFinal:true})]};
session.start();session.pause();active.onresult(event);assert.equal(heard.length,0);
session.resumeAfterSpeech();active.onresult(event);assert.deepEqual(heard,['Confirmar']);
session.pause();session.stop();session.resumeAfterSpeech();assert.equal(starts,2);
const ai=trial(),original=globalThis.fetch;
try{
 globalThis.fetch=async(_,params)=>{
  const body=JSON.parse(params.body);assert.equal(body.provider,'aws');
  assert.ok(!body.audio);return Response.json({ready:true,steps:[]})
 };
 await ai.configure('fast',randomUUID(),true,new AbortController().signal);
 await ai.plan('acércame a la muela',24,null);
 assert.equal(ai.usage.audio,0);assert.equal(ai.usage.plan,1)
}finally{globalThis.fetch=original}
console.log('OK · conversación, pieza, corrección, confirmación, contexto, pausa, eco y envío de texto')
await ai.configure('talk','',true);
assert.equal(ai.speak,true);
assert.deepEqual(await ai.plan('desconocido',null,null),{steps:[]});
assert.equal(ai.usage.plan,1);
let sample,closed=0,updates=[],notes=[];
const check=speechSession({Speech:FakeSpeech,turns:true,visible:()=>true,
 monitor:(send,fail,ready)=>{sample=send;ready();return ()=>closed++},notice:t=>notes.push(t),
 state:(s,m)=>updates.push([s,m]),execute:x=>heard.push(x)});
check.start();
assert.equal(active.continuous,false);
for(let i=0;i<6;i++)sample(.04);
assert.match(notes.at(-1),/Sonido/);
const old=active;
active.onerror({error:'no-speech'});
await new Promise(r=>setTimeout(r,420));
assert.notEqual(active,old);
assert.equal(active.lang,'es-ES');
old.onresult(event);assert.equal(heard.length,1);
active.onsoundstart();active.onend();
assert.equal(updates.at(-1)[0],'error');
assert.match(updates.at(-1)[1],/no transcribe/);
assert.equal(closed,1);
console.log('OK · señal sin texto, reintento, descarte de eventos antiguos y cierre')
let allow,release=0;
const auto=speechSession({Speech:FakeSpeech,turns:true,visible:()=>true,
 monitor:(send,fail,ready)=>{allow=ready;return ()=>release++},
 state:(s,m)=>updates.push([s,m]),execute:x=>heard.push(x)});
const before=starts;
auto.start();
assert.equal(starts,before);
assert.equal(updates.at(-1)[0],'starting');
allow({readyState:'live'});
assert.equal(starts,before+1);
assert.equal(updates.at(-1)[0],'active');
active.onresult(event);
auto.pause();auto.resumeAfterSpeech();
assert.equal(starts,before+2);
auto.stop();
assert.equal(release,1);
auto.start();auto.stop();allow();
assert.equal(starts,before+2);
assert.equal(release,2);
console.log('OK · permiso, inicio automático, reanudación y cancelación antes del permiso')
