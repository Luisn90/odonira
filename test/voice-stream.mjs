import assert from 'node:assert/strict';
import {mock} from 'node:test';
import {elevenSession} from '../dist/eleven.mjs';

mock.timers.enable({apis:['Date','setInterval','setTimeout'],now:100000});
const notices=[],phases=[],states=[];
let sdk,stopped=0;
const session=elevenSession({
 agentId:'agent_demo',
 load:async()=>({Conversation:{
  async startSession(o){
   sdk=o;
   return {async endSession(){stopped++}}
  }
 }}),
 state:(mode,why)=>states.push([mode,why]),
 level:()=>{},display:text=>notices.push(text),activity:phase=>phases.push(phase),
 transcript:()=>null
});
const frames=(n,sound)=>{
 const user_audio_chunk=Buffer.alloc(1600,sound?12:0).toString('base64');
 while(n-->0){
  sdk.onOutgoingEvent({user_audio_chunk});
  mock.timers.tick(50)
 }
};
try{
 await session.start();
 frames(190,false);
 assert.match(notices[0],/envía silencio/);
 frames(10,true);
 assert.equal(phases.at(-1),'input');
 frames(132,false);
 assert.match(notices[1],/no llegó la transcripción/);
 frames(10,true);
 sdk.onMessage({role:'user',message:'Vista completa',event_id:1});
 frames(140,false);
 assert.equal(notices.length,2);
 mock.timers.tick(5800);
 assert.equal(stopped,1);
 assert.match(states.at(-1)[1],/dejó de enviar audio/);
 assert.equal(session.running,false);
 console.log('OK · audio sin señal, habla sin texto, transcripción y caída del flujo')
}finally{session.stop();mock.timers.reset()}
