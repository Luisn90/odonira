import assert from 'node:assert/strict';
import {testAgent,pairedAgent,elevenSession,safeCommand} from '../dist/eleven.mjs';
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
}}),state(){},display(){},transcript:t=>calls.push(t),control:t=>calls.push(t)});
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
