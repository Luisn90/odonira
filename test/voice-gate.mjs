import assert from 'node:assert/strict';
import {voiceGate} from '../dist/voice-gate.mjs';
import {speechSession} from '../dist/speech.mjs';
const gate=voiceGate();
for(const pause of ['Silencio, Nira.', 'Nira, silencio', 'Oye Nira, pausa por favor']){
 assert.equal(gate.read(pause),'pause');
 for(const text of ['Anota caries oclusal','sí','confirmar','nota privada','Escucha','me escucha Nira','él dijo escucha nira','Escucha Nira, confirma','Nira','silencio Nira']){
  assert.equal(gate.read(text),'ignore',text);
  assert.equal(gate.quiet,true)
 }
 assert.equal(gate.read('¡Escucha, Nira!'),'resume');
 assert.equal(gate.read('pieza 24'),'pass')
}
gate.read('silencio nira');
assert.equal(gate.read('apaga el micrófono'),'stop');
gate.reset();
let active,actions=[],shown=[];
class Speech{
 start(){active=this;this.onstart()}
 abort(){this.onend()}
}
const session=speechSession({Speech,turns:true,standby:()=>gate.quiet,
 visible:()=>true,state:()=>{},interim:s=>shown.push(s),
 execute:s=>{if(gate.read(s)==='pass')actions.push(s)}});
const result=(transcript,isFinal=true)=>Object.assign([{transcript}],{isFinal});
const wait=()=>new Promise(r=>setTimeout(r,230));
session.start();
active.onresult({results:[result('silencio nira'),result('confirmar')]});
await wait();
assert.equal(active.interimResults,false);
active.onresult({results:[result('texto privado',false)]});
active.onresult({results:[result('anota caries')]});
const previous=active;
active.onresult({resultIndex:1,results:[result('anota caries'),result('Nira escucha'),result('eliminar')]});
await wait();
previous.onresult({results:[result('confirma')]});
assert.equal(active.interimResults,true);
active.onresult({results:[result('pieza 24')]});
assert.deepEqual(actions,['pieza 24']);
assert.deepEqual(shown,[]);
session.stop();
console.log('OK · pausa, órdenes aisladas, omisión de texto y acciones, reactivación y apagado')
