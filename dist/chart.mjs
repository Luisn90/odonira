import {faces,kinds,nums,validFaces} from './parse.mjs';

// Drafts and visits are newest first. The model has one color per surface,
// but the record keeps every separate finding, including overlapping ones.
export function chart(visits,draft,tints){
 const latest={},marks={},regions={},legend=new Set([0,1,2]);
 function apply({id,kind,face}){
  const k=kinds.indexOf(kind);
  if(!nums.includes(id)||k<0)return;
  const parts=face?face.split(', '):[];
  if(!validFaces(id,parts))return;
  latest[id]=k;
  legend.add(k);
  if(!parts.length){
   marks[id]=tints[k];
   if(kind==='Ausente')delete regions[id];
   return
  }
  const areas=regions[id]??={};
  for(const name of parts)areas[faces.indexOf(name)+1]=tints[k]
 }
 function records(entries){
  for(let i=entries.length-1;i>=0;i--)apply(entries[i])
 }
 for(let i=visits.length-1;i>=0;i--){
  const visit=visits[i];
  records(visit.entries);
  // Older snapshots can have only the last whole-tooth mark.
  for(const [id,k] of Object.entries(visit.marks||{})){
   if(!(id in latest))apply({id:Number(id),kind:kinds[k]})
  }
 }
 records(draft);
 return {latest,marks,regions,legend}
}
