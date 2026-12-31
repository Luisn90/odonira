import assert from 'node:assert/strict';
import {handsFree} from '../dist/handsfree.mjs';
import {speechSession} from '../dist/speech.mjs';
import {interpret} from '../dist/commands.mjs';
const page=new EventTarget(),win=new EventTarget(),actions=[],starts=[],status=[];
let current,quiet=false,modal=false,requests=0;
class Speech {
 start(track){current=this;starts.push(track);this.onstart()}
 abort(){this.onend()}
}
const track={readyState:'live'};
const speech=speechSession({
 Speech,directFirst:()=>true,visible:()=>!page.hidden&&!modal,standby:()=>quiet,
 monitor(_,fail,ready){requests++;ready(track);return ()=>{}},
 state(mode){status.push(mode);if(mode==='error')hands.failed()},
 activity:v=>status.push(v),execute:raw=>actions.push(interpret(raw))
});
const hands=handsFree({page,win,quiet:()=>quiet,available:()=>!modal,running:()=>speech.running,
 stop:()=>{speech.stop();quiet=false},start:q=>{quiet=q;speech.start()}});
const visibility=hidden=>{page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'))};
const phrase={results:[Object.assign([{transcript:'muéstrame la pieza once'}],{isFinal:true})]};
hands.enter();win.dispatchEvent(new Event('pageshow'));
assert.deepEqual(starts,[undefined]);assert.equal(requests,0);
current.onaudiostart();current.onspeechstart();current.onresult(phrase);
assert.equal(actions[0].id,11);assert.ok(status.includes('sound'));
const first=current;visibility(true);first.onresult(phrase);assert.equal(actions.length,1);
visibility(false);assert.equal(starts.length,2);
current.onerror({error:'audio-capture'});
await new Promise(r=>setTimeout(r,560));assert.equal(starts.at(-1),track);assert.equal(requests,1);
quiet=true;visibility(true);visibility(false);assert.ok(quiet);
quiet=false;modal=true;hands.suspend();hands.enter();assert.ok(!speech.running);
modal=false;hands.enter();assert.ok(speech.running);
hands.disable();visibility(true);visibility(false);assert.ok(!speech.running);
hands.enable();current.onerror({error:'not-allowed'});visibility(true);visibility(false);
assert.ok(!speech.running);
console.log('OK · entrada sin clic, orden 11, regreso, pausa, recuperación, ventanas, apagado y permiso denegado')
hands.enable();
modal=true;hands.suspend();hands.finish();modal=false;
hands.enter();visibility(true);visibility(false);
assert.equal(speech.running,false);
hands.newVisit();assert.ok(speech.running);
hands.disable();hands.finish();hands.newVisit();
assert.equal(speech.running,false);
console.log('OK · la próxima ficha recupera la escucha salvo apagado explícito')
