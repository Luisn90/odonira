import {labels,teeth,render} from './dist/model.mjs';
import {validFaces,faces} from './dist/parse.mjs';
import assert from 'node:assert/strict';
for(const l of labels){
 const {id,arch,center:[x,y,z]}=l;
 let parts=[...new Set(teeth.find(t=>t.id===id).region)].map(i=>faces[i-1]);
 assert.equal(parts.length,5);assert(validFaces(id,parts));
 let yaw=(id<20||id>40)?.18:-.18,pitch=(id<30?1:-1)*(id%10<=3?-.22:.37);
 let ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch),base=arch===1?-30:30,scale=135/l.span;
 let panX=-(x*ca+(z-14)*sa)*scale/300,panY=-((y-base)*cb+(x*sa-(z-14)*ca)*sb)*scale/300;
 const {ids}=render(300,300,{view:arch,active:id,detail:1,fast:true,scale,yaw,pitch,base,panX,panY});
 let extent=[999,999,0,0],count=0;
 for(let i=0;i<ids.length;i++)if(ids[i]===id){
   count++;extent=[Math.min(extent[0],i%300),Math.min(extent[1],i/300|0),Math.max(extent[2],i%300),Math.max(extent[3],i/300|0)]
 }
 assert.equal(ids[45150],id);assert(count>4100);assert(extent[0]>0&&extent[1]>0&&extent[2]<299&&extent[3]<299)
}
console.log('32 centered crowns, 160 distinct face targets checked')
