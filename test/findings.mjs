import assert from 'node:assert/strict';
import {safeCommand} from '../dist/eleven.mjs';
import {interpret} from '../dist/commands.mjs';
import {dialogue} from '../dist/dialogue.mjs';
import {faces,kinds,nums} from '../dist/parse.mjs';
import {localPlan,validatePlan} from '../dist/nira-plan.mjs';
import {chart} from '../dist/chart.mjs';
import {render,teeth} from '../dist/model.mjs';

function expect(raw,current,id,kind='Caries',face='Mesial'){
 const result=safeCommand(raw,current);
 assert.equal(result?.type,'add',raw);
 assert.deepEqual([result.entry.id,result.entry.kind,result.entry.face],[id,kind,face],raw);
 return result.entry
}
for(const command of [
 'Nira, guarda una carie en mesia de la muela treinta y seis.',
 'Guarda en mesial de la muela 36 una caries',
 'En la cara mesial de la pieza 3.6 hay una carie',
 'Registra caries en la superficie mesial de la 36',
 'Quiero guardar una carie en mesia del diente tres seis',
 'Guarda caries en la zona mecial del molar número 36',
 'Pieza 36, carie en la cara me sial',
 'En la 36 anota caries mesial'
])expect(command,11,36);
for(const raw of ['una carie en mesia','anota otra carie en mesial de esa pieza','caries mesial','guarda una caries en esta muela en mesia'])expect(raw,36,36);
expect('Guarda una resina en oclusal y mesial de la 26',null,26,'Restauración','Mesial, Oclusal');
expect('Anota una fractura en incisal y en la cara vestibular de la 11',null,11,'Fractura','Incisal, Vestibular');
assert.equal(safeCommand('selecciona la cara mesia',36).surfaces[0],'Mesial');
assert.equal(localPlan('Pieza 36 selecciona mesia y guarda una carie').at(-1).entry.face,'Mesial');
assert.equal(validatePlan([{action:'anotar',tooth:'36',kind:'Caries',surfaces:['Mesial']}],
 'Guarda una carie en mesia de la 36')[0].entry.face,'Mesial');
for(const raw of ['guarda','guardar','guárdalo','sí, guarda','Nira guárdala por favor']){
 assert.equal(interpret(raw).type,'save',raw);
 assert.equal(safeCommand(raw,36),null,raw)
}
for(const raw of ['No guardes una carie en mesia','Sin caries mesial','posible caries mesial','no guardes',
 'guarda caries en la pieza 49','guarda una caries mesial en la 19','pieza 36 caries mesial en 26',
 'guarda caries en la 36 o en la 37','Guarda una carie mesial y confirma','caries o fractura mesial',
 'guarda caries en la cara','guarda una carie en medial','guarda una carie en la cara inventada',
 'guarda una carie en palatina de la 36','guarda ausente en mesial de la 36','guarda una carie mesial y borra todo'
])assert.equal(safeCommand(raw,36),null,raw);

const d=dialogue();
assert.match(d.read('guarda una carie en mesia de una muela',null,null,[]).message,/pieza.*caries mesial/);
const item=d.read('la treinta y seis',null,null,[]).entry;
assert.deepEqual([item.id,item.kind,item.face],[36,'Caries','Mesial']);
assert.equal(d.read('Sí, guárdalo',36,null,[],[item]).type,'confirm');
assert.equal(d.read('No lo guardes',36,null,[],[item]).type,'cancel');
assert.equal(d.read('No, era distal',36,null,[],[item]).entry.face,'Distal');
assert.equal(d.read('Y oclusal',36,null,[],[item]).entry.face,'Mesial, Oclusal');
assert.equal(d.read('Guarda en mesia',null,null,[],[{...item,face:''}]).entry.face,'Mesial');
assert.equal(d.read('Incisal',36,null,[],[item]).type,'cancel');
assert.match(d.read('Caries mesial de la 19',36,null,[]).message,/FDI/);
assert.match(d.read('Caries incisal de la 36',36,null,[]).message,/superficie/);

// Use the regions on the actual 3D meshes as an independent reference.
let count=0;
const tints=kinds.map((_,k)=>[100+k,200,255]);
for(const id of nums){
 const available=new Set(teeth.find(x=>x.id===id).region);
 assert.equal(available.size,5);
 for(const kind of kinds){
  expect('Guarda '+kind+' en la pieza '+id,null,id,kind,'');
  for(const [index,face] of faces.entries()){
   const raw='Guarda '+kind+' en la cara '+face+' de la pieza '+id;
   if(kind==='Ausente'||!available.has(index+1)){
    assert.equal(safeCommand(raw,24),null,raw);
    continue
   }
   const entry=expect(raw,null,id,kind,face);
   expect('Registra '+kind+' en '+face,id,id,kind,face);
   const state=chart([],JSON.parse(JSON.stringify([entry])),tints);
   assert.deepEqual(state.regions[id],{[index+1]:tints[kinds.indexOf(kind)]});
   count++
  }
 }
}
assert.equal(count,32*5*7);
const draft=[
 expect('Fractura distal',36,36,'Fractura','Distal'),
 expect('Caries mesial',36,36),
 expect('Restauración distal',36,36,'Restauración','Distal'),
 expect('Caries vestibular',11,11,'Caries','Vestibular')
];
const visits=[{entries:[expect('Restauración oclusal',36,36,'Restauración','Oclusal')],marks:{36:1}}];
const before=chart(visits,[],tints);
const current=chart(visits,draft,tints);
assert.deepEqual(before.regions[36],{3:tints[1]});
assert.deepEqual(current.regions[36],{1:tints[0],2:tints[2],3:tints[1]});
assert.deepEqual(current.regions[11],{5:tints[0]});
assert.equal(current.latest[36],2);
assert.deepEqual(chart([{entries:draft},...visits],[],tints),current);
assert.deepEqual(chart([],[],tints).regions,{});
assert.equal(draft.length,4);
const scene={view:2,yaw:.55,active:36,isolate:1};
const image=regions=>render(480,380,{...scene,regions}).pixels;
assert.notDeepEqual(image(current.regions),image(before.regions));
console.log('OK · '+count+' combinaciones de pieza, tipo y cara, dictado, confirmación, colores e historial')
