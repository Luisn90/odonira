import assert from 'node:assert/strict';
import {readOrder,groundedFinding} from '../dist/dictation.mjs';
import {safeCommand,elevenSession} from '../dist/eleven.mjs';

const series=(text,current=null)=>{
 const command=readOrder(text,current);
 assert.equal(command.type,'batch',text);
 return command.entries.map(e=>[e.id,e.kind,e.face])
};
const a=[36,'Caries','Mesial'],b=[24,'Restauración','Distal'],c=[11,'Fractura','Incisal'];
for(const text of [
 'Nira, pieza treinta y seis, carie en mesia, pieza veinticuatro restauración distal y pieza once fractura incisal',
 '36 caries mesial 24 restauración distal 11 fractura incisal',
 'Guarda caries mesial en la 36, resina distal en la 24 y fractura incisal en la 11',
 'En la 36 caries mesial y en la 24 una restauración distal, luego en la 11 fractura incisal',
 'Caries mesial 36, restauración distal 24, fractura incisal 11'
])assert.deepEqual(series(text),[a,b,c]);
assert.deepEqual(series('Caries mesial y oclusal y una restauración distal',36),[
 [36,'Caries','Mesial, Oclusal'],[36,'Restauración','Distal']
]);
assert.deepEqual(series('36 caries mesial y en distal una fractura'),[a,[36,'Fractura','Distal']]);
assert.deepEqual(series('Caries mesial en las piezas treinta y seis y treinta y siete'),[a,[37,'Caries','Mesial']]);
assert.deepEqual(series('Nira, guarda caries mesial en la 36 y en la 37'),[a,[37,'Caries','Mesial']]);
assert.deepEqual(series('Piezas 36, 37 y 38, caries oclusal'),[36,37,38].map(id=>[id,'Caries','Oclusal']));
assert.equal(readOrder('Caries oclusal en las piezas 36 y 11').type,'unparsed');
assert.equal(readOrder('Caries mesial en la 36 o en la 37').type,'unparsed');
assert.deepEqual(series('Pieza 11 fractura incisal, corona en 25 y endodoncia en 17'),
 [c,[25,'Corona',''],[17,'Endodoncia','']]);
for(const text of ['Pieza 36 caries mesial y pieza 11 caries oclusal','Pieza 36 caries mesial y la 19 fractura',
 'No anotes caries en la 36 y fractura en la 11','Pieza 36 caries y posible fractura distal',
 'Caries mesial en la 36 o fractura en la 11','Pieza 36 sin caries y fractura en la 11']){
 assert.equal(readOrder(text,36).type,'unparsed',text);
 assert.equal(safeCommand(text,36),null,text)
}
for(const text of ['Terminar consulta','Nira, termina la consulta.','Finalizar consulta','Cierra la consulta por favor']){
 assert.equal(readOrder(text).type,'finish',text);
 assert.equal(safeCommand(text,11),null)
}
for(const text of ['No quiero terminar consulta','No terminar consulta','antes de terminar consulta','¿Cómo puedo cerrar la consulta?','termina el dictado']){
 assert.notEqual(readOrder(text).type,'finish');
 assert.ok(!readOrder(text).finish)
}
for(const text of ['Pieza 36 caries mesial y terminar consulta','Pieza 36 caries mesial, fractura distal, terminar consulta.']){
 assert.ok(readOrder(text).finish);
 assert.equal(safeCommand(text,11),null)
}
const note=readOrder('Nota, revisar la pieza 36 antes de terminar consulta.');
assert.equal(note.entry.category,6);assert.ok(!note.finish);
const entry=readOrder('Anota una caries mesial en la 36').entry;
assert.ok(groundedFinding('Deja anotada una carie en mesia de esta muelita',entry,36));
for(const source of [null,'Hola','Caries distal 36','en la 37 caries mesial','fractura mesial','caries mesial y oclusal'])
 assert.ok(!groundedFinding(source,entry,36));

// Keep the mic open and suppress only the agent's acknowledgement of a write.
let events;
const volumes=[],messages=[];
const live=elevenSession({
 agentId:'agent_demo',load:async()=>({Conversation:{async startSession(o){
  events=o;return {setVolume:({volume})=>volumes.push(volume),async endSession(){}}
 }}}),state(){},display:s=>messages.push(s),
 transcript(text){if(text==='Caries mesial')live.quietReply()}
});
await live.start();
events.onMessage({role:'user',message:'Caries mesial',event_id:1});
events.onMessage({role:'agent',message:'¿Lo anoto?'});
events.onMessage({role:'user',message:'¿Qué anotaste?',event_id:2});
events.onMessage({role:'agent',message:'Caries mesial.'});
live.stop();
assert.deepEqual(volumes,[0,1]);
assert.deepEqual(messages,['Caries mesial.']);
console.log('OK · dictado de varias piezas, superficies, rechazo de series ambiguas, cierre y silencio entre registros')
