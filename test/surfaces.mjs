import assert from 'node:assert/strict';
import {interpret} from '../dist/commands.mjs';
import {dialogue} from '../dist/dialogue.mjs';
import {faces,nums,validFaces} from '../dist/parse.mjs';
import {detector} from '../dist/nira-audio.mjs';
const expected={type:'surface',id:11,surfaces:['Mesial'],checked:true};
const read=(s,id)=>dialogue().read(s,id,null,[])||interpret(s,id);
for(const s of ['selección a mesial','Mesial','Nira, selecciona mesial','marca la cara mesial','selecciona la superficie me sial'])assert.deepEqual(read(s,11),expected,s);
for(const s of ['seleccionar mesial de la pieza 11','selecciona la cara mesial del diente once','pieza once mesial','mesial de la 11','en la pieza uno uno marca mesial','quiero seleccionar mesial de la pieza 11'])assert.deepEqual(read(s,24),expected,s);
assert.deepEqual(read('desmarca mesial',11),{...expected,checked:false});
assert.deepEqual(read('mesial y distal',11).surfaces,['Mesial','Distal']);
assert.equal(read('mesial',null).id,null);
for(const s of ['no selecciones mesial','mesial de la pieza 19','sin caries mesial','no marques la cara mesial','mesial de la pieza 11 o 12'])assert.equal(read(s,11).type,'unknown',s);
assert.equal(read('anota caries mesial',11).type,'add');
for(const id of nums)for(const f of faces){
 const cmd=read('selecciona '+f+' de la pieza '+id,null);
 assert.deepEqual(cmd,{...expected,id,surfaces:[f]})
}
assert.equal(validFaces(11,['Oclusal']),false);
assert.equal(validFaces(11,['Mesial']),true);
const clips=[],feed=detector(clip=>clips.push(clip));
const blocks=(n,x)=>{while(n--)feed(new Float32Array(512).fill(x),x)};
blocks(30,0);blocks(20,.09);blocks(11,0);assert.equal(clips.length,0);
blocks(1,0);assert.equal(clips.length,1);assert.equal(clips[0].length,37*512);
assert.equal(clips[0].filter(x=>x>.08).length,20*512);
console.log('OK · frase de captura, 224 combinaciones, negaciones, dictado y pausas de audio')
