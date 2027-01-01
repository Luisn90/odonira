import {strict as assert} from 'node:assert';
import {interpret} from './dist/commands.mjs';
import {nums} from './dist/parse.mjs';
import {speechSession} from './dist/speech.mjs';
for(const id of nums){
 assert.deepEqual(interpret('Ver la pieza '+id),{type:'focus',id});
 assert.equal(interpret('Pieza '+id+' caries distal').entry.id,id)
}
for(const s of ['Muéstrame la pieza veinticuatro','Quiero ver el diente dos cuatro','Moli, enfoca el 24','Nira, ve a la pieza 24','Haz zoom en el diente 24','Muéstrame el diente número 24.'])assert.deepEqual(interpret(s),{type:'focus',id:24},s);
for(const s of ['Anota caries oclusal','Agrégale una caries oclusal','Registra una caries oclusal en la pieza 24','En la pieza 24 anota caries oclusal','Pieza dos cuatro, caries en la cara oclusal','A la pieza 24 agrégale una caries oclusal']){
 const r=interpret(s,24);assert.equal(r.type,'add',s);assert.equal(r.entry.id,24);assert.equal(r.entry.face,'Oclusal')
}
for(const s of ['buenos días','no tiene caries','sin caries','no anotes caries oclusal','el paciente dice que no','no borres la pieza 24','no quiero eliminar esto','pieza 24 sin caries','pieza 18 caries incisal','pieza 24 caries lingual','pieza 19 caries','diente 49','ver 50','no finalizar consulta','abc 24','caries oclusal','quita esto','no confirmar','Moli','ya no anotes nada'])assert.equal(interpret(s).type,'unknown',s);
for(const [s,t] of Object.entries({
 'Gíralo un poco a la derecha':'turn','Muévelo a la izquierda':'turn','hacia arriba':'turn','Acércate':'zoom','aleja un poco':'zoom','aislar pieza':'isolate','muestra la arcada superior':'view','vista completa':'view','Moli, ayuda':'help','Nira, cierra la ayuda':'closeHelp','apaga el micrófono':'stop','Detener dictado':'stop','Ver notas':'tab','corrige pieza 24 caries distal':'correct','quita esto':'remove','elimina la caries de la pieza 24':'remove','deshacer lo último':'undo','confirmar':'confirm','cancelar':'cancel','anota que vuelve en marzo':'add'
}))assert.equal(interpret(s,24).type,t,s);
assert.equal(interpret('Nota, revisar sellante').entry.note,'revisar sellante');
assert.equal(interpret('anota caries oclusal',11).type,'unknown');
assert.equal(interpret('nota cancelar').entry.note,'cancelar');
assert.equal(interpret('añade una caries en el diente 16',24).entry.id,16);
assert.equal(interpret('ver la pieza treinta y seis').id,36);
assert.equal(interpret('ver la pieza cuarenta y ocho').id,48);
const last=interpret('Pieza 24, caries oclusal').entry;
assert.equal(interpret('corrige a distal',null,last).entry.face,'Distal');
assert.equal(interpret('quita esto',null,last).type,'undo');
assert.equal(interpret('quita esto',26,last).id,26);
let instances=[],updates=[],actions=[],live=[],visible=true;
class Recognizer{
 start(){instances.push(this);this.onstart()}
 abort(){this.onend()}
}
const adapter={Speech:Recognizer,state:(s,m)=>updates.push([s,m]),interim:t=>live.push(t),execute:s=>actions.push(s),visible:()=>visible};
const voice=speechSession(adapter);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
voice.start();voice.start();assert.equal(instances.length,1);
const first=instances[0];
assert.equal(first.continuous,true);assert.equal(first.lang,'es-VE');
const simulated=(r,text,isFinal)=>r.onresult({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal})]});
simulated(first,'pieza',false);assert.deepEqual(live,['pieza']);assert.equal(actions.length,0);
simulated(first,'pieza 24',true);simulated(first,'pieza 24',true);assert.deepEqual(actions,['pieza 24']);
first.onend();await wait(450);assert.equal(instances.length,2);
instances[1].onerror({error:'no-speech'});instances[1].onend();await wait(920);assert.equal(instances.length,3);
instances[2].onerror({error:'not-allowed'});assert.equal(voice.running,false);
assert.equal(updates.at(-1)[0],'error');
voice.start();const current=instances.at(-1);current.onend();voice.stop();await wait(900);
assert.equal(instances.length,4);assert.equal(updates.at(-1)[0],'off');
simulated(current,'pieza 25',true);assert.equal(actions.length,1);
voice.start();visible=false;simulated(instances.at(-1),'pieza 26',true);assert.equal(voice.running,false);assert.equal(actions.length,1);
speechSession({...adapter,Speech:undefined}).start();assert.equal(updates.at(-1)[0],'error');
console.log('OK · 32 piezas, comandos, transcripción parcial, repetición, silencio, permisos y parada');
