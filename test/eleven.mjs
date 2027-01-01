import assert from 'node:assert/strict';
import {testAgent,pairedAgent,elevenSession,safeCommand,voiceTurns,pcmLevel} from '../dist/eleven.mjs';
assert.equal(await testAgent(''),'');
await assert.rejects(testAgent('#nira=agent_untrusted'));
assert.equal(safeCommand('selecciona la pieza 11',null).id,11);
assert.deepEqual(safeCommand('selecciona mesial',11).surfaces,['Mesial']);
assert.equal(safeCommand('anota caries mesial en la pieza 11',null).type,'add');
for(const raw of ['confirmar','elimina pieza 11','no marques mesial','guarda',null,{}])assert.equal(safeCommand(raw,11),null);
let opts,closed=0;
const calls=[];
const s=elevenSession({agentId:'agent_demo',load:async()=>({Conversation:{
 async startSession(o){opts=o;return {async endSession(){closed++}}}
}}),state(){},display(){},transcript:t=>{calls.push(t)},control:t=>calls.push(t)});
await s.start();
opts.onMessage({role:'user',message:'mesial'});
await opts.clientTools.control_odonira({orden:'selecciona mesial'});
s.stop();
opts.onMessage({role:'user',message:'confirmar'});
await opts.clientTools.control_odonira({orden:'vista completa'});
assert.equal(closed,1);
assert.deepEqual(calls,['mesial','selecciona mesial']);
await assert.rejects(testAgent('', '?nira='));
await assert.rejects(testAgent('', '?nira=agent_untrusted'));
const home=new URL('https://example.test/');
const storage={getItem:()=>null,setItem(){throw Error('Invalid link was saved')}};
assert.equal(await pairedAgent(home,storage),'');
await assert.rejects(pairedAgent(new URL('/voz/agent_wrong',home),storage));
await assert.rejects(pairedAgent(home,{getItem:()=>'agent_wrong'}));
await assert.rejects(pairedAgent(new URL('/voz/',home),storage));

assert.equal(opts.connectionType,'websocket');
assert.equal(pcmLevel(Buffer.alloc(1600).toString('base64')),0);
assert.equal(pcmLevel(Buffer.from([0,192,0,192,0,64,0,64]).toString('base64')),.5);
assert.equal(safeCommand('Hola, Nira, muéstrame la pieza once.',null)?.id,11);
assert.equal(safeCommand('Selección a mesial.',11)?.surfaces[0],'Mesial');
assert.equal(safeCommand('Acerca el modelo.',11)?.step,1);
assert.ok(safeCommand('Pieza 11, selecciona mesial y anota caries.',null));
assert.equal(safeCommand('Pieza 11, selecciona mesial y confirma.',null),null);
let moves=0,commands=0,clock=0;
const turns=voiceTurns({
 now:()=>clock,transcript:text=>text==='acerca'?'zoom '+(++moves):null,
 control:()=>++commands
});
turns.user('acerca',1);
turns.user('acerca',1);
assert.equal(turns.tool('acerca el modelo'),'zoom 1');
assert.equal(moves,1);
turns.user('acerca',2);
assert.equal(turns.tool('acerca'),'zoom 2');
assert.equal(commands,0);
turns.user('frase conversacional',3);
assert.equal(turns.tool('selecciona la pieza 11'),1);
turns.user('acerca',4);clock=12000;
assert.equal(turns.tool('vista completa'),2);

const early=[];
let pendingStart,ended=0;
const wait=new Promise(resolve=>{pendingStart=resolve});
const session=elevenSession({
 agentId:'agent_demo',load:async()=>({Conversation:{
  async startSession(o){
   o.onMessage({role:'agent',message:'Hola'});
   await wait;
   return {async endSession(){ended++}}
  }
 }}),
 state(){},display:text=>early.push(text)
});
const opening=session.start();
await Promise.resolve();
session.stop();
pendingStart();
await opening;
assert.equal(ended,1);
assert.deepEqual(early,[]);
console.log('OK · canal de voz, orden directa, eventos duplicados, protección de propuestas y cancelación temprana')

{
const calls=[],states=[],heard=[];
const recovery=elevenSession({
 agentId:'agent_demo',state:(...args)=>states.push(args),
 transcript:t=>heard.push(t),display(){},
 load:async()=>({Conversation:{async startSession(options){
  calls.push(options);return {async endSession(){}}
 }}})
});
await recovery.start();
const drop={reason:'error',closeCode:1006};
calls[0].onDisconnect(drop);
assert.equal(states.at(-1)[0],'waiting');
calls[0].onMessage({role:'user',message:'late'});
await new Promise(r=>setTimeout(r,1300));
assert.equal(calls.length,2);
assert.equal(calls[1].connectionType,'websocket');
calls[1].onMessage({role:'user',message:'pieza once'});
assert.deepEqual(heard,['pieza once']);
calls[1].onDisconnect(drop);
assert.equal(states.at(-1)[0],'error');
assert.match(states.at(-1)[1],/1006/);
await recovery.start();
calls[2].onError('error',{message:'quota exceeded'});
assert.match(states.at(-1)[1],/cuota/);
await recovery.start();
calls[3].onDisconnect(drop);
recovery.stop();
await new Promise(r=>setTimeout(r,1300));
assert.equal(calls.length,4);
}
{
 const transports=[];
 const startup=elevenSession({agentId:'agent_demo',state(){},load:async()=>({Conversation:{
  async startSession(o){
   transports.push(o.connectionType);
   if(transports.length===1)throw Object.assign(Error(),{closeCode:1006});
   return {async endSession(){}}
  }
 }})});
 await startup.start();
 await new Promise(resolve=>setTimeout(resolve,1300));
 assert.deepEqual(transports,['websocket','webrtc']);
 startup.stop()
}
