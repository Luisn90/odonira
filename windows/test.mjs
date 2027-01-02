import assert from 'node:assert/strict';
import {understand} from './web/conversation.mjs';
const ctx={entries:[],last:null,selected:null};
for(const text of ['2 caries en mesial de la pieza 35','coloque 2 caries en mesial de la pieza 35','Nira, anota dos caries en la cara mesial de la pieza treinta y cinco','pieza 35 dos caries en mesial','En la pieza 35 tengo dos caries en mesial']){
 const {cmd}=understand(text,ctx);
 assert.equal(cmd?.entry?.quantity,2,text);
 assert.equal(cmd.entry.id,35);assert.equal(cmd.entry.face,'Mesial');
}
for(const text of ['No coloque 2 caries en la 35','quizás dos caries en la 35','0 caries en la 35','2 caries en la pieza 95']){
 assert.ok(!understand(text,ctx)?.cmd,text);
}
assert.ok(understand('dos caries en mesial',ctx).ask);
const row=understand('coloque 2 caries en mesial de la pieza 35',ctx).cmd.entry;
ctx.entries=[row];ctx.last=row;
assert.match(understand('¿Cuántas caries hay en la 35?',ctx).reply,/2 caries en mesial/);
assert.equal(understand('eran tres',ctx).cmd.entry.quantity,3);
